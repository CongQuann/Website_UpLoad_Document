from flask import Blueprint, request, render_template, redirect, url_for, flash, current_app, send_from_directory, jsonify, Response
from flask_login import login_required, current_user
from werkzeug.utils import secure_filename
import os
import requests
import urllib.parse
from datetime import datetime, timedelta
from sqlalchemy import or_
from app.models.document import Document, Article, AccessDetail, AccessPermission, ArticleStatus, UserInfo, Department, Branch, RoleStaff, Notification, NotificationSend
from app.utils.file_handler import allowed_file
from app.utils.cloudinary_utils import upload_file_to_cloudinary, delete_file_from_cloudinary, is_image_file, upload_image_to_cloudinary, delete_image_from_cloudinary
from config.database import db
from app.utils.timezone_utils import get_vn_now
import logging

logger = logging.getLogger(__name__)

documents_bp = Blueprint('documents', __name__)

@documents_bp.route('/proxy-file/<string:document_id>')
@login_required
def proxy_file(document_id):
    """Proxy route to serve file through local domain (helps with CORS)"""
    # 'requests' and 'Response' are imported at module level
    
    document = Document.query.get_or_404(document_id)
    article = Article.query.get(document.article_id)
    
    # Check access
    if not article.can_user_access(current_user):
        return jsonify({'error': 'Access denied'}), 403
    
    try:
        if document.url:
            # Fetch file from Cloudinary and serve through our domain
            response = requests.get(document.url, timeout=30)
            response.raise_for_status()
            
            return Response(
                response.content,
                mimetype='application/octet-stream',
                headers={
                    'Content-Disposition': f'inline; filename="{document.name}"',
                    'Content-Type': 'application/octet-stream',
                    'Access-Control-Allow-Origin': '*',
                    'Cross-Origin-Resource-Policy': 'cross-origin'
                }
            )
        else:
            return jsonify({'error': 'No file URL'}), 404
    except Exception as e:
        logger.exception("Proxy file error: %s", e)
        return jsonify({'error': str(e)}), 500

def create_access_permissions(article_id, form_data):
    """Tạo phân quyền truy cập cho article với quyền view cho tất cả và luôn thêm admin edit"""
    
    # Check if share all is enabled
    share_all_enabled = form_data.get('share_all_enabled') == 'true'
    
    # LUÔN thêm quyền edit cho tất cả admin (dù có permissions hay không)
    admin_users = UserInfo.query.join(RoleStaff).filter(
        RoleStaff.name.in_(['admin', 'Admin'])
    ).all()

    for admin_user in admin_users:
        # Kiểm tra xem admin đã có access chưa
        existing_access = AccessDetail.query.filter_by(
            article_id=article_id,
            user_id=admin_user.id
        ).first()

        if existing_access:
            # Nếu đã có, cập nhật thành edit
            existing_access.AccessPermission = AccessPermission.edit
        else:
            # Nếu chưa có, tạo mới với quyền edit
            admin_access = AccessDetail()
            admin_access.article_id = article_id
            admin_access.user_id = admin_user.id
            admin_access.AccessPermission = AccessPermission.edit
            db.session.add(admin_access)
    
    # If share all is enabled, grant access to all branches
    if share_all_enabled:
        logger.info("🌐 Share all enabled for article %s - granting access to all branches", article_id)
        all_branches = Branch.query.all()
        for branch in all_branches:
            access = AccessDetail()
            access.article_id = article_id
            access.branch_id = branch.id
            access.AccessPermission = AccessPermission.view
            db.session.add(access)
        logger.info("✅ Granted access to %s branches", len(all_branches))
    else:
        # Normal permission processing when share all is disabled
        
        # Phân quyền cho users - luôn là view (bỏ qua admin users)
        access_users = form_data.getlist('access_users[]')
        for user_id in access_users:
            if user_id:
                # user_id is now UUID string, no need to convert
                
                # Bỏ qua nếu user là admin (vì đã xử lý ở trên)
                user = UserInfo.query.get(user_id)
                if user and user.is_admin():
                    continue
                
                # Kiểm tra xem user đã có access chưa
                existing_access = AccessDetail.query.filter_by(
                    article_id=article_id,
                    user_id=user_id
                ).first()
                
                if not existing_access:
                    access = AccessDetail()
                    access.article_id = article_id
                    access.user_id = user_id
                    access.AccessPermission = AccessPermission.view
                    db.session.add(access)

        # Phân quyền cho departments - luôn là view
        access_departments = form_data.getlist('access_departments[]')
        for dept_id in access_departments:
            if dept_id:
                access = AccessDetail()
                access.article_id = article_id
                access.department_id = dept_id  # UUID string, no conversion needed
                access.AccessPermission = AccessPermission.view
                
                db.session.add(access)

        # Phân quyền cho branches - luôn là view
        access_branches = form_data.getlist('access_branches[]')
        for branch_id in access_branches:
            if branch_id:
                access = AccessDetail()
                access.article_id = article_id
                access.branch_id = branch_id  # UUID string, no conversion needed
                access.AccessPermission = AccessPermission.view
                
                db.session.add(access)

        # Phân quyền cho roles - luôn là view
        access_roles = form_data.getlist('access_roles[]')
        for role_id in access_roles:
            if role_id:
                access = AccessDetail()
                access.article_id = article_id
                access.rolestaff_id = role_id  # UUID string, no conversion needed
                access.AccessPermission = AccessPermission.view
                
                db.session.add(access)
    
    # Cập nhật status dựa trên phân quyền
    update_article_status_based_on_permissions(article_id)


def send_notifications_for_new_article(article_id, current_user):
    """Gửi thông báo cho các user được chia sẻ quyền khi upload bài viết mới"""
    logger.info("🔔 send_notifications_for_new_article called for article_id: %s, user: %s", article_id, getattr(current_user, 'userName', None))
    try:
        article = Article.query.get(article_id)
        if not article:
            logger.warning("❌ Article not found: %s", article_id)
            return

        logger.info("📄 Found article: '%s' by %s", getattr(article, 'title', None), getattr(getattr(article, 'author', None), 'userName', None))

        # Nếu article là private, không gửi thông báo cho ai
        if article.status == ArticleStatus.private:
            logger.info("🔒 Article is private, skipping notifications")
            return

        # Lấy tất cả permissions (không bao gồm admin)
        permissions = AccessDetail.query.filter(
            AccessDetail.article_id == article_id,
            db.or_(
                db.and_(
                    AccessDetail.user_id.isnot(None),
                    ~AccessDetail.user_id.in_(
                        db.session.query(UserInfo.id)
                        .join(RoleStaff)
                        .filter(RoleStaff.name.in_(['admin', 'Admin']))
                    )
                ),
                AccessDetail.department_id.isnot(None),
                AccessDetail.branch_id.isnot(None), 
                AccessDetail.rolestaff_id.isnot(None)
            )
        ).all()

        notified_users = set()  # Để tránh gửi trùng lặp

        # Tạo thông báo cho từng loại permission
        for permission in permissions:
            users_to_notify = []

            if permission.user_id:
                # Direct user permission
                user = UserInfo.query.get(permission.user_id)
                if user and user.id not in notified_users:
                    users_to_notify.append(user)
                    notified_users.add(user.id)

            if permission.department_id:
                # Department permission - notify all users in department (non-admin)
                dept_users = UserInfo.query.join(RoleStaff).filter(
                    UserInfo.department_id == permission.department_id,
                    ~RoleStaff.name.in_(['admin', 'Admin']),
                    UserInfo.id != current_user.id  # Không gửi cho chính tác giả
                ).all()
                for user in dept_users:
                    if user.id not in notified_users:
                        users_to_notify.append(user)
                        notified_users.add(user.id)

            if permission.branch_id:
                # Branch permission - notify all users in branch (non-admin)
                branch_users = UserInfo.query.join(RoleStaff).filter(
                    UserInfo.branch_id == permission.branch_id,
                    ~RoleStaff.name.in_(['admin', 'Admin']),
                    UserInfo.id != current_user.id  # Không gửi cho chính tác giả
                ).all()
                for user in branch_users:
                    if user.id not in notified_users:
                        users_to_notify.append(user)
                        notified_users.add(user.id)

            if permission.rolestaff_id:
                # Role permission - notify all users with role (non-admin)
                role_users = UserInfo.query.join(RoleStaff).filter(
                    UserInfo.role_id == permission.rolestaff_id,
                    ~RoleStaff.name.in_(['admin', 'Admin']),
                    UserInfo.id != current_user.id  # Không gửi cho chính tác giả
                ).all()
                for user in role_users:
                    if user.id not in notified_users:
                        users_to_notify.append(user)
                        notified_users.add(user.id)

            # Tạo thông báo cho từng user
            for user in users_to_notify:
                # Tạo notification
                notification = Notification(
                    content=f"{current_user.name or current_user.userName} đã gửi bài viết '{article.title}' cho bạn",
                    article_id=article.id,
                    author_id=current_user.id
                )
                db.session.add(notification)
                db.session.flush()  # Để có ID

                # Tạo notification_send record
                notification_send = NotificationSend(
                    notification_id=notification.id,
                    user_id=user.id,
                    is_read=False
                )
                db.session.add(notification_send)

        # Commit notifications riêng biệt để tránh rollback toàn bộ transaction
        try:
            logger.info("💾 Committing %s notifications...", len(notified_users))
            db.session.commit()
            logger.info("✅ Successfully committed notifications for %s users", len(notified_users))
        except Exception as commit_error:
            logger.exception("❌ Failed to commit notifications: %s", commit_error)
            # Không raise exception để không làm fail upload process

        logger.info("📢 Sent notifications to %s users for article '%s'", len(notified_users), getattr(article, 'title', None))

    except Exception as e:
        logger.exception("❌ Error sending notifications: %s", e)
        # Không raise exception để không làm fail upload process

