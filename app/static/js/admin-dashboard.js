// Admin Dashboard JavaScript
// Global variables for charts
let uploadTrendChartInstance = null;
let departmentChartInstance = null;
let branchChartInstance = null;

document.addEventListener('DOMContentLoaded', function() {
    // Initialize dashboard
    initializeDashboard();
    
    // Update current time
    updateCurrentTime();
    setInterval(updateCurrentTime, 1000);
    
    // Initialize charts
    initializeCharts();
    
    // Add smooth animations
    addAnimations();
    
    // Debug data
    try {
        const debugElement = document.getElementById('debugData');
        if (debugElement) {
            const debugData = JSON.parse(debugElement.textContent);        }
    } catch (error) {
        console.error('Error reading debug data:', error);
    }
});

// Initialize dashboard functionality
function initializeDashboard() {    // Add hover effects to stat cards
    const statCards = document.querySelectorAll('.stat-card');
    statCards.forEach(card => {
        card.addEventListener('mouseenter', function() {
            this.style.transform = 'translateY(-5px) scale(1.02)';
        });
        
        card.addEventListener('mouseleave', function() {
            this.style.transform = 'translateY(0) scale(1)';
        });
    });
}

// Update current time display
function updateCurrentTime() {
    const timeElement = document.getElementById('currentTime');
    if (timeElement) {
        const now = new Date();
        const options = {
            weekday: 'long',
            year: 'numeric',
            month: 'long',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
            timeZone: 'Asia/Ho_Chi_Minh'
        };
        
        const timeString = now.toLocaleDateString('vi-VN', options);
        timeElement.textContent = timeString;
    }
}

// Initialize all charts
function initializeCharts() {
    const chartData = getChartData();
    
    if (chartData) {
        initializeDepartmentChart(chartData.departments);
        initializeBranchChart(chartData.branches);
        initializeUploadTrendChart(chartData.uploads);
    }
}

// Get chart data from hidden script tag
function getChartData() {
    try {
        const dataElement = document.getElementById('chartData');
        if (dataElement) {
            const data = JSON.parse(dataElement.textContent);            return data;
        }
    } catch (error) {
        console.error('Error parsing chart data:', error);
    }
    return null;
}

// Initialize department statistics chart
function initializeDepartmentChart(departmentData) {
    const ctx = document.getElementById('departmentChart');
    if (!ctx || !departmentData) return;
    
    const labels = departmentData.map(item => item[0] || 'Chưa phân công');
    const data = departmentData.map(item => item[1]);
    const colors = [
        '#1e40af',
        '#3b82f6',
        '#60a5fa',
        '#93c5fd',
        '#dbeafe'
    ];
    
    new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: labels,
            datasets: [{
                data: data,
                backgroundColor: colors,
                borderColor: '#ffffff',
                borderWidth: 3,
                hoverBorderWidth: 5
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    display: false
                },
                tooltip: {
                    backgroundColor: 'rgba(0, 0, 0, 0.8)',
                    titleColor: '#ffffff',
                    bodyColor: '#ffffff',
                    borderColor: '#667eea',
                    borderWidth: 1,
                    cornerRadius: 8,
                    callbacks: {
                        label: function(context) {
                            const percentage = ((context.raw / data.reduce((a, b) => a + b, 0)) * 100).toFixed(1);
                            return `${context.label}: ${context.raw} người (${percentage}%)`;
                        }
                    }
                }
            },
            animation: {
                animateRotate: true,
                animateScale: true,
                duration: 2000,
                easing: 'easeOutBounce'
            },
            cutout: '60%'
        }
    });
}

// Initialize branch statistics chart
function initializeBranchChart(branchData) {
    const ctx = document.getElementById('branchChart');
    if (!ctx || !branchData) return;
    
    const labels = branchData.map(item => item[0] || 'Chưa phân công');
    const data = branchData.map(item => item[1]);
    const colors = [
        '#059669',
        '#10b981',
        '#34d399',
        '#6ee7b7',
        '#a7f3d0'
    ];
    
    new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: labels,
            datasets: [{
                data: data,
                backgroundColor: colors,
                borderColor: '#ffffff',
                borderWidth: 3,
                hoverBorderWidth: 5
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    display: false
                },
                tooltip: {
                    backgroundColor: 'rgba(0, 0, 0, 0.8)',
                    titleColor: '#ffffff',
                    bodyColor: '#ffffff',
                    borderColor: '#10b981',
                    borderWidth: 1,
                    cornerRadius: 8,
                    callbacks: {
                        label: function(context) {
                            const percentage = ((context.raw / data.reduce((a, b) => a + b, 0)) * 100).toFixed(1);
                            return `${context.label}: ${context.raw} người (${percentage}%)`;
                        }
                    }
                }
            },
            animation: {
                animateRotate: true,
                animateScale: true,
                duration: 2000,
                easing: 'easeOutBounce'
            },
            cutout: '60%'
        }
    });
}

