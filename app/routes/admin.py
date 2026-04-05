from flask import Blueprint, render_template, request, redirect, url_for, flash, jsonify
from flask_login import login_required, current_user
from functools import wraps
from datetime import date, datetime, timedelta
from sqlalchemy import or_, func, and_
from app.models.document import UserInfo, RoleStaff, Department, Branch, Article, Document, AccessDetail
from config.database import db
import math
import logging

logger = logging.getLogger(__name__)

admin_bp = Blueprint('admin', __name__, url_prefix='/admin')

def format_file_size(size_bytes):
    """Hàm format dung lượng file thống nhất"""
    if size_bytes == 0:
        return "0 B"
    size_names = ["B", "KB", "MB", "GB", "TB"]
    i = int(math.floor(math.log(size_bytes, 1024)))
    p = math.pow(1024, i)
    s = round(size_bytes / p, 2)  # Làm tròn 2 chữ số thập phân
    return f"{s} {size_names[i]}"

def admin_required(f):
    @wraps(f)
    def decorated_function(*args, **kwargs):
        if not current_user.is_authenticated or not current_user.is_admin():
            flash('Bạn không có quyền truy cập trang này!', 'error')
            return redirect(url_for('documents.index'))
        return f(*args, **kwargs)
    return decorated_function

@admin_bp.route('/')
@login_required
@admin_required
def dashboard():
    # Thống kê tổng quan
    total_users = UserInfo.query.count()
    total_documents = Document.query.count()
    total_articles = Article.query.count()
    
    # Tính tổng dung lượng từ cột size (size được lưu bằng MB)
    total_size_mb = db.session.query(func.sum(Document.size)).filter(Document.size.isnot(None)).scalar() or 0
    
    # Chuyển từ MB sang bytes để sử dụng hàm format
    total_size_bytes = total_size_mb * 1024 * 1024  # Convert MB to bytes
    total_size_formatted = format_file_size(total_size_bytes)
    
    # Thống kê theo phòng ban
    dept_stats_raw = db.session.query(
        Department.name,
        db.func.count(UserInfo.id)
    ).outerjoin(UserInfo).group_by(Department.id).all()
    
    # Convert to list of tuples for template
    dept_stats = [(row[0], row[1]) for row in dept_stats_raw]
    
    # Thống kê theo chi nhánh
    branch_stats_raw = db.session.query(
        Branch.name,
        db.func.count(UserInfo.id)
    ).outerjoin(UserInfo).group_by(Branch.id).all()
    
    # Convert to list of tuples for template
    branch_stats = [(row[0], row[1]) for row in branch_stats_raw]
    
    # Thống kê xu hướng tải lên documents theo ngày (7 ngày qua)
    # Dựa vào DateOfPosting của article để đếm số lượng documents
    end_date = datetime.now().date()
    start_date = end_date - timedelta(days=6)  # 7 ngày (bao gồm hôm nay)
    
    # Tạo end_datetime để bao gồm toàn bộ ngày hiện tại
    end_datetime = datetime.combine(end_date, datetime.max.time())
    start_datetime = datetime.combine(start_date, datetime.min.time())
    
    upload_trend_raw = db.session.query(
        func.date(Article.DateOfPosting).label('date'),
        func.count(Document.id).label('count')
    ).join(Document, Article.id == Document.article_id).filter(
        and_(
            Article.DateOfPosting.isnot(None),
            Article.DateOfPosting >= start_datetime,
            Article.DateOfPosting <= end_datetime
        )
    ).group_by(func.date(Article.DateOfPosting)).order_by(func.date(Article.DateOfPosting)).all()
    
    # Tạo danh sách đầy đủ 7 ngày (bao gồm cả ngày không có dữ liệu)
    upload_trend = []
    for i in range(7):
        current_date = start_date + timedelta(days=i)
        count = 0
        
        # Tìm count cho ngày hiện tại
        for row in upload_trend_raw:
            if row.date == current_date:
                count = row.count
                break
        
        upload_trend.append({
            'date': current_date.strftime('%Y-%m-%d'),
            'count': count
        })
    
    return render_template('admin/dashboard.html',
                         total_users=total_users,
                         total_documents=total_documents,
                         total_articles=total_articles,
                         total_size_formatted=total_size_formatted,
                         total_size_bytes=total_size_bytes,
                         dept_stats=dept_stats,
                         branch_stats=branch_stats,
                         upload_trend=upload_trend)

