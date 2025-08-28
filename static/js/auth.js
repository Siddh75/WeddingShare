// Authentication Module for Wedding Share Application

let authToken = null;
let currentUser = null;

// Initialize authentication
function initAuth() {
    authToken = localStorage.getItem('authToken');
    if (authToken) {
        getProfile();
    } else {
        showLoginSection();
    }
}

// Guest access function
async function guestAccess() {
    try {
        const response = await fetch('/api/auth/guest', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            }
        });

        if (response.ok) {
            const data = await response.json();
            authToken = data.token;
            localStorage.setItem('authToken', data.token);
            currentUser = data.user;
            
            showAuthenticatedSections();
            showSection('home');
            updateUserInfo();
        } else {
            const error = await response.json();
            showAlert(error.error || 'Guest access failed', 'error');
        }
    } catch (error) {
        console.error('Guest access error:', error);
        showAlert('Guest access failed. Please try again.', 'error');
    }
}

// Login function
async function login() {
    const email = document.getElementById('email').value;
    const password = document.getElementById('password').value;

    if (!email || !password) {
        showAlert('Please fill in all fields', 'error');
        return;
    }

    try {
        const response = await fetch('/api/auth/login', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ email, password })
        });

        if (response.ok) {
            const data = await response.json();
            authToken = data.token;
            localStorage.setItem('authToken', data.token);
            currentUser = data.user;
            
            showAuthenticatedSections();
            showSection('home');
            updateUserInfo();
            
            // Clear form
            document.getElementById('loginForm').reset();
        } else {
            const error = await response.json();
            showAlert(error.error || 'Login failed', 'error');
        }
    } catch (error) {
        console.error('Login error:', error);
        showAlert('Login failed. Please try again.', 'error');
    }
}

// Get user profile
async function getProfile() {
    if (!authToken) return;

    try {
        const response = await fetch('/api/auth/profile', {
            headers: {
                'Authorization': `Bearer ${authToken}`
            }
        });

        if (response.ok) {
            const user = await response.json();
            currentUser = user;
            showAuthenticatedSections();
            updateUserInfo();
        } else {
            // Token might be expired
            logout();
        }
    } catch (error) {
        console.error('Get profile error:', error);
        logout();
    }
}

// Update user profile
async function updateProfile() {
    const name = document.getElementById('profileName').value;
    const email = document.getElementById('profileEmail').value;

    if (!name || !email) {
        showAlert('Please fill in all fields', 'error');
        return;
    }

    try {
        const response = await fetch('/api/auth/profile', {
            method: 'PUT',
            headers: {
                'Authorization': `Bearer ${authToken}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ name, email })
        });

        if (response.ok) {
            const user = await response.json();
            currentUser = user;
            updateUserInfo();
            showAlert('Profile updated successfully!', 'success');
        } else {
            const error = await response.json();
            showAlert(error.error || 'Profile update failed', 'error');
        }
    } catch (error) {
        console.error('Update profile error:', error);
        showAlert('Profile update failed. Please try again.', 'error');
    }
}

// Logout function
async function logout() {
    try {
        if (authToken) {
            await fetch('/api/auth/logout', {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${authToken}`
                }
            });
        }
    } catch (error) {
        console.error('Logout error:', error);
    } finally {
        // Clear local storage and reset UI
        localStorage.removeItem('authToken');
        authToken = null;
        currentUser = null;
        
        // Hide authenticated sections
        showLoginSection();
    }
}

// Show authenticated sections
function showAuthenticatedSections() {
    document.getElementById('navBar').classList.remove('hidden');
    document.getElementById('homeSection').classList.remove('hidden');
    document.getElementById('uploadSection').classList.remove('hidden');
    document.getElementById('gallerySection').classList.remove('hidden');
    document.getElementById('myUploadsSection').classList.remove('hidden');
    document.getElementById('loginSection').classList.add('hidden');
}

// Show login section
function showLoginSection() {
    document.getElementById('navBar').classList.add('hidden');
    document.getElementById('homeSection').classList.add('hidden');
    document.getElementById('uploadSection').classList.add('hidden');
    document.getElementById('gallerySection').classList.add('hidden');
    document.getElementById('myUploadsSection').classList.add('hidden');
    document.getElementById('loginSection').classList.remove('hidden');
}

// Update user info in navigation
function updateUserInfo() {
    if (!currentUser) return;

    const userAvatar = document.getElementById('userAvatar');
    const userName = document.getElementById('userName');
    const userEmail = document.getElementById('userEmail');

    if (userAvatar) {
        userAvatar.textContent = currentUser.name ? currentUser.name.charAt(0).toUpperCase() : 'U';
    }

    if (userName) {
        userName.textContent = currentUser.name || 'User';
    }

    if (userEmail) {
        userEmail.textContent = currentUser.email;
    }

    // Update admin switch if user is admin
    const adminSwitch = document.getElementById('adminSwitch');
    if (adminSwitch && currentUser.is_admin) {
        adminSwitch.style.display = 'block';
    } else if (adminSwitch) {
        adminSwitch.style.display = 'none';
    }
}

// Toggle user dropdown
function toggleUserDropdown(event) {
    event.stopPropagation();
    const dropdown = document.getElementById('userDropdown');
    dropdown.classList.toggle('hidden');
}

// Handle document click to close dropdown
function handleDocumentClick(event) {
    const dropdown = document.getElementById('userDropdown');
    const userEmail = document.getElementById('userEmail');
    
    if (!userEmail.contains(event.target) && !dropdown.contains(event.target)) {
        dropdown.classList.add('hidden');
    }
}

// Switch to admin panel
function switchToAdmin() {
    if (currentUser && currentUser.is_admin) {
        window.location.href = '/admin';
    } else {
        showAlert('Admin access required', 'error');
    }
}

// Export functions for use in other modules
window.auth = {
    initAuth,
    guestAccess,
    login,
    getProfile,
    updateProfile,
    logout,
    showAuthenticatedSections,
    showLoginSection,
    updateUserInfo,
    toggleUserDropdown,
    handleDocumentClick,
    switchToAdmin,
    getToken: () => authToken,
    getCurrentUser: () => currentUser,
    isAuthenticated: () => !!authToken
};