// Initialize upload trend chart
function initializeUploadTrendChart(uploadData) {
    // Use the updateUploadTrendChart function to avoid code duplication
    updateUploadTrendChart(uploadData);
}

// Update upload trend chart with new data
function updateUploadTrendChart(uploadData) {
    const ctx = document.getElementById('uploadTrendChart');
    if (!ctx || !uploadData) {        return;
    }    const labels = uploadData.map(item => {
        const date = new Date(item.date);
        return date.toLocaleDateString('vi-VN', { month: 'short', day: 'numeric' });
    });
    const data = uploadData.map(item => item.count);    // If chart already exists, destroy it first
    if (uploadTrendChartInstance) {
        uploadTrendChartInstance.destroy();
    }
    
    // Create new chart
    uploadTrendChartInstance = new Chart(ctx, {
        type: 'line',
        data: {
            labels: labels,
            datasets: [{
                label: 'Số tài liệu tải lên',
                data: data,
                borderColor: '#667eea',
                backgroundColor: 'rgba(102, 126, 234, 0.1)',
                borderWidth: 3,
                fill: true,
                tension: 0.4,
                pointBackgroundColor: '#667eea',
                pointBorderColor: '#ffffff',
                pointBorderWidth: 3,
                pointRadius: 6,
                pointHoverRadius: 8,
                pointHoverBackgroundColor: '#764ba2',
                pointHoverBorderColor: '#ffffff',
                pointHoverBorderWidth: 3
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    display: false
                },
                tooltip: {
                    backgroundColor: 'rgba(0, 0, 0, 0.8)',
                    titleColor: '#ffffff',
                    bodyColor: '#ffffff',
                    borderColor: '#667eea',
                    borderWidth: 1,
                    cornerRadius: 8,
                    callbacks: {
                        title: function(context) {
                            const date = uploadData[context[0].dataIndex].date;
                            return new Date(date).toLocaleDateString('vi-VN', { 
                                weekday: 'long',
                                year: 'numeric',
                                month: 'long',
                                day: 'numeric'
                            });
                        },
                        label: function(context) {
                            return `Tài liệu tải lên: ${context.raw}`;
                        }
                    }
                }
            },
            scales: {
                x: {
                    grid: {
                        color: 'rgba(0, 0, 0, 0.1)',
                        borderDash: [5, 5]
                    },
                    ticks: {
                        color: '#6b7280',
                        font: {
                            size: 12,
                            weight: '500'
                        }
                    }
                },
                y: {
                    beginAtZero: true,
                    grid: {
                        color: 'rgba(0, 0, 0, 0.1)',
                        borderDash: [5, 5]
                    },
                    ticks: {
                        color: '#6b7280',
                        font: {
                            size: 12,
                            weight: '500'
                        },
                        callback: function(value) {
                            return value + ' tài liệu';
                        }
                    }
                }
            },
            animation: {
                duration: 1000,
                easing: 'easeInOutCubic'
            },
            interaction: {
                intersect: false,
                mode: 'index'
            }
        }
    });
}

// Refresh department chart
function refreshDepartmentChart() {
    const button = event.target.closest('button');
    const icon = button.querySelector('i');
    
    // Add loading state
    icon.classList.add('fa-spin');
    button.disabled = true;
    
    // Simulate refresh (in real app, this would fetch new data)
    setTimeout(() => {
        icon.classList.remove('fa-spin');
        button.disabled = false;
        
        // Show success message
        showNotification('Biểu đồ phòng ban đã được cập nhật', 'success');
    }, 1500);
}

