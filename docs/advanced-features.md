# Advanced Features Documentation

This document describes the advanced features implemented in Promptzy, including Multi-Agent Orchestration, Sandboxed Execution, and AI Feedback Loop.

## Table of Contents

1. [Multi-Agent Orchestration](#multi-agent-orchestration)
2. [Sandboxed Execution](#sandboxed-execution)
3. [AI Feedback Loop](#ai-feedback-loop)
4. [API Endpoints](#api-endpoints)
5. [Database Schema](#database-schema)
6. [Security Considerations](#security-considerations)
7. [Performance Optimization](#performance-optimization)

## Multi-Agent Orchestration

### Overview

The Multi-Agent Orchestration system uses CrewAI to coordinate specialized AI agents that collaborate to generate robust, production-ready applications. Each agent has a specific role and expertise area.

### Agent Types

1. **Project Manager Agent**
   - Role: Orchestrates the entire development process
   - Responsibilities: Project planning, coordination, integration oversight
   - Tools: Project generation, collaboration, code review

2. **Frontend Specialist Agent**
   - Role: Creates modern, responsive user interfaces
   - Responsibilities: UI/UX design, component development, state management
   - Expertise: React, Next.js, TypeScript, CSS frameworks

3. **Backend Specialist Agent**
   - Role: Designs robust APIs and services
   - Responsibilities: API design, business logic, middleware
   - Expertise: Node.js, Express, database integration

4. **Database Specialist Agent**
   - Role: Designs optimal database schemas
   - Responsibilities: Data modeling, query optimization, migrations
   - Expertise: PostgreSQL, MongoDB, Redis, data architecture

5. **DevOps Specialist Agent**
   - Role: Sets up deployment and infrastructure
   - Responsibilities: Docker, CI/CD, monitoring, deployment
   - Expertise: Docker, Kubernetes, cloud platforms

6. **Security Specialist Agent**
   - Role: Ensures security best practices
   - Responsibilities: Authentication, authorization, vulnerability assessment
   - Expertise: OWASP guidelines, security middleware, data protection

7. **Testing Specialist Agent**
   - Role: Creates comprehensive test suites
   - Responsibilities: Unit tests, integration tests, e2e tests
   - Expertise: Jest, Cypress, test automation

8. **Documentation Specialist Agent**
   - Role: Creates comprehensive documentation
   - Responsibilities: API docs, setup guides, user manuals
   - Expertise: Technical writing, documentation tools

### Agent Collaboration

Agents communicate through a structured collaboration system:

```python
# Example agent collaboration
collaboration = await orchestrator.collaborate_agents(
    project_id="project_123",
    message="Need database schema for user authentication",
    from_agent=AgentType.BACKEND_SPECIALIST,
    to_agent=AgentType.DATABASE_SPECIALIST
)
```

### Usage

```typescript
// Frontend usage
const result = await fetch('/api/agents/generate-project', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    description: "E-commerce platform with user authentication",
    requirements: ["user auth", "product catalog", "payment integration"],
    tech_stack: {
      frontend: "React",
      backend: "Node.js",
      database: "PostgreSQL"
    },
    user_preferences: {
      code_style: "modern",
      testing: "comprehensive"
    }
  })
});
```

## Sandboxed Execution

### Overview

The Sandboxed Execution system provides secure, isolated environments for testing generated code without affecting the host system.

### Sandbox Types

1. **Docker Sandbox**
   - Full containerization with resource limits
   - Network isolation
   - File system restrictions
   - Memory and CPU limits

2. **WebContainer Sandbox**
   - Browser-based execution
   - Lightweight and fast
   - Limited to JavaScript/Node.js
   - No server-side execution

### Security Features

- **Resource Limits**: Memory, CPU, and execution time limits
- **Network Isolation**: Controlled network access
- **File System Restrictions**: Limited file system access
- **Process Isolation**: Isolated process execution
- **Automatic Cleanup**: Expired sandboxes are automatically cleaned up

### Configuration

```python
# Sandbox configuration
config = SandboxConfig(
    max_memory="512m",
    max_cpu="0.5",
    timeout_seconds=300,
    network_enabled=False,
    allow_file_system=True,
    max_files=100,
    max_file_size=10 * 1024 * 1024  # 10MB
)
```

### Usage

```typescript
// Create sandbox
const sandbox = await fetch('/api/agents/sandbox/create', {
  method: 'POST',
  body: JSON.stringify({
    project_files: {
      "package.json": "...",
      "index.js": "..."
    },
    project_type: "mern",
    sandbox_type: "docker"
  })
});

// Execute code
const result = await fetch(`/api/agents/sandbox/${sandboxId}/execute`, {
  method: 'POST',
  body: JSON.stringify({
    command: "npm test"
  })
});

// Run project
const runResult = await fetch(`/api/agents/sandbox/${sandboxId}/run`, {
  method: 'POST'
});
```

## AI Feedback Loop

### Overview

The AI Feedback Loop system continuously learns from user edits to improve the quality of generated code over time.

### Components

1. **Edit Collector**
   - Collects user edits from the Monaco editor
   - Tracks edit patterns and quality metrics
   - Stores edits in the database

2. **Quality Assessor**
   - Analyzes edit quality using multiple criteria
   - Calculates quality scores (0-1 scale)
   - Identifies improvement patterns

3. **Feedback Processor**
   - Processes high-quality edits
   - Creates training datasets
   - Prepares data for fine-tuning

4. **Model Fine-Tuner**
   - Fine-tunes the LLM using feedback data
   - Evaluates model improvements
   - Deploys improved models

### Quality Assessment Criteria

1. **Code Complexity Improvement** (30% weight)
   - Reduces complexity: 0.8 score
   - Maintains complexity: 0.6 score
   - Increases complexity: 0.4 score

2. **Code Style Consistency** (20% weight)
   - Consistent indentation and formatting
   - Follows language conventions

3. **Functionality Improvement** (30% weight)
   - Adds error handling: +0.2
   - Adds performance improvements: +0.3
   - Base score: 0.5

4. **Best Practices Adherence** (20% weight)
   - Uses modern language features
   - Follows security best practices
   - Implements proper patterns

### Usage

```typescript
// Collect user edit
const editResult = await fetch('/api/agents/feedback/collect', {
  method: 'POST',
  body: JSON.stringify({
    project_id: "project_123",
    file_path: "src/components/UserAuth.js",
    original_content: "// Original code",
    edited_content: "// Improved code",
    edit_type: "modification",
    context: {
      user_intent: "Add error handling",
      improvement_type: "security"
    }
  })
});

// Get feedback statistics
const stats = await fetch('/api/agents/feedback/stats');

// Run feedback cycle
const cycle = await fetch('/api/agents/feedback/cycle', {
  method: 'POST',
  body: JSON.stringify({
    min_edits: 100,
    min_quality_threshold: 0.7
  })
});
```

## API Endpoints

### Multi-Agent Endpoints

- `POST /v1/agents/generate-project` - Generate project with multi-agent orchestration
- `POST /v1/agents/generate-project/stream` - Stream project generation updates
- `GET /v1/agents/status/{project_id}` - Get agent status for project
- `POST /v1/agents/collaborate` - Enable agent collaboration

### Sandbox Endpoints

- `POST /v1/agents/sandbox/create` - Create sandbox environment
- `POST /v1/agents/sandbox/{id}/execute` - Execute code in sandbox
- `POST /v1/agents/sandbox/{id}/run` - Run complete project in sandbox
- `GET /v1/agents/sandbox/{id}/status` - Get sandbox status
- `DELETE /v1/agents/sandbox/{id}` - Cleanup sandbox

### Feedback Endpoints

- `POST /v1/agents/feedback/collect` - Collect user edit
- `POST /v1/agents/feedback/cycle` - Run feedback cycle
- `GET /v1/agents/feedback/stats` - Get feedback statistics

## Database Schema

### Core Tables

1. **user_edits** - Stores user edits for feedback analysis
2. **model_feedback** - Stores analyzed feedback patterns
3. **feedback_datasets** - Stores prepared training datasets
4. **model_improvements** - Tracks model improvement metrics
5. **agent_collaborations** - Logs agent collaboration
6. **sandbox_environments** - Manages sandbox environments
7. **sandbox_executions** - Logs sandbox executions
8. **multi_agent_projects** - Stores multi-agent projects
9. **agent_tasks** - Tracks individual agent tasks

### Key Functions

- `cleanup_expired_sandboxes()` - Cleans up expired sandboxes
- `get_feedback_stats()` - Returns feedback statistics
- `get_agent_collaboration_summary(project_id)` - Returns collaboration summary

## Security Considerations

### Sandbox Security

1. **Resource Limits**: Strict memory, CPU, and time limits
2. **Network Isolation**: Controlled network access
3. **File System Restrictions**: Limited file system access
4. **Process Isolation**: Isolated process execution
5. **Automatic Cleanup**: Expired sandboxes are cleaned up

### Data Privacy

1. **User Edit Anonymization**: Personal data is removed from edits
2. **Quality Scoring**: Only quality metrics are stored, not raw content
3. **Access Control**: Strict access controls on feedback data
4. **Data Retention**: Automatic cleanup of old data

### API Security

1. **Authentication**: JWT-based authentication
2. **Rate Limiting**: Strict rate limits on all endpoints
3. **Input Validation**: Comprehensive input validation
4. **Error Handling**: Secure error handling without information leakage

## Performance Optimization

### Multi-Agent Optimization

1. **Parallel Execution**: Agents work in parallel when possible
2. **Caching**: Agent outputs are cached for reuse
3. **Resource Management**: Efficient resource allocation
4. **Streaming**: Real-time updates via Server-Sent Events

### Sandbox Optimization

1. **Container Reuse**: Reuse containers when possible
2. **Resource Pooling**: Pool sandbox resources
3. **Automatic Cleanup**: Regular cleanup of expired sandboxes
4. **Monitoring**: Real-time monitoring of sandbox health

### Feedback Loop Optimization

1. **Batch Processing**: Process edits in batches
2. **Quality Filtering**: Only process high-quality edits
3. **Incremental Learning**: Incremental model updates
4. **Performance Monitoring**: Track improvement metrics

## Monitoring and Metrics

### Key Metrics

1. **Agent Performance**
   - Task completion time
   - Success rate
   - Collaboration frequency

2. **Sandbox Performance**
   - Creation time
   - Execution time
   - Resource usage
   - Cleanup efficiency

3. **Feedback Loop Performance**
   - Edit collection rate
   - Quality score distribution
   - Model improvement rate
   - Training time

### Dashboards

- Real-time agent status
- Sandbox resource usage
- Feedback statistics
- Model improvement trends

## Troubleshooting

### Common Issues

1. **Agent Coordination Failures**
   - Check agent communication logs
   - Verify agent dependencies
   - Monitor resource usage

2. **Sandbox Creation Failures**
   - Check Docker daemon status
   - Verify resource availability
   - Check network connectivity

3. **Feedback Collection Issues**
   - Verify database connectivity
   - Check edit quality thresholds
   - Monitor storage usage

### Debug Commands

```bash
# Check agent status
curl -X GET "http://localhost:8000/v1/agents/status/project_123"

# Get sandbox logs
curl -X GET "http://localhost:8000/v1/agents/sandbox/sandbox_123/status"

# Get feedback stats
curl -X GET "http://localhost:8000/v1/agents/feedback/stats"
```

## Future Enhancements

1. **Advanced Agent Types**
   - UI/UX Designer Agent
   - Performance Optimization Agent
   - Accessibility Specialist Agent

2. **Enhanced Sandboxing**
   - Kubernetes-based sandboxes
   - GPU-enabled sandboxes
   - Multi-language sandboxes

3. **Improved Feedback Loop**
   - Real-time model updates
   - A/B testing of model versions
   - User preference learning

4. **Collaboration Features**
   - Real-time agent collaboration
   - Human-agent collaboration
   - Cross-project learning
