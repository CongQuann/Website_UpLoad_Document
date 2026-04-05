// Consolidated scripts extracted from base.html
// Responsibilities:
// - Render flash messages via window.showNotification
// - Auto-hide bootstrap alerts and add close buttons
// - Enhanced header scroll behavior and dropdown animations
// - Logout guard for unsaved changes
// - Notification dropdown polling and UI (only activates if DOM elements exist)

(function () {
    'use strict';

    document.addEventListener('DOMContentLoaded', function () {
        // --- Flash messages ---
        try {
            const flashData = document.getElementById('flash-messages-data');
            if (flashData) {
                const messages = JSON.parse(flashData.textContent);
                messages.forEach(function (item, index) {
                    let notificationType = item.category;
                    if (notificationType === 'error') notificationType = 'error';
                    else if (notificationType === 'success') notificationType = 'success';
                    else if (notificationType === 'warning') notificationType = 'warning';
                    else notificationType = 'info';

                    setTimeout(function () {
                        if (typeof window.showNotification === 'function') {
                            window.showNotification(item.message, notificationType, 7000);
                        }
                    }, 200 + index * 500);
                });
            }
        } catch (e) {
            console.error('Error parsing flash messages:', e);
        }

        // --- Auto-hide alerts and header behavior ---
        (function () {
            const alerts = document.querySelectorAll('.alert, .alert-success, .alert-danger, .alert-warning, .alert-info');
            alerts.forEach(function (alert) {
                if (!alert.textContent.trim()) return;
                if (!alert.querySelector('.btn-close, button[onclick*="display="]')) {
                    const closeBtn = document.createElement('button');
                    closeBtn.innerHTML = '&times;';
                    closeBtn.className = 'btn-close';
                    closeBtn.style.cssText = '\n position: absolute;\n top: 8px;\n right: 15px;\n background: none;\n border: none;\n font-size: 20px;\n cursor: pointer;\n color: inherit;\n opacity: 0.7;\n';
                    closeBtn.onclick = function () { hideAlert(alert); };
                    alert.style.position = 'relative';
                    alert.appendChild(closeBtn);
                }
                setTimeout(function () { hideAlert(alert); }, 2000);
            });

            function hideAlert(alert) {
                if (alert && alert.parentNode) {
                    alert.style.transition = 'opacity 0.3s ease, transform 0.3s ease';
                    alert.style.opacity = '0';
                    alert.style.transform = 'translateY(-10px)';
                    setTimeout(function () { if (alert.parentNode) alert.style.display = 'none'; }, 300);
                }
            }

            // Header scroll effects
            const header = document.querySelector('header');
            const navbar = document.querySelector('.navbar-modern');
            let lastScrollTop = 0;
            let scrollTimer = null;
            let isScrolling = false;

            function handleScroll() {
                const scrollTop = window.pageYOffset || document.documentElement.scrollTop;
                if (scrollTop > 50) navbar && navbar.classList.add('scrolled'); else navbar && navbar.classList.remove('scrolled');
                if (scrollTop > lastScrollTop && scrollTop > 100) {
                    header && header.classList.add('hidden');
                    header && header.classList.remove('visible');
                    isScrolling = true;
                } else if (scrollTop < lastScrollTop || scrollTop <= 100) {
                    header && header.classList.remove('hidden');
                    header && header.classList.add('visible');
                    isScrolling = true;
                }
                lastScrollTop = scrollTop <= 0 ? 0 : scrollTop;
                if (scrollTimer) clearTimeout(scrollTimer);
                scrollTimer = setTimeout(function () {
                    if (isScrolling) {
                        header && header.classList.remove('hidden');
                        header && header.classList.add('visible');
                        isScrolling = false;
                    }
                }, 150);
            }

            let ticking = false;
            window.addEventListener('scroll', function () {
                if (!ticking) {
                    requestAnimationFrame(function () { handleScroll(); ticking = false; });
                    ticking = true;
                }
            });

            // Activate nav link
            const currentLocation = window.location.pathname;
            const navLinks = document.querySelectorAll('.nav-modern-link');
            navLinks.forEach(function (link) { if (link.getAttribute('href') === currentLocation) link.classList.add('active'); });

            // Dropdown animations
            const dropdownToggles = document.querySelectorAll('[data-bs-toggle="dropdown"]');
            dropdownToggles.forEach(function (toggle) {
                toggle.addEventListener('shown.bs.dropdown', function () {
                    const menu = this.nextElementSibling; if (menu) menu.style.animation = 'dropdownFadeIn 0.3s cubic-bezier(0.4, 0, 0.2, 1)';
                });
            });
        })();

        // --- Logout guard ---
        (function () {
            const logoutLink = document.querySelector('.logout-item');
            if (!logoutLink) return;
            logoutLink.addEventListener('click', function (e) {
                if (typeof window.hasUnsavedChanges === 'function' && window.hasUnsavedChanges()) {
                    e.preventDefault();
                    const logoutUrl = this.href;
                    if (typeof window.showUnsavedChangesModal === 'function') {
                        window.showUnsavedChangesModal(function () {
                            if (typeof window.clearUnsavedChanges === 'function') window.clearUnsavedChanges();
                            window.location.href = logoutUrl;
                        });
                    } else {
                        const result = confirm('Bạn có thông tin thay đổi chưa được lưu. Bạn có muốn đăng xuất không?\n\nCác thay đổi sẽ bị mất nếu bạn đăng xuất.');
                        if (result) {
                            if (typeof window.clearUnsavedChanges === 'function') window.clearUnsavedChanges();
                            window.location.href = logoutUrl;
                        }
                    }
                    return false;
                }
            });
        })();

        // --- Notification system (DOM-driven, safe to include always) ---
        (function () {
            const notificationMenu = document.getElementById('notificationMenu');
            if (!notificationMenu) return; // Nothing to do on pages without notifications

            let notificationInterval;
            let currentTab = 'unread';
            const notificationBadge = document.getElementById('notificationBadge');
            const notificationList = document.getElementById('notificationList');
            const markAllReadBtn = document.getElementById('markAllReadBtn');
            const unreadCountEl = document.getElementById('unreadCount');
            const readCountEl = document.getElementById('readCount');
            const viewAllBtn = document.getElementById('viewAllNotificationsBtn');
            let allNotifications = [];
            let showAllNotifications = false;
            const NOTIFICATION_LIMIT = 6;

            initializeNotifications();

            function initializeNotifications() {
                fetchNotifications();
                notificationInterval = setInterval(fetchNotifications, 30000);
                if (markAllReadBtn) markAllReadBtn.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); markAllNotificationsAsRead(); });
                if (viewAllBtn) viewAllBtn.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); toggleViewAll(); });
                setupTabButtons();
                setupDropdownContentProtection();
            }

            function setupDropdownContentProtection() {
                if (notificationMenu) {
                    notificationMenu.addEventListener('click', function (e) {
                        const target = e.target;
                        if (target.closest('.notification-tabs') || target.closest('.notification-list-container') || target.closest('.dropdown-footer')) {
                            e.stopPropagation();
                        }
                    });
                }
            }

            function setupTabButtons() {
                const tabButtons = document.querySelectorAll('.notification-tab-btn');
                tabButtons.forEach(btn => btn.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); switchTab(this.dataset.tab); }));
            }

            function switchTab(tabName) {
                currentTab = tabName;
                document.querySelectorAll('.notification-tab-btn').forEach(btn => btn.classList.remove('active'));
                const sel = document.querySelector(`[data-tab="${tabName}"]`);
                if (sel) sel.classList.add('active');
                if (markAllReadBtn) markAllReadBtn.style.display = (tabName === 'unread' && parseInt(unreadCountEl.textContent) > 0) ? 'inline-flex' : 'none';
                updateNotificationDisplay();
            }

            async function fetchNotifications() {
                try {
                    const response = await fetch('/api/notifications', { method: 'GET', headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest' }, credentials: 'same-origin' });
                    if (response.ok) {
                        const data = await response.json();
                        allNotifications = data.notifications || [];
                        updateNotificationUI(allNotifications);
                    } else console.error('Failed to fetch notifications:', response.status);
                } catch (error) { console.error('Error fetching notifications:', error); }
            }

            function updateNotificationUI(notifications) {
                const hiddenIds = getHiddenNotifications();
                const visibleNotifications = notifications.filter(n => !hiddenIds.includes(n.send_id));
                const unreadCount = visibleNotifications.filter(n => !n.is_read).length;
                const readCount = visibleNotifications.filter(n => n.is_read).length;
                if (unreadCount > 0) { notificationBadge.textContent = unreadCount > 99 ? '99+' : unreadCount; notificationBadge.style.display = 'flex'; } else { notificationBadge.style.display = 'none'; }
                if (unreadCountEl) unreadCountEl.textContent = unreadCount;
                if (readCountEl) readCountEl.textContent = readCount;
                if (markAllReadBtn) markAllReadBtn.style.display = (currentTab === 'unread' && unreadCount > 0) ? 'inline-flex' : 'none';
                updateNotificationDisplay();
            }

            function updateNotificationDisplay() {
                const hiddenIds = getHiddenNotifications();
                const visibleNotifications = allNotifications.filter(n => !hiddenIds.includes(n.send_id));
                const filteredNotifications = currentTab === 'unread' ? visibleNotifications.filter(n => !n.is_read) : visibleNotifications.filter(n => n.is_read);
                
                if (filteredNotifications.length === 0) {
                    const emptyMessage = currentTab === 'unread' ? 'Không có thông báo chưa đọc' : 'Không có thông báo đã đọc';
                    notificationList.innerHTML = `\n <div class="notification-empty">\n <i class="fas fa-bell-slash"></i>\n <p>${emptyMessage}</p>\n </div>\n `;
                    if (viewAllBtn) viewAllBtn.style.display = 'none';
                } else {
                    const displayLimit = showAllNotifications ? filteredNotifications.length : NOTIFICATION_LIMIT;
                    const displayNotifications = filteredNotifications.slice(0, displayLimit);
                    const hasMore = filteredNotifications.length > NOTIFICATION_LIMIT;
                    
                    if (viewAllBtn) {
                        viewAllBtn.style.display = hasMore ? 'block' : 'none';
                        const textSpan = viewAllBtn.querySelector('.view-all-text');
                        const icon = viewAllBtn.querySelector('i');
                        if (textSpan && icon) {
                            if (showAllNotifications) {
                                textSpan.textContent = 'Thu gọn';
                                icon.className = 'fas fa-eye-slash';
                            } else {
                                textSpan.textContent = `Xem tất cả thông báo (${filteredNotifications.length})`;
                                icon.className = 'fas fa-eye';
                            }
                        }
                    }
                    
                    const notificationItems = displayNotifications.map(notification => {
                        const timeAgo = getTimeAgo(new Date(notification.date.replace(/(\d{2})\/(\d{2})\/(\d{4}) (\d{2}):(\d{2})/, '$3-$2-$1T$4:$5:00')));
                        const isUnread = !notification.is_read;
                        const articleStatus = notification.article ? notification.article.status : null;
                        const articleTitle = notification.article ? notification.article.title : null;

                        let itemHtml = `\n <li class="notification-item ${isUnread ? 'unread' : 'read'}" data-id="${notification.send_id}" data-article-url="${notification.article ? notification.article.url : ''}" data-article-status="${articleStatus || ''}" data-article-title="${articleTitle ? escapeHtml(articleTitle) : ''}">\n <div class="notification-content">\n ${escapeHtml(notification.content)}\n </div>\n <div class="notification-time">\n <i class="fas fa-clock"></i> ${timeAgo}\n </div>\n <div class="notification-actions">\n`;
                        if (isUnread) {
                            itemHtml += `\n <button class="btn btn-sm btn-outline-secondary mark-read-btn" data-id="${notification.send_id}" title="Đánh dấu đã đọc">\n <i class="fas fa-check"></i>\n </button>\n`;
                        }
                        itemHtml += `\n <button class="btn btn-sm btn-outline-danger hide-notification-btn" data-id="${notification.send_id}" title="Ẩn thông báo">\n <i class="fas fa-times"></i>\n </button>\n </div>\n`;
                        itemHtml += '</li>';
                        return itemHtml;
                    }).join('');
                    notificationList.innerHTML = notificationItems;

                    document.querySelectorAll('.notification-item').forEach(item => {
                        item.addEventListener('click', function (e) {
                            e.stopPropagation();
                            if (e.target.closest('.mark-read-btn') || e.target.closest('.hide-notification-btn')) return;
                            const notificationId = this.dataset.id;
                            const articleUrl = this.dataset.articleUrl;
                            if (this.classList.contains('unread')) markNotificationAsRead(notificationId);
                            const artStatus = this.dataset.articleStatus;
                            const artTitleAttr = this.dataset.articleTitle;
                            if (articleUrl && (!artStatus || artStatus.toLowerCase() !== 'deleted')) { window.location.href = articleUrl; return; }
                            let title = null;
                            if (artTitleAttr) title = artTitleAttr;
                            else {
                                const contentEl = this.querySelector('.notification-content');
                                const rawContent = contentEl ? contentEl.textContent || '' : '';
                                let titleMatch = rawContent.match(/'([^']+)'/);
                                if (titleMatch && titleMatch[1]) title = titleMatch[1].trim();
                                else {
                                    const parenMatch = rawContent.match(/\(([^)]+)\)/);
                                    if (parenMatch && parenMatch[1]) title = parenMatch[1].trim();
                                }
                            }
                            const message = title ? `Bài viết '${title}' đã bị xóa` : 'Bài viết này đã bị xóa';
                            if (typeof window.showNotification === 'function') window.showNotification(message, 'info', 5000); else alert(message);
                        });
                    });

                    document.querySelectorAll('.mark-read-btn').forEach(btn => btn.addEventListener('click', function (e) { e.stopPropagation(); const notificationId = this.dataset.id; markNotificationAsRead(notificationId); }));
                    document.querySelectorAll('.hide-notification-btn').forEach(btn => btn.addEventListener('click', function (e) { e.stopPropagation(); const notificationId = this.dataset.id; hideNotification(notificationId); }));
                }
            }
            
            function toggleViewAll() {
                showAllNotifications = !showAllNotifications;
                updateNotificationDisplay();
            }
            
            function getHiddenNotifications() {
                try {
                    const hidden = localStorage.getItem('hiddenNotifications');
                    return hidden ? JSON.parse(hidden) : [];
                } catch (e) {
                    console.error('Error reading hidden notifications:', e);
                    return [];
                }
            }
            
            function saveHiddenNotifications(hiddenIds) {
                try {
                    localStorage.setItem('hiddenNotifications', JSON.stringify(hiddenIds));
                } catch (e) {
                    console.error('Error saving hidden notifications:', e);
                }
            }
            
            function hideNotification(notificationId) {
                const hiddenIds = getHiddenNotifications();
                if (!hiddenIds.includes(notificationId)) {
                    hiddenIds.push(notificationId);
                    saveHiddenNotifications(hiddenIds);
                    updateNotificationUI(allNotifications);
                }
            }

            async function markNotificationAsRead(notificationId) {
                try {
                    const response = await fetch(`/api/notifications/${notificationId}/read`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest' }, credentials: 'same-origin' });
                    if (response.ok) {
                        const notification = allNotifications.find(n => n.send_id === notificationId);
                        if (notification) notification.is_read = true;
                        updateNotificationUI(allNotifications);
                    } else console.error('Failed to mark notification as read:', response.status);
                } catch (error) { console.error('Error marking notification as read:', error); }
            }

            async function markAllNotificationsAsRead() {
                try {
                    const response = await fetch('/api/notifications/mark-all-read', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest' }, credentials: 'same-origin' });
                    if (response.ok) { allNotifications.forEach(n => n.is_read = true); updateNotificationUI(allNotifications); }
                    else console.error('Failed to mark all notifications as read:', response.status);
                } catch (error) { console.error('Error marking all notifications as read:', error); }
            }

            function getTimeAgo(date) {
                const now = new Date();
                const diffInSeconds = Math.floor((now - date) / 1000);
                if (diffInSeconds < 60) return 'Vừa xong';
                if (diffInSeconds < 3600) return `${Math.floor(diffInSeconds / 60)} phút trước`;
                if (diffInSeconds < 86400) return `${Math.floor(diffInSeconds / 3600)} giờ trước`;
                if (diffInSeconds < 604800) return `${Math.floor(diffInSeconds / 86400)} ngày trước`;
                return date.toLocaleDateString('vi-VN');
            }

            function escapeHtml(text) { const div = document.createElement('div'); div.textContent = text; return div.innerHTML; }

            window.addEventListener('beforeunload', function () { if (notificationInterval) clearInterval(notificationInterval); });
        })();
    });
})();