// Refresh branch chart
function refreshBranchChart() {
    const button = event.target.closest('button');
    const icon = button.querySelector('i');
    
    // Add loading state
    icon.classList.add('fa-spin');
    button.disabled = true;
    
    // Simulate refresh (in real app, this would fetch new data)
    setTimeout(() => {
        icon.classList.remove('fa-spin');
        button.disabled = false;
        
        // Show success message
        showNotification('Biểu đồ chi nhánh đã được cập nhật', 'success');
    }, 1500);
}

// Update trend chart based on period selection
function updateTrendChart() {
    const period = document.getElementById('trendPeriod').value;
    
    // Show loading state
    const canvas = document.getElementById('uploadTrendChart');
    const container = canvas.parentElement;
    
    // Add loading overlay
    const loadingOverlay = document.createElement('div');
    loadingOverlay.style.cssText = `
        position: absolute;
        top: 0;
        left: 0;
        right: 0;
        bottom: 0;
        background: rgba(255, 255, 255, 0.9);
        display: flex;
        align-items: center;
        justify-content: center;
        border-radius: 12px;
        z-index: 10;
    `;
    loadingOverlay.innerHTML = '<i class="fas fa-spinner fa-spin" style="font-size: 2rem; color: #667eea;"></i>';
    
    container.style.position = 'relative';
    container.appendChild(loadingOverlay);
    
    // Fetch new data from API
    fetch(`/admin/dashboard/upload-trend?period=${period}`)
        .then(response => response.json())
        .then(data => {
            // Update chart with new data
            updateUploadTrendChart(data);
            
            // Remove loading overlay
            container.removeChild(loadingOverlay);
            
            showNotification(`Biểu đồ đã được cập nhật cho ${period} ngày qua`, 'success');
        })
        .catch(error => {
            console.error('Error fetching trend data:', error);
            container.removeChild(loadingOverlay);
            showNotification('Có lỗi xảy ra khi cập nhật biểu đồ', 'error');
        });
}

// Animate stat number update
function animateStatUpdate(element, newValue) {
    const currentValue = parseInt(element.textContent) || 0;
    const diff = newValue - currentValue;
    const duration = 1000;
    const steps = 20;
    const increment = diff / steps;
    let current = currentValue;
    let step = 0;
    
    const timer = setInterval(() => {
        step++;
        current += increment;
        
        if (step >= steps) {
            current = newValue;
            clearInterval(timer);
            
            // Add highlight effect
            element.parentElement.style.animation = 'pulse 0.5s ease-in-out';
            setTimeout(() => {
                element.parentElement.style.animation = '';
            }, 500);
        }
        
        element.textContent = Math.floor(current);
    }, duration / steps);
}

// Manual refresh function for button click
function manualRefreshUploadTrendChart() {
    const period = document.getElementById('trendPeriod') ? 
        document.getElementById('trendPeriod').value : '7';
    
    // Show loading state
    const canvas = document.getElementById('uploadTrendChart');
    const container = canvas.parentElement;
    
    // Add loading overlay
    const loadingOverlay = document.createElement('div');
    loadingOverlay.style.cssText = `
        position: absolute;
        top: 0;
        left: 0;
        right: 0;
        bottom: 0;
        background: rgba(255, 255, 255, 0.9);
        display: flex;
        align-items: center;
        justify-content: center;
        border-radius: 12px;
        z-index: 10;
    `;
    loadingOverlay.innerHTML = '<i class="fas fa-spinner fa-spin" style="font-size: 2rem; color: #667eea;"></i>';
    
    container.style.position = 'relative';
    container.appendChild(loadingOverlay);
    
    // Fetch new data from API
    fetch(`/admin/dashboard/upload-trend?period=${period}`)
        .then(response => response.json())
        .then(data => {
            // Update chart with new data
            updateUploadTrendChart(data);
            
            // Remove loading overlay
            container.removeChild(loadingOverlay);
            
            showNotification(`Biểu đồ đã được cập nhật cho ${period} ngày qua`, 'success');
        })
        .catch(error => {
            console.error('Error fetching trend data:', error);
            container.removeChild(loadingOverlay);
            showNotification('Có lỗi xảy ra khi cập nhật biểu đồ', 'error');
        });
}

