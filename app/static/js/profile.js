/**
 * Profile Page JavaScript
 * Handles user profile interactions, form validation, and modal management
 */

// Global variables for tracking changes
let pendingChanges = {};
let originalValues = {};
let pendingNavigationCallback = null;

// Initialize profile page functionality
document.addEventListener('DOMContentLoaded', function () {
    initializeProfilePage();
    initializeOriginalValues();
});

function initializeProfilePage() {
    initializeFormValidation();
    initializePasswordToggle();
    initializeModals();
    initializeEditableFields();
}

/**
 * Handle direct field changes
 */
function handleDirectFieldChange(fieldName, newValue) {
    // Track the change
    if (newValue !== originalValues[fieldName]) {
        pendingChanges[fieldName] = newValue;
    } else {
        delete pendingChanges[fieldName];
    }

    // Update save changes section
    updateSaveChangesSection();
}

/**
 * Initialize form validation for profile forms
 */
function initializeFormValidation() {
    // Validation cho form đổi mật khẩu
    const passwordForm = document.getElementById('passwordForm');
    if (passwordForm) {
        passwordForm.addEventListener('submit', async function (e) {
            e.preventDefault();
            clearFormErrors(passwordForm);
            // Lấy dữ liệu
            const currentPassword = document.getElementById('currentPassword').value.trim();
            const newPassword = document.getElementById('newPassword').value.trim();
            const confirmPassword = document.getElementById('confirmPassword').value.trim();

            // Validate
            let valid = true;
            if (!currentPassword) {
                showFieldError('currentPassword', 'Vui lòng nhập mật khẩu hiện tại!');
                valid = false;
            }
            if (!newPassword) {
                showFieldError('newPassword', 'Vui lòng nhập mật khẩu mới!');
                valid = false;
            }
            if (newPassword.length < 6) {
                showFieldError('newPassword', 'Mật khẩu mới phải có ít nhất 6 ký tự!');
                valid = false;
            }
            if (newPassword !== confirmPassword) {
                showFieldError('confirmPassword', 'Mật khẩu xác nhận không khớp!');
                valid = false;
            }
            if (currentPassword === newPassword) {
                showFieldError('newPassword', 'Mật khẩu mới phải khác mật khẩu hiện tại!');
                valid = false;
            }
            if (!valid) return;

            // Gửi AJAX
            const formData = new FormData();
            formData.append('currentPassword', currentPassword);
            formData.append('newPassword', newPassword);
            formData.append('confirmPassword', confirmPassword);

            try {
                const response = await fetch(passwordForm.action, {
                    method: 'POST',
                    body: formData,
                    headers: {
                        'X-Requested-With': 'XMLHttpRequest'
                    }
                });
                const result = await response.json();
                if (result.success) {
                    showNotification(result.message || 'Đổi mật khẩu thành công!', 'success');
                    // Đóng modal
                    const modal = bootstrap.Modal.getInstance(document.getElementById('passwordModal'));
                    if (modal) modal.hide();
                    passwordForm.reset();
                } else {
                    showNotification(result.message || 'Có lỗi xảy ra khi đổi mật khẩu', 'error');
                }
            } catch (error) {
                showNotification('Có lỗi xảy ra khi kết nối với máy chủ', 'error');
            }
        });
        // Kiểm tra ngay khi blur khỏi input mật khẩu mới
        const newPasswordInput = document.getElementById('newPassword');
        if (newPasswordInput) {
            newPasswordInput.addEventListener('blur', function () {
                // Chỉ kiểm tra riêng ô mật khẩu mới, không cần kiểm tra các ô khác
                const value = newPasswordInput.value;
                clearFormErrors(passwordForm);
                if (!value.trim()) {
                    showFieldError('newPassword', 'Vui lòng nhập mật khẩu mới!');
                    return;
                }
                if (value.length < 6) {
                    showFieldError('newPassword', 'Mật khẩu phải có ít nhất 6 ký tự!');
                    return;
                }
                if (!/[A-Z]/.test(value)) {
                    showFieldError('newPassword', 'Mật khẩu phải chứa ít nhất một chữ hoa!');
                    return;
                }
                if (!/[a-z]/.test(value)) {
                    showFieldError('newPassword', 'Mật khẩu phải chứa ít nhất một chữ thường!');
                    return;
                }
                if (!/\d/.test(value)) {
                    showFieldError('newPassword', 'Mật khẩu phải chứa ít nhất một số!');
                    return;
                }
            });
        }
    }

    // Validation cho form chỉnh sửa
    const editForm = document.getElementById('editForm');
    if (editForm) {
        editForm.addEventListener('submit', function (e) {
            if (!validateEditForm(this)) {
                e.preventDefault();
            }
        });
    }
}

/**
 * Initialize password visibility toggle functionality
 */
function initializePasswordToggle() {
    const toggleButtons = document.querySelectorAll('[data-toggle-password]');
    toggleButtons.forEach(button => {
        button.addEventListener('click', function (e) {
            e.preventDefault();
            const fieldId = this.getAttribute('data-toggle-password');
            togglePassword(fieldId);
        });
    });
}

/**
 * Initialize modal functionality
 */
function initializeModals() {
    // Clear form data when modals are closed
    const modals = document.querySelectorAll('.modal');
    modals.forEach(modal => {
        modal.addEventListener('hidden.bs.modal', function () {
            const form = this.querySelector('form');
            if (form) {
                form.reset();
                clearFormErrors(form);
            }
        });
    });
}

/**
 * Initialize editable field functionality
 */
function initializeEditableFields() {
    const editableItems = document.querySelectorAll('.info-item:not(.readonly)');
    editableItems.forEach(item => {
        item.addEventListener('click', function () {
            const fieldName = this.dataset.field;
            if (fieldName) {
                editField(fieldName);
            }
        });

        // Add keyboard accessibility
        item.addEventListener('keydown', function (e) {
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                const fieldName = this.dataset.field;
                if (fieldName) {
                    editField(fieldName);
                }
            }
        });
    });
}

