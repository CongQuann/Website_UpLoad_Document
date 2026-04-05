// Reset submit button when page loads
function resetSubmitButton() {
    const submitBtn = document.getElementById('submitBtn');
    const btnText = document.getElementById('btnText');
    const spinner = document.getElementById('spinner');
    
    if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.dataset.uploading = 'false'; // Clear uploading flag
        submitBtn.classList.remove('loading', 'success');
        
        // Show button content and hide spinner
        const btnContent = submitBtn.querySelector('.btn-content');
        if (btnContent) btnContent.style.opacity = '1';
        if (spinner) spinner.style.display = 'none';
        
        // Reset text
        if (btnText) btnText.textContent = 'Đăng tải tài liệu';
        
        // Reset cooldown
        lastSubmissionTime = 0;
    }
}

// Reset button when page loads
document.addEventListener('DOMContentLoaded', function() {
    resetSubmitButton();
    
    // Check if we need to scroll to top after reload
    if (sessionStorage.getItem('scrollToTopAfterReload') === 'true') {
        sessionStorage.removeItem('scrollToTopAfterReload');
        // Scroll to top immediately and smoothly
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }
});

// Reset button when page becomes visible (in case of back navigation)
document.addEventListener('visibilitychange', function() {
    if (!document.hidden) {
        resetSubmitButton();
    }
});

// Reset button on page focus
window.addEventListener('focus', function() {
    resetSubmitButton();
});

// Handle form submission
function handleFormSubmission(form) {
    const formData = createFormData(); // Use custom form data creation
    const btnText = document.getElementById('btnText');
    const spinner = document.getElementById('spinner');
    
    // Validation
    if (fileQueue.size === 0) {
        document.getElementById('submitBtn').dataset.uploading = 'false';
        isUploadInProgress = false;
        showMessage('Vui lòng chọn ít nhất một file để upload!', 'error');
        return false;
    }
    
    // Start upload process
    const submitBtn = document.getElementById('submitBtn');
    submitBtn.disabled = true;
    btnText.style.display = 'none';
    spinner.style.display = 'inline';
    progressContainer.style.display = 'block';
    hideMessage();
    
    // Create XMLHttpRequest for progress tracking
    const xhr = new XMLHttpRequest();
    
    // Upload progress tracking
    xhr.upload.addEventListener('progress', function(e) {
        if (e.lengthComputable) {
            const percentComplete = (e.loaded / e.total) * 100;
            progressFill.style.width = percentComplete + '%';
            progressText.textContent = Math.round(percentComplete) + '%';
            
            if (percentComplete < 30) {
                uploadStatus.textContent = 'Đang tải file lên server...';
            } else if (percentComplete < 70) {
                uploadStatus.textContent = 'Đang xử lý file...';
            } else if (percentComplete < 95) {
                uploadStatus.textContent = 'Đang tạo phân quyền...';
            } else {
                uploadStatus.textContent = 'Hoàn tất quá trình upload...';
            }
        }
    });
    
    // Handle successful upload
    xhr.addEventListener('load', function() {
        try {
            const response = JSON.parse(xhr.responseText);
            
            if (xhr.status === 200 && response.success) {
                // Success animation
                progressFill.style.width = '100%';
                progressText.textContent = '100%';
                uploadStatus.textContent = '✅ Upload thành công!';
                uploadStatus.style.color = '#28a745';
                
                // Show success message temporarily
                showMessage(response.message, 'success');
                
                // Reload page after 1.5 seconds to show flash message
                setTimeout(function() {
                    window.location.reload();
                }, 1500);
                
            } else {
                throw new Error(response.message || 'Upload failed');
            }
        } catch (error) {
            handleUploadError(error.message || 'Có lỗi xảy ra khi upload');
        }
    });
    
    // Handle upload error
    xhr.addEventListener('error', function() {
        handleUploadError('Lỗi kết nối mạng');
    });
    
    // Handle timeout
    xhr.addEventListener('timeout', function() {
        handleUploadError('Upload timeout - vui lòng thử lại');
    });
    
    // Set timeout (30 seconds)
    xhr.timeout = 30000;
    
    // Add AJAX header
    xhr.open('POST', form.action);
    xhr.setRequestHeader('X-Requested-With', 'XMLHttpRequest');
    
    // Send form data
    xhr.send(formData);
}

// Function to trigger upload manually
function triggerUpload() {
    // Save current selections before upload
    saveAllCurrentSelections();
    
    // Validate title first - MUST have title
    const titleEl = document.getElementById('title');
    if (!titleEl || !titleEl.value || titleEl.value.trim() === '') {
        showMessage('Vui lòng nhập tiêu đề tài liệu!', 'error');
        titleEl.focus();
        return false;
    }
    
    // Client-side description length validation (match DB limit)
    const descEl = document.getElementById('description');
    if (descEl && descEl.value && descEl.value.length > 500) {
        showMessage('Mô tả tài liệu không được vượt quá 500 ký tự.', 'error');
        return false;
    }
    
    // Check if files are selected
    if (fileQueue.size === 0) {
        showMessage('Vui lòng chọn ít nhất một file để upload!', 'error');
        return false;
    }
    
    // Global upload prevention
    if (isUploadInProgress) {
        return false;
    }
    
    const submitBtn = document.getElementById('submitBtn');
    const currentTime = Date.now();
    
    // Simple double-click prevention
    if (currentTime - lastSubmissionTime < SUBMISSION_COOLDOWN) {
        return false;
    }
    
    // Prevent double submission
    if (submitBtn.disabled || submitBtn.dataset.uploading === 'true') {
        return false;
    }
    
    // Set global flag
    isUploadInProgress = true;
    
    // Update last submission time
    lastSubmissionTime = currentTime;
    
    // Mark as uploading
    submitBtn.dataset.uploading = 'true';
    
    // Show loading state
    const btnText = document.getElementById('btnText');
    const spinner = document.getElementById('spinner');
    
    submitBtn.disabled = true;
    submitBtn.classList.add('loading');
    
    if (btnText) btnText.textContent = 'Đang tải lên...';
    if (spinner) spinner.style.display = 'block';
    
    // Use normal form submission instead of AJAX
    const form = document.getElementById('uploadForm');
    
    // Create hidden input fields for file queue
    // First, remove any existing hidden file inputs
    form.querySelectorAll('input[name="files"]').forEach(input => {
        if (input.type === 'file' && input.id !== 'files') {
            input.remove();
        }
    });
    
    // Create a new file list for the actual files input
    const originalFileInput = document.getElementById('files');
    const dt = new DataTransfer();
    
    // Add all files from queue to DataTransfer
    for (let [fileId, file] of fileQueue) {
        dt.items.add(file);
    }
    
    // Set files to the input
    originalFileInput.files = dt.files;
    
    // Xóa tất cả hidden inputs cũ để tránh trùng lặp
    form.querySelectorAll('.dynamic-permission-input').forEach(input => {
        input.remove();
    });
    
    // Disable tất cả checkbox hiện tại để form không submit chúng
    const allCheckboxes = form.querySelectorAll('.permission-checkbox');
    allCheckboxes.forEach(cb => {
        cb.disabled = true;
    });
    
    // Tạo hidden inputs từ selectedItems và selectedPermissions
    console.log('📝 Creating hidden inputs for form submission...');
    let totalInputs = 0;
    
    ['users', 'departments', 'branches', 'roles'].forEach(type => {
        const singularType = type.slice(0, -1); // users -> user
        
        selectedItems[type].forEach(id => {
            // Tạo hidden input cho checkbox
            const checkboxInput = document.createElement('input');
            checkboxInput.type = 'hidden';
            checkboxInput.name = `access_${type}[]`;
            checkboxInput.value = id;
            checkboxInput.className = 'dynamic-permission-input';
            form.appendChild(checkboxInput);
            
            // Tạo hidden input cho permission
            const permissionInput = document.createElement('input');
            permissionInput.type = 'hidden';
            permissionInput.name = `${singularType}_permission_${id}`;
            permissionInput.value = selectedPermissions[type][id] || 'view';
            permissionInput.className = 'dynamic-permission-input';
            form.appendChild(permissionInput);
            
            totalInputs += 2;
        });
        
        console.log(`  ${type}: ${selectedItems[type].size} items`);
    });
    
    console.log(`✅ Created ${totalInputs} hidden inputs for form submission`);
    
    // Show upload progress message
    showMessage('Đang chuẩn bị tải lên...', 'info');
    
    // Add a small delay to show loading state before form submission
    setTimeout(() => {
        // Submit the form normally (this will cause page reload)
        form.submit();
    }, 800);
}

