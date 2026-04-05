/* EDIT ARTICLE PAGE JAVASCRIPT */

// Global variables
let editFileQueue = new Map();
let editFileIdCounter = 1;

// Permissions form functions
window.togglePermissionsForm = function() {
    console.log('🔄 Toggle permissions called');
    
    const checkbox = document.getElementById('update_permissions');
    const form = document.getElementById('permissions-form');
    
    console.log('Toggle state:', {
        checkbox_checked: checkbox.checked,
        form_current_display: form.style.display
    });
    
    if (checkbox.checked) {
        console.log('✅ Showing permissions form...');
        form.style.display = 'block';
        form.style.visibility = 'visible';
        form.style.opacity = '1';
        
        // Load permissions data after form is shown
        setTimeout(() => {
            loadPermissionsData();
        }, 100);
    } else {
        console.log('❌ Hiding permissions form...');
        form.style.display = 'none';
    }
    
    console.log('Toggle completed, form display:', form.style.display);
};

function loadPermissionsData() {
    console.log('🔄 Loading permissions data...');
    
    // Check if required elements exist
    const usersTable = document.getElementById('usersTableBody');
    const depsTable = document.getElementById('departmentsTableBody');
    const branchesTable = document.getElementById('branchesTableBody');
    const rolesTable = document.getElementById('rolesTableBody');
    
    console.log('Tables found:', {
        usersTable: !!usersTable,
        depsTable: !!depsTable,
        branchesTable: !!branchesTable,
        rolesTable: !!rolesTable
    });
    
    if (!usersTable || !depsTable || !branchesTable || !rolesTable) {
        console.error('❌ Some table elements not found!');
        return;
    }
    
    console.log('✅ All table elements found, starting to load data...');
    
    // Load data with small delay to ensure form is visible
    setTimeout(() => {
        console.log('📊 About to call load functions...');
        
        if (typeof loadUsersPage === 'function') {
            console.log('Calling loadUsersPage...');
            loadUsersPage(1);
        } else {
            console.error('loadUsersPage function not found!');
        }
        
        if (typeof loadDepartmentsPage === 'function') {
            console.log('Calling loadDepartmentsPage...');
            loadDepartmentsPage(1);
        } else {
            console.error('loadDepartmentsPage function not found!');
        }
        
        if (typeof loadBranchesPage === 'function') {
            console.log('Calling loadBranchesPage...');
            loadBranchesPage(1);
        } else {
            console.error('loadBranchesPage function not found!');
        }
        
        if (typeof loadRolesPage === 'function') {
            console.log('Calling loadRolesPage...');
            loadRolesPage(1);
        } else {
            console.error('loadRolesPage function not found!');
        }
    }, 200);
    
    // Auto-force table visibility after data is loaded
    setTimeout(() => {
        console.log('🔧 Ensuring table visibility...');
        
        // Ensure permissions form container is visible
        const formContainer = document.querySelector('.permissions-form-container');
        if (formContainer) {
            formContainer.style.display = 'block';
            formContainer.style.visibility = 'visible';
            formContainer.style.opacity = '1';
        }
        
        // Ensure each permission group and table is visible
        ['users', 'departments', 'branches', 'roles'].forEach(type => {
            const tbody = document.getElementById(`${type}TableBody`);
            const table = tbody?.closest('table');
            const group = tbody?.closest('.permission-group');
            
            if (group) {
                group.style.display = 'block';
                group.style.visibility = 'visible';
                group.style.opacity = '1';
            }
            
            if (table) {
                table.style.display = 'table';
                table.style.visibility = 'visible';
                table.style.opacity = '1';
                table.style.width = '100%';
                
                // Ensure table header is visible
                const thead = table.querySelector('thead');
                if (thead) {
                    thead.style.display = 'table-header-group';
                    thead.style.visibility = 'visible';
                }
            }
            
            if (tbody) {
                tbody.style.display = 'table-row-group';
                tbody.style.visibility = 'visible';
                tbody.style.opacity = '1';
                
                // Ensure all rows are visible
                const rows = tbody.querySelectorAll('tr');
                rows.forEach(row => {
                    row.style.display = 'table-row';
                    row.style.visibility = 'visible';
                    row.style.opacity = '1';
                    
                    const cells = row.querySelectorAll('td');
                    cells.forEach(cell => {
                        cell.style.display = 'table-cell';
                        cell.style.visibility = 'visible';
                        cell.style.opacity = '1';
                        
                        // Ensure checkboxes are visible
                        const checkbox = cell.querySelector('input[type="checkbox"]');
                        if (checkbox) {
                            checkbox.style.display = 'inline-block';
                            checkbox.style.visibility = 'visible';
                            checkbox.style.opacity = '1';
                        }
                    });
                });
                
                console.log(`✅ Ensured ${type} table visibility: ${rows.length} rows`);
            }
        });
        
        console.log('🎯 Table visibility check completed!');
        
    }, 1000);
};

