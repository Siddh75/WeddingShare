package auth

import (
	"errors"
	"fmt"
	"strings"
	"time"

	"wedding-share/internal/config"
	"wedding-share/internal/database"

	"github.com/golang-jwt/jwt/v5"
)

// Claims represents JWT claims
type Claims struct {
	UserID  uint   `json:"user_id"`
	Email   string `json:"email"`
	IsAdmin bool   `json:"is_admin"`
	IsGuest bool   `json:"is_guest"`
	jwt.RegisteredClaims
}

// GuestAccess represents guest access without full account
type GuestAccess struct {
	Name        string `json:"name"`
	Email       string `json:"email"`
	Phone       string `json:"phone"`
	WeddingCode string `json:"wedding_code"`
}

// GuestAccessRequest represents the incoming request that might use different field names
type GuestAccessRequest struct {
	Name           string `json:"name"`
	Email          string `json:"email"`
	Phone          string `json:"phone"`
	WeddingCode    string `json:"wedding_code"`
	WeddingCodeAlt string `json:"weddingCode"`
}

// GenerateToken creates a JWT token for a user
func GenerateToken(user database.User, isGuest bool) (string, error) {
	cfg := config.GetConfig()

	// Debug logging
	fmt.Printf("GenerateToken: user.ID = %d, user.Email = %s, user.IsAdmin = %t\n",
		user.ID, user.Email, user.IsAdmin)

	claims := Claims{
		UserID:  user.ID,
		Email:   user.Email,
		IsAdmin: user.IsAdmin,
		IsGuest: isGuest,
		RegisteredClaims: jwt.RegisteredClaims{
			ExpiresAt: jwt.NewNumericDate(time.Now().Add(24 * time.Hour)),
			IssuedAt:  jwt.NewNumericDate(time.Now()),
			Subject:   user.Email,
		},
	}

	token := jwt.NewWithClaims(jwt.SigningMethodHS256, claims)
	return token.SignedString([]byte(cfg.JWTSecret))
}

// ValidateToken validates and parses a JWT token
func ValidateToken(tokenString string) (*Claims, error) {
	cfg := config.GetConfig()

	token, err := jwt.ParseWithClaims(tokenString, &Claims{}, func(token *jwt.Token) (interface{}, error) {
		if _, ok := token.Method.(*jwt.SigningMethodHMAC); !ok {
			return nil, errors.New("unexpected signing method")
		}
		return []byte(cfg.JWTSecret), nil
	})

	if err != nil {
		return nil, err
	}

	if claims, ok := token.Claims.(*Claims); ok && token.Valid {
		// Debug logging
		fmt.Printf("ValidateToken: claims.UserID = %d, claims.Email = %s, claims.IsAdmin = %t\n",
			claims.UserID, claims.Email, claims.IsAdmin)
		return claims, nil
	}

	return nil, errors.New("invalid token")
}

// ValidateWeddingCode checks if the provided wedding code is valid
func ValidateWeddingCode(code string) bool {
	cfg := config.GetConfig()
	return code == cfg.WeddingCode
}

// CreateGuestUser creates a temporary guest user for access
func CreateGuestUser(guest GuestAccess) (*database.User, error) {
	// Validate wedding code
	if !ValidateWeddingCode(guest.WeddingCode) {
		return nil, errors.New("invalid wedding code")
	}

	// Check if user already exists
	var existingUser database.User
	result := database.DB.Where("email = ?", guest.Email).First(&existingUser)
	if result.Error == nil {
		// User exists, check if admin status needs to be updated
		cfg := config.GetConfig()
		isAdmin := false
		for _, adminEmail := range cfg.AdminEmails {
			if adminEmail == guest.Email {
				isAdmin = true
				break
			}
		}

		// Update admin status if it changed
		if existingUser.IsAdmin != isAdmin {
			existingUser.IsAdmin = isAdmin
			database.DB.Save(&existingUser)
		}

		return &existingUser, nil
	}

	// Check if user should be admin based on email
	cfg := config.GetConfig()
	isAdmin := false
	for _, adminEmail := range cfg.AdminEmails {
		if adminEmail == guest.Email {
			isAdmin = true
			break
		}
	}

	// Create new guest user
	user := database.User{
		Email:    guest.Email,
		Name:     guest.Name,
		Phone:    guest.Phone,
		IsAdmin:  isAdmin,
		IsActive: true,
	}

	if err := database.DB.Create(&user).Error; err != nil {
		return nil, err
	}

	// Ensure the user ID is properly set after creation
	if user.ID == 0 {
		var createdUser database.User
		if err := database.DB.Where("email = ?", guest.Email).First(&createdUser).Error; err != nil {
			return nil, err
		}
		user.ID = createdUser.ID
	}

	return &user, nil
}

// IsAdmin checks if a user is an admin
func IsAdmin(userID uint) bool {
	var user database.User
	if err := database.DB.First(&user, userID).Error; err != nil {
		return false
	}
	return user.IsAdmin
}

// RequireAdmin middleware check
func RequireAdmin(claims *Claims) error {
	if !claims.IsAdmin {
		return errors.New("admin access required")
	}
	return nil
}

// ConvertGuestRequest converts GuestAccessRequest to GuestAccess
func ConvertGuestRequest(req GuestAccessRequest) GuestAccess {
	// Use wedding_code if available, otherwise fall back to weddingCode
	weddingCode := req.WeddingCode
	if weddingCode == "" {
		weddingCode = req.WeddingCodeAlt
	}

	return GuestAccess{
		Name:        req.Name,
		Email:       req.Email,
		Phone:       req.Phone,
		WeddingCode: weddingCode,
	}
}

// ExtractTokenFromHeader extracts JWT token from Authorization header
func ExtractTokenFromHeader(authHeader string) (string, error) {
	if authHeader == "" {
		return "", errors.New("authorization header required")
	}

	parts := strings.Split(authHeader, " ")
	if len(parts) != 2 || parts[0] != "Bearer" {
		return "", errors.New("invalid authorization header format")
	}

	return parts[1], nil
}
