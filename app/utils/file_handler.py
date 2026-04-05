import os
from werkzeug.utils import secure_filename
from flask import current_app

# Default allowed extensions as fallback
DEFAULT_ALLOWED_EXTENSIONS = {'txt', 'pdf', 'png', 'jpg', 'jpeg', 'gif', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'zip', 'rar', '7z', 'tar', 'gz', 'bz2', 'mp4', 'avi', 'mov', 'wmv', 'flv', 'webm', 'mkv', '3gp'}

def get_allowed_extensions():
    """Get allowed extensions from config or use default"""
    try:
        # Try to get from Flask config first
        config_extensions = current_app.config.get('ALLOWED_EXTENSIONS')
        if config_extensions:
            return config_extensions
    except:
        pass
    
    # Fallback to default
    return DEFAULT_ALLOWED_EXTENSIONS

def allowed_file(filename):
    """Check if file extension is allowed"""
    if not filename or '.' not in filename:
        return False
    
    extension = filename.rsplit('.', 1)[1].lower()
    allowed_extensions = get_allowed_extensions()
    
    return extension in allowed_extensions