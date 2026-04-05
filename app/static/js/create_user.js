document.addEventListener('DOMContentLoaded', function () {
    const password = document.getElementById('password');
    const confirmPassword = document.getElementById('confirm_password');
    const passwordMatch = document.getElementById('password-match');
    const username = document.getElementById('username');
    const form = document.getElementById('createUserForm');
    const submitBtn = document.getElementById('submitBtn');

    // Enhanced password matching with real-time feedback
    function checkPasswordMatch() {
        if (confirmPassword.value === '') {
            passwordMatch.innerHTML = '<i class="fas fa-info-circle"></i> Vui lòng xác nhận mật khẩu';
            passwordMatch.className = 'form-text text-muted';
            return false;
        }

        if (password.value === confirmPassword.value) {
            passwordMatch.innerHTML = '<i class="fas fa-check-circle"></i> Mật khẩu khớp';
            passwordMatch.className = 'form-text text-success';
            return true;
        } else {
            passwordMatch.innerHTML = '<i class="fas fa-times-circle"></i> Mật khẩu không khớp';
            passwordMatch.className = 'form-text text-danger';
            return false;
        }
    }

    // Password strength indicator
    function checkPasswordStrength(password) {
        const strengthIndicators = {
            weak: { color: '#dc2626', text: 'Yếu' },
            medium: { color: '#f59e0b', text: 'Trung bình' },
            strong: { color: '#059669', text: 'Mạnh' }
        };

        let strength = 'weak';
        if (password.length >= 8) {
            if (/(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/.test(password)) {
                strength = 'strong';
            } else if (/(?=.*[a-z])(?=.*\d)|(?=.*[A-Z])(?=.*\d)/.test(password)) {
                strength = 'medium';
            }
        } else if (password.length >= 6) {
            strength = 'medium';
        }

        return strengthIndicators[strength];
    }

    // Username validation
    function validateUsername() {
        const value = username.value.trim();
        const feedback = username.nextElementSibling;

        if (value === '') {
            feedback.innerHTML = '<i class="fas fa-info-circle"></i> Tên đăng nhập phải có ít nhất 3 ký tự và không chứa khoảng trắng';
            feedback.className = 'form-text text-muted';
            return false;
        }

        if (value.length < 3) {
            feedback.innerHTML = '<i class="fas fa-times-circle"></i> Tên đăng nhập quá ngắn (tối thiểu 3 ký tự)';
            feedback.className = 'form-text text-danger';
            return false;
        }

        if (/\s/.test(value)) {
            feedback.innerHTML = '<i class="fas fa-times-circle"></i> Tên đăng nhập không được chứa khoảng trắng';
            feedback.className = 'form-text text-danger';
            return false;
        }

        if (!/^[a-zA-Z0-9_]+$/.test(value)) {
            feedback.innerHTML = '<i class="fas fa-times-circle"></i> Chỉ được sử dụng chữ cái, số và dấu gạch dưới';
            feedback.className = 'form-text text-danger';
            return false;
        }

        feedback.innerHTML = '<i class="fas fa-check-circle"></i> Tên đăng nhập hợp lệ';
        feedback.className = 'form-text text-success';
        return true;
    }

    // Real-time validation
    function validatePasswordRequirements() {
        const val = password.value || '';
        // Get feedback element after the wrapper, not after the input
        const wrapper = password.closest('.password-input-wrapper');
        const feedback = wrapper.nextElementSibling;
        const missing = [];
        if (!/[A-Z]/.test(val)) missing.push('chữ hoa');
        if (!/[a-z]/.test(val)) missing.push('chữ thường');
        if (!/\d/.test(val)) missing.push('số');

        // If any requirement missing, show inline warning immediately
        if (missing.length) {
            feedback.innerHTML = `<i class="fas fa-times-circle"></i> Mật khẩu phải chứa ít nhất ` + missing.join(', ');
            feedback.className = 'form-text text-danger';
            return false;
        }

        // Otherwise show strength information
        if (val.length > 0) {
            const strength = checkPasswordStrength(val);
            const strengthText = document.createElement('span');
            strengthText.style.color = strength.color;
            strengthText.style.fontWeight = 'bold';
            strengthText.innerHTML = ` - Độ mạnh: ${strength.text}`;
            feedback.innerHTML = '<i class="fas fa-info-circle"></i> Mật khẩu hợp lệ' + strengthText.outerHTML;
            feedback.className = 'form-text text-muted';
        } else {
            feedback.innerHTML = '<i class="fas fa-info-circle"></i> Mật khẩu phải có ít nhất 6 ký tự để đảm bảo bảo mật';
            feedback.className = 'form-text text-muted';
        }
        return true;
    }

    password.addEventListener('input', function () {
        validatePasswordRequirements();
        checkPasswordMatch();
    });

    // When user leaves the password input, clear inline warnings only if password is valid
    password.addEventListener('blur', function () {
        // Run validation to decide whether to clear
        const valid = validatePasswordRequirements();
        const wrapper = password.closest('.password-input-wrapper');
        const feedback = wrapper.nextElementSibling;
        if (valid) {
            // Clear the inline hint/error and log
            if (feedback) {
                feedback.innerHTML = '';
                feedback.className = 'form-text';
            }
            console.log('Password input blurred; password validation hints cleared');
        } else {
            // Keep the error visible so user sees what's wrong
            // (no change needed; validatePasswordRequirements already set error text)
            console.log('Password input blurred; password still invalid');
        }
    });

    confirmPassword.addEventListener('input', checkPasswordMatch);
    username.addEventListener('input', validateUsername);
    username.addEventListener('blur', validateUsername);

    // Toggle password visibility
    const toggleButtons = document.querySelectorAll('.toggle-password');
    toggleButtons.forEach(button => {
        button.addEventListener('click', function() {
            const targetId = this.getAttribute('data-target');
            const targetInput = document.getElementById(targetId);
            const icon = this.querySelector('i');
            
            if (targetInput.type === 'password') {
                targetInput.type = 'text';
                icon.classList.remove('fa-eye');
                icon.classList.add('fa-eye-slash');
            } else {
                targetInput.type = 'password';
                icon.classList.remove('fa-eye-slash');
                icon.classList.add('fa-eye');
            }
        });
    });

    // 🧩 Hàm format tên: viết hoa chữ đầu, xóa khoảng trắng dư
    function formatName(name) {
        return name
            .trim()
            .toLowerCase()
            .split(/\s+/)
            .map(word => word.charAt(0).toUpperCase() + word.slice(1))
            .join(' ');
    }

    // 🔹 Validate họ và tên
    const nameField = document.getElementById('name');

    function validateName(autoFormat = false) {
        const value = nameField.value;
        const trimmed = value.trim();
        const feedback = nameField.nextElementSibling;

        // 1️⃣ Kiểm tra rỗng
        if (!trimmed) {
            feedback.innerHTML = '<i class="fas fa-info-circle"></i> Vui lòng nhập họ và tên';
            feedback.className = 'form-text text-muted';
            return false;
        }

        // Độ dài hợp lệ
        if (trimmed.length < 2 || trimmed.length > 50) {
            feedback.innerHTML = '<i class="fas fa-times-circle"></i> Họ và tên phải từ 2 đến 50 ký tự';
            feedback.className = 'form-text text-danger';
            return false;
        }

        // Không chứa số
        if (/\d/.test(trimmed)) {
            feedback.innerHTML = '<i class="fas fa-times-circle"></i> Họ và tên không được chứa số';
            feedback.className = 'form-text text-danger';
            return false;
        }

        // Chỉ chứa ký tự hợp lệ (chữ cái, khoảng trắng, dấu nháy, gạch nối)
        const regex = /^[A-Za-zÀ-ỹà-ỹĐđ\s'-]+$/;
        if (!regex.test(trimmed)) {
            feedback.innerHTML = '<i class="fas fa-times-circle"></i> Họ và tên chỉ được chứa chữ cái, khoảng trắng, dấu nháy hoặc gạch nối';
            feedback.className = 'form-text text-danger';
            return false;
        }

        // ✅ Hợp lệ
        feedback.innerHTML = '<i class="fas fa-check-circle"></i> Họ và tên hợp lệ';
        feedback.className = 'form-text text-success';

        // ✨ Nếu rời khỏi ô input thì tự format luôn
        if (autoFormat) {
            nameField.value = formatName(trimmed);
        }

        return true;
    }

    // 🎯 Gắn sự kiện
    if (nameField) {
        // Khi đang gõ → chỉ kiểm tra
        nameField.addEventListener('input', () => validateName(false));

        // Khi rời khỏi ô input → kiểm tra + format luôn
        nameField.addEventListener('blur', () => validateName(true));
    }

    // Email format and uniqueness check
    const emailField = document.getElementById('email');
    async function validateEmailUnique() {
        const value = emailField.value.trim();
        const feedback = emailField.nextElementSibling;
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!value) {
            feedback.innerHTML = '<i class="fas fa-info-circle"></i> Vui lòng nhập email';
            feedback.className = 'form-text text-muted';
            return false;
        }
        if (!emailRegex.test(value)) {
            feedback.innerHTML = '<i class="fas fa-times-circle"></i> Email không hợp lệ';
            feedback.className = 'form-text text-danger';
            return false;
        }

        // Check uniqueness via API
        try {
            const resp = await fetch(`/admin/users/check-email?q=${encodeURIComponent(value)}`);
            if (!resp.ok) throw new Error('Không thể kiểm tra email');
            const data = await resp.json();
            if (data.exists) {
                feedback.innerHTML = '<i class="fas fa-times-circle"></i> Email đã tồn tại';
                feedback.className = 'form-text text-danger';
                return false;
            } else {
                feedback.innerHTML = '<i class="fas fa-check-circle"></i> Email hợp lệ';
                feedback.className = 'form-text text-success';
                return true;
            }
        } catch (err) {
            feedback.innerHTML = '<i class="fas fa-exclamation-circle"></i> Không thể kiểm tra email ngay bây giờ';
            feedback.className = 'form-text text-warning';
            return false;
        }
    }
    if (emailField) {
        emailField.addEventListener('blur', validateEmailUnique);
    }

    // Phone validation: numeric only, max 10 digits
    const phoneField = document.getElementById('phone');
    function validatePhone() {
        const value = phoneField.value.trim();
        const feedback = phoneField.nextElementSibling;
        if (!value) {
            feedback.innerHTML = '<i class="fas fa-info-circle"></i> Số điện thoại (không bắt buộc)';
            feedback.className = 'form-text text-muted';
            return true;
        }
        if (!/^\d{1,10}$/.test(value)) {
            feedback.innerHTML = '<i class="fas fa-times-circle"></i> Số điện thoại chỉ chứa chữ số và tối đa 10 ký tự';
            feedback.className = 'form-text text-danger';
            return false;
        }
        feedback.innerHTML = '<i class="fas fa-check-circle"></i> Số điện thoại hợp lệ';
        feedback.className = 'form-text text-success';
        return true;
    }
    if (phoneField) {
        phoneField.addEventListener('input', function () {
            // strip non-digits while typing
            this.value = this.value.replace(/\D/g, '').slice(0, 10);
        });
        phoneField.addEventListener('blur', validatePhone);
    }

    // Enhanced form submission with loading state and full validation
    form.addEventListener('submit', async function (e) {
        e.preventDefault();

        const isUsernameValid = validateUsername();
        const isNameValid = nameField ? validateName() : true;
        const isPasswordMatch = checkPasswordMatch();
        const isPasswordStrong = (function () {
            // reuse checks used server-side
            const pwd = password.value;
            if (!pwd) return false;
            if (pwd.length < 6) return false;
            if (!/[A-Z]/.test(pwd)) return false;
            if (!/[a-z]/.test(pwd)) return false;
            if (!/\d/.test(pwd)) return false;
            return true;
        })();
        const isPhoneValid = phoneField ? validatePhone() : true;
        const isEmailValid = emailField ? await validateEmailUnique() : true;

        const allValid = isUsernameValid && isNameValid && isPasswordMatch && isPasswordStrong && isPhoneValid && isEmailValid;
        if (!allValid) {
            let errorMessage = 'Vui lòng kiểm tra lại thông tin:';
            if (!isUsernameValid) errorMessage += '\n- Tên đăng nhập không hợp lệ';
            if (!isNameValid) errorMessage += '\n- Họ và tên không hợp lệ';
            if (!isPasswordMatch) errorMessage += '\n- Mật khẩu xác nhận không khớp';
            if (!isPasswordStrong) errorMessage += '\n- Mật khẩu chưa đủ mạnh (cần chữ hoa, chữ thường và số)';
            if (!isPhoneValid) errorMessage += '\n- Số điện thoại không hợp lệ';
            if (!isEmailValid) errorMessage += '\n- Email không hợp lệ hoặc đã tồn tại';
            if (typeof window.showNotification === 'function') {
                window.showNotification(errorMessage, 'error', 7000);
            } else {
                alert(errorMessage);
            }
            return false;
        }

        // Show loading state
        submitBtn.disabled = true;
        submitBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Đang tạo...';

        // Submit the form normally
        form.submit();
    });

    // Add smooth focus transitions
    const inputs = document.querySelectorAll('input, select');
    inputs.forEach(input => {
        input.addEventListener('focus', function () {
            this.style.transform = 'translateY(-1px)';
        });

        input.addEventListener('blur', function () {
            this.style.transform = 'translateY(0)';
        });
    });
});