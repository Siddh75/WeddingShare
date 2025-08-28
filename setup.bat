@echo off
echo ========================================
echo    Wedding Share - Setup Script
echo ========================================
echo.

echo Checking Go installation...
go version >nul 2>&1
if %errorlevel% neq 0 (
    echo ERROR: Go is not installed or not in PATH
    echo Please install Go from: https://golang.org/dl/
    pause
    exit /b 1
)

echo Go is installed. Version:
go version
echo.

echo Installing dependencies...
go mod tidy
if %errorlevel% neq 0 (
    echo ERROR: Failed to install dependencies
    pause
    exit /b 1
)

echo Dependencies installed successfully!
echo.

echo Creating .env file from template...
if not exist .env (
    copy env.example .env
    echo Created .env file. Please edit it with your wedding details.
    echo.
    echo IMPORTANT: Change the JWT_SECRET and WEDDING_CODE in .env file!
    echo.
) else (
    echo .env file already exists.
)

echo.
echo ========================================
echo    Setup Complete!
echo ========================================
echo.
echo To run the application:
echo    go run main.go
echo.
echo Then open your browser to: http://localhost:8080
echo.
echo Default wedding code: WEDDING2024
echo.
pause




