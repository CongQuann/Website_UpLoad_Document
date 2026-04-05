/**
 * Global Utility Functions for Website
 * Contains reusable functions that can be used across all pages
 */

/**
 * Show notification message with modern styling
 * @param {string} message - The message to display
 * @param {string} type - The type of notification (success, error, info, warning)
 * @param {number} duration - Duration in milliseconds (default: 5000)
 */
window.showNotification = function(message, type = 'info', duration = 5000) {    // Remove any existing notifications
    const existingNotifications = document.querySelectorAll('.notification');
    existingNotifications.forEach(notif => {
        notif.classList.remove('show');
        setTimeout(() => notif.remove(), 300);
    });
    
    // Create notification element
    const notification = document.createElement('div');
    notification.className = `notification ${type}`;
    
    // Set icon based on type
    const iconMap = {
        success: 'check-circle',
        error: 'exclamation-triangle',
        warning: 'exclamation-triangle',
        info: 'info-circle'
    };
    
    notification.innerHTML = `
        <div style="display: flex; align-items: center; gap: 8px;">
            <i class="fas fa-${iconMap[type] || 'info-circle'}"></i>
            <span>${message}</span>
        </div>
    `;
    
    document.body.appendChild(notification);
    
    // Trigger animation
    setTimeout(() => {
        notification.classList.add('show');
    }, 10);
    
    // Auto remove after specified duration
    setTimeout(() => {
        if (notification.parentNode) {
            notification.classList.remove('show');
            setTimeout(() => {
                notification.remove();
            }, 300);
        }
    }, duration);};

/**
 * Show loading notification
 * @param {string} message - The loading message to display
 * @returns {object} - Object with hide() method to manually close
 */
window.showLoadingNotification = function(message = 'Đang tải...') {
    const notification = document.createElement('div');
    notification.className = 'notification info';
    
    notification.innerHTML = `
        <div style="display: flex; align-items: center; gap: 8px;">
            <i class="fas fa-spinner fa-spin"></i>
            <span>${message}</span>
        </div>
    `;
    
    document.body.appendChild(notification);
    
    setTimeout(() => {
        notification.classList.add('show');
    }, 10);
    
    return {
        hide: () => {
            notification.classList.remove('show');
            setTimeout(() => notification.remove(), 300);
        }
    };
};

/**
 * Confirm dialog with modern styling
 * @param {string} message - The confirmation message
 * @param {function} onConfirm - Callback for confirm action
 * @param {function} onCancel - Callback for cancel action
 */
window.showConfirmDialog = function(message, onConfirm, onCancel) {
    // This could be expanded to create a custom modal
    // For now, using native confirm but can be enhanced later
    if (confirm(message)) {
        if (onConfirm) onConfirm();
    } else {
        if (onCancel) onCancel();
    }
};

// Auto-initialize when DOM is loaded
document.addEventListener('DOMContentLoaded', function() {});