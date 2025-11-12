# Promptzy API Documentation

This document describes the REST API endpoints for Promptzy.

## Base URLs

- **Backend API**: `http://localhost:3001/api`
- **Model Service**: `http://localhost:8000`

## Authentication

All API requests require authentication via JWT token in the Authorization header:

```http
Authorization: Bearer <your-jwt-token>
```

## Backend API Endpoints

### Authentication

#### POST /api/auth/register
Register a new user account.

**Request Body:**
```json
{
  "email": "user@example.com",
  "password": "password123",
  "name": "John Doe"
}
```

**Response:**
```json
{
  "user": {
    "id": "uuid",
    "email": "user@example.com",
    "name": "John Doe",
    "credits": 1000,
    "subscription_tier": "free"
  },
  "token": "jwt-token",
  "message": "User registered successfully"
}
```

#### POST /api/auth/login
Login with email and password.

**Request Body:**
```json
{
  "email": "user@example.com",
  "password": "password123"
}
```

**Response:**
```json
{
  "user": {
    "id": "uuid",
    "email": "user@example.com",
    "name": "John Doe",
    "credits": 1000,
    "subscription_tier": "free"
  },
  "token": "jwt-token",
  "message": "Login successful"
}
```

### AI Generation

#### POST /api/ai/chat
Send a chat message to the AI.

**Request Body:**
```json
{
  "message": "Create a React component for a login form",
  "conversation_id": "uuid",
  "stream": false,
  "include_rag": true
}
```

**Response:**
```json
{
  "response": "Here's a React component for a login form...",
  "conversation_id": "uuid",
  "user_id": "uuid",
  "timestamp": "2024-01-01T00:00:00Z"
}
```

#### POST /api/ai/generate
Generate code from a prompt.

**Request Body:**
```json
{
  "prompt": "Create a Node.js Express server with authentication",
  "max_tokens": 512,
  "temperature": 0.7,
  "stream": false
}
```

**Response:**
```json
{
  "generated_code": "const express = require('express');\nconst app = express();\n...",
  "prompt": "Create a Node.js Express server with authentication",
  "user_id": "uuid",
  "timestamp": "2024-01-01T00:00:00Z"
}
```

#### POST /api/ai/generate/mern
Generate a complete MERN stack application.

**Request Body:**
```json
{
  "description": "A task management application with user authentication",
  "features": ["user-auth", "task-crud", "real-time-updates"]
}
```

**Response:**
```json
{
  "files": {
    "package.json": "{\"name\": \"task-manager\", ...}",
    "server.js": "const express = require('express');\n...",
    "App.js": "import React from 'react';\n...",
    "README.md": "# Task Manager\n..."
  },
  "description": "A task management application with user authentication",
  "features": ["user-auth", "task-crud", "real-time-updates"],
  "user_id": "uuid",
  "timestamp": "2024-01-01T00:00:00Z"
}
```

#### POST /api/ai/agent
Execute an AI agent task.

**Request Body:**
```json
{
  "task": "Create a complete e-commerce platform with payment integration",
  "context": {
    "type": "ecommerce",
    "features": ["products", "cart", "checkout", "payments"]
  }
}
```

**Response:**
```json
{
  "result": {
    "files": {...},
    "plan": {...},
    "response": "I've created a complete e-commerce platform..."
  },
  "task": "Create a complete e-commerce platform with payment integration",
  "user_id": "uuid",
  "timestamp": "2024-01-01T00:00:00Z"
}
```

### Document Management

#### POST /api/ai/index
Index a document for RAG retrieval.

**Request Body:**
```json
{
  "content": "React is a JavaScript library for building user interfaces...",
  "metadata": {
    "title": "React Documentation",
    "category": "frontend",
    "tags": ["react", "javascript", "ui"]
  }
}
```

**Response:**
```json
{
  "document_id": "uuid",
  "status": "indexed",
  "user_id": "uuid",
  "timestamp": "2024-01-01T00:00:00Z"
}
```

#### POST /api/ai/retrieve
Retrieve relevant documents using RAG.

