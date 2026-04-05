from flask import Blueprint, request, render_template, redirect, url_for, flash, jsonify
from flask_login import login_user, logout_user, login_required, current_user
from app.models.document import UserInfo
from config.database import db
from datetime import datetime
import re
from app.utils.password_utils import hash_password_simple

auth_bp = Blueprint('auth', __name__)

@auth_bp.route('/login', methods=['GET', 'POST'])
def login():
    if request.method == 'POST':
        username = request.form.get('username')
        password = request.form.get('password')
        
        user = UserInfo.query.filter_by(userName=username).first()
        
        if user and user.check_password(password):
            login_user(user)
            if user.resetPassword:
                # Redirect to force change password page if resetPassword is True
                return redirect(url_for('auth.force_change_password'))
            flash('Đăng nhập thành công!', 'success')
            return redirect(url_for('documents.index'))
        else:
            flash('Tên đăng nhập hoặc mật khẩu không đúng!', 'error')
    return render_template('login.html')
@auth_bp.route('/force_change_password', methods=['GET', 'POST'])
@login_required
def force_change_password():
    if request.method == 'POST':
        new_password = request.form.get('newPassword', '').strip()
        confirm_password = request.form.get('confirmPassword', '').strip()
        if not new_password:
            flash('Vui lòng nhập mật khẩu mới!', 'error')
            return render_template('force_change_password.html')
        if len(new_password) < 6:
            flash('Mật khẩu mới phải có ít nhất 6 ký tự!', 'error')
            return render_template('force_change_password.html')
        if new_password != confirm_password:
            flash('Mật khẩu xác nhận không khớp!', 'error')
            return render_template('force_change_password.html')
        # Update password and resetPassword flag
        current_user.set_password(new_password)
        current_user.resetPassword = False
        db.session.commit()
        flash('Đổi mật khẩu thành công!', 'success')
        return redirect(url_for('documents.index'))
    return render_template('force_change_password.html')

@auth_bp.route('/logout')
@login_required
def logout():
    logout_user()
    flash('Đã đăng xuất thành công!', 'info')
    return redirect(url_for('auth.login'))

@auth_bp.route('/profile')
@login_required
def profile():
    """Hiển thị trang quản lý thông tin cá nhân"""
    # Get all user emails except current user
    all_user_emails = [u.email for u in UserInfo.query.with_entities(UserInfo.email).filter(UserInfo.id != current_user.id).all() if u.email]
    return render_template('profile.html', user=current_user, all_user_emails=all_user_emails)


@auth_bp.route('/check-email')
@login_required
def check_email():
    """AJAX endpoint: check whether an email is used by another user (exclude current user)"""
    q = request.args.get('q', '').strip()
    if not q:
        return jsonify({'exists': False})

    exists = UserInfo.query.filter(UserInfo.email == q, UserInfo.id != current_user.id).first() is not None
    return jsonify({'exists': exists})

