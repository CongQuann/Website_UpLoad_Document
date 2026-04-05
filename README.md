# 📚 Hệ thống Quản lý Tài liệu Công ty

## 🌟 Tổng quan

Ứng dụng web quản lý tài liệu doanh nghiệp được xây dựng trên nền tảng Flask, cung cấp giải pháp toàn diện cho việc lưu trữ, quản lý và chia sẻ tài liệu nội bộ công ty với hệ thống phân quyền đa cấp tinh vi.

### Đặc điểm nổi bật:
- ✅ Phân quyền linh hoạt theo user, phòng ban, chi nhánh và vai trò
- 🔒 Hệ thống bảo mật nhiều lớp với xác thực session-based
- 📱 Giao diện responsive hiện đại, tối ưu cho desktop, tablet và mobile
- 🗑️ Thùng rác thông minh với auto-cleanup
- ☁️ Tích hợp Cloudinary để lưu trữ file cloud
- 🎨 UI/UX được thiết kế kỹ lưỡng với gradient hiện đại
- 🔄 Real-time notifications và cảnh báo
- 📊 Dashboard quản trị với thống kê chi tiết

## ⚡ Tính năng chính

### 🔐 Quản lý Người dùng
- **Authentication System**:
  - Đăng ký với validation đầy đủ
  - Đăng nhập với Remember Me
  - Force change password cho user mới
  - Session management tự động
  - Logout an toàn
  
- **User Profile Management**:
  - Cập nhật thông tin cá nhân (họ tên, email, SĐT, ngày sinh, giới tính)
  - Upload và crop avatar với Cropper.js
  - Đổi mật khẩu với validation phức tạp
  - Preview thay đổi trước khi lưu
  - Cảnh báo unsaved changes

### 📤 Quản lý Tài liệu
- **Upload System**:
  - Multi-file upload với drag & drop
  - File queue management
  - Progress tracking real-time
  - File type validation (15+ formats)
  - Size limit: 100MB/file
  - Supported formats: PDF, DOC, DOCX, XLS, XLSX, PPT, PPTX, TXT, ZIP, RAR, 7Z, TAR, GZ, BZ2, PNG, JPG, JPEG, GIF
  
- **Document Management**:
  - List view với search và filter
  - Article detail view
  - File preview (PDF, images, text)
  - Download với secure URLs
  - Edit article (title, description, files)
  - Status management (Private/Public/Deleted)
  - Bulk operations

### 🔑 Hệ thống Phân quyền
- **Multi-level Access Control**:
  - User-specific permissions
  - Department-based access
  - Branch-based access  
  - Role-based access
  - Share all branches feature
  
- **Permission Types**:
  - **View**: Xem và download
  - **Edit**: Xóa tài liệu (author always has edit)
  
- **Smart Permissions UI**:
  - Search & filter cho mỗi category
  - Pagination (5 items/page)
  - Select all/Deselect all
  - Selection summary
  - Responsive design tối ưu

### 🗑️ Trash System
- **Soft Delete**:
  - Xóa mềm với status 'deleted'
  - Timestamp DateOfDeleted
  - 7-day retention period
  
- **Recovery & Cleanup**:
  - Restore documents từ trash
  - Permanent delete manual
  - Auto-cleanup expired items
  - Admin bulk operations

### 👨‍💼 Admin Panel
- **User Management**:
  - View all users với details
  - Create new user với form validation
  - Edit user information
  - Set permissions granularly
  - Force password change
  - Unsaved changes warning
  
- **Dashboard**:
  - System statistics
  - Recent activities
  - Storage usage
  - User analytics

### 🎨 UI/UX Features
- **Modern Design**:
  - Gradient backgrounds
  - Smooth transitions
  - Custom scrollbars
  - Loading animations
  - Toast notifications
  
- **Responsive Layout**:
  - Desktop (>1024px): Full features
  - Tablet (768-1024px): Adapted layout
  - Mobile (480-768px): Touch-optimized
  - Small phones (<480px): Compact view
  
- **Accessibility**:
  - Keyboard navigation
  - ARIA labels
  - Focus management
  - Screen reader support
  
### 🔔 Notification System
- **Real-time Alerts**:
  - Success messages
  - Error handling
  - Warning prompts
  - Confirmation dialogs
  
- **Unsaved Changes Warning**:
  - Detect form changes
  - Block navigation
  - Save & leave option
  - Discard changes option

## Cấu trúc thư mục

