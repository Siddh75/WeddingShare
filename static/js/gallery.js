// Gallery Module for Wedding Share Application

let allGalleryMedia = [];
let currentGalleryPage = 0;
let isLoadingGallery = false;
let hasMoreGalleryMedia = true;
let uploaderDirectory = new Map();

// Initialize gallery functionality
function initGallery() {
    loadGalleryMedia();
    setupGalleryScroll();
}

// Load gallery media
async function loadGalleryMedia() {
    if (isLoadingGallery) return;
    
    isLoadingGallery = true;
    currentGalleryPage = 0;
    
    const loadingIndicator = document.getElementById('galleryLoadingIndicator');
    const noMediaMessage = document.getElementById('galleryNoMediaMessage');
    const loadMoreContainer = document.getElementById('galleryLoadMoreContainer');
    
    if (loadingIndicator) loadingIndicator.classList.remove('hidden');
    if (noMediaMessage) noMediaMessage.classList.add('hidden');
    if (loadMoreContainer) loadMoreContainer.classList.add('hidden');
    
    try {
        const response = await fetch('/api/media/feed', {
            headers: {
                'Authorization': `Bearer ${window.auth.getToken()}`
            }
        });
        
        if (response.ok) {
            const data = await response.json();
            allGalleryMedia = data.media || [];
            hasMoreGalleryMedia = data.has_more || false;
            
            if (allGalleryMedia.length === 0) {
                if (noMediaMessage) noMediaMessage.classList.remove('hidden');
            } else {
                displayGalleryMedia(allGalleryMedia, true);
                if (hasMoreGalleryMedia && loadMoreContainer) {
                    loadMoreContainer.classList.remove('hidden');
                }
            }
        } else {
            const error = await response.json();
            showAlert(error.error || 'Failed to load gallery', 'error');
        }
    } catch (error) {
        console.error('Load gallery error:', error);
        showAlert('Failed to load gallery. Please try again.', 'error');
    } finally {
        if (loadingIndicator) loadingIndicator.classList.add('hidden');
        isLoadingGallery = false;
    }
}

// Load more gallery media
async function loadMoreGalleryMedia() {
    if (isLoadingGallery || !hasMoreGalleryMedia) return;
    
    isLoadingGallery = true;
    currentGalleryPage++;
    
    const loadMoreBtn = document.getElementById('galleryLoadMoreBtn');
    if (loadMoreBtn) {
        loadMoreBtn.disabled = true;
        loadMoreBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Loading...';
    }
    
    try {
        const params = new URLSearchParams({
            page: currentGalleryPage + 1,
            limit: 12,
            sort_order: 'desc'
        });
        
        const response = await fetch(`/api/media/feed?${params}`, {
            headers: {
                'Authorization': `Bearer ${window.auth.getToken()}`
            }
        });
        
        if (response.ok) {
            const data = await response.json();
            const newMedia = data.media || [];
            hasMoreGalleryMedia = data.has_more || false;
            
            if (newMedia.length > 0) {
                allGalleryMedia = [...allGalleryMedia, ...newMedia];
                // Slice new items and append them
                const newItems = allGalleryMedia.slice(-newMedia.length);
                appendGalleryMedia(newItems);
            }
            
            if (!hasMoreGalleryMedia && loadMoreBtn) {
                loadMoreBtn.style.display = 'none';
            }
        } else {
            const error = await response.json();
            showAlert(error.error || 'Failed to load more media', 'error');
        }
    } catch (error) {
        console.error('Load more gallery error:', error);
        showAlert('Failed to load more media. Please try again.', 'error');
    } finally {
        if (loadMoreBtn) {
            loadMoreBtn.disabled = false;
            loadMoreBtn.innerHTML = 'Load More';
        }
        isLoadingGallery = false;
    }
}

