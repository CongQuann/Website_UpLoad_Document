from app import create_app
from config.database import db
from apscheduler.schedulers.background import BackgroundScheduler
from apscheduler.triggers.cron import CronTrigger
import atexit
import os
from datetime import datetime, timedelta
from app.utils.timezone_utils import get_vn_now

app = create_app()

def cleanup_expired_articles():
    """Tự động xóa các article đã ở trong thùng rác quá 7 ngày"""
    with app.app_context():
        try:
            from app.models.document import Article, ArticleStatus, Document
            import logging
            
            # Tạo thư mục logs nếu chưa có TRƯỚC khi setup logging
            logs_dir = 'logs'
            os.makedirs(logs_dir, exist_ok=True)
            
            # Setup logging với absolute path
            log_file_path = os.path.join(logs_dir, 'auto_cleanup.log')
            
            # Clear any existing handlers to avoid duplicate logs
            logging.getLogger().handlers.clear()
            
            # Setup file handler
            file_handler = logging.FileHandler(log_file_path, encoding='utf-8')
            file_handler.setLevel(logging.INFO)
            file_handler.setFormatter(logging.Formatter('%(asctime)s - %(levelname)s - %(message)s'))
            
            # Setup console handler
            console_handler = logging.StreamHandler()
            console_handler.setLevel(logging.INFO)
            console_handler.setFormatter(logging.Formatter('%(asctime)s - %(levelname)s - %(message)s'))
            
            # Configure root logger
            logger = logging.getLogger()
            logger.setLevel(logging.INFO)
            logger.addHandler(file_handler)
            logger.addHandler(console_handler)
            
            # Tìm các article đã xóa quá 7 ngày
            expired_articles = Article.query.filter(
                Article.status == ArticleStatus.deleted,
                Article.DateOfDeleted < get_vn_now().replace(tzinfo=None) - timedelta(days=7)
            ).all()
            
            deleted_count = 0
            deleted_articles = []
            
            for article in expired_articles:
                logger.info("Auto-deleting expired article: %s (ID: %s)", article.title, article.id)
                logger.info("Auto-deleting expired article: %s (ID: %s, Author: %s)", article.title, article.id, article.author.name or article.author.userName)
                
                deleted_articles.append({
                    'title': article.title,
                    'id': article.id,
                    'author': article.author.name or article.author.userName,
                    'deleted_date': article.DateOfDeleted.strftime('%d/%m/%Y %H:%M') if article.DateOfDeleted else 'Unknown'
                })
                
                # Xóa file từ Cloudinary
                for doc in article.documents:
                    # Tất cả file đều được lưu trên Cloudinary
                    if hasattr(doc, 'cloudinary_public_id') and doc.cloudinary_public_id:
                        try:
                            from app.utils.cloudinary_utils import delete_file_from_cloudinary
                            delete_success = delete_file_from_cloudinary(doc.cloudinary_public_id)
                            if delete_success:
                                logger.info("Deleted from Cloudinary: %s", doc.name)
                            else:
                                logger.warning("Failed to delete from Cloudinary: %s", doc.name)
                        except Exception as e:
                            logger.exception("Error deleting from Cloudinary %s: %s", doc.name, e)
                
                # Xóa từ database
                db.session.delete(article)
                deleted_count += 1
            
            if deleted_count > 0:
                db.session.commit()
                message = f"Auto-cleanup completed: {deleted_count} articles permanently deleted"
                logger.info(message)
                
                # Log chi tiết các article đã xóa
                for article_info in deleted_articles:
                    logger.info(f"Deleted: {article_info['title']} by {article_info['author']} (deleted on {article_info['deleted_date']})")
            else:
                message = "Auto-cleanup: No expired articles found"
                logger.info(message)
                
        except Exception as e:
            db.session.rollback()
            error_message = f"Error in auto-cleanup: {str(e)}"
            logger.exception(error_message)

# Khởi tạo scheduler
scheduler = BackgroundScheduler()

