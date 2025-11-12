#!/bin/bash

# Promptzy Restore Script
# Restores Promptzy system from backup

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
DATABASE_URL="${DATABASE_URL:-postgresql://postgres:postgres@localhost:5432/Promptzy}"
REDIS_URL="${REDIS_URL:-redis://localhost:6379}"

# Function to show help
show_help() {
    echo "Promptzy Restore Script"
    echo
    echo "Usage: $0 [OPTIONS] BACKUP_FILE"
    echo
    echo "Options:"
    echo "  -h, --help           Show this help message"
    echo "  -d, --directory DIR  Backup directory (default: ./backups)"
    echo "  -f, --force          Force restore without confirmation"
    echo "  -v, --verbose        Enable verbose output"
    echo
    echo "Arguments:"
    echo "  BACKUP_FILE          Backup file to restore (e.g., Promptzy_backup_20240101_120000.tar.gz)"
    echo
    echo "Environment Variables:"
    echo "  BACKUP_DIR           Backup directory"
    echo "  DATABASE_URL         Database connection string"
    echo "  REDIS_URL            Redis connection string"
    echo
    echo "Examples:"
    echo "  $0 Promptzy_backup_20240101_120000.tar.gz"
    echo "  $0 -d /backups Promptzy_backup_20240101_120000.tar.gz"
    echo "  $0 -f Promptzy_backup_20240101_120000.tar.gz"
}

