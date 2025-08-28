// Upload Module for Wedding Share Application

// Upload area event handlers
function handleUploadAreaClick() {
    document.getElementById('fileInput').click();
}

function handleDragOver(e) {
    e.preventDefault();
    e.currentTarget.classList.add('dragover');
}

function handleDragLeave(e) {
    e.preventDefault();
    e.currentTarget.classList.remove('dragover');
}

function handleDrop(e) {
    e.preventDefault();
    e.currentTarget.classList.remove('dragover');
    
    const files = e.dataTransfer.files;
    if (files.length > 0) {
        document.getElementById('fileInput').files = files;
        handleFileSelect();
    }
}

function handleFileSelect() {
    const fileInput = document.getElementById('fileInput');
    const selectedFiles = document.getElementById('selectedFiles');
    
    if (!fileInput.files || fileInput.files.length === 0) {
        selectedFiles.classList.add('hidden');
        return;
    }
    
    selectedFiles.classList.remove('hidden');
    selectedFiles.innerHTML = '';
    
    const files = Array.from(fileInput.files);
    files.forEach((file, index) => {
        const fileItem = document.createElement('div');
        fileItem.className = 'file-item';
        
        const fileIcon = document.createElement('div');
        fileIcon.className = 'file-icon';
        fileIcon.innerHTML = file.type.startsWith('image/') ? '<i class="fas fa-image"></i>' : '<i class="fas fa-video"></i>';
        
        const fileDetails = document.createElement('div');
        fileDetails.className = 'file-details';
        
        const fileName = document.createElement('div');
        fileName.className = 'file-name';
        fileName.textContent = file.name;
        
        const fileSize = document.createElement('div');
        fileSize.className = 'file-size';
        fileSize.textContent = formatFileSize(file.size);
        
        fileDetails.appendChild(fileName);
        fileDetails.appendChild(fileSize);
        
        const removeFile = document.createElement('button');
        removeFile.className = 'remove-file';
        removeFile.innerHTML = '<i class="fas fa-times"></i>';
        removeFile.onclick = () => removeFileItem(index);
        
        fileItem.appendChild(fileIcon);
        fileItem.appendChild(fileDetails);
        fileItem.appendChild(removeFile);
        
        selectedFiles.appendChild(fileItem);
    });
    
    // Enable upload button
    document.getElementById('uploadBtn').disabled = false;
}

function removeFileItem(index) {
    const fileInput = document.getElementById('fileInput');
    const dt = new DataTransfer();
    const files = Array.from(fileInput.files);
    
    files.forEach((file, i) => {
        if (i !== index) {
            dt.items.add(file);
        }
    });
    
    fileInput.files = dt.files;
    handleFileSelect();
}

