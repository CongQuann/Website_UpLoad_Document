/**
 * Edit User Page JavaScript
 * Handles user editing interactions, form validation, and modal management
 */

// Global data storage
let rolesData = [];
let departmentsData = [];
let branchesData = [];
let userData = {};

// Track changes
let originalValues = {};
let pendingChanges = {};

// Initialize edit user page functionality
document.addEventListener('DOMContentLoaded', function () {
    loadPageData();
    initializeEditUserPage();

    // Load all user emails for uniqueness validation
    try {
        const emailScript = document.getElementById('allUserEmails');
        if (emailScript) {
            window.allUserEmails = JSON.parse(emailScript.textContent);
        }
    } catch (e) {
        window.allUserEmails = [];
    }
});

/**
 * Load page data from hidden JSON scripts
 */
function loadPageData() {
    try {
        rolesData = JSON.parse(document.getElementById('rolesData').textContent);
        departmentsData = JSON.parse(document.getElementById('departmentsData').textContent);
        branchesData = JSON.parse(document.getElementById('branchesData').textContent);
        userData = JSON.parse(document.getElementById('userData').textContent);
    } catch (error) {
        console.error('Error loading page data:', error);
    }
}

function initializeEditUserPage() {
    initializeEditableFields();
    initializeModals();
    initializeOriginalValues();
    initializeAdminPasswordForm();
}

/**
 * Initialize admin password form validation and toggle
 */
