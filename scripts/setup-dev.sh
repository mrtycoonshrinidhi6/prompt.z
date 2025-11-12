#!/bin/bash

# Promptzy Development Setup Script
# This script sets up the development environment for Promptzy

set -e

echo "🚀 Setting up Promptzy development environment..."

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

print_status() {
    echo -e "${BLUE}[INFO]${NC} $1"
}

print_success() {
    echo -e "${GREEN}[SUCCESS]${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

print_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

# Check if required tools are installed
check_requirements() {
    print_status "Checking requirements..."
    
    # Check Node.js
    if ! command -v node &> /dev/null; then
        print_error "Node.js is not installed. Please install Node.js 18+ first."
        exit 1
    fi
    
    NODE_VERSION=$(node --version | cut -d'v' -f2 | cut -d'.' -f1)
    if [ "$NODE_VERSION" -lt 18 ]; then
        print_error "Node.js version 18+ is required. Current version: $(node --version)"
        exit 1
    fi
    print_success "Node.js $(node --version) is installed"
    
    # Check Python
    if ! command -v python3 &> /dev/null; then
        print_error "Python 3 is not installed. Please install Python 3.9+ first."
        exit 1
    fi
    
    PYTHON_VERSION=$(python3 --version | cut -d' ' -f2 | cut -d'.' -f1,2)
    print_success "Python $PYTHON_VERSION is installed"
    
    # Check Docker (optional)
    if command -v docker &> /dev/null; then
        print_success "Docker is installed"
    else
        print_warning "Docker is not installed. You can still run individual services."
    fi
}

# Setup environment variables
setup_env() {
    print_status "Setting up environment variables..."
    
    if [ ! -f .env ]; then
        if [ -f env.sample ]; then
            cp env.sample .env
            print_success "Created .env file from template"
        else
            print_error "env.sample file not found"
            exit 1
        fi
    else
        print_warning ".env file already exists, skipping..."
    fi
    
    print_warning "Please edit .env file with your actual configuration values"
    print_warning "Required: SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY"
}

# Install backend dependencies
setup_backend() {
    print_status "Setting up backend..."
    
    cd backend
    
    if [ ! -f package.json ]; then
        print_error "Backend package.json not found"
        exit 1
    fi
    
    print_status "Installing backend dependencies..."
    npm install
    
    print_status "Building backend..."
    npm run build
    
    cd ..
    print_success "Backend setup complete"
}

# Install frontend dependencies
setup_frontend() {
    print_status "Setting up frontend..."
    
    cd frontend
    
    if [ ! -f package.json ]; then
        print_error "Frontend package.json not found"
        exit 1
    fi
    
    print_status "Installing frontend dependencies..."
    npm install
    
    cd ..
    print_success "Frontend setup complete"
}

# Install model service dependencies
setup_model_service() {
    print_status "Setting up model service..."
    
    cd model-service
    
    if [ ! -f requirements.txt ]; then
        print_error "Model service requirements.txt not found"
        exit 1
    fi
    
    print_status "Installing model service dependencies..."
    pip3 install -r requirements.txt
    
    cd ..
    print_success "Model service setup complete"
}

# Install LLM training dependencies
setup_llm_training() {
    print_status "Setting up LLM training..."
    
    cd llm-training
    
    if [ ! -f requirements.txt ]; then
        print_error "LLM training requirements.txt not found"
        exit 1
    fi
    
    print_status "Installing LLM training dependencies..."
    pip3 install -r requirements.txt
    
    cd ..
    print_success "LLM training setup complete"
}

# Create necessary directories
create_directories() {
    print_status "Creating necessary directories..."
    
    mkdir -p models logs uploads
    mkdir -p llm-training/data/raw llm-training/data/processed
    mkdir -p llm-training/checkpoints llm-training/logs
    
    print_success "Directories created"
}

# Setup database (if using local PostgreSQL)
setup_database() {
    print_status "Setting up database..."
    
    # Check if PostgreSQL is running
    if command -v psql &> /dev/null; then
        print_status "PostgreSQL found, you can run migrations manually:"
        print_status "  psql -d Promptzy -f infra/migrations/001_initial_schema.sql"
        print_status "  psql -d Promptzy -f infra/seeds/sample_data.sql"
    else
        print_warning "PostgreSQL not found. Please set up your database manually or use Supabase."
    fi
}

# Download sample model (optional)
download_sample_model() {
    print_status "Checking for sample model..."
    
    if [ ! -f "models/codellama-7b-instruct.gguf" ]; then
        print_warning "No GGUF model found. You can:"
        print_warning "  1. Train your own model using the LLM training scripts"
        print_warning "  2. Download a pre-trained model and place it in models/"
        print_warning "  3. Use hosted model API by setting MODEL_RUNTIME=hosted in .env"
    else
        print_success "GGUF model found"
    fi
}

# Main setup function
main() {
    print_status "Starting Promptzy development setup..."
    
    check_requirements
    setup_env
    create_directories
    setup_backend
    setup_frontend
    setup_model_service
    setup_llm_training
    setup_database
    download_sample_model
    
    echo ""
    print_success "🎉 Development environment setup complete!"
    echo ""
    print_status "Next steps:"
    print_status "  1. Edit .env file with your configuration"
    print_status "  2. Set up your database (PostgreSQL or Supabase)"
    print_status "  3. Start the services:"
    echo ""
    print_status "  # Start all services with Docker:"
    print_status "  docker-compose up -d"
    echo ""
    print_status "  # Or start individual services:"
    print_status "  # Terminal 1 - Model Service:"
    print_status "  cd model-service && python -m uvicorn main:app --reload"
    echo ""
    print_status "  # Terminal 2 - Backend:"
    print_status "  cd backend && npm run dev"
    echo ""
    print_status "  # Terminal 3 - Frontend:"
    print_status "  cd frontend && npm run dev"
    echo ""
    print_status "  4. Open http://localhost:3000 in your browser"
    echo ""
    print_status "For more information, see docs/setup.md"
}

# Run main function
main
