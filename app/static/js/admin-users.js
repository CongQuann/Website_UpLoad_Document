// Users search functionality with suggestions
// Global variables
let searchTimeout;
let suggestionsCache = new Map();

document.addEventListener('DOMContentLoaded', function() {    const searchInput = document.getElementById('userSearchInput');
    const suggestions = document.getElementById('userSearchSuggestions');
    const clearBtn = document.getElementById('clearUserSearchBtn');
    
    if (searchInput && suggestions) {
        // Listen for input to show suggestions
        searchInput.addEventListener('input', function() {
            const query = this.value.trim();
            clearTimeout(searchTimeout);
            
            if (query.length >= 2) {
                searchTimeout = setTimeout(() => loadUserSuggestions(query), 300);
            } else {
                hideUserSuggestions();
            }
        });
        
        // Handle Enter key
        searchInput.addEventListener('keydown', function(e) {
            if (e.key === 'Enter') {
                e.preventDefault();
                hideUserSuggestions();
                // Submit the form
                this.closest('form').submit();
            }
        });
        
        // Hide suggestions when input loses focus (with delay for click handling)
        searchInput.addEventListener('blur', function() {
            setTimeout(() => hideUserSuggestions(), 200);
        });
        
        // Show suggestions when input gets focus (if there's a value)
        searchInput.addEventListener('focus', function() {
            const query = this.value.trim();
            if (query.length >= 2 && suggestionsCache.has(query)) {
                displayUserSuggestions(suggestionsCache.get(query));
            }
        });
    }
    
    // Clear button functionality
    if (clearBtn) {
        clearBtn.addEventListener('click', function() {
            searchInput.value = '';
            searchInput.focus();
            hideUserSuggestions();
        });
    }
    
    // Hide suggestions when clicking outside
    document.addEventListener('click', function(e) {
        if (!searchInput.contains(e.target) && !suggestions.contains(e.target)) {
            hideUserSuggestions();
        }
    });
});

function loadUserSuggestions(query) {
    // Check cache first
    if (suggestionsCache.has(query)) {
        displayUserSuggestions(suggestionsCache.get(query));
        return;
    }
    
    const suggestionsList = document.getElementById('userSuggestionsList');
    if (!suggestionsList) return;
    
    // Show loading state
    suggestionsList.innerHTML = `
        <div class="suggestions-loading">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M12 2v4m0 12v4M4.93 4.93l2.83 2.83m8.48 8.48l2.83 2.83M2 12h4m12 0h4M4.93 19.07l2.83-2.83m8.48-8.48l2.83-2.83" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>
            Đang tìm kiếm người dùng...
        </div>
    `;
    showUserSuggestions();
    
    // Fetch suggestions from API
    fetch(`/admin/api/user-suggestions?q=${encodeURIComponent(query)}&limit=5`)
        .then(response => response.json())
        .then(data => {
            // Cache the results
            suggestionsCache.set(query, data);
            displayUserSuggestions(data);
        })
        .catch(error => {
            console.error('Error loading user suggestions:', error);
            suggestionsList.innerHTML = `
                <div class="suggestions-empty">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                        <path d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                    </svg>
                    Không thể tải gợi ý
                </div>
            `;
        });
}