@admin_bp.route('/dashboard/upload-trend')
@login_required
@admin_required
def get_upload_trend():
    """API endpoint để lấy dữ liệu xu hướng tải lên theo khoảng thời gian"""
    period = request.args.get('period', '7', type=int)
    
    # Tính toán ngày bắt đầu và kết thúc
    end_date = datetime.now().date()
    start_date = end_date - timedelta(days=period-1)
    
    # Tạo end_datetime để bao gồm toàn bộ ngày hiện tại
    end_datetime = datetime.combine(end_date, datetime.max.time())
    start_datetime = datetime.combine(start_date, datetime.min.time())
    
    # Query dữ liệu từ database - đếm documents thay vì articles
    upload_trend_raw = db.session.query(
        func.date(Article.DateOfPosting).label('date'),
        func.count(Document.id).label('count')
    ).join(Document, Article.id == Document.article_id).filter(
        and_(
            Article.DateOfPosting.isnot(None),
            Article.DateOfPosting >= start_datetime,
            Article.DateOfPosting <= end_datetime
        )
    ).group_by(func.date(Article.DateOfPosting)).order_by(func.date(Article.DateOfPosting)).all()
    
    # Tạo danh sách đầy đủ cho tất cả các ngày
    upload_trend = []
    for i in range(period):
        current_date = start_date + timedelta(days=i)
        count = 0
        
        # Tìm count cho ngày hiện tại
        for row in upload_trend_raw:
            if row.date == current_date:
                count = row.count
                break
        
        upload_trend.append({
            'date': current_date.strftime('%Y-%m-%d'),
            'count': count
        })
    
    return jsonify(upload_trend)

@admin_bp.route('/debug/create-test-articles')
@login_required
@admin_required
def create_test_articles():
    """Tạo một số articles test để kiểm tra biểu đồ"""
    from datetime import datetime, timedelta
    import random
    
    # Tạo 10 articles trong 7 ngày qua
    base_date = datetime.now().date()
    created_count = 0
    
    for i in range(7):
        date = base_date - timedelta(days=i)
        # Random số lượng articles mỗi ngày (0-5)
        daily_count = random.randint(0, 5)
        
        for j in range(daily_count):
            article = Article(
                title=f"Test Article {date} - {j+1}",
                describeArticle=f"Test description for article created on {date}",
                author_id=current_user.id,
                DateOfPosting=datetime.combine(date, datetime.min.time())
            )
            db.session.add(article)
            created_count += 1
    
    try:
        db.session.commit()
        return jsonify({
            'success': True,
            'message': f'Created {created_count} test articles',
            'created_count': created_count
        })
    except Exception as e:
        db.session.rollback()
        return jsonify({
            'success': False,
            'message': str(e)
        }), 500

@admin_bp.route('/debug/today-articles')
@login_required
@admin_required
def debug_today_articles():
    """Debug endpoint để kiểm tra articles của ngày hôm nay"""
    from datetime import datetime, date
    
    today = datetime.now().date()
    today_start = datetime.combine(today, datetime.min.time())
    today_end = datetime.combine(today, datetime.max.time())
    
    # Tìm articles của hôm nay
    today_articles = Article.query.filter(
        and_(
            Article.DateOfPosting.isnot(None),
            Article.DateOfPosting >= today_start,
            Article.DateOfPosting <= today_end
        )
    ).all()
    
    # Tất cả articles có DateOfPosting hôm nay
    all_today_articles = Article.query.filter(
        func.date(Article.DateOfPosting) == today
    ).all()
    
    return jsonify({
        'today': today.isoformat(),
        'today_start': today_start.isoformat(),
        'today_end': today_end.isoformat(),
        'method1_count': len(today_articles),
        'method2_count': len(all_today_articles),
        'today_articles': [
            {
                'id': a.id,
                'title': a.title,
                'DateOfPosting': a.DateOfPosting.isoformat() if a.DateOfPosting else None
            }
            for a in today_articles[:10]  # Chỉ lấy 10 bài đầu tiên
        ],
        'total_articles_with_date': Article.query.filter(Article.DateOfPosting.isnot(None)).count(),
        'total_articles': Article.query.count()
    })