// Global variable to track last submission time (simple double-click prevention)
let lastSubmissionTime = 0;
const SUBMISSION_COOLDOWN = 1000; // 1 second cooldown to prevent double-click
let isUploadInProgress = false; // Global flag to prevent multiple uploads

// File Queue Management
let fileQueue = new Map(); // Use Map to store File objects with unique IDs
let fileIdCounter = 0;

function handleUploadError(message) {
    // Reset global flags on error
    isUploadInProgress = false;
    
    showMessage(message, 'error');
    resetSubmitButton();
}

function resetFormComplete() {
    const form = document.getElementById('uploadForm');
    const submitBtn = document.getElementById('submitBtn');
    
    // Reset global flags
    isUploadInProgress = false;
    
    // Clear uploading flag first
    if (submitBtn) {
        submitBtn.dataset.uploading = 'false';
    }
    
    // Reset form fields
    form.reset();
    
    // Clear file queue
    fileQueue.clear();
    updateFileQueueDisplay();
    
    // Clear selection state variables
    selectedItems = {
        users: new Set(),
        departments: new Set(),
        branches: new Set(),
        roles: new Set()
    };
    
    selectedPermissions = {
        users: {},
        departments: {},
        branches: {},
        roles: {}
    };
    
    // Reset share all status
    isShareAllEnabled = false;
    const shareAllInput = document.getElementById('shareAllEnabled');
    if (shareAllInput) {
        shareAllInput.value = 'false';
    }
    
    const shareAllBtn = document.getElementById('shareAllBtn');
    const shareAllStatus = document.getElementById('shareAllStatus');
    const permissionGroupsContainer = document.getElementById('permissionGroupsContainer');
    
    if (shareAllBtn) {
        shareAllBtn.classList.remove('active');
        shareAllBtn.innerHTML = '<i class="fas fa-share-alt"></i> Chia sẻ tất cả';
    }
    
    if (shareAllStatus) {
        shareAllStatus.style.display = 'none';
    }
    
    if (permissionGroupsContainer) {
        permissionGroupsContainer.style.display = 'block';
    }
    
    // Show all summary sections
    const permissionsSummary = document.getElementById('permissionsSummary');
    const selectionSummary = document.getElementById('selectionSummary');
    if (permissionsSummary) {
        permissionsSummary.style.display = 'block';
    }
    if (selectionSummary) {
        selectionSummary.style.display = 'block';
    }
    
    // Reset file info display
    const fileInfo = document.querySelector('.file-info');
    fileInfo.innerHTML = `
        <small>Các loại file được hỗ trợ: TXT, PDF, PNG, JPG, JPEG, GIF, DOC, DOCX, XLS, XLSX, ZIP</small>
        <small>Kích thước tối đa: 100MB mỗi file</small>
    `;
    
    // Reset permissions
    document.querySelectorAll('.permission-checkbox').forEach(checkbox => {
        checkbox.checked = false;
        const userId = checkbox.value;
        const userSelect = document.querySelector(`select[name="user_permission_${userId}"]`);
        const deptSelect = document.querySelector(`select[name="dept_permission_${userId}"]`);
        const branchSelect = document.querySelector(`select[name="branch_permission_${userId}"]`);
        const roleSelect = document.querySelector(`select[name="role_permission_${userId}"]`);
        
        if (userSelect) {
            userSelect.disabled = true;
            userSelect.value = 'view';
        }
        if (deptSelect) {
            deptSelect.disabled = true;
            deptSelect.value = 'view';
        }
        if (branchSelect) {
            branchSelect.disabled = true;
            branchSelect.value = 'view';
        }
        if (roleSelect) {
            roleSelect.disabled = true;
            roleSelect.value = 'view';
        }
    });
    
    // Hide permissions summary
    const summaryDiv = document.getElementById('permissionsSummary');
    if (summaryDiv) {
        summaryDiv.style.display = 'none';
    }
    
    // Clear selection summary
    const selectionSummaryDiv = document.getElementById('selectionSummary');
    if (selectionSummaryDiv) {
        selectionSummaryDiv.innerHTML = '';
    }
    
    // Reset all search boxes
    const searchBoxes = document.querySelectorAll('.search-box');
    searchBoxes.forEach(searchBox => {
        searchBox.value = '';
        searchBox.classList.remove('searching', 'search-results-found', 'search-no-results');
    });
    
    // Reset pagination to first page
    currentPages = {
        users: 1,
        departments: 1,
        branches: 1,
        roles: 1
    };
    
    // Reload table data to first page
    if (window.location.pathname === '/upload') {
        setTimeout(() => {
            loadUsersPage(1);
            loadDepartmentsPage(1);
            loadBranchesPage(1);
            loadRolesPage(1);
            updateSelectionSummary();
        }, 100);
    }
    
    // Reset button
    resetSubmitButton();
    
    // Success animation
    if (submitBtn) {
        submitBtn.classList.add('success');
        setTimeout(function() {
            submitBtn.classList.remove('success');
        }, 1000);
    }
}

// Reset form function for manual reset button
function resetForm() {
    if (confirm('Bạn có chắc muốn xóa tất cả dữ liệu đã nhập?')) {
        // Find reset button
        const resetBtns = document.querySelectorAll('.btn-reset');
        const resetBtn = resetBtns[0]; // Get the first reset button
        
        if (resetBtn) {
            resetBtn.disabled = true;
            resetBtn.classList.add('loading');
            resetBtn.querySelector('.btn-main-text').textContent = 'Đang xóa...';
            resetBtn.querySelector('.btn-sub-text').textContent = 'Vui lòng đợi';
        }
        
        // Add a small delay to show the loading state
        setTimeout(() => {
            // Reset form completely
            resetFormComplete();
            
            // Hide any progress elements
            const progressElement = document.getElementById('uploadProgress');
            if (progressElement) {
                progressElement.style.display = 'none';
            }
            hideMessage();
            
            // Reset button state
            if (resetBtn) {
                resetBtn.disabled = false;
                resetBtn.classList.remove('loading');
                resetBtn.classList.add('success');
                resetBtn.querySelector('.btn-main-text').textContent = 'Hoàn tất!';
                resetBtn.querySelector('.btn-sub-text').textContent = 'Đã xóa tất cả';
                
                // Reset button text after success animation
                setTimeout(() => {
                    resetBtn.classList.remove('success');
                    resetBtn.querySelector('.btn-main-text').textContent = 'Làm mới';
                    resetBtn.querySelector('.btn-sub-text').textContent = 'Xóa tất cả dữ liệu';
                }, 2000);
            }
            
            // Show success message
            showMessage('Đã làm mới form thành công!', 'success');
            
            // Show scroll indicator and scroll to top
            showScrollToTopIndicator();
            
            // Scroll to top smoothly
            window.scrollTo({ 
                top: 0, 
                behavior: 'smooth' 
            });
            
        }, 800); // Increased delay to show loading animation better
    }
}