# Function to list available backups
list_backups() {
    print_status "Available backups in $BACKUP_DIR:"
    
    if [ -d "$BACKUP_DIR" ]; then
        ls -la "$BACKUP_DIR"/*.tar.gz 2>/dev/null | while read -r line; do
            echo "  $line"
        done
    else
        print_warning "Backup directory $BACKUP_DIR does not exist"
    fi
}

# Function to extract backup
extract_backup() {
    local backup_file="$1"
    local extract_dir="$2"
    
    print_status "Extracting backup $backup_file..."
    
    if [ ! -f "$backup_file" ]; then
        print_error "Backup file not found: $backup_file"
        return 1
    fi
    
    # Verify backup integrity
    if ! tar -tzf "$backup_file" > /dev/null 2>&1; then
        print_error "Backup file is corrupted or invalid"
        return 1
    fi
    
    # Extract backup
    tar -xzf "$backup_file" -C "$extract_dir"
    
    print_success "Backup extracted successfully"
}

# Function to restore database
restore_database() {
    local backup_dir="$1"
    
    print_status "Restoring database..."
    
    if [ -f "$backup_dir/database.sql" ]; then
        if command -v psql &> /dev/null; then
            # Drop existing database and recreate
            psql "$DATABASE_URL" -c "DROP SCHEMA public CASCADE; CREATE SCHEMA public;" 2>/dev/null || true
            
            # Restore database
            psql "$DATABASE_URL" < "$backup_dir/database.sql"
            print_success "Database restored successfully"
        else
            print_error "psql not found, cannot restore database"
            return 1
        fi
    else
        print_warning "Database backup not found, skipping database restore"
    fi
}

# Function to restore Redis
restore_redis() {
    local backup_dir="$1"
    
    print_status "Restoring Redis data..."
    
    if [ -f "$backup_dir/redis.rdb" ]; then
        if command -v redis-cli &> /dev/null; then
            # Stop Redis if running
            systemctl stop redis 2>/dev/null || true
            
            # Copy RDB file to Redis data directory
            local redis_data_dir=$(redis-cli -u "$REDIS_URL" CONFIG GET dir | tail -n 1)
            if [ -n "$redis_data_dir" ]; then
                cp "$backup_dir/redis.rdb" "$redis_data_dir/"
                print_success "Redis data restored successfully"
            else
                print_warning "Could not determine Redis data directory"
            fi
            
            # Start Redis
            systemctl start redis 2>/dev/null || true
        else
            print_error "redis-cli not found, cannot restore Redis data"
            return 1
        fi
    else
        print_warning "Redis backup not found, skipping Redis restore"
    fi
}

# Function to restore model files
restore_models() {
    local backup_dir="$1"
    
    print_status "Restoring model files..."
    
    if [ -d "$backup_dir/models" ]; then
        mkdir -p model-service/models
        cp -r "$backup_dir/models"/* model-service/models/
        print_success "Model files restored successfully"
    else
        print_warning "Model files backup not found, skipping model restore"
    fi
    
    if [ -d "$backup_dir/checkpoints" ]; then
        mkdir -p llm-training/checkpoints
        cp -r "$backup_dir/checkpoints"/* llm-training/checkpoints/
        print_success "Training checkpoints restored successfully"
    else
        print_warning "Training checkpoints backup not found, skipping checkpoint restore"
    fi
}

# Function to restore configuration files
restore_config() {
    local backup_dir="$1"
    
    print_status "Restoring configuration files..."
    
    # Restore environment files
    if [ -f "$backup_dir/.env" ]; then
        cp "$backup_dir/.env" .env
        print_success "Environment file restored"
    fi
    
    # Restore Docker configuration
    if [ -f "$backup_dir/docker-compose.yml" ]; then
        cp "$backup_dir/docker-compose.yml" docker-compose.yml
        print_success "Docker Compose configuration restored"
    fi
    
    # Restore Kubernetes configurations
    if [ -d "$backup_dir/kubernetes" ]; then
        mkdir -p infra/kubernetes
        cp -r "$backup_dir/kubernetes"/* infra/kubernetes/
        print_success "Kubernetes configurations restored"
    fi
    
    # Restore nginx configuration
    if [ -f "$backup_dir/nginx.conf" ]; then
        cp "$backup_dir/nginx.conf" nginx.conf
        print_success "Nginx configuration restored"
    fi
}

# Function to restore logs
restore_logs() {
    local backup_dir="$1"
    
    print_status "Restoring logs..."
    
    if [ -d "$backup_dir/logs" ]; then
        mkdir -p logs
        cp -r "$backup_dir/logs"/* logs/
        print_success "Logs restored successfully"
    else
        print_warning "Logs backup not found, skipping logs restore"
    fi
}

# Function to restore user data
restore_user_data() {
    local backup_dir="$1"
    
    print_status "Restoring user data..."
    
    if [ -d "$backup_dir/uploads" ]; then
        mkdir -p uploads
        cp -r "$backup_dir/uploads"/* uploads/
        print_success "User uploads restored successfully"
    fi
    
    if [ -d "$backup_dir/user-data" ]; then
        mkdir -p user-data
        cp -r "$backup_dir/user-data"/* user-data/
        print_success "User data restored successfully"
    fi
}

# Function to verify restore
verify_restore() {
    print_status "Verifying restore..."
    
    # Check if key files exist
    local checks=(
        "model-service/models:Model files"
        "llm-training/checkpoints:Training checkpoints"
        ".env:Environment configuration"
        "docker-compose.yml:Docker configuration"
    )
    
    local all_good=true
    
    for check in "${checks[@]}"; do
        local path="${check%%:*}"
        local name="${check##*:}"
        
        if [ -e "$path" ]; then
            print_success "$name restored"
        else
            print_warning "$name not found"
            all_good=false
        fi
    done
    
    if [ "$all_good" = true ]; then
        print_success "Restore verification completed successfully"
        return 0
    else
        print_warning "Some components may not have been restored properly"
        return 1
    fi
}

# Function to show restore instructions
show_restore_instructions() {
    print_status "Restore completed! Next steps:"
    echo
    echo "1. Review restored configuration files:"
    echo "   - Check .env file for correct environment variables"
    echo "   - Verify docker-compose.yml configuration"
    echo
    echo "2. Start services:"
    echo "   docker-compose up -d"
    echo
    echo "3. Verify services are running:"
    echo "   ./scripts/health-check.sh"
    echo
    echo "4. Test the application:"
    echo "   - Open http://localhost:3000 in your browser"
    echo "   - Verify all features are working correctly"
    echo
    echo "5. Check logs for any issues:"
    echo "   docker-compose logs"
    echo
}

# Main restore function
main() {
    local backup_file="$1"
    local force_restore="$2"
    
    if [ -z "$backup_file" ]; then
        print_error "No backup file specified"
        show_help
        exit 1
    fi
    
    # Resolve backup file path
    if [[ "$backup_file" != /* ]]; then
        backup_file="$BACKUP_DIR/$backup_file"
    fi
    
    print_status "Starting Promptzy restore from $backup_file"
    
    # Confirm restore
    if [ "$force_restore" != "true" ]; then
        echo
        print_warning "This will restore Promptzy from backup and may overwrite existing data."
        read -p "Are you sure you want to continue? (y/N): " -n 1 -r
        echo
        if [[ ! $REPLY =~ ^[Yy]$ ]]; then
            print_status "Restore cancelled"
            exit 0
        fi
    fi
    
    # Create temporary directory for extraction
    local temp_dir=$(mktemp -d)
    
    # Extract backup
    if ! extract_backup "$backup_file" "$temp_dir"; then
        rm -rf "$temp_dir"
        exit 1
    fi
    
    # Find the extracted backup directory
    local backup_dir=$(find "$temp_dir" -maxdepth 1 -type d -name "Promptzy_backup_*" | head -n 1)
    
    if [ -z "$backup_dir" ]; then
        print_error "Could not find backup directory in extracted files"
        rm -rf "$temp_dir"
        exit 1
    fi
    
    # Stop services before restore
    print_status "Stopping services..."
    docker-compose down 2>/dev/null || true
    
    # Restore components
    restore_database "$backup_dir"
    restore_redis "$backup_dir"
    restore_models "$backup_dir"
    restore_config "$backup_dir"
    restore_logs "$backup_dir"
    restore_user_data "$backup_dir"
    
    # Cleanup temporary directory
    rm -rf "$temp_dir"
    
    # Verify restore
    verify_restore
    
    # Show instructions
    show_restore_instructions
    
    print_success "Restore completed successfully!"
}

# Parse command line arguments
FORCE_RESTORE="false"
VERBOSE="false"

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
        -f|--force)
            FORCE_RESTORE="true"
            shift
            ;;
        -v|--verbose)
            VERBOSE="true"
            set -x
            shift
            ;;
        -*)
            print_error "Unknown option: $1"
            show_help
            exit 1
            ;;
        *)
            if [ -z "$BACKUP_FILE" ]; then
                BACKUP_FILE="$1"
            else
                print_error "Multiple backup files specified"
                show_help
                exit 1
            fi
            shift
            ;;
    esac
done

# If no backup file specified, show available backups
if [ -z "$BACKUP_FILE" ]; then
    list_backups
    echo
    show_help
    exit 1
fi

# Run main function
main "$BACKUP_FILE" "$FORCE_RESTORE"
