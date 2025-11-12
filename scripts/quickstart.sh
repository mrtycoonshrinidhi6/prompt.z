#!/bin/bash

# Promptzy Quick Start Script
# This script sets up the development environment and starts all services

set -e

echo "🚀 Starting Promptzy Quick Setup..."

# Check if Docker is installed
if ! command -v docker &> /dev/null; then
    echo "❌ Docker is not installed. Please install Docker first."
    exit 1
fi

if ! command -v docker-compose &> /dev/null; then
    echo "❌ Docker Compose is not installed. Please install Docker Compose first."
    exit 1
fi

# Check if .env file exists
if [ ! -f .env ]; then
    echo "📝 Creating .env file from template..."
    cp env.sample .env
    echo "⚠️  Please edit .env file with your actual configuration values"
    echo "   Required: SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY"
    read -p "Press Enter to continue after editing .env file..."
fi

# Create necessary directories
echo "📁 Creating directories..."
mkdir -p models logs uploads

# Download sample model if not exists
if [ ! -f "models/codellama-7b-instruct.gguf" ]; then
    echo "📥 Downloading sample model (this may take a while)..."
    echo "   For development, you can use a smaller model or skip this step"
    echo "   Place your GGUF model in models/codellama-7b-instruct.gguf"
fi

# Build and start services
echo "🔨 Building and starting services..."
docker-compose up --build -d

# Wait for services to be healthy
echo "⏳ Waiting for services to be ready..."
sleep 30

# Check service health
echo "🏥 Checking service health..."

# Check Redis
if docker-compose exec redis redis-cli ping | grep -q "PONG"; then
    echo "✅ Redis is healthy"
else
    echo "❌ Redis is not responding"
fi

# Check PostgreSQL
if docker-compose exec postgres pg_isready -U postgres | grep -q "accepting connections"; then
    echo "✅ PostgreSQL is healthy"
else
    echo "❌ PostgreSQL is not responding"
fi

# Check Model Service
if curl -f http://localhost:8000/health &> /dev/null; then
    echo "✅ Model Service is healthy"
else
    echo "❌ Model Service is not responding"
fi

# Check Backend
if curl -f http://localhost:3001/health &> /dev/null; then
    echo "✅ Backend API is healthy"
else
    echo "❌ Backend API is not responding"
fi

# Check Frontend
if curl -f http://localhost:3000 &> /dev/null; then
    echo "✅ Frontend is healthy"
else
    echo "❌ Frontend is not responding"
fi

echo ""
echo "🎉 Promptzy is now running!"
echo ""
echo "📊 Service URLs:"
echo "   Frontend:     http://localhost:3000"
echo "   Backend API:  http://localhost:3001"
echo "   Model Service: http://localhost:8000"
echo "   PostgreSQL:   localhost:5432"
echo "   Redis:        localhost:6379"
echo ""
echo "📚 Next steps:"
echo "   1. Open http://localhost:3000 in your browser"
echo "   2. Create an account or login"
echo "   3. Start generating MERN stack applications!"
echo ""
echo "🛠️  Development commands:"
echo "   View logs:    docker-compose logs -f [service-name]"
echo "   Stop services: docker-compose down"
echo "   Restart:      docker-compose restart [service-name]"
echo ""
echo "📖 For more information, see README.md"
