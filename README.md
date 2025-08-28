# 💒 Wedding Share - Photo Collection App

A beautiful and secure photo sharing application built with Go (Golang) for wedding celebrations. Allow your guests to easily share photos and videos while maintaining control over what gets published.

## ✨ Features

### 🎯 Guest Access & Control
- **Invite-only access** using wedding codes
- **Guest registration** without full account creation (just name/email/phone)
- **Secure authentication** with JWT tokens
- **Access logging** for analytics

### 📸 Photo & Video Management
- **Easy upload** from phone camera/gallery
- **Drag & drop** interface for desktop users
- **Multiple file support** (JPG, PNG, GIF, MP4, MOV, AVI)
- **File size limits** (configurable, default 50MB)

### 🗂️ Smart Organization
- **Event-based sorting** (Haldi, Mehendi, Sangeet, Wedding, Reception)
- **Automatic tagging** by people, location, and custom tags
- **Metadata extraction** (dimensions, file type, size)

### 🔄 Real-time Experience
- **Live feed** showing new uploads instantly
- **WebSocket support** for real-time updates
- **Instant notifications** when new content is added

### 📱 Download & Sharing
- **High-quality downloads** for personal use
- **Social media ready** low-quality versions
- **Watermark options** (configurable)
- **Batch download** support

### 👑 Admin Controls
- **Photo approval system** before publishing
- **Content moderation** tools
- **User management** capabilities
- **Analytics dashboard**

### 🔒 Privacy Features
- **Private albums** visible only to the couple
- **Public sharing** for approved content
- **Guest-only access** with wedding codes

## 🚀 Quick Start

### Prerequisites
- Go 1.21 or higher
- SQLite (included, no external database needed)

### Installation

1. **Clone the repository**
   ```bash
   git clone <your-repo-url>
   cd WeddingShare
   ```

2. **Install dependencies**
   ```bash
   go mod tidy
   ```

3. **Configure environment**
   ```bash
   cp env.example .env
   # Edit .env with your wedding details
   ```

4. **Run the application**
   ```bash
   go run main.go
   ```

5. **Access the app**
   - Open your browser to `http://localhost:8080`
   - Use the wedding code from your `.env` file

## ⚙️ Configuration

### Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `PORT` | Server port | `8080` |
| `DATABASE_URL` | SQLite database path | `wedding_share.db` |
| `UPLOAD_PATH` | File upload directory | `./uploads` |
| `JWT_SECRET` | JWT signing secret | `your-secret-key` |
| `WEDDING_CODE` | Wedding access code | `WEDDING2024` |
| `ADMIN_EMAIL` | Admin user email | `admin@wedding.com` |

### Customization

1. **Wedding Events**: Edit the events in `internal/database/database.go`
2. **File Types**: Modify allowed file types in `internal/config/config.go`
3. **Upload Limits**: Adjust file size limits in the configuration
4. **Styling**: Customize the web interface in `static/index.html`

## 📱 Usage Guide

### For Guests

1. **Access the App**
   - Visit the wedding share URL
   - Enter your name, email, and the wedding code
   - Click "Join Wedding"

2. **Upload Photos/Videos**
   - Drag & drop files or click to browse
   - Select an event (optional)
   - Add tags (optional)
   - Mark as private if desired
   - Click upload

3. **View & Download**
   - Browse the photo feed
   - Click on media to download
   - Filter by events
   - View private content (if you're the couple)

### For Admins (Couple)

1. **Login**
   - Use admin credentials
   - Access admin panel

2. **Moderate Content**
   - Review pending uploads
   - All uploads are pre-approved by default
- Admins can revoke specific media items
   - Manage events and users

3. **Analytics**
   - View upload statistics
   - Monitor guest activity
   - Track popular content

## 🏗️ Architecture

### Backend (Go)
- **Gin Framework**: Fast HTTP web framework
- **GORM**: Database ORM with SQLite
- **JWT**: Secure authentication
- **WebSockets**: Real-time communication
- **File Handling**: Secure file uploads and storage

### Frontend (HTML/CSS/JavaScript)
- **Responsive Design**: Works on all devices
- **Modern UI**: Beautiful gradient design
- **Drag & Drop**: Intuitive file uploads
- **Real-time Updates**: Live content feed

### Database Schema
- **Users**: Guest and admin accounts
- **Events**: Wedding event organization
- **Media**: Photo/video metadata and storage
- **Tags**: Content categorization
- **Access Logs**: User activity tracking

## 🔧 Development

### Project Structure
```
WeddingShare/
├── main.go                 # Application entry point
├── go.mod                  # Go module file
├── internal/               # Internal packages
│   ├── config/            # Configuration management
│   ├── database/          # Database models and setup
│   ├── auth/              # Authentication logic
│   ├── handlers/          # HTTP request handlers
│   ├── middleware/        # HTTP middleware
│   └── server/            # Server setup and routing
├── static/                 # Web interface
│   └── index.html         # Main application page
├── uploads/                # File storage (created automatically)
└── env.example            # Environment configuration template
```

### Adding New Features

1. **New API Endpoint**
   - Add handler in `internal/handlers/`
   - Register route in `internal/server/server.go`
   - Update frontend in `static/index.html`

2. **Database Changes**
   - Modify models in `internal/database/database.go`
   - Run `go run main.go` to auto-migrate

3. **Frontend Updates**
   - Edit `static/index.html`
   - Test responsive design on mobile

## 🚀 Deployment

### Local Development
```bash
go run main.go
```

### Production Build
```bash
go build -o wedding-share main.go
./wedding-share
```

### Docker Deployment
```dockerfile
FROM golang:1.21-alpine AS builder
WORKDIR /app
COPY . .
RUN go mod download
RUN go build -o wedding-share main.go

FROM alpine:latest
RUN apk --no-cache add ca-certificates
WORKDIR /root/
COPY --from=builder /app/wedding-share .
EXPOSE 8080
CMD ["./wedding-share"]
```

### Cloud Deployment
- **Heroku**: Easy deployment with Go buildpack
- **AWS**: Use EC2 or Lambda with S3 for file storage
- **Google Cloud**: App Engine or Cloud Run
- **DigitalOcean**: Droplet with managed database

## 🔒 Security Features

- **JWT Authentication**: Secure token-based auth
- **File Validation**: Type and size restrictions
- **Rate Limiting**: Prevent abuse
- **Access Control**: Role-based permissions
- **Secure Headers**: CORS and security middleware

## 📊 Performance

- **SQLite**: Fast local database
- **File Caching**: Efficient file serving
- **Compression**: Optimized file handling
- **Connection Pooling**: Efficient database connections

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Test thoroughly
5. Submit a pull request

## 📄 License

This project is licensed under the MIT License - see the LICENSE file for details.

## 🆘 Support

- **Issues**: Report bugs via GitHub Issues
- **Questions**: Open a GitHub Discussion
- **Feature Requests**: Submit via GitHub Issues

## 🎉 Special Thanks

Built with ❤️ for couples celebrating their special day. May your wedding photos bring joy for years to come!

---

**Happy Wedding Planning! 💕**




