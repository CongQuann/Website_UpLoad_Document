from flask import Flask, send_from_directory
from flask_login import LoginManager
from config.database import configure_database
import cloudinary
from app.utils.timezone_utils import format_vn_datetime

def create_app():
    app = Flask(__name__)
    
    # Configure database
    configure_database(app)
    
    # Configure Cloudinary
    cloudinary.config(
        cloud_name=app.config.get('CLOUDINARY_CLOUD_NAME'),
        api_key=app.config.get('CLOUDINARY_API_KEY'),
        api_secret=app.config.get('CLOUDINARY_API_SECRET'),
        secure=True
    )
    
    # Configure Flask-Login
    login_manager = LoginManager()
    login_manager.init_app(app)
    login_manager.login_view = 'auth.login'
    login_manager.login_message = 'Vui lòng đăng nhập để truy cập trang này.'
    
    @login_manager.user_loader
    def load_user(user_id):
        from app.models import UserInfo
        return UserInfo.query.get(user_id)  # user_id is now UUID string
    
    # NOTE: Files are now stored on Cloudinary, no local upload folder needed
    
    # Add custom Jinja2 filters for timezone
    @app.template_filter('vn_datetime')
    def vn_datetime_filter(dt, format_str='%d/%m/%Y %H:%M'):
        return format_vn_datetime(dt, format_str)
    
    @app.template_filter('vn_date')
    def vn_date_filter(dt):
        return format_vn_datetime(dt, '%d/%m/%Y')
    
    @app.template_filter('vn_time')
    def vn_time_filter(dt):
        return format_vn_datetime(dt, '%H:%M')
    
    # Register blueprints
    from app.routes import auth_bp, documents_bp, admin_bp
    
    app.register_blueprint(auth_bp)
    app.register_blueprint(documents_bp)
    app.register_blueprint(admin_bp, url_prefix='/admin')

    # Ensure a `favicon` endpoint exists so templates that call url_for('favicon')
    # will resolve under all deployment modes (dev, Gunicorn, Docker).
    @app.route('/favicon.ico', endpoint='favicon')
    def _favicon():
        # Serve the static favicon (stored as `static/favicon.svg` in the project).
        return send_from_directory(app.static_folder, 'favicon.svg')
    
    return app