```
Website_UpLoad_Document/
├── app/
│   ├── __init__.py
│   ├── models/
│   │   ├── __init__.py
│   │   └── document.py          # Models cho database
│   ├── routes/
│   │   ├── __init__.py
│   │   ├── auth.py             # Routes xử lý đăng nhập/đăng ký
│   │   ├── documents.py        # Routes xử lý tài liệu  
│   │   └── admin.py            # Routes admin
│   ├── static/
│   │   ├── css/
│   │   │   └── style.css       # CSS styling
│   │   └── js/
│   │       └── upload.js       # JavaScript cho upload
│   ├── templates/
│   │   ├── base.html           # Template gốc
│   │   ├── index.html          # Trang chủ
│   │   ├── login.html          # Trang đăng nhập
│   │   ├── register.html       # Trang đăng ký
│   │   ├── upload.html         # Trang upload
│   │   └── documents.html      # Danh sách tài liệu
│   └── utils/
│       └── __init__.py
├── config/
│   └── database.py             # Cấu hình database
├── uploads/                    # Thư mục lưu file
├── migrations/                 # Database migrations
├── setup_database.py           # Script tạo database và dữ liệu mẫu
├── .env                        # Biến môi trường
├── app.py                      # File chính để chạy app
├── requirements.txt            # Dependencies
└── README.md
```

## Cài đặt và Chạy

### 1. Clone project
```bash
git clone <repository-url>
cd Website_UpLoad_Document
```

### 2. Tạo virtual environment
```bash
python -m venv venv
venv\Scripts\activate  # Windows
# hoặc
source venv/bin/activate  # Linux/Mac
```

### 3. Cài đặt dependencies
```bash
pip install -r requirements.txt
```

### 4. Cấu hình database
Tạo database MySQL với tên `uploaddocument`:
```sql
CREATE DATABASE uploaddocument CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

### 5. Cấu hình biến môi trường
Sửa file `.env`:
```
MYSQL_HOST=localhost
MYSQL_USER=root
MYSQL_PASSWORD=your_password
MYSQL_DB=uploaddocument
SECRET_KEY=your-secret-key-here
UPLOAD_FOLDER=uploads
MAX_CONTENT_LENGTH=16777216
```

### 6. Cài đặt lần đầu
```bash
# Tạo bảng và dữ liệu mẫu
python setup_database.py
```

### 7. Cập nhật lên v2.0 (nếu có database cũ)
```bash
# Tự động cập nhật database và test
update_and_test.bat

# Hoặc chạy từng bước:
python update_database.py
python test_new_features.py
```

### 8. Chạy ứng dụng
```bash
python app.py
```

Truy cập: http://localhost:5000

## Tài khoản mẫu

| Username | Password | Vai trò | Phòng ban | Chi nhánh |
|----------|----------|---------|-----------|-----------|
| nguyenvana | 123456 | Nhân viên | BANHANG | CANTHO |
| tranthib | 123456 | Trưởng phòng | IT | CANTHO |
| lequangc | 123456 | Giám đốc | KETOAN | PHUQUOC |
| phamthid | 123456 | Chủ tịch | XAYDUNGCOBAN | BACLIEU |

## Database Schema

### Bảng chính:
- **rolestaff**: Vai trò nhân viên (Trưởng phòng, Nhân viên, Giám đốc, Chủ tịch)
- **department**: Phòng ban (BANHANG, IT, KETOAN, ...)
- **branch**: Chi nhánh (BACLIEU, CANTHO, PHUQUOC, TIENGIANG)
- **userinfo**: Thông tin người dùng
- **article**: Bài viết/mô tả tài liệu
- **document**: Thông tin file tài liệu
- **accessdetail**: Phân quyền truy cập (view/edit theo user, phòng ban, chi nhánh, vai trò)

### Phân quyền:
- **view**: Chỉ xem và tải xuống
- **edit**: Có thể xóa tài liệu
- Tác giả có full quyền với tài liệu của mình

## 🔌 API Routes

### Authentication Routes (`/auth`)
| Method | Endpoint | Description | Auth Required |
|--------|----------|-------------|---------------|
| GET/POST | `/login` | Đăng nhập user | ❌ |
| GET/POST | `/register` | Đăng ký tài khoản mới | ❌ |
| GET | `/logout` | Đăng xuất | ✅ |
| GET/POST | `/force-change-password` | Bắt buộc đổi mật khẩu | ✅ |
| POST | `/change-password` | Đổi mật khẩu | ✅ |
| POST | `/update-avatar` | Upload/update avatar | ✅ |
| POST | `/delete-avatar` | Xóa avatar | ✅ |
| GET | `/profile` | Trang profile user | ✅ |
| POST | `/update_profile` | Cập nhật thông tin cá nhân | ✅ |
| GET | `/check-email` | Kiểm tra email tồn tại | ✅ |

### Document Routes (`/documents`)
| Method | Endpoint | Description | Auth Required |
|--------|----------|-------------|---------------|
| GET | `/` | Trang chủ (redirect to /documents) | ✅ |
| GET/POST | `/upload` | Upload tài liệu mới | ✅ |
| GET | `/documents` | Danh sách tài liệu | ✅ |
| GET | `/article/<id>` | Xem chi tiết article | ✅ (with permission) |
| GET/POST | `/edit_article/<id>` | Chỉnh sửa article | ✅ (author or admin) |
| POST | `/delete_article/<id>` | Xóa article (soft delete) | ✅ (author or admin) |
| GET | `/download/<doc_id>` | Download document | ✅ (with permission) |
| GET | `/preview/<doc_id>` | Preview document | ✅ (with permission) |
| POST | `/delete_document/<doc_id>` | Xóa document khỏi article | ✅ (author or admin) |

### Trash Management Routes (`/trash`)
| Method | Endpoint | Description | Auth Required |
|--------|----------|-------------|---------------|
| GET | `/trash` | Danh sách thùng rác | ✅ |
| POST | `/restore/<id>` | Khôi phục tài liệu | ✅ (author or admin) |
| POST | `/permanent-delete/<id>` | Xóa vĩnh viễn | ✅ (author or admin) |

### Admin Routes (`/admin`)
| Method | Endpoint | Description | Auth Required |
|--------|----------|-------------|---------------|
| GET | `/admin/dashboard` | Dashboard admin | ✅ (admin only) |
| GET | `/admin/users` | Quản lý users | ✅ (admin only) |
| GET/POST | `/admin/create-user` | Tạo user mới | ✅ (admin only) |
| GET/POST | `/admin/edit-user/<id>` | Chỉnh sửa user | ✅ (admin only) |
| POST | `/admin/cleanup-expired` | Xóa tài liệu hết hạn | ✅ (admin only) |

## Database Schema (v2.0)

### Article Table Updates
```sql
-- Thêm cột status enum
ALTER TABLE article ADD COLUMN status ENUM('private', 'public', 'deleted') NOT NULL DEFAULT 'private';