function displayUserSuggestions(suggestions) {
    const suggestionsList = document.getElementById('userSuggestionsList');
    if (!suggestionsList) return;
    
    if (suggestions.length === 0) {
        suggestionsList.innerHTML = `
            <div class="suggestions-empty">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <circle cx="11" cy="11" r="8" stroke="currentColor" stroke-width="2"/>
                    <path d="M21 21l-4.35-4.35" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                </svg>
                Không tìm thấy người dùng phù hợp
            </div>
        `;
        showUserSuggestions();
        return;
    }
    
    const suggestionsHTML = suggestions.map(user => {
        const avatarLetter = user.name ? user.name[0] : user.username[0];
        const displayName = user.name || user.username;
        const roleBadge = user.role ? 
            `<span class="role-badge ${user.role === 'admin' ? 'admin-badge' : ''}">${user.role}</span>` : 
            '<span style="color: #999; font-size: 0.7rem;">Chưa phân quyền</span>';
        
        return `
            <div class="suggestion-item">
                <div class="suggestion-content">
                    <div class="suggestion-title" onclick="navigateToEditUser('${user.id}')">
                        <div class="suggestion-avatar">${avatarLetter}</div>
                        <div class="suggestion-details">
                            <div class="suggestion-name">${displayName}</div>
                            <div class="suggestion-meta">
                                <span class="suggestion-email">
                                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                                        <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                                        <polyline points="22,6 12,13 2,6" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                                    </svg>
                                    ${user.email}
                                </span>
                                <span class="suggestion-role">
                                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                                        <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                                        <circle cx="12" cy="7" r="4" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                                    </svg>
                                    ${roleBadge}
                                </span>
                                ${user.department ? `
                                <span class="suggestion-department">
                                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                                        <path d="M3 21h18M5 21V7l8-4v18M19 21V10l-6-3" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                                        <path d="M9 9v.01M9 12v.01M9 15v.01" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                                    </svg>
                                    ${user.department}
                                </span>
                                ` : ''}
                            </div>
                        </div>
                    </div>
                    <div class="suggestion-actions">
                        <a href="/admin/users/${user.id}/edit" class="suggestion-btn suggestion-detail-btn" title="Chi tiết">
                            <i class="fas fa-eye"></i>
                        </a>
                        <button type="button" class="suggestion-btn suggestion-delete-btn" onclick="event.stopPropagation(); confirmDeleteUserFromSuggestion('${user.id}', '${displayName.replace(/'/g, "\\'")}', '${user.email}');" title="Xóa">
                            <i class="fas fa-trash-alt"></i>
                        </button>
                    </div>
                </div>
            </div>
        `;
    }).join('');
    
    suggestionsList.innerHTML = suggestionsHTML;
    showUserSuggestions();
}

function navigateToEditUser(userId) {
    hideUserSuggestions();
    // Navigate to edit user page
    window.location.href = `/admin/users/${userId}/edit`;
}

function confirmDeleteUserFromSuggestion(userId, userName, userEmail) {
    hideUserSuggestions();
    
    // Show confirmation modal (reuse existing delete modal if available)
    const deleteModal = document.getElementById('deleteUserModal');
    if (deleteModal) {
        // Set user info in modal
        const userNameElement = document.getElementById('deleteUserName');
        const userEmailElement = document.getElementById('deleteUserEmail');
        const userInitialElement = document.getElementById('deleteUserInitial');
        const confirmInput = document.getElementById('deleteConfirmation');
        const confirmBtn = document.getElementById('confirmDeleteBtn');
        
        if (userNameElement) userNameElement.textContent = userName;
        if (userEmailElement) userEmailElement.textContent = userEmail;
        if (userInitialElement) userInitialElement.textContent = userName.charAt(0).toUpperCase();
        
        // Reset confirmation input
        if (confirmInput) {
            confirmInput.value = '';
            confirmBtn.disabled = true;
            confirmBtn.classList.remove('btn-success');
            confirmBtn.classList.add('btn-danger');
        }
        
        // Store userId for delete action
        deleteModal.dataset.currentUserId = userId;
        
        // Show modal using Bootstrap
        const modal = new bootstrap.Modal(deleteModal);
        modal.show();
    } else {
        // Fallback to confirm dialog
        if (confirm(`Bạn có chắc chắn muốn xóa người dùng "${userName}" không?`)) {
            const deleteForm = document.getElementById('deleteUserForm');
            if (deleteForm) {
                deleteForm.action = `/admin/users/${userId}/delete`;
                deleteForm.submit();
            }
        }
    }
}

function selectUserSuggestion(username) {
    const searchInput = document.getElementById('userSearchInput');
    if (searchInput) {
        searchInput.value = username;
        hideUserSuggestions();
        // Submit the form automatically
        searchInput.closest('form').submit();
    }
}

function showUserSuggestions() {
    const suggestions = document.getElementById('userSearchSuggestions');
    if (suggestions) {
        suggestions.style.display = 'block';
    }
}

function hideUserSuggestions() {
    const suggestions = document.getElementById('userSearchSuggestions');
    if (suggestions) {
        suggestions.style.display = 'none';
    }
}

// Clear suggestions cache when needed
function clearUserSuggestionsCache() {
    suggestionsCache.clear();
}