# Thêm job chạy hàng ngày lúc 2:00 AM
scheduler.add_job(
    func=cleanup_expired_articles,
    trigger=CronTrigger(hour=2, minute=0),  # Chạy lúc 2:00 AM hàng ngày
    id='cleanup_expired_articles',
    name='Auto cleanup expired articles in trash',
    replace_existing=True
)

# Thêm job dọn dẹp notifications cũ hơn 30 ngày
def cleanup_old_notifications():
    """Tự động xóa các Notification cũ hơn 30 ngày"""
    with app.app_context():
        try:
            from app.models.document import Notification
            import logging

            # Tạo thư mục logs nếu chưa có
            logs_dir = 'logs'
            os.makedirs(logs_dir, exist_ok=True)

            # Setup logging (không clear handlers here to avoid removing other handlers)
            log_file_path = os.path.join(logs_dir, 'auto_notifications_cleanup.log')
            file_handler = logging.FileHandler(log_file_path, encoding='utf-8')
            file_handler.setLevel(logging.INFO)
            file_handler.setFormatter(logging.Formatter('%(asctime)s - %(levelname)s - %(message)s'))

            logger = logging.getLogger('notifications_cleanup')
            # Avoid adding duplicate handlers if function runs multiple times in same process
            if not any(isinstance(h, logging.FileHandler) and getattr(h, 'baseFilename', None) == os.path.abspath(log_file_path) for h in logger.handlers):
                logger.addHandler(file_handler)
            logger.setLevel(logging.INFO)

            cutoff = get_vn_now().replace(tzinfo=None) - timedelta(days=30)
            old_notifications = Notification.query.filter(Notification.DateOfNotification < cutoff).all()

            deleted_count = 0
            if old_notifications:
                for notif in old_notifications:
                    try:
                        logger.info(f"Auto-deleting notification id={notif.id} content='{notif.content}' date={notif.DateOfNotification}")
                        db.session.delete(notif)
                        deleted_count += 1
                    except Exception as e:
                        logger.error(f"Error deleting notification id={getattr(notif, 'id', 'unknown')}: {e}")

                if deleted_count > 0:
                    db.session.commit()
                    logger.info(f"Auto-cleanup completed: {deleted_count} notifications deleted")
            else:
                logger.info("Auto-cleanup: No old notifications found")

        except Exception as e:
            try:
                db.session.rollback()
            except:
                pass
            # Best-effort logging
            import logging as _logging
            _logging.getLogger('notifications_cleanup').exception(f"Error in auto-cleanup notifications: {e}")


# Lên lịch job chạy hàng ngày lúc 2:05 AM (kế ngay job dọn notifications)
scheduler.add_job(
    func=cleanup_old_notifications,
    trigger=CronTrigger(hour=2, minute=5),  # Chạy lúc 2:05 AM hàng ngày
    id='cleanup_old_notifications',
    name='Auto cleanup notifications older than 30 days',
    replace_existing=True
)

# Khởi động scheduler
scheduler.start()

# Tắt scheduler khi ứng dụng tắt
atexit.register(lambda: scheduler.shutdown())

@app.context_processor
def inject_current_year():
    from datetime import datetime
    return {'current_year': datetime.now().year}

@app.route('/favicon.ico')
def favicon():
    """Handle favicon requests to avoid 404 errors"""
    from flask import send_from_directory, Response
    try:
        # Try to serve SVG favicon (modern browsers support this)
        return send_from_directory(
            os.path.join(app.root_path, 'static'), 
            'favicon.svg', 
            mimetype='image/svg+xml'
        )
    except:
        # Return 204 No Content instead of 404 for favicon
        return Response(status=204)

@app.route('/.well-known/<path:filename>')
def wellknown(filename):
    """Handle .well-known requests (Chrome DevTools, etc.) to avoid 404 spam"""
    from flask import Response
    return Response(status=204)

if __name__ == '__main__':
    with app.app_context():
        # Import all models để đảm bảo tables được tạo
        from app.models.document import (
            UserInfo,
            RoleStaff,
            Department,
            Branch,
            Article,
            Document,
            AccessDetail,
            Notification,
            NotificationSend,
        )
        db.create_all()
    app.run(debug=False, host='127.0.0.1', port=5000)