-- Thêm cột DateOfDeleted
ALTER TABLE article ADD COLUMN DateOfDeleted DATETIME NULL;
```

### Status Flow
1. **Tài liệu mới**: `private` (chỉ tác giả xem được)
2. **Share công khai**: chuyển sang `public` (mọi người có quyền xem được) 
3. **Xóa tài liệu**: chuyển sang `deleted`, đặt `DateOfDeleted = NOW()`
4. **Auto cleanup**: sau 7 ngày, tài liệu sẽ bị xóa vĩnh viễn

### Quy tắc hiển thị
- **Documents page**: Chỉ hiện `private` + `public`
- **Trash page**: Chỉ hiện `deleted`
- **Private documents**: Chỉ tác giả xem được
- **Public documents**: Mọi người có quyền đều xem được

## 🛠️ Công nghệ & Kiến trúc

### Backend Stack
- **Framework**: Flask 3.0.x - Micro web framework linh hoạt
- **ORM**: SQLAlchemy 2.0.x - Python SQL toolkit và Object-Relational Mapper
- **Database**: MySQL 8.0+ với utf8mb4 encoding
- **Migration**: Flask-Migrate (Alembic) - Quản lý database schema
- **Authentication**: 
  - Flask-Login - Session-based user management
  - Werkzeug Security - Password hashing với PBKDF2
- **File Handling**: 
  - Werkzeug - Secure filename và file upload utilities
  - Cloudinary Python SDK - Cloud storage integration
- **Environment**: Python-dotenv - Quản lý biến môi trường

### Frontend Stack
- **Template Engine**: Jinja2 - Template rendering với Flask
- **Styling**: 
  - Pure CSS3 với Modern Gradient Design
  - CSS Grid & Flexbox layout
  - Custom scrollbar styling
  - Responsive breakpoints (1024px, 768px, 576px, 430px, 400px)
- **JavaScript**: 
  - Vanilla ES6+ JavaScript
  - Cropper.js 1.6.1 - Image cropping cho avatar
  - Fetch API - AJAX requests
  - LocalStorage API - Client-side data persistence
- **Icons & Fonts**: 
  - Font Awesome 6.x - Icon library
  - Custom emoji integration
- **Responsive Design**:
  - Mobile-first approach
  - Touch-optimized controls
  - Adaptive layouts cho tất cả devices

### Cloud Services
- **File Storage**: Cloudinary - CDN và image/document hosting
  - Auto-optimization
  - Secure URLs với signed uploads
  - Resource management API
  
### Security Features
- **Password Security**: 
  - PBKDF2 SHA256 hashing
  - Minimum complexity requirements (uppercase, lowercase, digit)
  - Force password change functionality
- **Session Management**: 
  - Secure cookie-based sessions
  - Session timeout handling
  - Remember me functionality
- **File Security**:
  - File type validation (whitelist)
  - File size limits (100MB max)
  - Secure filename sanitization
  - Malware scanning ready
- **Access Control**:
  - Multi-level permission system
  - Resource-based authorization
  - View/Edit granular permissions
  
### Database Architecture
```
┌─────────────────────────────────────────────────┐
│              Application Layer                   │
│  (Flask Routes + Business Logic)                │
└────────────────┬────────────────────────────────┘
                 │
        ┌────────▼────────┐
        │  SQLAlchemy ORM │
        └────────┬────────┘
                 │
        ┌────────▼────────┐
        │   MySQL 8.0+    │
        │                 │
        │  Tables:        │
        │  • userinfo     │ ──┐
        │  • rolestaff    │   │
        │  • department   │   │ Foreign Keys
        │  • branch       │   │ & Relations
        │  • article      │ ──┤
        │  • document     │   │
        │  • accessdetail │ ──┘
        │  • status       │
        └─────────────────┘
