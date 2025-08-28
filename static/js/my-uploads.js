// My Uploads Module for Wedding Share Application

let allMyUploads = [];
let currentMyUploadsPage = 0;
let isLoadingMyUploads = false;
let hasMoreMyUploads = true;
let selectedMediaIds = new Set();

// Initialize My Uploads functionality
function initMyUploads() {
    loadMyUploads();
    setupMyUploadsScroll();
}

// Load user's uploads
async function loadMyUploads() {
    if (isLoadingMyUploads) return;
    
    isLoadingMyUploads = true;
    currentMyUploadsPage = 0;
    
    const loadingIndicator = document.getElementById('myUploadsLoadingIndicator');
    const noMediaMessage = document.getElementById('myUploadsNoMediaMessage');
    const loadMoreContainer = document.getElementById('myUploadsLoadMoreContainer');
    
    if (loadingIndicator) loadingIndicator.classList.remove('hidden');
    if (noMediaMessage) noMediaMessage.classList.add('hidden');
    if (loadMoreContainer) loadMoreContainer.classList.add('hidden');
    
    try {
        const response = await fetch('/api/media/user-uploads', {
            headers: {
                'Authorization': `Bearer ${window.auth.getToken()}`
            }
        });
        
        if (response.ok) {
            const data = await response.json();
            allMyUploads = data.media || [];
            hasMoreMyUploads = data.has_more || false;
            
            if (allMyUploads.length === 0) {
                if (noMediaMessage) noMediaMessage.classList.remove('hidden');
            } else {
                displayMyUploads(allMyUploads, true);
                if (hasMoreMyUploads && loadMoreContainer) {
                    loadMoreContainer.classList.remove('hidden');
                }
            }
        } else {
            const error = await response.json();
            showAlert(error.error || 'Failed to load your uploads', 'error');
        }
    } catch (error) {
        console.error('Load my uploads error:', error);
        showAlert('Failed to load your uploads. Please try again.', 'error');
    } finally {
        if (loadingIndicator) loadingIndicator.classList.add('hidden');
        isLoadingMyUploads = false;
    }
}

// Load more user uploads
async function loadMoreMyUploads() {
    if (isLoadingMyUploads || !hasMoreMyUploads) return;
    
    isLoadingMyUploads = true;
    currentMyUploadsPage++;
    
    const loadMoreBtn = document.getElementById('myUploadsLoadMoreBtn');
    if (loadMoreBtn) {
        loadMoreBtn.disabled = true;
        loadMoreBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Loading...';
    }
    
    try {
        const params = new URLSearchParams({
            page: currentMyUploadsPage + 1,
            limit: 12,
            sort_order: 'desc'
        });
        
        const response = await fetch(`/api/media/user-uploads?${params}`, {
            headers: {
                'Authorization': `Bearer ${window.auth.getToken()}`
            }
        });
        
        if (response.ok) {
            const data = await response.json();
            const newMedia = data.media || [];
            hasMoreMyUploads = data.has_more || false;
            
            if (newMedia.length > 0) {
                allMyUploads = [...allMyUploads, ...newMedia];
                appendMyUploads(newMedia);
            }
            
            if (!hasMoreMyUploads && loadMoreBtn) {
                loadMoreBtn.style.display = 'none';
            }
        } else {
            const error = await response.json();
            showAlert(error.error || 'Failed to load more uploads', 'error');
        }
    } catch (error) {
        console.error('Load more my uploads error:', error);
        showAlert('Failed to load more uploads. Please try again.', 'error');
    } finally {
        if (loadMoreBtn) {
            loadMoreBtn.disabled = false;
            loadMoreBtn.innerHTML = 'Load More';
        }
        isLoadingMyUploads = false;
    }
}

