from datetime import datetime, timedelta
from config.database import db
from flask_login import UserMixin
from enum import Enum
from sqlalchemy import or_
import uuid
from app.utils.password_utils import hash_password_simple, verify_password_simple, is_password_hashed
from app.utils.timezone_utils import get_vn_now
from app.utils.cloudinary_utils import get_optimized_image_url

class AccessPermission(Enum):
    view = 'view'
    edit = 'edit'

class ArticleStatus(Enum):
    private = 'private'
    public = 'public'
    deleted = 'deleted'

class RoleStaff(db.Model):
    __tablename__ = 'rolestaff'
    
    id = db.Column(db.String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    name = db.Column(db.String(50))
    
    # Relationships
    users = db.relationship('UserInfo', backref='role', lazy=True)
    access_details = db.relationship('AccessDetail', backref='role_staff', lazy=True)
    
    @property
    def is_admin(self):
        # Chỉ có role 'admin' mới là admin
        admin_roles = ['admin', 'Admin']
        return self.name in admin_roles

class Department(db.Model):
    __tablename__ = 'department'
    
    id = db.Column(db.String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    name = db.Column(db.String(50))
    
    # Relationships
    users = db.relationship('UserInfo', backref='department', lazy=True)
    access_details = db.relationship('AccessDetail', backref='department', lazy=True)

class Branch(db.Model):
    __tablename__ = 'branch'
    
    id = db.Column(db.String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    name = db.Column(db.String(50))
    
    # Relationships
    users = db.relationship('UserInfo', backref='branch', lazy=True)
    access_details = db.relationship('AccessDetail', backref='branch', lazy=True)

class UserInfo(UserMixin, db.Model):
    __tablename__ = 'userinfo'
    
    id = db.Column(db.String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    userName = db.Column(db.String(100), nullable=False, unique=True)
    password = db.Column(db.String(255), nullable=False)
    email = db.Column(db.String(40), unique=True)
    name = db.Column(db.String(50))
    phoneNumber = db.Column(db.String(20))
    DOB = db.Column(db.Date)
    gender = db.Column(db.String(10))
    avatarUrl = db.Column(db.String(255))
    creationDate = db.Column(db.Date, default=datetime.now().date)
    role_id = db.Column(db.String(36), db.ForeignKey('rolestaff.id', onupdate='CASCADE', ondelete='SET NULL'))
    department_id = db.Column(db.String(36), db.ForeignKey('department.id', onupdate='CASCADE', ondelete='SET NULL'))
    branch_id = db.Column(db.String(36), db.ForeignKey('branch.id', onupdate='CASCADE', ondelete='SET NULL'))
    
    resetPassword = db.Column(db.Boolean, default=False)
    # Relationships
    articles = db.relationship('Article', backref='author', lazy=True)
    access_details = db.relationship('AccessDetail', backref='user', lazy=True)
    
    def get_id(self):
        return str(self.id)
    
    def set_password(self, password):
        """Mã hóa và lưu password"""
        self.password = hash_password_simple(password)
    
    def check_password(self, password):
        """Kiểm tra password có đúng không"""
        if not self.password:
            return False
        
        # Kiểm tra xem password đã được hash chưa
        if is_password_hashed(self.password):
            return verify_password_simple(password, self.password)
        else:
            # Backward compatibility: password cũ chưa hash
            is_correct = self.password == password
            if is_correct:
                # Cập nhật password sang dạng hash
                self.set_password(password)
                try:
                    db.session.commit()
                except:
                    db.session.rollback()
            return is_correct
    
    def is_admin(self):
        return self.role and self.role.is_admin

class Article(db.Model):
    __tablename__ = 'article'
    
    id = db.Column(db.String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    title = db.Column(db.String(150), nullable=False)  # Trường title mới
    describeArticle = db.Column(db.String(500))  # Cập nhật độ dài theo schema mới
    author_id = db.Column(db.String(36), db.ForeignKey('userinfo.id', onupdate='CASCADE', ondelete='SET NULL'))
    DateOfPosting = db.Column(db.DateTime, default=lambda: get_vn_now().replace(tzinfo=None))
    status = db.Column(db.Enum(ArticleStatus), nullable=False, default=ArticleStatus.private)
    statusRestore = db.Column(db.Enum(ArticleStatus), nullable=True)  # Status để khôi phục
    DateOfDeleted = db.Column(db.DateTime, nullable=True)
    
    # Relationships
    documents = db.relationship('Document', backref='article', lazy=True, cascade='all, delete')
    access_details = db.relationship('AccessDetail', backref='article', lazy=True, cascade='all, delete')
    
    def can_user_access(self, user):
        """Kiểm tra user có quyền truy cập article này không"""
        # Không cho phép truy cập tài liệu đã xóa (trừ admin)
        if self.status == ArticleStatus.deleted and not user.is_admin():
            return False
            
        # Owner hoặc admin luôn có quyền truy cập (trừ tài liệu deleted quá 7 ngày)
        if user.id == self.author_id or user.is_admin():
            if self.status == ArticleStatus.deleted and self.is_permanently_deleted():
                return False
            return True
        
        # Tài liệu private chỉ owner mới truy cập được
        if self.status == ArticleStatus.private:
            return False
            
        # Kiểm tra quyền truy cập cho tài liệu public
        if self.status == ArticleStatus.public:
            access = AccessDetail.query.filter(
                AccessDetail.article_id == self.id,
                or_(
                    AccessDetail.user_id == user.id,
                    AccessDetail.department_id == user.department_id,
                    AccessDetail.branch_id == user.branch_id,
                    AccessDetail.rolestaff_id == user.role_id
                )
            ).first()
            return access is not None
        
        return False
    
    def can_user_edit(self, user):
        """Kiểm tra user có quyền chỉnh sửa article này không"""
        # Admin luôn có quyền edit
        if user.is_admin():
            return True
        
        # Kiểm tra xem user có access detail không
        user_access = AccessDetail.query.filter_by(
            article_id=self.id,
            user_id=user.id
        ).first()
        
        if user_access:
            # Nếu có access detail, chỉ cho edit nếu có quyền edit
            return user_access.AccessPermission == AccessPermission.edit
        else:
            # Nếu không có access detail, kiểm tra các trường hợp đặc biệt
            if self.author_id == user.id:
                # Tác giả có thể edit trong 2 trường hợp:
                # 1. Chưa set permissions nào cả
                # 2. Chỉ có admin permissions (không có permissions cho non-admin users)
                
                all_permissions = AccessDetail.query.filter_by(article_id=self.id).all()
                
                if not all_permissions:
                    # Trường hợp 1: Chưa set permissions nào
                    return True
                
                # Trường hợp 2: Kiểm tra xem có permissions cho non-admin users không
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
                
                if not has_non_admin_permissions:
                    # Chỉ có admin permissions, tác giả vẫn có thể edit
                    return True
        
        return False
    
    def update_status(self):
        """Cập nhật status dựa trên access permissions"""
        if self.status == ArticleStatus.deleted:
            return  # Không thay đổi status deleted
        
        # Lấy tất cả access permissions
        all_permissions = AccessDetail.query.filter_by(article_id=self.id).all()
        
        if not all_permissions:
            # Không có permissions nào → private
            self.status = ArticleStatus.private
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
                # Có permissions cho departments/branches/roles → public
                has_non_admin_permissions = True
                break
        
        # Nếu chỉ có admin permissions → private
        # Nếu có permissions cho non-admin users → public
        if has_non_admin_permissions:
            self.status = ArticleStatus.public
        else:
            # Chỉ có admin permissions → private (chỉ admin và tác giả access được)
            self.status = ArticleStatus.private
    
    def move_to_trash(self):
        """Chuyển tài liệu vào thùng rác và lưu status hiện tại để khôi phục"""
        # Lưu status hiện tại để khôi phục sau này (nếu chưa ở trạng thái deleted)
        if self.status != ArticleStatus.deleted:
            self.statusRestore = self.status
        
        self.status = ArticleStatus.deleted
        self.DateOfDeleted = get_vn_now().replace(tzinfo=None)
    
    def restore_from_trash(self):
        """Khôi phục tài liệu từ thùng rác về status ban đầu"""
        self.DateOfDeleted = None
        
        # Khôi phục về status ban đầu nếu có statusRestore
        if self.statusRestore:
            self.status = self.statusRestore
            self.statusRestore = None  # Clear statusRestore sau khi khôi phục
        else:
            # Fallback: tự động xác định status dựa trên permissions
            self.update_status()
    
    def is_permanently_deleted(self):
        """Kiểm tra tài liệu có bị xóa vĩnh viễn không (quá 7 ngày)"""
        if self.status != ArticleStatus.deleted or not self.DateOfDeleted:
            return False
        return get_vn_now().replace(tzinfo=None) > self.DateOfDeleted + timedelta(days=7)
    
    def days_until_permanent_deletion(self):
        """Số ngày còn lại trước khi xóa vĩnh viễn"""
        if self.status != ArticleStatus.deleted or not self.DateOfDeleted:
            return None
        remaining = 7 - (get_vn_now().replace(tzinfo=None) - self.DateOfDeleted).days
        return max(0, remaining)
    
    def get_access_users(self):
        """Lấy danh sách user có quyền truy cập (không bao gồm admin)"""
        access_list = []
        
        # Lấy access details
        access_details = AccessDetail.query.filter_by(article_id=self.id).all()
        
        for access in access_details:
            if access.user_id:
                user = UserInfo.query.get(access.user_id)
                if user:
                    # Không hiển thị admin trong danh sách permissions
                    if not user.is_admin():
                        access_list.append({
                            'type': 'user',
                            'name': user.name or user.userName,
                            'permission': access.AccessPermission.value
                        })
            elif access.department_id:
                dept = Department.query.get(access.department_id)
                if dept:
                    access_list.append({
                        'type': 'department',
                        'name': f'Phòng {dept.name}',
                        'permission': access.AccessPermission.value
                    })
            elif access.branch_id:
                branch = Branch.query.get(access.branch_id)
                if branch:
                    access_list.append({
                        'type': 'branch',
                        'name': f'Chi nhánh {branch.name}',
                        'permission': access.AccessPermission.value
                    })
            elif access.rolestaff_id:
                role = RoleStaff.query.get(access.rolestaff_id)
                if role:
                    access_list.append({
                        'type': 'role',
                        'name': role.name,
                        'permission': access.AccessPermission.value
                    })
        
        return access_list
    
    def get_permission_counts_excluding_admin(self):
        """Đếm số lượng permissions theo loại, loại bỏ admin users"""
        permissions = AccessDetail.query.filter_by(article_id=self.id).all()
        
        user_count = 0
        dept_count = 0
        branch_count = 0
        role_count = 0
        
        for perm in permissions:
            if perm.user_id:
                # Kiểm tra user có phải admin không
                user = UserInfo.query.get(perm.user_id)
                if user and not user.is_admin():
                    user_count += 1
            elif perm.department_id:
                dept_count += 1
            elif perm.branch_id:
                branch_count += 1
            elif perm.rolestaff_id:
                # Loại bỏ admin roles
                role = RoleStaff.query.get(perm.rolestaff_id)
                if role and not role.is_admin:
                    role_count += 1
        
        return {
            'user_count': user_count,
            'dept_count': dept_count,
            'branch_count': branch_count,
            'role_count': role_count,
            'total_count': user_count + dept_count + branch_count + role_count
        }

class Document(db.Model):
    __tablename__ = 'document'
    
    id = db.Column(db.String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    name = db.Column(db.String(100), nullable=False)
    type = db.Column(db.String(15))
    size = db.Column(db.Float)
    article_id = db.Column(db.String(36), db.ForeignKey('article.id', onupdate='CASCADE', ondelete='CASCADE'))
    url = db.Column(db.String(255))  # Local file path or Cloudinary URL
    cloudinary_public_id = db.Column(db.String(255), nullable=True)  # Cloudinary public ID
    
    def can_preview(self):
        """Kiểm tra file có thể preview được không"""
        # Allow a few common variants for text/plain types in case the stored
        # document.type contains a MIME-like value or alternate label.
        previewable_types = ['pdf', 'txt', 'text', 'plain', 'text/plain', 'jpg', 'jpeg', 'png', 'gif', 'docx']
        return self.type.lower() in previewable_types
    
    def is_office_document(self):
        """Kiểm tra file có phải là Office document không"""
        office_types = ['docx', 'xlsx', 'pptx', 'doc', 'xls', 'ppt']
        return self.type.lower() in office_types
    
    def is_image(self):
        """Kiểm tra file có phải là ảnh không"""
        image_types = ['jpg', 'jpeg', 'png', 'gif', 'webp', 'bmp', 'tiff', 'svg']
        return self.type.lower() in image_types
    
    def get_display_url(self, width=None, height=None, quality="auto"):
        """Lấy URL để hiển thị file (tối ưu cho ảnh nếu là Cloudinary)"""
        if self.cloudinary_public_id:
            if self.is_image():
                optimized_url = get_optimized_image_url(
                    self.cloudinary_public_id, 
                    width=width, 
                    height=height, 
                    quality=quality
                )
                return optimized_url if optimized_url else self.url
            return self.url
        return self.url

class AccessDetail(db.Model):
    __tablename__ = 'accessdetail'
    
    id = db.Column(db.String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    article_id = db.Column(db.String(36), db.ForeignKey('article.id', onupdate='CASCADE', ondelete='CASCADE'))
    AccessPermission = db.Column(db.Enum(AccessPermission), nullable=False)
    user_id = db.Column(db.String(36), db.ForeignKey('userinfo.id', onupdate='CASCADE', ondelete='CASCADE'))
    branch_id = db.Column(db.String(36), db.ForeignKey('branch.id', onupdate='CASCADE', ondelete='CASCADE'))
    department_id = db.Column(db.String(36), db.ForeignKey('department.id', onupdate='CASCADE', ondelete='CASCADE'))
    rolestaff_id = db.Column(db.String(36), db.ForeignKey('rolestaff.id', onupdate='CASCADE', ondelete='CASCADE'))


class Notification(db.Model):
    __tablename__ = 'notification'

    id = db.Column(db.String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    content = db.Column(db.String(150))
    DateOfNotification = db.Column(db.DateTime, default=lambda: get_vn_now().replace(tzinfo=None))
    article_id = db.Column(db.String(36), db.ForeignKey('article.id', onupdate='CASCADE', ondelete='SET NULL'))
    author_id = db.Column(db.String(36), db.ForeignKey('userinfo.id', onupdate='CASCADE', ondelete='SET NULL'))

    # Relationships
    article = db.relationship('Article', backref='notifications', lazy=True)
    author = db.relationship('UserInfo', backref='notifications', lazy=True)
    sends = db.relationship('NotificationSend', backref='notification', lazy=True, cascade='all, delete-orphan')


class NotificationSend(db.Model):
    __tablename__ = 'notificationsend'

    id = db.Column(db.String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    notification_id = db.Column(db.String(36), db.ForeignKey('notification.id', onupdate='CASCADE', ondelete='CASCADE'))
    user_id = db.Column(db.String(36), db.ForeignKey('userinfo.id', onupdate='CASCADE', ondelete='CASCADE'))
    is_read = db.Column(db.Boolean, default=False)
    is_read = db.Column(db.Boolean, default=False)

    # Relationships
    user = db.relationship('UserInfo', backref='notifications_received', lazy=True)