import cloudinary
import cloudinary.uploader
from cloudinary.utils import cloudinary_url
import os
from dotenv import load_dotenv
import logging

logger = logging.getLogger(__name__)

# Load environment variables
load_dotenv()

# Cấu hình Cloudinary từ environment variables
cloudinary.config(
    cloud_name=os.environ.get('CLOUDINARY_CLOUD_NAME'),
    api_key=os.environ.get('CLOUDINARY_API_KEY'),
    api_secret=os.environ.get('CLOUDINARY_API_SECRET'),
    secure=True
)

def upload_file_to_cloudinary(file_or_path, folder="documents"):
    """
    Upload file (bất kỳ loại nào) lên Cloudinary
    
    Args:
        file_or_path: File object (từ request.files) hoặc đường dẫn file
        folder: Thư mục trên Cloudinary để lưu file
    
    Returns:
        dict: Thông tin upload response từ Cloudinary hoặc None nếu lỗi
    """
    try:
        # Xác định loại file để chọn resource_type phù hợp
        filename = None
        if hasattr(file_or_path, 'filename'):
            filename = file_or_path.filename
        elif isinstance(file_or_path, str):
            filename = file_or_path
        
        # Xác định resource_type dựa trên extension
        resource_type = "auto"
        if filename:
            ext = filename.lower().split('.')[-1] if '.' in filename else ''
            # Force PDF, DOC, TXT, và các file nén thành raw
            if ext in ['pdf', 'doc', 'docx', 'txt', 'xls', 'xlsx', 'ppt', 'pptx', 'zip', 'rar', '7z', 'tar', 'gz', 'bz2']:
                resource_type = "raw"
            # Images và videos để auto
            elif ext in ['jpg', 'jpeg', 'png', 'gif', 'webp', 'bmp', 'tiff', 'svg']:
                resource_type = "image"
            elif ext in ['mp4', 'avi', 'mov', 'wmv', 'flv', 'webm']:
                resource_type = "video"
        
        # Kiểm tra input là file object hay file path
        if hasattr(file_or_path, 'read'):
            # Đây là file object từ request.files
            upload_result = cloudinary.uploader.upload(
                file_or_path,
                folder=folder,
                resource_type=resource_type,
                use_filename=True,
                unique_filename=True,  # Tạo tên file unique để tránh conflict
                overwrite=False
            )
        else:
            # Đây là file path (string)
            upload_result = cloudinary.uploader.upload(
                file_or_path,
                folder=folder,
                resource_type=resource_type,
                use_filename=True,
                unique_filename=False,
                overwrite=False
            )
        
        return {
            'public_id': upload_result['public_id'],
            'url': upload_result['secure_url'],
            'original_filename': upload_result.get('original_filename', ''),
            'format': upload_result.get('format', ''),
            'width': upload_result.get('width'),
            'height': upload_result.get('height'),
            'bytes': upload_result.get('bytes'),
            'resource_type': upload_result.get('resource_type', resource_type)
        }
        
    except Exception as e:
        logger.exception("Lỗi upload lên Cloudinary: %s", e)
        return None

def upload_image_to_cloudinary(file_or_path, folder="documents"):
    """
    Upload ảnh lên Cloudinary (backward compatibility)
    """
    return upload_file_to_cloudinary(file_or_path, folder)

def delete_file_from_cloudinary(public_id, resource_type=None):
    """
    Xóa file (bất kỳ loại nào) từ Cloudinary
    
    Args:
        public_id: Public ID của file trên Cloudinary
        resource_type: Loại resource (image, video, raw). Nếu None sẽ thử tất cả
    
    Returns:
        bool: True nếu xóa thành công, False nếu lỗi
    """
    try:
        # Nếu không chỉ định resource_type, thử tất cả các loại
        if resource_type is None:
            resource_types = ['image', 'video', 'raw']
            for rt in resource_types:
                try:
                    result = cloudinary.uploader.destroy(public_id, resource_type=rt)
                    if result.get('result') == 'ok':
                        return True
                except:
                    continue
            return False
        else:
            # Sử dụng resource_type được chỉ định
            result = cloudinary.uploader.destroy(public_id, resource_type=resource_type)
            return result.get('result') == 'ok'
    except Exception as e:
        logger.exception("Lỗi xóa file từ Cloudinary: %s", e)
        return False

def delete_image_from_cloudinary(public_id):
    """
    Xóa ảnh từ Cloudinary (backward compatibility)
    """
    return delete_file_from_cloudinary(public_id, resource_type='image')

def get_resource_type_from_format(format_or_filename):
    """
    Xác định resource_type từ format hoặc filename
    
    Args:
        format_or_filename: Format file (pdf, jpg, txt...) hoặc filename
    
    Returns:
        str: resource_type cho Cloudinary (image, video, raw)
    """
    if not format_or_filename:
        return 'raw'
    
    # Lấy extension từ filename nếu có
    if '.' in str(format_or_filename):
        format_ext = str(format_or_filename).lower().split('.')[-1]
    else:
        format_ext = str(format_or_filename).lower()
    
    # Định nghĩa các loại file
    image_formats = {'jpg', 'jpeg', 'png', 'gif', 'bmp', 'webp', 'tiff', 'svg', 'ico', 'pdf'}
    video_formats = {'mp4', 'avi', 'mov', 'wmv', 'flv', 'webm', 'mkv', '3gp'}
    
    if format_ext in image_formats:
        return 'image'
    elif format_ext in video_formats:
        return 'video'
    else:
        return 'raw'