// Display user uploads
function displayMyUploads(media, clearFirst = false) {
    const grid = document.getElementById('myUploadsGrid');
    if (!grid) return;
    
    if (clearFirst) {
        grid.innerHTML = '';
        currentMyUploadsPage = 0;
    }
    
    if (media.length === 0) {
        const noMediaMessage = document.getElementById('myUploadsNoMediaMessage');
        if (noMediaMessage) noMediaMessage.classList.remove('hidden');
        return;
    }
    
    // Create and append media items
    media.forEach(item => {
        const mediaItem = document.createElement('div');
        mediaItem.className = 'gallery-item';
        mediaItem.dataset.mediaId = item.id;
        mediaItem.onclick = () => showMediaModal(item);
        
        const isVideo = item.mime_type && item.mime_type.startsWith('video/');
        const mediaElement = isVideo ? 
            `<video src="/uploads/${item.filename}" preload="metadata"></video>` :
            `<img src="/uploads/${item.filename}" alt="${item.original_name}">`;

        const eventName = item.event ? item.event.name : 'No Event';
        const uploadDate = new Date(item.created_at).toLocaleDateString();

        mediaItem.innerHTML = `
            <div class="media-selection hidden">
                <label class="media-checkbox">
                    <input type="checkbox" onchange="toggleMediaSelection(${item.id}, this.checked)">
                    <span class="checkmark"></span>
                </label>
            </div>
            ${mediaElement}
            <div class="gallery-overlay">
                <h4>${eventName}</h4>
                <p>${uploadDate}</p>
            </div>
        `;
        
        grid.appendChild(mediaItem);
    });
}

// Append user uploads (for pagination)
function appendMyUploads(media) {
    const grid = document.getElementById('myUploadsGrid');
    if (!grid) return;

    if (media.length === 0) {
        return;
    }

    // Prepare new items, checking for duplicates
    media.forEach(item => {
        // Check if this item already exists in the grid to prevent duplication
        const existingItem = grid.querySelector(`[data-media-id="${item.id}"]`);
        if (existingItem) {
            console.log('Skipping duplicate item:', item.id);
            return; // Skip this item if it already exists
        }

        const mediaItem = document.createElement('div');
        mediaItem.className = 'gallery-item';
        mediaItem.dataset.mediaId = item.id;
        mediaItem.onclick = () => showMediaModal(item);
        
        const isVideo = item.mime_type && item.mime_type.startsWith('video/');
        const mediaElement = isVideo ? 
            `<video src="/uploads/${item.filename}" preload="metadata"></video>` :
            `<img src="/uploads/${item.filename}" alt="${item.original_name}">`;

        const eventName = item.event ? item.event.name : 'No Event';
        const uploadDate = new Date(item.created_at).toLocaleDateString();

        mediaItem.innerHTML = `
            <div class="media-selection hidden">
                <label class="media-checkbox">
                    <input type="checkbox" onchange="toggleMediaSelection(${item.id}, this.checked)">
                    <span class="checkmark"></span>
                </label>
            </div>
            ${mediaElement}
            <div class="gallery-overlay">
                <h4>${eventName}</h4>
                <p>${uploadDate}</p>
            </div>
        `;
        
        grid.appendChild(mediaItem);
    });
}

// Setup My Uploads scroll handling
function setupMyUploadsScroll() {
    const myUploadsSection = document.getElementById('myUploadsSection');
    if (!myUploadsSection) return;
    
    let scrollTimeout;
    
    function handleMyUploadsScroll() {
        if (scrollTimeout) {
            clearTimeout(scrollTimeout);
        }
        
        // Add a 100ms delay to debounce multiple rapid scroll calls
        scrollTimeout = setTimeout(() => {
            const scrollTop = myUploadsSection.scrollTop;
            const scrollHeight = myUploadsSection.scrollHeight;
            const clientHeight = myUploadsSection.clientHeight;
            
            // Load more when user is near bottom (within 100px)
            if (scrollHeight - scrollTop - clientHeight < 100 && !isLoadingMyUploads && hasMoreMyUploads) {
                loadMoreMyUploads();
            }
        }, 100);
    }
    
    myUploadsSection.addEventListener('scroll', handleMyUploadsScroll);
}

