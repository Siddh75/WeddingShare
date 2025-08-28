// Main JavaScript for Wedding Share Application

// Global variables
let currentSection = 'home';

// Initialize application when DOM is loaded
document.addEventListener('DOMContentLoaded', function() {
    console.log('Wedding Share Application Initializing...');
    
    // Initialize all modules
    initApplication();
    
    // Set up global event listeners
    setupGlobalEventListeners();
    
    console.log('Wedding Share Application Initialized Successfully!');
});

// Initialize application
function initApplication() {
    try {
        // Initialize authentication first
        if (window.auth && window.auth.initAuth) {
            window.auth.initAuth();
        } else {
            console.error('Auth module not found');
        }
        
        // Initialize other modules
        if (window.upload && window.upload.initUpload) {
            window.upload.initUpload();
        }
        
        if (window.quickCapture && window.quickCapture.initQuickCapture) {
            window.quickCapture.initQuickCapture();
        }
        
        // Initialize home section
        initHomeSection();
        
        // Set up document click handler for dropdowns
        document.addEventListener('click', function(event) {
            if (window.auth && window.auth.handleDocumentClick) {
                window.auth.handleDocumentClick(event);
            }
        });
        
    } catch (error) {
        console.error('Application initialization error:', error);
        showAlert('Failed to initialize application. Please refresh the page.', 'error');
    }
}

// Initialize home section
function initHomeSection() {
    // Populate event select for upload form
    if (window.utils && window.utils.populateEventSelect) {
        window.utils.populateEventSelect('eventSelect');
    }
    
    // Set up home section event listeners
    setupHomeSectionListeners();
}

// Setup home section event listeners
function setupHomeSectionListeners() {
    // Quick Photo card click
    const quickPhotoCard = document.querySelector('.card[onclick*="showQuickPhotoModal"]');
    if (quickPhotoCard) {
        quickPhotoCard.addEventListener('click', function(e) {
            e.preventDefault();
            if (window.quickCapture && window.quickCapture.showQuickPhotoModal) {
                window.quickCapture.showQuickPhotoModal();
            }
        });
    }
}

// Setup global event listeners
function setupGlobalEventListeners() {
    // Handle window resize
    window.addEventListener('resize', debounce(function() {
        // Handle responsive layout changes
        handleWindowResize();
    }, 250));
    
    // Handle page visibility change
    document.addEventListener('visibilitychange', function() {
        if (document.visibilityState === 'visible') {
            // Page became visible, refresh data if needed
            handlePageVisibilityChange();
        }
    });
    
    // Handle beforeunload
    window.addEventListener('beforeunload', function() {
        // Clean up resources
        cleanupBeforeUnload();
    });
}

// Handle window resize
function handleWindowResize() {
    // Adjust masonry layout if needed
    if (window.gallery && window.gallery.triggerMasonryReflow) {
        window.gallery.triggerMasonryReflow();
    }
    
    // Adjust mobile navigation if needed
    adjustMobileNavigation();
}

// Handle page visibility change
function handlePageVisibilityChange() {
    // Refresh authentication if needed
    if (window.auth && window.auth.getToken) {
        const token = window.auth.getToken();
        if (token) {
            // Check if token is still valid
            if (window.auth && window.auth.getProfile) {
                window.auth.getProfile();
            }
        }
    }
}

// Cleanup before unload
function cleanupBeforeUnload() {
    // Stop camera streams
    if (window.quickCapture) {
        window.quickCapture.resetCameraState();
    }
    
    // Clear any intervals or timeouts
    // (Add any cleanup code here)
}

// Adjust mobile navigation
function adjustMobileNavigation() {
    const navContainer = document.querySelector('.nav-container');
    if (!navContainer) return;
    
    const isMobile = window.innerWidth <= 768;
    
    if (isMobile) {
        // Mobile-specific navigation adjustments
        navContainer.classList.add('mobile-nav');
    } else {
        // Desktop navigation
        navContainer.classList.remove('mobile-nav');
    }
}

// Debounce function for performance
function debounce(func, wait) {
    let timeout;
    return function executedFunction(...args) {
        const later = () => {
            clearTimeout(timeout);
            func(...args);
        };
        clearTimeout(timeout);
        timeout = setTimeout(later, wait);
    };
}

// Error boundary for unhandled errors
window.addEventListener('error', function(event) {
    console.error('Unhandled error:', event.error);
    
    // Show user-friendly error message
    if (window.utils && window.utils.showAlert) {
        window.utils.showAlert('An unexpected error occurred. Please refresh the page.', 'error');
    }
});

// Unhandled promise rejection handler
window.addEventListener('unhandledrejection', function(event) {
    console.error('Unhandled promise rejection:', event.reason);
    
    // Show user-friendly error message
    if (window.utils && window.utils.showAlert) {
        window.utils.showAlert('A network error occurred. Please check your connection and try again.', 'error');
    }
});

// Export main functions for global access
window.main = {
    initApplication,
    initHomeSection,
    setupGlobalEventListeners,
    handleWindowResize,
    handlePageVisibilityChange,
    cleanupBeforeUnload,
    adjustMobileNavigation
};