**Request Body:**
```json
{
  "query": "How to create React components?",
  "top_k": 5
}
```

**Response:**
```json
{
  "documents": [
    {
      "id": "uuid",
      "content": "React components are the building blocks...",
      "metadata": {...},
      "similarity": 0.95,
      "created_at": "2024-01-01T00:00:00Z"
    }
  ],
  "query": "How to create React components?",
  "user_id": "uuid",
  "timestamp": "2024-01-01T00:00:00Z"
}
```

### Project Management

#### GET /api/projects
Get user's projects.

**Response:**
```json
{
  "projects": [
    {
      "id": "uuid",
      "name": "E-commerce Platform",
      "description": "A full-stack e-commerce application",
      "type": "mern",
      "status": "active",
      "created_at": "2024-01-01T00:00:00Z",
      "updated_at": "2024-01-01T00:00:00Z"
    }
  ]
}
```

#### POST /api/projects
Create a new project.

**Request Body:**
```json
{
  "name": "My New Project",
  "description": "A description of the project",
  "type": "mern",
  "files": {
    "package.json": "{\"name\": \"my-project\", ...}",
    "App.js": "import React from 'react';\n..."
  }
}
```

**Response:**
```json
{
  "id": "uuid",
  "name": "My New Project",
  "description": "A description of the project",
  "type": "mern",
  "status": "draft",
  "created_at": "2024-01-01T00:00:00Z"
}
```

### User Management

#### GET /api/users/profile
Get current user profile.

**Response:**
```json
{
  "user": {
    "id": "uuid",
    "email": "user@example.com",
    "name": "John Doe",
    "credits": 1000,
    "subscription_tier": "free"
  },
  "message": "User profile retrieved successfully"
}
```

#### GET /api/users/credits
Get user's credit balance.

**Response:**
```json
{
  "credits": 1000,
  "message": "Credits retrieved successfully"
}
```

## Model Service Endpoints

### Generation

#### POST /v1/generate
Generate text using the LLM.

**Request Body:**
```json
{
  "prompt": "Create a React component for a todo list",
  "max_tokens": 512,
  "temperature": 0.7,
  "top_p": 0.9,
  "top_k": 50,
  "repetition_penalty": 1.1,
  "stream": false,
  "user_id": "uuid"
}
```

