// Quick Capture Module for Wedding Share Application

let stream = null;
let capturedImage = null;
let capturedVideo = null;
let isCameraOpen = false;
let isPhotoTaken = false;

// Initialize quick capture functionality
function initQuickCapture() {
    populateQuickEventSelect();
    setupCameraDetection();
}

// Show quick photo modal
function showQuickPhotoModal() {
    const modal = document.getElementById('quickPhotoModal');
    if (modal) {
        modal.classList.add('show');
        resetCameraState();
    }
}

// Close quick photo modal
function closeQuickPhotoModal() {
    const modal = document.getElementById('quickPhotoModal');
    if (modal) {
        modal.classList.remove('show');
        resetCameraState();
    }
}

// Reset camera state
function resetCameraState() {
    isPhotoTaken = false;
    capturedImage = null;
    capturedVideo = null;
    
    // Reset button text
    const captureBtn = document.getElementById('captureBtn');
    if (captureBtn) {
        captureBtn.textContent = 'Take Photo';
        captureBtn.className = 'btn btn-success';
    }
    
    // Reset preview
    const preview = document.getElementById('cameraPreview');
    if (preview) {
        preview.innerHTML = '';
    }
    
    // Stop camera stream
    if (stream) {
        stream.getTracks().forEach(track => track.stop());
        stream = null;
        isCameraOpen = false;
    }
    
    // Reset mobile camera sections
    const mobileCameraSection = document.getElementById('mobileCameraSection');
    const mobileRetakeSection = document.getElementById('mobileRetakeSection');
    if (mobileCameraSection) mobileCameraSection.classList.remove('hidden');
    if (mobileRetakeSection) mobileRetakeSection.classList.remove('show');
}

// Setup camera detection
function setupCameraDetection() {
    const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
    
    if (isMobile) {
        // Show mobile camera options
        const jsCameraSection = document.getElementById('jsCameraSection');
        const mobileCameraSection = document.getElementById('mobileCameraSection');
        
        if (jsCameraSection) jsCameraSection.classList.add('hidden');
        if (mobileCameraSection) mobileCameraSection.classList.remove('hidden');
    } else {
        // Show JavaScript camera option
        const jsCameraSection = document.getElementById('jsCameraSection');
        const mobileCameraSection = document.getElementById('mobileCameraSection');
        
        if (jsCameraSection) jsCameraSection.classList.remove('hidden');
        if (mobileCameraSection) mobileCameraSection.classList.add('hidden');
    }
}

// Open camera for JavaScript access
async function openCamera() {
    if (isCameraOpen) return;
    
    try {
        // Check if we're on a local domain or HTTPS
        const isLocalDomain = window.location.hostname === 'localhost' || 
                             window.location.hostname === '127.0.0.1' ||
                             window.location.hostname === 'weddingshare.local' ||
                             /^192\.168\.\d+\.\d+$/.test(window.location.hostname) ||
                             window.location.protocol === 'https:';
        
        if (!isLocalDomain) {
            showAlert('Camera access requires HTTPS or a local domain. Please use https:// or localhost.', 'warning');
            return;
        }
        
        // Try to get camera access
        stream = await navigator.mediaDevices.getUserMedia({ 
            video: { 
                facingMode: 'environment',
                width: { ideal: 1280 },
                height: { ideal: 720 }
            } 
        });
        
        const preview = document.getElementById('cameraPreview');
        if (preview) {
            const video = document.createElement('video');
            video.srcObject = stream;
            video.autoplay = true;
            video.playsInline = true;
            preview.appendChild(video);
        }
        
        isCameraOpen = true;
        
        // Change button to "Take Photo"
        const captureBtn = document.getElementById('captureBtn');
        if (captureBtn) {
            captureBtn.textContent = 'Take Photo';
            captureBtn.className = 'btn btn-success';
        }
        
    } catch (error) {
        console.error('Camera access error:', error);
        
        if (error.name === 'NotAllowedError') {
            showAlert('Camera access denied. Please allow camera access and try again.', 'error');
        } else if (error.name === 'NotFoundError') {
            showAlert('No camera found on this device.', 'error');
        } else if (error.name === 'NotSupportedError') {
            showAlert('Camera API not supported on this device/browser.', 'error');
        } else {
            showAlert('Failed to access camera. Please try again.', 'error');
        }
    }
}

// Handle capture button click
function handleCaptureClick() {
    if (!isCameraOpen && !isPhotoTaken) {
        openCamera();
    } else if (isCameraOpen && !isPhotoTaken) {
        capturePhoto();
    } else if (isPhotoTaken) {
        retakePhoto();
    }
}

// Capture photo
function capturePhoto() {
    if (!stream) return;
    
    try {
        const video = document.querySelector('#cameraPreview video');
        if (!video) return;
        
        const canvas = document.createElement('canvas');
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        
        const ctx = canvas.getContext('2d');
        ctx.drawImage(video, 0, 0);
        
        capturedImage = canvas.toBlob(blob => {
            // Stop camera stream
            stream.getTracks().forEach(track => track.stop());
            stream = null;
            isCameraOpen = false;
            
            // Show captured image
            const preview = document.getElementById('cameraPreview');
            if (preview) {
                preview.innerHTML = '';
                const img = document.createElement('img');
                img.src = URL.createObjectURL(blob);
                preview.appendChild(img);
            }
            
            // Change button to "Retake"
            const captureBtn = document.getElementById('captureBtn');
            if (captureBtn) {
                captureBtn.textContent = 'Retake';
                captureBtn.className = 'btn btn-warning';
            }
            
            isPhotoTaken = true;
        }, 'image/jpeg', 0.8);
        
    } catch (error) {
        console.error('Photo capture error:', error);
        showAlert('Failed to capture photo. Please try again.', 'error');
    }
}

