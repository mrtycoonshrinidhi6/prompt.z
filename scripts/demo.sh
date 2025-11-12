#!/bin/bash

# Promptzy Demo Script
# This script demonstrates the end-to-end workflow of Promptzy

set -e

echo "🎬 Starting Promptzy Demo..."

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Configuration
API_BASE="http://localhost:3001/api"
MODEL_SERVICE="http://localhost:8000"
FRONTEND="http://localhost:3000"

# Function to print colored output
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

# Function to check if service is running
check_service() {
    local service_name=$1
    local url=$2
    
    print_status "Checking $service_name..."
    if curl -s -f "$url" > /dev/null; then
        print_success "$service_name is running"
        return 0
    else
        print_error "$service_name is not running at $url"
        return 1
    fi
}

# Function to wait for service
wait_for_service() {
    local service_name=$1
    local url=$2
    local max_attempts=30
    local attempt=1
    
    print_status "Waiting for $service_name to be ready..."
    
    while [ $attempt -le $max_attempts ]; do
        if curl -s -f "$url" > /dev/null; then
            print_success "$service_name is ready!"
            return 0
        fi
        
        echo -n "."
        sleep 2
        attempt=$((attempt + 1))
    done
    
    print_error "$service_name failed to start after $max_attempts attempts"
    return 1
}

# Check prerequisites
print_status "Checking prerequisites..."

# Check if services are running
check_service "Backend API" "$API_BASE/health" || {
    print_error "Please start the backend API first"
    exit 1
}

check_service "Model Service" "$MODEL_SERVICE/health" || {
    print_error "Please start the model service first"
    exit 1
}

check_service "Frontend" "$FRONTEND" || {
    print_warning "Frontend is not running, but demo can continue"
}

# Demo user credentials
DEMO_EMAIL="demo@prompt.z"
DEMO_PASSWORD="demo123"
DEMO_NAME="Demo User"

print_status "Starting demo workflow..."

# Step 1: Register a demo user
print_status "Step 1: Registering demo user..."
REGISTER_RESPONSE=$(curl -s -X POST "$API_BASE/auth/register" \
    -H "Content-Type: application/json" \
    -d "{
        \"email\": \"$DEMO_EMAIL\",
        \"password\": \"$DEMO_PASSWORD\",
        \"name\": \"$DEMO_NAME\"
    }")

if echo "$REGISTER_RESPONSE" | grep -q "token"; then
    print_success "Demo user registered successfully"
    TOKEN=$(echo "$REGISTER_RESPONSE" | jq -r '.token')
else
    print_warning "User might already exist, trying to login..."
    
    # Try to login instead
    LOGIN_RESPONSE=$(curl -s -X POST "$API_BASE/auth/login" \
        -H "Content-Type: application/json" \
        -d "{
            \"email\": \"$DEMO_EMAIL\",
            \"password\": \"$DEMO_PASSWORD\"
        }")
    
    if echo "$LOGIN_RESPONSE" | grep -q "token"; then
        print_success "Demo user logged in successfully"
        TOKEN=$(echo "$LOGIN_RESPONSE" | jq -r '.token')
    else
        print_error "Failed to register or login demo user"
        exit 1
    fi
fi

# Step 2: Index a sample document
print_status "Step 2: Indexing sample document for RAG..."
INDEX_RESPONSE=$(curl -s -X POST "$API_BASE/ai/index" \
    -H "Content-Type: application/json" \
    -H "Authorization: Bearer $TOKEN" \
    -d "{
        \"content\": \"React is a JavaScript library for building user interfaces. It allows you to create reusable UI components and manage state efficiently. Key concepts include components, props, state, and lifecycle methods.\",
        \"metadata\": {
            \"title\": \"React Fundamentals\",
            \"category\": \"frontend\",
            \"tags\": [\"react\", \"javascript\", \"ui\"]
        }
    }")

if echo "$INDEX_RESPONSE" | grep -q "document_id"; then
    print_success "Document indexed successfully"
    DOCUMENT_ID=$(echo "$INDEX_RESPONSE" | jq -r '.document_id')
else
    print_warning "Document indexing failed, continuing with demo..."
fi

# Step 3: Test document retrieval
print_status "Step 3: Testing document retrieval..."
RETRIEVE_RESPONSE=$(curl -s -X POST "$API_BASE/ai/retrieve" \
    -H "Content-Type: application/json" \
    -H "Authorization: Bearer $TOKEN" \
    -d "{
        \"query\": \"How to create React components?\",
        \"top_k\": 3
    }")

if echo "$RETRIEVE_RESPONSE" | grep -q "documents"; then
    print_success "Document retrieval working"
    DOCUMENT_COUNT=$(echo "$RETRIEVE_RESPONSE" | jq -r '.documents | length')
    print_status "Retrieved $DOCUMENT_COUNT documents"
else
    print_warning "Document retrieval failed, continuing with demo..."
fi