/**
 * Edit field functionality
 * @param {string} fieldName - The name of the field to edit
 */
function editField(fieldName) {
    const modal = new bootstrap.Modal(document.getElementById(fieldName === 'password' ? 'passwordModal' : 'editModal'));

    if (fieldName === 'password') {
        modal.show();
        return;
    }

    const title = document.getElementById('editModalTitle');
    const body = document.getElementById('editModalBody');

    const fieldLabels = {
        'name': 'Họ và tên',
        'email': 'Email',
        'phoneNumber': 'Số điện thoại',
        'gender': 'Giới tính',
        'DOB': 'Ngày sinh'
    };

    title.textContent = `Chỉnh sửa ${fieldLabels[fieldName]}`;

    let inputHtml = '';
    const currentValue = getCurrentValue(fieldName);

    if (fieldName === 'gender') {
        inputHtml = generateGenderInput(fieldName, fieldLabels[fieldName], currentValue);
    } else if (fieldName === 'DOB') {
        inputHtml = generateDateInput(fieldName, fieldLabels[fieldName], currentValue);
    } else {
        inputHtml = generateTextInput(fieldName, fieldLabels[fieldName], currentValue);
    }

    body.innerHTML = inputHtml;
    modal.show();

    // format validation for Name field
    if (fieldName === 'name') {
        setTimeout(() => {
            const input = document.getElementById(fieldName);
            input.addEventListener('blur', () => {
                input.value = formatName(input.value);
            });
        }, 100);
    }

    // Focus on the input field
    setTimeout(() => {
        const input = body.querySelector('input, select');
        if (input) input.focus();
    }, 150);
}

/**
 * Generate gender select input HTML
 */
function generateGenderInput(fieldName, label, currentValue) {
    return `
        <div class="mb-3">
            <label for="${fieldName}" class="form-label">${label} <span class="text-danger">*</span></label>
            <select class="form-select" id="${fieldName}" name="${fieldName}" required>
                <option value="">-- Chọn giới tính --</option>
                <option value="Male" ${currentValue === 'Male' ? 'selected' : ''}>Nam</option>
                <option value="Female" ${currentValue === 'Female' ? 'selected' : ''}>Nữ</option>
            </select>
        </div>
    `;
}

/**
 * Generate date input HTML
 */
function generateDateInput(fieldName, label, currentValue) {
    const dateValue = currentValue !== 'Chưa cập nhật' ? formatDateForInput(currentValue) : '';
    return `
        <div class="mb-3">
            <label for="${fieldName}" class="form-label">${label}</label>
            <input type="date" class="form-control" id="${fieldName}" name="${fieldName}" value="${dateValue}">
        </div>
    `;
}

/**
 * Generate text input HTML
 */
function generateTextInput(fieldName, label, currentValue) {
    const inputType = fieldName === 'email' ? 'email' : fieldName === 'phoneNumber' ? 'tel' : 'text';
    const required = fieldName === 'name' || fieldName === 'email' ? 'required' : '';
    const displayValue = currentValue === 'Chưa cập nhật' ? '' : currentValue;

    return `
        <div class="mb-3">
            <label for="${fieldName}" class="form-label">${label} ${required ? '<span class="text-danger">*</span>' : ''}</label>
            <input type="${inputType}" class="form-control" id="${fieldName}" name="${fieldName}" value="${displayValue}" ${required}>
        </div>
    `;
}

// Check email existence via AJAX (used on apply)
async function checkEmailExists(email) {
    if (!email) return false;
    try {
        const params = new URLSearchParams({ q: email });
        const resp = await fetch(`/check-email?${params.toString()}`, { credentials: 'same-origin' });
        if (!resp.ok) return false;
        const data = await resp.json();
        return !!data.exists;
    } catch (err) {
        console.error('Email check failed', err);
        return false;
    }
}

/**
 * Get current value of a field
 * @param {string} fieldName - The name of the field
 * @returns {string} The current value
 */
function getCurrentValue(fieldName) {
    const displayElement = document.getElementById(fieldName + '-display');
    if (!displayElement) return '';

    let value = displayElement.textContent.trim();

    // Chuyển đổi giá trị hiển thị trở lại giá trị database cho gender
    if (fieldName === 'gender') {
        if (value === 'Nam') return 'Male';
        if (value === 'Nữ') return 'Female';
    }

    return value;
}

/**
 * Format date for input field
 * @param {string} dateStr - Date string in dd/mm/yyyy format
 * @returns {string} Date string in yyyy-mm-dd format
 */
function formatDateForInput(dateStr) {
    if (dateStr === 'Chưa cập nhật') return '';
    // Chuyển từ dd/mm/yyyy sang yyyy-mm-dd
    const parts = dateStr.split('/');
    if (parts.length === 3) {
        return `${parts[2]}-${parts[1].padStart(2, '0')}-${parts[0].padStart(2, '0')}`;
    }
    return '';
}

/**
 * Toggle password visibility
 * @param {string} fieldId - The ID of the password field
 */
function togglePassword(fieldId) {
    const field = document.getElementById(fieldId);
    const icon = document.getElementById(fieldId + '-icon');

    if (!field || !icon) return;

    if (field.type === 'password') {
        field.type = 'text';
        icon.classList.remove('fa-eye');
        icon.classList.add('fa-eye-slash');
    } else {
        field.type = 'password';
        icon.classList.remove('fa-eye-slash');
        icon.classList.add('fa-eye');
    }
}

/**
 * Validate password form
 * @returns {boolean} True if valid, false otherwise
 */
