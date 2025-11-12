#!/bin/bash

# Promptzy Health Check Script
# Checks the health of all services and components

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

# Configuration
FRONTEND_URL="http://localhost:3000"
BACKEND_URL="http://localhost:3001"
MODEL_SERVICE_URL="http://localhost:8000"
DATABASE_URL="${DATABASE_URL:-postgresql://postgres:postgres@localhost:5432/Promptzy}"
REDIS_URL="${REDIS_URL:-redis://localhost:6379}"

# Health check functions
check_service() {
    local service_name=$1
    local url=$2
    local expected_status=${3:-200}
    
    print_status "Checking $service_name at $url..."
    
    if response=$(curl -s -o /dev/null -w "%{http_code}" "$url/health" 2>/dev/null); then
        if [ "$response" = "$expected_status" ]; then
            print_success "$service_name is healthy (HTTP $response)"
            return 0
        else
            print_error "$service_name returned HTTP $response (expected $expected_status)"
            return 1
        fi
    else
        print_error "$service_name is not responding"
        return 1
    fi
}

check_database() {
    print_status "Checking database connection..."
    
    if command -v psql &> /dev/null; then
        if psql "$DATABASE_URL" -c "SELECT 1;" &> /dev/null; then
            print_success "Database connection is healthy"
            return 0
        else
            print_error "Database connection failed"
            return 1
        fi
    else
        print_warning "psql not found, skipping database check"
        return 0
    fi
}

check_redis() {
    print_status "Checking Redis connection..."
    
    if command -v redis-cli &> /dev/null; then
        if redis-cli -u "$REDIS_URL" ping &> /dev/null; then
            print_success "Redis connection is healthy"
            return 0
        else
            print_error "Redis connection failed"
            return 1
        fi
    else
        print_warning "redis-cli not found, skipping Redis check"
        return 0
    fi
}

check_docker_services() {
    print_status "Checking Docker services..."
    
    if command -v docker &> /dev/null; then
        if docker-compose ps | grep -q "Up"; then
            print_success "Docker services are running"
            return 0
        else
            print_error "Docker services are not running"
            return 1
        fi
    else
        print_warning "Docker not found, skipping Docker check"
        return 0
    fi
}

check_disk_space() {
    print_status "Checking disk space..."
    
    local usage=$(df -h . | awk 'NR==2 {print $5}' | sed 's/%//')
    if [ "$usage" -lt 80 ]; then
        print_success "Disk space is healthy (${usage}% used)"
        return 0
    elif [ "$usage" -lt 90 ]; then
        print_warning "Disk space is getting low (${usage}% used)"
        return 0
    else
        print_error "Disk space is critically low (${usage}% used)"
        return 1
    fi
}

check_memory() {
    print_status "Checking memory usage..."
    
    if command -v free &> /dev/null; then
        local usage=$(free | awk 'NR==2{printf "%.0f", $3*100/$2}')
        if [ "$usage" -lt 80 ]; then
            print_success "Memory usage is healthy (${usage}% used)"
            return 0
        elif [ "$usage" -lt 90 ]; then
            print_warning "Memory usage is high (${usage}% used)"
            return 0
        else
            print_error "Memory usage is critically high (${usage}% used)"
            return 1
        fi
    else
        print_warning "free command not found, skipping memory check"
        return 0
    fi
}

check_ports() {
    print_status "Checking if required ports are available..."
    
    local ports=(3000 3001 8000 5432 6379)
    local all_available=true
    
    for port in "${ports[@]}"; do
        if netstat -tuln 2>/dev/null | grep -q ":$port "; then
            print_success "Port $port is in use (service running)"
        else
            print_warning "Port $port is not in use"
            all_available=false
        fi
    done
    
    if [ "$all_available" = true ]; then
        return 0
    else
        return 1
    fi
}

check_environment() {
    print_status "Checking environment variables..."
    
    local required_vars=(
        "SUPABASE_URL"
        "SUPABASE_ANON_KEY"
        "SUPABASE_SERVICE_ROLE_KEY"
    )
    
    local missing_vars=()
    
    for var in "${required_vars[@]}"; do
        if [ -z "${!var}" ]; then
            missing_vars+=("$var")
        fi
    done
    
    if [ ${#missing_vars[@]} -eq 0 ]; then
        print_success "All required environment variables are set"
        return 0
    else
        print_error "Missing environment variables: ${missing_vars[*]}"
        return 1
    fi
}

# Main health check function
main() {
    print_status "Starting Promptzy health check..."
    echo
    
    local failed_checks=0
    
    # Check environment
    if ! check_environment; then
        ((failed_checks++))
    fi
    echo
    
    # Check system resources
    if ! check_disk_space; then
        ((failed_checks++))
    fi
    
    if ! check_memory; then
        ((failed_checks++))
    fi
    echo
    
    # Check ports
    if ! check_ports; then
        ((failed_checks++))
    fi
    echo
    
    # Check Docker services
    if ! check_docker_services; then
        ((failed_checks++))
    fi
    echo
    
    # Check database
    if ! check_database; then
        ((failed_checks++))
    fi
    echo
    
    # Check Redis
    if ! check_redis; then
        ((failed_checks++))
    fi
    echo
    
    # Check services
    if ! check_service "Frontend" "$FRONTEND_URL"; then
        ((failed_checks++))
    fi
    
    if ! check_service "Backend" "$BACKEND_URL"; then
        ((failed_checks++))
    fi
    
    if ! check_service "Model Service" "$MODEL_SERVICE_URL"; then
        ((failed_checks++))
    fi
    echo
    
    # Summary
    if [ $failed_checks -eq 0 ]; then
        print_success "All health checks passed! Promptzy is healthy."
        exit 0
    else
        print_error "$failed_checks health check(s) failed. Please review the issues above."
        exit 1
    fi
}

# Help function
show_help() {
    echo "Promptzy Health Check Script"
    echo
    echo "Usage: $0 [OPTIONS]"
    echo
    echo "Options:"
    echo "  -h, --help     Show this help message"
    echo "  -v, --verbose  Enable verbose output"
    echo
    echo "Environment Variables:"
    echo "  DATABASE_URL   Database connection string"
    echo "  REDIS_URL      Redis connection string"
    echo "  FRONTEND_URL   Frontend service URL (default: http://localhost:3000)"
    echo "  BACKEND_URL    Backend service URL (default: http://localhost:3001)"
    echo "  MODEL_SERVICE_URL Model service URL (default: http://localhost:8000)"
    echo
    echo "Examples:"
    echo "  $0                    # Run all health checks"
    echo "  $0 --verbose          # Run with verbose output"
    echo "  DATABASE_URL=postgresql://user:pass@host:5432/db $0"
}

# Parse command line arguments
while [[ $# -gt 0 ]]; do
    case $1 in
        -h|--help)
            show_help
            exit 0
            ;;
        -v|--verbose)
            set -x
            shift
            ;;
        *)
            print_error "Unknown option: $1"
            show_help
            exit 1
            ;;
    esac
done

# Run main function
main
