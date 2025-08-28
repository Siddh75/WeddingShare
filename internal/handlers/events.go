package handlers

import (
	"net/http"
	"time"

	"wedding-share/internal/database"

	"github.com/gin-gonic/gin"
)

// EventHandler handles event-related requests
type EventHandler struct{}

// NewEventHandler creates a new event handler
func NewEventHandler() *EventHandler {
	return &EventHandler{}
}

// GetEvents returns all events
func (h *EventHandler) GetEvents(c *gin.Context) {
	var events []database.Event
	if err := database.DB.Where("is_active = ?", true).Find(&events).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch events"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"events": events})
}

// GetEvent returns a specific event
func (h *EventHandler) GetEvent(c *gin.Context) {
	eventID := c.Param("id")

	var event database.Event
	if err := database.DB.First(&event, eventID).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Event not found"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"event": event})
}

// GetEventStats returns statistics for a specific event
func (h *EventHandler) GetEventStats(c *gin.Context) {
	eventID := c.Param("id")

	var mediaCount int64
	if err := database.DB.Model(&database.Media{}).Where("event_id = ? AND is_active = ?", eventID, true).Count(&mediaCount).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch event stats"})
		return
	}

	var approvedCount int64
	if err := database.DB.Model(&database.Media{}).Where("event_id = ? AND is_approved = ? AND is_active = ?", eventID, true, true).Count(&approvedCount).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch event stats"})
		return
	}

	var pendingCount int64
	if err := database.DB.Model(&database.Media{}).Where("event_id = ? AND is_approved = ? AND is_active = ?", eventID, false, true).Count(&pendingCount).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch event stats"})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"event_id":      eventID,
		"total_media":   mediaCount,
		"approved":      approvedCount,
		"pending":       pendingCount,
		"approval_rate": float64(approvedCount) / float64(mediaCount) * 100,
	})
}

// CreateEvent creates a new event (admin only)
func (h *EventHandler) CreateEvent(c *gin.Context) {
	var eventReq struct {
		Name        string    `json:"name" binding:"required"`
		Description string    `json:"description"`
		Date        time.Time `json:"date"`
		Location    string    `json:"location"`
	}

	if err := c.ShouldBindJSON(&eventReq); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	event := database.Event{
		Name:        eventReq.Name,
		Description: eventReq.Description,
		Date:        eventReq.Date,
		Location:    eventReq.Location,
		IsActive:    true,
	}

	if err := database.DB.Create(&event).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to create event"})
		return
	}

	c.JSON(http.StatusCreated, gin.H{
		"message": "Event created successfully",
		"event":   event,
	})
}

// UpdateEvent updates an existing event (admin only)
func (h *EventHandler) UpdateEvent(c *gin.Context) {
	eventID := c.Param("id")

	var event database.Event
	if err := database.DB.First(&event, eventID).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Event not found"})
		return
	}

	var updateReq struct {
		Name        *string    `json:"name"`
		Description *string    `json:"description"`
		Date        *time.Time `json:"date"`
		Location    *string    `json:"location"`
		IsActive    *bool      `json:"is_active"`
	}

	if err := c.ShouldBindJSON(&updateReq); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	// Update only provided fields
	updates := make(map[string]interface{})
	if updateReq.Name != nil {
		updates["name"] = *updateReq.Name
	}
	if updateReq.Description != nil {
		updates["description"] = *updateReq.Description
	}
	if updateReq.Date != nil {
		updates["date"] = *updateReq.Date
	}
	if updateReq.Location != nil {
		updates["location"] = *updateReq.Location
	}
	if updateReq.IsActive != nil {
		updates["is_active"] = *updateReq.IsActive
	}

	if err := database.DB.Model(&event).Updates(updates).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to update event"})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"message": "Event updated successfully",
		"event":   event,
	})
}

// DeleteEvent deletes an event (admin only)
func (h *EventHandler) DeleteEvent(c *gin.Context) {
	eventID := c.Param("id")

	var event database.Event
	if err := database.DB.First(&event, eventID).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Event not found"})
		return
	}

	// Check if event has associated media
	var mediaCount int64
	if err := database.DB.Model(&database.Media{}).Where("event_id = ?", eventID).Count(&mediaCount).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to check event media"})
		return
	}

	if mediaCount > 0 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Cannot delete event with associated media"})
		return
	}

	if err := database.DB.Delete(&event).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to delete event"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "Event deleted successfully"})
}
