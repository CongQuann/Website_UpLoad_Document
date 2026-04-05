from datetime import datetime, timezone, timedelta

# Múi giờ Việt Nam (UTC+7)
VN_TIMEZONE = timezone(timedelta(hours=7))

def get_vn_now():
    """Lấy thời gian hiện tại theo múi giờ Việt Nam"""
    return datetime.now(VN_TIMEZONE)

def utc_to_vn_time(utc_datetime):
    """Chuyển đổi từ UTC time sang Việt Nam time"""
    if utc_datetime is None:
        return None
    
    if utc_datetime.tzinfo is None:
        # Assume it's UTC if no timezone info
        utc_datetime = utc_datetime.replace(tzinfo=timezone.utc)
    
    return utc_datetime.astimezone(VN_TIMEZONE)

def vn_to_utc_time(vn_datetime):
    """Chuyển đổi từ Việt Nam time sang UTC time"""
    if vn_datetime is None:
        return None
    
    if vn_datetime.tzinfo is None:
        # Assume it's VN time if no timezone info
        vn_datetime = vn_datetime.replace(tzinfo=VN_TIMEZONE)
    
    return vn_datetime.astimezone(timezone.utc)

def format_vn_datetime(dt, format_str='%d/%m/%Y %H:%M'):
    """Format datetime theo múi giờ Việt Nam"""
    if dt is None:
        return None
    
    # If datetime has timezone info, convert to VN time
    if dt.tzinfo is not None:
        vn_dt = dt.astimezone(VN_TIMEZONE)
    else:
        # For datetime without timezone info, we need to determine if it's UTC or VN time
        # Check if this looks like UTC time (created before timezone fix)
        # If the time is significantly different from current VN time, assume it's UTC
        if is_likely_utc_time(dt):
            # Treat as UTC and convert to VN time
            utc_dt = dt.replace(tzinfo=timezone.utc)
            vn_dt = utc_dt.astimezone(VN_TIMEZONE)
        else:
            # Assume it's already in VN time (new records created after timezone fix)
            vn_dt = dt
    
    return vn_dt.strftime(format_str)

def is_likely_utc_time(dt):
    """
    Heuristic to determine if a naive datetime is likely UTC time.
    This checks if the datetime looks like it was created before our timezone fix.
    """
    if dt is None:
        return False
    
    # Get current VN time
    current_vn = get_vn_now().replace(tzinfo=None)
    
    # If the datetime is more than 6 hours behind current VN time,
    # it's likely UTC time (since VN is UTC+7)
    time_diff = current_vn - dt
    
    # If time difference is between 6-8 hours, likely UTC
    if time_diff.total_seconds() > 6 * 3600 and time_diff.total_seconds() < 8 * 3600:
        return True
    
    # Also check if it's from today but time is significantly behind
    if dt.date() == current_vn.date():
        hour_diff = current_vn.hour - dt.hour
        if hour_diff >= 6 and hour_diff <= 8:
            return True
    
    return False