// File upload functions
function selectEditFiles() {
    console.log('📂 Select edit files clicked');
    const fileInput = document.getElementById('new_files');
    fileInput.click();
}

function handleEditFileSelection(event) {
    console.log('📁 Files selected:', event.target.files.length);
    const files = Array.from(event.target.files);
    
    files.forEach(file => {
        if (validateEditFile(file)) {
            const fileId = `edit_file_${editFileIdCounter++}`;
            editFileQueue.set(fileId, file);
        }
    });
    
    // Clear the input so same file can be selected again
    event.target.value = '';
    
    updateEditFileQueueDisplay();
}

function validateEditFile(file) {
    // Check file extension
    const fileExtension = file.name.split('.').pop().toLowerCase();
    const allowedExtensions = ['txt', 'pdf', 'png', 'jpg', 'jpeg', 'gif', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'zip', 'rar', '7z', 'tar', 'gz', 'bz2', 'mp4', 'avi', 'mov', 'wmv', 'flv', 'webm', 'mkv', '3gp'];
    
    if (!allowedExtensions.includes(fileExtension)) {
        if (typeof window.showNotification === 'function') window.showNotification(`File "${file.name}" có định dạng không được hỗ trợ!`, 'error'); else alert(`File "${file.name}" có định dạng không được hỗ trợ!`);
        return false;
    }
    
    // Check file size (100MB limit to match upload page)
    if (file.size > 100 * 1024 * 1024) {
        if (typeof window.showNotification === 'function') window.showNotification(`File "${file.name}" quá lớn. Kích thước tối đa là 100MB.`, 'error'); else alert(`File "${file.name}" quá lớn. Kích thước tối đa là 100MB.`);
        return false;
    }
    
    // Check if file already in queue
    for (let [id, queuedFile] of editFileQueue) {
        if (queuedFile.name === file.name && queuedFile.size === file.size) {
            if (typeof window.showNotification === 'function') window.showNotification(`File "${file.name}" đã được chọn rồi!`, 'warning'); else alert(`File "${file.name}" đã được chọn rồi!`);
            return false;
        }
    }
    
    return true;
}

function clearAllEditFiles() {
    editFileQueue.clear();
    updateEditFileQueueDisplay();
}

function initEditFileQueue() {
    console.log('🔧 Initializing simple file upload...');
    // No complex event listeners needed - using onclick in HTML
    console.log('✅ Simple file upload initialized!');
}

function updateEditFileQueueDisplay() {
    const fileQueue = document.getElementById('fileQueue');
    const fileList = document.getElementById('fileList');
    
    if (editFileQueue.size === 0) {
        fileQueue.style.display = 'none';
        return;
    }
    
    fileQueue.style.display = 'block';
    fileList.innerHTML = '';
    
    for (let [fileId, file] of editFileQueue) {
        const fileItem = document.createElement('div');
        fileItem.className = 'file-queue-item';
        fileItem.dataset.fileId = fileId;
        
        fileItem.innerHTML = `
            <div class="file-queue-item-info">
                <div class="file-icon">${getEditFileIcon(file.name)}</div>
                <div class="file-details">
                    <div class="file-name" title="${file.name}">${file.name}</div>
                    <div class="file-meta">
                        <span class="file-type">${getEditFileType(file.name)}</span> • 
                        <span class="file-size">${formatEditFileSize(file.size)}</span>
                    </div>
                </div>
            </div>
            <div class="file-actions">
                <button type="button" class="btn-remove" onclick="removeEditFileFromQueue('${fileId}')" title="Xóa file">
                    <span class="remove-icon">×</span>
                </button>
            </div>
        `;
        
        fileList.appendChild(fileItem);
    }
}

function removeEditFileFromQueue(fileId) {
    editFileQueue.delete(fileId);
    updateEditFileQueueDisplay();
}

