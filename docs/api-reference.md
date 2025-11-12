# Promptzy API Reference

This document provides comprehensive API documentation for Promptzy's REST API endpoints.

## Base URL

```
Production: https://api.prompt.z
Development: http://localhost:8000
```

## Authentication

Promptzy uses API key authentication. Include your API key in the request headers:

```bash
Authorization: Bearer YOUR_API_KEY
```

## Rate Limiting

- **Free Tier**: 100 requests/hour
- **Pro Tier**: 1,000 requests/hour  
- **Enterprise**: 10,000 requests/hour

Rate limit headers are included in responses:
```
X-RateLimit-Limit: 1000
X-RateLimit-Remaining: 999
X-RateLimit-Reset: 1640995200
```

## Error Handling

All errors follow this format:

```json
{
  "error": {
    "code": "INVALID_REQUEST",
    "message": "The request is invalid",
    "details": "Additional error details"
  }
}
```

### Error Codes

| Code | HTTP Status | Description |
|------|-------------|-------------|
| `INVALID_REQUEST` | 400 | Bad request format |
| `UNAUTHORIZED` | 401 | Invalid or missing API key |
| `FORBIDDEN` | 403 | Insufficient permissions |
| `NOT_FOUND` | 404 | Resource not found |
| `RATE_LIMITED` | 429 | Rate limit exceeded |
| `INTERNAL_ERROR` | 500 | Server error |

## Endpoints

### Authentication

#### POST /v1/auth/login
Authenticate user and get API key.

**Request:**
```json
{
  "email": "user@example.com",
  "password": "password123"
}
```

**Response:**
```json
{
  "access_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "refresh_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "expires_in": 3600,
  "user": {
    "id": "user_123",
    "email": "user@example.com",
    "name": "John Doe",
    "tier": "pro"
  }
}
```

#### POST /v1/auth/refresh
Refresh access token.

**Request:**
```json
{
  "refresh_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
}
```

### LLM Generation

#### POST /v1/generate
Generate code or text using the LLM.

**Request:**
```json
{
  "prompt": "Create a React component for a user profile",
  "max_tokens": 1000,
  "temperature": 0.7,
  "stream": true
}
```

**Response (Streaming):**
```
data: {"token": "import", "finished": false}
data: {"token": " React", "finished": false}
data: {"token": " from", "finished": false}
data: {"token": " 'react'", "finished": false}
data: {"finished": true, "usage": {"total_tokens": 150}}
```

#### POST /v1/generate/project
Generate a complete project structure.

**Request:**
```json
{
  "description": "E-commerce website with user authentication",
  "tech_stack": {
    "frontend": "React",
    "backend": "Node.js",
    "database": "PostgreSQL"
  },
  "features": ["user_auth", "payment", "inventory"]
}
```

**Response:**
```json
{
  "project_id": "proj_123",
  "files": {
    "package.json": "{\n  \"name\": \"ecommerce-app\"...}",
    "src/App.js": "import React from 'react'...",
    "README.md": "# E-commerce App..."
  },
  "structure": {
    "frontend": ["src/", "public/", "package.json"],
    "backend": ["server/", "routes/", "models/"]
  }
}
```

### RAG System

#### POST /v1/embeddings
Generate embeddings for text.

**Request:**
```json
{
  "text": "React component for user authentication",
  "model": "text-embedding-ada-002"
}
```

**Response:**
```json
{
  "embeddings": [0.1, 0.2, 0.3, ...],
  "model": "text-embedding-ada-002",
  "usage": {
    "total_tokens": 10
  }
}
```

#### POST /v1/index/doc
Index a document for retrieval.

**Request:**
```json
{
  "content": "React is a JavaScript library for building user interfaces...",
  "metadata": {
    "title": "React Documentation",
    "type": "documentation",
    "tags": ["react", "frontend", "javascript"]
  }
}
```

**Response:**
```json
{
  "doc_id": "doc_123",
  "status": "indexed"
}
```

#### GET /v1/retrieve
Retrieve relevant documents.

**Request:**
```
GET /v1/retrieve?query=react+authentication&limit=5
```

**Response:**
```json
{
  "results": [
    {
      "doc_id": "doc_123",
      "content": "React authentication patterns...",
      "score": 0.95,
      "metadata": {
        "title": "React Auth Guide",
        "type": "tutorial"
      }
    }
  ],
  "query": "react authentication",
  "total_results": 1
}
```

### AI Agents

#### POST /v1/agent/run
Execute an AI agent with tools.

**Request:**
```json
{
  "agent_type": "code_generator",
  "task": "Create a REST API with Express.js",
  "tools": ["file_writer", "code_analyzer"],
  "context": {
    "project_type": "backend",
    "framework": "express"
  }
}
```

