package handlers

import (
	"fmt"
	"mime/multipart"
	"net/http"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"time"

	"wedding-share/internal/database"

	"github.com/gin-gonic/gin"
)

// MediaHandler handles media-related requests
type MediaHandler struct{}

// NewMediaHandler creates a new media handler
func NewMediaHandler() *MediaHandler {
	return &MediaHandler{}
}

// UploadMedia handles file uploads
func (h *MediaHandler) UploadMedia(c *gin.Context) {
	userID := c.GetUint("user_id")

	// Debug logging
	fmt.Printf("UploadMedia: user_id from context = %d\n", userID)

	// Validate user ID
	if userID == 0 {
		fmt.Printf("UploadMedia: user_id is 0, returning error\n")
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Invalid user authentication"})
		return
	}

	eventIDStr := c.PostForm("event_id")
	tagsStr := c.PostForm("tags")
	isPrivateStr := c.PostForm("is_private")

	// Parse event ID
	var eventID *uint
	if eventIDStr != "" {
		if id, err := strconv.ParseUint(eventIDStr, 10, 32); err == nil {
			eventID = new(uint)
			*eventID = uint(id)
		}
	}

	// Parse is_private
	isPrivate := false
	if isPrivateStr == "true" {
		isPrivate = true
	}

	// Parse tags
	var tags []string
	if tagsStr != "" {
		tags = strings.Split(tagsStr, ",")
		for i, tag := range tags {
			tags[i] = strings.TrimSpace(tag)
		}
	}

	// Get uploaded file
	file, err := c.FormFile("file")
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "No file uploaded"})
		return
	}

	// Validate file type
	if !isValidFileType(file) {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid file type. Only images and videos are allowed."})
		return
	}

	// Validate file size (50MB limit)
	if file.Size > 50*1024*1024 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "File too large. Maximum size is 50MB."})
		return
	}

	// Generate unique filename
	ext := filepath.Ext(file.Filename)
	filename := fmt.Sprintf("%d_%d_%s", userID, time.Now().Unix(), file.Filename)
	downloadPath := filepath.Join("uploads", filename)

	// Save file
	if err := c.SaveUploadedFile(file, downloadPath); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to save file"})
		return
	}

	// Create media record
	media := database.Media{
		UserID:       userID,
		EventID:      eventID,
		Filename:     filename,
		OriginalName: file.Filename,
		FileSize:     file.Size,
		FileType:     ext,
		MimeType:     file.Header.Get("Content-Type"),
		IsPrivate:    isPrivate,
		IsApproved:   true, // All uploads are pre-approved
		IsActive:     true,
	}

	if err := database.DB.Create(&media).Error; err != nil {
		// Clean up file if database save fails
		os.Remove(downloadPath)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to save media record"})
		return
	}

	// Create tags
	for _, tagName := range tags {
		if tagName != "" {
			var tag database.Tag
			result := database.DB.Where("name = ?", tagName).First(&tag)
			if result.Error != nil {
				// Create new tag
				tag = database.Tag{
					Name: tagName,
					Type: "custom",
				}
				database.DB.Create(&tag)
			}

			// Link tag to media
			mediaTag := database.MediaTag{
				MediaID: media.ID,
				TagID:   tag.ID,
			}
			database.DB.Create(&mediaTag)
		}
	}

	c.JSON(http.StatusOK, gin.H{
		"message":  "File uploaded successfully",
		"media_id": media.ID,
		"filename": filename,
	})
}

// GetMediaFeed returns the media feed
func (h *MediaHandler) GetMediaFeed(c *gin.Context) {
	userID := c.GetUint("user_id")
	isAdmin := c.GetBool("is_admin")

	var media []database.Media
	query := database.DB.Preload("User").Preload("Event").Preload("Tags")

	// All users can see approved media, but only their own private media
	// Revoked media (is_approved = false) is not visible to anyone except admins
	if !isAdmin {
		query = query.Where("(is_approved = ? AND is_private = ?) OR user_id = ?", true, false, userID)
	}

	// Handle sorting
	sortOrder := c.Query("sort")
	if sortOrder == "asc" {
		query = query.Order("created_at ASC")
	} else {
		// Default to descending (newest first)
		query = query.Order("created_at DESC")
	}

	if err := query.Find(&media).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch media"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"media": media})
}