function validatePasswordForm() {
    const currentPassword = document.getElementById('currentPassword').value;
    const newPassword = document.getElementById('newPassword').value;
    const confirmPassword = document.getElementById('confirmPassword').value;

    // Clear previous errors
    clearFormErrors(document.getElementById('passwordForm'));

    if (!currentPassword.trim()) {
        showFieldError('currentPassword', 'Vui lòng nhập mật khẩu hiện tại!');
        return false;
    }

    if (!newPassword.trim()) {
        showFieldError('newPassword', 'Vui lòng nhập mật khẩu mới!');
        return false;
    }

    if (newPassword.length < 6) {
        showFieldError('newPassword', 'Mật khẩu phải có ít nhất 6 ký tự!');
        return false;
    }
    // Kiểm tra phải có chữ hoa, chữ thường và số
    if (!/[A-Z]/.test(newPassword)) {
        showFieldError('newPassword', 'Mật khẩu phải chứa ít nhất một chữ hoa!');
        return false;
    }
    if (!/[a-z]/.test(newPassword)) {
        showFieldError('newPassword', 'Mật khẩu phải chứa ít nhất một chữ thường!');
        return false;
    }
    if (!/\d/.test(newPassword)) {
        showFieldError('newPassword', 'Mật khẩu phải chứa ít nhất một số!');
        return false;
    }

    if (newPassword !== confirmPassword) {
        showFieldError('confirmPassword', 'Mật khẩu xác nhận không khớp!');
        return false;
    }

    if (currentPassword === newPassword) {
        showFieldError('newPassword', 'Mật khẩu mới phải khác mật khẩu hiện tại!');
        return false;
    }

    return true;
}

function formatName(name) {
    return name
        .trim()
        .toLowerCase()
        .split(/\s+/)
        .map(word => word.charAt(0).toUpperCase() + word.slice(1))
        .join(' ');
}

/**
 * Validate edit form
 * @param {HTMLFormElement} form - The form to validate
 * @returns {boolean} True if valid, false otherwise
 */
