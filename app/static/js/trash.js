(function() {
    'use strict';
    
    // Prevent multiple event listeners
    let trashEventListenersAttached = false;

    document.addEventListener('DOMContentLoaded', function() {
        if (trashEventListenersAttached) {
            return; // Prevent duplicate event listeners
        }
        
        trashEventListenersAttached = true;
    
        // Restore button handlers
        const restoreBtns = document.querySelectorAll('.restore-btn');
        restoreBtns.forEach(function(btn) {
            // Remove any existing event listeners first
            btn.replaceWith(btn.cloneNode(true));
        });
        
        // Re-attach event listeners to cloned buttons
        document.querySelectorAll('.restore-btn').forEach(function(btn) {
            btn.addEventListener('click', function(e) {
                e.preventDefault();
                e.stopPropagation();
                
                const articleId = this.getAttribute('data-article-id');
                const articleTitle = this.getAttribute('data-article-title');
                const originalButton = this;
                
                // Save original state
                const originalHTML = this.innerHTML;
                
                // Disable button to prevent double clicks
                this.disabled = true;
                this.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Đang khôi phục...';
                
                if (confirm(`Bạn có chắc muốn khôi phục bài viết "${articleTitle}" không?`)) {
                    const form = document.getElementById('restoreForm');
                    form.action = `/article/restore/${articleId}`;
                    form.submit();
                } else {
                    // Re-enable button if user cancels
                    this.disabled = false;
                    this.innerHTML = originalHTML;
                }
            });
        });

        // Delete button handlers
        const deleteBtns = document.querySelectorAll('.delete-btn');
        deleteBtns.forEach(function(btn) {
            // Remove any existing event listeners first
            btn.replaceWith(btn.cloneNode(true));
        });
        
        // Re-attach event listeners to cloned buttons
        document.querySelectorAll('.delete-btn').forEach(function(btn) {
            btn.addEventListener('click', function(e) {
                e.preventDefault();
                e.stopPropagation();
                
                const articleId = this.getAttribute('data-article-id');
                const articleTitle = this.getAttribute('data-article-title');
                const originalButton = this;
                
                // Save original state
                const originalHTML = this.innerHTML;
                
                // Disable button to prevent double clicks
                this.disabled = true;
                this.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Đang xóa...';
                
                if (confirm(`CẢNH BÁO: Hành động này sẽ xóa vĩnh viễn bài viết "${articleTitle}" và không thể khôi phục! Bạn có chắc chắn?`)) {
                    const form = document.getElementById('deleteForm');
                    form.action = `/article/permanent_delete/${articleId}`;
                    form.submit();
                } else {
                    // Re-enable button if user cancels
                    this.disabled = false;
                    this.innerHTML = originalHTML;
                }
            });
        });
        
        // Initialize search and filter
        setupSearchAndFilter();
    });

    // Also prevent double form submissions
    document.addEventListener('submit', function(e) {
        const form = e.target;
        if (form.id === 'restoreForm' || form.id === 'deleteForm') {
            // Disable all buttons after form submission
            document.querySelectorAll('.restore-btn, .delete-btn').forEach(btn => {
                btn.disabled = true;
            });
        }
    });

    // Search and filter functionality
    let searchTimeout;
    let suggestionsTimeout;

    function setupSearchAndFilter() {
        const searchInput = document.getElementById('trashSearchInput');
        const authorFilter = document.getElementById('authorFilter');
        const statusFilter = document.getElementById('statusFilter');
        const clearFiltersBtn = document.getElementById('clearFilters');
        const searchBtn = document.getElementById('trashSearchBtn');
        const clearBtn = document.getElementById('clearTrashSearchBtn');
        const suggestionsContainer = document.getElementById('trashSearchSuggestions');
        const suggestionsList = document.getElementById('trashSuggestionsList');

        if (!searchInput || !authorFilter || !statusFilter) return;

        // Remove duplicate options from author filter
        const authorOptions = new Set();
        Array.from(authorFilter.options).forEach(option => {
            if (option.value && authorOptions.has(option.value)) {
                option.remove();
            } else if (option.value) {
                authorOptions.add(option.value);
            }
        });

        function applyFilters() {
            const searchTerm = searchInput.value.trim();
            const selectedAuthor = authorFilter.value;
            const selectedStatus = statusFilter.value;

            // Build URL with filters
            const params = new URLSearchParams();
            if (searchTerm) params.set('search', searchTerm);
            if (selectedAuthor) params.set('author', selectedAuthor);
            if (selectedStatus) params.set('status', selectedStatus);
            
            // Always start from page 1 when applying filters
            params.set('page', '1');

            // Redirect to new URL with filters
            window.location.href = `${window.location.pathname}?${params.toString()}`;
        }

        // Search suggestions functionality
        function fetchSuggestions(query) {
            if (query.length < 2) {
                hideSuggestions();
                return;
            }

            // Show loading state
            showLoadingSuggestions();

            fetch(`/api/trash-search-suggestions?q=${encodeURIComponent(query)}&limit=5`)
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
                    <i class="fas fa-spinner"></i>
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
                suggestionItem.className = 'trash-suggestion-item';
                
                suggestionItem.innerHTML = `
                    <div class="trash-suggestion-content">
                        <div class="trash-suggestion-title" onclick="selectSuggestion('${suggestion.title}')" style="cursor: pointer;">${suggestion.title}</div>
                        ${suggestion.description ? `<div class="trash-suggestion-description">${suggestion.description}</div>` : ''}
                        <div class="trash-suggestion-meta">
                            <div class="trash-suggestion-author">
                                <i class="fas fa-user"></i>
                                ${suggestion.author}
                            </div>
                            <div class="trash-suggestion-date">
                                <i class="fas fa-calendar"></i>
                                ${suggestion.date_deleted}
                            </div>
                            <div class="trash-suggestion-files">
                                <i class="fas fa-paperclip"></i>
                                ${suggestion.files_count} files
                            </div>
                            <div class="trash-suggestion-status">
                                ${suggestion.is_expired ? 
                                    '<span class="trash-expired-badge"><i class="fas fa-exclamation-triangle"></i> Hết hạn</span>' : 
                                    `<span class="trash-active-badge"><i class="fas fa-hourglass-half"></i> ${suggestion.days_left} ngày</span>`
                                }
                            </div>
                        </div>
                        <div class="trash-suggestion-actions">
                            ${suggestion.can_restore ? 
                                `<button class="trash-suggestion-btn trash-restore-btn" onclick="restoreArticleDirect('${suggestion.id}', '${suggestion.title}')">
                                    <i class="fas fa-undo"></i> Khôi phục
                                </button>` : 
                                `<button class="trash-suggestion-btn trash-restore-btn" disabled>
                                    <i class="fas fa-undo"></i> Không thể khôi phục
                                </button>`
                            }
                            <button class="trash-suggestion-btn trash-delete-btn" onclick="deleteArticleDirect('${suggestion.id}', '${suggestion.title}')">
                                <i class="fas fa-trash-alt"></i> Xóa vĩnh viễn
                            </button>
                        </div>
                    </div>
                `;
                
                suggestionsList.appendChild(suggestionItem);
            });
            
            suggestionsContainer.style.display = 'block';
        }

        // Function to select suggestion and fill search input
        window.selectSuggestion = function(title) {
            searchInput.value = title;
            hideSuggestions();
            // Trigger suggestions again with the selected title
            fetchSuggestions(title);
        };

        function hideSuggestions() {
            suggestionsContainer.style.display = 'none';
        }

        // Search input with debounce and suggestions
        searchInput.addEventListener('input', function() {
            const query = this.value.trim();
            
            // Clear existing timeouts
            clearTimeout(searchTimeout);
            clearTimeout(suggestionsTimeout);
            
            // Show suggestions with shorter delay
            if (query.length >= 2) {
                suggestionsTimeout = setTimeout(() => {
                    fetchSuggestions(query);
                }, 300);
            } else {
                hideSuggestions();
            }
            
            // Remove auto-submit functionality - only show suggestions
        });

        // Hide suggestions when clicking outside
        document.addEventListener('click', function(e) {
            if (!searchInput.contains(e.target) && !suggestionsContainer.contains(e.target)) {
                hideSuggestions();
            }
        });

        // Search input focus - show suggestions if there's a query
        searchInput.addEventListener('focus', function() {
            const query = this.value.trim();
            if (query.length >= 2) {
                fetchSuggestions(query);
            }
        });

        // Search button click - apply filters to list
        if (searchBtn) {
            searchBtn.addEventListener('click', function(e) {
                e.preventDefault();
                hideSuggestions();
                applyFilters();
            });
        }

        // Clear button click - only clear input, no reload
        if (clearBtn) {
            clearBtn.addEventListener('click', function() {
                searchInput.value = '';
                searchInput.focus();
                hideSuggestions();
            });
        }

        // Enter key on search input - apply filters to list
        searchInput.addEventListener('keypress', function(e) {
            if (e.key === 'Enter') {
                e.preventDefault();
                hideSuggestions();
                applyFilters();
            }
        });

        // Escape key to hide suggestions
        searchInput.addEventListener('keydown', function(e) {
            if (e.key === 'Escape') {
                hideSuggestions();
            }
        });

        // Filter selects - only apply when actually changed
        authorFilter.addEventListener('change', function() {
            hideSuggestions();
            applyFilters();
        });
        
        statusFilter.addEventListener('change', function() {
            hideSuggestions();
            applyFilters();
        });

        // Clear filters button
        clearFiltersBtn.addEventListener('click', function() {
            hideSuggestions();
            clearAllFilters();
        });

        // Global clear function
        window.clearAllFilters = function() {
            // Redirect to base URL without any parameters
            window.location.href = window.location.pathname;
        };
    }

    // Direct action functions for suggestion items
    window.restoreArticleDirect = function(articleId, articleTitle) {
        if (confirm(`Bạn có chắc muốn khôi phục bài viết "${articleTitle}" không?`)) {
            const form = document.getElementById('restoreForm');
            form.action = `/article/restore/${articleId}`;
            form.submit();
        }
    };

    window.deleteArticleDirect = function(articleId, articleTitle) {
        if (confirm(`CẢNH BÁO: Hành động này sẽ xóa vĩnh viễn bài viết "${articleTitle}" và không thể khôi phục! Bạn có chắc chắn?`)) {
            const form = document.getElementById('deleteForm');
            form.action = `/article/permanent_delete/${articleId}`;
            form.submit();
        }
    };

    // Toggle documents list for mobile view
    window.toggleTrashDocumentsList = function(button) {
        const articleId = button.dataset.articleId;
        const container = document.querySelector(`.mobile-documents-list[data-article-id="${articleId}"]`);
        
        if (!container) return;
        
        const hiddenItems = container.querySelectorAll('.mobile-document-hidden');
        const toggleText = button.querySelector('.toggle-text');
        const icon = button.querySelector('i');
        
        if (hiddenItems.length > 0) {
            // Show hidden items
            hiddenItems.forEach(item => {
                item.classList.remove('mobile-document-hidden');
            });
            
            // Update button
            button.classList.add('expanded');
            if (toggleText) {
                toggleText.textContent = 'Thu gọn';
            }
        } else {
            // Hide items after index 2 (show only first 3)
            const allItems = container.querySelectorAll('.mobile-document-item');
            allItems.forEach((item, index) => {
                if (index > 2) {
                    item.classList.add('mobile-document-hidden');
                }
            });
            
            // Update button
            button.classList.remove('expanded');
            if (toggleText) {
                const totalFiles = allItems.length;
                const hiddenCount = totalFiles - 3;
                toggleText.textContent = `Xem thêm ${hiddenCount} file`;
            }
        }
    };

    // Toggle documents list for desktop table view
    window.toggleDesktopTrashDocumentsList = function(button) {
        const articleId = button.dataset.articleId;
        const container = document.querySelector(`.desktop-documents-list[data-article-id="${articleId}"]`);
        
        if (!container) return;
        
        const hiddenItems = container.querySelectorAll('.desktop-document-hidden');
        const toggleText = button.querySelector('.toggle-text');
        
        if (hiddenItems.length > 0) {
            // Show hidden items
            hiddenItems.forEach(item => {
                item.classList.remove('desktop-document-hidden');
            });
            
            // Update button
            button.classList.add('expanded');
        } else {
            // Hide items after index 1 (show only first 2)
            const allItems = container.querySelectorAll('.desktop-document-item');
            allItems.forEach((item, index) => {
                if (index > 1) {
                    item.classList.add('desktop-document-hidden');
                }
            });
            
            // Update button
            button.classList.remove('expanded');
            if (toggleText) {
                const totalFiles = allItems.length;
                const hiddenCount = totalFiles - 2;
                toggleText.textContent = `+${hiddenCount}`;
            }
        }
    };

})(); // End IIFE