@admin_bp.route('/debug/articles')
@login_required
@admin_required
def debug_articles():
    """Debug endpoint để kiểm tra dữ liệu articles"""
    articles = Article.query.limit(10).all()
    result = []
    for article in articles:
        result.append({
            'id': article.id,
            'title': article.title,
            'DateOfPosting': article.DateOfPosting.isoformat() if article.DateOfPosting else None,
            'status': article.status.value if article.status else None
        })
    
    total_count = Article.query.count()
    articles_with_date = Article.query.filter(Article.DateOfPosting.isnot(None)).count()
    
    return jsonify({
        'total_articles': total_count,
        'articles_with_date': articles_with_date,
        'sample_articles': result
    })

@admin_bp.route('/dashboard/stats')
@login_required
@admin_required
def get_dashboard_stats():
    """API endpoint để lấy thống kê dashboard mới nhất"""
    # Thống kê tổng quan
    total_users = UserInfo.query.count()
    total_documents = Document.query.count()
    total_articles = Article.query.count()
    
    # Tính tổng dung lượng (DB lưu theo MB, cần convert sang bytes)
    total_size_mb = db.session.query(func.sum(Document.size)).filter(Document.size.isnot(None)).scalar() or 0
    total_size_bytes = total_size_mb * 1024 * 1024  # Convert MB to bytes
    total_size_formatted = format_file_size(total_size_bytes)
    
    # Thống kê hôm nay
    today = datetime.now().date()
    today_articles = Article.query.filter(
        func.date(Article.DateOfPosting) == today
    ).count()
    
    return jsonify({
        'total_users': total_users,
        'total_documents': total_documents,
        'total_articles': total_articles,
        'today_articles': today_articles,
        'total_size_formatted': total_size_formatted,
        'total_size_bytes': total_size_bytes
    })

@admin_bp.route('/users')
@login_required
@admin_required
def manage_users():
    # Get page number from request
    page = request.args.get('page', 1, type=int)
    per_page = 10  # Number of users per page
    
    # Get search query
    search = request.args.get('search', '', type=str).strip()
    
    # Get filter parameters
    role_filter = request.args.get('role', '', type=str)
    department_filter = request.args.get('department', '', type=str)
    branch_filter = request.args.get('branch', '', type=str)
    
    # Build query
    query = UserInfo.query
    
    # Apply search filter
    if search:
        query = query.filter(
            or_(
                UserInfo.userName.ilike(f'%{search}%'),
                UserInfo.name.ilike(f'%{search}%'),
                UserInfo.email.ilike(f'%{search}%')
            )
        )
    
    # Apply role filter
    if role_filter:
        query = query.filter(UserInfo.role_id == role_filter)
    
    # Apply department filter  
    if department_filter:
        query = query.filter(UserInfo.department_id == department_filter)
        
    # Apply branch filter
    if branch_filter:
        query = query.filter(UserInfo.branch_id == branch_filter)
    
    # Order by creation date (newest first)
    query = query.order_by(UserInfo.creationDate.desc())
    
    # Paginate
    users_pagination = query.paginate(
        page=page,
        per_page=per_page,
        error_out=False
    )
    
    # Get data for filters
    roles = RoleStaff.query.all()
    departments = Department.query.all()
    branches = Branch.query.all()
    
    return render_template('admin/users.html',
                         users=users_pagination.items,
                         pagination=users_pagination,
                         roles=roles,
                         departments=departments,
                         branches=branches,
                         search=search,
                         role_filter=role_filter,
                         department_filter=department_filter,
                         branch_filter=branch_filter)

