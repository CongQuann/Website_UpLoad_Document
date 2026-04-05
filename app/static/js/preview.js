// Preview JavaScript - Hỗ trợ DOCX
document.addEventListener('DOMContentLoaded', function() {
    var previewContent = document.getElementById('previewContent');
    var documentType = (document.querySelector('[data-document-type]').getAttribute('data-document-type') || '').toLowerCase();
    var documentId = document.querySelector('[data-document-id]').getAttribute('data-document-id');    previewContent.innerHTML = '';
    
    // Accept multiple labels for text/plain and image types
    var textTypes = ['txt', 'text', 'plain', 'text/plain'];
    var imageTypes = ['png', 'jpg', 'jpeg', 'gif', 'webp', 'bmp', 'svg'];

    if (documentType === 'docx' || imageTypes.indexOf(documentType) !== -1 || textTypes.indexOf(documentType) !== -1) {
        handleOfficePreview(documentId);
    } else if (documentType === 'pdf') {
        handlePdfPreview(documentId);
    } else {
        showUnsupportedMessage(documentType);
    }
});

function handleOfficePreview(documentId) {
    showLoadingMessage('Đang tải document...');
    
    fetch('/api/preview/' + documentId)
        .then(function(response) {
            if (!response.ok) {
                throw new Error('HTTP ' + response.status);
            }
            return response.json();
        })
        .then(function(data) {            if (data.error) {
                throw new Error(data.error);
            }
            
            var fileName = data.file_name || 'Document';
            var previewContent = document.getElementById('previewContent');
            previewContent.innerHTML = '';
            
            if (data.type === 'office' && data.viewers) {
                // File DOCX sử dụng Google Docs viewer
                var officeInterface = createOfficeInterface(documentId, fileName);
                previewContent.appendChild(officeInterface);

                setTimeout(function() {
                    loadGoogleDocsViewer(documentId, data.viewers.google_direct);
                }, 500);

            } else if (data.type === 'image') {
                // File ảnh
                var imageInterface = createImageInterface(data);
                previewContent.appendChild(imageInterface);

            } else if (data.type === 'text') {
                // File text
                var textInterface = createTextInterface(data);
                previewContent.appendChild(textInterface);

            } else {
                throw new Error('Không có viewer available cho file này');
            }
        })
        .catch(function(error) {
            console.error('Preview error:', error);
            showError('Lỗi khi tải document: ' + error.message);
        });
}

function createOfficeInterface(documentId, fileName) {
    var container = document.createElement('div');
    container.className = 'office-container';
    
    var header = document.createElement('div');
    header.className = 'office-header';
    header.innerHTML = '<h3>Xem trước: ' + fileName + '</h3>';
    
    var viewerContainer = document.createElement('div');
    viewerContainer.className = 'viewer-container';
    viewerContainer.id = 'viewerContainer_' + documentId;
    
    var downloadSection = document.createElement('div');
    downloadSection.className = 'download-section';
    downloadSection.innerHTML = '<a href="/download/' + documentId + '" class="btn btn-primary" target="_blank">Tải xuống</a>';
    
    container.appendChild(header);
    container.appendChild(viewerContainer);
    container.appendChild(downloadSection);
    
    return container;
}

function createImageInterface(data) {    var container = document.createElement('div');
    container.className = 'image-preview-container';
    
    var header = document.createElement('div');
    header.className = 'image-header';
    header.innerHTML = '<h3>🖼️ ' + data.file_name + '</h3>';
    
    var imageContainer = document.createElement('div');
    imageContainer.className = 'image-container';
    imageContainer.style.textAlign = 'center';
    imageContainer.style.padding = '20px';
    imageContainer.style.backgroundColor = '#f8f9fa';
    imageContainer.style.borderRadius = '8px';
    imageContainer.style.border = '1px solid #dee2e6';
    imageContainer.style.margin = '20px 0';
    
    var img = document.createElement('img');
    img.src = data.original_url;
    img.alt = data.file_name;
    img.style.maxWidth = '100%';
    img.style.maxHeight = '70vh';
    img.style.objectFit = 'contain';
    img.style.borderRadius = '4px';
    img.style.boxShadow = '0 2px 8px rgba(0,0,0,0.1)';
    
    img.onload = function() {    };
    
    img.onerror = function() {
        console.error('❌ Failed to load image');
        imageContainer.innerHTML = 
            '<div style="padding: 40px; color: #6c757d;">' +
            '<div style="font-size: 48px; margin-bottom: 20px;">🖼️</div>' +
            '<h4>Không thể tải ảnh</h4>' +
            '<p>Có thể file ảnh bị lỗi hoặc không tồn tại.</p>' +
            '<a href="' + data.original_url + '" download class="btn btn-primary">Tải xuống ảnh</a>' +
            '</div>';
    };
    
    imageContainer.appendChild(img);
    
    container.appendChild(header);
    container.appendChild(imageContainer);
    
    return container;
}