// Utility functions
function getEditFileIcon(filename) {
    const extension = filename.split('.').pop().toLowerCase();
    const iconMap = {
        'pdf': '📄', 'doc': '📝', 'docx': '📝', 'txt': '📝',
        'xls': '📊', 'xlsx': '📊', 'csv': '📊',
        'jpg': '🖼️', 'jpeg': '🖼️', 'png': '🖼️', 'gif': '🖼️',
        'zip': '🗜️', 'rar': '🗜️', '7z': '🗜️',
        'mp4': '🎥', 'avi': '🎥', 'mov': '🎥',
        'mp3': '🎵', 'wav': '🎵', 'aac': '🎵'
    };
    return iconMap[extension] || '📁';
}

function getEditFileType(filename) {
    return filename.split('.').pop().toUpperCase();
}

function formatEditFileSize(bytes) {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
}

// Form submission functions
function submitEditForm() {
    const form = document.getElementById('editArticleForm');
    const formData = new FormData();
    
    // Add basic form fields
    formData.append('title', document.getElementById('title').value);
    formData.append('description', document.getElementById('description').value);
    
    // Add files from queue
    for (let [fileId, file] of editFileQueue) {
        formData.append('new_files', file);
    }
    
    // Add delete files list
    const deleteInputs = form.querySelectorAll('input[name="delete_files[]"]');
    deleteInputs.forEach(input => {
        formData.append('delete_files[]', input.value);
    });
    
    // Add permission update checkbox
    const permissionCheckbox = document.getElementById('update_permissions');
    if (permissionCheckbox && permissionCheckbox.checked) {
        formData.append('update_permissions', 'true');
        console.log('🔐 Adding permissions data to form...');
        
        // Add permission data using existing functions from upload.js
        addPermissionDataToFormData(formData);
        
        // Debug: Log all permission entries in FormData
        console.log('📊 FormData entries with permissions:');
        for (let [key, value] of formData.entries()) {
            if (key.includes('access_') || key.includes('_permission_')) {
                console.log(`${key}: ${value}`);
            }
        }
    }
    
    // Client-side validation: title character limit (match DB 150 chars)
    const _titleVal = document.getElementById('title') ? document.getElementById('title').value : '';
    if (_titleVal && _titleVal.length > 150) {
        showNotification(`❌ Tiêu đề không được vượt quá 150 ký tự (hiện tại: ${_titleVal.length})`, 'error');
        return;
    }

    // Show loading state with spinner
    const submitBtn = document.getElementById('submitEditBtn') || document.querySelector('.btn-primary');
    const originalText = submitBtn.innerHTML;
    submitBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Đang cập nhật...';
    submitBtn.disabled = true;
    
    // Submit form
    fetch(form.action || window.location.href, {
        method: 'POST',
        body: formData,
        headers: {
            'Accept': 'application/json'
        }
    })
    .then(response => {
        // Check if response is JSON
        const contentType = response.headers.get('content-type');
        if (contentType && contentType.includes('application/json')) {
            return response.json();
        } else {
            return response.text();
        }
    })
    .then(result => {
        if (typeof result === 'object' && result.success !== undefined) {
            // JSON response
            if (result.success) {
                // Show success message
                showNotification('✅ ' + result.message, 'success');
                // Redirect to article detail page after showing notification
                setTimeout(() => {
                    window.location.href = result.redirect_url;
                }, 1500);
            } else {
                // Show error message
                showNotification('❌ ' + result.message, 'error');
            }
        } else {
            // HTML response - parse for flash messages
            const tempDiv = document.createElement('div');
            tempDiv.innerHTML = result;
            const alerts = tempDiv.querySelectorAll('.alert');
            
            if (alerts.length > 0) {
                alerts.forEach(alert => {
                    const message = alert.textContent.trim();
                    if (message) {
                        if (alert.classList.contains('alert-success')) {
                            showNotification('✅ ' + message, 'success');
                            // If success, redirect after showing notification
                            setTimeout(() => window.location.reload(), 1500);
                        } else {
                            showNotification('❌ ' + message, 'error');
                        }
                    }
                });
            } else {
                // No alerts found, assume success and reload
                showNotification('✅ Cập nhật bài viết thành công!', 'success');
                setTimeout(() => window.location.reload(), 1500);
            }
        }
    })
    .catch(error => {
        console.error('Error:', error);
        showNotification('❌ Có lỗi xảy ra khi cập nhật bài viết!', 'error');
    })
    .finally(() => {
        // Restore button state
        submitBtn.innerHTML = originalText;
        submitBtn.disabled = false;
    });
}