def update_article_status_based_on_permissions(article_id):
    """Cập nhật status của article dựa trên phân quyền: private nếu chỉ có tác giả, public nếu có chia sẻ"""
    article = Article.query.get(article_id)
    if not article:
        return
    
    # Lấy tất cả permissions (không bao gồm admin)
    permissions = AccessDetail.query.filter(
        AccessDetail.article_id == article_id,
        db.or_(
            db.and_(
                AccessDetail.user_id.isnot(None),
                ~AccessDetail.user_id.in_(
                    db.session.query(UserInfo.id)
                    .join(RoleStaff)
                    .filter(RoleStaff.name.in_(['admin', 'Admin']))
                )
            ),
            AccessDetail.department_id.isnot(None),
            AccessDetail.branch_id.isnot(None), 
            AccessDetail.rolestaff_id.isnot(None)
        )
    ).all()
    
    # Nếu không có permissions nào cho non-admin users/departments/branches/roles
    # thì article chỉ dành cho tác giả -> status = private
    if not permissions:
        if article.status != ArticleStatus.private:
            article.status = ArticleStatus.private
            logger.info("Updated article %s status to PRIVATE (author only)", article_id)
    else:
        # Có chia sẻ với others -> status = public
        if article.status != ArticleStatus.public:
            article.status = ArticleStatus.public
            logger.info("Updated article %s status to PUBLIC (shared with others)", article_id)

def bulk_update_all_articles_status():
    """Cập nhật status cho tất cả articles dựa trên phân quyền hiện tại"""
    articles = Article.query.filter(Article.status != ArticleStatus.deleted).all()
    updated_count = 0
    
    for article in articles:
        old_status = article.status
        update_article_status_based_on_permissions(article.id)
        if article.status != old_status:
            updated_count += 1
    
    if updated_count > 0:
        db.session.commit()
        logger.info("Bulk updated %s articles status based on permissions", updated_count)
    
    return updated_count

def ensure_author_edit_permission(article_id):
    """Đảm bảo tác giả có quyền edit nếu chỉ có admin permissions"""
    article = Article.query.get(article_id)
    if not article:
        return
    
    # Lấy tất cả permissions hiện tại
    all_permissions = AccessDetail.query.filter_by(article_id=article_id).all()
    
    # Nếu không có permissions nào, không cần làm gì (để article ở trạng thái private)
    if not all_permissions:
        return
    
    # Kiểm tra xem có permissions cho non-admin users không
    has_non_admin_permissions = False
    for perm in all_permissions:
        if perm.user_id:
            perm_user = UserInfo.query.get(perm.user_id)
            if perm_user and not perm_user.is_admin():
                has_non_admin_permissions = True
                break
        elif perm.department_id or perm.branch_id or perm.rolestaff_id:
            # Có permissions cho departments/branches/roles
            has_non_admin_permissions = True
            break
    
    # Nếu chỉ có admin permissions và tác giả không phải admin
    author = UserInfo.query.get(article.author_id)
    if not has_non_admin_permissions and author and not author.is_admin():
        # Kiểm tra xem tác giả đã có access detail chưa
        author_access = AccessDetail.query.filter_by(
            article_id=article_id,
            user_id=author.id
        ).first()
        
        if not author_access:
            # Thêm quyền edit cho tác giả
            author_access = AccessDetail()
            author_access.article_id = article_id
            author_access.user_id = author.id
            author_access.AccessPermission = AccessPermission.edit
            db.session.add(author_access)

@documents_bp.route('/')
def index():
    return render_template('index.html')

@documents_bp.route('/upload', methods=['GET', 'POST'])
@login_required
def upload():
    if request.method == 'POST':
        # Check if this is an AJAX request
        is_ajax = request.headers.get('X-Requested-With') == 'XMLHttpRequest'
        
        uploaded_files = request.files.getlist('files')  # Hỗ trợ multi-file
        title = request.form.get('title', '').strip()
        description = request.form.get('description', '')
        is_public = request.form.get('is_public') == 'on'
        
        if not uploaded_files or all(f.filename == '' for f in uploaded_files):
            if is_ajax:
                return jsonify({
                    'success': False,
                    'message': 'Không có file nào được chọn!'
                }), 400
            flash('Không có file nào được chọn!', 'error')
            return redirect(url_for('documents.upload'))
        
        try:
            # Validate title
            if not title:
                error_msg = 'Vui lòng nhập tiêu đề cho tài liệu!'
                if is_ajax:
                    return jsonify({
                        'success': False,
                        'message': error_msg
                    }), 400
                flash(error_msg, 'error')
                return redirect(url_for('documents.upload'))
            
            # Create article - bắt đầu với status private
            article = Article(
                title=title,
                describeArticle=description or 'Không có mô tả',
                author_id=current_user.id,
                DateOfPosting=datetime.utcnow(),
                status=ArticleStatus.private  # Mặc định là private
            )
            db.session.add(article)
            db.session.flush()  # Get ID without committing
            
            uploaded_count = 0
            
            for file in uploaded_files:
                if file and file.filename != '' and allowed_file(file.filename):
                    filename = secure_filename(file.filename)
                    original_name = file.filename
                    file_extension = filename.rsplit('.', 1)[1].lower() if '.' in filename else ''
                    
                    # Upload tất cả file lên Cloudinary
                    cloudinary_public_id = None
                    cloudinary_url = None
                    file_size = 0
                    
                    try:
                        # Reset file pointer to beginning
                        file.seek(0)
                        
                        # Upload file lên Cloudinary
                        cloudinary_result = upload_file_to_cloudinary(file, folder="documents")
                        if cloudinary_result:
                            cloudinary_public_id = cloudinary_result['public_id']
                            cloudinary_url = cloudinary_result['url']
                            file_size = cloudinary_result.get('bytes', 0) / (1024 * 1024)  # Convert to MB
                            logger.info("✓ Uploaded %s to Cloudinary: %s", filename, cloudinary_url)
                        else:
                            logger.warning("✗ Failed to upload %s to Cloudinary, not saving file", filename)
                            continue  # Skip this file if Cloudinary upload fails
                    except Exception as e:
                        logger.exception("✗ Cloudinary upload error for %s: %s", filename, e)
                        continue  # Skip this file if error occurs
                    
                    # Create document với Cloudinary URL
                    document = Document(
                        name=filename,  # Use original filename
                        type=file_extension,
                        size=file_size,
                        article_id=article.id,
                        url=cloudinary_url,  # Luôn là Cloudinary URL
                        cloudinary_public_id=cloudinary_public_id
                    )
                    
                    db.session.add(document)
                    uploaded_count += 1
            
            # Tạo phân quyền truy cập
            try:
                create_access_permissions(article.id, request.form)
                # Đảm bảo tác giả có quyền edit nếu chỉ có admin permissions
                ensure_author_edit_permission(article.id)
                # Status sẽ được tự động cập nhật bởi create_access_permissions
            except Exception as perm_error:
                import traceback
                traceback.print_exc()
                # Continue without failing the whole upload
            
            db.session.commit()
            
            # Gửi thông báo cho các user được chia sẻ quyền
            logger.debug("DEBUG: Calling send_notifications_for_new_article for article %s", article.id)
            send_notifications_for_new_article(article.id, current_user)
            logger.debug("DEBUG: Finished calling send_notifications_for_new_article")
            
            logger.debug("DEBUG: About to return success response")
            if is_ajax:
                return jsonify({
                    'success': True,
                    'message': f'Đã upload thành công {uploaded_count} file!'
                })
            
            flash(f'Đã upload thành công {uploaded_count} file!', 'success')
            return redirect(url_for('documents.list'))
            
        except Exception as e:
            db.session.rollback()
            error_msg = f'Có lỗi xảy ra khi upload file: {str(e)}'
            
            # Log lỗi để debug
            import traceback
            traceback.print_exc()
            
            if is_ajax:
                return jsonify({
                    'success': False,
                    'message': error_msg
                }), 500
            
            flash(error_msg, 'error')
            return redirect(url_for('documents.upload'))
    
    # Lấy data cho form - chỉ lấy ít dữ liệu ban đầu, loại bỏ admin users
    users = UserInfo.query.join(RoleStaff)\
        .filter(
            UserInfo.id != current_user.id,
            ~RoleStaff.name.in_(['admin', 'Admin'])  # Loại bỏ admin
        ).limit(5).all()
    departments = Department.query.limit(5).all()
    branches = Branch.query.limit(5).all()
    roles = RoleStaff.query.filter(RoleStaff.name.ilike('%admin%') == False).limit(5).all()
    
    # Đếm tổng số items để biết có cần phân trang không - loại bỏ admin users
    total_users = UserInfo.query.join(RoleStaff)\
        .filter(
            UserInfo.id != current_user.id,
            ~RoleStaff.name.in_(['admin', 'Admin'])  # Loại bỏ admin
        ).count()
    total_departments = Department.query.count()
    total_branches = Branch.query.count()
    total_roles = RoleStaff.query.filter(RoleStaff.name.ilike('%admin%') == False).count()
    
    return render_template('upload.html', 
                         users=users, 
                         departments=departments, 
                         branches=branches, 
                         roles=roles,
                         total_users=total_users,
                         total_departments=total_departments,
                         total_branches=total_branches,
                         total_roles=total_roles)

