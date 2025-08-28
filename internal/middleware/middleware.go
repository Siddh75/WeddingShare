package middleware

import (
	"fmt"
	"net/http"
	"strings"
	"sync"
	"time"

	"wedding-share/internal/auth"
	"wedding-share/internal/database"

	"github.com/gin-gonic/gin"
)

// AuthMiddleware validates JWT tokens and sets user context
func AuthMiddleware() gin.HandlerFunc {
	return func(c *gin.Context) {
		// Skip auth for certain endpoints
		if shouldSkipAuth(c.Request.URL.Path) {
			c.Next()
			return
		}

		authHeader := c.GetHeader("Authorization")
		if authHeader == "" {
			c.JSON(http.StatusUnauthorized, gin.H{"error": "Authorization header required"})
			c.Abort()
			return
		}

		token, err := auth.ExtractTokenFromHeader(authHeader)
		if err != nil {
			c.JSON(http.StatusUnauthorized, gin.H{"error": err.Error()})
			c.Abort()
			return
		}

		claims, err := auth.ValidateToken(token)
		if err != nil {
			c.JSON(http.StatusUnauthorized, gin.H{"error": "Invalid token"})
			c.Abort()
			return
		}

		// Set user context
		c.Set("user_id", claims.UserID)
		c.Set("email", claims.Email)
		c.Set("is_admin", claims.IsAdmin)
		c.Set("is_guest", claims.IsGuest)

		// Debug logging
		fmt.Printf("AuthMiddleware: Setting context - user_id: %d, email: %s, is_admin: %t\n",
			claims.UserID, claims.Email, claims.IsAdmin)

		c.Next()
	}
}

// AdminMiddleware ensures only admin users can access
func AdminMiddleware() gin.HandlerFunc {
	return func(c *gin.Context) {
		// Debug logging
		fmt.Printf("AdminMiddleware: Checking admin access for path: %s\n", c.Request.URL.Path)

		isAdmin, exists := c.Get("is_admin")
		fmt.Printf("AdminMiddleware: is_admin exists: %t, value: %v, type: %T\n", exists, isAdmin, isAdmin)

		if !exists || !isAdmin.(bool) {
			fmt.Printf("AdminMiddleware: Access denied - exists: %t, isAdmin: %v\n", exists, isAdmin)
			c.JSON(http.StatusForbidden, gin.H{"error": "Admin access required"})
			c.Abort()
			return
		}

		fmt.Printf("AdminMiddleware: Access granted for admin user\n")
		c.Next()
	}
}

// CORSMiddleware handles CORS for web app
func CORSMiddleware() gin.HandlerFunc {
	return gin.HandlerFunc(func(c *gin.Context) {
		c.Header("Access-Control-Allow-Origin", "*")
		c.Header("Access-Control-Allow-Credentials", "true")
		c.Header("Access-Control-Allow-Headers", "Content-Type, Content-Length, Accept-Encoding, X-CSRF-Token, Authorization, accept, origin, Cache-Control, X-Requested-With")
		c.Header("Access-Control-Allow-Methods", "POST, OPTIONS, GET, PUT, DELETE")

		if c.Request.Method == "OPTIONS" {
			c.AbortWithStatus(204)
			return
		}

		c.Next()
	})
}

// LoggingMiddleware logs all requests
func LoggingMiddleware() gin.HandlerFunc {
	return gin.LoggerWithFormatter(func(param gin.LogFormatterParams) string {
		return fmt.Sprintf("%s - [%s] \"%s %s %s %d %s \"%s\" %s\"\n",
			param.ClientIP,
			param.TimeStamp.Format(time.RFC1123),
			param.Method,
			param.Path,
			param.Request.Proto,
			param.StatusCode,
			param.Latency,
			param.Request.UserAgent(),
			param.ErrorMessage,
		)
	})
}

// RateLimitMiddleware implements basic rate limiting for public endpoints
func RateLimitMiddleware() gin.HandlerFunc {
	// Simple in-memory rate limiting (per-IP per minute)
	// More lenient for authenticated users and public endpoints
	requests := make(map[string][]time.Time)
	var mutex sync.RWMutex

	return func(c *gin.Context) {
		ip := c.ClientIP()
		now := time.Now()

		// Clean up old requests
		mutex.Lock()
		if times, exists := requests[ip]; exists {
			var valid []time.Time
			for _, t := range times {
				if now.Sub(t) < time.Minute {
					valid = append(valid, t)
				}
			}
			requests[ip] = valid
		}

		// Allow more requests per minute (300 instead of 100)
		if len(requests[ip]) >= 300 {
			mutex.Unlock()
			c.JSON(http.StatusTooManyRequests, gin.H{"error": "Rate limit exceeded. Please try again later."})
			c.Abort()
			return
		}

		requests[ip] = append(requests[ip], now)
		mutex.Unlock()
		c.Next()
	}
}

// shouldSkipAuth determines which endpoints don't require authentication
func shouldSkipAuth(path string) bool {
	// Exact path matches for auth endpoints
	if path == "/api/auth/guest" || path == "/api/auth/login" {
		return true
	}

	// These endpoints should NOT skip authentication
	if path == "/api/auth/profile" || path == "/api/media/upload" || path == "/api/media/feed" {
		return false
	}

	// Admin endpoints should NEVER skip authentication
	if strings.HasPrefix(path, "/api/admin/") || strings.HasPrefix(path, "/api/media") {
		return false
	}

	// Prefix matches for other public endpoints
	skipPaths := []string{
		"/health",
		"/api/events",
		"/uploads/",
		"/static/",
		"/",
	}

	for _, skipPath := range skipPaths {
		if strings.HasPrefix(path, skipPath) {
			return true
		}
	}
	return false
}

// LogAccess logs guest access for analytics
func LogAccess(c *gin.Context, userID *uint, email, action string) {
	accessLog := database.AccessLog{
		UserID:    userID,
		Email:     email,
		IPAddress: c.ClientIP(),
		UserAgent: c.GetHeader("User-Agent"),
		Action:    action,
		CreatedAt: time.Now(),
	}

	go func() { database.DB.Create(&accessLog) }()
}