function formatFileSize(bytes) {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

// Main upload function
async function handleUpload(e) {
    e.preventDefault();
    
    const fileInput = document.getElementById('fileInput');
    if (!fileInput || !fileInput.files || !fileInput.files.length) {
        showAlert('Please select files to upload', 'error');
        return;
    }

    const eventSelect = document.getElementById('eventSelect');
    const tagsInput = document.getElementById('tagsInput');
    const visibilityRadios = document.querySelectorAll('input[name="visibility"]');
    
    if (!eventSelect || !tagsInput || visibilityRadios.length === 0) {
        showAlert('Upload form elements not found', 'error');
        return;
    }

    // Get selected visibility value
    let selectedVisibility = 'public';
    visibilityRadios.forEach(radio => {
        if (radio.checked) {
            selectedVisibility = radio.value;
        }
    });

    const files = Array.from(fileInput.files);
    const totalFiles = files.length;
    let uploadedCount = 0;
    let failedCount = 0;
    const failedFiles = [];

    // Disable upload button and show progress
    const uploadBtn = document.getElementById('uploadBtn');
    uploadBtn.disabled = true;
    uploadBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Uploading...';

    // Show progress section
    const selectedFilesDiv = document.getElementById('selectedFiles');
    const progressSection = document.createElement('div');
    progressSection.className = 'upload-progress';
    progressSection.innerHTML = `
        <h4>Upload Progress</h4>
        ${files.map((file, index) => `
            <div class="progress-item" data-file="${index}">
                <div class="progress-text">${file.name} - <span class="status">Pending</span></div>
                <div class="progress-bar">
                    <div class="progress-fill" style="width: 0%"></div>
                </div>
            </div>
        `).join('')}
    `;
    selectedFilesDiv.appendChild(progressSection);

    // Upload files one by one
    for (let i = 0; i < files.length; i++) {
        const file = files[i];
        const progressItem = progressSection.querySelector(`[data-file="${i}"]`);
        const progressFill = progressItem.querySelector('.progress-fill');
        const statusSpan = progressItem.querySelector('.status');

        try {
            statusSpan.textContent = 'Uploading...';
            progressFill.style.width = '50%';

            const formData = new FormData();
            formData.append('file', file);
            formData.append('event_id', eventSelect.value);
            formData.append('tags', tagsInput.value);
            formData.append('is_private', selectedVisibility === 'private');

            const response = await fetch('/api/media/upload', {
                method: 'POST',
                headers: { 'Authorization': `Bearer ${window.auth.getToken()}` },
                body: formData
            });

            if (response.ok) {
                uploadedCount++;
                statusSpan.textContent = 'Success';
                progressFill.style.width = '100%';
                progressFill.style.background = 'var(--success-color)';
            } else {
                failedCount++;
                const error = await response.json();
                failedFiles.push({ name: file.name, error: error.error || 'Upload failed' });
                statusSpan.textContent = 'Failed';
                progressFill.style.background = 'var(--error-color)';
            }
        } catch (error) {
            failedCount++;
            failedFiles.push({ name: file.name, error: 'Network error' });
            statusSpan.textContent = 'Failed';
            progressFill.style.background = 'var(--error-color)';
        }
    }

    // Show final results
    if (failedCount === 0) {
        showAlert(`All ${totalFiles} files uploaded successfully!`, 'success');
    } else if (uploadedCount === 0) {
        showAlert(`All ${totalFiles} files failed to upload`, 'error');
    } else {
        showAlert(`${uploadedCount} files uploaded successfully, ${failedCount} failed`, 'warning');
    }

    // Reset form and refresh displays
    document.getElementById('uploadForm').reset();
    document.getElementById('selectedFiles').classList.add('hidden');
    resetUploadArea();
    document.getElementById('uploadBtn').disabled = true;
    document.getElementById('uploadBtn').innerHTML = 'Upload All Files';
    
    // Redirect to My Uploads page after successful upload (if any files were uploaded)
    if (uploadedCount > 0) {
        setTimeout(() => {
            showSection('myUploads');
            // Update navigation active state
            document.querySelectorAll('.nav-links a').forEach(link => {
                link.classList.remove('active');
            });
            document.querySelector('.nav-links a[onclick*="myUploads"]').classList.add('active');
            
            // Load the user's uploads to show the newly uploaded media
            if (window.myUploads && window.myUploads.loadMyUploads) {
                window.myUploads.loadMyUploads();
            }
        }, 1500); // 1.5 second delay to show success message
    } else {
        // If no files were uploaded, just refresh current displays
        if (window.gallery && window.gallery.loadMediaFeed) {
            window.gallery.loadMediaFeed();
        }
        
        // Also refresh gallery if it's currently visible
        const gallerySection = document.getElementById('gallerySection');
        if (gallerySection && !gallerySection.classList.contains('hidden')) {
            if (window.gallery && window.gallery.loadGalleryMedia) {
                window.gallery.loadGalleryMedia();
            }
        }
    }
}

// Reset upload area
function resetUploadArea() {
    const uploadArea = document.getElementById('uploadArea');
    const fileInput = document.getElementById('fileInput');
    const uploadBtn = document.getElementById('uploadBtn');
    const selectedFilesDiv = document.getElementById('selectedFiles');
    
    if (uploadArea) {
        // Only update the content, not the entire innerHTML
        const uploadIcon = uploadArea.querySelector('.upload-icon');
        const uploadText = uploadArea.querySelector('.upload-text');
        const uploadHint = uploadArea.querySelector('.upload-hint');
        
        if (uploadIcon) uploadIcon.innerHTML = '<i class="fas fa-cloud-upload-alt"></i>';
        if (uploadText) uploadText.textContent = 'Click to upload or drag and drop multiple files';
        if (uploadHint) uploadHint.textContent = 'Supports: JPG, PNG, GIF, MP4, AVI (Max: 50MB per file)';
    }
    if (uploadBtn) {
        uploadBtn.disabled = true;
        uploadBtn.innerHTML = 'Upload All Files';
    }
    
    // Set up file upload event listeners
    if (uploadArea && fileInput) {
        console.log('Setting up event listeners');
        // Remove existing listeners to avoid duplicates
        uploadArea.removeEventListener('click', handleUploadAreaClick);
        uploadArea.removeEventListener('dragover', handleDragOver);
        uploadArea.removeEventListener('dragleave', handleDragLeave);
        uploadArea.removeEventListener('drop', handleDrop);
        fileInput.removeEventListener('change', handleFileSelect);
        
        // Add new listeners
        uploadArea.addEventListener('click', handleUploadAreaClick);
        uploadArea.addEventListener('dragover', handleDragOver);
        uploadArea.addEventListener('dragleave', handleDragLeave);
        uploadArea.addEventListener('drop', handleDrop);
        fileInput.addEventListener('change', handleFileSelect);
        
        console.log('Event listeners set up successfully');
    } else {
        console.log('Cannot set up event listeners - missing elements');
    }
}

// Initialize upload functionality
function initUpload() {
    resetUploadArea();
}

// Export functions for use in other modules
window.upload = {
    initUpload,
    handleUpload,
    handleUploadAreaClick,
    handleDragOver,
    handleDragLeave,
    handleDrop,
    handleFileSelect,
    removeFileItem,
    resetUploadArea,
    formatFileSize
};
