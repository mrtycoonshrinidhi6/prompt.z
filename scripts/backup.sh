#!/bin/bash

# Promptzy Backup Script
# Creates comprehensive backups of the Promptzy system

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
BACKUP_DIR="${BACKUP_DIR:-./backups}"
TIMESTAMP=$(date +"%Y%m%d_%H%M%S")
BACKUP_NAME="Promptzy_backup_${TIMESTAMP}"
DATABASE_URL="${DATABASE_URL:-postgresql://postgres:postgres@localhost:5432/Promptzy}"
REDIS_URL="${REDIS_URL:-redis://localhost:6379}"

# Create backup directory
mkdir -p "$BACKUP_DIR/$BACKUP_NAME"

print_status "Starting Promptzy backup to $BACKUP_DIR/$BACKUP_NAME"

# Function to backup database
backup_database() {
    print_status "Backing up database..."
    
    if command -v pg_dump &> /dev/null; then
        pg_dump "$DATABASE_URL" > "$BACKUP_DIR/$BACKUP_NAME/database.sql"
        print_success "Database backup completed"
    else
        print_warning "pg_dump not found, skipping database backup"
    fi
}

# Function to backup Redis
backup_redis() {
    print_status "Backing up Redis data..."
    
    if command -v redis-cli &> /dev/null; then
        redis-cli -u "$REDIS_URL" --rdb "$BACKUP_DIR/$BACKUP_NAME/redis.rdb"
        print_success "Redis backup completed"
    else
        print_warning "redis-cli not found, skipping Redis backup"
    fi
}

# Function to backup model files
backup_models() {
    print_status "Backing up model files..."
    
    if [ -d "model-service/models" ]; then
        cp -r model-service/models "$BACKUP_DIR/$BACKUP_NAME/"
        print_success "Model files backup completed"
    else
        print_warning "Model directory not found, skipping model backup"
    fi
    
    if [ -d "llm-training/checkpoints" ]; then
        cp -r llm-training/checkpoints "$BACKUP_DIR/$BACKUP_NAME/"
        print_success "Training checkpoints backup completed"
    else
        print_warning "Training checkpoints directory not found, skipping checkpoint backup"
    fi
}

# Function to backup configuration files
backup_config() {
    print_status "Backing up configuration files..."
    
    # Backup environment files
    if [ -f ".env" ]; then
        cp .env "$BACKUP_DIR/$BACKUP_NAME/"
    fi
    
    if [ -f "env.sample" ]; then
        cp env.sample "$BACKUP_DIR/$BACKUP_NAME/"
    fi
    
    # Backup Docker configuration
    if [ -f "docker-compose.yml" ]; then
        cp docker-compose.yml "$BACKUP_DIR/$BACKUP_NAME/"
    fi
    
    # Backup Kubernetes configurations
    if [ -d "infra/kubernetes" ]; then
        cp -r infra/kubernetes "$BACKUP_DIR/$BACKUP_NAME/"
    fi
    
    # Backup nginx configuration
    if [ -f "nginx.conf" ]; then
        cp nginx.conf "$BACKUP_DIR/$BACKUP_NAME/"
    fi
    
    print_success "Configuration files backup completed"
}