// Message display functions - now creates temporary alerts
function showMessage(message, type) {
    // Create a temporary alert element
    const alertDiv = document.createElement('div');
    alertDiv.className = `alert alert-${type === 'error' ? 'danger' : type}`;
    alertDiv.textContent = message;
    alertDiv.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        z-index: 1050;
        max-width: 400px;
        opacity: 0;
        transform: translateX(100%);
        transition: all 0.3s ease-in-out;
    `;
    
    // Add close button
    const closeBtn = document.createElement('button');
    closeBtn.innerHTML = '×';
    closeBtn.style.cssText = `
        position: absolute;
        top: 5px;
        right: 10px;
        background: none;
        border: none;
        font-size: 18px;
        cursor: pointer;
        color: inherit;
        opacity: 0.7;
    `;
    closeBtn.onclick = function() {
        hideAlert(alertDiv);
    };
    
    alertDiv.appendChild(closeBtn);
    document.body.appendChild(alertDiv);
    
    // Show with animation
    setTimeout(() => {
        alertDiv.style.opacity = '1';
        alertDiv.style.transform = 'translateX(0)';
    }, 100);
    
    // Auto hide after 2 seconds
    setTimeout(() => hideAlert(alertDiv), 2000);
    
    function hideAlert(alert) {
        alert.style.opacity = '0';
        alert.style.transform = 'translateX(100%)';
        setTimeout(() => alert.remove(), 300);
    }
}

function hideMessage() {
    // This function is kept for compatibility but does nothing now
    // since showMessage creates temporary alerts
}

// Functions để chọn/bỏ chọn tất cả
function selectAllUsers(select) {
    const checkboxes = document.querySelectorAll('input[name="access_users[]"]');
    checkboxes.forEach(checkbox => {
        checkbox.checked = select;
        // Trigger change event to update selectedItems
        checkbox.dispatchEvent(new Event('change'));
    });
}

function selectAllDepartments(select) {
    const checkboxes = document.querySelectorAll('input[name="access_departments[]"]');
    checkboxes.forEach(checkbox => {
        checkbox.checked = select;
        checkbox.dispatchEvent(new Event('change'));
    });
}

function selectAllBranches(select) {
    const checkboxes = document.querySelectorAll('input[name="access_branches[]"]');
    checkboxes.forEach(checkbox => {
        checkbox.checked = select;
        checkbox.dispatchEvent(new Event('change'));
    });
}

function selectAllRoles(select) {
    const checkboxes = document.querySelectorAll('#rolesTableBody input[name="access_roles[]"]:not([disabled])');
    checkboxes.forEach(checkbox => {
        checkbox.checked = select;
        checkbox.dispatchEvent(new Event('change'));
    });
}

// Backend pagination functionality
let currentPages = {
    users: 1,
    departments: 1,
    branches: 1,
    roles: 1
};

// Lưu trạng thái các checkbox đã chọn
let selectedItems = {
    users: new Set(),
    departments: new Set(),
    branches: new Set(),
    roles: new Set()
};

// Lưu trạng thái quyền đã chọn
let selectedPermissions = {
    users: {},
    departments: {},
    branches: {},
    roles: {}
};

let searchTimeouts = {};
const ITEMS_PER_PAGE = 5;

// Load data for specific page
async function loadUsersPage(action) {
    await loadPage('users', action, '/api/users');
}

async function loadDepartmentsPage(action) {
    await loadPage('departments', action, '/api/departments');
}

async function loadBranchesPage(action) {
    await loadPage('branches', action, '/api/branches');
}

async function loadRolesPage(action) {
    await loadPage('roles', action, '/api/roles');
}

async function loadPage(type, action, apiUrl) {
    const searchBox = document.getElementById(`search${capitalize(type)}`);
    const searchTerm = searchBox ? searchBox.value : '';
    
    // Lưu tất cả selections hiện tại trước khi load trang mới
    saveAllCurrentSelections();
    
    let newPage = currentPages[type];
    
    if (action === 'first') {
        newPage = 1;
    } else if (action === 'prev') {
        newPage = Math.max(1, currentPages[type] - 1);
    } else if (action === 'next') {
        newPage = currentPages[type] + 1;
    } else if (action === 'last') {
        // Will be handled by API response
        newPage = 999;
    } else if (typeof action === 'number') {
        newPage = action;
    }
    
    try {        showTableLoading(type);
        
        // Add searching visual feedback
        if (searchBox) {
            searchBox.classList.add('searching');
        }
        
        const params = new URLSearchParams({
            page: newPage,
            per_page: ITEMS_PER_PAGE,
            search: searchTerm
        });
        
        const response = await fetch(`${apiUrl}?${params}`);        const data = await response.json();        if (data.items) {            renderTable(type, data.items);
            currentPages[type] = data.current_page;
            updatePaginationControls(type, data);
            
            // Add visual feedback based on results
            if (searchBox) {
                searchBox.classList.remove('searching');
                if (searchTerm) {
                    if (data.total > 0) {
                        searchBox.classList.add('search-results-found');
                        searchBox.classList.remove('search-no-results');
                        searchBox.title = `Tìm thấy ${data.total} kết quả`;
                    } else {
                        searchBox.classList.add('search-no-results');
                        searchBox.classList.remove('search-results-found');
                        searchBox.title = 'Không tìm thấy kết quả nào';
                    }
                } else {
                    searchBox.classList.remove('search-results-found', 'search-no-results');
                    searchBox.title = '';
                }
            }
        }
    } catch (error) {
        console.error(`Error loading ${type}:`, error);
        showTableError(type);
        
        // Add error visual feedback
        if (searchBox) {
            searchBox.classList.remove('searching');
            searchBox.classList.add('search-no-results');
            searchBox.title = 'Lỗi khi tìm kiếm';
        }
    }
}

function showTableLoading(type) {
    const tbody = document.getElementById(`${type}TableBody`);
    tbody.innerHTML = '<tr><td colspan="4" class="table-loading">⏳ Đang tải dữ liệu...</td></tr>';
}

function showTableError(type) {
    const tbody = document.getElementById(`${type}TableBody`);
    const colCount = type === 'users' ? 5 : 3; // Users table has 5 columns, others have 3
    tbody.innerHTML = `<tr><td colspan="${colCount}" class="table-loading text-danger">❌ Lỗi tải dữ liệu. Vui lòng thử lại.</td></tr>`;
}

function renderTable(type, items) {    const tbody = document.getElementById(`${type}TableBody`);    if (!tbody) {
        console.error(`❌ Table body element not found for ${type}!`);
        return;
    }
    
    if (items.length === 0) {
        const colCount = type === 'users' ? 5 : 3; // Users table has 5 columns, others have 3
        tbody.innerHTML = `<tr><td colspan="${colCount}" class="table-loading">📭 Không tìm thấy kết quả nào.</td></tr>`;
        return;
    }
    
    let html = '';    items.forEach(item => {
        if (type === 'users') {
            // Enhanced user row with email column - không hiển thị username
            html += `
                <tr>
                    <td>
                        <input type="checkbox" name="access_users[]" value="${item.id}" id="user_${item.id}" class="permission-checkbox">
                    </td>
                    <td>
                        <label for="user_${item.id}">
                            <strong>${item.name}</strong>
                        </label>
                    </td>
                    <td>
                        <span class="text-muted">${item.email || 'N/A'}</span>
                    </td>
                    <td>
                        <span class="badge badge-info">${item.department}</span>
                    </td>
                </tr>
            `;
        } else if (type === 'departments') {
            html += `
                <tr>
                    <td>
                        <input type="checkbox" name="access_departments[]" value="${item.id}" id="dept_${item.id}" class="permission-checkbox">
                    </td>
                    <td>
                        <label for="dept_${item.id}">
                            <strong>${item.name}</strong>
                        </label>
                    </td>
                </tr>
            `;
        } else if (type === 'branches') {
            html += `
                <tr>
                    <td>
                        <input type="checkbox" name="access_branches[]" value="${item.id}" id="branch_${item.id}" class="permission-checkbox">
                    </td>
                    <td>
                        <label for="branch_${item.id}">
                            <strong>${item.name}</strong>
                            ${item.code ? `<br><small class="text-muted">🏷️ ${item.code}</small>` : ''}
                            ${item.address ? `<br><small class="text-muted">📍 ${item.address}</small>` : ''}
                        </label>
                    </td>
                </tr>
            `;
        } else if (type === 'roles') {
            html += `
                <tr>
                    <td>
                        <input type="checkbox" name="access_roles[]" value="${item.id}" id="role_${item.id}" class="permission-checkbox">
                    </td>
                    <td>
                        <label for="role_${item.id}">
                            <strong>${item.name}</strong>
                            ${item.description ? `<br><small class="text-muted">📋 ${item.description}</small>` : ''}
                        </label>
                    </td>
                </tr>
            `;
        }
    });    tbody.innerHTML = html;
    
    // Khôi phục trạng thái đã chọn trước đó
    setTimeout(() => {
        restoreSelectionState(type);
        updateSelectionSummary();
    }, 10);
    
    // Re-attach event listeners for permission checkboxes
    document.querySelectorAll('#' + type + 'TableBody .permission-checkbox').forEach(checkbox => {
        // Remove any existing listeners to prevent duplicates
        const newCheckbox = checkbox.cloneNode(true);
        checkbox.parentNode.replaceChild(newCheckbox, checkbox);
        
        newCheckbox.addEventListener('change', function() {
            const itemId = this.value;
            const type = this.name.includes('users') ? 'users' : 
                        this.name.includes('departments') ? 'departments' : 
                        this.name.includes('branches') ? 'branches' : 'roles';
                        
            if (this.checked) {
                selectedItems[type].add(itemId);
                selectedPermissions[type][itemId] = 'view'; // Mặc định view-only
            } else {
                selectedItems[type].delete(itemId);
                delete selectedPermissions[type][itemId];
            }
            
            // Lưu trạng thái mỗi khi thay đổi
            saveSelectionState(type);
            updateSelectionSummary();
        });
    });
}

// Helper function to get API URL for each type
function getApiUrl(type) {
    const urls = {
        'users': '/api/users',
        'departments': '/api/departments', 
        'branches': '/api/branches',
        'roles': '/api/roles'
    };
    return urls[type];
}

function updatePaginationControls(type, data) {
    const firstBtn = document.getElementById(`${type}FirstBtn`);
    const prevBtn = document.getElementById(`${type}PrevBtn`);
    const nextBtn = document.getElementById(`${type}NextBtn`);
    const lastBtn = document.getElementById(`${type}LastBtn`);
    const pageInfo = document.getElementById(`${type}PageInfo`);
    
    if (firstBtn) firstBtn.disabled = !data.has_prev;
    if (prevBtn) prevBtn.disabled = !data.has_prev;
    if (nextBtn) nextBtn.disabled = !data.has_next;
    if (lastBtn) lastBtn.disabled = !data.has_next;
    
    if (pageInfo) {
        pageInfo.textContent = `Trang ${data.current_page} / ${data.pages}`;
    }
    
    // Update last button onclick to go to actual last page
    if (lastBtn && data.pages) {
        lastBtn.setAttribute('onclick', `load${capitalize(type)}Page(${data.pages})`);
    }
}

// Add loading states for better UX
function showTableLoading(type) {
    const tbody = document.getElementById(`${type}TableBody`);
    const colCount = type === 'users' ? 5 : 3; // Users table has 5 columns, others have 3
    tbody.innerHTML = `
        <tr>
            <td colspan="${colCount}" class="table-loading">
                <div class="loading-spinner">
                    <div class="spinner-border spinner-border-sm text-primary" role="status">
                        <span class="sr-only">Loading...</span>
                    </div>
                    <span class="ml-2">Đang tải dữ liệu...</span>
                </div>
            </td>
        </tr>
    `;
}

// Add search statistics display
function updateSearchStats() {
    const searchBoxes = ['Users', 'Departments', 'Branches', 'Roles'];
    let totalSearches = 0;
    let activeSearches = [];
    
    searchBoxes.forEach(type => {
        const searchBox = document.getElementById(`search${type}`);
        if (searchBox && searchBox.value.trim()) {
            totalSearches++;
            activeSearches.push(type.toLowerCase());
        }
    });
    
    const statsContainer = document.getElementById('searchStats');
    if (statsContainer) {
        if (totalSearches > 0) {
            statsContainer.innerHTML = `
                <div class="alert alert-info">
                    <i class="fas fa-search"></i> 
                    Đang tìm kiếm trong ${totalSearches} mục: ${activeSearches.join(', ')}
                    <button type="button" class="btn btn-sm btn-outline-primary ml-2" onclick="clearAllSearches()">
                        Xóa tất cả tìm kiếm
                    </button>
                </div>
            `;
        } else {
            statsContainer.innerHTML = '';
        }
    }
}

function clearAllSearches() {
    const searchBoxes = ['Users', 'Departments', 'Branches', 'Roles'];
    
    searchBoxes.forEach(type => {
        const searchBox = document.getElementById(`search${type}`);
        if (searchBox) {
            searchBox.value = '';
            // Trigger search to reload data
            window[`search${type}`]();
        }
    });
    
    updateSearchStats();
}

// Cập nhật summary của các items đã chọn
function updateSelectionSummary() {
    const summary = getAllSelectedItems();
    const summaryContainer = document.getElementById('selectionSummary');
    
    if (!summaryContainer) {
        return;
    }
    
    // Don't show summary if share all is enabled
    if (isShareAllEnabled) {
        summaryContainer.style.display = 'none';
        return;
    }
    
    const totalSelected = summary.users.length + summary.departments.length + summary.branches.length + summary.roles.length;
    
    if (totalSelected > 0) {
        let summaryText = `<i class="fas fa-check-circle"></i> <strong>Đã chọn quyền truy cập:</strong> `;
        let parts = [];
        
        if (summary.users.length > 0) parts.push(`${summary.users.length} người dùng`);
        if (summary.departments.length > 0) parts.push(`${summary.departments.length} phòng ban`);
        if (summary.branches.length > 0) parts.push(`${summary.branches.length} chi nhánh`);
        if (summary.roles.length > 0) parts.push(`${summary.roles.length} vai trò`);
        
        summaryText += parts.join(', ');
        
        summaryContainer.innerHTML = `
            <h4><i class="fas fa-users-cog"></i> Tóm tắt phân quyền</h4>
            <div class="summary-content">
                ${summaryText}
                <button type="button" class="btn btn-outline-danger btn-sm" onclick="clearAllSelections()" style="margin-left: 1rem;">
                    <i class="fas fa-times"></i> Xóa tất cả lựa chọn
                </button>
            </div>
        `;
        summaryContainer.style.display = 'block';
    } else {
        summaryContainer.style.display = 'none';
        summaryContainer.innerHTML = '';
    }
}

// Xóa tất cả lựa chọn
function clearAllSelections() {
    if (confirm('Bạn có chắc muốn xóa tất cả lựa chọn đã chọn?')) {
        // Clear selected items
        selectedItems = {
            users: new Set(),
            departments: new Set(),
            branches: new Set(),
            roles: new Set()
        };
        
        selectedPermissions = {
            users: {},
            departments: {},
            branches: {},
            roles: {}
        };
        
        // Update UI
        ['users', 'departments', 'branches', 'roles'].forEach(type => {
            const checkboxes = document.querySelectorAll(`#${type}TableBody .permission-checkbox`);
            checkboxes.forEach(checkbox => {
                checkbox.checked = false;
                const select = checkbox.closest('tr').querySelector('.permission-select');
                if (select) {
                    select.disabled = true;
                    select.style.backgroundColor = '#f8f9fa';
                }
            });
        });
        
        updateSelectionSummary();
    }
}

