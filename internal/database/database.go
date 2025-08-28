package database

import (
	"log"
	"os"
	"path/filepath"
	"time"

	"wedding-share/internal/config"

	"github.com/glebarez/sqlite"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"
)

// DB is the global database instance
var DB *gorm.DB

// Init initializes the database connection
func Init() (*gorm.DB, error) {
	cfg := config.GetConfig()

	// Create uploads directory if it doesn't exist
	if err := os.MkdirAll(cfg.UploadPath, 0755); err != nil {
		return nil, err
	}

	// Create thumbnails directory
	thumbnailsPath := filepath.Join(cfg.UploadPath, "thumbnails")
	if err := os.MkdirAll(thumbnailsPath, 0755); err != nil {
		return nil, err
	}

	// Connect to database using modernc.org/sqlite driver
	db, err := gorm.Open(sqlite.Open(cfg.DatabaseURL), &gorm.Config{
		Logger: logger.Default.LogMode(logger.Info),
	})
	if err != nil {
		return nil, err
	}

	// Auto migrate models
	if err := db.AutoMigrate(
		&User{},
		&Event{},
		&Media{},
		&Tag{},
		&MediaTag{},
		&AccessLog{},
	); err != nil {
		return nil, err
	}

	// Seed initial data
	if err := seedData(db); err != nil {
		log.Printf("Warning: Could not seed data: %v", err)
	}

	DB = db
	return db, nil
}

// User represents a guest or admin user
type User struct {
	ID        uint      `json:"id" gorm:"primaryKey"`
	Email     string    `json:"email" gorm:"uniqueIndex;not null"`
	Name      string    `json:"name" gorm:"not null"`
	Phone     string    `json:"phone"`
	Password  string    `json:"-"` // "-" means don't include in JSON, optional for existing users
	IsAdmin   bool      `json:"is_admin" gorm:"default:false"`
	IsActive  bool      `json:"is_active" gorm:"default:true"`
	CreatedAt time.Time `json:"created_at"`
	UpdatedAt time.Time `json:"updated_at"`
}

// Event represents a wedding event
type Event struct {
	ID          uint      `json:"id" gorm:"primaryKey"`
	Name        string    `json:"name" gorm:"not null"`
	Description string    `json:"description"`
	Date        time.Time `json:"date"`
	Location    string    `json:"location"`
	IsActive    bool      `json:"is_active" gorm:"default:true"`
	CreatedAt   time.Time `json:"created_at"`
	UpdatedAt   time.Time `json:"updated_at"`
}

// Media represents uploaded photos/videos
type Media struct {
	ID           uint      `json:"id" gorm:"primaryKey"`
	UserID       uint      `json:"user_id"`
	EventID      *uint     `json:"event_id"`
	Filename     string    `json:"filename" gorm:"not null"`
	OriginalName string    `json:"original_name"`
	FileSize     int64     `json:"file_size"`
	FileType     string    `json:"file_type"`
	MimeType     string    `json:"mime_type"`
	Width        int       `json:"width"`
	Height       int       `json:"height"`
	Duration     float64   `json:"duration"` // for videos
	IsPrivate    bool      `json:"is_private" gorm:"default:false"`
	IsApproved   bool      `json:"is_approved" gorm:"default:false"`
	IsActive     bool      `json:"is_active" gorm:"default:true"`
	CreatedAt    time.Time `json:"created_at"`
	UpdatedAt    time.Time `json:"updated_at"`

	// Relationships
	User  User   `json:"user" gorm:"foreignKey:UserID"`
	Event *Event `json:"event" gorm:"foreignKey:EventID"`
	Tags  []Tag  `json:"tags" gorm:"many2many:media_tags;"`
}

// Tag represents media tags
type Tag struct {
	ID        uint      `json:"id" gorm:"primaryKey"`
	Name      string    `json:"name" gorm:"uniqueIndex;not null"`
	Type      string    `json:"type" gorm:"default:'custom'"` // 'custom', 'event', 'person'
	CreatedAt time.Time `json:"created_at"`
	UpdatedAt time.Time `json:"updated_at"`

	// Relationships
	Media []Media `json:"media" gorm:"many2many:media_tags;"`
}

// MediaTag represents the many-to-many relationship between Media and Tags
type MediaTag struct {
	MediaID uint `json:"media_id" gorm:"primaryKey"`
	TagID   uint `json:"tag_id" gorm:"primaryKey"`
}

// AccessLog logs guest access for analytics
type AccessLog struct {
	ID        uint      `json:"id" gorm:"primaryKey"`
	UserID    *uint     `json:"user_id"`
	Email     string    `json:"email" gorm:"not null"`
	IPAddress string    `json:"ip_address"`
	UserAgent string    `json:"user_agent"`
	Action    string    `json:"action" gorm:"not null"` // 'guest_access', 'login', 'upload', etc.
	CreatedAt time.Time `json:"created_at"`
}

// seedData creates initial data for the application
func seedData(db *gorm.DB) error {
	// Check if admin user already exists
	var adminCount int64
	db.Model(&User{}).Where("is_admin = ?", true).Count(&adminCount)
	if adminCount > 0 {
		return nil // Already seeded
	}

	// Create default admin user (password will be set separately)
	admin := User{
		Email:    "admin@wedding.com",
		Name:     "Wedding Admin",
		IsAdmin:  true,
		IsActive: true,
	}
	if err := db.Create(&admin).Error; err != nil {
		return err
	}

	// Create default events
	events := []Event{
		{
			Name:        "Wedding Ceremony",
			Description: "The main wedding ceremony",
			Date:        time.Now().AddDate(0, 1, 0), // 1 month from now
			Location:    "Main Hall",
			IsActive:    true,
		},
		{
			Name:        "Reception",
			Description: "Wedding reception and celebration",
			Date:        time.Now().AddDate(0, 1, 0).Add(2 * time.Hour), // 2 hours after ceremony
			Location:    "Garden Area",
			IsActive:    true,
		},
	}

	for _, event := range events {
		if err := db.Create(&event).Error; err != nil {
			return err
		}
	}

	log.Println("Database seeded successfully")
	return nil
}
