/**
 * Documents Management JavaScript
 * Handles document operations, modals, and notifications
 */

// Global variables
let currentDocumentId = null;
let currentDocumentName = null;

console.log('📄 Documents.js loaded successfully');

/**
 * Initialize documents functionality
 */
function initializeDocuments() {
    console.log('🔧 Initializing documents functionality...');
    
    // Initialize search
    initializeSearch();
    
    // Initialize filters
    initializeFilters();
    
    // Initialize select all functionality
    initializeSelectAll();
    
    console.log('✅ Documents initialization complete');
}

/**
 * Format file size for display
 */
function formatFileSize(bytes) {
    if (!bytes || bytes === 0) return '0 Bytes';
    
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

/**
 * Show document details in modal
 */
function showDocument(id, name, size, type, uploadDate, uploadBy) {
    // Update modal content
    document.getElementById('modalDocumentName').textContent = name;
    document.getElementById('modalDocumentSize').textContent = formatFileSize(size);
    document.getElementById('modalDocumentType').textContent = type;
    document.getElementById('modalDocumentDate').textContent = uploadDate;
    document.getElementById('modalDocumentUploader').textContent = uploadBy;
    
    // Update download and delete links
    const downloadBtn = document.getElementById('downloadDocumentBtn');
    const deleteBtn = document.getElementById('deleteDocumentBtn');
    
    if (downloadBtn) {
        downloadBtn.href = '/download_document/' + id;
    }
    
    if (deleteBtn) {
        deleteBtn.onclick = function() { 
            showDeleteConfirm(id, name); 
        };
    }
    
    // Show modal
    showModal('documentModal');
}

/**
 * Show delete confirmation modal
 */
function showDeleteConfirm(id, name) {
    console.log('🗑️ Showing delete confirmation for:', { id: id, name: name });
    currentDocumentId = id;
    currentDocumentName = name;
    
    // Update modal content
    const nameElement = document.getElementById('documentName');
    if (nameElement) {
        nameElement.textContent = name;
    } else {
        console.error('❌ Element with ID "documentName" not found');
    }
    
    // Close document modal first
    closeModal('documentModal');
    
    // Show delete confirmation modal
    setTimeout(function() {
        console.log('⏰ Timeout completed, showing deleteModal...');
        showModal('deleteModal');
    }, 300);
}

/**
 * Confirm delete action
 */
async function confirmDelete() {
    if (!currentDocumentId) {
        console.error('❌ No document ID available for deletion');
        showNotification('Lỗi: Không xác định được tài liệu cần xóa', 'error');
        return;
    }
    
    console.log('🔥 Confirm delete called for document:', { 
        id: currentDocumentId, 
        name: currentDocumentName 
    });
    
    // Get delete button and show loading state
    const deleteBtn = document.querySelector('#deleteModal .btn-danger');
    const originalText = deleteBtn.innerHTML;
    deleteBtn.disabled = true;
    deleteBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Đang xóa...';
    
    try {
        const url = '/delete/' + currentDocumentId;
        console.log('🌐 Sending DELETE request to:', url);
        
        const response = await fetch(url, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'X-Requested-With': 'XMLHttpRequest'
            }
        });
        
        console.log('📡 Response status:', response.status);
        
        if (!response.ok) {
            throw new Error('HTTP ' + response.status + ': ' + response.statusText);
        }
        
        const result = await response.json();
        console.log('📄 Response data:', result);
        
        if (result.success) {
            // Remove the deleted row from the DOM so client-side checks are accurate
            try {
                removeDocumentRow(currentDocumentId);
            } catch (err) {
                console.warn('Could not remove row from DOM:', err);
            }

            // Close modal
            closeModal('deleteModal');

            // Show success message
            showNotification('Xóa tài liệu thành công!', 'success');
            
            // After deletion, if this page is now empty and it's not the first page,
            // redirect the user to the previous page. Otherwise refresh current page.
            console.log('🔄 Handling post-delete page navigation...');
            setTimeout(function() {
                handlePostDeletionNavigation();
            }, 500); // Short delay to show notification
            
        } else {
            showNotification(result.message || 'Có lỗi xảy ra khi xóa tài liệu', 'error');
        }
        
    } catch (error) {
        console.error('💥 Error deleting document:', error);
        let errorMessage = 'Có lỗi xảy ra khi kết nối với máy chủ';
        
        if (error.message.includes('Failed to fetch')) {
            errorMessage = 'Không thể kết nối với máy chủ. Vui lòng kiểm tra kết nối mạng.';
        } else if (error.message.includes('HTTP 403')) {
            errorMessage = 'Bạn không có quyền xóa tài liệu này.';
        } else if (error.message.includes('HTTP 404')) {
            errorMessage = 'Tài liệu không tồn tại hoặc đã bị xóa.';
        } else if (error.message.includes('HTTP 500')) {
            errorMessage = 'Lỗi máy chủ. Vui lòng thử lại sau.';
        }
        
        showNotification(errorMessage, 'error');
    } finally {
        // Reset button state
        deleteBtn.disabled = false;
        deleteBtn.innerHTML = originalText;
        
        // Clear current document
        currentDocumentId = null;
        currentDocumentName = null;
    }
}