// Tạo form submit với selection state
function createFormData() {
    const form = document.getElementById('uploadForm');
    
    // Create FormData manually instead of from form
    const formData = new FormData();
    
    // Add basic form fields
    const title = document.getElementById('title').value;
    const description = document.getElementById('description').value;
    
    formData.append('title', title);
    formData.append('description', description);
    
    // Add files from queue
    for (let [fileId, file] of fileQueue) {
        formData.append('files', file);
    }
    
    // Xóa tất cả input hidden cũ
    form.querySelectorAll('.dynamic-permission-input').forEach(input => {
        input.remove();
    });
    
    // Tạm thời disable tất cả checkbox hiện tại để tránh conflict
    const allCheckboxes = form.querySelectorAll('.permission-checkbox');
    allCheckboxes.forEach(cb => {
        cb.disabled = true;
    });
    
    // Thêm các lựa chọn từ selectedItems và selectedPermissions
    ['users', 'departments', 'branches', 'roles'].forEach(type => {
        const singularType = type.slice(0, -1); // users -> user
        
        selectedItems[type].forEach(id => {
            // Add to FormData directly
            formData.append(`access_${type}[]`, id);
            formData.append(`${singularType}_permission_${id}`, selectedPermissions[type][id] || 'view');
        });
    });
    
    // Restore checkbox states sau khi tạo FormData
    allCheckboxes.forEach(cb => {
        cb.disabled = false;
    });
    
    return formData;
}