@documents_bp.route('/documents')
@login_required
def list():
    # Get filter, search and pagination parameters from URL
    filter_type = request.args.get('filter', 'all')  # 'all', 'private', 'shared_with_me', 'shared_by_me'
    search_query = request.args.get('search', '').strip()
    page = request.args.get('page', 1, type=int)
    per_page = 10  # Number of articles per page
    
    # Base query for articles that user has access to (exclude deleted ones)
    base_query = db.session.query(Article)\
        .outerjoin(AccessDetail)\
        .filter(Article.status != ArticleStatus.deleted)
    
    # Apply search filter if provided - only search in title and author
    if search_query:
        search_pattern = f'%{search_query}%'
        base_query = base_query.join(UserInfo, Article.author_id == UserInfo.id)\
            .filter(
                db.or_(
                    Article.title.ilike(search_pattern),
                    UserInfo.name.ilike(search_pattern),
                    UserInfo.userName.ilike(search_pattern)
                )
            )
    
    # Apply specific filters and create final query
    if filter_type == 'private':
        if current_user.is_admin():
            # Admin: See all private articles from all users
            final_query = base_query.filter(
                Article.status == ArticleStatus.private
            ).distinct()
        else:
            # Regular user: Only user's private articles
            final_query = base_query.filter(
                Article.author_id == current_user.id,
                Article.status == ArticleStatus.private
            ).distinct()
    
    elif filter_type == 'public':
        if current_user.is_admin():
            # Admin: See all public articles from all users
            final_query = base_query.filter(
                Article.status == ArticleStatus.public
            ).distinct()
        else:
            # Regular user: Public articles they have access to
            final_query = base_query.filter(
                Article.status == ArticleStatus.public,
                db.or_(
                    Article.author_id == current_user.id,  # Their own public articles
                    db.or_(
                        AccessDetail.user_id == current_user.id,  # Direct user access
                        AccessDetail.department_id == current_user.department_id,  # Department access
                        AccessDetail.branch_id == current_user.branch_id,  # Branch access
                        AccessDetail.rolestaff_id == current_user.role_id  # Role access
                    )
                )
            ).distinct()
        
    elif filter_type == 'shared_with_me':
        # Articles shared with this user (public articles by others that user has access to)
        final_query = base_query.filter(
            Article.author_id != current_user.id,  # Not authored by current user
            Article.status == ArticleStatus.public,  # Public articles
            db.or_(
                AccessDetail.user_id == current_user.id,  # Direct user access
                AccessDetail.department_id == current_user.department_id,  # Department access
                AccessDetail.branch_id == current_user.branch_id,  # Branch access
                AccessDetail.rolestaff_id == current_user.role_id  # Role access
            )
        ).distinct()
        
    elif filter_type == 'shared_by_me':
        # Public articles authored by current user (articles they shared)
        final_query = base_query.filter(
            Article.author_id == current_user.id,
            Article.status == ArticleStatus.public
        ).distinct()
        
    else:  # 'all' or any other value
        if current_user.is_admin():
            # Admin: See all articles (both private and public) from all users
            final_query = base_query.distinct()
        else:
            # Regular user: All articles user has access to
            final_query = base_query.filter(
                db.or_(
                    Article.author_id == current_user.id,  # User is author
                    db.and_(
                        Article.status == ArticleStatus.public,  # Only public articles can be accessed via permissions
                        db.or_(
                            AccessDetail.user_id == current_user.id,  # Direct user access
                            AccessDetail.department_id == current_user.department_id,  # Department access
                            AccessDetail.branch_id == current_user.branch_id,  # Branch access
                            AccessDetail.rolestaff_id == current_user.role_id  # Role access
                        )
                    )
                )
            ).distinct()
    
    # Order by creation date (newest first) and paginate
    final_query = final_query.order_by(Article.DateOfPosting.desc())
    
    # Paginate the query
    articles_pagination = final_query.paginate(
        page=page,
        per_page=per_page,
        error_out=False
    )
    
    articles = articles_pagination.items
    
    # Add edit permission info for each article
    for article in articles:
        article.can_edit = article.can_user_edit(current_user)
    
    return render_template('documents.html', 
                         articles=articles, 
                         current_filter=filter_type,
                         pagination=articles_pagination,
                         search_query=search_query)

@documents_bp.route('/api/search-suggestions')
@login_required
def search_suggestions():
    """API endpoint to get search suggestions"""
    query = request.args.get('q', '').strip()
    limit = request.args.get('limit', 5, type=int)
    
    if not query or len(query) < 2:
        return jsonify([])
    
    search_pattern = f'%{query}%'
    
    # Base query for articles that user has access to (exclude deleted ones)
    base_query = db.session.query(Article)\
        .outerjoin(AccessDetail)\
        .filter(Article.status != ArticleStatus.deleted)
    
    # Join with UserInfo for author search
    base_query = base_query.join(UserInfo, Article.author_id == UserInfo.id)
    
    # Apply search filter - only search in title and author
    base_query = base_query.filter(
        db.or_(
            Article.title.ilike(search_pattern),
            UserInfo.name.ilike(search_pattern),
            UserInfo.userName.ilike(search_pattern)
        )
    )
    
    # Apply access control based on user role
    if current_user.is_admin():
        # Admin: See all articles
        final_query = base_query.distinct()
    else:
        # Regular user: Only articles they have access to
        final_query = base_query.filter(
            db.or_(
                Article.author_id == current_user.id,  # User is author
                db.and_(
                    Article.status == ArticleStatus.public,  # Only public articles can be accessed via permissions
                    db.or_(
                        AccessDetail.user_id == current_user.id,  # Direct user access
                        AccessDetail.department_id == current_user.department_id,  # Department access
                        AccessDetail.branch_id == current_user.branch_id,  # Branch access
                        AccessDetail.rolestaff_id == current_user.role_id  # Role access
                    )
                )
            )
        ).distinct()
    
    # Order by relevance and creation date, limit results
    final_query = final_query.order_by(Article.DateOfPosting.desc()).limit(limit)
    
    articles = final_query.all()
    
    suggestions = []
    for article in articles:
        suggestions.append({
            'id': article.id,
            'title': article.title,
            'author': article.author.name or article.author.userName,
            'date': article.DateOfPosting.strftime('%d/%m/%Y'),
            'status': article.status.value,
            'url': url_for('documents.view_article', article_id=article.id)
        })
    
    return jsonify(suggestions)

@documents_bp.route('/api/trash-search-suggestions')
@login_required
def trash_search_suggestions():
    """API endpoint to get trash search suggestions"""
    query = request.args.get('q', '').strip()
    limit = request.args.get('limit', 5, type=int)
    
    if not query or len(query) < 2:
        return jsonify([])
    
    search_pattern = f'%{query}%'
    
    # Base query for deleted articles
    if not current_user.is_admin():
        # User chỉ xem được article trong thùng rác của mình
        base_query = db.session.query(Article)\
            .filter(
                Article.status == ArticleStatus.deleted,
                Article.author_id == current_user.id
            )
    else:
        # Admin xem được tất cả article trong thùng rác
        base_query = db.session.query(Article)\
            .filter(Article.status == ArticleStatus.deleted)
    
    # Join with UserInfo for author search
    base_query = base_query.join(UserInfo, Article.author_id == UserInfo.id)
    
    # Apply search filter - search in title, description and author
    base_query = base_query.filter(
        db.or_(
            Article.title.ilike(search_pattern),
            Article.describeArticle.ilike(search_pattern),
            UserInfo.name.ilike(search_pattern),
            UserInfo.userName.ilike(search_pattern)
        )
    )
    
    # Order by deletion date (newest first) and limit results
    final_query = base_query.order_by(Article.DateOfDeleted.desc()).limit(limit)
    
    articles = final_query.all()
    
    suggestions = []
    for article in articles:
        # Check if article is expired (older than 7 days)
        from datetime import datetime, timedelta
        is_expired = False
        days_left = 0
        if article.DateOfDeleted:
            seven_days_ago = datetime.utcnow() - timedelta(days=7)
            is_expired = article.DateOfDeleted <= seven_days_ago
            if not is_expired:
                days_left = (article.DateOfDeleted + timedelta(days=7) - datetime.utcnow()).days
        
        suggestions.append({
            'id': article.id,
            'title': article.title,
            'description': article.describeArticle[:100] + '...' if article.describeArticle and len(article.describeArticle) > 100 else article.describeArticle or '',
            'author': article.author.name or article.author.userName,
            'date_deleted': article.DateOfDeleted.strftime('%d/%m/%Y %H:%M') if article.DateOfDeleted else '',
            'is_expired': is_expired,
            'days_left': days_left,
            'files_count': len(article.documents) if article.documents else 0,
            'can_restore': not is_expired,
            'can_delete': True
        })
    
    return jsonify(suggestions)

@documents_bp.route('/download/<string:document_id>')
@login_required
def download_document(document_id):
    from flask import redirect, Response, send_file
    import tempfile
    import os
    
    document = Document.query.get_or_404(document_id)
    
    # Check if user has access to this document
    has_access = db.session.query(AccessDetail)\
        .filter(
            AccessDetail.article_id == document.article_id,
            db.or_(
                AccessDetail.user_id == current_user.id,
                AccessDetail.department_id == current_user.department_id,
                AccessDetail.branch_id == current_user.branch_id,
                AccessDetail.rolestaff_id == current_user.role_id
            )
        ).first()
    
    # Check if user is the author or admin
    article = Article.query.get(document.article_id)
    is_author = article.author_id == current_user.id
    is_admin = current_user.is_admin() if hasattr(current_user, 'is_admin') else False
    
    if not (has_access or is_author or is_admin):
        logger.warning("Access denied for user %s to document %s", current_user.id, document.id)
        logger.debug("Has access: %s, Is author: %s, Is admin: %s", has_access, is_author, is_admin)
        flash('Bạn không có quyền truy cập file này!', 'error')
        return redirect(url_for('documents.list'))
    
    try:
        logger.info("Download request for document: %s", document.name)
        logger.debug("Document URL: %s", document.url)
        logger.debug("Cloudinary Public ID: %s", getattr(document, 'cloudinary_public_id', 'None'))
        
        # Method: Sử dụng Cloudinary với resource type phù hợp
        if document.url and hasattr(document, 'cloudinary_public_id') and document.cloudinary_public_id:
            try:
                from app.utils.cloudinary_utils import get_signed_download_url
                import requests
                import tempfile
                
                logger.debug("Attempting to download via Cloudinary...")
                
                # Xác định resource type từ file extension
                file_ext = document.name.lower().split('.')[-1] if '.' in document.name else ''
                if file_ext in ['pdf', 'doc', 'docx', 'txt', 'xls', 'xlsx', 'ppt', 'pptx', 'zip', 'rar', '7z', 'tar', 'gz', 'bz2']:
                    resource_type = "raw"
                elif file_ext in ['jpg', 'jpeg', 'png', 'gif', 'webp', 'bmp', 'tiff', 'svg']:
                    resource_type = "image"
                elif file_ext in ['mp4', 'avi', 'mov', 'wmv', 'flv', 'webm']:
                    resource_type = "video"
                else:
                    resource_type = "raw"  # Default
                
                logger.debug("Using resource_type: %s for file: %s", resource_type, document.name)
                
                # Tạo signed download URL
                download_url = get_signed_download_url(
                    document.cloudinary_public_id, 
                    document.name,
                    resource_type
                )
                
                if download_url:
                    logger.debug("Generated download URL: %s", download_url)
                    
                    # Thử download file
                    response = requests.get(download_url, timeout=30, stream=True)
                    
                    if response.status_code == 200:
                        logger.info("✅ Download successful via Cloudinary for %s", document.name)
                        
                        # Tạo file tạm thời
                        temp_file = tempfile.NamedTemporaryFile(delete=False)
                        
                        # Ghi content vào file tạm
                        for chunk in response.iter_content(chunk_size=8192):
                            if chunk:
                                temp_file.write(chunk)
                        temp_file.close()
                        
                        # Trả về file
                        return send_file(
                            temp_file.name,
                            as_attachment=True,
                            download_name=document.name,
                            mimetype='application/octet-stream'
                        )
                    else:
                        logger.warning("❌ Download failed for %s: Status %s", document.name, response.status_code)
                else:
                    logger.warning("❌ Could not generate download URL for %s", document.name)
                        
            except Exception as e:
                logger.exception("❌ Cloudinary download failed for %s: %s", document.name, e)
        
        # Fallback: Try local file download
        elif document.url:
            logger.debug("Using fallback URL for legacy file: %s", document.url)
            # Fallback: redirect trực tiếp đến URL (cho các file cũ)
            return redirect(document.url)
        else:
            logger.warning("No URL found for document %s", document.id)
            flash('URL file không tồn tại!', 'error')
            return redirect(url_for('documents.list'))
    except Exception as e:
        logger.exception("Error downloading document %s: %s", document_id, e)
        flash(f'Có lỗi khi tải file: {str(e)}', 'error')
        return redirect(url_for('documents.list'))