// Retake photo
function retakePhoto() {
    resetCameraState();
    openCamera();
}

// Upload quick media
async function uploadQuickMedia() {
    const eventSelect = document.getElementById('quickEventSelect');
    const tagsInput = document.getElementById('quickTagsInput');
    
    if (!eventSelect || !tagsInput) {
        showAlert('Form elements not found', 'error');
        return;
    }
    
    if (!eventSelect.value) {
        showAlert('Please select an event', 'error');
        return;
    }
    
    let mediaFile = null;
    let fileName = '';
    
    if (capturedImage) {
        // Convert blob to file
        mediaFile = new File([capturedImage], `quick_photo_${Date.now()}.jpg`, { type: 'image/jpeg' });
        fileName = mediaFile.name;
    } else if (capturedVideo) {
        mediaFile = capturedVideo;
        fileName = capturedVideo.name;
    } else {
        showAlert('No media captured', 'error');
        return;
    }
    
    const uploadBtn = document.getElementById('uploadQuickBtn');
    if (uploadBtn) {
        uploadBtn.disabled = true;
        uploadBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Uploading...';
    }
    
    try {
        const formData = new FormData();
        formData.append('file', mediaFile);
        formData.append('event_id', eventSelect.value);
        formData.append('tags', tagsInput.value);
        formData.append('is_private', false);
        
        const response = await fetch('/api/media/upload', {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${window.auth.getToken()}`
            },
            body: formData
        });
        
        if (response.ok) {
            showAlert('Media uploaded successfully!', 'success');
            
            // Close modal and redirect to My Uploads
            setTimeout(() => {
                closeQuickPhotoModal();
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
            const error = await response.json();
            showAlert(error.error || 'Upload failed', 'error');
        }
    } catch (error) {
        console.error('Quick upload error:', error);
        showAlert('Upload failed. Please try again.', 'error');
    } finally {
        if (uploadBtn) {
            uploadBtn.disabled = false;
            uploadBtn.innerHTML = 'Upload Media';
        }
    }
}

// Handle mobile camera input
function handleMobileCameraInput(input) {
    const file = input.files[0];
    if (!file) return;
    
    if (file.type.startsWith('image/')) {
        capturedImage = file;
        showMobilePreview(file, 'image');
    } else if (file.type.startsWith('video/')) {
        capturedVideo = file;
        showMobilePreview(file, 'video');
    }
    
    // Show retake section
    const mobileCameraSection = document.getElementById('mobileCameraSection');
    const mobileRetakeSection = document.getElementById('mobileRetakeSection');
    
    if (mobileCameraSection) mobileCameraSection.classList.add('hidden');
    if (mobileRetakeSection) mobileRetakeSection.classList.add('show');
}

// Show mobile preview
function showMobilePreview(file, type) {
    const preview = document.getElementById('mobilePreview');
    if (!preview) return;
    
    preview.innerHTML = '';
    
    if (type === 'image') {
        const img = document.createElement('img');
        img.src = URL.createObjectURL(file);
        img.style.width = '100%';
        img.style.height = 'auto';
        img.style.borderRadius = '8px';
        preview.appendChild(img);
    } else if (type === 'video') {
        const video = document.createElement('video');
        video.src = URL.createObjectURL(file);
        video.controls = true;
        video.style.width = '100%';
        video.style.height = 'auto';
        video.style.borderRadius = '8px';
        preview.appendChild(video);
    }
}

// Retake mobile media
function retakeMobileMedia() {
    const mobileCameraSection = document.getElementById('mobileCameraSection');
    const mobileRetakeSection = document.getElementById('mobileRetakeSection');
    
    if (mobileCameraSection) mobileCameraSection.classList.remove('hidden');
    if (mobileRetakeSection) mobileRetakeSection.classList.remove('show');
    
    // Reset captured media
    capturedImage = null;
    capturedVideo = null;
    
    // Clear file inputs
    const photoInput = document.getElementById('mobilePhotoInput');
    const videoInput = document.getElementById('mobileVideoInput');
    
    if (photoInput) photoInput.value = '';
    if (videoInput) videoInput.value = '';
    
    // Clear preview
    const preview = document.getElementById('mobilePreview');
    if (preview) preview.innerHTML = '';
}

// Populate quick event select
async function populateQuickEventSelect() {
    const eventSelect = document.getElementById('quickEventSelect');
    if (!eventSelect) return;
    
    try {
        const response = await fetch('/api/events');
        if (response.ok) {
            const data = await response.json();
            const events = data.events || [];
            
            eventSelect.innerHTML = '<option value="">Select an Event</option>';
            events.forEach(event => {
                const option = document.createElement('option');
                option.value = event.id;
                option.textContent = event.name;
                eventSelect.appendChild(option);
            });
        }
    } catch (error) {
        console.error('Failed to load events:', error);
    }
}

// Test camera access
function testCameraAccess() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        showAlert('Camera API not supported on this device/browser. Please use the mobile camera option.', 'warning');
        return false;
    }
    return true;
}

// Export functions for use in other modules
window.quickCapture = {
    initQuickCapture,
    showQuickPhotoModal,
    closeQuickPhotoModal,
    resetCameraState,
    setupCameraDetection,
    openCamera,
    handleCaptureClick,
    capturePhoto,
    retakePhoto,
    uploadQuickMedia,
    handleMobileCameraInput,
    showMobilePreview,
    retakeMobileMedia,
    populateQuickEventSelect,
    testCameraAccess
};