function initializeAdminPasswordForm() {
    const passwordForm = document.getElementById('adminPasswordForm');
    if (passwordForm) {
        passwordForm.addEventListener('submit', function (e) {
            if (!validateAdminPasswordForm()) {
                e.preventDefault();
            }
        });
        // Kiểm tra ngay khi blur khỏi input mật khẩu mới
        const newPasswordInput = document.getElementById('newPassword');
        if (newPasswordInput) {
            newPasswordInput.addEventListener('blur', function () {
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
        // Toggle hiện/ẩn mật khẩu
        const toggleButtons = passwordForm.querySelectorAll('[data-toggle-password]');
        toggleButtons.forEach(button => {
            button.addEventListener('click', function () {
                const fieldId = button.getAttribute('data-toggle-password');
                const field = document.getElementById(fieldId);
                if (field) {
                    field.type = field.type === 'password' ? 'text' : 'password';
                    const icon = button.querySelector('i');
                    if (icon) {
                        icon.classList.toggle('fa-eye');
                        icon.classList.toggle('fa-eye-slash');
                    }
                }
            });
        });
    }
}

/**
 * Validate admin password form
 */
function validateAdminPasswordForm() {
    const newPassword = document.getElementById('newPassword').value;
    const confirmPassword = document.getElementById('confirmPassword').value;
    clearFormErrors(document.getElementById('adminPasswordForm'));
    if (!newPassword.trim()) {
        showFieldError('newPassword', 'Vui lòng nhập mật khẩu mới!');
        return false;
    }
    if (newPassword.length < 6) {
        showFieldError('newPassword', 'Mật khẩu phải có ít nhất 6 ký tự!');
        return false;
    }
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
    return true;
}

/**
 * Show field error message
 */
function showFieldError(fieldId, message) {
    const field = document.getElementById(fieldId);
    if (!field) return;
    field.classList.add('is-invalid');
    const existingError = field.parentNode.querySelector('.invalid-feedback');
    if (existingError) {
        existingError.remove();
    }
    const errorDiv = document.createElement('div');
    errorDiv.className = 'invalid-feedback';
    errorDiv.textContent = message;
    field.parentNode.appendChild(errorDiv);
    field.focus();
}

/**
 * Clear form errors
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
 * Initialize original values for tracking changes
 */
function initializeOriginalValues() {
    console.log('=== initializeOriginalValues ===');

    // For simple text fields, use display values
    const textFields = ['name', 'email', 'phoneNumber'];
    textFields.forEach(field => {
        const displayElement = document.getElementById(field + '-display');
        if (displayElement) {
            originalValues[field] = displayElement.textContent.trim();
            console.log(`Text field ${field}:`, originalValues[field]);
        }
    });

    // For special fields, use raw values from userData for accurate comparison
    if (userData) {
        // Gender: use raw value (Male/Female) for comparison
        if (userData.gender) {
            originalValues['gender'] = userData.gender;
        }

        // Date: use formatted value for comparison
        if (userData.DOB) {
            originalValues['DOB'] = userData.DOB;
        }

        // Dropdown IDs: convert to string for comparison
        if (userData.role_id !== null && userData.role_id !== undefined) {
            originalValues['role_id'] = String(userData.role_id);
        }
        if (userData.department_id !== null && userData.department_id !== undefined) {
            originalValues['department_id'] = String(userData.department_id);
        }
        if (userData.branch_id !== null && userData.branch_id !== undefined) {
            originalValues['branch_id'] = String(userData.branch_id);
        }

        console.log('Special fields from userData:', {
            gender: originalValues['gender'],
            DOB: originalValues['DOB'],
            role_id: originalValues['role_id'],
            department_id: originalValues['department_id'],
            branch_id: originalValues['branch_id']
        });
    }

    console.log('All original values:', originalValues);
}

/**
 * Update the save changes section visibility and content
 */
function updateSaveChangesSection() {
    console.log('=== updateSaveChangesSection called ===');
    try {
        const section = document.getElementById('saveChangesSection');
        const countElement = document.getElementById('changesCount');

        console.log('Section element:', section);
        console.log('Count element:', countElement);

        const changeCount = Object.keys(pendingChanges).length;

        console.log('Change count:', changeCount);
        console.log('Pending changes:', pendingChanges);

        if (changeCount > 0) {
            if (section) {
                section.style.display = 'flex';
                console.log('Section display set to flex');
            } else {
                console.error('saveChangesSection element not found!');
            }

            if (countElement) {
                countElement.textContent = changeCount.toString();
                console.log('Updated count to:', changeCount);
            } else {
                console.error('changesCount element not found!');
            }
        } else {
            if (section) {
                section.style.display = 'none';
            }
        }
    } catch (error) {
        console.error('Error in updateSaveChangesSection:', error);
    }
}

/**
 * Initialize editable field functionality
 */
function initializeEditableFields() {
    const editableItems = document.querySelectorAll('.info-item:not(.readonly)');
    editableItems.forEach(item => {
        item.addEventListener('click', function () {
            const fieldName = this.dataset.field;
            if (fieldName === 'password') {
                // Chỉ mở modal đổi mật khẩu admin
                var modal = new bootstrap.Modal(document.getElementById('adminPasswordModal'));
                modal.show();
            } else if (fieldName) {
                editField(fieldName);
            }
        });

        // Add keyboard accessibility
        item.addEventListener('keydown', function (e) {
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                const fieldName = this.dataset.field;
                if (fieldName === 'password') {
                    var modal = new bootstrap.Modal(document.getElementById('adminPasswordModal'));
                    modal.show();
                } else if (fieldName) {
                    editField(fieldName);
                }
            }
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
                clearFormErrors(form);
            }
        });
    });

    // Edit form is no longer using submit button, so no need to prevent default
}

/**
 * Edit field functionality
 * @param {string} fieldName - The name of the field to edit
 */
function editField(fieldName) {
    const modal = new bootstrap.Modal(document.getElementById('editModal'));
    const title = document.getElementById('editModalTitle');
    const body = document.getElementById('editModalBody');

    const fieldLabels = {
        'name': 'Họ và Tên',
        'email': 'Email',
        'phoneNumber': 'Số Điện Thoại',
        'gender': 'Giới Tính',
        'DOB': 'Ngày Sinh',
        'userName': 'Tên Đăng Nhập',
        'role_id': 'Vai Trò',
        'department_id': 'Phòng Ban',
        'branch_id': 'Chi Nhánh'
    };

    title.textContent = `Chỉnh sửa ${fieldLabels[fieldName] || fieldName}`;

    let inputHtml = '';
    const currentValue = getCurrentValue(fieldName);

    if (fieldName === 'gender') {
        inputHtml = generateGenderInput(fieldName, fieldLabels[fieldName], currentValue);
    } else if (fieldName === 'DOB') {
        inputHtml = generateDateInput(fieldName, fieldLabels[fieldName], currentValue);
    } else if (fieldName === 'role_id') {
        inputHtml = generateRoleInput(fieldName, fieldLabels[fieldName], currentValue);
    } else if (fieldName === 'department_id') {
        inputHtml = generateDepartmentInput(fieldName, fieldLabels[fieldName], currentValue);
    } else if (fieldName === 'branch_id') {
        inputHtml = generateBranchInput(fieldName, fieldLabels[fieldName], currentValue);
    } else {
        inputHtml = generateTextInput(fieldName, fieldLabels[fieldName], currentValue);
    }

    body.innerHTML = inputHtml;

    // Set data-field attribute for saveChanges function
    document.getElementById('editModal').setAttribute('data-field', fieldName);

    modal.show();

    // Focus on the input field
    setTimeout(() => {
        const input = body.querySelector('input, select');
        if (input) {
            input.focus();

            if (fieldName === 'name') {
                input.addEventListener('blur', () => {
                    input.value = formatName(input.value);
                });
            }

            if (fieldName === 'phoneNumber') {
                input.addEventListener('blur', () => {
                    input.value = input.value.replace(/\s+/g, '');
                });
            }
        }
    }, 150);
}

/**
 * Generate gender select input HTML
 */
function generateGenderInput(fieldName, label, currentValue) {
    return `
        <div class="mb-3">
            <label for="${fieldName}" class="form-label">${label}</label>
            <select class="form-select" id="${fieldName}" name="${fieldName}">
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
            <input type="${inputType}" class="form-control" id="${fieldName}" name="${fieldName}" value="${escapeHtml(displayValue)}" ${required}>
            <div class="invalid-feedback"></div>
        </div>
    `;
}

/**
 * Generate role select input HTML
 */
function generateRoleInput(fieldName, label, currentValue) {
    let optionsHtml = '<option value="">-- Chọn vai trò --</option>';

    rolesData.forEach(role => {
        const selected = role.id === currentValue ? 'selected' : '';
        optionsHtml += `<option value="${role.id}" ${selected}>${escapeHtml(role.ten_vai_tro)}</option>`;
    });

    return `
        <div class="mb-3">
            <label for="${fieldName}" class="form-label">${label}</label>
            <select class="form-select" id="${fieldName}" name="${fieldName}">
                ${optionsHtml}
            </select>
        </div>
    `;
}

/**
 * Generate department select input HTML
 */
function generateDepartmentInput(fieldName, label, currentValue) {
    let optionsHtml = '<option value="">-- Chọn phòng ban --</option>';

    departmentsData.forEach(dept => {
        const selected = dept.id === currentValue ? 'selected' : '';
        optionsHtml += `<option value="${dept.id}" ${selected}>${escapeHtml(dept.ten_phong_ban)}</option>`;
    });

    return `
        <div class="mb-3">
            <label for="${fieldName}" class="form-label">${label}</label>
            <select class="form-select" id="${fieldName}" name="${fieldName}">
                ${optionsHtml}
            </select>
        </div>
    `;
}

/**
 * Generate branch select input HTML
 */
function generateBranchInput(fieldName, label, currentValue) {
    let optionsHtml = '<option value="">-- Chọn chi nhánh --</option>';

    branchesData.forEach(branch => {
        const selected = branch.id === currentValue ? 'selected' : '';
        optionsHtml += `<option value="${branch.id}" ${selected}>${escapeHtml(branch.ten_chi_nhanh)}</option>`;
    });

    return `
        <div class="mb-3">
            <label for="${fieldName}" class="form-label">${label}</label>
            <select class="form-select" id="${fieldName}" name="${fieldName}">
                ${optionsHtml}
            </select>
        </div>
    `;
}

/**
 * Get current value of a field
 * @param {string} fieldName - The name of the field
 * @returns {string} The current value
 */
function getCurrentValue(fieldName) {
    // Check if there's a pending change first (prioritize temporary changes)
    if (pendingChanges.hasOwnProperty(fieldName)) {
        console.log(`Using pending change for ${fieldName}:`, pendingChanges[fieldName]);
        return pendingChanges[fieldName].toString();
    }

    // Use user data from database for accurate values
    if (userData && userData[fieldName] !== undefined && userData[fieldName] !== null) {
        return userData[fieldName].toString();
    }

    // Fallback to display element
    const displayElement = document.getElementById(fieldName + '-display');
    if (!displayElement) return '';

    let value = displayElement.textContent.trim();

    // Handle special cases
    if (value === 'Chưa cập nhật' || value === 'Chưa xác định') {
        return '';
    }

    // Convert display value back to database value for gender
    if (fieldName === 'gender') {
        if (value === 'Nam') return 'Male';
        if (value === 'Nữ') return 'Female';
    }

    return value;
}

/**
 * Escape HTML to prevent XSS
 */
function escapeHtml(text) {
    const map = {
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#039;'
    };
    return text.replace(/[&<>"']/g, function (m) { return map[m]; });
}

/**
 * Validate field value
 */
function formatName(name) {
    return name
        .trim()
        .toLowerCase()
        .split(/\s+/)
        .map(word => word.charAt(0).toUpperCase() + word.slice(1))
        .join(' ');
}

function validateField(fieldName, value) {
    if (!value) value = ""; // tránh lỗi null/undefined
    value = value.trim();

    switch (fieldName) {
        case 'userName':
            if (value.length === 0) {
                return 'Tên đăng nhập không được để trống';
            }
            if (value.length < 3) {
                return 'Tên đăng nhập phải có ít nhất 3 ký tự';
            }
            if (/\s/.test(value)) {
                return 'Tên đăng nhập không được chứa khoảng trắng';
            }
            break;

        case 'name':
            if (value.length === 0) {
                return 'Họ tên không được để trống';
            }
            if (/\d/.test(value)) {
                return 'Họ và tên không được chứa số';
            }
            // chỉ chấp nhận chữ cái, khoảng trắng, dấu nháy đơn, hoặc gạch nối
            const nameRegex = /^[A-Za-zÀ-ỹà-ỹĐđ\s'-]+$/;
            if (!nameRegex.test(value)) {
                return 'Họ và tên chỉ được chứa chữ cái, khoảng trắng, dấu nháy hoặc gạch nối';
            }
            if (value.length < 2 || value.length > 50) {
                return 'Họ và tên phải từ 2 đến 50 ký tự';
            }
            break;

        case 'email':
            if (value.length === 0) {
                return 'Email không được để trống';
            }
            const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
            if (!emailRegex.test(value)) {
                return 'Email không đúng định dạng';
            }
            // Kiểm tra trùng lặp email (frontend)
            if (window.allUserEmails && Array.isArray(window.allUserEmails)) {
                const emailLower = value.toLowerCase();
                const currentEmail = (userData && userData.email)
                    ? userData.email.trim().toLowerCase()
                    : null;
                if (emailLower !== currentEmail &&
                    window.allUserEmails.map(e => e.toLowerCase()).includes(emailLower)) {
                    return 'Email đã tồn tại, vui lòng nhập email khác';
                }
            }
            break;

        case 'phoneNumber':
            if (value.length === 0) {
                return 'Số điện thoại không được để trống';
            }
            // chỉ cho phép số, không ký tự khác, tối đa 10 chữ số
            if (!/^\d{1,10}$/.test(value)) {
                return 'Số điện thoại chỉ được nhập số và tối đa 10 số';
            }
            break;

        case 'DOB':
            if (value) {
                const today = new Date();
                const dob = new Date(value);
                if (dob > today) {
                    return 'Ngày sinh không thể là ngày trong tương lai';
                }
            }
            break;
    }

    return null;
}

/**
 * Show loading state
 */
function showLoading() {
    const saveButton = document.querySelector('#editModal .btn-primary');
    if (saveButton) {
        saveButton.disabled = true;
        saveButton.innerHTML = '<span class="spinner-border spinner-border-sm me-2" role="status"></span>Đang lưu...';
    }
}

/**
 * Hide loading state
 */
function hideLoading() {
    const saveButton = document.querySelector('#editModal .btn-primary');
    if (saveButton) {
        saveButton.disabled = false;
        saveButton.innerHTML = 'Lưu thay đổi';
    }
}

/**
 * Show success message
 */
function showSuccess(message) {
    // Create success alert
    const alert = document.createElement('div');
    alert.className = 'alert alert-success alert-dismissible fade show position-fixed';
    alert.style.top = '20px';
    alert.style.right = '20px';
    alert.style.zIndex = '9999';
    alert.innerHTML = `
        <i class="fas fa-check-circle me-2"></i>
        ${message}
        <button type="button" class="btn-close" data-bs-dismiss="alert"></button>
    `;

    document.body.appendChild(alert);

    // Auto remove after 3 seconds
    setTimeout(() => {
        if (alert.parentNode) {
            alert.remove();
        }
    }, 3000);
}

/**
 * Show error message
 */
function showError(message) {
    // Create error alert
    const alert = document.createElement('div');
    alert.className = 'alert alert-danger alert-dismissible fade show position-fixed';
    alert.style.top = '20px';
    alert.style.right = '20px';
    alert.style.zIndex = '9999';
    alert.innerHTML = `
        <i class="fas fa-exclamation-circle me-2"></i>
        ${message}
        <button type="button" class="btn-close" data-bs-dismiss="alert"></button>
    `;

    document.body.appendChild(alert);

    // Auto remove after 5 seconds
    setTimeout(() => {
        if (alert.parentNode) {
            alert.remove();
        }
    }, 5000);
}

/**
 * Save changes to the server
 */
function saveChanges() {
    console.log('saveChanges() called');
    const fieldName = document.getElementById('editModal').getAttribute('data-field');
    console.log('fieldName:', fieldName);
    const inputElement = document.querySelector('#editModal input, #editModal select');
    console.log('inputElement:', inputElement);

    if (!inputElement) {
        console.error('No input element found');
        showError('Không tìm thấy trường để lưu');
        return;
    }

    const newValue = inputElement.value;

    // Validate the field
    const validationError = validateField(fieldName, newValue);
    if (validationError) {
        inputElement.classList.add('is-invalid');
        let feedback = inputElement.parentNode.querySelector('.invalid-feedback');
        if (!feedback) {
            // Create feedback if not exist
            feedback = document.createElement('div');
            feedback.className = 'invalid-feedback';
            inputElement.parentNode.appendChild(feedback);
        }
        feedback.textContent = validationError;
        feedback.style.display = 'block';
        return;
    }
    // Remove validation error styling and message
    inputElement.classList.remove('is-invalid');
    const feedback = inputElement.parentNode.querySelector('.invalid-feedback');
    if (feedback) {
        feedback.textContent = '';
        feedback.style.display = 'none';
    }

    // Remove validation error styling
    inputElement.classList.remove('is-invalid');

    console.log(`Saving temporary change: ${fieldName} = ${newValue}`);

    // Update UI immediately (temporary save)
    updateFieldDisplay(fieldName, newValue);

    // Track the change in pendingChanges
    if (newValue !== originalValues[fieldName]) {
        pendingChanges[fieldName] = newValue;
        console.log(`Added to pendingChanges:`, pendingChanges);

        // Mark field as changed
        markFieldAsChanged(fieldName);
    } else {
        delete pendingChanges[fieldName];
        console.log(`Removed from pendingChanges (same as original):`, pendingChanges);

        // Remove changed marking
        unmarkFieldAsChanged(fieldName);
    }

    // Update save changes section
    updateSaveChangesSection();

    // Close modal
    const modal = bootstrap.Modal.getInstance(document.getElementById('editModal'));
    modal.hide();

    // No flash message for temporary saves
}

/**
 * Update field display in the UI
 * @param {string} fieldName - The name of the field to update
 * @param {string} newValue - The new value to display
 */
function updateFieldDisplay(fieldName, newValue) {
    const displayElement = document.getElementById(fieldName + '-display');
    if (!displayElement) {
        console.error(`Display element not found for field: ${fieldName}`);
        return;
    }

    // Handle special field formatting
    if (fieldName === 'gender') {
        if (newValue === 'Male') {
            displayElement.textContent = 'Nam';
        } else if (newValue === 'Female') {
            displayElement.textContent = 'Nữ';
        } else {
            displayElement.textContent = newValue || 'Chưa cập nhật';
        }
    } else if (fieldName === 'DOB') {
        if (newValue) {
            // Convert YYYY-MM-DD to DD/MM/YYYY for display
            const date = new Date(newValue);
            displayElement.textContent = date.toLocaleDateString('vi-VN');
        } else {
            displayElement.textContent = 'Chưa cập nhật';
        }
    } else if (fieldName === 'role_id') {
        // Find role name from rolesData
        const role = rolesData.find(r => r.id == newValue);
        displayElement.textContent = role ? role.ten_vai_tro : 'Chưa xác định';
    } else if (fieldName === 'department_id') {
        // Find department name from departmentsData
        const dept = departmentsData.find(d => d.id == newValue);
        displayElement.textContent = dept ? dept.ten_phong_ban : 'Chưa xác định';
    } else if (fieldName === 'branch_id') {
        // Find branch name from branchesData
        const branch = branchesData.find(b => b.id == newValue);
        displayElement.textContent = branch ? branch.ten_chi_nhanh : 'Chưa xác định';
    } else {
        // For regular text fields
        displayElement.textContent = newValue || 'Chưa cập nhật';
    }

    // Add visual indicator that field has changed
    const infoItem = displayElement.closest('.info-item');
    if (infoItem) {
        infoItem.classList.add('changed');
    }

    console.log(`Updated display for ${fieldName}:`, displayElement.textContent);
}

/**
 * Validate field form
 */
function validateFieldForm(fieldName) {
    const form = document.getElementById('editFieldForm');
    const input = form.querySelector(`[name="${fieldName}"]`);

    if (!input) return true;

    let isValid = true;
    let errorMessage = '';

    // Clear previous validation
    input.classList.remove('is-invalid');
    const feedback = input.nextElementSibling;
    if (feedback && feedback.classList.contains('invalid-feedback')) {
        feedback.textContent = '';
    }

    // Check required fields
    if (input.hasAttribute('required') && !input.value.trim()) {
        isValid = false;
        errorMessage = 'Trường này là bắt buộc.';
    }

    // Email validation
    if (input.type === 'email' && input.value.trim()) {
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(input.value.trim())) {
            isValid = false;
            errorMessage = 'Email không hợp lệ.';
        }
    }

    // Phone validation
    if (fieldName === 'phoneNumber' && input.value.trim()) {
        const phoneRegex = /^[0-9+\-\s()]+$/;
        if (!phoneRegex.test(input.value.trim()) || input.value.trim().length < 10) {
            isValid = false;
            errorMessage = 'Số điện thoại không hợp lệ.';
        }
    }

    // Username validation
    if (fieldName === 'userName' && input.value.trim()) {
        const usernameRegex = /^[a-zA-Z0-9_]+$/;
        if (!usernameRegex.test(input.value.trim()) || input.value.trim().length < 3) {
            isValid = false;
            errorMessage = 'Tên đăng nhập phải có ít nhất 3 ký tự và chỉ chứa chữ, số và dấu gạch dưới.';
        }
    }

    if (!isValid) {
        input.classList.add('is-invalid');
        if (feedback && feedback.classList.contains('invalid-feedback')) {
            feedback.textContent = errorMessage;
        }
    }

    return isValid;
}

/**
 * Clear form errors
 */
function clearFormErrors(form) {
    const invalidInputs = form.querySelectorAll('.is-invalid');
    invalidInputs.forEach(input => {
        input.classList.remove('is-invalid');
    });

    const feedbacks = form.querySelectorAll('.invalid-feedback');
    feedbacks.forEach(feedback => {
        feedback.textContent = '';
    });
}

/**
 * Escape HTML to prevent XSS
 */
function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

/**
 * Format date for input field (YYYY-MM-DD)
 */
function formatDateForInput(dateString) {
    if (!dateString || dateString === 'Chưa cập nhật') return '';

    try {
        const date = new Date(dateString);
        return date.toISOString().split('T')[0];
    } catch (error) {
        console.error('Error formatting date:', error);
        return '';
    }
}

/**
 * Show success message
 */
function showSuccessMessage(message) {
    if (typeof window.showNotification === 'function') {
        window.showNotification(message, 'success', 5000);
    } else {
        // Minimal fallback
        alert(message);
    }
}

/**
 * Show error message
 */
function showErrorMessage(message) {
    if (typeof window.showNotification === 'function') {
        window.showNotification(message, 'error', 7000);
    } else {
        // Minimal fallback
        alert(message);
    }
}

/**
 * Save all pending changes to database
 */
function saveAllChanges() {
    if (Object.keys(pendingChanges).length === 0) {
        showErrorMessage('Không có thay đổi nào để lưu');
        return;
    }
    // Show loading state
    const saveButton = document.getElementById('saveAllChangesBtn') || document.getElementById('saveChangesSection');
    const originalText = saveButton ? saveButton.innerHTML : '';
    if (saveButton) {
        saveButton.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Đang lưu...';
        saveButton.disabled = true;
    }
    console.log('Saving changes:', pendingChanges);

    // Prepare FormData (same as profile.js)
    const formData = new FormData();
    Object.keys(pendingChanges).forEach(fieldName => {
        formData.append(fieldName, pendingChanges[fieldName]);
    });

    // Send changes to server
    fetch(window.location.pathname, {
        method: 'POST',
        headers: {
            'X-Requested-With': 'XMLHttpRequest'
        },
        body: formData
    })
        .then(response => response.json())
        .then(data => {
            if (data.success) {
                // Clear pending changes
                pendingChanges = {};
                console.log('Changes saved successfully');
                // Redirect to users page immediately - flash message will show there
                window.location.href = '/admin/users';
            } else {
                throw new Error(data.message || 'Có lỗi xảy ra khi lưu thay đổi');
            }
        })
        .catch(error => {
            console.error('Error saving changes:', error);
            showErrorMessage(error.message || 'Có lỗi xảy ra khi lưu thay đổi');
        })
        .finally(() => {
            if (saveButton) {
                saveButton.innerHTML = originalText;
                saveButton.disabled = false;
            }
        });
}

/**
 * Mark a field as changed with visual indicator
 * @param {string} fieldName - The name of the field to mark
 */
function markFieldAsChanged(fieldName) {
    const fieldElement = document.querySelector(`[data-field="${fieldName}"]`);
    if (fieldElement) {
        fieldElement.classList.add('changed');
        console.log(`Marked field ${fieldName} as changed`);
    }
}

/**
 * Remove changed marking from a field
 * @param {string} fieldName - The name of the field to unmark
 */
function unmarkFieldAsChanged(fieldName) {
    const fieldElement = document.querySelector(`[data-field="${fieldName}"]`);
    if (fieldElement) {
        fieldElement.classList.remove('changed');
        console.log(`Unmarked field ${fieldName} as changed`);
    }
}

// Expose global functions for modal handlers
window.editField = editField;
window.saveAllChanges = saveAllChanges;
window.saveChanges = saveChanges;
// --- Unsaved changes modal logic ---
function hasUnsavedChanges() {
    return Object.keys(pendingChanges).length > 0;
}

let pendingNavigationCallback = null;

function showUnsavedChangesModal(callback) {
    if (!hasUnsavedChanges()) {
        if (callback) callback();
        return;
    }
    const overlay = document.getElementById('unsavedWarningModal');
    const changesList = document.getElementById('unsavedChangesItems');
    changesList.innerHTML = '';
    // Map field keys to user-friendly labels
    const fieldLabels = {
        phoneNumber: 'Số điện thoại',
        name: 'Họ và tên',
        email: 'Email',
        DOB: 'Ngày sinh',
        gender: 'Giới tính',
        role_id: 'Vai trò',
        department_id: 'Phòng ban',
        branch_id: 'Chi nhánh'
    };

    Object.keys(pendingChanges).forEach(fieldName => {
        let displayValue = pendingChanges[fieldName];
        // For select fields, show display name
        if (fieldName === 'role_id') {
            const role = rolesData.find(r => r.id == displayValue);
            displayValue = role ? role.ten_vai_tro : displayValue;
        } else if (fieldName === 'department_id') {
            const dept = departmentsData.find(d => d.id == displayValue);
            displayValue = dept ? dept.ten_phong_ban : displayValue;
        } else if (fieldName === 'branch_id') {
            const branch = branchesData.find(b => b.id == displayValue);
            displayValue = branch ? branch.ten_chi_nhanh : displayValue;
        } else if (fieldName === 'gender') {
            if (displayValue === 'Male') displayValue = 'Nam';
            else if (displayValue === 'Female') displayValue = 'Nữ';
        } else if (fieldName === 'DOB' && displayValue) {
            // Format date as DD/MM/YYYY
            const dateObj = new Date(displayValue);
            if (!isNaN(dateObj)) {
                const day = String(dateObj.getDate()).padStart(2, '0');
                const month = String(dateObj.getMonth() + 1).padStart(2, '0');
                const year = dateObj.getFullYear();
                displayValue = `${day}/${month}/${year}`;
            }
        }
        const li = document.createElement('li');
        li.textContent = `${fieldLabels[fieldName] || fieldName}: "${displayValue}"`;
        changesList.appendChild(li);
    });
    pendingNavigationCallback = callback;
    overlay.classList.add('show');
    document.body.style.overflow = 'hidden';
}

function hideUnsavedChangesModal() {
    const overlay = document.getElementById('unsavedWarningModal');
    overlay.classList.remove('show');
    document.body.style.overflow = '';
}

function clearNavigationCallback() {
    pendingNavigationCallback = null;
}

document.addEventListener('DOMContentLoaded', function () {
    // Stay on page
    const stayBtn = document.getElementById('stayOnPageBtn');
    if (stayBtn) stayBtn.addEventListener('click', function () {
        hideUnsavedChangesModal();
        clearNavigationCallback();
    });
    // Save & leave
    const saveLeaveBtn = document.getElementById('saveAndLeaveBtn');
    if (saveLeaveBtn) saveLeaveBtn.addEventListener('click', function () {
        saveAllChanges();
        // After save, navigate
        setTimeout(function () {
            hideUnsavedChangesModal();
            if (pendingNavigationCallback) {
                pendingNavigationCallback();
                clearNavigationCallback();
            }
        }, 500);
    });
    // Leave without save
    const leaveBtn = document.getElementById('leaveWithoutSaveBtn');
    if (leaveBtn) leaveBtn.addEventListener('click', function () {
        pendingChanges = {};
        updateSaveChangesSection();
        hideUnsavedChangesModal();
        if (pendingNavigationCallback) {
            pendingNavigationCallback();
            clearNavigationCallback();
        }
    });
    // Overlay click
    const modal = document.getElementById('unsavedWarningModal');
    if (modal) modal.addEventListener('click', function (e) {
        if (e.target === this) {
            hideUnsavedChangesModal();
            clearNavigationCallback();
        }
    });
    // ESC key
    document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape') {
            const modal = document.getElementById('unsavedWarningModal');
            if (modal && modal.classList.contains('show')) {
                hideUnsavedChangesModal();
                clearNavigationCallback();
            }
        }
    });
    // Warn before closing/refreshing page
    window.addEventListener('beforeunload', function (e) {
        if (hasUnsavedChanges()) {
            const message = 'Bạn có thông tin thay đổi chưa được lưu. Bạn có chắc chắn muốn rời khỏi trang không?';
            e.preventDefault();
            e.returnValue = message;
            return message;
        }
    });
    // Warn before clicking navigation links
    const navigationLinks = document.querySelectorAll('a:not([href^="#"]):not([target="_blank"]):not([href^="javascript:"]):not(.no-warning)');
    navigationLinks.forEach(link => {
        link.addEventListener('click', function (e) {
            if (hasUnsavedChanges()) {
                e.preventDefault();
                e.stopPropagation();
                const targetUrl = this.href;
                showUnsavedChangesModal(function () {
                    window.location.href = targetUrl;
                });
                return false;
            }
        });
    });
});