// Add keyboard shortcuts for better UX
document.addEventListener('DOMContentLoaded', function() {
    // Initialize search stats container
    const permissionsSection = document.querySelector('.permissions-section');
    if (permissionsSection && !document.getElementById('searchStats')) {
        const statsDiv = document.createElement('div');
        statsDiv.id = 'searchStats';
        statsDiv.className = 'search-stats-container mb-3';
        permissionsSection.appendChild(statsDiv);
    }
    
    // Auto-attach event listeners to all search boxes for real-time search
    const searchBoxes = ['Users', 'Departments', 'Branches', 'Roles'];
    searchBoxes.forEach(type => {
        const searchBox = document.getElementById(`search${type}`);
        if (searchBox) {
            // Remove existing inline handlers to avoid conflicts
            searchBox.removeAttribute('oninput');
            searchBox.removeAttribute('onkeyup');
            
            // Add modern event listeners
            searchBox.addEventListener('input', function() {
                window[`search${type}`]();
            });
            
            searchBox.addEventListener('keyup', function(e) {
                // Handle special keys
                if (e.key === 'Enter') {
                    e.preventDefault();
                    window[`search${type}`]();
                }
                if (e.key === 'Escape') {
                    this.value = '';
                    window[`search${type}`]();
                }
            });
            
            // Add paste event for immediate search
            searchBox.addEventListener('paste', function() {
                setTimeout(() => {
                    window[`search${type}`]();
                }, 10);
            });
            
            // Focus effect
            searchBox.addEventListener('focus', function() {
                this.style.borderColor = '#007bff';
                this.style.boxShadow = '0 0 5px rgba(0, 123, 255, 0.3)';
            });
            
            searchBox.addEventListener('blur', function() {
                this.style.borderColor = '';
                this.style.boxShadow = '';
            });
        }
    });
});

// Search functions with debouncing and advanced features
function searchUsers() {
    debounceSearch('users', () => {
        saveAllCurrentSelections(); // Lưu trước khi search
        currentPages.users = 1; // Reset to first page when searching
        loadUsersPage(1);
        updateSearchStats(); // Update search statistics
    });
}

function searchDepartments() {
    debounceSearch('departments', () => {
        saveAllCurrentSelections(); // Lưu trước khi search
        currentPages.departments = 1;
        loadDepartmentsPage(1);
        updateSearchStats();
    });
}

function searchBranches() {
    debounceSearch('branches', () => {
        saveAllCurrentSelections(); // Lưu trước khi search
        currentPages.branches = 1;
        loadBranchesPage(1);
        updateSearchStats();
    });
}

function searchRoles() {
    debounceSearch('roles', () => {
        saveAllCurrentSelections(); // Lưu trước khi search
        currentPages.roles = 1;
        loadRolesPage(1);
        updateSearchStats();
    });
}

function debounceSearch(type, callback) {
    if (searchTimeouts[type]) {
        clearTimeout(searchTimeouts[type]);
    }
    
    // Show loading indicator while typing
    const searchBox = document.getElementById(`search${capitalize(type)}`);
    if (searchBox) {
        searchBox.classList.add('searching');
    }
    
    searchTimeouts[type] = setTimeout(() => {
        if (searchBox) {
            searchBox.classList.remove('searching');
        }
        callback();
    }, 250); // Reduced from 300ms to 250ms for faster response
}

function capitalize(str) {
    return str.charAt(0).toUpperCase() + str.slice(1);
}

// Lưu trạng thái checkbox và permission cho một type cụ thể
function saveSelectionState(type) {
    const checkboxes = document.querySelectorAll(`#${type}TableBody .permission-checkbox`);
    
    let savedCount = 0;
    checkboxes.forEach(checkbox => {
        const itemId = checkbox.value;
        if (checkbox.checked) {
            selectedItems[type].add(itemId);
            savedCount++;
            
            // Lưu quyền đã chọn - mặc định là view
            if (!selectedPermissions[type][itemId]) {
                selectedPermissions[type][itemId] = 'view';
            }
        } else {
            selectedItems[type].delete(itemId);
            delete selectedPermissions[type][itemId];
        }
    });
    
    console.log(`💾 Saved ${savedCount} selections for ${type}, Total: ${selectedItems[type].size}`);
}

// Lưu trạng thái của tất cả các loại hiện có trên trang
function saveAllCurrentSelections() {
    console.log('💾 Saving all current selections...');
    let totalSaved = 0;
    
    ['users', 'departments', 'branches', 'roles'].forEach(type => {
        const tableBody = document.getElementById(`${type}TableBody`);
        if (tableBody && tableBody.children.length > 0) {
            const beforeCount = selectedItems[type].size;
            saveSelectionState(type);
            const afterCount = selectedItems[type].size;
            totalSaved += afterCount;
            console.log(`  ${type}: ${beforeCount} → ${afterCount} items`);
        }
    });
    
    console.log(`✅ Total selections saved: ${totalSaved}`);
}