// Toggle media selection
function toggleMediaSelection(mediaId, isSelected) {
    if (isSelected) {
        selectedMediaIds.add(mediaId);
    } else {
        selectedMediaIds.delete(mediaId);
    }
    updateDeleteButton();
}

// Toggle select all
function toggleSelectAll(checked) {
    const checkboxes = document.querySelectorAll('#myUploadsGrid .media-checkbox input[type="checkbox"]');
    checkboxes.forEach(checkbox => {
        checkbox.checked = checked;
        const mediaId = parseInt(checkbox.closest('.gallery-item').dataset.mediaId);
        if (checked) {
            selectedMediaIds.add(mediaId);
        } else {
            selectedMediaIds.delete(mediaId);
        }
    });
    updateDeleteButton();
}

// Update delete button state
function updateDeleteButton() {
    const deleteBtn = document.getElementById('deleteSelectedBtn');
    if (deleteBtn) {
        deleteBtn.disabled = selectedMediaIds.size === 0;
    }
}

// Delete selected media
async function deleteSelectedMedia() {
    if (selectedMediaIds.size === 0) return;
    
    const confirmed = confirm(`Are you sure you want to delete ${selectedMediaIds.size} selected media items?`);
    if (!confirmed) return;
    
    const deleteBtn = document.getElementById('deleteSelectedBtn');
    if (deleteBtn) {
        deleteBtn.disabled = true;
        deleteBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Deleting...';
    }
    
    let successCount = 0;
    let failedCount = 0;
    
    for (const mediaId of selectedMediaIds) {
        try {
            const response = await fetch(`/api/media/${mediaId}`, {
                method: 'DELETE',
                headers: {
                    'Authorization': `Bearer ${window.auth.getToken()}`
                }
            });
            
            if (response.ok) {
                successCount++;
                // Remove from display
                const mediaItem = document.querySelector(`[data-media-id="${mediaId}"]`);
                if (mediaItem) {
                    mediaItem.remove();
                }
            } else {
                failedCount++;
                const error = await response.json();
                console.error(`Failed to delete media ${mediaId}:`, error);
            }
        } catch (error) {
            failedCount++;
            console.error(`Error deleting media ${mediaId}:`, error);
        }
    }
    
    // Clear selection
    selectedMediaIds.clear();
    updateDeleteButton();
    
    // Show results
    if (successCount > 0) {
        showAlert(`${successCount} media items deleted successfully!`, 'success');
        if (failedCount > 0) {
            showAlert(`${failedCount} items failed to delete`, 'warning');
        }
        
        // Refresh the display
        loadMyUploads();
    } else {
        showAlert('Failed to delete any media items', 'error');
    }
    
    // Reset button
    if (deleteBtn) {
        deleteBtn.disabled = false;
        deleteBtn.innerHTML = 'Delete Selected';
    }
}

// Delete media from modal
async function deleteMediaFromModal(mediaId) {
    const confirmed = confirm('Are you sure you want to delete this media item?');
    if (!confirmed) return;
    
    try {
        const response = await fetch(`/api/media/${mediaId}`, {
            method: 'DELETE',
            headers: {
                'Authorization': `Bearer ${window.auth.getToken()}`
            }
        });
        
        if (response.ok) {
            showAlert('Media deleted successfully!', 'success');
            closeMediaModal();
            
            // Remove from display
            const mediaItem = document.querySelector(`[data-media-id="${mediaId}"]`);
            if (mediaItem) {
                mediaItem.remove();
            }
            
            // Refresh the display
            loadMyUploads();
        } else {
            const error = await response.json();
            showAlert(error.error || 'Failed to delete media', 'error');
        }
    } catch (error) {
        console.error('Delete media error:', error);
        showAlert('Failed to delete media. Please try again.', 'error');
    }
}