@auth_bp.route('/update_profile', methods=['POST'])
@login_required
def update_profile():
    """Cập nhật thông tin cá nhân của người dùng (từng trường riêng lẻ)"""
    try:
        # Check if this is an AJAX request
        is_ajax = request.headers.get('X-Requested-With') == 'XMLHttpRequest'
        
        # Lấy dữ liệu từ form - chỉ cập nhật trường được gửi
        updated_fields = []
        
        # Kiểm tra và cập nhật từng trường riêng lẻ
        if 'name' in request.form:
            name = request.form.get('name', '').strip()
            # So sánh giá trị đã trim để tránh lỗi chỉ khác khoảng trắng
            if name and name != (current_user.name.strip() if current_user.name else ''):
                current_user.name = name
                updated_fields.append('name')

        if 'email' in request.form:
            email = request.form.get('email', '').strip()
            if email and email != current_user.email:
                # Check email format
                email_regex = r'^[^\s@]+@[^\s@]+\.[^\s@]+$'
                if not re.match(email_regex, email):
                    message = 'Email không hợp lệ!'
                    if is_ajax:
                        return jsonify({'success': False, 'message': message})
                    flash(message, 'error')
                    return redirect(url_for('auth.profile'))
                # Check if email already exists
                existing_user = UserInfo.query.filter(UserInfo.email == email, UserInfo.id != current_user.id).first()
                if existing_user:
                    message = 'Email đã tồn tại, vui lòng nhập email khác'
                    if is_ajax:
                        return jsonify({'success': False, 'message': message})
                    flash(message, 'error')
                    return redirect(url_for('auth.profile'))
                current_user.email = email
                updated_fields.append('email')

        if 'phoneNumber' in request.form:
            phone = request.form.get('phoneNumber', '').strip()
            if phone != (current_user.phoneNumber or ''):
                current_user.phoneNumber = phone if phone else None
                updated_fields.append('số điện thoại')

        if 'gender' in request.form:
            gender = request.form.get('gender', '').strip()
            if gender != (current_user.gender or ''):
                current_user.gender = gender if gender else None
                updated_fields.append('giới tính')

        if 'DOB' in request.form:
            dob = request.form.get('DOB', '').strip()
            dob_db = current_user.DOB.strftime('%Y-%m-%d') if current_user.DOB else ''
            if dob != dob_db:
                if dob:
                    try:
                        current_user.DOB = datetime.strptime(dob, '%Y-%m-%d').date()
                    except ValueError:
                        message = 'Định dạng ngày sinh không hợp lệ!'
                        if is_ajax:
                            return jsonify({'success': False, 'message': message})
                        flash(message, 'error')
                        return redirect(url_for('auth.profile'))
                else:
                    current_user.DOB = None
                updated_fields.append('ngày sinh')

        # Lưu vào database
        db.session.commit()
        
        # Thông báo thành công với tên trường đã cập nhật
        if updated_fields:
            fields_text = ', '.join(updated_fields)
            message = f'Cập nhật {fields_text} thành công!'
            if is_ajax:
                return jsonify({'success': True, 'message': message})
            flash(message, 'success')
        else:
            message = 'Không có thông tin nào được cập nhật!'
            if is_ajax:
                return jsonify({'success': False, 'message': message})
            flash(message, 'info')
        
        # Only redirect for non-AJAX requests
        if not is_ajax:
            return redirect(url_for('auth.profile'))
        
        # For AJAX requests that reach here, return success
        return jsonify({'success': True, 'message': 'Cập nhật thông tin thành công!'})
        
    except Exception as e:
        db.session.rollback()
        error_message = f'Có lỗi xảy ra: {str(e)}'
        if is_ajax:
            return jsonify({'success': False, 'message': error_message})
        flash(error_message, 'error')
        return redirect(url_for('auth.profile'))

@auth_bp.route('/change_password', methods=['POST'])
@login_required
def change_password():
    """Thay đổi mật khẩu người dùng"""
    is_ajax = request.headers.get('X-Requested-With') == 'XMLHttpRequest'
    try:
        current_password = request.form.get('currentPassword', '').strip()
        new_password = request.form.get('newPassword', '').strip()
        confirm_password = request.form.get('confirmPassword', '').strip()

        # Validation
        if not current_password:
            message = 'Vui lòng nhập mật khẩu hiện tại!'
            if is_ajax:
                return jsonify({'success': False, 'message': message})
            flash(message, 'error')
            return redirect(url_for('auth.profile'))

        if not new_password:
            message = 'Vui lòng nhập mật khẩu mới!'
            if is_ajax:
                return jsonify({'success': False, 'message': message})
            flash(message, 'error')
            return redirect(url_for('auth.profile'))

        if len(new_password) < 6:
            message = 'Mật khẩu mới phải có ít nhất 6 ký tự!'
            if is_ajax:
                return jsonify({'success': False, 'message': message})
            flash(message, 'error')
            return redirect(url_for('auth.profile'))

        if new_password != confirm_password:
            message = 'Mật khẩu xác nhận không khớp!'
            if is_ajax:
                return jsonify({'success': False, 'message': message})
            flash(message, 'error')
            return redirect(url_for('auth.profile'))

        if current_password == new_password:
            message = 'Mật khẩu mới phải khác mật khẩu hiện tại!'
            if is_ajax:
                return jsonify({'success': False, 'message': message})
            flash(message, 'error')
            return redirect(url_for('auth.profile'))

        # Kiểm tra mật khẩu hiện tại
        if not current_user.check_password(current_password):
            message = 'Mật khẩu hiện tại không đúng!'
            if is_ajax:
                return jsonify({'success': False, 'message': message})
            flash(message, 'error')
            return redirect(url_for('auth.profile'))

        # Cập nhật mật khẩu mới
        current_user.set_password(new_password)
        db.session.commit()

        message = 'Đổi mật khẩu thành công!'
        if is_ajax:
            return jsonify({'success': True, 'message': message})
        flash(message, 'success')

    except Exception as e:
        db.session.rollback()
        message = f'Có lỗi xảy ra: {str(e)}'
        if is_ajax:
            return jsonify({'success': False, 'message': message})
        flash(message, 'error')

    return redirect(url_for('auth.profile'))