// Khôi phục trạng thái checkbox
function restoreSelectionState(type) {
    const checkboxes = document.querySelectorAll(`#${type}TableBody .permission-checkbox`);
    
    let restoredCount = 0;
    checkboxes.forEach(checkbox => {
        const itemId = checkbox.value;
        const wasSelected = selectedItems[type].has(itemId);
        
        checkbox.checked = wasSelected;
        
        // Đảm bảo permission được set về view nếu được chọn
        if (wasSelected) {
            restoredCount++;
            if (!selectedPermissions[type][itemId]) {
                selectedPermissions[type][itemId] = 'view';
            }
        }
    });
    
    console.log(`✅ Restored ${restoredCount} selections for ${type}`);
}

// Lấy tất cả items đã chọn
function getAllSelectedItems() {
    return {
        users: Array.from(selectedItems.users),
        departments: Array.from(selectedItems.departments),
        branches: Array.from(selectedItems.branches),
        roles: Array.from(selectedItems.roles),
        permissions: selectedPermissions
    };
}

// Update select all functions to work with current page only and save state
function selectAllUsers(select) {
    const checkboxes = document.querySelectorAll('#usersTableBody input[name="access_users[]"]:not([disabled])');
    checkboxes.forEach(checkbox => {
        checkbox.checked = select;
        checkbox.dispatchEvent(new Event('change'));
    });
    saveSelectionState('users');
    updateSelectionSummary();
}

function selectAllDepartments(select) {
    const checkboxes = document.querySelectorAll('#departmentsTableBody input[name="access_departments[]"]:not([disabled])');
    checkboxes.forEach(checkbox => {
        checkbox.checked = select;
        checkbox.dispatchEvent(new Event('change'));
    });
    saveSelectionState('departments');
    updateSelectionSummary();
}

function selectAllBranches(select) {
    const checkboxes = document.querySelectorAll('#branchesTableBody input[name="access_branches[]"]:not([disabled])');
    checkboxes.forEach(checkbox => {
        checkbox.checked = select;
        checkbox.dispatchEvent(new Event('change'));
    });
    saveSelectionState('branches');
    updateSelectionSummary();
}

function selectAllRoles(select) {
    const checkboxes = document.querySelectorAll('#rolesTableBody input[name="access_roles[]"]:not([disabled])');
    checkboxes.forEach(checkbox => {
        checkbox.checked = select;
        checkbox.dispatchEvent(new Event('change'));
    });
    saveSelectionState('roles');
    updateSelectionSummary();
}

// Initialize page
document.addEventListener('DOMContentLoaded', function() {
    // Initialize file queue
    initFileQueue();
    
    // Add form submit listener to show loading overlay
    const uploadForm = document.getElementById('uploadForm');
    if (uploadForm) {
        uploadForm.addEventListener('submit', function(e) {
            // Don't prevent default, let the form submit normally
            // Just show loading overlay
            setTimeout(() => {
                showUploadingOverlay();
            }, 100);
        });
    }
    
    // Only auto-load data on upload page, not edit_article page
    if (window.location.pathname === '/upload') {
        // Load initial data
        loadUsersPage(1);
        loadDepartmentsPage(1);
        loadBranchesPage(1);
        loadRolesPage(1);
        
        // Initialize summary
        updateSelectionSummary();
    }});

// ===== FILE QUEUE MANAGEMENT =====

function initFileQueue() {
    // Clear file queue on page load
    fileQueue.clear();
    fileIdCounter = 0;
    updateFileQueueDisplay();
    
    // Add change event to hidden file input
    const fileInput = document.getElementById('files');
    if (fileInput) {
        fileInput.addEventListener('change', handleFileSelection);
    }
}

function selectFiles() {
    const fileInput = document.getElementById('files');
    fileInput.click();
}

function handleFileSelection(event) {
    const files = Array.from(event.target.files);
    
    files.forEach(file => {
        if (validateFile(file)) {
            addFileToQueue(file);
        }
    });
    
    // Clear the input so same file can be selected again
    event.target.value = '';
    
    updateFileQueueDisplay();
}

function validateFile(file) {
    const allowedTypes = [
        'text/plain', 'application/pdf', 
        'image/png', 'image/jpeg', 'image/jpg', 'image/gif',
        'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'application/vnd.ms-excel', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'application/zip', 'application/x-zip-compressed'
    ];
    
    const maxSize = 100 * 1024 * 1024; // 100MB
    
    // Check file type
    const fileExtension = file.name.split('.').pop().toLowerCase();
    const allowedExtensions = ['txt', 'pdf', 'png', 'jpg', 'jpeg', 'gif', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'zip', 'rar', '7z', 'tar', 'gz', 'bz2', 'mp4', 'avi', 'mov', 'wmv', 'flv', 'webm', 'mkv', '3gp'];
    
    if (!allowedExtensions.includes(fileExtension)) {
        showMessage(`File "${file.name}" có định dạng không được hỗ trợ!`, 'error');
        return false;
    }
    
    // Check file size
    if (file.size > maxSize) {
        showMessage(`File "${file.name}" quá lớn! Kích thước tối đa là 100MB.`, 'error');
        return false;
    }
    
    // Check if file already exists in queue
    for (let [id, queuedFile] of fileQueue) {
        if (queuedFile.name === file.name && queuedFile.size === file.size) {
            showMessage(`File "${file.name}" đã được chọn rồi!`, 'warning');
            return false;
        }
    }
    
    // Check total file count
    if (fileQueue.size >= 10) {
        showMessage('Chỉ có thể upload tối đa 10 file cùng lúc!', 'error');
        return false;
    }
    
    return true;
}

function addFileToQueue(file) {
    const fileId = ++fileIdCounter;
    fileQueue.set(fileId, file);
}

function removeFileFromQueue(fileId) {
    if (fileQueue.has(fileId)) {
        const file = fileQueue.get(fileId);
        fileQueue.delete(fileId);
        updateFileQueueDisplay();
    }
}

function clearAllFiles() {
    if (fileQueue.size === 0) {
        return;
    }
    
    if (confirm('Bạn có chắc muốn xóa tất cả file đã chọn?')) {
        fileQueue.clear();
        updateFileQueueDisplay();
        showMessage('Đã xóa tất cả file khỏi danh sách!', 'success');
    }
}

function updateFileQueueDisplay() {
    const fileQueueContainer = document.getElementById('fileQueue');
    const fileList = document.getElementById('fileList');
    const fileQueueSummary = document.getElementById('fileQueueSummary');
    
    if (fileQueue.size === 0) {
        fileQueueContainer.style.display = 'none';
        return;
    }
    
    fileQueueContainer.style.display = 'block';
    
    // Calculate total size
    let totalSize = 0;
    for (let file of fileQueue.values()) {
        totalSize += file.size;
    }
    
    // Update summary
    if (fileQueueSummary) {
        fileQueueSummary.innerHTML = `
            <i class="fas fa-files"></i> 
            <strong>${fileQueue.size}</strong> file được chọn 
            - Tổng dung lượng: <strong>${formatFileSize(totalSize)}</strong>
        `;
    }
    
    // Generate file list HTML
    let html = '';
    
    for (let [fileId, file] of fileQueue) {
        const fileIcon = getFileIcon(file.name);
        const fileSize = formatFileSize(file.size);
        
        html += `
            <div class="file-queue-item">
                <div class="file-info-item">
                    <div class="file-icon">
                        ${fileIcon}
                    </div>
                    <div class="file-details">
                        <div class="file-name">${escapeHtml(file.name)}</div>
                        <div class="file-meta">${fileSize} • ${getFileType(file.name)}</div>
                    </div>
                </div>
                <div class="file-actions">
                    <button type="button" class="btn-remove" onclick="removeFileFromQueue(${fileId})" title="Xóa file này">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
            </div>
        `;
    }
    
    fileList.innerHTML = html;
}

