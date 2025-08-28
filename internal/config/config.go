package config

import (
	"os"

	"github.com/joho/godotenv"
)

// Config holds all configuration for the application
type Config struct {
	JWTSecret     string
	DatabaseURL   string
	UploadPath    string
	MaxFileSize   int64
	AllowedTypes  []string
	WeddingCode   string
	AdminEmails   []string
}

// LoadEnv loads environment variables from .env file
func LoadEnv() error {
	return godotenv.Load()
}

// GetConfig returns the application configuration
func GetConfig() *Config {
	return &Config{
		JWTSecret:    getEnv("JWT_SECRET", "your-secret-key-change-in-production"),
		DatabaseURL:  getEnv("DATABASE_URL", "wedding_share.db"),
		UploadPath:   getEnv("UPLOAD_PATH", "./uploads"),
		MaxFileSize:  50 * 1024 * 1024, // 50MB
		AllowedTypes: []string{".jpg", ".jpeg", ".png", ".gif", ".mp4", ".mov", ".avi"},
		WeddingCode:  getEnv("WEDDING_CODE", "WEDDING2024"),
		AdminEmails:  []string{getEnv("ADMIN_EMAIL", "admin@wedding.com")},
	}
}

func getEnv(key, defaultValue string) string {
	if value := os.Getenv(key); value != "" {
		return value
	}
	return defaultValue
}

