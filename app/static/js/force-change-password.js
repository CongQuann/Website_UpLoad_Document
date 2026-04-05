// JS cho trang đổi mật khẩu bắt buộc
document.addEventListener('DOMContentLoaded', function() {
    const passwordForm = document.getElementById('forceChangePasswordForm');
    if (passwordForm) {
        passwordForm.addEventListener('submit', function(e) {
            if (!validateForceChangePasswordForm()) {
                e.preventDefault();
            }
        });

        // Toggle hiện/ẩn mật khẩu
        const toggleButtons = passwordForm.querySelectorAll('[data-toggle-password]');
        toggleButtons.forEach(button => {
            button.addEventListener('click', function() {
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
});

function validateForceChangePasswordForm() {
    const newPassword = document.getElementById('newPassword').value;
    const confirmPassword = document.getElementById('confirmPassword').value;
    clearFormErrors(document.getElementById('forceChangePasswordForm'));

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

function showFieldError(fieldId, message) {
    const field = document.getElementById(fieldId);
    if (!field) return;

    field.classList.add('is-invalid');

    const wrapper = field.closest('.input-wrapper');
    const existingError = wrapper.querySelector('.invalid-feedback');
    if (existingError) {
        existingError.remove();
    }

    const errorDiv = document.createElement('div');
    errorDiv.className = 'invalid-feedback';
    errorDiv.textContent = message;
    wrapper.appendChild(errorDiv);
    field.focus();
}

function clearFormErrors(form) {
    const invalidFields = form.querySelectorAll('.is-invalid');
    invalidFields.forEach(field => field.classList.remove('is-invalid'));

    const errorMessages = form.querySelectorAll('.invalid-feedback');
    errorMessages.forEach(message => message.remove());
}