// Display gallery media
function displayGalleryMedia(media, clearFirst = false) {
    const galleryGrid = document.getElementById('galleryGrid');
    if (!galleryGrid) return;
    
    if (clearFirst) {
        galleryGrid.innerHTML = '';
        currentGalleryPage = 0;
    }
    
    if (media.length === 0) {
        const noMediaMessage = document.getElementById('galleryNoMediaMessage');
        if (noMediaMessage) noMediaMessage.classList.remove('hidden');
        return;
    }
    
    // Build uploader directory
    media.forEach(item => {
        if (item.user) {
            uploaderDirectory.set(item.user.id, item.user.name || item.user.email);
        }
    });
    
    // Create and append gallery items
    media.forEach(item => {
        const galleryItem = document.createElement('div');
        galleryItem.className = 'gallery-item';
        galleryItem.dataset.mediaId = item.id; // Add data attribute for duplicate checking
        galleryItem.onclick = () => showMediaModal(item);
        
        const isVideo = item.mime_type && item.mime_type.startsWith('video/');
        const mediaElement = isVideo ? 
            `<video src="/uploads/${item.filename}" preload="metadata"></video>` :
            `<img src="/uploads/${item.filename}" alt="${item.original_name}">`;

        const eventName = item.event ? item.event.name : 'No Event';
        const uploaderName = item.user ? (item.user.name || item.user.email) : 'Unknown';
        const uploadDate = new Date(item.created_at).toLocaleDateString();
        const uploaderInitial = uploaderName.charAt(0).toUpperCase();

        galleryItem.innerHTML = `
            ${mediaElement}
            <div class="gallery-overlay">
                <h4>${eventName}</h4>
                <p>${uploadDate}</p>
                <div class="uploader-info">
                    <div class="uploader-avatar">${uploaderInitial}</div>
                    <span>${uploaderName}</span>
                </div>
            </div>
        `;
        
        galleryGrid.appendChild(galleryItem);
    });
}

// Append gallery media (for pagination)
function appendGalleryMedia(media) {
    const galleryGrid = document.getElementById('galleryGrid');
    if (!galleryGrid) return;

    if (media.length === 0) {
        return;
    }

    // Build uploader directory for new items
    media.forEach(item => {
        if (item.user) {
            uploaderDirectory.set(item.user.id, item.user.name || item.user.email);
        }
    });

    // Create a document fragment to batch all additions
    const fragment = document.createDocumentFragment();

    // Prepare new items, checking for duplicates
    media.forEach(item => {
        // Check if this item already exists in the grid to prevent duplication
        const existingItem = galleryGrid.querySelector(`[data-media-id="${item.id}"]`);
        if (existingItem) {
            console.log('Skipping duplicate item:', item.id);
            return; // Skip this item if it already exists
        }

        const galleryItem = document.createElement('div');
        galleryItem.className = 'gallery-item';
        galleryItem.dataset.mediaId = item.id; // Add data attribute for duplicate checking
        galleryItem.onclick = () => showMediaModal(item);
        
        const isVideo = item.mime_type && item.mime_type.startsWith('video/');
        const mediaElement = isVideo ? 
            `<video src="/uploads/${item.filename}" preload="metadata"></video>` :
            `<img src="/uploads/${item.filename}" alt="${item.original_name}">`;

        const eventName = item.event ? item.event.name : 'No Event';
        const uploaderName = item.user ? (item.user.name || item.user.email) : 'Unknown';
        const uploadDate = new Date(item.created_at).toLocaleDateString();
        const uploaderInitial = uploaderName.charAt(0).toUpperCase();

        galleryItem.innerHTML = `
            ${mediaElement}
            <div class="gallery-overlay">
                <h4>${eventName}</h4>
                <p>${uploadDate}</p>
                <div class="uploader-info">
                    <div class="uploader-avatar">${uploaderInitial}</div>
                    <span>${uploaderName}</span>
                </div>
            </div>
        `;
        
        // Add to fragment instead of directly to grid
        fragment.appendChild(galleryItem);
    });

    // Append all new items at once to minimize reflow
    if (fragment.children.length > 0) {
        galleryGrid.appendChild(fragment);
        
        // Trigger masonry reflow to ensure proper column distribution
        setTimeout(() => {
            triggerMasonryReflow();
        }, 100); // Small delay to ensure DOM is updated
    }
}

