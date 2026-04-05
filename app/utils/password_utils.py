"""
Utility functions for password hashing and verification
"""
import hashlib
import secrets
import base64

def generate_salt():
    """Tạo một salt ngẫu nhiên cho việc mã hóa password"""
    return secrets.token_hex(32)

def hash_password(password, salt=None):
    """
    Mã hóa password sử dụng SHA-256 và salt
    
    Args:
        password (str): Mật khẩu cần mã hóa
        salt (str, optional): Salt để mã hóa. Nếu None, sẽ tạo salt mới
    
    Returns:
        tuple: (hashed_password, salt)
    """
    if salt is None:
        salt = generate_salt()
    
    # Kết hợp password và salt
    password_salt = password + salt
    
    # Mã hóa bằng SHA-256
    hashed = hashlib.sha256(password_salt.encode()).hexdigest()
    
    return hashed, salt

def verify_password(password, hashed_password, salt):
    """
    Kiểm tra password có khớp với hash đã lưu không
    
    Args:
        password (str): Mật khẩu cần kiểm tra
        hashed_password (str): Hash đã lưu trong database
        salt (str): Salt đã lưu trong database
    
    Returns:
        bool: True nếu password đúng, False nếu sai
    """
    # Mã hóa password với salt
    new_hash, _ = hash_password(password, salt)
    
    # So sánh hash mới với hash đã lưu
    return new_hash == hashed_password

def hash_password_simple(password):
    """
    Phiên bản đơn giản của hash password (cho backward compatibility)
    Trả về chuỗi chứa cả hash và salt
    
    Args:
        password (str): Mật khẩu cần mã hóa
    
    Returns:
        str: Chuỗi chứa hash và salt được encode
    """
    hashed, salt = hash_password(password)
    
    # Kết hợp hash và salt thành một chuỗi
    combined = f"{hashed}:{salt}"
    
    # Encode base64 để lưu trữ an toàn
    encoded = base64.b64encode(combined.encode()).decode()
    
    return encoded

def verify_password_simple(password, encoded_hash):
    """
    Kiểm tra password với hash đơn giản
    
    Args:
        password (str): Mật khẩu cần kiểm tra
        encoded_hash (str): Hash đã encode từ database
    
    Returns:
        bool: True nếu password đúng, False nếu sai
    """
    try:
        # Decode base64
        decoded = base64.b64decode(encoded_hash.encode()).decode()
        
        # Tách hash và salt
        hashed_password, salt = decoded.split(':', 1)
        
        # Kiểm tra password
        return verify_password(password, hashed_password, salt)
    except (ValueError, Exception):
        # Nếu có lỗi, có thể là password cũ không mã hóa
        return password == encoded_hash

def is_password_hashed(password_field):
    """
    Kiểm tra xem password đã được hash chưa
    
    Args:
        password_field (str): Trường password từ database
    
    Returns:
        bool: True nếu đã hash, False nếu chưa
    """
    try:
        # Kiểm tra xem có phải base64 không
        decoded = base64.b64decode(password_field.encode()).decode()
        # Kiểm tra format hash:salt
        return ':' in decoded and len(decoded.split(':', 1)) == 2
    except:
        return False