function validateEditForm(form) {
    const formData = new FormData(form);

    // Xóa lỗi cũ
    clearFormErrors(form);

    let isValid = true;

    for (let [key, value] of formData.entries()) {
        const trimmed = value.trim();

        // ======= 🔹 Validate họ tên =======
        if (key === 'name') {
            if (!trimmed) {
                showFieldError(key, 'Vui lòng nhập họ và tên!');
                isValid = false;
                continue;
            }

            if (trimmed.length < 2 || trimmed.length > 50) {
                showFieldError(key, 'Họ và tên phải từ 2 đến 50 ký tự!');
                isValid = false;
            }

            if (/\d/.test(trimmed)) {
                showFieldError(key, 'Họ và tên không được chứa số!');
                isValid = false;
            }

            const regex = /^[A-Za-zÀ-ỹà-ỹĐđ\s'-]+$/;
            if (!regex.test(trimmed)) {
                showFieldError(key, 'Họ và tên chỉ được chứa chữ cái, khoảng trắng, dấu nháy hoặc gạch nối!');
                isValid = false;
            }

            if (/\s{2,}/.test(trimmed)) {
                showFieldError(key, 'Không được có nhiều khoảng trắng liên tiếp!');
                isValid = false;
            }

            const words = trimmed.split(/\s+/);
            if (words.length < 2) {
                showFieldError(key, 'Họ và tên phải có ít nhất 2 từ!');
                isValid = false;
            }
        }

        // ======= 🔹 Validate email =======
        if (key === 'email') {
            if (!trimmed) {
                showFieldError(key, 'Vui lòng nhập email!');
                isValid = false;
                continue;
            }

            const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
            if (!emailRegex.test(trimmed)) {
                showFieldError(key, 'Email không hợp lệ!');
                isValid = false;
            }

            // Kiểm tra trùng email
            if (window.allUserEmails && Array.isArray(window.allUserEmails)) {
                const emailLower = trimmed.toLowerCase();
                const currentEmail = document.getElementById('email-display')?.textContent.trim().toLowerCase() || null;

                if (emailLower !== currentEmail && window.allUserEmails.map(e => e.toLowerCase()).includes(emailLower)) {
                    showFieldError(key, 'Email đã tồn tại, vui lòng nhập email khác!');
                    isValid = false;
                }
            }
        }

        // ======= 🔹 Validate số điện thoại =======
        if (key === 'phoneNumber') {
            if (!trimmed) {
                showFieldError(key, 'Vui lòng nhập số điện thoại!');
                isValid = false;
                continue;
            }

            // Regex: bắt đầu bằng 0, đủ 10 chữ số
            const phoneRegex = /^0\d{9}$/;
            if (!phoneRegex.test(trimmed)) {
                showFieldError(key, 'Số điện thoại phải là số và gồm 10 chữ số và bắt đầu bằng 0!');
                isValid = false;
            }
        }
    }

    return isValid;
}

/**
 * Show field error message
 * @param {string} fieldId - The ID of the field
 * @param {string} message - The error message
 */
function showFieldError(fieldId, message) {
    const field = document.getElementById(fieldId);
    if (!field) return;

    // Add error class
    field.classList.add('is-invalid');

    // Remove existing error message
    const existingError = field.parentNode.querySelector('.invalid-feedback');
    if (existingError) {
        existingError.remove();
    }

    // Create and add error message
    const errorDiv = document.createElement('div');
    errorDiv.className = 'invalid-feedback';
    errorDiv.textContent = message;
    field.parentNode.appendChild(errorDiv);

    // Focus on the field
    field.focus();
}

/**
 * Clear form errors
 * @param {HTMLFormElement} form - The form to clear errors from
 */
function clearFormErrors(form) {
    const invalidFields = form.querySelectorAll('.is-invalid');
    invalidFields.forEach(field => {
        field.classList.remove('is-invalid');
    });

    const errorMessages = form.querySelectorAll('.invalid-feedback');
    errorMessages.forEach(message => {
        message.remove();
    });
}

/**
 * Show notification message
 * @param {string} message - The message to show
 * @param {string} type - The type of notification (success, error, info)
 */
// Profile page uses the centralized notification implementation in utils.js.
// Calls to showNotification(...) in this file will resolve to the global `window.showNotification`.

/**
 * Initialize original values for tracking changes
 */
function initializeOriginalValues() {
    const editableFields = ['name', 'email', 'phoneNumber', 'gender', 'DOB'];
    editableFields.forEach(field => {
        const displayElement = document.getElementById(field + '-display');
        if (displayElement) {
            originalValues[field] = displayElement.textContent.trim();
        }
    });
}

/**
 * Apply field change to UI without submitting to server
 */
window.applyFieldChange = async function () {
    try {
        const modal = bootstrap.Modal.getInstance(document.getElementById('editModal'));
        const form = document.getElementById('editForm');
        if (!form) return;
        let isValid = true;
        const input = form.querySelector('input, select');
        if (!input) return;
        const fieldName = input.name;
        const value = input.value.trim();
        clearFormErrors(form);

        // Use centralized edit form validation. The modal's form has onsubmit="return false;"
        // so the submit handler won't run — call validateEditForm explicitly here so
        // name/email/phone rules are enforced.
        if (typeof validateEditForm === 'function') {
            const valid = validateEditForm(form);
            if (!valid) {
                // If invalid, blur the input to show validation state and exit
                input.blur();
                return;
            }
        }

        // If editing email, perform async server-side existence check to prevent race conditions
        if (fieldName === 'email') {
            if (!value.trim()) {
                showFieldError(fieldName, 'Vui lòng nhập email!');
                isValid = false;
            }
            const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
            if (!emailRegex.test(value)) {
                showFieldError(fieldName, 'Email không hợp lệ!');
                isValid = false;
            }
            if (isValid) {
                // quick client-side check
                if (window.allUserEmails && Array.isArray(window.allUserEmails)) {
                    const emailLower = value.trim().toLowerCase();
                    const currentEmail = document.getElementById('email-display')?.textContent.trim().toLowerCase() || null;
                    if (emailLower !== currentEmail && window.allUserEmails.map(e => e.toLowerCase()).includes(emailLower)) {
                        showFieldError(fieldName, 'Email đã tồn tại, vui lòng nhập email khác');
                        isValid = false;
                    }
                }
                if (isValid) {
                    // server-side check
                    const exists = await checkEmailExists(value);
                    if (exists) {
                        showFieldError(fieldName, 'Email đã tồn tại, vui lòng nhập email khác');
                        isValid = false;
                    }
                }
            }
        }

        if (fieldName === 'name') {
            if (!value.trim()) {
                showFieldError(fieldName, 'Vui lòng nhập họ và tên!');
                isValid = false;
            } else if (/\d/.test(value)) {
                showFieldError(fieldName, 'Họ và tên không được chứa số!');
                isValid = false;
            }
        }
        if (fieldName === 'phoneNumber') {
            if (!value.trim()) {
                showFieldError(fieldName, 'Vui lòng nhập số điện thoại!');
                isValid = false;
            } else if (!/^\d{1,10}$/.test(value)) {
                showFieldError(fieldName, 'Số điện thoại chỉ được nhập số và tối đa 10 số!');
                isValid = false;
            }
        }
        if (!isValid) {
            // Nếu có lỗi, blur input để hiện icon dấu !
            input.blur();
            return;
        }
        // Nếu hợp lệ, cập nhật UI và đóng modal
        const newValue = value;
        updateFieldDisplay(fieldName, newValue);
        if (newValue !== (originalValues[fieldName] ? originalValues[fieldName].trim() : '')) {
            pendingChanges[fieldName] = newValue;
        } else {
            delete pendingChanges[fieldName];
        }
        updateSaveChangesSection();
        if (modal) {
            modal.hide();
        }
    } catch (error) {
        console.error('❌ Error in applyFieldChange:', error);
    }
};

/**
 * Update field display in the UI
 */
function updateFieldDisplay(fieldName, value) {
    try {
        const displayElement = document.getElementById(fieldName + '-display'); if (!displayElement) {
            console.error('❌ Display element not found for:', fieldName + '-display');
            return;
        }

        let displayValue = value;

        // Format values for display
        if (fieldName === 'gender') {
            const genderMap = {
                'Male': 'Nam',
                'Female': 'Nữ'
            };
            displayValue = genderMap[value] || value;
        } else if (fieldName === 'DOB' && value) {
            // Convert from YYYY-MM-DD to DD/MM/YYYY
            const date = new Date(value);
            displayValue = date.toLocaleDateString('vi-VN');
        } else if (!value || value.trim() === '') {
            displayValue = 'Chưa cập nhật';
        }

        displayElement.textContent = displayValue;        // Add visual indicator for changed fields
        const infoItem = displayElement.closest('.info-item');
        if (infoItem) {
            if (value !== originalValues[fieldName]) {
                infoItem.classList.add('changed');
            } else {
                infoItem.classList.remove('changed');
            }
        }
    } catch (error) {
        console.error('❌ Error in updateFieldDisplay:', error);
    }
}

/**
 * Update the save changes section visibility and content
 */
function updateSaveChangesSection() {
    try {
        const section = document.getElementById('saveChangesSection');
        const countElement = document.getElementById('changesCount');

        const changeCount = Object.keys(pendingChanges).length;
        if (changeCount > 0) {
            section.style.display = 'flex';
            if (countElement) {
                countElement.textContent = changeCount.toString();
            }
        } else {
            section.style.display = 'none';
        }
    } catch (error) {
        console.error('❌ Error in updateSaveChangesSection:', error);
    }
}

/**
 * Discard all pending changes
 */
window.discardChanges = function () {
    // Reset all changed fields to original values
    Object.keys(pendingChanges).forEach(fieldName => {
        updateFieldDisplay(fieldName, originalValues[fieldName]);
    });

    // Clear pending changes
    pendingChanges = {};

    // Update UI
    updateSaveChangesSection();

    // Remove changed indicators
    document.querySelectorAll('.info-item.changed').forEach(item => {
        item.classList.remove('changed');
    });

    showNotification('Đã hủy tất cả thay đổi', 'info');
};

/**
 * Save all pending changes to the server
 */
window.saveAllChanges = async function () {
    if (Object.keys(pendingChanges).length === 0) {
        showNotification('Không có thay đổi nào để lưu', 'info');
        return;
    }

    const saveButton = document.getElementById('saveChangesSection');
    const originalHTML = saveButton.innerHTML;

    try {
        // Show loading state
        saveButton.disabled = true;
        saveButton.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Đang lưu...';

        // Prepare data to send
        const formData = new FormData();
        Object.keys(pendingChanges).forEach(fieldName => {
            formData.append(fieldName, pendingChanges[fieldName]);
        });

        // Send to server
        const response = await fetch('/update_profile', {
            method: 'POST',
            body: formData,
            headers: {
                'X-Requested-With': 'XMLHttpRequest'
            }
        });

        if (!response.ok) {
            throw new Error(`HTTP ${response.status}: ${response.statusText}`);
        }

        const result = await response.json();

        if (result.success) {
            // Update original values
            Object.keys(pendingChanges).forEach(fieldName => {
                originalValues[fieldName] = pendingChanges[fieldName];
            });

            // Clear pending changes
            pendingChanges = {};

            // Update UI
            updateSaveChangesSection();

            // Remove changed indicators
            document.querySelectorAll('.info-item.changed').forEach(item => {
                item.classList.remove('changed');
            });

            showNotification('Cập nhật thông tin thành công!', 'success');
        } else {
            showNotification(result.message || 'Có lỗi xảy ra khi cập nhật', 'error');
        }

    } catch (error) {
        console.error('Error saving changes:', error);
        showNotification('Có lỗi xảy ra khi kết nối với máy chủ', 'error');
    } finally {
        saveButton.disabled = false;
        saveButton.innerHTML = originalHTML;
    }
};

/**
 * Handle unsaved changes warning before leaving page
 */
function hasUnsavedChanges() {
    return Object.keys(pendingChanges).length > 0;
}

function showUnsavedChangesModal(callback) {
    if (!hasUnsavedChanges()) {
        if (callback) callback();
        return;
    }

    const modal = document.getElementById('unsavedWarningModal');
    const changesList = document.getElementById('unsavedChangesItems');

    // Clear previous content
    changesList.innerHTML = '';

    // Populate changes list
    Object.keys(pendingChanges).forEach(fieldName => {
        const li = document.createElement('li');
        const fieldLabel = getFieldLabel(fieldName);
        let displayValue = pendingChanges[fieldName];

        // Format values for display
        if (fieldName === 'DOB' && displayValue) {
            // Format date of birth as DD/MM/YYYY
            const date = new Date(displayValue);
            if (!isNaN(date.getTime())) {
                displayValue = date.toLocaleDateString('vi-VN');
            }
        } else if (fieldName === 'gender' && displayValue) {
            // Format gender in Vietnamese
            if (displayValue === 'Male') {
                displayValue = 'Nam';
            } else if (displayValue === 'Female') {
                displayValue = 'Nữ';
            }
        }

        li.textContent = `${fieldLabel}: "${displayValue}"`;
        changesList.appendChild(li);
    });

    // Store callback for later use
    pendingNavigationCallback = callback;

    // Show modal
    modal.classList.add('show');
    document.body.style.overflow = 'hidden';
}

function hideUnsavedChangesModal() {
    const modal = document.getElementById('unsavedWarningModal');
    modal.classList.remove('show');
    document.body.style.overflow = '';
    // Don't clear callback here - let the calling function handle it
    // pendingNavigationCallback = null;
}

function clearNavigationCallback() {
    pendingNavigationCallback = null;
}

function getFieldLabel(fieldName) {
    const labels = {
        'name': 'Họ và tên',
        'email': 'Email',
        'phoneNumber': 'Số điện thoại',
        'gender': 'Giới tính',
        'DOB': 'Ngày sinh'
    };
    return labels[fieldName] || fieldName;
}

// Updated function for compatibility
function showUnsavedChangesWarning() {
    return new Promise((resolve) => {
        if (!hasUnsavedChanges()) {
            resolve(true);
            return;
        }

        showUnsavedChangesModal(() => {
            resolve(true);
        });
    });
}

// Event listeners for modal buttons
document.addEventListener('DOMContentLoaded', function () {
    // Stay on page button
    document.getElementById('stayOnPageBtn').addEventListener('click', function () {
        hideUnsavedChangesModal();
        clearNavigationCallback();
    });

    // Save and leave button
    document.getElementById('saveAndLeaveBtn').addEventListener('click', async function () {
        const btn = this;
        const originalHTML = btn.innerHTML;        // Create a timeout to reset button state if something goes wrong
        const resetTimeout = setTimeout(() => {
            console.warn('⏰ Timeout: Resetting button state');
            btn.classList.remove('loading');
            btn.innerHTML = originalHTML;
            btn.disabled = false;
        }, 30000); // 30 second timeout

        try {
            // Show loading state
            btn.classList.add('loading');
            btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Đang lưu...';
            btn.disabled = true;

            // Save changes
            const success = await saveChangesToServer();

            if (success) {
                // Save callback before clearing anything
                const savedCallback = pendingNavigationCallback;

                // Clear the timeout since we're successful
                clearTimeout(resetTimeout);

                // Clear changes first
                pendingChanges = {};
                updateSaveChangesSection();

                // Close modal
                hideUnsavedChangesModal();

                // Clear callback after using it
                clearNavigationCallback();

                // Small delay to ensure UI updates, then navigate
                setTimeout(() => {
                    if (savedCallback) {
                        try {
                            savedCallback();
                        } catch (navError) {
                            console.error('❌ Navigation callback error:', navError);
                        }
                    } else {
                        console.warn('⚠️ No saved navigation callback found');
                    }
                }, 100);

            } else {
                console.error('❌ Save failed, staying on page');
                // Clear timeout and reset button state on error
                clearTimeout(resetTimeout);
                btn.classList.remove('loading');
                btn.innerHTML = originalHTML;
                btn.disabled = false;
            }
        } catch (error) {
            console.error('💥 Error in save and leave:', error);
            // Clear timeout and reset button state on error
            clearTimeout(resetTimeout);
            btn.classList.remove('loading');
            btn.innerHTML = originalHTML;
            btn.disabled = false;
            showNotification('Có lỗi xảy ra khi lưu thay đổi', 'error');
        }
    });

    // Leave without saving button
    document.getElementById('leaveWithoutSaveBtn').addEventListener('click', function () {
        // Save callback before clearing anything
        const savedCallback = pendingNavigationCallback;

        // Clear changes and proceed
        pendingChanges = {};
        updateSaveChangesSection();
        hideUnsavedChangesModal();

        // Clear callback after using it
        clearNavigationCallback();

        // Execute navigation callback
        if (savedCallback) {
            try {
                savedCallback();
            } catch (navError) {
                console.error('❌ Navigation callback error:', navError);
            }
        } else {
            console.warn('⚠️ No saved navigation callback found (leave without save)');
        }
    });

    // Close modal when clicking overlay
    document.getElementById('unsavedWarningModal').addEventListener('click', function (e) {
        if (e.target === this) {
            hideUnsavedChangesModal();
            clearNavigationCallback();
        }
    });

    // ESC key to close modal
    document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape') {
            const modal = document.getElementById('unsavedWarningModal');
            if (modal.classList.contains('show')) {
                hideUnsavedChangesModal();
                clearNavigationCallback();
            }
        }
    });
});