@documents_bp.route('/download-alt/<string:document_id>')
@login_required  
def download_document_alternative(document_id):
    """Alternative download method using Cloudinary API"""
    from flask import redirect, Response
    
    document = Document.query.get_or_404(document_id)
    
    # Check permissions (same as main download)
    has_access = db.session.query(AccessDetail)\
        .filter(
            AccessDetail.article_id == document.article_id,
            db.or_(
                AccessDetail.user_id == current_user.id,
                AccessDetail.department_id == current_user.department_id,
                AccessDetail.branch_id == current_user.branch_id,
                AccessDetail.rolestaff_id == current_user.role_id
            )
        ).first()
    
    article = Article.query.get(document.article_id)
    is_author = article.author_id == current_user.id
    is_admin = current_user.is_admin() if hasattr(current_user, 'is_admin') else False
    
    if not (has_access or is_author or is_admin):
        flash('Bạn không có quyền truy cập file này!', 'error')
        return redirect(url_for('documents.list'))
    
    try:
        logger.info("Alternative download for: %s", document.name)
        
        if hasattr(document, 'cloudinary_public_id') and document.cloudinary_public_id:
            # Sử dụng Cloudinary API để download
            import cloudinary.api
            import requests
            
            try:
                # Lấy resource info từ Cloudinary
                resource_info = cloudinary.api.resource(
                    document.cloudinary_public_id,
                    resource_type="auto"
                )
                
                download_url = resource_info.get('secure_url')
                logger.debug("Got download URL from API: %s", download_url)
                
                if download_url:
                    # Download file content
                    response = requests.get(download_url, timeout=30)
                    response.raise_for_status()
                    
                    return Response(
                        response.content,
                        headers={
                            'Content-Disposition': f'attachment; filename="{document.name}"',
                            'Content-Type': 'application/octet-stream',
                            'Content-Length': str(len(response.content))
                        }
                    )
                else:
                    raise Exception("No download URL found in resource info")
                    
            except Exception as api_error:
                logger.exception("Cloudinary API error for %s: %s", document.name, api_error)
                # Fallback to original URL method
                if document.url:
                    return redirect(document.url)
                else:
                    raise Exception("No fallback URL available")
        else:
            # No cloudinary public id, use original URL
            if document.url:
                return redirect(document.url)
            else:
                raise Exception("No URL available for download")
                
    except Exception as e:
        logger.exception("Alternative download error for %s: %s", document.name, e)
        flash(f'Không thể tải file: {str(e)}', 'error')
        return redirect(url_for('documents.list'))

@documents_bp.route('/download-public/<string:document_id>')
@login_required  
def download_document_public(document_id):
    """Download using public Cloudinary URL transformation"""
    from flask import redirect
    
    document = Document.query.get_or_404(document_id)
    
    # Check permissions (simplified)
    article = Article.query.get(document.article_id)
    is_author = article.author_id == current_user.id
    is_admin = current_user.is_admin() if hasattr(current_user, 'is_admin') else False
    
    if not (is_author or is_admin):
        flash('Bạn không có quyền truy cập file này!', 'error')
        return redirect(url_for('documents.list'))
    
    try:
        logger.info("Public download for: %s", document.name)
        
        if hasattr(document, 'cloudinary_public_id') and document.cloudinary_public_id:
            import cloudinary.utils
            
            # Tạo URL public với transformation download
            try:
                # Thử với resource_type image (cho PDF)
                public_url = cloudinary.utils.cloudinary_url(
                    document.cloudinary_public_id,
                    resource_type="image",
                    secure=True,
                    flags="attachment"
                )[0]
                
                logger.debug("Generated public download URL: %s", public_url)
                return redirect(public_url)
                
            except Exception as e:
                logger.exception("Failed to create public URL for %s: %s", document.name, e)
                # Fallback to original URL
                if document.url:
                    return redirect(document.url)
                else:
                    flash('Không thể tạo URL download!', 'error')
                    return redirect(url_for('documents.list'))
        else:
            if document.url:
                return redirect(document.url)
            else:
                flash('Không có URL để download!', 'error')
                return redirect(url_for('documents.list'))
                
    except Exception as e:
        logger.exception("Public download error for %s: %s", document.name, e)
        flash(f'Lỗi download: {str(e)}', 'error')
        return redirect(url_for('documents.list'))

@documents_bp.route('/delete/<string:article_id>', methods=['POST'])
@login_required
def delete_article(article_id):
    # Check if this is an AJAX request
    is_ajax = request.headers.get('X-Requested-With') == 'XMLHttpRequest'
    
    article = Article.query.get(article_id)
    if not article:
        if is_ajax:
            return jsonify({'success': False, 'message': 'Tài liệu không tồn tại!'})
        flash('Tài liệu không tồn tại!', 'error')
        return redirect(url_for('documents.list'))
    
    # Check if user is the author, admin, or has edit permission
    has_edit_access = db.session.query(AccessDetail)\
        .filter(
            AccessDetail.article_id == article.id,
            AccessDetail.AccessPermission == AccessPermission.edit,
            db.or_(
                AccessDetail.user_id == current_user.id,
                AccessDetail.department_id == current_user.department_id,
                AccessDetail.branch_id == current_user.branch_id,
                AccessDetail.rolestaff_id == current_user.role_id
            )
        ).first()
    
    if not (article.author_id == current_user.id or current_user.is_admin() or has_edit_access):
        if is_ajax:
            return jsonify({'success': False, 'message': 'Bạn không có quyền xóa file này!'})
        flash('Bạn không có quyền xóa file này!', 'error')
        return redirect(url_for('documents.list'))
    
    try:
        # Move article to trash instead of permanently deleting
        article.move_to_trash()
        db.session.commit()
        
        restore_status = article.statusRestore.name.title() if article.statusRestore else "Không xác định"
        success_message = f'Tài liệu đã được chuyển vào thùng rác! Status hiện tại ({restore_status}) đã được lưu để khôi phục. Sẽ bị xóa vĩnh viễn sau 7 ngày.'
        
        if is_ajax:
            return jsonify({'success': True, 'message': success_message})
        flash(success_message, 'success')
    except Exception as e:
        db.session.rollback()
        error_message = f'Có lỗi xảy ra khi xóa tài liệu: {str(e)}'
        
        if is_ajax:
            return jsonify({'success': False, 'message': error_message})
        flash(error_message, 'error')
    
    return redirect(url_for('documents.list'))

@documents_bp.route('/preview/<string:document_id>')
@login_required
def preview_document(document_id):
    document = Document.query.get_or_404(document_id)
    article = Article.query.get(document.article_id)
    
    # Check if user has access to this document
    if not article.can_user_access(current_user):
        flash('Bạn không có quyền truy cập file này!', 'error')
        return redirect(url_for('documents.list'))
    
    if not document.can_preview():
        flash('File này không thể xem trước!', 'error')
        return redirect(url_for('documents.list'))
    
    # All files are now stored on Cloudinary
    return render_template('preview.html', document=document, article=article)


@documents_bp.route('/article/<string:article_id>')
@login_required
def view_article(article_id):
    """Xem chi tiết article và danh sách người được phân quyền"""
    article = Article.query.get_or_404(article_id)
    
    # Check access
    if not article.can_user_access(current_user):
        flash('Bạn không có quyền truy cập bài viết này!', 'error')
        return redirect(url_for('documents.list'))
    
    access_users = article.get_access_users()
    
    # Check if user can edit this article using the model method
    can_edit = article.can_user_edit(current_user)
    
    return render_template('article_detail.html', article=article, access_users=access_users, can_edit=can_edit)