// Update suggestion position on scroll/resize for fixed positioning
window.addEventListener('scroll', () => {
    const suggestions = document.getElementById('userSearchSuggestions');
    if (suggestions && suggestions.style.display === 'block') {
        showUserSuggestions();
    }
});

window.addEventListener('resize', () => {
    const suggestions = document.getElementById('userSearchSuggestions');
    if (suggestions && suggestions.style.display === 'block') {
        showUserSuggestions();
    }
});

// Delete user functionality
document.addEventListener('DOMContentLoaded', function() {
    // Initialize delete user modal if it exists
    const deleteModal = document.getElementById('deleteUserModal');
    if (deleteModal) {
        const deleteModalInstance = new bootstrap.Modal(deleteModal);
        const confirmBtn = document.getElementById('confirmDeleteBtn');
        const confirmInput = document.getElementById('deleteConfirmation');
        const deleteForm = document.getElementById('deleteUserForm');
        let currentUserId = null;
        
        // Handle delete button clicks
        document.querySelectorAll('.delete-user-btn').forEach(btn => {
            btn.addEventListener('click', function() {
                const userId = this.dataset.userId;
                const userName = this.dataset.userName;
                const userEmail = this.dataset.userEmail;
                
                currentUserId = userId;
                
                // Update modal content
                document.getElementById('deleteUserName').textContent = userName;
                document.getElementById('deleteUserEmail').textContent = userEmail;
                document.getElementById('deleteUserInitial').textContent = userName.charAt(0).toUpperCase();
                
                // Reset confirmation input
                confirmInput.value = '';
                confirmBtn.disabled = true;
                confirmBtn.classList.remove('btn-success');
                confirmBtn.classList.add('btn-danger');
                
                // Show modal
                deleteModalInstance.show();
            });
        });
        
        // Handle confirmation input
        confirmInput.addEventListener('input', function() {
            const isValid = this.value.trim().toUpperCase() === 'CÓ';
            confirmBtn.disabled = !isValid;
            
            if (isValid) {
                confirmBtn.classList.remove('btn-danger');
                confirmBtn.classList.add('btn-success');
                confirmBtn.innerHTML = `
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                        <path d="M9 12l2 2 4-4" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                        <circle cx="12" cy="12" r="9" stroke="currentColor" stroke-width="2"/>
                    </svg>
                    Xác nhận xóa
                `;
            } else {
                confirmBtn.classList.remove('btn-success');
                confirmBtn.classList.add('btn-danger');
                confirmBtn.innerHTML = `
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                        <polyline points="3,6 5,6 21,6" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                        <path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M10 11v6M14 11v6" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                        <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                    </svg>
                    Xóa người dùng
                `;
            }
        });
        
        // Handle confirm delete
        confirmBtn.addEventListener('click', function() {
            // Get userId from modal dataset or currentUserId variable
            const userId = currentUserId || deleteModal.dataset.currentUserId;
            
            if (userId && confirmInput.value.trim().toUpperCase() === 'CÓ') {
                // Disable button and show loading
                this.disabled = true;
                this.innerHTML = `
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                        <path d="M12 2v4m0 12v4M4.93 4.93l2.83 2.83m8.48 8.48l2.83 2.83M2 12h4m12 0h4M4.93 19.07l2.83-2.83m8.48-8.48l2.83-2.83" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                    </svg>
                    Đang xóa...
                `;
                
                // Submit delete request
                deleteForm.action = `/admin/users/${userId}/delete`;
                deleteForm.submit();
            }
        });
        
        // Reset modal when closed
        deleteModal.addEventListener('hidden.bs.modal', function() {
            confirmInput.value = '';
            confirmBtn.disabled = true;
            confirmBtn.classList.remove('btn-success');
            confirmBtn.classList.add('btn-danger');
            confirmBtn.innerHTML = `
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <polyline points="3,6 5,6 21,6" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                    <path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M10 11v6M14 11v6" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                    <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                </svg>
                Xóa người dùng
            `;
            currentUserId = null;
            delete deleteModal.dataset.currentUserId;
        });
        
        // Enhanced keyboard support
        confirmInput.addEventListener('keydown', function(e) {
            if (e.key === 'Enter' && this.value.trim().toUpperCase() === 'CÓ') {
                confirmBtn.click();
            }
        });
    }
});