// Toggle manage mode
function toggleManageMode() {
    const manageControls = document.getElementById('manageControls');
    const mediaSelections = document.querySelectorAll('.media-selection');
    const selectAllContainer = document.getElementById('selectAllContainer');
    
    if (manageControls.classList.contains('hidden')) {
        // Show manage controls
        manageControls.classList.remove('hidden');
        mediaSelections.forEach(selection => selection.classList.remove('hidden'));
        if (selectAllContainer) selectAllContainer.style.display = 'flex';
    } else {
        // Hide manage controls
        manageControls.classList.add('hidden');
        mediaSelections.forEach(selection => selection.classList.add('hidden'));
        if (selectAllContainer) selectAllContainer.style.display = 'none';
        
        // Clear selection
        selectedMediaIds.clear();
        updateDeleteButton();
        
        // Uncheck all checkboxes
        const checkboxes = document.querySelectorAll('#myUploadsGrid .media-checkbox input[type="checkbox"]');
        checkboxes.forEach(checkbox => {
            checkbox.checked = false;
        });
    }
}

// Filter user uploads
function filterMyUploads() {
    const eventFilter = document.getElementById('myUploadsEventFilter');
    const searchInput = document.getElementById('myUploadsSearchInput');
    const sortSelect = document.getElementById('myUploadsSortSelect');
    
    const eventId = eventFilter ? eventFilter.value : '';
    const searchTerm = searchInput ? searchInput.value.toLowerCase() : '';
    const sortOrder = sortSelect ? sortSelect.value : 'desc';
    
    // Apply filters to existing data
    let filteredMedia = allMyUploads.filter(item => {
        const matchesEvent = !eventId || item.event_id == eventId;
        const matchesSearch = !searchTerm || 
            item.original_name.toLowerCase().includes(searchTerm) ||
            (item.event && item.event.name.toLowerCase().includes(searchTerm));
        
        return matchesEvent && matchesSearch;
    });
    
    // Apply sorting
    filteredMedia.sort((a, b) => {
        const dateA = new Date(a.created_at);
        const dateB = new Date(b.created_at);
        return sortOrder === 'desc' ? dateB - dateA : dateA - dateB;
    });
    
    // Display filtered results
    displayMyUploads(filteredMedia, true);
}

// Reset My Uploads filters
function resetMyUploadsFilters() {
    const eventFilter = document.getElementById('myUploadsEventFilter');
    const searchInput = document.getElementById('myUploadsSearchInput');
    const sortSelect = document.getElementById('myUploadsSortSelect');
    
    if (eventFilter) eventFilter.value = '';
    if (searchInput) searchInput.value = '';
    if (sortSelect) sortSelect.value = 'desc';
    
    // Reload original data
    loadMyUploads();
}

// Populate event filter
function populateMyUploadsEventFilter() {
    const eventFilter = document.getElementById('myUploadsEventFilter');
    if (!eventFilter) return;
    
    // Get unique events from user's uploads
    const events = [...new Set(allMyUploads.map(item => item.event).filter(Boolean))];
    
    eventFilter.innerHTML = '<option value="">All Events</option>';
    events.forEach(event => {
        const option = document.createElement('option');
        option.value = event.id;
        option.textContent = event.name;
        eventFilter.appendChild(option);
    });
}

// Export functions for use in other modules
window.myUploads = {
    initMyUploads,
    loadMyUploads,
    loadMoreMyUploads,
    displayMyUploads,
    appendMyUploads,
    setupMyUploadsScroll,
    toggleMediaSelection,
    toggleSelectAll,
    updateDeleteButton,
    deleteSelectedMedia,
    deleteMediaFromModal,
    toggleManageMode,
    filterMyUploads,
    resetMyUploadsFilters,
    populateMyUploadsEventFilter
};