function createTextInterface(data) {    var container = document.createElement('div');
    container.className = 'text-preview-container';
    
    var header = document.createElement('div');
    header.className = 'text-header';
    header.innerHTML = '<h3>📝 ' + data.file_name + '</h3>';
    
    var textContainer = document.createElement('div');
    textContainer.className = 'text-container';
    textContainer.style.backgroundColor = '#f8f9fa';
    textContainer.style.border = '1px solid #dee2e6';
    textContainer.style.borderRadius = '8px';
    textContainer.style.padding = '20px';
    textContainer.style.margin = '20px 0';
    textContainer.style.maxHeight = '70vh';
    textContainer.style.overflow = 'auto';
    textContainer.style.fontFamily = 'Monaco, Consolas, "Lucida Console", monospace';
    textContainer.style.fontSize = '14px';
    textContainer.style.lineHeight = '1.5';
    textContainer.style.whiteSpace = 'pre-wrap';
    textContainer.style.wordWrap = 'break-word';
    
    if (data.content) {
        textContainer.textContent = data.content;
    } else {
        textContainer.innerHTML = 
            '<div style="text-align: center; padding: 40px; color: #6c757d;">' +
            '<div style="font-size: 48px; margin-bottom: 20px;">📝</div>' +
            '<h4>Không thể tải nội dung file</h4>' +
            '<p>File text có thể quá lớn hoặc có định dạng không hỗ trợ.</p>' +
            '</div>';
    }
    
    container.appendChild(header);
    container.appendChild(textContainer);
    
    return container;
}

function getDocumentIdFromCurrentUrl() {
    // Extract document ID from URL like /preview/ce9ec11a-b28c-468a-8efd-3afb8dfb1061
    var pathParts = window.location.pathname.split('/');
    var documentId = pathParts[pathParts.length - 1];    return documentId;
}

function loadGoogleDocsViewer(documentId, viewerUrl) {
    var viewerContainer = document.getElementById('viewerContainer_' + documentId);
    
    if (!viewerContainer) {
        console.error('Viewer container not found');
        return;
    }
    
    var iframe = document.createElement('iframe');
    iframe.src = viewerUrl;
    iframe.width = '100%';
    iframe.height = '600px';
    iframe.style.border = '1px solid #ddd';
    iframe.style.borderRadius = '4px';
    
    iframe.onload = function() {    };
    
    iframe.onerror = function() {
        console.error('❌ Google Docs viewer failed to load');
    };
    
    viewerContainer.innerHTML = '';
    viewerContainer.appendChild(iframe);
}

function showError(message) {
    var previewContent = document.getElementById('previewContent');
    previewContent.innerHTML = '<div class="error-message"><p><strong>❌ Lỗi:</strong> ' + message + '</p></div>';
}

function showLoadingMessage(message) {
    var previewContent = document.getElementById('previewContent');
    previewContent.innerHTML = '<div class="loading"><div class="loading-spinner"></div><p>' + message + '</p></div>';
}

function showUnsupportedMessage(fileType) {
    var previewContent = document.getElementById('previewContent');
    previewContent.innerHTML = '<div class="error-message"><p>File loại "' + fileType + '" không hỗ trợ xem trước.</p></div>';
}

function handlePdfPreview(documentId) {
    showLoadingMessage('Đang tải PDF...');
    
    var iframe = document.createElement('iframe');
    iframe.src = '/api/preview/' + documentId;
    iframe.width = '100%';
    iframe.height = '600px';
    iframe.style.border = 'none';
    
    var previewContent = document.getElementById('previewContent');
    previewContent.innerHTML = '';
    previewContent.appendChild(iframe);
}

// Expose function to global scope for loadGoogleDocsViewer
window.loadGoogleDocsViewer = loadGoogleDocsViewer;