// Add utility function for saving changes
async function saveChangesToServer() {
    if (Object.keys(pendingChanges).length === 0) {
        return true;
    }

    try {
        // Prepare data to send
        const formData = new FormData();
        Object.keys(pendingChanges).forEach(fieldName => {
            formData.append(fieldName, pendingChanges[fieldName]);
        });        // Send to server
        const response = await fetch('/update_profile', {
            method: 'POST',
            body: formData,
            headers: {
                'X-Requested-With': 'XMLHttpRequest'
            }
        }); if (!response.ok) {
            console.error('❌ HTTP Error:', response.status, response.statusText);
            throw new Error(`HTTP ${response.status}: ${response.statusText}`);
        }

        const result = await response.json(); if (result.success) {            // Update original values
            Object.keys(pendingChanges).forEach(fieldName => {
                originalValues[fieldName] = pendingChanges[fieldName];
            });

            // Remove changed indicators
            document.querySelectorAll('.info-item.changed').forEach(item => {
                item.classList.remove('changed');
            });

            showNotification('Cập nhật thông tin thành công!', 'success');
            return true;
        } else {
            console.error('❌ Server returned error:', result.message);
            showNotification(result.message || 'Có lỗi xảy ra khi cập nhật', 'error');
            return false;
        }

    } catch (error) {
        console.error('💥 Error in saveChangesToServer:', error);
        console.error('Stack trace:', error.stack);
        showNotification('Có lỗi xảy ra khi kết nối với máy chủ', 'error');
        return false;
    }
}