**Response:**
```json
{
  "response": "Here's a React component for a todo list:\n\n```jsx\nimport React, { useState } from 'react';\n...",
  "user_id": "uuid"
}
```

#### POST /v1/embeddings
Create embeddings for texts.

**Request Body:**
```json
{
  "texts": [
    "React is a JavaScript library for building user interfaces",
    "Node.js is a JavaScript runtime built on Chrome's V8 JavaScript engine"
  ],
  "user_id": "uuid"
}
```

**Response:**
```json
{
  "embeddings": [
    [0.1, 0.2, 0.3, ...],
    [0.4, 0.5, 0.6, ...]
  ],
  "model": "sentence-transformers/all-MiniLM-L6-v2",
  "usage": {
    "prompt_tokens": 25,
    "total_tokens": 25
  }
}
```

### RAG System

#### POST /v1/retrieve
Retrieve relevant documents.

**Request Body:**
```json
{
  "query": "How to use React hooks?",
  "top_k": 5,
  "user_id": "uuid"
}
```

**Response:**
```json
{
  "documents": [
    {
      "id": "uuid",
      "content": "React hooks are functions that let you use state...",
      "metadata": {...},
      "similarity": 0.92,
      "created_at": "2024-01-01T00:00:00Z"
    }
  ],
  "query": "How to use React hooks?",
  "user_id": "uuid"
}
```

#### POST /v1/index/doc
Index a document for retrieval.

**Request Body:**
```json
{
  "content": "React hooks are functions that let you use state and other React features...",
  "metadata": {
    "title": "React Hooks Guide",
    "category": "tutorial"
  },
  "user_id": "uuid"
}
```

**Response:**
```json
{
  "document_id": "uuid",
  "status": "indexed",
  "user_id": "uuid"
}
```

### AI Agent

#### POST /v1/agent/run
Execute an AI agent task.

**Request Body:**
```json
{
  "task": "Create a complete blog platform with user authentication and post management",
  "context": {
    "type": "blog",
    "features": ["auth", "posts", "comments", "admin"]
  },
  "user_id": "uuid"
}
```

**Response:**
```json
{
  "result": {
    "files": {
      "package.json": "...",
      "server.js": "...",
      "App.js": "..."
    },
    "plan": {
      "steps": [...],
      "reasoning": "..."
    },
    "response": "I've created a complete blog platform with all the requested features..."
  },
  "task": "Create a complete blog platform with user authentication and post management",
  "user_id": "uuid"
}
```

## Error Responses

All endpoints return consistent error responses:

```json
{
  "error": "Error message",
  "code": "ERROR_CODE",
  "timestamp": "2024-01-01T00:00:00Z",
  "path": "/api/endpoint",
  "method": "POST"
}
```

### Common Error Codes

- `MISSING_AUTH_HEADER`: Authorization header missing
- `INVALID_TOKEN`: Invalid or expired JWT token
- `USER_NOT_FOUND`: User not found in database
- `INSUFFICIENT_CREDITS`: Not enough credits for operation
- `RATE_LIMIT_EXCEEDED`: Too many requests
- `VALIDATION_ERROR`: Request validation failed
- `INTERNAL_ERROR`: Server error

## Rate Limiting

API endpoints are rate limited:

- **Chat/Generation**: 60 requests per minute
- **Embeddings**: 100 requests per minute
- **Document Retrieval**: 200 requests per minute
- **Document Indexing**: 50 requests per minute
- **Agent Execution**: 30 requests per minute

Rate limit headers are included in responses:

```http
X-RateLimit-Limit: 60
X-RateLimit-Remaining: 59
X-RateLimit-Reset: 1640995200
```

## WebSocket Events

### Connection
```javascript
const socket = io('http://localhost:3001', {
  auth: {
    token: 'your-jwt-token'
  }
});
```

### Events

#### join_workspace
Join a workspace for real-time collaboration.

```javascript
socket.emit('join_workspace', 'workspace-id');
```

#### join_project
Join a project for real-time editing.

```javascript
socket.emit('join_project', 'project-id');
```

#### code_change
Broadcast code changes to other users.

```javascript
socket.emit('code_change', {
  projectId: 'project-id',
  filePath: 'src/App.js',
  content: 'updated code content',
  cursor: { line: 10, column: 5 }
});
```

#### chat_message
Send chat messages in conversations.

```javascript
socket.emit('chat_message', {
  conversationId: 'conversation-id',
  message: 'Hello, team!'
});
```

## SDK Examples

### JavaScript/TypeScript

```typescript
import { PromptzyClient } from '@Promptzy/sdk';

const client = new PromptzyClient({
  apiUrl: 'http://localhost:3001/api',
  token: 'your-jwt-token'
});

// Generate code
const result = await client.generate({
  prompt: 'Create a React component for a login form',
  maxTokens: 512
});

// Generate MERN stack
const project = await client.generateMERN({
  description: 'A task management application',
  features: ['auth', 'tasks', 'collaboration']
});
```

### Python

```python
from Promptzy import PromptzyClient

client = PromptzyClient(
    api_url='http://localhost:3001/api',
    token='your-jwt-token'
)

# Generate code
result = client.generate(
    prompt='Create a Python Flask API',
    max_tokens=512
)

# Generate MERN stack
project = client.generate_mern(
    description='A blog platform',
    features=['auth', 'posts', 'comments']
)
```

## Testing

### Health Checks

```bash
# Backend health
curl http://localhost:3001/health

# Model service health
curl http://localhost:8000/health
```

### Example Requests

```bash
# Login
curl -X POST http://localhost:3001/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"user@example.com","password":"password123"}'

# Generate code
curl -X POST http://localhost:3001/api/ai/generate \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <token>" \
  -d '{"prompt":"Create a React component","max_tokens":512}'
```