@auth_bp.route('/update_avatar', methods=['POST'])
@login_required
def update_avatar():
    """Upload và cập nhật avatar cho user"""
    try:
        if 'avatar' not in request.files:
            return jsonify({'success': False, 'message': 'Không tìm thấy file ảnh!'})
        
        file = request.files['avatar']
        
        if file.filename == '':
            return jsonify({'success': False, 'message': 'Không có file nào được chọn!'})
        
        # Kiểm tra loại file
        allowed_extensions = {'png', 'jpg', 'jpeg', 'gif', 'webp'}
        file_ext = file.filename.rsplit('.', 1)[1].lower() if '.' in file.filename else ''
        
        if file_ext not in allowed_extensions:
            return jsonify({'success': False, 'message': 'Chỉ chấp nhận file ảnh (png, jpg, jpeg, gif, webp)!'})
        
        # Upload lên Cloudinary
        from app.utils.cloudinary_utils import upload_file_to_cloudinary, delete_file_from_cloudinary
        import logging
        import re
        
        logger = logging.getLogger(__name__)
        logger.info(f"Attempting to upload avatar for user {current_user.id}")
        
        # Lưu thông tin avatar cũ để xóa sau khi upload thành công
        old_avatar_url = current_user.avatarUrl
        old_public_id = None
        
        if old_avatar_url:
            # Trích xuất public_id từ URL cũ
            # URL format: https://res.cloudinary.com/{cloud_name}/image/upload/{version}/{public_id}.{format}
            try:
                match = re.search(r'/upload/(?:v\d+/)?(.+?)(?:\.[^.]+)?$', old_avatar_url)
                if match:
                    old_public_id = match.group(1)
                    logger.info(f"Found old avatar public_id: {old_public_id}")
            except Exception as e:
                logger.warning(f"Could not extract public_id from old avatar URL: {e}")
        
        # Upload avatar mới với folder avatars
        result = upload_file_to_cloudinary(file, folder='avatars')
        
        logger.info(f"Upload result: {result}")
        
        if result and 'url' in result:
            # Lưu URL mới vào database
            current_user.avatarUrl = result['url']
            db.session.commit()
            
            logger.info(f"Avatar URL saved: {result['url']}")
            
            # Xóa avatar cũ từ Cloudinary nếu có
            if old_public_id:
                try:
                    deleted = delete_file_from_cloudinary(old_public_id, resource_type='image')
                    if deleted:
                        logger.info(f"Successfully deleted old avatar: {old_public_id}")
                    else:
                        logger.warning(f"Could not delete old avatar: {old_public_id}")
                except Exception as e:
                    logger.error(f"Error deleting old avatar: {e}")
            
            return jsonify({
                'success': True, 
                'message': 'Cập nhật avatar thành công!',
                'avatarUrl': result['url']
            })
        else:
            logger.error(f"Upload failed. Result: {result}")
            return jsonify({'success': False, 'message': f'Không thể upload ảnh lên server! Chi tiết: {str(result)}'})
            
    except Exception as e:
        db.session.rollback()
        return jsonify({'success': False, 'message': f'Có lỗi xảy ra: {str(e)}'})

@auth_bp.route('/delete_avatar', methods=['POST'])
@login_required
def delete_avatar():
    """Xóa avatar của user"""
    try:
        from app.utils.cloudinary_utils import delete_file_from_cloudinary
        import logging
        import re
        
        logger = logging.getLogger(__name__)
        
        # Lấy thông tin avatar hiện tại
        old_avatar_url = current_user.avatarUrl
        
        if not old_avatar_url:
            return jsonify({'success': False, 'message': 'Không có avatar để xóa!'})
        
        # Trích xuất public_id từ URL
        old_public_id = None
        try:
            match = re.search(r'/upload/(?:v\d+/)?(.+?)(?:\.[^.]+)?$', old_avatar_url)
            if match:
                old_public_id = match.group(1)
                logger.info(f"Found avatar public_id to delete: {old_public_id}")
        except Exception as e:
            logger.warning(f"Could not extract public_id from avatar URL: {e}")
        
        # Xóa avatar URL khỏi database
        current_user.avatarUrl = None
        db.session.commit()
        
        # Xóa file từ Cloudinary nếu có public_id
        if old_public_id:
            try:
                deleted = delete_file_from_cloudinary(old_public_id, resource_type='image')
                if deleted:
                    logger.info(f"Successfully deleted avatar from Cloudinary: {old_public_id}")
                else:
                    logger.warning(f"Could not delete avatar from Cloudinary: {old_public_id}")
            except Exception as e:
                logger.error(f"Error deleting avatar from Cloudinary: {e}")
        
        return jsonify({
            'success': True,
            'message': 'Đã xóa avatar thành công!'
        })
        
    except Exception as e:
        db.session.rollback()
        return jsonify({'success': False, 'message': f'Có lỗi xảy ra: {str(e)}'})