// Setup gallery scroll handling
function setupGalleryScroll() {
    const gallerySection = document.getElementById('gallerySection');
    if (!gallerySection) return;
    
    let scrollTimeout;
    
    function handleGalleryScroll() {
        if (scrollTimeout) {
            clearTimeout(scrollTimeout);
        }
        
        // Add a 100ms delay to debounce multiple rapid scroll calls
        scrollTimeout = setTimeout(() => {
            const scrollTop = gallerySection.scrollTop;
            const scrollHeight = gallerySection.scrollHeight;
            const clientHeight = gallerySection.clientHeight;
            
            // Load more when user is near bottom (within 100px)
            if (scrollHeight - scrollTop - clientHeight < 100 && !isLoadingGallery && hasMoreGalleryMedia) {
                loadMoreGalleryMedia();
            }
        }, 100);
    }
    
    gallerySection.addEventListener('scroll', handleGalleryScroll);
}

// Trigger masonry reflow
function triggerMasonryReflow() {
    // Force a reflow of the masonry layout by temporarily changing column-count
    const galleryGrid = document.getElementById('galleryGrid');
    if (galleryGrid) {
        const currentColumnCount = getComputedStyle(galleryGrid).columnCount;
        // Temporarily set to 1 column to force reflow
        galleryGrid.style.columnCount = '1';
        // Use requestAnimationFrame to ensure the change is applied before reverting
        requestAnimationFrame(() => {
            galleryGrid.style.columnCount = currentColumnCount;
            // Force a second reflow to ensure proper distribution
            setTimeout(() => {
                galleryGrid.style.columnCount = '1';
                requestAnimationFrame(() => {
                    galleryGrid.style.columnCount = currentColumnCount;
                });
            }, 50);
        });
    }
}

// Show media modal
function showMediaModal(media) {
    const modal = document.getElementById('mediaModal');
    const modalContent = modal.querySelector('.modal-content');
    
    if (!modal || !modalContent) return;
    
    const isVideo = media.mime_type && media.mime_type.startsWith('video/');
    const mediaElement = isVideo ? 
        `<video src="/uploads/${media.filename}" controls autoplay></video>` :
        `<img src="/uploads/${media.filename}" alt="${media.original_name}">`;
    
    const eventName = media.event ? media.event.name : 'No Event';
    const uploaderName = media.user ? (media.user.name || media.user.email) : 'Unknown';
    const uploadDate = new Date(media.created_at).toLocaleDateString();
    const tags = media.tags ? media.tags.map(tag => tag.name).join(', ') : 'No tags';
    
    modalContent.innerHTML = `
        <div class="modal-header">
            <h3 class="modal-title">${media.original_name}</h3>
            <button class="modal-close" onclick="closeMediaModal()">&times;</button>
        </div>
        <div class="modal-body">
            <div style="text-align: center; margin-bottom: 20px;">
                ${mediaElement}
            </div>
            <div class="media-details">
                <p><strong>Event:</strong> ${eventName}</p>
                <p><strong>Uploaded by:</strong> ${uploaderName}</p>
                <p><strong>Upload date:</strong> ${uploadDate}</p>
                <p><strong>Tags:</strong> ${tags}</p>
                <p><strong>File size:</strong> ${formatFileSize(media.file_size)}</p>
            </div>
        </div>
        <div class="modal-footer">
            <button class="btn btn-outline" onclick="closeMediaModal()">Close</button>
        </div>
    `;
    
    modal.classList.add('show');
}

// Close media modal
function closeMediaModal() {
    const modal = document.getElementById('mediaModal');
    if (modal) {
        modal.classList.remove('show');
    }
}

// Format file size
function formatFileSize(bytes) {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

// Export functions for use in other modules
window.gallery = {
    initGallery,
    loadGalleryMedia,
    loadMoreGalleryMedia,
    displayGalleryMedia,
    appendGalleryMedia,
    setupGalleryScroll,
    triggerMasonryReflow,
    showMediaModal,
    closeMediaModal,
    formatFileSize
};
