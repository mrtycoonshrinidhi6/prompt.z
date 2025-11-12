# Contributing to Promptzy

Thank you for your interest in contributing to Promptzy! This document provides guidelines and information for contributors.

## Table of Contents

- [Code of Conduct](#code-of-conduct)
- [Getting Started](#getting-started)
- [Development Setup](#development-setup)
- [Contributing Guidelines](#contributing-guidelines)
- [Pull Request Process](#pull-request-process)
- [Issue Reporting](#issue-reporting)
- [Community Guidelines](#community-guidelines)

## Code of Conduct

This project adheres to a code of conduct that we expect all contributors to follow. Please read and follow our [Code of Conduct](CODE_OF_CONDUCT.md).

## Getting Started

### Prerequisites

- Python 3.9+
- Node.js 18+
- Docker & Docker Compose
- Git
- CUDA-capable GPU (optional, for local LLM development)

### Fork and Clone

1. Fork the repository on GitHub
2. Clone your fork locally:
   ```bash
   git clone https://github.com/your-username/prompt.z.git
   cd prompt.z
   ```
3. Add the upstream repository:
   ```bash
   git remote add upstream https://github.com/Promptzy/prompt.z.git
   ```

## Development Setup

### 1. Environment Setup

```bash
# Copy environment template
cp env.sample .env

# Edit .env with your configuration
# Add your API keys and database URLs
```

### 2. Start Development Environment

```bash
# Start all services with Docker
docker-compose up -d

# Or start individual services for development
# Terminal 1: Model Service
cd model-service && python -m uvicorn main:app --reload

# Terminal 2: Backend
cd backend && npm run dev

# Terminal 3: Frontend
cd frontend && npm run dev
```

### 3. Database Setup

```bash
# Run migrations
psql -d Promptzy -f infra/migrations/001_initial_schema.sql
psql -d Promptzy -f infra/migrations/002_advanced_features.sql

# Seed sample data
psql -d Promptzy -f infra/seeds/sample_data.sql
```

## Contributing Guidelines

### Types of Contributions

We welcome several types of contributions:

- **Bug Fixes**: Fix issues and improve stability
- **Feature Development**: Add new functionality
- **Documentation**: Improve docs, tutorials, and examples
- **Testing**: Add or improve test coverage
- **Performance**: Optimize code and improve performance
- **Security**: Enhance security features and fix vulnerabilities

### Development Workflow

1. **Create a Feature Branch**
   ```bash
   git checkout -b feature/your-feature-name
   # or
   git checkout -b fix/issue-description
   ```

2. **Make Your Changes**
   - Write clean, readable code
   - Follow existing code style and patterns
   - Add tests for new functionality
   - Update documentation as needed

3. **Test Your Changes**
   ```bash
   # Backend tests
   cd backend && npm test
   
   # Model service tests
   cd model-service && python -m pytest
   
   # Frontend tests
   cd frontend && npm test
   ```

4. **Commit Your Changes**
   ```bash
   git add .
   git commit -m "feat: add new feature description"
   ```

### Code Style

#### Python (Model Service)
- Follow PEP 8 style guide
- Use type hints where possible
- Write docstrings for functions and classes
- Use meaningful variable and function names

#### TypeScript/JavaScript (Frontend/Backend)
- Use ESLint and Prettier configurations
- Follow existing naming conventions
- Use TypeScript for type safety
- Write JSDoc comments for complex functions

#### General Guidelines
- Keep functions small and focused
- Use meaningful commit messages
- Write tests for new functionality
- Update documentation for user-facing changes

### Testing

#### Backend Tests
```bash
cd backend
npm test                    # Run all tests
npm run test:watch         # Run tests in watch mode
npm run test:coverage      # Run tests with coverage
```

#### Model Service Tests
```bash
cd model-service
python -m pytest           # Run all tests
python -m pytest -v       # Verbose output
python -m pytest --cov    # With coverage
```

#### Frontend Tests
```bash
cd frontend
npm test                   # Run all tests
npm run test:watch        # Run tests in watch mode
npm run test:e2e          # Run end-to-end tests
```

## Pull Request Process

### Before Submitting

1. **Ensure Tests Pass**
   ```bash
   # Run all tests
   npm run test:all
   ```

2. **Check Code Style**
   ```bash
   # Backend
   cd backend && npm run lint
   
   # Frontend
   cd frontend && npm run lint
   
   # Model Service
   cd model-service && python -m flake8 .
   ```

3. **Update Documentation**
   - Update README if needed
   - Add/update API documentation
   - Include examples for new features

### Submitting a Pull Request

1. **Push Your Branch**
   ```bash
   git push origin feature/your-feature-name
   ```

2. **Create Pull Request**
   - Go to GitHub and create a pull request
   - Use the PR template provided
   - Link any related issues

3. **PR Description Template**
   ```markdown
   ## Description
   Brief description of changes

   ## Type of Change
   - [ ] Bug fix
   - [ ] New feature
   - [ ] Breaking change
   - [ ] Documentation update

   ## Testing
   - [ ] Tests pass locally
   - [ ] Added new tests
   - [ ] Manual testing completed

   ## Checklist
   - [ ] Code follows style guidelines
   - [ ] Self-review completed
   - [ ] Documentation updated
   - [ ] No breaking changes (or documented)
   ```

### Review Process

1. **Automated Checks**
   - CI/CD pipeline runs tests
   - Code quality checks
   - Security scanning

2. **Code Review**
   - Maintainers review the code
   - Address feedback and suggestions
   - Make necessary changes

3. **Approval and Merge**
   - Once approved, maintainers will merge
   - PR will be squashed and merged
   - Feature branch will be deleted

## Issue Reporting

### Bug Reports

When reporting bugs, please include:

1. **Environment Information**
   - OS and version
   - Python/Node.js versions
   - Docker version (if applicable)

2. **Steps to Reproduce**
   - Clear, numbered steps
   - Expected vs actual behavior
   - Screenshots or error messages

3. **Additional Context**
   - Related issues or PRs
   - Workarounds if any

### Feature Requests

For feature requests, please include:

1. **Problem Description**
   - What problem does this solve?
   - Why is this feature needed?

2. **Proposed Solution**
   - How should this work?
   - Any design considerations?

3. **Alternatives Considered**
   - Other solutions you've thought about
   - Why this approach is preferred

## Community Guidelines

### Communication

- **GitHub Issues**: Bug reports and feature requests
- **GitHub Discussions**: Questions and general discussion
- **Discord**: Real-time community chat (link in README)

### Getting Help

1. **Check Documentation**: Read the docs first
2. **Search Issues**: Look for similar problems
3. **Ask Questions**: Use GitHub Discussions
4. **Join Community**: Participate in Discord

### Recognition

Contributors will be recognized in:
- CONTRIBUTORS.md file
- Release notes for significant contributions
- GitHub contributor graphs

## Development Areas

### High Priority

- **Performance Optimization**: Improve response times and resource usage
- **Security Enhancements**: Strengthen authentication and data protection
- **Testing Coverage**: Increase test coverage across all components
- **Documentation**: Improve user guides and API documentation

### Plugin Development

We encourage community plugin development:

1. **Plugin Structure**: Follow the plugin architecture guidelines
2. **Testing**: Include comprehensive tests
3. **Documentation**: Provide clear usage instructions
4. **Submission**: Submit to the marketplace for review

### AI/ML Improvements

- **Model Training**: Improve fine-tuning processes
- **RAG Enhancement**: Better document retrieval and ranking
- **Agent Capabilities**: Expand AI agent functionality
- **Feedback Loop**: Improve continuous learning systems

## Release Process

### Versioning

We follow [Semantic Versioning](https://semver.org/):
- **MAJOR**: Breaking changes
- **MINOR**: New features (backward compatible)
- **PATCH**: Bug fixes (backward compatible)

### Release Schedule

- **Major Releases**: Quarterly
- **Minor Releases**: Monthly
- **Patch Releases**: As needed for critical fixes

## License

By contributing to Promptzy, you agree that your contributions will be licensed under the MIT License.

## Questions?

If you have questions about contributing, please:

1. Check this document first
2. Search existing issues and discussions
3. Create a new discussion on GitHub
4. Join our Discord community

Thank you for contributing to Promptzy! 🚀