@documents_bp.route('/edit_article/<string:article_id>', methods=['GET', 'POST'])
@login_required
def edit_article(article_id):
    """Chỉnh sửa article - chỉ admin hoặc người có quyền edit"""
    article = Article.query.get_or_404(article_id)
    
    # Kiểm tra quyền edit sử dụng model method
    if not article.can_user_edit(current_user):
        flash('Bạn không có quyền chỉnh sửa bài viết này!', 'error')
        return redirect(url_for('documents.list'))
    
    if request.method == 'POST':
        # Cập nhật thông tin article
        old_title = article.title
        old_description = article.describeArticle
        
        article.title = request.form.get('title', '').strip()
        article.describeArticle = request.form.get('description', '')

        # Server-side validation: enforce character limits to match DB constraints
        # Removed legacy word-count limits (they caused unexpected rejections).
        TITLE_CHAR_LIMIT = 150
        DESCRIPTION_CHAR_LIMIT = 500

        # Validate title character length
        if article.title and len(article.title) > TITLE_CHAR_LIMIT:
            msg = f'Tiêu đề không được vượt quá {TITLE_CHAR_LIMIT} ký tự.'
            if request.headers.get('Accept', '').find('application/json') != -1 or request.args.get('ajax') == '1':
                return jsonify({'success': False, 'message': msg}), 400
            flash(msg, 'error')
            return redirect(url_for('documents.edit_article', article_id=article.id))

        # Enforce describeArticle character limit to match DB nvarchar(500)
        if article.describeArticle and len(article.describeArticle) > DESCRIPTION_CHAR_LIMIT:
            msg = f'Mô tả không được vượt quá {DESCRIPTION_CHAR_LIMIT} ký tự.'
            if request.headers.get('Accept', '').find('application/json') != -1 or request.args.get('ajax') == '1':
                return jsonify({'success': False, 'message': msg}), 400
            flash(msg, 'error')
            return redirect(url_for('documents.edit_article', article_id=article.id))
        
        # Chỉ cập nhật DateOfPosting nếu có thay đổi nội dung quan trọng
        if old_title != article.title or old_description != article.describeArticle:
            article.DateOfPosting = datetime.now()
        
        # Xử lý xóa file cũ
        delete_files = request.form.getlist('delete_files[]')
        if delete_files:
            for file_id in delete_files:
                try:
                    document = Document.query.get(file_id)  # file_id is UUID string
                    if document and document.article_id == article.id:
                        # All files are stored on Cloudinary
                        if document.cloudinary_public_id:
                            from app.utils.cloudinary_utils import delete_file_from_cloudinary
                            delete_file_from_cloudinary(document.cloudinary_public_id)
                            logger.info("✓ Deleted %s from Cloudinary", document.name)
                        
                        # Xóa từ database
                        db.session.delete(document)
                        
                except Exception as e:
                    flash(f'Lỗi khi xóa file: {str(e)}', 'error')
        
        # Xử lý upload file mới
        new_files = request.files.getlist('new_files')
        uploaded_count = 0
        
        for file in new_files:
            if file and file.filename:
                try:
                    # Kiểm tra file có được phép không
                    if not allowed_file(file.filename):
                        flash(f'File {file.filename} không được phép upload!', 'error')
                        continue
                    
                    filename = secure_filename(file.filename)
                    if not filename:
                        continue
                    
                    original_name = file.filename
                    file_extension = filename.rsplit('.', 1)[1].lower() if '.' in filename else ''
                    
                    # Upload lên Cloudinary
                    cloudinary_public_id = None
                    cloudinary_url = None
                    file_size = 0
                    
                    try:
                        # Reset file pointer to beginning
                        file.seek(0)
                        
                        # Upload file lên Cloudinary
                        from app.utils.cloudinary_utils import upload_file_to_cloudinary
                        cloudinary_result = upload_file_to_cloudinary(file, folder="documents")
                        if cloudinary_result:
                            cloudinary_public_id = cloudinary_result['public_id']
                            cloudinary_url = cloudinary_result['url']
                            file_size = cloudinary_result.get('bytes', 0) / (1024 * 1024)  # Convert to MB
                            logger.info("✓ Uploaded %s to Cloudinary: %s", filename, cloudinary_url)
                        else:
                            logger.warning("✗ Failed to upload %s to Cloudinary, not saving file", filename)
                            continue  # Skip this file if Cloudinary upload fails
                    except Exception as e:
                        logger.exception("✗ Cloudinary upload error for %s: %s", filename, e)
                        continue  # Skip this file if error occurs
                    
                    # Tạo document record với Cloudinary info
                    document = Document()
                    document.name = filename  # Use secure filename
                    document.article_id = article.id
                    document.type = file_extension
                    document.size = file_size
                    document.url = cloudinary_url  # Luôn là Cloudinary URL
                    document.cloudinary_public_id = cloudinary_public_id
                    
                    db.session.add(document)
                    uploaded_count += 1
                    
                except Exception as e:
                    flash(f'Lỗi khi upload file {file.filename}: {str(e)}', 'error')
        
        if uploaded_count > 0:
            flash(f'Đã thêm {uploaded_count} file mới!', 'success')
        
        # Xử lý phân quyền nếu có
        if request.form.get('update_permissions') == 'true':
            # Lưu lại admin permissions trước khi xóa
            admin_permissions = []
            admin_users = UserInfo.query.join(RoleStaff).filter(
                RoleStaff.name.in_(['admin', 'Admin'])
            ).all()
            
            for admin_user in admin_users:
                existing_admin_access = AccessDetail.query.filter_by(
                    article_id=article.id,
                    user_id=admin_user.id
                ).first()
                if existing_admin_access:
                    admin_permissions.append({
                        'user_id': admin_user.id,
                        'permission': existing_admin_access.AccessPermission
                    })
            
            # Xóa tất cả permissions cũ
            AccessDetail.query.filter_by(article_id=article.id).delete()
            
            # Khôi phục admin permissions với quyền edit
            for admin_perm in admin_permissions:
                admin_access = AccessDetail()
                admin_access.article_id = article.id
                admin_access.user_id = admin_perm['user_id']
                admin_access.AccessPermission = AccessPermission.edit  # Luôn là edit cho admin
                db.session.add(admin_access)
            
            # Tạo permissions mới (bao gồm cả admin permissions tự động)
            create_access_permissions(article.id, request.form)
            
            # Đảm bảo tác giả có quyền edit nếu chỉ có admin permissions
            ensure_author_edit_permission(article.id)
            
            # Status sẽ được tự động cập nhật bởi create_access_permissions
        
        try:
            db.session.commit()
            # Kiểm tra xem request có phải AJAX không bằng Accept header
            if request.headers.get('Accept', '').find('application/json') != -1 or request.args.get('ajax') == '1':
                # Trả về JSON response cho AJAX request
                return jsonify({
                    'success': True,
                    'message': 'Cập nhật bài viết thành công!',
                    'redirect_url': url_for('documents.view_article', article_id=article.id)
                })
            else:
                flash('Cập nhật bài viết thành công!', 'success')
                return redirect(url_for('documents.view_article', article_id=article.id))
        except Exception as e:
            db.session.rollback()
            if request.headers.get('Accept', '').find('application/json') != -1 or request.args.get('ajax') == '1':
                return jsonify({
                    'success': False,
                    'message': f'Có lỗi xảy ra: {str(e)}'
                })
            else:
                flash(f'Có lỗi xảy ra: {str(e)}', 'error')
    
    # Lấy dữ liệu cho form phân quyền - loại bỏ admin users
    users = UserInfo.query.join(RoleStaff)\
        .filter(
            UserInfo.id != current_user.id,
            ~RoleStaff.name.in_(['admin', 'Admin'])  # Loại bỏ admin
        ).limit(5).all()
    departments = Department.query.limit(5).all()
    branches = Branch.query.limit(5).all()
    roles = RoleStaff.query.filter(RoleStaff.name.ilike('%admin%') == False).limit(5).all()
    
    # Đếm tổng số items - loại bỏ admin users
    total_users = UserInfo.query.join(RoleStaff)\
        .filter(
            UserInfo.id != current_user.id,
            ~RoleStaff.name.in_(['admin', 'Admin'])  # Loại bỏ admin
        ).count()
    total_departments = Department.query.count()
    total_branches = Branch.query.count()
    total_roles = RoleStaff.query.filter(RoleStaff.name.ilike('%admin%') == False).count()
    
    # Lấy permissions hiện tại - loại bỏ admin permissions khỏi danh sách hiển thị
    current_permissions = AccessDetail.query.join(UserInfo, AccessDetail.user_id == UserInfo.id, isouter=True)\
        .join(RoleStaff, UserInfo.role_id == RoleStaff.id, isouter=True)\
        .filter(
            AccessDetail.article_id == article.id,
            or_(
                AccessDetail.user_id.is_(None),  # Department/Branch/Role permissions
                ~RoleStaff.name.in_(['admin', 'Admin'])  # Loại bỏ admin user permissions
            )
        ).all()
    
    return render_template('edit_article.html', 
                         article=article,
                         users=users, 
                         departments=departments, 
                         branches=branches, 
                         roles=roles,
                         total_users=total_users,
                         total_departments=total_departments,
                         total_branches=total_branches,
                         total_roles=total_roles,
                         current_permissions=current_permissions)

@documents_bp.route('/delete_multiple', methods=['POST'])
@login_required
def delete_multiple():
    """Xóa nhiều articles cùng lúc (chuyển vào thùng rác)"""
    try:
        article_ids = request.form.getlist('document_ids')  # Tên field vẫn giữ để tương thích với JS
        
        if not article_ids:
            flash('Không có bài viết nào được chọn để xóa!', 'error')
            return redirect(url_for('documents.list'))
        
        deleted_count = 0
        restored_statuses = []
        
        for article_id in article_ids:
            try:
                article = Article.query.get(article_id)  # article_id is UUID string
                
                if not article:
                    continue
                
                # Kiểm tra quyền xóa sử dụng method có sẵn
                if not article.can_user_edit(current_user):
                    continue
                
                # Chuyển article vào thùng rác thay vì xóa vĩnh viễn
                old_status = article.status.name if article.status else "private"
                article.move_to_trash()
                
                deleted_count += 1
                restored_statuses.append(f"{article.title}: {old_status}")
                
            except Exception as e:
                logger.exception("Lỗi khi xóa article %s: %s", article_id, e)
                continue
        
        if deleted_count > 0:
            db.session.commit()
            flash(f'Đã chuyển {deleted_count} bài viết vào thùng rác! Có thể khôi phục trong vòng 7 ngày.', 'success')
        else:
            flash('Không thể xóa bài viết nào! Kiểm tra lại quyền truy cập.', 'error')
            
    except Exception as e:
        db.session.rollback()
        flash(f'Có lỗi xảy ra: {str(e)}', 'error')
    
    return redirect(url_for('documents.list'))