function addPermissionDataToFormData(formData) {
    // Use the same approach as upload.js - check if selectedItems exists (from upload.js)
    if (typeof selectedItems !== 'undefined' && typeof selectedPermissions !== 'undefined') {
        console.log('Using upload.js selectedItems approach');
        
        // Add permission data from selectedItems and selectedPermissions (upload.js style)
        ['users', 'departments', 'branches', 'roles'].forEach(type => {
            const singularType = type.slice(0, -1); // users -> user
            
            // selectedItems[type] is a Set, not Array - use .size instead of .length
            if (selectedItems[type] && selectedItems[type].size > 0) {
                selectedItems[type].forEach(id => {
                    formData.append(`access_${type}[]`, id);
                    formData.append(`${singularType}_permission_${id}`, selectedPermissions[type][id] || 'view');
                    console.log(`Added ${type}: ${id} with permission: ${selectedPermissions[type][id] || 'view'}`);
                });
            }
        });
    } else {
        console.log('Using fallback checkbox approach');
        
        // Fallback: Add permission data from checkboxes if selectedItems is not available
        ['users', 'departments', 'branches', 'roles'].forEach(type => {
            const checkboxes = document.querySelectorAll(`input[name="access_${type}[]"]:checked`);
            checkboxes.forEach(checkbox => {
                formData.append(`access_${type}[]`, checkbox.value);
                console.log(`Added ${type}: ${checkbox.value} (fallback method)`);
            });
        });
    }
}

// Notifications: use the global showNotification defined in `utils.js` so all pages
// render messages through the unified notification system. We keep a defensive
// check where needed to fall back to alert() when the global function is missing.

// File deletion functions
function deleteExistingFile(documentId) {
    // Add hidden input to mark file for deletion
    const form = document.getElementById('editArticleForm');
    const deleteInput = document.createElement('input');
    deleteInput.type = 'hidden';
    deleteInput.name = 'delete_files[]';
    deleteInput.value = documentId;
    form.appendChild(deleteInput);
    
    // Remove the row from table
    const btn = document.querySelector(`[data-document-id="${documentId}"]`);
    if (btn) {
        const row = btn.closest('tr');
        row.style.opacity = '0.5';
        row.style.textDecoration = 'line-through';
        btn.textContent = '✅ Sẽ xóa';
        btn.disabled = true;
        btn.classList.replace('btn-outline-danger', 'btn-outline-secondary');
    }
}