function getFileIcon(filename) {
    const extension = filename.split('.').pop().toLowerCase();
    const iconMap = {
        'pdf': 'PDF',
        'doc': 'DOC',
        'docx': 'DOC',
        'xls': 'XLS',
        'xlsx': 'XLS',
        'txt': 'TXT',
        'zip': 'ZIP',
        'png': 'IMG',
        'jpg': 'IMG',
        'jpeg': 'IMG',
        'gif': 'IMG'
    };
    return iconMap[extension] || 'FILE';
}

function getFileIconClass(filename) {
    const extension = filename.split('.').pop().toLowerCase();
    const classMap = {
        'pdf': 'pdf',
        'doc': 'doc',
        'docx': 'docx', 
        'xls': 'xls',
        'xlsx': 'xlsx',
        'txt': 'txt',
        'zip': 'zip',
        'png': 'img',
        'jpg': 'img',
        'jpeg': 'img',
        'gif': 'img'
    };
    return classMap[extension] || 'file';
}

function getFileType(filename) {
    const extension = filename.split('.').pop().toLowerCase();
    const typeMap = {
        'pdf': 'PDF Document',
        'doc': 'Word Document',
        'docx': 'Word Document',
        'xls': 'Excel Spreadsheet',
        'xlsx': 'Excel Spreadsheet',
        'ppt': 'PowerPoint Presentation',
        'pptx': 'PowerPoint Presentation',
        'txt': 'Text File',
        'zip': 'ZIP Archive',
        'rar': 'RAR Archive',
        '7z': '7-Zip Archive',
        'tar': 'TAR Archive',
        'gz': 'GZIP Archive',
        'bz2': 'BZIP2 Archive',
        'png': 'PNG Image',
        'jpg': 'JPEG Image',
        'jpeg': 'JPEG Image',
        'gif': 'GIF Image'
    };
    return typeMap[extension] || extension.toUpperCase() + ' File';
}