@admin_bp.route('/users/create', methods=['GET', 'POST'])
@login_required
@admin_required
def create_user():
    if request.method == 'POST':
        username = request.form.get('username')
        password = request.form.get('password')
        confirm_password = request.form.get('confirm_password')
        email = request.form.get('email')
        name = request.form.get('name')
        phone = request.form.get('phone')
        role_id = request.form.get('role_id')
        department_id = request.form.get('department_id')
        branch_id = request.form.get('branch_id')
        
        # Server-side Validation
        errors = []
        if not username or not password or not email or not name:
            errors.append('Vui lòng điền đầy đủ thông tin bắt buộc!')

        if username and len(username) < 3:
            errors.append('Tên đăng nhập phải có ít nhất 3 ký tự!')

        # Name should not contain digits
        if name and any(ch.isdigit() for ch in name):
            errors.append('Họ và tên không được chứa số!')

        # Password rules: min 6, contains upper, lower, digit
        if password:
            if len(password) < 6:
                errors.append('Mật khẩu phải có ít nhất 6 ký tự!')
            if not any(c.isupper() for c in password):
                errors.append('Mật khẩu phải chứa ít nhất một chữ hoa!')
            if not any(c.islower() for c in password):
                errors.append('Mật khẩu phải chứa ít nhất một chữ thường!')
            if not any(c.isdigit() for c in password):
                errors.append('Mật khẩu phải chứa ít nhất một chữ số!')
            if password != confirm_password:
                errors.append('Mật khẩu xác nhận không khớp!')

        # Email basic format
        import re
        email_regex = r'^[^\s@]+@[^\s@]+\.[^\s@]+$'
        if email and not re.match(email_regex, email):
            errors.append('Email không hợp lệ!')

        # Phone: numeric only and <=10 digits
        if phone:
            if not phone.isdigit():
                errors.append('Số điện thoại chỉ được chứa chữ số!')
            if len(phone) > 10:
                errors.append('Số điện thoại không được quá 10 chữ số!')

        # Check username uniqueness
        if username:
            existing_user = UserInfo.query.filter_by(userName=username).first()
            if existing_user:
                errors.append('Tên đăng nhập đã tồn tại!')

        # Check email uniqueness
        if email:
            existing_email = UserInfo.query.filter_by(email=email).first()
            if existing_email:
                errors.append('Email đã được sử dụng!')

        if errors:
            for msg in errors:
                flash(msg, 'error')
        else:
            # Create new user
            new_user = UserInfo(
                userName=username,
                email=email,
                name=name,
                phoneNumber=phone,
                creationDate=date.today(),
                role_id=role_id if role_id else None,
                department_id=department_id if department_id else None,
                branch_id=branch_id if branch_id else None,
                resetPassword=True
            )

            # Set hashed password
            new_user.set_password(password)

            try:
                db.session.add(new_user)
                db.session.commit()
                flash('Tạo người dùng thành công!', 'success')
                return redirect(url_for('admin.manage_users'))
            except Exception as e:
                db.session.rollback()
                flash('Có lỗi xảy ra khi tạo người dùng!', 'error')
                logger.exception("Create user error: %s", e)
    
    # Load data for form
    roles = RoleStaff.query.all()
    departments = Department.query.all()
    branches = Branch.query.all()
    
    return render_template('admin/create_user.html',
                         roles=roles,
                         departments=departments,
                         branches=branches)