// DOM Ready functions
document.addEventListener('DOMContentLoaded', function() {
    console.log('🚀 DOM Content Loaded - Edit Article');
    
    // Initialize selectedItems and selectedPermissions if they don't exist
    if (typeof selectedItems === 'undefined') {
        console.log('⚠️ selectedItems not defined, initializing...');
        window.selectedItems = {
            users: new Set(),
            departments: new Set(),
            branches: new Set(),
            roles: new Set()
        };
    }
    
    if (typeof selectedPermissions === 'undefined') {
        console.log('⚠️ selectedPermissions not defined, initializing...');
        window.selectedPermissions = {
            users: {},
            departments: {},
            branches: {},
            roles: {}
        };
    }
    
    // Log their status
    console.log('📊 Permissions objects status:', {
        selectedItems_exists: typeof selectedItems !== 'undefined',
        selectedItems: selectedItems,
        selectedPermissions_exists: typeof selectedPermissions !== 'undefined',
        selectedPermissions: selectedPermissions
    });
    
    // Add event listeners for checkboxes to sync with selectedItems
    function setupPermissionCheckboxListeners() {
        document.addEventListener('change', function(e) {
            if (e.target.classList.contains('permission-checkbox')) {
                const checkbox = e.target;
                const itemId = checkbox.value;
                const row = checkbox.closest('tr');
                const table = checkbox.closest('table');
                const tableBody = table?.querySelector('tbody');
                
                // Determine type from table
                let type = '';
                if (tableBody) {
                    const id = tableBody.id; // e.g., "usersTableBody"
                    type = id.replace('TableBody', ''); // "users"
                }
                
                console.log(`📝 Checkbox changed: ${type} ${itemId} - checked: ${checkbox.checked}`);
                
                if (checkbox.checked) {
                    selectedItems[type].add(itemId);
                    selectedPermissions[type][itemId] = 'view'; // Default permission
                    console.log(`✅ Added to selectedItems[${type}]: ${itemId}`);
                } else {
                    selectedItems[type].delete(itemId);
                    delete selectedPermissions[type][itemId];
                    console.log(`❌ Removed from selectedItems[${type}]: ${itemId}`);
                }
                
                // Debug current state
                console.log(`🔍 Current selectedItems[${type}]:`, Array.from(selectedItems[type]));
            }
        });
    }
    
    // Setup listeners
    setupPermissionCheckboxListeners();
    
    // Function to load existing permissions into selectedItems
    window.loadExistingPermissions = function() {
        console.log('📚 Loading existing permissions...');
        
        // Clear current selections
        ['users', 'departments', 'branches', 'roles'].forEach(type => {
            selectedItems[type].clear();
            selectedPermissions[type] = {};
        });
        
        // Find checked checkboxes and add to selectedItems
        ['users', 'departments', 'branches', 'roles'].forEach(type => {
            const checkboxes = document.querySelectorAll(`#${type}TableBody .permission-checkbox:checked`);
            console.log(`🔍 Found ${checkboxes.length} checked ${type} checkboxes`);
            
            checkboxes.forEach(checkbox => {
                const itemId = checkbox.value;
                selectedItems[type].add(itemId);
                selectedPermissions[type][itemId] = 'view'; // Default permission
                console.log(`✅ Loaded existing permission: ${type} ${itemId}`);
            });
        });
        
        console.log('📊 Loaded selectedItems:', {
            users: Array.from(selectedItems.users),
            departments: Array.from(selectedItems.departments),
            branches: Array.from(selectedItems.branches),
            roles: Array.from(selectedItems.roles)
        });
    };
    
    // Initialize file queue system
    initEditFileQueue();

    // Limits
    const TITLE_CHAR_LIMIT = 150; // title max characters
    const DESCRIPTION_WORD_LIMIT = 200; // description word soft-limit
    const DESCRIPTION_CHAR_LIMIT = 500; // description max characters (DB)

    const titleInput = document.getElementById('title');
    const descInput = document.getElementById('description');
    const titleCounter = document.getElementById('titleCounter');
    const descCounter = document.getElementById('descriptionCounter');

    function countWords(text) {
        if (!text) return 0;
        // Split on whitespace sequences
        return text.trim().split(/\s+/).filter(Boolean).length;
    }

    function updateCounters() {
        if (titleInput && titleCounter) {
            const ch = titleInput.value ? titleInput.value.length : 0;
            titleCounter.textContent = `Số ký tự: ${ch} / ${TITLE_CHAR_LIMIT}`;
            titleCounter.style.color = ch > TITLE_CHAR_LIMIT ? 'red' : '';
        }
        if (descInput && descCounter) {
            // Show character count for description to match DB nvarchar(500)
            const ch = descInput.value ? descInput.value.length : 0;
            descCounter.textContent = `Số ký tự: ${ch} / ${DESCRIPTION_CHAR_LIMIT}`;
            descCounter.style.color = ch > DESCRIPTION_CHAR_LIMIT ? 'red' : '';
        }
    }

    if (titleInput) titleInput.addEventListener('input', updateCounters);
    if (descInput) descInput.addEventListener('input', updateCounters);
    // Initialize counters immediately
    updateCounters();
    
    // Event listener for delete file buttons
    document.querySelectorAll('.delete-file-btn').forEach(btn => {
        btn.addEventListener('click', function() {
            const documentId = this.dataset.documentId;
            const documentName = this.dataset.documentName;
            
            if (confirm(`Bạn có chắc chắn muốn xóa file "${documentName}"?`)) {
                deleteExistingFile(documentId);
            }
        });
    });
    
    // Debug functions (window scope for console access)
    window.debugFileUpload = function() {
        const fileDropArea = document.getElementById('fileDropArea');
        const fileInput = document.getElementById('new_files');
        const selectFilesBtn = document.getElementById('selectFilesBtn');
        
        console.log('🔍 File Upload Debug:', {
            fileDropArea_exists: !!fileDropArea,
            fileInput_exists: !!fileInput,
            selectFilesBtn_exists: !!selectFilesBtn,
            fileInput_disabled: fileInput ? fileInput.disabled : 'N/A',
            fileInput_style_display: fileInput ? fileInput.style.display : 'N/A'
        });
        
        // Test manual clicks
        if (selectFilesBtn) {
            console.log('🧪 Testing select files button click...');
            selectFilesBtn.click();
        }
        
        if (fileInput) {
            console.log('🧪 Testing direct file input click...');
            fileInput.click();
        }
    };
    
    window.debugTables = function() {
        ['users', 'departments', 'branches', 'roles'].forEach(type => {
            const tbody = document.getElementById(`${type}TableBody`);
            const table = tbody?.closest('table');
            const container = tbody?.closest('.permission-table');
            const group = tbody?.closest('.permission-group');
            
            console.log(`🔍 Debug ${type} table:`, {
                tbody_exists: !!tbody,
                tbody_display: tbody ? getComputedStyle(tbody).display : 'N/A',
                tbody_visibility: tbody ? getComputedStyle(tbody).visibility : 'N/A',
                tbody_height: tbody ? tbody.offsetHeight : 'N/A',
                tbody_innerHTML_length: tbody?.innerHTML.length || 0,
                table_exists: !!table,
                table_display: table ? getComputedStyle(table).display : 'N/A',
                table_height: table ? table.offsetHeight : 'N/A',
                container_exists: !!container,
                container_display: container ? getComputedStyle(container).display : 'N/A',
                group_exists: !!group,
                group_display: group ? getComputedStyle(group).display : 'N/A'
            });
            
            // Check if tbody has rows
            if (tbody) {
                const rows = tbody.querySelectorAll('tr');
                console.log(`📊 ${type} has ${rows.length} rows, first row HTML:`, rows[0]?.outerHTML || 'No rows');
            }
        });
        
        // Check permissions form visibility
        const permForm = document.getElementById('permissions-form');
        console.log('🔍 Permissions form:', {
            exists: !!permForm,
            display: permForm ? getComputedStyle(permForm).display : 'N/A',
            visibility: permForm ? getComputedStyle(permForm).visibility : 'N/A',
            height: permForm ? permForm.offsetHeight : 'N/A'
        });
    };
    
    window.debugPermissions = function() {
        console.log('🔍 Permissions Debug:');
        
        // Check if upload.js variables exist
        console.log('📊 Upload.js variables:', {
            selectedItems_exists: typeof selectedItems !== 'undefined',
            selectedItems: typeof selectedItems !== 'undefined' ? selectedItems : 'Not defined',
            selectedPermissions_exists: typeof selectedPermissions !== 'undefined',
            selectedPermissions: typeof selectedPermissions !== 'undefined' ? selectedPermissions : 'Not defined'
        });
        
        // Check checkboxes
        const checkboxes = document.querySelectorAll('input[type="checkbox"]:checked');
        console.log(`✅ Found ${checkboxes.length} checked checkboxes:`);
        
        checkboxes.forEach(checkbox => {
            if (checkbox.id === 'update_permissions') return;
            
            const value = checkbox.value;
            const name = checkbox.name;
            const id = checkbox.id;
            
            console.log('🔲 Checkbox:', {
                id: id,
                name: name,
                value: value,
                dataset: checkbox.dataset
            });
        });
        
        return {
            selectedItems: typeof selectedItems !== 'undefined' ? selectedItems : null,
            selectedPermissions: typeof selectedPermissions !== 'undefined' ? selectedPermissions : null,
            checkedBoxes: checkboxes.length
        };
    };
});

