package handlers

import (
	"net/http"
	"time"

	"wedding-share/internal/auth"
	"wedding-share/internal/database"
	"wedding-share/internal/middleware"

	"github.com/gin-gonic/gin"
)

// AuthHandler handles authentication-related requests
type AuthHandler struct{}

// NewAuthHandler creates a new auth handler
func NewAuthHandler() *AuthHandler {
	return &AuthHandler{}
}

// GuestAccess handles guest access without full account
func (h *AuthHandler) GuestAccess(c *gin.Context) {
	var guestRequest auth.GuestAccessRequest
	if err := c.ShouldBindJSON(&guestRequest); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request data"})
		return
	}

	// Convert request to GuestAccess struct
	guestAccess := auth.ConvertGuestRequest(guestRequest)

	// Validate wedding code
	if !auth.ValidateWeddingCode(guestAccess.WeddingCode) {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Invalid wedding code"})
		return
	}

	// Create or get guest user
	user, err := auth.CreateGuestUser(guestAccess)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to create guest user"})
		return
	}

	// Generate token
	token, err := auth.GenerateToken(*user, true)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to generate token"})
		return
	}

	// Log access
	middleware.LogAccess(c, &user.ID, user.Email, "guest_access")

	c.JSON(http.StatusOK, gin.H{
		"token": token,
		"user": gin.H{
			"id":       user.ID,
			"name":     user.Name,
			"email":    user.Email,
			"phone":    user.Phone,
			"is_admin": user.IsAdmin,
			"is_guest": true,
		},
		"expires_at": time.Now().Add(24 * time.Hour).Unix(),
	})
}

// Login handles user login
func (h *AuthHandler) Login(c *gin.Context) {
	var loginReq struct {
		Email    string `json:"email" binding:"required"`
		Password string `json:"password" binding:"required"`
	}

	if err := c.ShouldBindJSON(&loginReq); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Email and password required"})
		return
	}

	// Find user by email
	var user database.User
	result := database.DB.Where("email = ?", loginReq.Email).First(&user)
	if result.Error != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Invalid credentials"})
		return
	}

	// Validate password
	if !auth.CheckPassword(loginReq.Password, user.Password) {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Invalid credentials"})
		return
	}

	// Generate token
	token, err := auth.GenerateToken(user, false)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to generate token"})
		return
	}

	// Log access
	middleware.LogAccess(c, &user.ID, user.Email, "login")

	c.JSON(http.StatusOK, gin.H{
		"token": token,
		"user": gin.H{
			"id":       user.ID,
			"name":     user.Name,
			"email":    user.Email,
			"phone":    user.Phone,
			"is_admin": user.IsAdmin,
			"is_guest": false,
		},
		"expires_at": time.Now().Add(24 * time.Hour).Unix(),
	})
}

// GetProfile returns the current user's profile
func (h *AuthHandler) GetProfile(c *gin.Context) {
	userID := c.GetUint("user_id")
	email := c.GetString("email")

	var user database.User
	if err := database.DB.First(&user, userID).Error; err != nil {
		// Auto-recover: if user missing (DB reset), recreate from token email
		if email != "" {
			user = database.User{
				Email:    email,
				Name:     email,
				IsAdmin:  false,
				IsActive: true,
			}
			if err := database.DB.Create(&user).Error; err == nil {
				c.JSON(http.StatusOK, gin.H{
					"user": gin.H{
						"id":       user.ID,
						"name":     user.Name,
						"email":    user.Email,
						"phone":    user.Phone,
						"is_admin": user.IsAdmin,
						"is_guest": c.GetBool("is_guest"),
					},
				})
				return
			}
		}
		c.JSON(http.StatusNotFound, gin.H{"error": "User not found"})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"user": gin.H{
			"id":       user.ID,
			"name":     user.Name,
			"email":    user.Email,
			"phone":    user.Phone,
			"is_admin": user.IsAdmin,
			"is_guest": c.GetBool("is_guest"),
		},
	})
}

// UpdateProfile allows users to update their profile
func (h *AuthHandler) UpdateProfile(c *gin.Context) {
	userID := c.GetUint("user_id")

	var updateReq struct {
		Name     string `json:"name"`
		Phone    string `json:"phone"`
		Password string `json:"password,omitempty"`
	}

	if err := c.ShouldBindJSON(&updateReq); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	// Update user profile
	updates := make(map[string]interface{})
	if updateReq.Name != "" {
		updates["name"] = updateReq.Name
	}
	if updateReq.Phone != "" {
		updates["phone"] = updateReq.Phone
	}
	if updateReq.Password != "" {
		hashedPassword, err := auth.HashPassword(updateReq.Password)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to hash password"})
			return
		}
		updates["password"] = hashedPassword
	}

	if err := database.DB.Model(&database.User{}).Where("id = ?", userID).Updates(updates).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to update profile"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "Profile updated successfully"})
}

// RefreshToken generates a new token for the current user
func (h *AuthHandler) RefreshToken(c *gin.Context) {
	userID := c.GetUint("user_id")

	var user database.User
	if err := database.DB.First(&user, userID).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "User not found"})
		return
	}

	// Generate new token
	token, err := auth.GenerateToken(user, c.GetBool("is_guest"))
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to generate token"})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"token":      token,
		"expires_at": time.Now().Add(24 * time.Hour).Unix(),
	})
}

// Logout handles user logout
func (h *AuthHandler) Logout(c *gin.Context) {
	// In a real app, you might want to blacklist the token
	// For now, just return success
	c.JSON(http.StatusOK, gin.H{"message": "Logged out successfully"})
}