@documents_bp.route('/trash')
@login_required 
def trash():
    """Hiển thị thùng rác - chỉ admin và owner xem được"""
    # Get pagination parameters
    page = request.args.get('page', 1, type=int)
    per_page = 10  # Number of articles per page
    search_query = request.args.get('search', '').strip()
    author_filter = request.args.get('author', '').strip()
    status_filter = request.args.get('status', '').strip()
    
    # Base query for deleted articles
    if not current_user.is_admin():
        # User chỉ xem được article trong thùng rác của mình
        base_query = db.session.query(Article)\
            .filter(
                Article.status == ArticleStatus.deleted,
                Article.author_id == current_user.id
            )
        # Get unique authors for this user only
        authors_query = db.session.query(UserInfo)\
            .join(Article, UserInfo.id == Article.author_id)\
            .filter(
                Article.status == ArticleStatus.deleted,
                Article.author_id == current_user.id
            ).distinct()
    else:
        # Admin xem được tất cả article trong thùng rác
        base_query = db.session.query(Article)\
            .filter(Article.status == ArticleStatus.deleted)
        # Get all unique authors who have deleted articles
        authors_query = db.session.query(UserInfo)\
            .join(Article, UserInfo.id == Article.author_id)\
            .filter(Article.status == ArticleStatus.deleted)\
            .distinct()
    
    # Apply search filter if provided
    if search_query:
        search_pattern = f'%{search_query}%'
        base_query = base_query.join(UserInfo, Article.author_id == UserInfo.id)\
            .filter(
                db.or_(
                    Article.title.ilike(search_pattern),
                    Article.describeArticle.ilike(search_pattern)
                )
            )
    
    # Apply author filter if provided
    if author_filter:
        author_pattern = f'%{author_filter}%'
        if 'UserInfo' not in str(base_query):
            base_query = base_query.join(UserInfo, Article.author_id == UserInfo.id)
        base_query = base_query.filter(
            db.or_(
                UserInfo.name.ilike(author_pattern),
                UserInfo.userName.ilike(author_pattern)
            )
        )
    
    # Apply status filter if provided
    if status_filter == 'expired':
        # Articles that are expired (older than 7 days)
        from datetime import datetime, timedelta
        seven_days_ago = datetime.utcnow() - timedelta(days=7)
        base_query = base_query.filter(Article.DateOfDeleted <= seven_days_ago)
    elif status_filter == 'active':
        # Articles that are still within 7 days
        from datetime import datetime, timedelta
        seven_days_ago = datetime.utcnow() - timedelta(days=7)
        base_query = base_query.filter(Article.DateOfDeleted > seven_days_ago)
    
    # Order by deletion date (newest first) and paginate
    final_query = base_query.order_by(Article.DateOfDeleted.desc())
    
    # Paginate the query
    articles_pagination = final_query.paginate(
        page=page,
        per_page=per_page,
        error_out=False
    )
    
    articles = articles_pagination.items
    
    # Get all unique authors for filter dropdown
    all_authors = authors_query.all()
    
    return render_template('trash.html', 
                         articles=articles,
                         pagination=articles_pagination,
                         search_query=search_query,
                         author_filter=author_filter,
                         status_filter=status_filter,
                         all_authors=all_authors)

@documents_bp.route('/restore/<string:document_id>', methods=['POST'])
@login_required
def restore_document(document_id):
    """Khôi phục tài liệu từ thùng rác"""
    document = Document.query.get_or_404(document_id)
    article = Article.query.get(document.article_id)
    
    # Chỉ owner hoặc admin mới restore được
    if not (article.author_id == current_user.id or current_user.is_admin()):
        flash('Bạn không có quyền khôi phục tài liệu này!', 'error')
        return redirect(url_for('documents.trash'))
    
    # Kiểm tra có bị xóa vĩnh viễn chưa
    if article.is_permanently_deleted():
        flash('Tài liệu đã quá hạn khôi phục (7 ngày)!', 'error')
        return redirect(url_for('documents.trash'))
    
    try:
        # Lưu trước khi khôi phục để hiển thị thông báo
        restore_to_status = article.statusRestore.name.title() if article.statusRestore else "Tự động xác định"
        
        article.restore_from_trash()
        db.session.commit()
        flash(f'Đã khôi phục bài viết "{article.title}" thành công về trạng thái: {restore_to_status}!', 'success')
    except Exception as e:
        db.session.rollback()
        flash(f'Có lỗi khi khôi phục: {str(e)}', 'error')
    
    return redirect(url_for('documents.trash'))

@documents_bp.route('/article/restore/<string:article_id>', methods=['POST'])
@login_required
def restore_article(article_id):
    """Khôi phục bài viết từ thùng rác"""
    article = Article.query.get_or_404(article_id)
    
    # Chỉ owner hoặc admin mới restore được
    if not (article.author_id == current_user.id or current_user.is_admin()):
        flash('Bạn không có quyền khôi phục bài viết này!', 'error')
        return redirect(url_for('documents.trash'))
    
    # Kiểm tra có bị xóa vĩnh viễn chưa
    if article.is_permanently_deleted():
        flash('Bài viết đã quá hạn khôi phục (7 ngày)!', 'error')
        return redirect(url_for('documents.trash'))
    
    try:
        # Lưu trước khi khôi phục để hiển thị thông báo
        restore_to_status = article.statusRestore.name.title() if article.statusRestore else "Tự động xác định"
        
        article.restore_from_trash()
        db.session.commit()
        flash(f'Đã khôi phục bài viết "{article.title}" thành công về trạng thái: {restore_to_status}!', 'success')
    except Exception as e:
        db.session.rollback()
        flash(f'Có lỗi khi khôi phục: {str(e)}', 'error')
    
    return redirect(url_for('documents.trash'))

@documents_bp.route('/permanent_delete/<string:document_id>', methods=['POST'])
@login_required
def permanent_delete_document(document_id):
    """Xóa vĩnh viễn tài liệu"""
    document = Document.query.get_or_404(document_id)
    article = Article.query.get(document.article_id)
    
    # Chỉ owner hoặc admin mới xóa vĩnh viễn được
    if not (article.author_id == current_user.id or current_user.is_admin()):
        flash('Bạn không có quyền xóa vĩnh viễn tài liệu này!', 'error')
        return redirect(url_for('documents.trash'))
    
    try:
        article_title = article.title
        
        # Xóa files từ Cloudinary
        for doc in article.documents:
            if doc.cloudinary_public_id:
                from app.utils.cloudinary_utils import delete_file_from_cloudinary
                delete_file_from_cloudinary(doc.cloudinary_public_id)
        
        # Xóa từ database (cascade sẽ xóa documents và access_details)
        db.session.delete(article)
        db.session.commit()
        
        flash(f'Đã xóa vĩnh viễn bài viết "{article_title}"!', 'success')
    except Exception as e:
        db.session.rollback()
        flash(f'Có lỗi khi xóa vĩnh viễn: {str(e)}', 'error')
    
    return redirect(url_for('documents.trash'))

@documents_bp.route('/article/permanent_delete/<string:article_id>', methods=['POST'])
@login_required
def permanent_delete_article(article_id):
    """Xóa vĩnh viễn bài viết"""
    article = Article.query.get_or_404(article_id)
    
    # Chỉ owner hoặc admin mới xóa vĩnh viễn được
    if not (article.author_id == current_user.id or current_user.is_admin()):
        flash('Bạn không có quyền xóa vĩnh viễn bài viết này!', 'error')
        return redirect(url_for('documents.trash'))
    
    try:
        article_title = article.title
        
        # Xóa file từ Cloudinary
        for doc in article.documents:
            # Tất cả file đều được lưu trên Cloudinary
            if doc.cloudinary_public_id:
                try:
                    delete_success = delete_file_from_cloudinary(doc.cloudinary_public_id)
                    if delete_success:
                        logger.info("✓ Deleted %s from Cloudinary", doc.name)
                    else:
                        logger.warning("✗ Failed to delete %s from Cloudinary", doc.name)
                except Exception as e:
                    logger.exception("✗ Error deleting %s from Cloudinary: %s", doc.name, e)
        
        # Xóa từ database (cascade sẽ xóa documents và access_details)
        db.session.delete(article)
        db.session.commit()
        
        flash(f'Đã xóa vĩnh viễn bài viết "{article_title}"!', 'success')
    except Exception as e:
        db.session.rollback()
        flash(f'Có lỗi khi xóa vĩnh viễn: {str(e)}', 'error')
    
    return redirect(url_for('documents.trash'))

@documents_bp.route('/cleanup_expired')
@login_required
def cleanup_expired():
    """Tự động xóa các tài liệu quá 7 ngày trong thùng rác - chỉ admin"""
    if not current_user.is_admin():
        flash('Bạn không có quyền thực hiện chức năng này!', 'error')
        return redirect(url_for('documents.list'))
    
    try:
        from datetime import timedelta
        # Tìm các article đã xóa quá 7 ngày
        expired_articles = Article.query.filter(
            Article.status == ArticleStatus.deleted,
            Article.DateOfDeleted < get_vn_now().replace(tzinfo=None) - timedelta(days=7)
        ).all()
        
        deleted_count = 0
        for article in expired_articles:
            # Xóa files từ Cloudinary
            for doc in article.documents:
                if doc.cloudinary_public_id:
                    from app.utils.cloudinary_utils import delete_file_from_cloudinary
                    delete_file_from_cloudinary(doc.cloudinary_public_id)
            
            # Xóa từ database
            db.session.delete(article)
            deleted_count += 1
        
        db.session.commit()
        flash(f'Đã dọn dẹp {deleted_count} tài liệu hết hạn!', 'success')
    except Exception as e:
        db.session.rollback()
        flash(f'Có lỗi khi dọn dẹp: {str(e)}', 'error')
    
    return redirect(url_for('documents.trash'))