**Response:**
```json
{
  "execution_id": "exec_123",
  "status": "completed",
  "result": {
    "files_created": ["server.js", "routes/api.js"],
    "summary": "Created Express.js REST API with authentication routes"
  },
  "steps": [
    {
      "step": 1,
      "action": "analyze_requirements",
      "result": "Identified need for user authentication and CRUD operations"
    }
  ]
}
```

#### POST /v1/agents/generate-project
Generate project using multi-agent orchestration.

**Request:**
```json
{
  "description": "Full-stack e-commerce platform",
  "requirements": ["user_auth", "payment", "inventory", "admin_panel"],
  "tech_stack": {
    "frontend": "Next.js",
    "backend": "Node.js",
    "database": "PostgreSQL"
  }
}
```

**Response:**
```json
{
  "project_id": "proj_456",
  "status": "completed",
  "generated_files": {
    "frontend/": {...},
    "backend/": {...},
    "database/": {...}
  },
  "agent_outputs": {
    "frontend_agent": "Created Next.js app with authentication",
    "backend_agent": "Built Express.js API with JWT auth",
    "database_agent": "Designed PostgreSQL schema"
  },
  "collaboration_log": [
    {
      "agent": "frontend_agent",
      "action": "request_api_spec",
      "timestamp": "2024-01-01T10:00:00Z"
    }
  ]
}
```

### Sandbox Execution

#### POST /v1/agents/sandbox/create
Create a sandbox environment.

**Request:**
```json
{
  "sandbox_type": "docker",
  "project_type": "mern",
  "resources": {
    "cpu": "1",
    "memory": "2Gi",
    "timeout": 300
  }
}
```

**Response:**
```json
{
  "sandbox_id": "sandbox_123",
  "status": "created",
  "type": "docker",
  "project_type": "mern",
  "created_at": "2024-01-01T10:00:00Z",
  "endpoint": "https://sandbox-123.prompt.z"
}
```

#### POST /v1/agents/sandbox/execute
Execute code in sandbox.

**Request:**
```json
{
  "sandbox_id": "sandbox_123",
  "code": "console.log('Hello, World!');",
  "language": "javascript"
}
```

**Response:**
```json
{
  "execution_id": "exec_456",
  "status": "completed",
  "output": "Hello, World!\n",
  "exit_code": 0,
  "execution_time": 0.1
}
```

### GitHub Integration

#### POST /v1/github/repositories
Create a new GitHub repository.

**Request:**
```json
{
  "name": "my-awesome-project",
  "description": "AI-generated project",
  "private": true
}
```

**Response:**
```json
{
  "repository": {
    "id": 123456789,
    "name": "my-awesome-project",
    "full_name": "username/my-awesome-project",
    "clone_url": "https://github.com/username/my-awesome-project.git",
    "html_url": "https://github.com/username/my-awesome-project"
  },
  "clone_url": "https://github.com/username/my-awesome-project.git"
}
```

#### POST /v1/github/commit
Commit project files to repository.

**Request:**
```json
{
  "repository_name": "my-awesome-project",
  "files": {
    "package.json": "{\n  \"name\": \"my-app\"...}",
    "src/App.js": "import React from 'react'..."
  },
  "commit_message": "Initial project generated by Promptzy",
  "branch": "main"
}
```

**Response:**
```json
{
  "commit_sha": "abc123def456",
  "commit_url": "https://github.com/username/my-awesome-project/commit/abc123def456",
  "files_committed": 2
}
```

#### POST /v1/github/deploy
Deploy project to platform.

**Request:**
```json
{
  "repository_name": "my-awesome-project",
  "platform": "vercel",
  "environment": "production"
}
```

**Response:**
```json
{
  "deployment_id": "deploy_123",
  "url": "https://my-awesome-project.vercel.app",
  "status": "deployed",
  "platform": "vercel"
}
```

### Plugin Marketplace

#### GET /v1/marketplace/plugins
List available plugins.

**Request:**
```
GET /v1/marketplace/plugins?category=integrations&search=stripe
```

**Response:**
```json
{
  "plugins": [
    {
      "id": "stripe-integration",
      "name": "stripe-integration",
      "display_name": "Stripe Payment Integration",
      "description": "Complete Stripe payment integration...",
      "version": "1.0.0",
      "author": {
        "name": "Promptzy Team",
        "email": "team@prompt.z"
      },
      "category": {
        "id": "integrations",
        "name": "Integrations"
      },
      "price": 0,
      "downloads": 1250,
      "rating": 4.8
    }
  ],
  "total": 1,
  "page": 1,
  "per_page": 20
}
```

#### POST /v1/marketplace/plugins/{plugin_id}/install
Install a plugin.

**Request:**
```json
{
  "project_id": "proj_123"
}
```

**Response:**
```json
{
  "installation_id": "install_123",
  "status": "installed",
  "files_added": ["config/stripe.js", "routes/payments.js"],
  "dependencies": ["stripe"]
}
```