function formatFileSize(bytes) {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// Toggle permissions form display
function togglePermissions() {
    const checkbox = document.getElementById('permissionsToggle');
    const container = document.querySelector('.permissions-form-container');
    const status = document.querySelector('.permission-status');
    
    if (checkbox && container && status) {
        if (checkbox.checked) {
            container.classList.add('show');
            status.textContent = 'Phân quyền được bật - chọn người dùng, phòng ban, chi nhánh hoặc vai trò';
        } else {
            container.classList.remove('show');
            status.textContent = 'Phân quyền bị tắt - chỉ tác giả có thể xem tài liệu';
        }
    }
}

// ========== BUTTON RIPPLE EFFECTS ==========

// Add ripple effect to custom buttons
document.addEventListener('DOMContentLoaded', function() {
    const customButtons = document.querySelectorAll('.btn-custom');
    
    customButtons.forEach(button => {
        button.addEventListener('click', function(e) {
            // Don't create ripple if button is disabled
            if (this.disabled) return;
            
            createRipple(e, this);
        });
    });
});

function createRipple(event, button) {
    const rippleElement = button.querySelector('.btn-ripple');
    if (!rippleElement) return;
    
    const rect = button.getBoundingClientRect();
    const size = Math.max(rect.width, rect.height);
    const x = event.clientX - rect.left - size / 2;
    const y = event.clientY - rect.top - size / 2;
    
    // Remove existing ripple
    const existingRipple = rippleElement.querySelector('.ripple-circle');
    if (existingRipple) {
        existingRipple.remove();
    }
    
    // Create new ripple
    const ripple = document.createElement('div');
    ripple.className = 'ripple-circle';
    ripple.style.cssText = `
        position: absolute;
        width: ${size}px;
        height: ${size}px;
        left: ${x}px;
        top: ${y}px;
        background: rgba(255, 255, 255, 0.3);
        border-radius: 50%;
        transform: scale(0);
        animation: rippleAnimation 0.6s ease-out;
        pointer-events: none;
    `;
    
    rippleElement.appendChild(ripple);
    
    // Remove ripple after animation
    setTimeout(() => {
        ripple.remove();
    }, 600);
}

// Add ripple animation keyframes dynamically
const style = document.createElement('style');
style.textContent = `
    @keyframes rippleAnimation {
        to {
            transform: scale(2);
            opacity: 0;
        }
    }
`;
document.head.appendChild(style);

// ========== PAGE RELOAD FUNCTIONS ==========

// Smooth page reload with loading animation
function reloadPageSmoothly() {
    // Create overlay for smooth transition
    const overlay = document.createElement('div');
    overlay.className = 'page-reload-overlay';
    overlay.innerHTML = `
        <div class="reload-content">
            <div class="reload-spinner">
                <div class="spinner-ring"></div>
                <div class="spinner-ring"></div>
                <div class="spinner-ring"></div>
            </div>
            <div class="reload-text">
                <h3>Đang tải lại trang...</h3>
                <p>Vui lòng đợi một chút</p>
            </div>
        </div>
    `;
    
    // Add overlay styles
    overlay.style.cssText = `
        position: fixed;
        top: 0;
        left: 0;
        width: 100vw;
        height: 100vh;
        background: linear-gradient(135deg, rgba(102, 126, 234, 0.95), rgba(118, 75, 162, 0.95));
        display: flex;
        align-items: center;
        justify-content: center;
        z-index: 9999;
        opacity: 0;
        transition: opacity 0.3s ease-in-out;
    `;
    
    document.body.appendChild(overlay);
    
    // Trigger fade in
    setTimeout(() => {
        overlay.style.opacity = '1';
    }, 10);
    
    // Reload page after animation
    setTimeout(() => {
        window.location.reload();
    }, 1500);
}

// Smooth page reload with loading animation and scroll to top
function reloadPageSmoothlyAndScrollTop() {
    // Create overlay for smooth transition
    const overlay = document.createElement('div');
    overlay.className = 'page-reload-overlay';
    overlay.innerHTML = `
        <div class="reload-content">
            <div class="reload-spinner">
                <div class="spinner-ring"></div>
                <div class="spinner-ring"></div>
                <div class="spinner-ring"></div>
            </div>
            <div class="reload-text">
                <h3>Đang làm mới form...</h3>
                <p>Sẽ về đầu trang sau khi hoàn tất</p>
            </div>
        </div>
    `;
    
    // Add overlay styles
    overlay.style.cssText = `
        position: fixed;
        top: 0;
        left: 0;
        width: 100vw;
        height: 100vh;
        background: linear-gradient(135deg, rgba(245, 87, 108, 0.95), rgba(240, 147, 251, 0.95));
        display: flex;
        align-items: center;
        justify-content: center;
        z-index: 9999;
        opacity: 0;
        transition: opacity 0.3s ease-in-out;
    `;
    
    document.body.appendChild(overlay);
    
    // Trigger fade in
    setTimeout(() => {
        overlay.style.opacity = '1';
    }, 10);
    
    // Reload page after animation and scroll to top
    setTimeout(() => {
        // Set flag for scrolling to top after reload
        sessionStorage.setItem('scrollToTopAfterReload', 'true');
        window.location.reload();
    }, 1500);
}

// Add CSS for reload overlay
const reloadStyle = document.createElement('style');
reloadStyle.textContent = `
    .reload-content {
        text-align: center;
        color: white;
    }
    
    .reload-spinner {
        display: flex;
        justify-content: center;
        align-items: center;
        margin-bottom: 2rem;
        gap: 0.5rem;
    }
    
    .spinner-ring {
        width: 20px;
        height: 20px;
        border: 3px solid rgba(255, 255, 255, 0.3);
        border-top: 3px solid white;
        border-radius: 50%;
        animation: reload-spin 1s linear infinite;
    }
    
    .spinner-ring:nth-child(2) {
        animation-delay: 0.1s;
    }
    
    .spinner-ring:nth-child(3) {
        animation-delay: 0.2s;
    }
    
    @keyframes reload-spin {
        0% { transform: rotate(0deg); }
        100% { transform: rotate(360deg); }
    }
    
    .reload-text h3 {
        margin: 0 0 0.5rem 0;
        font-size: 1.5rem;
        font-weight: 600;
    }
    
    .reload-text p {
        margin: 0;
        opacity: 0.9;
        font-size: 1rem;
    }
    
    .upload-content {
        text-align: center;
        color: white;
    }
    
    .upload-spinner {
        display: flex;
        justify-content: center;
        align-items: center;
        margin-bottom: 2rem;
        gap: 0.5rem;
    }
    
    .upload-text h3 {
        margin: 0 0 0.5rem 0;
        font-size: 1.5rem;
        font-weight: 600;
    }
    
    .upload-text p {
        margin: 0;
        opacity: 0.9;
        font-size: 1rem;
    }
`;
document.head.appendChild(reloadStyle);

// Show uploading overlay for form submission
function showUploadingOverlay() {
    const overlay = document.createElement('div');
    overlay.className = 'upload-overlay';
    overlay.innerHTML = `
        <div class="upload-content">
            <div class="upload-spinner">
                <div class="spinner-ring"></div>
                <div class="spinner-ring"></div>
                <div class="spinner-ring"></div>
            </div>
            <div class="upload-text">
                <h3>Đang tải lên tài liệu...</h3>
                <p>Vui lòng không đóng trang này</p>
            </div>
        </div>
    `;
    
    overlay.style.cssText = `
        position: fixed;
        top: 0;
        left: 0;
        width: 100vw;
        height: 100vh;
        background: linear-gradient(135deg, rgba(102, 126, 234, 0.95), rgba(118, 75, 162, 0.95));
        display: flex;
        align-items: center;
        justify-content: center;
        z-index: 9999;
        opacity: 0;
        transition: opacity 0.3s ease-in-out;
    `;
    
    document.body.appendChild(overlay);
    
    // Trigger fade in
    setTimeout(() => {
        overlay.style.opacity = '1';
    }, 10);
}

// ========== SCROLL TO TOP INDICATOR ==========

// Show scroll to top indicator
function showScrollToTopIndicator() {
    // Create indicator element
    const indicator = document.createElement('div');
    indicator.className = 'scroll-indicator';
    indicator.textContent = 'Đang về đầu trang...';
    
    document.body.appendChild(indicator);
    
    // Show indicator
    setTimeout(() => {
        indicator.classList.add('show');
    }, 100);
    
    // Hide indicator after scroll completes
    setTimeout(() => {
        indicator.classList.remove('show');
        setTimeout(() => {
            indicator.remove();
        }, 300);
    }, 1500);
}

// ========== SHARE ALL FUNCTIONALITY ==========

// Global variable to track share all status
let isShareAllEnabled = false;

/**
 * Toggle share all functionality
 */
async function toggleShareAll() {
    const button = document.getElementById('shareAllBtn');
    const status = document.getElementById('shareAllStatus');
    const permissionGroupsContainer = document.getElementById('permissionGroupsContainer');
    
    if (!isShareAllEnabled) {
        // Enable share all
        await enableShareAll(button, status, permissionGroupsContainer);
    } else {
        // Disable share all
        disableShareAll(button, status, permissionGroupsContainer);
    }
}

/**
 * Enable share all - select all branches and hide permission groups
 */
async function enableShareAll(button, status, permissionGroupsContainer) {
    const originalText = button.innerHTML;
    
    try {
        // Show loading state
        button.disabled = true;
        button.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Đang xử lý...';        // Fetch all branches from API
        const response = await fetch('/api/branches/all');
        const data = await response.json();
        
        if (!response.ok || !data.success) {
            throw new Error(data.message || 'Không thể lấy danh sách chi nhánh');
        }        // Clear all current selections
        selectedItems = {
            users: new Set(),
            departments: new Set(),
            branches: new Set(),
            roles: new Set()
        };
        
        // Add all branches to selectedItems
        data.items.forEach(branch => {
            selectedItems.branches.add(branch.id);
        });
        
        // Update state
        isShareAllEnabled = true;
        
        // Update hidden input
        const shareAllInput = document.getElementById('shareAllEnabled');
        if (shareAllInput) {
            shareAllInput.value = 'true';
        }
        
        // Update button
        button.classList.add('active');
        button.innerHTML = '<i class="fas fa-times"></i> Hủy chia sẻ tất cả';
        
        // Show status
        status.style.display = 'block';
        status.innerHTML = `
            <i class="fas fa-check-circle"></i>
            <strong>Đã bật chia sẻ tất cả!</strong> Tài liệu sẽ được chia sẻ cho tất cả ${data.items.length} chi nhánh.
        `;
        
        // Hide permission groups
        permissionGroupsContainer.style.display = 'none';
        
        // Hide all summary sections
        const permissionsSummary = document.getElementById('permissionsSummary');
        const selectionSummary = document.getElementById('selectionSummary');
        if (permissionsSummary) {
            permissionsSummary.style.display = 'none';
        }
        if (selectionSummary) {
            selectionSummary.style.display = 'none';
        }
        
        // Update selection summary
        updateSelectionSummary();    } catch (error) {
        console.error('❌ Error enabling share all:', error);
        showErrorMessage(`Lỗi: ${error.message}`);
    } finally {
        button.disabled = false;
        if (!isShareAllEnabled) {
            button.innerHTML = originalText;
        }
    }
}

/**
 * Disable share all - clear selections and show permission groups
 */
function disableShareAll(button, status, permissionGroupsContainer) {
    // Clear state
    isShareAllEnabled = false;
    
    // Update hidden input
    const shareAllInput = document.getElementById('shareAllEnabled');
    if (shareAllInput) {
        shareAllInput.value = 'false';
    }
    
    // Update button
    button.classList.remove('active');
    button.innerHTML = '<i class="fas fa-share-alt"></i> Chia sẻ tất cả';
    
    // Hide status
    status.style.display = 'none';
    
    // Show permission groups
    permissionGroupsContainer.style.display = 'block';
    
    // Show all summary sections
    const permissionsSummary = document.getElementById('permissionsSummary');
    const selectionSummary = document.getElementById('selectionSummary');
    if (permissionsSummary) {
        permissionsSummary.style.display = 'block';
    }
    if (selectionSummary) {
        selectionSummary.style.display = 'block';
    }
    
    // Clear all selections
    selectedItems = {
        users: new Set(),
        departments: new Set(),
        branches: new Set(),
        roles: new Set()
    };
    
    // Clear visual checkboxes
    const allCheckboxes = document.querySelectorAll('.permission-checkbox');
    allCheckboxes.forEach(checkbox => {
        checkbox.checked = false;
    });
    
    // Update selection summary
    updateSelectionSummary();}

/**
 * Show error message using the global notifier if available
 */
function showErrorMessage(message) {
    if (typeof window.showNotification === 'function') {
        window.showNotification(message, 'error');
    } else {
        alert(message);
    }
}