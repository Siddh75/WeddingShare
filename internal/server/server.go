package server

import (
	"log"
	"net/http"
	"sync"

	"wedding-share/internal/handlers"
	"wedding-share/internal/middleware"

	"github.com/gin-gonic/gin"
	"github.com/gorilla/websocket"
)

// Server represents the HTTP server
type Server struct {
	router    *gin.Engine
	upgrader  websocket.Upgrader
	clients   map[*websocket.Conn]bool
	mutex     sync.RWMutex
	broadcast chan interface{}
}

// New creates a new server instance
func New() *Server {
	s := &Server{
		upgrader: websocket.Upgrader{
			CheckOrigin: func(r *http.Request) bool {
				return true // Allow all origins for development
			},
		},
		clients:   make(map[*websocket.Conn]bool),
		broadcast: make(chan interface{}, 100),
	}

	s.setupRouter()
	go s.handleBroadcasts()

	return s
}

// setupRouter configures all routes and middleware
func (s *Server) setupRouter() {
	s.router = gin.Default()

	// Apply global middleware
	s.router.Use(middleware.CORSMiddleware())
	s.router.Use(middleware.LoggingMiddleware())

	// Serve static files
	s.router.Static("/static", "./static")
	s.router.Static("/uploads", "./uploads")

	// Serve HTML files
	s.router.GET("/", func(c *gin.Context) {
		c.File("./static/index.html")
	})
	s.router.GET("/gallery", func(c *gin.Context) {
		c.File("./static/gallery.html")
	})
	s.router.GET("/admin", func(c *gin.Context) {
		c.File("./static/admin.html")
	})
	s.router.GET("/login", func(c *gin.Context) {
		c.File("./static/login.html")
	})

	// API routes
	api := s.router.Group("/api")
	{
		// Auth routes - public endpoints (no auth required)
		auth := api.Group("/auth")
		auth.Use(middleware.RateLimitMiddleware())
		{
			auth.POST("/guest", handlers.NewAuthHandler().GuestAccess)
			auth.POST("/login", handlers.NewAuthHandler().Login)
		}

		// Auth routes - protected endpoints (auth required)
		authProtected := api.Group("/auth")
		authProtected.Use(middleware.AuthMiddleware())
		{
			authProtected.GET("/profile", handlers.NewAuthHandler().GetProfile)
			authProtected.PUT("/profile", handlers.NewAuthHandler().UpdateProfile)
			authProtected.POST("/refresh", handlers.NewAuthHandler().RefreshToken)
			authProtected.POST("/logout", handlers.NewAuthHandler().Logout)
		}

		events := api.Group("/events")
		{
			events.GET("", handlers.NewEventHandler().GetEvents)
			events.GET("/:id", handlers.NewEventHandler().GetEvent)
			events.GET("/:id/stats", handlers.NewEventHandler().GetEventStats)
		}

		// Protected routes (auth required)
		protected := api.Group("")
		protected.Use(middleware.AuthMiddleware())
		{
			// Media management
			media := protected.Group("/media")
			{
				media.POST("/upload", handlers.NewMediaHandler().UploadMedia)
				media.GET("/feed", handlers.NewMediaHandler().GetMediaFeed)
				media.GET("/user-uploads", handlers.NewMediaHandler().GetMyUploads)
				media.GET("/:id/download", handlers.NewMediaHandler().DownloadMedia)
				media.DELETE("/:id", handlers.NewMediaHandler().DeleteMyMedia)
				media.GET("/:id", handlers.NewMediaHandler().GetMedia)
			}

			// Admin routes
			admin := protected.Group("/admin")
			admin.Use(middleware.AdminMiddleware())
			{
				// Event management
				admin.POST("/events", handlers.NewEventHandler().CreateEvent)
				admin.PUT("/events/:id", handlers.NewEventHandler().UpdateEvent)
				admin.DELETE("/events/:id", handlers.NewEventHandler().DeleteEvent)

				// Media management
				admin.GET("/media/pending", handlers.NewMediaHandler().GetPendingMedia)
				admin.GET("/media/all", handlers.NewMediaHandler().GetAllMedia)
				admin.PUT("/media/:id/approve", handlers.NewMediaHandler().ApproveMedia)
				admin.DELETE("/media/:id", handlers.NewMediaHandler().DeleteMedia)
			}
		}
	}

	// WebSocket endpoint for real-time updates
	s.router.GET("/ws", s.handleWebSocket)
}

// Run starts the server
func (s *Server) Run(addr string) error { return s.router.Run(addr) }

// handleWebSocket handles WebSocket connections for real-time updates
func (s *Server) handleWebSocket(c *gin.Context) {
	conn, err := s.upgrader.Upgrade(c.Writer, c.Request, nil)
	if err != nil {
		log.Printf("WebSocket upgrade failed: %v", err)
		return
	}
	s.mutex.Lock()
	s.clients[conn] = true
	s.mutex.Unlock()
	log.Printf("New WebSocket client connected. Total clients: %d", len(s.clients))
	defer func() {
		s.mutex.Lock()
		delete(s.clients, conn)
		s.mutex.Unlock()
		conn.Close()
		log.Printf("WebSocket client disconnected. Total clients: %d", len(s.clients))
	}()
	for {
		_, message, err := conn.ReadMessage()
		if err != nil {
			log.Printf("WebSocket read error: %v", err)
			break
		}
		log.Printf("Received WebSocket message: %s", string(message))
	}
}

// handleBroadcasts sends messages to all connected WebSocket clients
func (s *Server) handleBroadcasts() {
	for message := range s.broadcast {
		s.mutex.RLock()
		for client := range s.clients {
			if err := client.WriteJSON(message); err != nil {
				log.Printf("WebSocket write error: %v", err)
				client.Close()
				delete(s.clients, client)
			}
		}
		s.mutex.RUnlock()
	}
}

// Broadcast sends a message to all connected WebSocket clients
func (s *Server) Broadcast(message interface{}) {
	s.broadcast <- message
}