/* SHARE ALL FUNCTIONALITY FOR EDIT ARTICLE */

/**
 * Toggle share all functionality
 */
window.toggleShareAll = function() {
    const button = document.getElementById('shareAllBtn');
    const status = document.getElementById('shareAllStatus');
    const permissionGroupsContainer = document.getElementById('permissionGroupsContainer');
    
    if (!button || !status || !permissionGroupsContainer) {
        console.error('❌ Share all elements not found');
        return;
    }
    
    if (window.isShareAllEnabled) {
        disableShareAll(button, status, permissionGroupsContainer);
    } else {
        enableShareAll(button, status, permissionGroupsContainer);
    }
};

/**
 * Enable share all - select all branches and hide permission groups
 */
async function enableShareAll(button, status, permissionGroupsContainer) {
    const originalText = button.innerHTML;
    
    try {
        // Show loading state
        button.disabled = true;
        button.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Đang xử lý...';
        
        console.log('🌐 Enabling share all - fetching all branches...');
        
        // Fetch all branches from API
        const response = await fetch('/api/branches/all');
        const data = await response.json();
        
        if (!response.ok || !data.success) {
            throw new Error(data.message || 'Không thể lấy danh sách chi nhánh');
        }
        
        console.log(`✅ Retrieved ${data.items.length} branches for share all`);
        
        // Initialize selectedItems if it doesn't exist
        if (typeof selectedItems === 'undefined') {
            window.selectedItems = {
                users: new Set(),
                departments: new Set(),
                branches: new Set(),
                roles: new Set()
            };
        }
        
        // Clear all current selections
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
        window.isShareAllEnabled = true;
        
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
        
        // Hide permission groups and summaries
        permissionGroupsContainer.style.display = 'none';
        
        const permissionsSummary = document.getElementById('permissionsSummary');
        const selectionSummary = document.getElementById('selectionSummary');
        if (permissionsSummary) {
            permissionsSummary.style.display = 'none';
        }
        if (selectionSummary) {
            selectionSummary.style.display = 'none';
        }
        
        // Update selection summary if function exists
        if (typeof updateSelectionSummary === 'function') {
            updateSelectionSummary();
        }
        
        console.log(`🎯 Share all enabled: ${data.items.length} branches selected`);
        
    } catch (error) {
        console.error('❌ Error enabling share all:', error);
        if (typeof window.showNotification === 'function') window.showNotification(`Lỗi: ${error.message}`, 'error'); else alert(`Lỗi: ${error.message}`);
    } finally {
        button.disabled = false;
        if (!window.isShareAllEnabled) {
            button.innerHTML = originalText;
        }
    }
}