// Add event listeners for page navigation warnings
document.addEventListener('DOMContentLoaded', function () {
    // Warn before closing/refreshing page
    window.addEventListener('beforeunload', function (e) {
        if (hasUnsavedChanges()) {
            const message = 'Bạn có thông tin thay đổi chưa được lưu. Bạn có chắc chắn muốn rời khỏi trang không?';
            e.preventDefault();
            e.returnValue = message; // For Chrome
            return message; // For other browsers
        }
    });

    // Warn before clicking navigation links
    const navigationLinks = document.querySelectorAll('a:not([href^="#"]):not([target="_blank"]):not([href^="javascript:"]):not(.no-warning)');
    navigationLinks.forEach(link => {
        link.addEventListener('click', function (e) {
            if (hasUnsavedChanges()) {
                e.preventDefault();
                e.stopPropagation();

                const targetUrl = this.href; // Capture the URL before showing modal
                showUnsavedChangesModal(() => {
                    window.location.href = targetUrl;
                });
                return false;
            }
        });
    });

    // Warn before form submissions (except the profile update forms)
    const forms = document.querySelectorAll('form:not(#editForm):not(#passwordForm)');
    forms.forEach(form => {
        form.addEventListener('submit', function (e) {
            if (hasUnsavedChanges()) {
                e.preventDefault();
                e.stopPropagation();

                const targetForm = this; // Capture the form before showing modal
                showUnsavedChangesModal(() => {
                    targetForm.submit();
                });
                return false;
            }
        });
    });

    // Handle browser back/forward buttons
    window.addEventListener('popstate', function (e) {
        if (hasUnsavedChanges()) {
            // Push current state back to prevent navigation
            history.pushState(null, null, window.location.href);

            showUnsavedChangesModal(() => {
                // Allow navigation after confirmation
                history.back();
            });
            return;
        }
    });

    // Push initial state for popstate handling
    history.replaceState(null, null, window.location.href);
});

// Add utility function to bypass warning for specific actions
function bypassUnsavedWarning(callback) {
    const originalChanges = { ...pendingChanges };
    pendingChanges = {}; // Temporarily clear changes

    if (typeof callback === 'function') {
        callback();
    }

    // Restore changes after action
    setTimeout(() => {
        pendingChanges = originalChanges;
        updateSaveChangesSection();
    }, 100);
}