/**
 * Execute delete (called by HTML onclick)
 */
function executeDelete() {
    console.log('⚡ Execute delete called for document ID:', currentDocumentId);
    confirmDelete();
}

/**
 * Notifications
 * Rely on the centralized notification UI from `utils.js` (window.showNotification).
 * documents.js no longer provides a local fallback to keep notifications consistent.
 */

/**
 * Show modal
 */
function showModal(modalId) {
    console.log('🎭 Showing modal:', modalId);
    const modal = document.getElementById(modalId);
    if (modal) {
        console.log('✅ Modal element found:', modal);
        modal.style.display = 'block';
        modal.classList.add('show');
        document.body.style.overflow = 'hidden';
        console.log('✅ Modal should be visible now');
    } else {
        console.error('❌ Modal not found:', modalId);
    }
}

/**
 * Close modal
 */
function closeModal(modalId) {
    console.log('❌ Closing modal:', modalId);
    const modal = document.getElementById(modalId);
    if (modal) {
        modal.style.display = 'none';
        modal.classList.remove('show');
        document.body.style.overflow = '';
    }
}

/**
 * Close delete confirmation modal (used by template onclick handlers)
 */
function closeDeleteModal() {
    console.log('❌ Closing deleteModal');
    closeModal('deleteModal');
    // Clear any pending selection
    currentDocumentId = null;
    currentDocumentName = null;
}

/**
 * Remove document row from table
 */
function removeDocumentRow(documentId) {
    const row = document.querySelector('tr[data-document-id="' + documentId + '"]');
    if (row) {
        row.style.transition = 'opacity 0.3s ease';
        row.style.opacity = '0';
        setTimeout(function() {
            row.remove();
        }, 300);
    }
}

/**
 * Update document count
 */
function updateDocumentCount() {
    const rows = document.querySelectorAll('#documentsTable tbody tr:not(#searchEmptyState)');
    const countElement = document.querySelector('.document-count');
    if (countElement) {
        countElement.textContent = rows.length;
    }
}

/**
 * Initialize search functionality with suggestions
 */