@admin_bp.route('/users/<string:user_id>/edit', methods=['GET', 'POST'])
@login_required
@admin_required
def edit_user(user_id):
    user = UserInfo.query.get_or_404(user_id)
    
    if request.method == 'POST':
        # Check if it's an AJAX request
        if request.headers.get('X-Requested-With') == 'XMLHttpRequest':
            # Check if it's multiple fields update (saveAllChanges) - using FormData
            if len(request.form) > 1 or (len(request.form) == 1 and 'field' not in request.form):
                try:
                    updated_fields = []
                    
                    # Process each field in the form (similar to profile update)
                    if 'name' in request.form:
                        user.name = request.form.get('name')
                        updated_fields.append('họ và tên')
                    
                    if 'email' in request.form:
                        user.email = request.form.get('email')
                        updated_fields.append('email')
                    
                    if 'phoneNumber' in request.form:
                        user.phoneNumber = request.form.get('phoneNumber')
                        updated_fields.append('số điện thoại')
                    
                    if 'gender' in request.form:
                        user.gender = request.form.get('gender')
                        updated_fields.append('giới tính')
                    
                    if 'DOB' in request.form:
                        dob_value = request.form.get('DOB')
                        if dob_value:
                            from datetime import datetime
                            user.DOB = datetime.strptime(dob_value, '%Y-%m-%d').date()
                        else:
                            user.DOB = None
                        updated_fields.append('ngày sinh')
                    
                    if 'userName' in request.form:
                        user.userName = request.form.get('userName')
                        updated_fields.append('tên đăng nhập')
                    
                    if 'role_id' in request.form:
                        role_id = request.form.get('role_id')
                        user.role_id = role_id if role_id else None
                        updated_fields.append('vai trò')
                    
                    if 'department_id' in request.form:
                        dept_id = request.form.get('department_id')
                        user.department_id = dept_id if dept_id else None
                        updated_fields.append('phòng ban')
                    
                    if 'branch_id' in request.form:
                        branch_id = request.form.get('branch_id')
                        user.branch_id = branch_id if branch_id else None
                        updated_fields.append('chi nhánh')
                    
                    db.session.commit()
                    
                    # Set flash message for display on users page
                    fields_text = ', '.join(updated_fields) if updated_fields else 'thông tin'
                    user_display_name = user.name or user.userName
                    flash(f'Cập nhật {fields_text} của người dùng "{user_display_name}" (@{user.userName}) thành công!', 'success')
                    
                    return jsonify({
                        'success': True,
                        'message': f'Cập nhật {fields_text} thành công!'
                    })
                    
                except Exception as e:
                    db.session.rollback()
                    return jsonify({'success': False, 'message': f'Có lỗi xảy ra: {str(e)}'})
            
            # Single field update (existing logic)
            else:
                field = request.form.get('field')
                value = request.form.get('value')
            
            try:
                # Update the specific field
                if field == 'name':
                    user.name = value
                elif field == 'email':
                    user.email = value
                elif field == 'phoneNumber':
                    user.phoneNumber = value
                elif field == 'gender':
                    user.gender = value
                elif field == 'DOB':
                    if value:
                        from datetime import datetime
                        user.DOB = datetime.strptime(value, '%Y-%m-%d').date()
                    else:
                        user.DOB = None
                elif field == 'userName':
                    user.userName = value
                elif field == 'role_id':
                    user.role_id = value if value else None
                elif field == 'department_id':
                    user.department_id = value if value else None
                elif field == 'branch_id':
                    user.branch_id = value if value else None
                
                db.session.commit()
                
                # Prepare response data
                response_data = {'success': True, 'message': 'Cập nhật thành công'}
                
                # Add display names for select fields
                if field == 'role_id' and user.role_id:
                    role = RoleStaff.query.get(user.role_id)
                    response_data['role_name'] = role.name if role else None
                elif field == 'department_id' and user.department_id:
                    dept = Department.query.get(user.department_id)
                    response_data['department_name'] = dept.name if dept else None
                elif field == 'branch_id' and user.branch_id:
                    branch = Branch.query.get(user.branch_id)
                    response_data['branch_name'] = branch.name if branch else None
                
                return jsonify(response_data)
                
            except Exception as e:
                db.session.rollback()
                return jsonify({'success': False, 'message': f'Có lỗi xảy ra: {str(e)}'})
        
        # Regular form submission (fallback)
        else:
            # Update user information based on database field names
            if 'name' in request.form:
                user.name = request.form.get('name')
            if 'email' in request.form:
                user.email = request.form.get('email')
            if 'phoneNumber' in request.form:
                user.phoneNumber = request.form.get('phoneNumber')
            if 'gender' in request.form:
                user.gender = request.form.get('gender')
            if 'DOB' in request.form:
                dob = request.form.get('DOB')
                if dob:
                    from datetime import datetime
                    user.DOB = datetime.strptime(dob, '%Y-%m-%d').date()
            if 'userName' in request.form:
                user.userName = request.form.get('userName')
            if 'role_id' in request.form:
                user.role_id = request.form.get('role_id') if request.form.get('role_id') else None
            if 'department_id' in request.form:
                user.department_id = request.form.get('department_id') if request.form.get('department_id') else None
            if 'branch_id' in request.form:
                user.branch_id = request.form.get('branch_id') if request.form.get('branch_id') else None
            
            try:
                db.session.commit()
                flash('Cập nhật thông tin người dùng thành công!', 'success')
                # Redirect to users list after successful update
                return redirect(url_for('admin.manage_users'))
            except Exception as e:
                db.session.rollback()
                flash(f'Có lỗi xảy ra: {str(e)}', 'error')
    
    roles = RoleStaff.query.all()
    departments = Department.query.all()
    branches = Branch.query.all()
    
    # Convert SQLAlchemy objects to dictionaries for JSON serialization
    roles_data = [{'id': role.id, 'ten_vai_tro': role.name} for role in roles]
    departments_data = [{'id': dept.id, 'ten_phong_ban': dept.name} for dept in departments]
    branches_data = [{'id': branch.id, 'ten_chi_nhanh': branch.name} for branch in branches]
    
    # Convert user data to dictionary
    user_data = {
        'id': user.id,
        'name': user.name,
        'email': user.email,
        'phoneNumber': user.phoneNumber,
        'gender': user.gender,
        'DOB': user.DOB.strftime('%Y-%m-%d') if user.DOB else None,
        'userName': user.userName,
        'role_id': user.role_id,
        'department_id': user.department_id,
        'branch_id': user.branch_id
    }
    
    # Get all user emails except current user
    all_user_emails = [u.email for u in UserInfo.query.with_entities(UserInfo.email).filter(UserInfo.id != user.id).all() if u.email]
    return render_template('admin/edit_user.html',
                         user=user,
                         roles=roles,
                         departments=departments,
                         branches=branches,
                         roles_data=roles_data,
                         departments_data=departments_data,
                         branches_data=branches_data,
                         user_data=user_data,
                         all_user_emails=all_user_emails)