// Add method to clear unsaved changes (for logout, etc.)
function clearUnsavedChanges() {
    pendingChanges = {};
    updateSaveChangesSection();
}

// Expose global functions for onclick handlers
window.editField = editField;
window.togglePassword = togglePassword;
window.hasUnsavedChanges = hasUnsavedChanges;
window.showUnsavedChangesWarning = showUnsavedChangesWarning;
window.showUnsavedChangesModal = showUnsavedChangesModal;
window.bypassUnsavedWarning = bypassUnsavedWarning;
window.clearUnsavedChanges = clearUnsavedChanges;
window.saveChangesToServer = saveChangesToServer;

// ==================== Avatar Crop Functionality ====================
let cropper = null;
let currentFile = null;
let scaleX = 1;
let scaleY = 1;

function handleAvatarUpload(input) {
    if (input.files && input.files[0]) {
        const file = input.files[0];
        
        // Kiểm tra kích thước file (max 5MB)
        if (file.size > 5 * 1024 * 1024) {
            alert('Kích thước ảnh không được vượt quá 5MB!');
            input.value = '';
            return;
        }
        
        // Kiểm tra loại file
        if (!file.type.startsWith('image/')) {
            alert('Vui lòng chọn file ảnh!');
            input.value = '';
            return;
        }
        
        // Lưu file và hiển thị modal crop
        currentFile = file;
        
        const reader = new FileReader();
        reader.onload = function(e) {
            const cropImage = document.getElementById('cropImage');
            cropImage.src = e.target.result;
            
            // Mở modal
            const modal = new bootstrap.Modal(document.getElementById('avatarCropModal'));
            modal.show();
            
            // Khởi tạo cropper sau khi modal hiển thị
            document.getElementById('avatarCropModal').addEventListener('shown.bs.modal', function() {
                if (cropper) {
                    cropper.destroy();
                }
                
                // Reset slider về 0 trước khi khởi tạo cropper
                document.getElementById('zoomSlider').value = 0;
                
                cropper = new Cropper(cropImage, {
                    aspectRatio: 1,
                    viewMode: 0,
                    dragMode: 'move',
                    autoCropArea: 1,
                    restore: false,
                    guides: true,
                    center: true,
                    highlight: false,
                    cropBoxMovable: true,
                    cropBoxResizable: true,
                    toggleDragModeOnDblclick: false,
                    minZoomRatio: 0.1,
                    maxZoomRatio: 2.5,
                    ready: function() {
                        // Zoom về 0.1 để lấy zoom tối thiểu thực tế mà Cropper cho phép
                        cropper.zoomTo(0.1);
                        
                        setTimeout(() => {
                            const imageData = cropper.getImageData();
                            window.cropperMinZoom = imageData.width / imageData.naturalWidth;
                            console.log('Cropper actual min zoom:', window.cropperMinZoom);
                            
                            // Zoom ảnh về mức 1 (100%)
                            cropper.zoomTo(1);
                            
                            // Đợi một chút để cropper render xong, sau đó đặt slider về giá trị tương ứng zoom 1.0
                            // Formula: zoom = minZoom + (slider * (2.5 - minZoom) / 2)
                            // 1.0 = minZoom + (slider * (2.5 - minZoom) / 2) => slider = (1.0 - minZoom) * 2 / (2.5 - minZoom)
                            setTimeout(() => {
                                const sliderFor1 = (1.0 - window.cropperMinZoom) * 2 / (2.5 - window.cropperMinZoom);
                                document.getElementById('zoomSlider').value = sliderFor1;
                                console.log('Initial zoom set to 1.0, slider at', sliderFor1);
                            }, 50);
                        }, 50);
                        
                        scaleX = 1;
                        scaleY = 1;
                    },
                    zoom: function(event) {
                        // Cập nhật slider khi zoom bằng chuột wheel
                        setTimeout(() => {
                            if (!window.cropperMinZoom) return;
                            
                            const imageData = cropper.getImageData();
                            const ratio = imageData.width / imageData.naturalWidth;
                            
                            // Công thức ngược: slider = (zoom - minZoom) * 2 / (2.5 - minZoom)
                            const sliderValue = (ratio - window.cropperMinZoom) * 2 / (2.5 - window.cropperMinZoom);
                            // Giới hạn slider trong khoảng 0-2
                            document.getElementById('zoomSlider').value = Math.max(0, Math.min(2, sliderValue));
                            console.log('Zoom event - Ratio:', ratio, 'MinZoom:', window.cropperMinZoom, 'Slider:', sliderValue);
                        }, 10);
                    }
                });
                
                // Xử lý zoom slider
                document.getElementById('zoomSlider').oninput = function(e) {
                    if (!window.cropperMinZoom) return;
                    
                    const value = parseFloat(e.target.value);
                    
                    // Công thức: slider 0-2 map to zoom minZoom-2.5
                    // value=0 -> zoom=minZoom, value=2 -> zoom=2.5
                    const zoomValue = window.cropperMinZoom + (value * (2.5 - window.cropperMinZoom) / 2);
                    cropper.zoomTo(zoomValue);
                    console.log('Slider:', value, 'MinZoom:', window.cropperMinZoom, 'Zoom:', zoomValue);
                };
            }, { once: true });
        };
        reader.readAsDataURL(file);
    }
}