def get_optimized_image_url(public_id, width=None, height=None, quality="auto", format="auto"):
    """
    Tạo URL ảnh đã được tối ưu từ Cloudinary
    
    Args:
        public_id: Public ID của ảnh
        width: Chiều rộng mong muốn
        height: Chiều cao mong muốn
        quality: Chất lượng ảnh (auto, best, good, eco, low)
        format: Định dạng ảnh (auto, webp, jpg, png)
    
    Returns:
        str: URL ảnh đã tối ưu
    """
    try:
        transformation = {
            'quality': quality,
            'fetch_format': format
        }
        
        if width:
            transformation['width'] = width
        if height:
            transformation['height'] = height
            
        url, options = cloudinary_url(
            public_id,
            **transformation
        )
        
        return url
        
    except Exception as e:
        logger.exception("Lỗi tạo URL tối ưu: %s", e)
        return None

def get_signed_download_url(public_id, filename=None, resource_type=None):
    """
    Tạo signed URL từ Cloudinary để download file
    
    Args:
        public_id: Public ID của file trên Cloudinary
        filename: Tên file để download (optional)
        resource_type: Loại resource (image, raw, video) - optional
    
    Returns:
        str: Signed URL từ Cloudinary
    """
    try:
        # Xác định resource_type
        if not resource_type:
            if filename:
                ext = filename.lower().split('.')[-1] if '.' in filename else ''
                if ext in ['pdf', 'doc', 'docx', 'txt', 'xls', 'xlsx', 'ppt', 'pptx', 'zip', 'rar', '7z', 'tar', 'gz', 'bz2']:
                    resource_type = "raw"
                elif ext in ['jpg', 'jpeg', 'png', 'gif', 'webp', 'bmp', 'tiff', 'svg']:
                    resource_type = "image"
                elif ext in ['mp4', 'avi', 'mov', 'wmv', 'flv', 'webm']:
                    resource_type = "video"
                else:
                    resource_type = "raw"  # Default cho unknown extensions
            else:
                resource_type = "raw"  # Default
        
        # Tạo signed URL với flags attachment để force download
        url, options = cloudinary_url(
            public_id,
            resource_type=resource_type,
            sign_url=True,
            secure=True,
            flags="attachment"
        )
        return url
        
    except Exception as e:
        logger.exception("Lỗi tạo signed download URL: %s", e)
        # Fallback: thử với resource_type khác
        try:
            fallback_types = ['raw', 'image', 'video']
            for rt in fallback_types:
                if rt != resource_type:  # Không thử lại cùng type
                    try:
                        url, options = cloudinary_url(
                            public_id,
                            resource_type=rt,
                            sign_url=True,
                            secure=True,
                            flags="attachment"
                        )
                        return url
                    except:
                        continue
        except:
            pass
        return None

def get_download_url(public_id, filename=None):
    """
    Tạo URL download từ Cloudinary với force download
    
    Args:
        public_id: Public ID của file trên Cloudinary
        filename: Tên file để download (optional)
    
    Returns:
        str: URL download từ Cloudinary
    """
    try:
        # Xác định resource_type từ public_id hoặc extension
        resource_type = get_resource_type_from_format(filename) if filename else 'image'
        
        # Tạo URL download với flags attachment
        transformation = ['fl_attachment']
        
        # Thêm filename nếu có
        if filename:
            # Clean filename để tránh lỗi URL
            clean_filename = filename.replace(' ', '_').replace('(', '').replace(')', '')
            transformation.append(f'fn_{clean_filename}')
        
        # Tạo URL với transformation string
        if resource_type == 'raw':
            url, options = cloudinary_url(
                public_id,
                resource_type='raw',
                flags='attachment'
            )
        else:
            url, options = cloudinary_url(
                public_id,
                resource_type='image', 
                flags='attachment'
            )
        
        return url
        
    except Exception as e:
        logger.exception("Lỗi tạo download URL: %s", e)
        # Fallback: tạo URL cơ bản
        try:
            url, options = cloudinary_url(public_id)
            return url
        except:
            return None

def is_image_file(filename):
    """
    Kiểm tra xem file có phải là ảnh không
    
    Args:
        filename: Tên file
    
    Returns:
        bool: True nếu là file ảnh
    """
    if not filename:
        return False
        
    allowed_extensions = {'.jpg', '.jpeg', '.png', '.gif', '.bmp', '.webp', '.tiff', '.svg'}
    file_extension = filename.lower().split('.')[-1] if '.' in filename else ''
    
    return f'.{file_extension}' in allowed_extensions