```

### Design Patterns
- **MVC Architecture**: Model-View-Controller separation
- **Blueprint Pattern**: Modular route organization (auth, documents, admin)
- **Factory Pattern**: Application initialization
- **Repository Pattern**: Data access layer abstraction
- **Decorator Pattern**: Route protection với @login_required
- **Observer Pattern**: Real-time notifications

### File Structure & Organization
```
app/
├── __init__.py              # Application factory
├── models/
│   ├── __init__.py         # Model exports
│   └── document.py         # SQLAlchemy models
├── routes/
│   ├── __init__.py         # Blueprint registration
│   ├── auth.py             # Authentication routes
│   ├── documents.py        # Document CRUD operations
│   └── admin.py            # Admin panel routes
├── static/
│   ├── css/                # Stylesheets (12 files)
│   │   ├── base.css        # Global styles
│   │   ├── profile.css     # User profile
│   │   ├── upload.css      # Upload interface
│   │   ├── documents.css   # Document listing
│   │   ├── edit_article.css # Edit interface
│   │   └── ...
│   └── js/                 # JavaScript modules (12 files)
│       ├── base.js         # Core utilities
│       ├── profile.js      # Profile management + avatar crop
│       ├── upload.js       # File upload + permissions
│       ├── documents.js    # Document interactions
│       └── ...
├── templates/              # Jinja2 templates (15+ files)
│   ├── base.html          # Master template
│   ├── partials/          # Reusable components
│   │   └── permissions_form.html
│   └── admin/             # Admin templates
└── utils/                 # Helper modules
    ├── cloudinary_utils.py # Cloud storage
    ├── file_handler.py     # File operations
    ├── password_utils.py   # Security utilities
    └── timezone_utils.py   # Datetime handling