// GetMedia returns a specific media item
func (h *MediaHandler) GetMedia(c *gin.Context) {
	mediaID := c.Param("id")
	userID := c.GetUint("user_id")
	isAdmin := c.GetBool("is_admin")

	var media database.Media
	if err := database.DB.Preload("User").Preload("Event").Preload("Tags").First(&media, mediaID).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Media not found"})
		return
	}

	// Check access permissions
	if !isAdmin && media.IsPrivate && media.UserID != userID {
		c.JSON(http.StatusForbidden, gin.H{"error": "Access denied"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"media": media})
}

// DownloadMedia handles media downloads
func (h *MediaHandler) DownloadMedia(c *gin.Context) {
	mediaID := c.Param("id")
	userID := c.GetUint("user_id")
	isAdmin := c.GetBool("is_admin")

	var media database.Media
	if err := database.DB.First(&media, mediaID).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Media not found"})
		return
	}

	// Check access permissions
	if !isAdmin && media.IsPrivate && media.UserID != userID {
		c.JSON(http.StatusForbidden, gin.H{"error": "Access denied"})
		return
	}

	filePath := filepath.Join("uploads", media.Filename)
	if _, err := os.Stat(filePath); os.IsNotExist(err) {
		c.JSON(http.StatusNotFound, gin.H{"error": "File not found"})
		return
	}

	c.File(filePath)
}

// GetPendingMedia returns unapproved media for admin review
func (h *MediaHandler) GetPendingMedia(c *gin.Context) {
	var media []database.Media
	if err := database.DB.Preload("User").Preload("Event").Preload("Tags").Where("is_approved = ?", false).Find(&media).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch pending media"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"media": media})
}

// GetAllMedia returns all media for admin review with optional filtering
func (h *MediaHandler) GetAllMedia(c *gin.Context) {
	var media []database.Media
	query := database.DB.Preload("User").Preload("Event").Preload("Tags")

	// Apply filters
	if status := c.Query("status"); status != "" {
		switch status {
		case "pending":
			query = query.Where("is_approved IS NULL")
		case "approved":
			query = query.Where("is_approved = ?", true)
		case "rejected":
			query = query.Where("is_approved = ?", false)
		}
	}

	if eventID := c.Query("event_id"); eventID != "" {
		query = query.Where("event_id = ?", eventID)
	}

	if uploaderID := c.Query("uploader_id"); uploaderID != "" {
		query = query.Where("user_id = ?", uploaderID)
	}

	if mediaType := c.Query("type"); mediaType != "" {
		if mediaType == "image" {
			query = query.Where("mime_type LIKE ?", "image/%")
		} else if mediaType == "video" {
			query = query.Where("mime_type LIKE ?", "video/%")
		}
	}

	if search := c.Query("search"); search != "" {
		query = query.Where("original_name LIKE ? OR filename LIKE ?", "%"+search+"%", "%"+search+"%")
	}

	// Apply sorting
	if sort := c.Query("sort"); sort != "" {
		switch sort {
		case "oldest":
			query = query.Order("created_at ASC")
		case "filename":
			query = query.Order("original_name ASC")
		case "size":
			query = query.Order("file_size DESC")
		default:
			query = query.Order("created_at DESC") // newest first
		}
	} else {
		query = query.Order("created_at DESC")
	}

	if err := query.Find(&media).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch media"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"media": media})
}

// ApproveMedia approves or rejects media
func (h *MediaHandler) ApproveMedia(c *gin.Context) {
	mediaID := c.Param("id")

	var media database.Media
	if err := database.DB.First(&media, mediaID).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Media not found"})
		return
	}

	// Check if user is admin
	if !c.GetBool("is_admin") {
		c.JSON(http.StatusForbidden, gin.H{"error": "Admin access required"})
		return
	}

	var approveReq struct {
		Approved bool `json:"approved"`
	}

	if err := c.ShouldBindJSON(&approveReq); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
		return
	}

	// Update approval status
	if err := database.DB.Model(&media).Update("is_approved", approveReq.Approved).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to update media"})
		return
	}

	action := "approved"
	if !approveReq.Approved {
		action = "rejected"
	}

	c.JSON(http.StatusOK, gin.H{"message": fmt.Sprintf("Media %s successfully", action)})
}

// DeleteMedia deletes media
func (h *MediaHandler) DeleteMedia(c *gin.Context) {
	mediaID := c.Param("id")

	var media database.Media
	if err := database.DB.First(&media, mediaID).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Media not found"})
		return
	}

	// Check if user is admin
	if !c.GetBool("is_admin") {
		c.JSON(http.StatusForbidden, gin.H{"error": "Admin access required"})
		return
	}

	// Delete file from disk
	filePath := filepath.Join("uploads", media.Filename)
	if err := os.Remove(filePath); err != nil && !os.IsNotExist(err) {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to delete file"})
		return
	}

	// Delete from database
	if err := database.DB.Delete(&media).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to delete media record"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "Media deleted successfully"})
}