### Security & Compliance

#### GET /v1/security/audit-events
Get audit events.

**Request:**
```
GET /v1/security/audit-events?timeRange=24h&severity=high
```

**Response:**
```json
{
  "events": [
    {
      "id": "audit_123",
      "user_id": "user_456",
      "action": "project_created",
      "resource": "projects",
      "timestamp": "2024-01-01T10:00:00Z",
      "severity": "medium",
      "ip_address": "192.168.1.100"
    }
  ],
  "total": 1,
  "time_range": "24h"
}
```

#### POST /v1/security/compliance-report
Generate compliance report.

**Request:**
```json
{
  "standard": "SOC2",
  "time_range": "30d",
  "format": "pdf"
}
```

**Response:**
```json
{
  "report_id": "report_123",
  "status": "generated",
  "download_url": "https://api.prompt.z/v1/security/reports/report_123/download",
  "expires_at": "2024-01-02T10:00:00Z"
}
```

### AI Pair Programmer

#### POST /v1/ai-pair-programmer/analyze
Analyze code for suggestions.

**Request:**
```json
{
  "code": "function add(a, b) {\n  return a + b;\n}",
  "language": "javascript",
  "file_path": "src/utils.js",
  "settings": {
    "auto_complete": true,
    "refactoring": true,
    "confidence_threshold": 0.7
  }
}
```

**Response:**
```json
{
  "suggestions": [
    {
      "id": "suggestion_123",
      "type": "refactor",
      "title": "Add TypeScript types",
      "description": "Consider adding TypeScript for better type safety",
      "code": "function add(a: number, b: number): number {\n  return a + b;\n}",
      "confidence": 0.8,
      "line_number": 1
    }
  ]
}
```

#### POST /v1/ai-pair-programmer/autocomplete
Get autocomplete suggestions.

**Request:**
```json
{
  "code": "import React from 'react';\n\nfunction MyComponent() {\n  return <div>",
  "language": "javascript",
  "cursor_position": {"line": 4, "column": 8}
}
```

**Response:**
```json
{
  "suggestions": [
    {
      "text": "Hello, World!</div>",
      "type": "completion",
      "confidence": 0.9
    }
  ]
}
```

## Webhooks

### GitHub Webhooks

Promptzy can receive webhooks from GitHub for repository events.

**Endpoint:** `POST /api/webhooks/github`

**Headers:**
```
X-GitHub-Event: push
X-GitHub-Delivery: 12345678-1234-1234-1234-123456789012
X-Hub-Signature-256: sha256=...
```

**Payload:** Standard GitHub webhook payload

**Response:**
```json
{
  "status": "received",
  "event_type": "push",
  "repository": "username/repo-name"
}
```

## SDKs

### JavaScript/TypeScript

```bash
npm install @Promptzy/sdk
```

```javascript
import { PromptzyClient } from '@Promptzy/sdk';

const client = new PromptzyClient({
  apiKey: 'your-api-key',
  baseUrl: 'https://api.prompt.z'
});

// Generate code
const response = await client.generate({
  prompt: 'Create a React component',
  stream: true
});

// Handle streaming response
for await (const chunk of response) {
  console.log(chunk.token);
}
```

### Python

```bash
pip install Promptzy-sdk
```

```python
from Promptzy import PromptzyClient

client = PromptzyClient(
    api_key='your-api-key',
    base_url='https://api.prompt.z'
)

# Generate code
response = client.generate(
    prompt='Create a Python function',
    max_tokens=500
)

print(response.text)
```

## Examples

### Complete Project Generation

```bash
curl -X POST https://api.prompt.z/v1/agents/generate-project \
  -H "Authorization: Bearer YOUR_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "description": "Todo app with authentication",
    "tech_stack": {
      "frontend": "React",
      "backend": "Node.js",
      "database": "PostgreSQL"
    },
    "features": ["user_auth", "crud_operations", "real_time_updates"]
  }'
```

### GitHub Integration

```bash
# Create repository
curl -X POST https://api.prompt.z/v1/github/repositories \
  -H "Authorization: Bearer YOUR_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "my-todo-app",
    "description": "AI-generated todo application",
    "private": false
  }'

# Commit and deploy
curl -X POST https://api.prompt.z/v1/github/commit \
  -H "Authorization: Bearer YOUR_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "repository_name": "my-todo-app",
    "files": {...},
    "commit_message": "Initial commit"
  }'
```

## Support

- **Documentation**: [docs.prompt.z](https://docs.prompt.z)
- **API Status**: [status.prompt.z](https://status.prompt.z)
- **Support**: support@prompt.z
- **GitHub**: [github.com/Promptzy/prompt.z](https://github.com/Promptzy/prompt.z)