```

### Development Tools
- **Package Management**: pip + requirements.txt
- **Virtual Environment**: venv
- **Version Control**: Git
- **Code Quality**: 
  - PEP 8 style guidelines
  - Type hints support
  - Comprehensive error handling
- **Logging**: Python logging module với file rotation

## Bảo mật

- Phân quyền theo nhiều cấp (user, department, branch, role)
- Kiểm tra loại file và kích thước upload
- Secure filename handling
- Session-based authentication
- CSRF protection với Flask-WTF

## 🚀 Performance & Optimization

### Frontend Optimization
- **CSS Optimization**:
  - Modular CSS với scope rõ ràng
  - CSS Grid & Flexbox cho layout hiệu quả
  - Hardware acceleration với transforms
  - Smooth scrolling với `-webkit-overflow-scrolling`
  
- **JavaScript Optimization**:
  - Event delegation
  - Debouncing cho search inputs
  - Lazy loading cho images
  - LocalStorage caching
  - Minimal DOM manipulation

### Backend Optimization
- **Database**:
  - Indexed foreign keys
  - Optimized queries với eager loading
  - Connection pooling
  - Query result caching potential
  
- **File Handling**:
  - Cloudinary CDN caching
  - Lazy loading cho file lists
  - Pagination (5-10 items/page)
  - Streaming downloads

### Security Hardening
- **Input Validation**: 
  - Server-side validation cho tất cả inputs
  - File type whitelist
  - Size limits enforced
  - SQL injection prevention (SQLAlchemy ORM)
  
- **XSS Protection**:
  - Jinja2 auto-escaping
  - Content-Security-Policy headers ready
  - HTML sanitization
  
- **CSRF Protection**:
  - Flask-WTF CSRF tokens
  - SameSite cookie attributes
  - Origin checking

## 📊 Database Schema Details

### Core Tables

#### `userinfo` - User Information
```sql
- id: INT (PK)
- userName: VARCHAR(50) UNIQUE
- password: VARCHAR(255) HASHED
- name: VARCHAR(100)
- email: VARCHAR(100)
- phoneNumber: VARCHAR(20)
- gender: ENUM('Male','Female')
- DOB: DATE
- avatarUrl: VARCHAR(500) - Cloudinary URL
- role_id: INT (FK -> rolestaff)
- department_id: INT (FK -> department)
- branch_id: INT (FK -> branch)
- forceChangePassword: BOOLEAN
- DateOfCreate: DATETIME
```

#### `article` - Document Articles
```sql
- id: INT (PK)
- title: VARCHAR(200)
- describeArticle: TEXT
- status: ENUM('private','public','deleted')
- DateOfPosting: DATETIME
- DateOfDeleted: DATETIME (NULL)
- author_id: INT (FK -> userinfo)
```

#### `document` - File Documents
```sql
- id: INT (PK)
- name: VARCHAR(255)
- type: VARCHAR(50)
- size: BIGINT
- secure_url: VARCHAR(500) - Cloudinary URL
- public_id: VARCHAR(255) - Cloudinary ID
- resource_type: VARCHAR(50)
- article_id: INT (FK -> article)
- DateOfPosting: DATETIME
```

#### `accessdetail` - Permissions
```sql
- id: INT (PK)
- article_id: INT (FK -> article)
- permission: ENUM('view','edit')
- user_id: INT (FK -> userinfo, NULL)
- department_id: INT (FK -> department, NULL)
- branch_id: INT (FK -> branch, NULL)
- role_id: INT (FK -> rolestaff, NULL)
```

### Relationships
```
userinfo 1─────N article (author)
article 1──────N document
article 1──────N accessdetail
userinfo 1─────N accessdetail (optional)
department 1───N accessdetail (optional)
branch 1───────N accessdetail (optional)
rolestaff 1────N accessdetail (optional)
```

## 📈 Future Enhancements

### Planned Features
- [ ] **RESTful API**: Full REST API cho mobile apps
- [ ] **Email Notifications**: SMTP integration cho alerts
- [ ] **Document Versioning**: Track changes và rollback
- [ ] **Advanced Search**: Full-text search với Elasticsearch
- [ ] **Audit Logging**: Complete activity tracking
- [ ] **File Preview**: In-browser preview cho nhiều formats
- [ ] **Bulk Operations**: Mass upload/download/delete
- [ ] **Advanced Analytics**: Dashboard với charts
- [ ] **Commenting System**: Comments trên documents
- [ ] **Tagging System**: Tags và categories
- [ ] **WebSocket**: Real-time collaboration
- [ ] **Two-Factor Auth**: 2FA security enhancement
- [ ] **OAuth Integration**: Google/Microsoft login
- [ ] **Mobile App**: React Native companion app
- [ ] **Docker Support**: Containerization
- [ ] **CI/CD Pipeline**: Automated testing và deployment

### Technical Improvements
- [ ] Unit tests với pytest
- [ ] Integration tests
- [ ] Load testing với Locust
- [ ] Code coverage reports
- [ ] API documentation với Swagger
- [ ] Performance monitoring với APM
- [ ] Error tracking với Sentry
- [ ] Caching layer với Redis
- [ ] Message queue với Celery
- [ ] Microservices architecture

## 🤝 Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

### Development Workflow
1. Fork the repository
2. Create feature branch (`git checkout -b feature/AmazingFeature`)
3. Commit changes (`git commit -m 'Add some AmazingFeature'`)
4. Push to branch (`git push origin feature/AmazingFeature`)
5. Open a Pull Request

## 📝 License

This project is licensed under the MIT License - see the LICENSE file for details.

## 👨‍💻 Author

- **GitHub**: [@CongQuann](https://github.com/CongQuann)
- **Repository**: [Website_UpLoad_Document](https://github.com/CongQuann/Website_UpLoad_Document)

## 📞 Support

Nếu bạn gặp vấn đề hoặc có câu hỏi:
- 🐛 Tạo [Issue](https://github.com/CongQuann/Website_UpLoad_Document/issues) trên GitHub
- 💬 Liên hệ qua email hoặc social media
- 📖 Xem documentation chi tiết trong code

---

⭐ Nếu project này hữu ích, hãy cho một star trên GitHub!