@admin_bp.route('/users/check-email')
@login_required
@admin_required
def check_email():
    q = request.args.get('q', '').strip()
    if not q:
        return jsonify({'exists': False})
    exists = UserInfo.query.filter(UserInfo.email == q).first() is not None
    return jsonify({'exists': exists})

@admin_bp.route('/api/user-suggestions')
@login_required
@admin_required
def user_suggestions():
    """API endpoint to get user search suggestions"""
    query = request.args.get('q', '').strip()
    limit = request.args.get('limit', 5, type=int)
    
    if not query or len(query) < 2:
        return jsonify([])
    
    search_pattern = f'%{query}%'
    
    # Search users by name, username, or email
    users = db.session.query(UserInfo)\
        .outerjoin(RoleStaff)\
        .outerjoin(Department)\
        .filter(
            or_(
                UserInfo.name.ilike(search_pattern),
                UserInfo.userName.ilike(search_pattern),
                UserInfo.email.ilike(search_pattern)
            )
        )\
        .limit(limit)\
        .all()
    
    suggestions = []
    for user in users:
        suggestions.append({
            'id': user.id,
            'name': user.name,
            'username': user.userName,
            'email': user.email,
            'role': user.role.name if user.role else None,
            'department': user.department.name if user.department else None,
            'branch': user.branch.name if user.branch else None
        })
    
    return jsonify(suggestions)

@admin_bp.route('/users/<string:user_id>/delete', methods=['POST'])
@login_required
@admin_required
def delete_user(user_id):
    """Delete a user from the system"""
    try:
        user = UserInfo.query.get_or_404(user_id)
        
        # Prevent admin from deleting themselves
        if user.id == current_user.id:
            flash('Bạn không thể xóa chính mình!', 'error')
            return redirect(url_for('admin.manage_users'))
        
        # Get user info for flash message
        user_name = user.name or user.userName
        user_email = user.email
        
        # Check if user has any articles
        user_articles = Article.query.filter_by(author_id=user.id).count()
        
        # Delete the user
        db.session.delete(user)
        db.session.commit()
        
        # Success message with info about user's content
        if user_articles > 0:
            flash(f'Người dùng "{user_name}" ({user_email}) đã được xóa thành công! '
                  f'Lưu ý: {user_articles} bài viết của người dùng này vẫn được giữ lại trong hệ thống.', 'success')
        else:
            flash(f'Người dùng "{user_name}" ({user_email}) đã được xóa thành công!', 'success')
            
    except Exception as e:
        db.session.rollback()
        flash(f'Có lỗi xảy ra khi xóa người dùng: {str(e)}', 'error')
    
    return redirect(url_for('admin.manage_users'))

@admin_bp.route('/reset_password/<user_id>', methods=['POST'])
@login_required
@admin_required
def reset_user_password(user_id):
    new_password = request.form.get('newPassword')
    user = UserInfo.query.get_or_404(user_id)
    user.set_password(new_password)
    user.resetPassword = True
    try:
        db.session.commit()
        flash('Đổi mật khẩu thành công!', 'success')
    except Exception as e:
        db.session.rollback()
        flash('Có lỗi khi đổi mật khẩu!', 'error')
    return redirect(url_for('admin.edit_user', user_id=user_id))