function initializeSearch() {
    const searchInput = document.getElementById('searchInput');
    const clearBtn = document.getElementById('clearSearchBtn');
    const searchBtn = document.getElementById('searchBtn');
    const suggestionsContainer = document.getElementById('searchSuggestions');
    const suggestionsList = document.getElementById('suggestionsList');
    
    let suggestionsTimeout;
    
    // Search suggestions functionality
    function fetchSuggestions(query) {
        if (query.length < 2) {
            hideSuggestions();
            return;
        }

        // Show loading state
        showLoadingSuggestions();

        fetch(`/api/search-suggestions?q=${encodeURIComponent(query)}&limit=5`)
            .then(response => response.json())
            .then(data => {
                if (data.length > 0) {
                    displaySuggestions(data);
                } else {
                    showEmptySuggestions();
                }
            })
            .catch(error => {
                console.error('Error fetching suggestions:', error);
                hideSuggestions();
            });
    }

    function showLoadingSuggestions() {
        suggestionsList.innerHTML = `
            <div class="suggestions-loading">
                <i class="fas fa-spinner fa-spin"></i>
                Đang tìm kiếm...
            </div>
        `;
        suggestionsContainer.style.display = 'block';
    }

    function showEmptySuggestions() {
        suggestionsList.innerHTML = `
            <div class="suggestions-empty">
                <i class="fas fa-search"></i>
                Không tìm thấy kết quả phù hợp
            </div>
        `;
    }

    function displaySuggestions(suggestions) {
        suggestionsList.innerHTML = '';
        
        suggestions.forEach(suggestion => {
            const suggestionItem = document.createElement('div');
            suggestionItem.className = 'suggestion-item';
            
            const statusBadge = suggestion.status === 'public' 
                ? '<span class="status-badge status-public"><i class="fas fa-globe"></i> Công khai</span>'
                : '<span class="status-badge status-private"><i class="fas fa-lock"></i> Riêng tư</span>';
            
            suggestionItem.innerHTML = `
                <div class="suggestion-content">
                    <div class="suggestion-title" onclick="window.location.href='${suggestion.url}'" style="cursor: pointer;">
                        ${suggestion.title}
                    </div>
                    <div class="suggestion-meta">
                        <span class="suggestion-author">
                            <i class="fas fa-user"></i>
                            ${suggestion.author}
                        </span>
                        <span class="suggestion-date">
                            <i class="fas fa-calendar"></i>
                            ${suggestion.date}
                        </span>
                        ${statusBadge}
                    </div>
                    <div class="suggestion-actions">
                        <button class="suggestion-btn suggestion-detail-btn" onclick="window.location.href='${suggestion.url}'; event.stopPropagation();">
                            <i class="fas fa-eye"></i>
                            Chi tiết
                        </button>
                        <button class="suggestion-btn suggestion-delete-btn" onclick="confirmDeleteArticle('${suggestion.id}', '${suggestion.title.replace(/'/g, "\\'")}'); event.stopPropagation();">
                            <i class="fas fa-trash-alt"></i>
                            Xóa
                        </button>
                    </div>
                </div>
            `;
            
            suggestionsList.appendChild(suggestionItem);
        });
        
        suggestionsContainer.style.display = 'block';
    }

    function hideSuggestions() {
        if (suggestionsContainer) {
            suggestionsContainer.style.display = 'none';
        }
    }
    
    // Input event - show suggestions with debounce
    if (searchInput) {
        searchInput.addEventListener('input', function() {
            clearTimeout(suggestionsTimeout);
            const query = this.value.trim();
            
            if (query.length >= 2) {
                suggestionsTimeout = setTimeout(() => {
                    fetchSuggestions(query);
                }, 300);
            } else {
                hideSuggestions();
            }
        });
        
        // Focus event - show suggestions if input has text
        searchInput.addEventListener('focus', function() {
            const query = this.value.trim();
            if (query.length >= 2) {
                fetchSuggestions(query);
            }
        });
    }
    
    // Click outside to hide suggestions
    document.addEventListener('click', function(e) {
        const searchInputWrapper = searchInput.closest('.search-input-wrapper');
        if (searchInputWrapper && !searchInputWrapper.contains(e.target)) {
            hideSuggestions();
        }
    });
    
    // Add click handler for clear button
    if (clearBtn) {
        clearBtn.addEventListener('click', function() {
            console.log('🗑️ Clear search button clicked');
            if (searchInput) {
                searchInput.value = '';
                searchInput.focus();
                hideSuggestions();
                // Only clear the input, don't reload the page
            }
        });
    }
    
    // Add click handler for search button
    if (searchBtn) {
        searchBtn.addEventListener('click', function() {
            console.log('🔍 Search button clicked');
            const searchTerm = searchInput.value.trim();
            if (searchTerm) {
                hideSuggestions();
                // Submit search via URL
                window.location.href = window.location.pathname + '?search=' + encodeURIComponent(searchTerm);
            }
        });
    }
    
    // Add enter key handler for search input
    if (searchInput) {
        searchInput.addEventListener('keypress', function(e) {
            if (e.key === 'Enter') {
                e.preventDefault();
                const searchTerm = searchInput.value.trim();
                if (searchTerm) {
                    hideSuggestions();
                    window.location.href = window.location.pathname + '?search=' + encodeURIComponent(searchTerm);
                }
            }
        });
    }
}

/**
 * Confirm delete article from suggestion
 */
function confirmDeleteArticle(articleId, articleTitle) {
    if (confirm(`Bạn có chắc chắn muốn xóa bài viết "${articleTitle}" không?\n\nBài viết sẽ được chuyển vào thùng rác.`)) {
        deleteArticleById(articleId);
    }
}

/**
 * Delete article by ID
 */