// Add smooth animations
function addAnimations() {
    // Animate stat numbers
    const statNumbers = document.querySelectorAll('.dashboard-stat-number');
    statNumbers.forEach(number => {
        animateCounter(number);
    });
    
    // Animate progress bars
    const progressBars = document.querySelectorAll('.progress-fill');
    progressBars.forEach(bar => {
        const width = bar.getAttribute('data-width');
        if (width) {
            bar.style.width = '0%';
            setTimeout(() => {
                bar.style.width = width + '%';
            }, 500);
        }
    });
    
    // Animate status bars
    const statusBars = document.querySelectorAll('.status-fill');
    statusBars.forEach(bar => {
        const width = bar.style.width;
        bar.style.width = '0%';
        
        setTimeout(() => {
            bar.style.width = width;
        }, 800);
    });
}

// Animate counter numbers
function animateCounter(element) {
    const target = parseFloat(element.textContent.replace(/[^\d.]/g, ''));
    const suffix = element.textContent.replace(/[\d.]/g, '').trim();
    const duration = 2000;
    const step = target / (duration / 16);
    let current = 0;
    
    const timer = setInterval(() => {
        current += step;
        if (current >= target) {
            current = target;
            clearInterval(timer);
        }
        
        if (suffix.includes('GB')) {
            element.textContent = current.toFixed(1) + ' ' + suffix;
        } else if (suffix.includes('MB')) {
            element.textContent = current.toFixed(2) + ' ' + suffix;
        } else {
            element.textContent = Math.floor(current) + (suffix ? ' ' + suffix : '');
        }
    }, 16);
}

// Use the global notification implementation from utils.js
// Calls to `showNotification(...)` in this file will resolve to the global implementation
// provided by `utils.js` (loaded in `base.html`). No local implementation needed here.

// Storage stats can be updated manually through refresh buttons

// Function to update storage stats
function updateStorageStats() {
    fetch('/admin/dashboard/stats')
        .then(response => response.json())
        .then(data => {
            // Update storage card
            const storageNumber = document.querySelector('.storage-usage .dashboard-stat-number');
            
            if (storageNumber) {
                storageNumber.textContent = data.total_size_formatted;
            }
            
            // Update other stats
            const userNumber = document.querySelector('.total-users .dashboard-stat-number');
            const docNumber = document.querySelector('.total-documents .dashboard-stat-number');
            const articleNumber = document.querySelector('.total-articles .dashboard-stat-number');
            
            if (userNumber) userNumber.textContent = data.total_users;
            if (docNumber) docNumber.textContent = data.total_documents;
            if (articleNumber) articleNumber.textContent = data.total_articles;
        })
        .catch(error => {
            console.error('Error updating storage stats:', error);
        });
}

// Storage stats can be updated manually through refresh buttons

// Keyboard shortcuts
document.addEventListener('keydown', function(e) {
    // Ctrl/Cmd + D for dashboard refresh
    if ((e.ctrlKey || e.metaKey) && e.key === 'd') {
        e.preventDefault();
        location.reload();
    }
    
    // Ctrl/Cmd + U for user management
    if ((e.ctrlKey || e.metaKey) && e.key === 'u') {
        e.preventDefault();
        window.location.href = '/admin/users';
    }
    
    // Ctrl/Cmd + N for new user
    if ((e.ctrlKey || e.metaKey) && e.key === 'n') {
        e.preventDefault();
        window.location.href = '/admin/users/create';
    }
});

// Add tooltips to elements
function addTooltips() {
    const tooltipElements = document.querySelectorAll('[data-tooltip]');
    
    tooltipElements.forEach(element => {
        element.addEventListener('mouseenter', function(e) {
            const tooltip = document.createElement('div');
            tooltip.textContent = this.getAttribute('data-tooltip');
            tooltip.style.cssText = `
                position: absolute;
                background: rgba(0, 0, 0, 0.8);
                color: white;
                padding: 8px 12px;
                border-radius: 6px;
                font-size: 12px;
                white-space: nowrap;
                z-index: 10000;
                pointer-events: none;
                transform: translateY(-100%);
                margin-top: -8px;
            `;
            
            document.body.appendChild(tooltip);
            
            const rect = this.getBoundingClientRect();
            tooltip.style.left = rect.left + (rect.width / 2) - (tooltip.offsetWidth / 2) + 'px';
            tooltip.style.top = rect.top + 'px';
            
            this._tooltip = tooltip;
        });
        
        element.addEventListener('mouseleave', function() {
            if (this._tooltip) {
                document.body.removeChild(this._tooltip);
                this._tooltip = null;
            }
        });
    });
}

// Initialize tooltips after DOM load
setTimeout(addTooltips, 1000);