function zoomImage(ratio) {
    if (cropper && window.cropperMinZoom) {
        const imageData = cropper.getImageData();
        
        // Tính tỷ lệ zoom hiện tại
        const currentRatio = imageData.width / imageData.naturalWidth;
        
        // Nếu là zoom out (ratio âm) và đang gần minZoom, zoom trực tiếp về minZoom
        if (ratio < 0 && currentRatio - window.cropperMinZoom < Math.abs(ratio) * 2) {
            cropper.zoomTo(window.cropperMinZoom);
            document.getElementById('zoomSlider').value = 0;
            console.log('Zoomed to minimum:', window.cropperMinZoom);
        } else {
            // Tính tỷ lệ zoom mới
            const newRatio = currentRatio + ratio;
            
            // Giới hạn zoom từ minZoom đến 2.5 (250%)
            if (newRatio >= window.cropperMinZoom && newRatio <= 2.5) {
                cropper.zoom(ratio);
            } else if (newRatio < window.cropperMinZoom) {
                cropper.zoomTo(window.cropperMinZoom);
                document.getElementById('zoomSlider').value = 0;
            } else if (newRatio > 2.5) {
                cropper.zoomTo(2.5);
                document.getElementById('zoomSlider').value = 2;
            }
        }
    }
}

function rotateImage(degree) {
    if (cropper) {
        cropper.rotate(degree);
    }
}

function flipImage(direction) {
    if (cropper) {
        if (direction === 'horizontal') {
            scaleX = scaleX * -1;
            cropper.scaleX(scaleX);
        } else if (direction === 'vertical') {
            scaleY = scaleY * -1;
            cropper.scaleY(scaleY);
        }
    }
}

function resetCrop() {
    if (cropper && window.cropperMinZoom) {
        cropper.reset();
        // Sau khi reset, zoom về mức 1 (100%) và tính lại slider
        setTimeout(() => {
            cropper.zoomTo(1);
            // Formula: slider = (1.0 - minZoom) * 2 / (2.5 - minZoom)
            const sliderFor1 = (1.0 - window.cropperMinZoom) * 2 / (2.5 - window.cropperMinZoom);
            document.getElementById('zoomSlider').value = sliderFor1;
        }, 50);
        scaleX = 1;
        scaleY = 1;
    }
}

function cancelCrop() {
    if (cropper) {
        cropper.destroy();
        cropper = null;
    }
    currentFile = null;
    document.getElementById('avatarInput').value = '';
}

function applyCrop() {
    if (!cropper || !currentFile) {
        return;
    }
    
    // Lấy canvas từ cropper với kích thước 400x400
    const canvas = cropper.getCroppedCanvas({
        width: 400,
        height: 400,
        imageSmoothingEnabled: true,
        imageSmoothingQuality: 'high',
        fillColor: '#ffffff'
    });
    
    if (!canvas) {
        alert('Không thể xử lý ảnh. Vui lòng thử lại!');
        return;
    }
    
    // Tạo canvas mới với nền trắng
    const finalCanvas = document.createElement('canvas');
    finalCanvas.width = 400;
    finalCanvas.height = 400;
    const ctx = finalCanvas.getContext('2d');
    
    // Vẽ nền trắng
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, 400, 400);
    
    // Vẽ ảnh đã crop lên trên
    ctx.drawImage(canvas, 0, 0, 400, 400);
    
    // Hiển thị loading
    const applyBtn = event.target;
    const uploadAvatarUrl = applyBtn.getAttribute('data-upload-url');
    const originalText = applyBtn.innerHTML;
    applyBtn.disabled = true;
    applyBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Đang xử lý...';
    
    // Convert canvas thành blob (sử dụng finalCanvas có nền trắng)
    finalCanvas.toBlob(function(blob) {
        // Tạo FormData và upload
        const formData = new FormData();
        formData.append('avatar', blob, currentFile.name);
        
        fetch(uploadAvatarUrl, {
            method: 'POST',
            body: formData,
            headers: {
                'X-Requested-With': 'XMLHttpRequest'
            }
        })
        .then(response => response.json())
        .then(data => {
            applyBtn.disabled = false;
            applyBtn.innerHTML = originalText;
            
            if (data.success) {
                // Đóng modal
                bootstrap.Modal.getInstance(document.getElementById('avatarCropModal')).hide();
                cancelCrop();
                
                // Reload trang để cập nhật avatar
                showNotification(data.message, 'success');
                setTimeout(() => {
                    location.reload();
                }, 1500);
            } else {
                alert(data.message || 'Có lỗi xảy ra khi tải lên avatar!');
            }
        })
        .catch(error => {
            applyBtn.disabled = false;
            applyBtn.innerHTML = originalText;
            console.error('Error:', error);
            alert('Có lỗi xảy ra khi tải lên avatar!');
        });
    }, 'image/jpeg', 0.95);
}

function deleteAvatar() {
    if (!confirm('Bạn có chắc chắn muốn xóa avatar?')) {
        return;
    }
    
    // Lấy URL từ data attribute
    const deleteBtn = document.querySelector('.delete-avatar-btn');
    const deleteAvatarUrl = deleteBtn.getAttribute('data-delete-url');
    const userFirstChar = deleteBtn.getAttribute('data-user-char');
    
    fetch(deleteAvatarUrl, {
        method: 'POST',
        headers: {
            'X-Requested-With': 'XMLHttpRequest'
        }
    })
    .then(response => response.json())
    .then(data => {
        if (data.success) {
            // Cập nhật avatar về chữ cái đầu
            const avatarDiv = document.getElementById('profileAvatar');
            avatarDiv.innerHTML = userFirstChar;
            
            // Ẩn nút xóa
            const deleteBtn = document.querySelector('.delete-avatar-btn');
            if (deleteBtn) {
                deleteBtn.remove();
            }
            
            showNotification(data.message, 'success');
        } else {
            alert(data.message || 'Có lỗi xảy ra khi xóa avatar!');
        }
    })
    .catch(error => {
        console.error('Error:', error);
        alert('Có lỗi xảy ra khi xóa avatar!');
    });
}

// Expose avatar crop functions globally
window.handleAvatarUpload = handleAvatarUpload;
window.zoomImage = zoomImage;
window.rotateImage = rotateImage;
window.flipImage = flipImage;
window.resetCrop = resetCrop;
window.cancelCrop = cancelCrop;
window.applyCrop = applyCrop;
window.deleteAvatar = deleteAvatar;