// GetMyUploads returns media uploaded by the current user
func (h *MediaHandler) GetMyUploads(c *gin.Context) {
	userID := c.GetUint("user_id")

	// Debug logging
	fmt.Printf("GetMyUploads: user_id from context = %d\n", userID)

	// Validate user ID
	if userID == 0 {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Invalid user authentication"})
		return
	}

	// Parse pagination parameters
	page, _ := strconv.Atoi(c.DefaultQuery("page", "1"))
	limit, _ := strconv.Atoi(c.DefaultQuery("limit", "12"))
	offset := (page - 1) * limit

	// Parse filter parameters
	eventID := c.Query("event_id")
	mediaType := c.Query("type")
	sortOrder := c.DefaultQuery("sort_order", "desc")
	search := c.Query("search")

	// Build query
	query := database.DB.Preload("User").Preload("Event").Preload("Tags").Where("user_id = ?", userID)

	// Apply filters
	if eventID != "" {
		query = query.Where("event_id = ?", eventID)
	}

	if mediaType != "" {
		if mediaType == "image" {
			query = query.Where("mime_type LIKE ?", "image/%")
		} else if mediaType == "video" {
			query = query.Where("mime_type LIKE ?", "video/%")
		}
	}

	if search != "" {
		query = query.Where("(original_name LIKE ? OR filename LIKE ?)", "%"+search+"%", "%"+search+"%")
	}

	// Apply sorting
	if sortOrder == "asc" {
		query = query.Order("created_at ASC")
	} else {
		query = query.Order("created_at DESC")
	}

	// Get total count for pagination
	var total int64
	if err := query.Model(&database.Media{}).Count(&total).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to count media"})
		return
	}

	// Debug logging
	fmt.Printf("GetMyUploads: Total media count for user %d = %d\n", userID, total)

	// Get paginated results
	var media []database.Media
	if err := query.Offset(offset).Limit(limit).Find(&media).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch media"})
		return
	}

	// Debug logging
	fmt.Printf("GetMyUploads: Retrieved %d media items for user %d\n", len(media), userID)

	// Calculate pagination info
	hasMore := (offset + limit) < int(total)
	totalPages := int((total + int64(limit) - 1) / int64(limit))

	c.JSON(http.StatusOK, gin.H{
		"media": media,
		"pagination": gin.H{
			"page":        page,
			"limit":       limit,
			"total":       total,
			"total_pages": totalPages,
			"has_more":    hasMore,
		},
	})
}

// DeleteMyMedia allows users to delete their own media
func (h *MediaHandler) DeleteMyMedia(c *gin.Context) {
	userID := c.GetUint("user_id")
	mediaID := c.Param("id")

	// Validate user ID
	if userID == 0 {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Invalid user authentication"})
		return
	}

	// Get the media item
	var media database.Media
	if err := database.DB.First(&media, mediaID).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Media not found"})
		return
	}

	// Check if the user owns this media
	if media.UserID != userID {
		c.JSON(http.StatusForbidden, gin.H{"error": "You can only delete your own media"})
		return
	}

	// Delete file from disk
	filePath := filepath.Join("uploads", media.Filename)
	if err := os.Remove(filePath); err != nil && !os.IsNotExist(err) {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to delete file"})
		return
	}

	// Delete from database
	if err := database.DB.Delete(&media).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to delete media record"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "Media deleted successfully"})
}

// Helper functions
func isValidFileType(file *multipart.FileHeader) bool {
	allowedTypes := []string{
		"image/jpeg", "image/jpg", "image/png", "image/gif", "image/webp",
		"video/mp4", "video/avi", "video/mov", "video/wmv", "video/flv",
	}

	contentType := file.Header.Get("Content-Type")
	for _, allowedType := range allowedTypes {
		if contentType == allowedType {
			return true
		}
	}

	// Also check file extension as fallback
	ext := strings.ToLower(filepath.Ext(file.Filename))
	allowedExts := []string{".jpg", ".jpeg", ".png", ".gif", ".webp", ".mp4", ".avi", ".mov", ".wmv", ".flv"}
	for _, allowedExt := range allowedExts {
		if ext == allowedExt {
			return true
		}
	}

	return false
}