async function deleteArticleById(articleId) {
    console.log('🗑️ Deleting article:', articleId);
    
    try {
        const response = await fetch(`/delete/${articleId}`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'X-Requested-With': 'XMLHttpRequest'
            }
        });
        
        if (response.ok) {
            const result = await response.json();
            if (result.success) {
                showNotification('Đã xóa bài viết thành công', 'success');
                // Reload page after short delay
                setTimeout(() => {
                    window.location.reload();
                }, 1000);
            } else {
                showNotification(result.message || 'Có lỗi xảy ra khi xóa bài viết', 'error');
            }
        } else {
            showNotification('Có lỗi xảy ra khi xóa bài viết', 'error');
        }
    } catch (error) {
        console.error('Error deleting article:', error);
        showNotification('Có lỗi xảy ra khi xóa bài viết', 'error');
    }
}

/**
 * Initialize filter functionality
 */
function initializeFilters() {
    // Filter functionality is handled by backend
    console.log('📊 Filters initialized');
}

/**
 * Initialize select all functionality
 */
function initializeSelectAll() {
    // Try both possible IDs for master checkbox
    const masterCheckbox = document.getElementById('masterCheckbox') || document.getElementById('selectAll');
    if (masterCheckbox) {
        masterCheckbox.addEventListener('change', handleSelectAll);
    }
    
    // Add event listeners to individual checkboxes
    const documentCheckboxes = document.querySelectorAll('.document-checkbox');
    documentCheckboxes.forEach(function(checkbox) {
        checkbox.addEventListener('change', function() {
            console.log('📋 Checkbox changed:', checkbox.value, 'Checked:', checkbox.checked);
            updateSelectedCount();
        });
    });
    
    // Force initial update
    setTimeout(function() {
        updateSelectedCount();
    }, 100);
}

/**
 * Handle select all checkbox (master checkbox)
 */
function handleSelectAll() {
    const masterCheckbox = document.getElementById('masterCheckbox') || document.getElementById('selectAll');
    const documentCheckboxes = document.querySelectorAll('.document-checkbox');
    
    documentCheckboxes.forEach(function(checkbox) {
        checkbox.checked = masterCheckbox.checked;
    });
    
    updateSelectedCount();
    updateBulkActions();
}

/**
 * Toggle all checkboxes (called from HTML onclick)
 */
function toggleAll(masterCheckbox) {
    const documentCheckboxes = document.querySelectorAll('.document-checkbox');
    
    documentCheckboxes.forEach(function(checkbox) {
        checkbox.checked = masterCheckbox.checked;
    });
    
    updateSelectedCount();
    updateBulkActions();
}

/**
 * Select all documents (called from button)
 */
function selectAll() {
    const masterCheckbox = document.getElementById('masterCheckbox') || document.getElementById('selectAll');
    const documentCheckboxes = document.querySelectorAll('.document-checkbox');
    
    if (masterCheckbox) {
        masterCheckbox.checked = true;
    }
    
    documentCheckboxes.forEach(function(checkbox) {
        checkbox.checked = true;
    });
    
    updateSelectedCount();
    updateBulkActions();
}

/**
 * Deselect all documents (called from button)
 */
function deselectAll() {
    const masterCheckbox = document.getElementById('masterCheckbox') || document.getElementById('selectAll');
    const documentCheckboxes = document.querySelectorAll('.document-checkbox');
    
    if (masterCheckbox) {
        masterCheckbox.checked = false;
    }
    
    documentCheckboxes.forEach(function(checkbox) {
        checkbox.checked = false;
    });
    
    updateSelectedCount();
    updateBulkActions();
}

/**
 * Update selected count display
 */
function updateSelectedCount() {
    const selectedCheckboxes = document.querySelectorAll('.document-checkbox:checked');
    const count = selectedCheckboxes.length;
    
    // Update count display
    const countElement = document.getElementById('selectedCount');
    if (countElement) {
        countElement.textContent = count;
        
        // Add animation when count changes
        if (count > 0) {
            countElement.style.animation = 'countPulse 0.3s ease';
            setTimeout(function() {
                countElement.style.animation = '';
            }, 300);
        }
    }
    
    // Update delete button state  
    const deleteBtn = document.getElementById('deleteSelectedBtn');
    if (deleteBtn) {
        deleteBtn.disabled = count === 0;
        
        // Update button text and styling
        const icon = deleteBtn.querySelector('i');
        const countSpan = deleteBtn.querySelector('#selectedCount');
        
        if (count > 0) {
            deleteBtn.classList.remove('btn-outline-danger');
            deleteBtn.classList.add('btn-danger');
            if (icon) icon.className = 'fas fa-fire';
        } else {
            deleteBtn.classList.remove('btn-danger');
            deleteBtn.classList.add('btn-outline-danger');
            if (icon) icon.className = 'fas fa-trash-alt';
        }
        
        if (countSpan) {
            countSpan.textContent = count;
        }
    }
    
    // Update master checkbox state
    const masterCheckbox = document.getElementById('masterCheckbox') || document.getElementById('selectAll');
    const totalCheckboxes = document.querySelectorAll('.document-checkbox');
    
    if (masterCheckbox && totalCheckboxes.length > 0) {
        if (count === 0) {
            masterCheckbox.checked = false;
            masterCheckbox.indeterminate = false;
        } else if (count === totalCheckboxes.length) {
            masterCheckbox.checked = true;
            masterCheckbox.indeterminate = false;
        } else {
            masterCheckbox.checked = false;
            masterCheckbox.indeterminate = true;
        }
    }
    
    updateBulkActions();
}