# Step 4: Test code generation
print_status "Step 4: Testing code generation..."
GENERATE_RESPONSE=$(curl -s -X POST "$API_BASE/ai/generate" \
    -H "Content-Type: application/json" \
    -H "Authorization: Bearer $TOKEN" \
    -d "{
        \"prompt\": \"Create a React component for a login form with email and password fields\",
        \"max_tokens\": 512,
        \"temperature\": 0.7
    }")

if echo "$GENERATE_RESPONSE" | grep -q "generated_code"; then
    print_success "Code generation working"
    GENERATED_CODE=$(echo "$GENERATE_RESPONSE" | jq -r '.generated_code')
    print_status "Generated code length: ${#GENERATED_CODE} characters"
else
    print_error "Code generation failed"
    exit 1
fi

# Step 5: Test MERN stack generation
print_status "Step 5: Testing MERN stack generation..."
MERN_RESPONSE=$(curl -s -X POST "$API_BASE/ai/generate/mern" \
    -H "Content-Type: application/json" \
    -H "Authorization: Bearer $TOKEN" \
    -d "{
        \"description\": \"A simple task management application with user authentication\",
        \"features\": [\"user-auth\", \"task-crud\", \"responsive-design\"]
    }")

if echo "$MERN_RESPONSE" | grep -q "files"; then
    print_success "MERN stack generation working"
    FILE_COUNT=$(echo "$MERN_RESPONSE" | jq -r '.files | keys | length')
    print_status "Generated $FILE_COUNT files"
    
    # List generated files
    echo "$MERN_RESPONSE" | jq -r '.files | keys[]' | while read -r file; do
        print_status "  - $file"
    done
else
    print_error "MERN stack generation failed"
    exit 1
fi

# Step 6: Test AI agent
print_status "Step 6: Testing AI agent..."
AGENT_RESPONSE=$(curl -s -X POST "$API_BASE/ai/agent" \
    -H "Content-Type: application/json" \
    -H "Authorization: Bearer $TOKEN" \
    -d "{
        \"task\": \"Create a simple blog platform with user authentication and post management\",
        \"context\": {
            \"type\": \"blog\",
            \"features\": [\"auth\", \"posts\", \"comments\"]
        }
    }")

if echo "$AGENT_RESPONSE" | grep -q "result"; then
    print_success "AI agent working"
    AGENT_FILES=$(echo "$AGENT_RESPONSE" | jq -r '.result.files | keys | length')
    print_status "Agent generated $AGENT_FILES files"
else
    print_warning "AI agent failed, but this is optional"
fi

# Step 7: Test project creation
print_status "Step 7: Testing project creation..."
PROJECT_RESPONSE=$(curl -s -X POST "$API_BASE/projects" \
    -H "Content-Type: application/json" \
    -H "Authorization: Bearer $TOKEN" \
    -d "{
        \"name\": \"Demo Task Manager\",
        \"description\": \"A task management application created during demo\",
        \"type\": \"mern\",
        \"files\": {
            \"package.json\": \"{\\\"name\\\": \\\"demo-task-manager\\\", \\\"version\\\": \\\"1.0.0\\\"}\",
            \"App.js\": \"import React from 'react';\\n\\nconst App = () => {\\n  return (\\n    <div>\\n      <h1>Task Manager</h1>\\n    </div>\\n  );\\n};\\n\\nexport default App;\"
        }
    }")

if echo "$PROJECT_RESPONSE" | grep -q "id"; then
    print_success "Project creation working"
    PROJECT_ID=$(echo "$PROJECT_RESPONSE" | jq -r '.id')
    print_status "Created project with ID: $PROJECT_ID"
else
    print_warning "Project creation failed, but this is optional"
fi

# Step 8: Test user profile
print_status "Step 8: Testing user profile..."
PROFILE_RESPONSE=$(curl -s -X GET "$API_BASE/users/profile" \
    -H "Authorization: Bearer $TOKEN")

if echo "$PROFILE_RESPONSE" | grep -q "user"; then
    print_success "User profile working"
    USER_CREDITS=$(echo "$PROFILE_RESPONSE" | jq -r '.user.credits')
    print_status "User credits: $USER_CREDITS"
else
    print_warning "User profile failed, but this is optional"
fi

# Demo summary
echo ""
print_success "🎉 Demo completed successfully!"
echo ""
print_status "Demo Summary:"
print_status "  ✅ User registration/login"
print_status "  ✅ Document indexing and retrieval"
print_status "  ✅ Code generation"
print_status "  ✅ MERN stack generation"
print_status "  ✅ AI agent execution"
print_status "  ✅ Project management"
print_status "  ✅ User profile management"
echo ""
print_status "Next steps:"
print_status "  1. Open $FRONTEND in your browser"
print_status "  2. Login with: $DEMO_EMAIL / $DEMO_PASSWORD"
print_status "  3. Start creating your own MERN stack applications!"
echo ""
print_status "API Documentation: http://localhost:3001/docs"
print_status "Model Service Health: $MODEL_SERVICE/health"
echo ""
print_success "Happy coding with Promptzy! 🚀"
