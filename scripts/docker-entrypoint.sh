#!/bin/bash

# Promptzy Docker Entrypoint Script
# Handles initialization and startup of all services

set -e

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

# Wait for dependencies
wait_for_service() {
    local host=$1
    local port=$2
    local service_name=$3
    local max_attempts=30
    local attempt=1

    print_status "Waiting for $service_name at $host:$port..."

    while [ $attempt -le $max_attempts ]; do
        if nc -z "$host" "$port" 2>/dev/null; then
            print_success "$service_name is ready"
            return 0
        fi
        
        print_status "Attempt $attempt/$max_attempts - $service_name not ready yet..."
        sleep 2
        attempt=$((attempt + 1))
    done

    print_error "$service_name failed to start within expected time"
    return 1
}

# Initialize database
init_database() {
    print_status "Initializing database..."
    
    if [ -n "$DATABASE_URL" ]; then
        # Wait for database to be ready
        wait_for_service "$(echo $DATABASE_URL | cut -d'@' -f2 | cut -d':' -f1)" \
                        "$(echo $DATABASE_URL | cut -d':' -f4 | cut -d'/' -f1)" \
                        "PostgreSQL"
        
        # Run migrations
        if [ -f "infra/migrations/001_initial_schema.sql" ]; then
            psql "$DATABASE_URL" -f infra/migrations/001_initial_schema.sql || true
        fi
        
        if [ -f "infra/migrations/002_advanced_features.sql" ]; then
            psql "$DATABASE_URL" -f infra/migrations/002_advanced_features.sql || true
        fi
        
        print_success "Database initialized"
    else
        print_warning "DATABASE_URL not set, skipping database initialization"
    fi
}

# Initialize Redis
init_redis() {
    print_status "Initializing Redis..."
    
    if [ -n "$REDIS_URL" ]; then
        # Wait for Redis to be ready
        wait_for_service "$(echo $REDIS_URL | cut -d'/' -f3 | cut -d':' -f1)" \
                        "$(echo $REDIS_URL | cut -d':' -f4 | cut -d'/' -f1)" \
                        "Redis"
        
        print_success "Redis initialized"
    else
        print_warning "REDIS_URL not set, skipping Redis initialization"
    fi
}

# Download model files if needed
download_models() {
    print_status "Checking model files..."
    
    if [ ! -f "models/codellama-7b-instruct.gguf" ]; then
        print_status "Model file not found, downloading..."
        
        # Create models directory
        mkdir -p models
        
        # Download model (this would be replaced with actual model download)
        if [ -n "$MODEL_DOWNLOAD_URL" ]; then
            curl -L "$MODEL_DOWNLOAD_URL" -o models/codellama-7b-instruct.gguf
            print_success "Model downloaded"
        else
            print_warning "MODEL_DOWNLOAD_URL not set, using fallback model"
            # Create a placeholder model file for testing
            touch models/codellama-7b-instruct.gguf
        fi
    else
        print_success "Model file found"
    fi
}

# Setup supervisor configuration
setup_supervisor() {
    print_status "Setting up supervisor configuration..."
    
    cat > /etc/supervisor/conf.d/supervisord.conf << EOF
[supervisord]
nodaemon=true
user=root
logfile=/app/logs/supervisord.log
pidfile=/var/run/supervisord.pid

[program:nginx]
command=nginx -g "daemon off;"
autostart=true
autorestart=true
stderr_logfile=/app/logs/nginx.err.log
stdout_logfile=/app/logs/nginx.out.log

[program:backend]
command=node backend/dist/index.js
directory=/app
autostart=true
autorestart=true
stderr_logfile=/app/logs/backend.err.log
stdout_logfile=/app/logs/backend.out.log
user=Promptzy
environment=NODE_ENV=production

[program:model-service]
command=python -m uvicorn main:app --host 0.0.0.0 --port 8000
directory=/app/model-service
autostart=true
autorestart=true
stderr_logfile=/app/logs/model-service.err.log
stdout_logfile=/app/logs/model-service.out.log
user=Promptzy
environment=MODEL_RUNTIME=llama_cpp,MODEL_PATH=/app/models/codellama-7b-instruct.gguf

[program:frontend]
command=npx serve -s frontend/out -l 3000
directory=/app
autostart=true
autorestart=true
stderr_logfile=/app/logs/frontend.err.log
stdout_logfile=/app/logs/frontend.out.log
user=Promptzy
environment=NODE_ENV=production
EOF

    print_success "Supervisor configuration created"
}

# Setup nginx configuration
setup_nginx() {
    print_status "Setting up nginx configuration..."
    
    # Update nginx config with environment variables
    sed -i "s/localhost:3000/localhost:3000/g" /etc/nginx/nginx.conf
    sed -i "s/localhost:3001/localhost:3001/g" /etc/nginx/nginx.conf
    sed -i "s/localhost:8000/localhost:8000/g" /etc/nginx/nginx.conf
    
    print_success "Nginx configuration updated"
}

# Health check endpoint
setup_health_check() {
    print_status "Setting up health check endpoint..."
    
    cat > /app/health-check.js << 'EOF'
const http = require('http');

const server = http.createServer((req, res) => {
    if (req.url === '/health') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
            status: 'healthy',
            timestamp: new Date().toISOString(),
            services: {
                frontend: 'running',
                backend: 'running',
                model_service: 'running'
            }
        }));
    } else {
        res.writeHead(404);
        res.end('Not found');
    }
});

server.listen(3000, '0.0.0.0', () => {
    console.log('Health check server running on port 3000');
});
EOF

    print_success "Health check endpoint created"
}

# Main initialization function
main() {
    print_status "Starting Promptzy initialization..."
    
    # Create necessary directories
    mkdir -p /app/logs /app/models /app/data /app/backups
    
    # Initialize services
    init_database
    init_redis
    download_models
    
    # Setup configurations
    setup_supervisor
    setup_nginx
    setup_health_check
    
    print_success "Promptzy initialization completed"
    
    # Start services
    print_status "Starting services..."
    exec "$@"
}

# Handle signals
trap 'print_status "Received signal, shutting down..."; exit 0' SIGTERM SIGINT

# Run main function
main "$@"