/**
 * Update bulk actions visibility
 */
function updateBulkActions() {
    const selectedCheckboxes = document.querySelectorAll('.document-checkbox:checked');
    const bulkActions = document.querySelector('.bulk-actions');
    
    if (bulkActions) {
        if (selectedCheckboxes.length > 0) {
            bulkActions.style.display = 'block';
            bulkActions.style.opacity = '1';
        } else {
            bulkActions.style.display = 'block'; // Keep visible but update button states
            bulkActions.style.opacity = '1';
        }
    }
    
    console.log('📊 Bulk actions updated. Selected count:', selectedCheckboxes.length);
}

/**
 * Clear all selections
 */
function clearAllSelections() {
    const masterCheckbox = document.getElementById('masterCheckbox') || document.getElementById('selectAll');
    const documentCheckboxes = document.querySelectorAll('.document-checkbox');
    
    if (masterCheckbox) {
        masterCheckbox.checked = false;
        masterCheckbox.indeterminate = false;
    }
    
    documentCheckboxes.forEach(function(checkbox) {
        checkbox.checked = false;
    });
    
    updateSelectedCount();
    updateBulkActions();
}

/**
 * Delete selected documents
 */
function deleteSelected() {
    const selectedCheckboxes = document.querySelectorAll('.document-checkbox:checked');
    if (selectedCheckboxes.length === 0) {
        showNotification('Vui lòng chọn ít nhất một tài liệu để xóa', 'warning');
        return;
    }
    
    const selectedIds = Array.from(selectedCheckboxes).map(function(cb) { return cb.value; });
    const selectedNames = Array.from(selectedCheckboxes).map(function(cb) {
        const row = cb.closest('tr');
        return row.querySelector('td:nth-child(2)').textContent.trim();
    });
    
    // Show confirmation for multiple documents
    const confirmMessage = 'Bạn có chắc chắn muốn xóa ' + selectedIds.length + ' tài liệu đã chọn không?\n\nDanh sách:\n' + selectedNames.join('\n');
    
    if (confirm(confirmMessage)) {
        deleteMultipleDocuments(selectedIds);
    }
}

/**
 * Delete multiple documents
 */
async function deleteMultipleDocuments(documentIds) {
    console.log('🗑️ Deleting multiple documents:', documentIds);
    
    const results = [];
    let successCount = 0;
    let failCount = 0;
    
    // Show progress
    showNotification('Đang xóa ' + documentIds.length + ' tài liệu...', 'info');
    
    for (let i = 0; i < documentIds.length; i++) {
        const id = documentIds[i];
        try {
            const response = await fetch('/delete/' + id, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-Requested-With': 'XMLHttpRequest'
                }
            });
            
            if (response.ok) {
                const result = await response.json();
                if (result.success) {
                    results.push({ id: id, success: true });
                    successCount++;
                } else {
                    results.push({ id: id, success: false, error: result.message });
                    failCount++;
                }
            } else {
                results.push({ id: id, success: false, error: 'HTTP ' + response.status });
                failCount++;
            }
        } catch (error) {
            console.error('Error deleting document', id, ':', error);
            results.push({ id: id, success: false, error: error.message });
            failCount++;
        }
    }
    
    console.log('📊 Deletion results:', { successCount: successCount, failCount: failCount, results: results });
    
    // Show results and refresh
    if (successCount > 0) {
        showNotification('Đã xóa thành công ' + successCount + ' tài liệu', 'success');
        
        // Clear selections
        clearAllSelections();
        
        // Remove successfully deleted rows from DOM so navigation logic can act on updated state
        results.forEach(function(r) {
            if (r.success) {
                try { removeDocumentRow(r.id); } catch(e) { console.warn('Failed to remove row for', r.id, e); }
            }
        });
        
        // After bulk deletion, handle page navigation if last page is now empty
        console.log('🔄 Handling post-bulk-delete navigation...');
        setTimeout(function() {
            handlePostDeletionNavigation();
        }, 1000);
    }
    
    if (failCount > 0) {
        showNotification('Có ' + failCount + ' tài liệu không thể xóa', 'warning');
        
        // If no successful deletions, just clear selections
        if (successCount === 0) {
            clearAllSelections();
        }
    }
}