/**
 * Disable share all - clear selections and show permission groups
 */
function disableShareAll(button, status, permissionGroupsContainer) {
    // Clear state
    window.isShareAllEnabled = false;
    
    // Update hidden input
    const shareAllInput = document.getElementById('shareAllEnabled');
    if (shareAllInput) {
        shareAllInput.value = 'false';
    }
    
    // Update button
    button.classList.remove('active');
    button.innerHTML = '<i class="fas fa-globe"></i> Chia sẻ cho tất cả chi nhánh';
    
    // Hide status
    status.style.display = 'none';
    
    // Show permission groups and summaries
    permissionGroupsContainer.style.display = 'block';
    
    const permissionsSummary = document.getElementById('permissionsSummary');
    const selectionSummary = document.getElementById('selectionSummary');
    if (permissionsSummary) {
        permissionsSummary.style.display = 'block';
    }
    if (selectionSummary) {
        selectionSummary.style.display = 'block';
    }
    
    // Clear all selections
    if (typeof selectedItems !== 'undefined') {
        selectedItems = {
            users: new Set(),
            departments: new Set(),
            branches: new Set(),
            roles: new Set()
        };
    }
    
    // Clear visual checkboxes
    const allCheckboxes = document.querySelectorAll('.permission-checkbox');
    allCheckboxes.forEach(checkbox => {
        checkbox.checked = false;
    });
    
    // Update selection summary if function exists
    if (typeof updateSelectionSummary === 'function') {
        updateSelectionSummary();
    }
    
    console.log('🧹 Share all disabled - cleared all selections');
}

// ===== TOGGLE FILES LIST FUNCTION =====

/**
 * Toggle the display of all files in the files table
 */
window.toggleAllFiles = function() {
    const container = document.getElementById('filesTableContainer');
    const button = document.getElementById('toggleFilesBtn');
    
    if (!container || !button) {
        console.error('Files container or button not found');
        return;
    }
    
    const isExpanded = container.classList.contains('expanded');
    
    if (isExpanded) {
        // Collapse - show only first 5
        container.classList.remove('expanded');
        button.innerHTML = '<i class="fas fa-chevron-down"></i> Xem thêm';
        
        // Update button text with count
        const allRows = document.querySelectorAll('.document-row');
        const hiddenCount = allRows.length - 5;
        if (hiddenCount > 0) {
            button.innerHTML = `<i class="fas fa-chevron-down"></i> Xem thêm (${hiddenCount} file)`;
        }
        
        // Scroll to top of files section
        container.scrollTop = 0;
    } else {
        // Expand - show all
        container.classList.add('expanded');
        button.innerHTML = '<i class="fas fa-chevron-up"></i> Thu gọn';
    }
}