@documents_bp.route('/api/users')
@login_required
def api_get_users():
    """API để lấy danh sách users với phân trang và tìm kiếm backend"""
    page = request.args.get('page', 1, type=int)
    per_page = request.args.get('per_page', 5, type=int)
    search = request.args.get('search', '', type=str).strip()
    department_filter = request.args.get('department', '', type=str).strip()
    find_page_for_id = request.args.get('find_page_for_id', '', type=str)
    
    # Base query - loại trừ current user và admin users
    query = UserInfo.query.join(RoleStaff)\
        .filter(
            UserInfo.id != current_user.id,
            ~RoleStaff.name.in_(['admin', 'Admin'])  # Loại bỏ admin
        )
    
    # Apply search filter - chỉ tìm kiếm trong tên và email, không tìm theo username
    if search:
        search_term = f'%{search}%'
        query = query.filter(
            db.or_(
                UserInfo.name.ilike(search_term),
                UserInfo.email.ilike(search_term)
            )
        )
    
    # Apply department filter
    if department_filter:
        query = query.join(Department).filter(
            Department.name.ilike(f'%{department_filter}%')
        )
    
    # Order by name for consistent results
    query = query.order_by(UserInfo.name.asc(), UserInfo.userName.asc())
    
    # If finding page for specific ID
    if find_page_for_id:
        try:
            target_id = find_page_for_id  # UUID string, no conversion needed
            # Count users before this ID to determine page
            target_user = UserInfo.query.get(target_id)
            if target_user:
                count_before = query.filter(
                    db.or_(
                        UserInfo.name < target_user.name,
                        db.and_(
                            UserInfo.name == target_user.name,
                            UserInfo.userName <= target_user.userName
                        )
                    )
                ).count()
                
                target_page = (count_before // per_page) + 1
                page = target_page
        except:
            pass  # Keep original page if error
    
    # Paginate
    users = query.paginate(
        page=page, 
        per_page=per_page, 
        error_out=False
    )
    
    return jsonify({
        'items': [{
            'id': user.id,
            'name': user.name or user.userName,
            'username': user.userName,
            'email': user.email or '',
            'department': user.department.name if user.department else 'Chưa phân bộ'
        } for user in users.items],
        'total': users.total,
        'pages': users.pages,
        'current_page': users.page,
        'has_next': users.has_next,
        'has_prev': users.has_prev,
        'search': search,
        'department_filter': department_filter,
        'found_on_page': page if find_page_for_id else None
    })

@documents_bp.route('/api/departments')
@login_required
def api_get_departments():
    """API để lấy danh sách departments với phân trang và tìm kiếm backend"""
    page = request.args.get('page', 1, type=int)
    per_page = request.args.get('per_page', 5, type=int)
    search = request.args.get('search', '', type=str).strip()
    find_page_for_id = request.args.get('find_page_for_id', '', type=str)
    
    # Base query
    query = Department.query
    
    # Apply search filter - tìm kiếm theo tên và mô tả
    if search:
        search_term = f'%{search}%'
        query = query.filter(
            db.or_(
                Department.name.ilike(search_term),
                Department.description.ilike(search_term) if hasattr(Department, 'description') else db.text('FALSE')
            )
        )
    
    # Order by name for consistent results
    query = query.order_by(Department.name.asc())
    
    # If finding page for specific ID
    if find_page_for_id:
        try:
            target_id = find_page_for_id  # UUID string, no conversion needed
            target_dept = Department.query.get(target_id)
            if target_dept:
                # Count departments before this one to determine page
                count_before = query.filter(
                    Department.name < target_dept.name
                ).count()
                
                target_page = (count_before // per_page) + 1
                page = target_page
        except:
            pass  # Keep original page if error
    
    # Paginate
    departments = query.paginate(
        page=page, 
        per_page=per_page, 
        error_out=False
    )
    
    return jsonify({
        'items': [{
            'id': dept.id,
            'name': dept.name,
            'user_count': len(dept.users) if hasattr(dept, 'users') else 0
        } for dept in departments.items],
        'total': departments.total,
        'pages': departments.pages,
        'current_page': departments.page,
        'has_next': departments.has_next,
        'has_prev': departments.has_prev,
        'search': search,
        'found_on_page': page if find_page_for_id else None
    })

@documents_bp.route('/api/branches')
@login_required
def api_get_branches():
    """API để lấy danh sách branches với phân trang và tìm kiếm backend"""
    page = request.args.get('page', 1, type=int)
    per_page = request.args.get('per_page', 5, type=int)
    search = request.args.get('search', '', type=str).strip()
    find_page_for_id = request.args.get('find_page_for_id', '', type=str)
    
    # Base query
    query = Branch.query
    
    # Apply search filter - tìm kiếm theo tên và địa chỉ
    if search:
        search_term = f'%{search}%'
        query = query.filter(
            db.or_(
                Branch.name.ilike(search_term),
                Branch.address.ilike(search_term) if hasattr(Branch, 'address') else db.text('FALSE'),
                Branch.code.ilike(search_term) if hasattr(Branch, 'code') else db.text('FALSE')
            )
        )
    
    # Order by name for consistent results
    query = query.order_by(Branch.name.asc())
    
    # If finding page for specific ID
    if find_page_for_id:
        try:
            target_id = find_page_for_id  # UUID string, no conversion needed
            target_branch = Branch.query.get(target_id)
            if target_branch:
                # Count branches before this one to determine page
                count_before = query.filter(
                    Branch.name < target_branch.name
                ).count()
                
                target_page = (count_before // per_page) + 1
                page = target_page
        except:
            pass  # Keep original page if error
    
    # Paginate
    branches = query.paginate(
        page=page, 
        per_page=per_page, 
        error_out=False
    )
    
    return jsonify({
        'items': [{
            'id': branch.id,
            'name': branch.name,
            'code': getattr(branch, 'code', ''),
            'address': getattr(branch, 'address', '')
        } for branch in branches.items],
        'total': branches.total,
        'pages': branches.pages,
        'current_page': branches.page,
        'has_next': branches.has_next,
        'has_prev': branches.has_prev,
        'search': search,
        'found_on_page': page if find_page_for_id else None
    })

@documents_bp.route('/api/branches/all')
@login_required
def api_get_all_branches():
    """API để lấy tất cả branches (không phân trang) - dùng cho chia sẻ tất cả"""
    try:
        # Lấy tất cả branches từ database
        branches = Branch.query.order_by(Branch.name.asc()).all()
        
        return jsonify({
            'success': True,
            'items': [{
                'id': branch.id,
                'name': branch.name,
                'code': getattr(branch, 'code', ''),
                'address': getattr(branch, 'address', '')
            } for branch in branches],
            'total': len(branches)
        })
    except Exception as e:
        return jsonify({
            'success': False,
            'message': f'Lỗi khi lấy danh sách chi nhánh: {str(e)}'
        }), 500

@documents_bp.route('/api/roles')
@login_required
def api_get_roles():
    """API để lấy danh sách roles với phân trang và tìm kiếm backend (loại trừ admin)"""
    page = request.args.get('page', 1, type=int)
    per_page = request.args.get('per_page', 5, type=int)
    search = request.args.get('search', '', type=str).strip()
    find_page_for_id = request.args.get('find_page_for_id', '', type=str)
    
    # Base query - loại trừ admin roles
    query = RoleStaff.query.filter(
        ~RoleStaff.name.ilike('%admin%')
    )
    
    # Apply search filter - tìm kiếm theo tên và mô tả
    if search:
        search_term = f'%{search}%'
        query = query.filter(
            db.or_(
                RoleStaff.name.ilike(search_term),
                RoleStaff.description.ilike(search_term) if hasattr(RoleStaff, 'description') else db.text('FALSE')
            )
        )
    
    # Order by name for consistent results
    query = query.order_by(RoleStaff.name.asc())
    
    # If finding page for specific ID
    if find_page_for_id:
        try:
            target_id = find_page_for_id  # UUID string, no conversion needed
            target_role = RoleStaff.query.get(target_id)
            if target_role:
                # Count roles before this one to determine page
                count_before = query.filter(
                    RoleStaff.name < target_role.name
                ).count()
                
                target_page = (count_before // per_page) + 1
                page = target_page
        except:
            pass  # Keep original page if error
    
    # Paginate
    roles = query.paginate(
        page=page, 
        per_page=per_page, 
        error_out=False
    )
    
    return jsonify({
        'items': [{
            'id': role.id,
            'name': role.name,
            'description': getattr(role, 'description', ''),
            'user_count': len(role.users) if hasattr(role, 'users') else 0
        } for role in roles.items],
        'total': roles.total,
        'pages': roles.pages,
        'current_page': roles.page,
        'has_next': roles.has_next,
        'has_prev': roles.has_prev,
        'search': search,
        'found_on_page': page if find_page_for_id else None
    })

@documents_bp.route('/admin/update-all-status', methods=['POST'])
@login_required
def admin_update_all_status():
    """Admin route để cập nhật status cho tất cả articles dựa trên permissions"""
    # Chỉ admin mới có thể thực hiện
    if not current_user.is_admin():
        flash('Bạn không có quyền thực hiện thao tác này!', 'error')
        return redirect(url_for('documents.list'))
    
    try:
        updated_count = bulk_update_all_articles_status()
        flash(f'Đã cập nhật status cho {updated_count} bài viết dựa trên phân quyền!', 'success')
    except Exception as e:
        flash(f'Có lỗi xảy ra: {str(e)}', 'error')
    
    return redirect(url_for('documents.list'))

@documents_bp.route('/test-article-status/<string:article_id>')
@login_required
def test_article_status(article_id):
    """Test route để kiểm tra logic status của một article"""
    article = Article.query.get_or_404(article_id)
    
    # Get current permissions (excluding admin)
    permissions = AccessDetail.query.filter(
        AccessDetail.article_id == article_id,
        db.or_(
            db.and_(
                AccessDetail.user_id.isnot(None),
                ~AccessDetail.user_id.in_(
                    db.session.query(UserInfo.id)
                    .join(RoleStaff)
                    .filter(RoleStaff.name.in_(['admin', 'Admin']))
                )
            ),
            AccessDetail.department_id.isnot(None),
            AccessDetail.branch_id.isnot(None), 
            AccessDetail.rolestaff_id.isnot(None)
        )
    ).all()
    
    # Get all permissions (including admin)
    all_permissions = AccessDetail.query.filter_by(article_id=article_id).all()
    
    result = {
        'article_id': article_id,
        'article_title': article.title,
        'current_status': article.status.value,
        'author_id': article.author_id,
        'author_name': article.author.name,
        'non_admin_permissions_count': len(permissions),
        'total_permissions_count': len(all_permissions),
        'should_be_status': 'private' if not permissions else 'public',
        'permissions_details': []
    }
    
    for perm in all_permissions:
        perm_detail = {
            'permission_type': perm.AccessPermission.value,
        }
        if perm.user_id:
            user = UserInfo.query.get(perm.user_id)
            perm_detail['type'] = 'user'
            perm_detail['name'] = user.name if user else 'Unknown'
            perm_detail['is_admin'] = user.is_admin() if user else False
        elif perm.department_id:
            dept = Department.query.get(perm.department_id)
            perm_detail['type'] = 'department'
            perm_detail['name'] = dept.name if dept else 'Unknown'
        elif perm.branch_id:
            branch = Branch.query.get(perm.branch_id)
            perm_detail['type'] = 'branch'
            perm_detail['name'] = branch.name if branch else 'Unknown'
        elif perm.rolestaff_id:
            role = RoleStaff.query.get(perm.rolestaff_id)
            perm_detail['type'] = 'role'
            perm_detail['name'] = role.name if role else 'Unknown'
        
        result['permissions_details'].append(perm_detail)
    
    return jsonify(result)

@documents_bp.route('/api/preview/<string:document_id>')
@login_required
def api_preview_document(document_id):
    """API endpoint để preview document với hỗ trợ DOCX"""
    try:
        logger.debug("🔍 Preview API called for document_id: %s", document_id)
        
        # Tìm document và kiểm tra quyền truy cập
        document = Document.query.get_or_404(document_id)
        article = Article.query.get(document.article_id)
        
        logger.debug("📄 Document found: %s, type: %s", document.name, document.type)
        
        # Kiểm tra quyền truy cập
        if not article.can_user_access(current_user):
            logger.warning("❌ Access denied for user: %s", getattr(current_user, 'userName', None))
            return jsonify({'error': 'Bạn không có quyền truy cập file này!'}), 403
        
        # Kiểm tra file có thể preview được không
        if not document.can_preview():
            logger.warning("❌ Document cannot be previewed: %s", document.type)
            return jsonify({'error': 'File này không thể xem trước!'}), 400
        
        # Lấy URL file
        file_url = document.url
        if not file_url:
            logger.warning("❌ No file URL found for document %s", document_id)
            return jsonify({'error': 'URL file không tồn tại!'}), 404
        
        logger.debug("🌐 File URL: %s", file_url)
        
        # Xử lý theo loại file
        if document.type.lower() == 'docx':
            return handle_office_preview(document, file_url)
        elif document.type.lower() == 'pdf':
            return handle_pdf_preview(document, file_url)
        elif document.type.lower() in ['jpg', 'jpeg', 'png', 'gif']:
            return handle_image_preview(document, file_url)
        elif document.type.lower() == 'txt':
            return handle_text_preview(document, file_url)
        else:
            return jsonify({'error': 'Loại file không được hỗ trợ xem trước'}), 400
            
    except Exception as e:
        logger.exception("💥 Exception in preview API for document %s: %s", document_id, e)
        return jsonify({'error': f'Lỗi khi tải file: {str(e)}'}), 500

def handle_office_preview(document, file_url):
    """Xử lý preview cho DOCX files"""
    logger.debug("📋 Handling Office document: %s", document.type)
    
    # Encode URL để tránh issues với special characters
    file_url_encoded = urllib.parse.quote(file_url, safe=':/?#[]@!$&\'()*+,;=')
    
    # Tạo proxy URL để tránh CORS issues
    proxy_url = url_for('documents.proxy_file', document_id=document.id, _external=True)
    proxy_url_encoded = urllib.parse.quote(proxy_url, safe=':/?#[]@!$&\'()*+,;=')
    
    # Chỉ xử lý DOCX
    if document.type.lower() == 'docx':
        # DOCX hoạt động tốt với Google Docs
        viewers = {
            'google_direct': f"https://docs.google.com/gview?url={file_url_encoded}&embedded=true"
        }
        logger.debug("   📄 Google Docs for DOCX: %s", viewers['google_direct'])
        
        return jsonify({
            'type': 'office',
            'viewers': viewers,
            'original_url': file_url,
            'file_type': document.type.lower(),
            'file_name': document.name,
            'preview_support': 'full'
        })
    
    else:
        # Không hỗ trợ các file office khác
        return jsonify({
            'error': 'Loại file Office này không được hỗ trợ xem trước'
        }), 400

def handle_pdf_preview(document, file_url):
    """Xử lý preview cho PDF files"""
    logger.debug("📄 Handling PDF document")
    
    try:
        response = requests.get(file_url, timeout=30)
        if response.status_code == 200:
            return Response(
                response.content,
                mimetype='application/pdf',
                headers={
                    'Content-Disposition': f'inline; filename="{document.name}"',
                    'Content-Type': 'application/pdf',
                    'Cache-Control': 'public, max-age=3600',
                    'X-Frame-Options': 'SAMEORIGIN'
                }
            )
        else:
            return jsonify({'error': f'Không thể tải PDF (Status: {response.status_code})'}), 500
    except Exception as e:
        return jsonify({'error': f'Lỗi khi tải PDF: {str(e)}'}), 500

def handle_image_preview(document, file_url):
    """Xử lý preview cho image files"""
    logger.debug("🖼️ Handling image document")
    
    return jsonify({
        'type': 'image',
        'original_url': file_url,
        'file_type': document.type.lower(),
        'file_name': document.name,
        'preview_support': 'image'
    })

def handle_text_preview(document, file_url):
    """Xử lý preview cho text files"""
    logger.debug("📝 Handling text document")
    
    try:
        response = requests.get(file_url, timeout=30)
        if response.status_code == 200:
            try:
                # Try to decode as UTF-8, fallback to latin-1 if needed
                content = response.content.decode('utf-8')
            except UnicodeDecodeError:
                try:
                    content = response.content.decode('latin-1', errors='ignore')
                except Exception:
                    content = str(response.content)
            
            return jsonify({
                'type': 'text',
                'content': content,
                'original_url': file_url,
                'file_type': document.type.lower(),
                'file_name': document.name,
                'preview_support': 'text'
            })
        else:
            return jsonify({
                'type': 'text',
                'content': None,
                'original_url': file_url,
                'file_type': document.type.lower(),
                'file_name': document.name,
                'preview_support': 'text',
                'error': f'Không thể tải text file (Status: {response.status_code})'
            })
    except Exception as e:
        return jsonify({
            'type': 'text',
            'content': None,
            'original_url': file_url,
            'file_type': document.type.lower(),
            'file_name': document.name,
            'preview_support': 'text',
            'error': f'Lỗi khi tải text file: {str(e)}'
        })

@documents_bp.route('/proxy/office/<string:document_id>')
@login_required
def proxy_office_file(document_id):
    """Proxy Office files với correct headers cho external viewers"""
    try:
        logger.debug("🔗 Proxy request for document_id: %s", document_id)
        
        document = Document.query.get_or_404(document_id)
        article = Article.query.get(document.article_id)
        
        # Kiểm tra quyền truy cập
        if not article.can_user_access(current_user):
            return jsonify({'error': 'Không có quyền truy cập!'}), 403
        
        # Chỉ hỗ trợ Office files
        if not document.is_office_document():
            return jsonify({'error': 'File type không được hỗ trợ!'}), 400
        
        file_url = document.url
        if not file_url:
            return jsonify({'error': 'URL file không tồn tại!'}), 404
        
        logger.debug("🌐 Proxying from: %s", file_url)
        
        # Fetch file từ Cloudinary
        response = requests.get(file_url, timeout=30)
        logger.debug("📥 Response status: %s", response.status_code)
        
        if response.status_code == 200:
            # Set proper content type cho Office files
            content_type_map = {
                'docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
                'xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
                'pptx': 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
                'doc': 'application/msword',
                'xls': 'application/vnd.ms-excel',
                'ppt': 'application/vnd.ms-powerpoint'
            }
            
            content_type = content_type_map.get(document.type.lower(), 'application/octet-stream')
            
            return Response(
                response.content,
                mimetype=content_type,
                headers={
                    'Content-Disposition': f'inline; filename="{document.name}"',
                    'Content-Type': content_type,
                    'Cache-Control': 'public, max-age=3600',
                    'Access-Control-Allow-Origin': '*',
                    'Access-Control-Allow-Methods': 'GET',
                    'Access-Control-Allow-Headers': 'Content-Type',
                }
            )
        else:
            return jsonify({'error': f'Không thể tải file (Status: {response.status_code})'}), 500
            
    except Exception as e:
        logger.exception("💥 Exception in proxy for document %s: %s", document_id, e)
        return jsonify({'error': f'Lỗi proxy: {str(e)}'}), 500


# Notification routes
@documents_bp.route('/api/notifications')
@login_required
def get_notifications():
    """API để lấy danh sách thông báo của user hiện tại"""
    try:
        page = request.args.get('page', 1, type=int)
        per_page = request.args.get('per_page', 10, type=int)

        # Lấy tất cả notification_send records cho user hiện tại
        query = NotificationSend.query\
            .join(Notification)\
            .filter(NotificationSend.user_id == current_user.id)\
            .order_by(Notification.DateOfNotification.desc())

        # Phân trang
        notifications = query.paginate(page=page, per_page=per_page, error_out=False)

        # Đếm số thông báo chưa đọc
        unread_count = NotificationSend.query\
            .join(Notification)\
            .filter(
                NotificationSend.user_id == current_user.id,
                NotificationSend.is_read == False
            ).count()

        result = {
            'notifications': [],
            'unread_count': unread_count,
            'total': notifications.total,
            'pages': notifications.pages,
            'current_page': notifications.page,
            'has_next': notifications.has_next,
            'has_prev': notifications.has_prev
        }

        for notification_send in notifications.items:
            notification = notification_send.notification
            article = notification.article

            result['notifications'].append({
                'id': notification.id,
                'send_id': notification_send.id,
                'content': notification.content,
                'date': notification.DateOfNotification.strftime('%d/%m/%Y %H:%M'),
                'is_read': notification_send.is_read,
                'article': {
                    'id': article.id,
                    'title': article.title,
                    'url': url_for('documents.view_article', article_id=article.id),
                    'status': article.status.value if article.status is not None else None
                } if article else None,
                'author': {
                    'id': notification.author.id,
                    'name': notification.author.name or notification.author.userName
                } if notification.author else None
            })

        return jsonify(result)

    except Exception as e:
        logger.exception("Error getting notifications for user %s: %s", current_user.id if hasattr(current_user, 'id') else None, e)
        return jsonify({'error': 'Có lỗi khi tải thông báo'}), 500


@documents_bp.route('/api/notifications/<string:notification_send_id>/read', methods=['POST'])
@login_required
def mark_notification_read(notification_send_id):
    """API để đánh dấu thông báo đã đọc"""
    try:
        notification_send = NotificationSend.query.get_or_404(notification_send_id)

        # Kiểm tra quyền: chỉ user nhận thông báo mới có thể đánh dấu đã đọc
        if notification_send.user_id != current_user.id:
            return jsonify({'error': 'Không có quyền truy cập'}), 403

        notification_send.is_read = True
        db.session.commit()

        return jsonify({'success': True})

    except Exception as e:
        db.session.rollback()
        logger.exception("Error marking notification read %s: %s", notification_send_id, e)
        return jsonify({'error': 'Có lỗi khi cập nhật thông báo'}), 500


@documents_bp.route('/api/notifications/mark-all-read', methods=['POST'])
@login_required
def mark_all_notifications_read():
    """API để đánh dấu tất cả thông báo đã đọc"""
    try:
        # Cập nhật tất cả notification_send records của user hiện tại thành đã đọc
        NotificationSend.query\
            .filter(
                NotificationSend.user_id == current_user.id,
                NotificationSend.is_read == False
            )\
            .update({'is_read': True})

        db.session.commit()

        return jsonify({'success': True})

    except Exception as e:
        db.session.rollback()
        logger.exception("Error marking all notifications read for user %s: %s", current_user.id if hasattr(current_user, 'id') else None, e)
        return jsonify({'error': 'Có lỗi khi cập nhật thông báo'}), 500