// Initialize when DOM is ready
document.addEventListener('DOMContentLoaded', function() {
    console.log('🚀 DOM Content Loaded - Initializing documents...');
    initializeDocuments();
    
    // Test checkbox functionality
    setTimeout(function() {
        console.log('🧪 Testing checkbox functionality...');
        const masterCheckbox = document.getElementById('masterCheckbox');
        const documentCheckboxes = document.querySelectorAll('.document-checkbox');
        const bulkActions = document.querySelector('.bulk-actions');
        
        console.log('Master checkbox found:', !!masterCheckbox);
        console.log('Document checkboxes found:', documentCheckboxes.length);
        console.log('Bulk actions found:', !!bulkActions);
        
        if (bulkActions) {
            bulkActions.style.display = 'block';
            console.log('✅ Bulk actions made visible');
        }
    }, 500);
});

// Initialize immediately if DOM is already loaded
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initializeDocuments);
} else {
    console.log('🚀 DOM Already Loaded - Initializing documents...');
    initializeDocuments();
}

/**
 * Get current page number from query string (defaults to 1)
 */
function getCurrentPage() {
    const params = new URLSearchParams(window.location.search);
    const page = parseInt(params.get('page')) || 1;
    return page;
}

/**
 * Redirect to a specific page while preserving other query params
 */
function redirectToPage(page) {
    const params = new URLSearchParams(window.location.search);
    if (page <= 1) {
        params.delete('page');
    } else {
        params.set('page', page);
    }

    const base = window.location.pathname;
    const query = params.toString();
    const url = base + (query ? ('?' + query) : '');
    window.location.href = url;
}

/**
 * After deletion, if the current page has no more document rows and page>1,
 * redirect to previous page; otherwise refresh current page.
 */
function handlePostDeletionNavigation() {
    // Count visible document rows (exclude search empty state)
    const visibleRows = Array.from(document.querySelectorAll('#documentsTable tbody tr')).filter(function(row) {
        return row.id !== 'searchEmptyState' && row.style.display !== 'none';
    });

    const currentPage = getCurrentPage();
    console.log('➡️ Post-deletion check: visibleRows=', visibleRows.length, 'currentPage=', currentPage);

    if (visibleRows.length === 0 && currentPage > 1) {
        // go back one page
        console.log('⬅️ No rows on current page and page>1 — redirecting to previous page');
        redirectToPage(currentPage - 1);
    } else {
        // refresh current page
        console.log('🔁 Refreshing current page');
        window.location.href = window.location.pathname + window.location.search;
    }
}

/**
 * Toggle documents list for mobile cards
 */
function toggleDocumentsList(button) {
    const articleId = button.getAttribute('data-article-id');
    const documentsList = button.closest('.mobile-documents-list');
    const documentsContainer = documentsList.querySelector('.mobile-documents-container');
    const allItems = documentsContainer.querySelectorAll('.mobile-document-item');
    const toggleText = button.querySelector('.toggle-text');
    const icon = button.querySelector('i');
    
    // Check if currently expanded
    const isExpanded = button.classList.contains('expanded');
    
    // Get items that should be hidden (index > 2, because 0-based index means items 3+)
    const itemsToToggle = Array.from(allItems).slice(3);
    const hiddenCount = itemsToToggle.length;
    
    if (isExpanded) {
        // Collapse - hide items beyond index 2 (items 4+)
        itemsToToggle.forEach(item => {
            item.classList.add('mobile-document-hidden');
        });
        button.classList.remove('expanded');
        icon.classList.remove('fa-chevron-up');
        icon.classList.add('fa-chevron-down');
        toggleText.textContent = `Xem thêm ${hiddenCount} file`;
    } else {
        // Expand - show all items
        itemsToToggle.forEach(item => {
            item.classList.remove('mobile-document-hidden');
        });
        button.classList.add('expanded');
        icon.classList.remove('fa-chevron-down');
        icon.classList.add('fa-chevron-up');
        toggleText.textContent = 'Thu gọn';
    }
}