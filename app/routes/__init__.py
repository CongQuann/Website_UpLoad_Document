# Routes package initialization
from .auth import auth_bp
from .documents import documents_bp
from .admin import admin_bp

__all__ = ['auth_bp', 'documents_bp', 'admin_bp']