# Function to backup logs
backup_logs() {
    print_status "Backing up logs..."
    
    # Create logs directory
    mkdir -p "$BACKUP_DIR/$BACKUP_NAME/logs"
    
    # Backup application logs
    if [ -d "logs" ]; then
        cp -r logs/* "$BACKUP_DIR/$BACKUP_NAME/logs/" 2>/dev/null || true
    fi
    
    # Backup training logs
    if [ -d "llm-training/logs" ]; then
        cp -r llm-training/logs/* "$BACKUP_DIR/$BACKUP_NAME/logs/" 2>/dev/null || true
    fi
    
    # Backup Docker logs
    if command -v docker &> /dev/null; then
        docker-compose logs > "$BACKUP_DIR/$BACKUP_NAME/logs/docker-compose.log" 2>/dev/null || true
    fi
    
    print_success "Logs backup completed"
}

# Function to backup user data
backup_user_data() {
    print_status "Backing up user data..."
    
    # This would typically backup user-uploaded files, projects, etc.
    # For now, we'll backup any user data directories if they exist
    
    if [ -d "uploads" ]; then
        cp -r uploads "$BACKUP_DIR/$BACKUP_NAME/"
    fi
    
    if [ -d "user-data" ]; then
        cp -r user-data "$BACKUP_DIR/$BACKUP_NAME/"
    fi
    
    print_success "User data backup completed"
}

# Function to create backup manifest
create_manifest() {
    print_status "Creating backup manifest..."
    
    cat > "$BACKUP_DIR/$BACKUP_NAME/MANIFEST.txt" << EOF
Promptzy Backup Manifest
======================

Backup Date: $(date)
Backup Name: $BACKUP_NAME
System: $(uname -a)
Hostname: $(hostname)

Contents:
- database.sql: Database dump
- redis.rdb: Redis data dump
- models/: Model files and checkpoints
- config/: Configuration files
- logs/: Application and system logs
- user-data/: User uploaded data

Backup Size: $(du -sh "$BACKUP_DIR/$BACKUP_NAME" | cut -f1)

Environment:
- Database URL: $DATABASE_URL
- Redis URL: $REDIS_URL
- Backup Directory: $BACKUP_DIR

Restore Instructions:
1. Stop all Promptzy services
2. Restore database: psql \$DATABASE_URL < database.sql
3. Restore Redis: redis-cli -u \$REDIS_URL --pipe < redis.rdb
4. Restore files: cp -r models/ config/ logs/ user-data/ to appropriate locations
5. Restart services

EOF
    
    print_success "Backup manifest created"
}

# Function to compress backup
compress_backup() {
    print_status "Compressing backup..."
    
    cd "$BACKUP_DIR"
    tar -czf "${BACKUP_NAME}.tar.gz" "$BACKUP_NAME"
    rm -rf "$BACKUP_NAME"
    
    print_success "Backup compressed to ${BACKUP_NAME}.tar.gz"
    print_status "Backup size: $(du -sh "${BACKUP_NAME}.tar.gz" | cut -f1)"
}

# Function to cleanup old backups
cleanup_old_backups() {
    local keep_days=${1:-30}
    
    print_status "Cleaning up backups older than $keep_days days..."
    
    find "$BACKUP_DIR" -name "Promptzy_backup_*.tar.gz" -type f -mtime +$keep_days -delete
    
    print_success "Old backups cleaned up"
}

# Function to verify backup
verify_backup() {
    print_status "Verifying backup integrity..."
    
    local backup_file="$BACKUP_DIR/${BACKUP_NAME}.tar.gz"
    
    if [ -f "$backup_file" ]; then
        if tar -tzf "$backup_file" > /dev/null 2>&1; then
            print_success "Backup integrity verified"
            return 0
        else
            print_error "Backup integrity check failed"
            return 1
        fi
    else
        print_error "Backup file not found"
        return 1
    fi
}

# Main backup function
main() {
    print_status "Starting Promptzy backup process..."
    
    # Create backup directory
    mkdir -p "$BACKUP_DIR"
    
    # Run backup tasks
    backup_database
    backup_redis
    backup_models
    backup_config
    backup_logs
    backup_user_data
    create_manifest
    
    # Compress backup
    compress_backup
    
    # Verify backup
    if verify_backup; then
        print_success "Backup completed successfully!"
        print_status "Backup location: $BACKUP_DIR/${BACKUP_NAME}.tar.gz"
    else
        print_error "Backup verification failed!"
        exit 1
    fi
    
    # Cleanup old backups
    cleanup_old_backups
}

# Help function
show_help() {
    echo "Promptzy Backup Script"
    echo
    echo "Usage: $0 [OPTIONS]"
    echo
    echo "Options:"
    echo "  -h, --help           Show this help message"
    echo "  -d, --directory DIR  Backup directory (default: ./backups)"
    echo "  -c, --cleanup DAYS   Cleanup backups older than DAYS (default: 30)"
    echo "  -v, --verbose        Enable verbose output"
    echo
    echo "Environment Variables:"
    echo "  BACKUP_DIR           Backup directory"
    echo "  DATABASE_URL         Database connection string"
    echo "  REDIS_URL            Redis connection string"
    echo
    echo "Examples:"
    echo "  $0                           # Create backup in ./backups"
    echo "  $0 -d /backups               # Create backup in /backups"
    echo "  $0 -c 7                      # Cleanup backups older than 7 days"
    echo "  BACKUP_DIR=/backups $0       # Use environment variable"
}

# Parse command line arguments
while [[ $# -gt 0 ]]; do
    case $1 in
        -h|--help)
            show_help
            exit 0
            ;;
        -d|--directory)
            BACKUP_DIR="$2"
            shift 2
            ;;
        -c|--cleanup)
            cleanup_old_backups "$2"
            shift 2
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
