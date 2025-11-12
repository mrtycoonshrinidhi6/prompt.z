# Promptzy Setup Guide

This guide will help you set up Promptzy for development and production deployment.

## Prerequisites

- **Docker & Docker Compose** (recommended)
- **Node.js 18+** (for local development)
- **Python 3.9+** (for model service)
- **PostgreSQL 15+** with pgvector extension
- **Redis** (for caching and rate limiting)
- **CUDA-capable GPU** (optional, for local LLM inference)

## Quick Start with Docker

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd prompt.z
   ```

2. **Set up environment variables**
   ```bash
   cp env.sample .env
   # Edit .env with your configuration
   ```

3. **Start all services**
   ```bash
   ./scripts/quickstart.sh
   ```

4. **Access the application**
   - Frontend: http://localhost:3000
   - Backend API: http://localhost:3001
   - Model Service: http://localhost:8000

## Manual Setup

### 1. Database Setup

#### Option A: Local PostgreSQL with pgvector
```bash
# Install PostgreSQL and pgvector
sudo apt-get install postgresql postgresql-contrib
sudo apt-get install postgresql-15-pgvector

# Create database
sudo -u postgres createdb Promptzy
sudo -u postgres psql -d Promptzy -c "CREATE EXTENSION vector;"

# Run migrations
psql -d Promptzy -f infra/migrations/001_initial_schema.sql
psql -d Promptzy -f infra/seeds/sample_data.sql
```

#### Option B: Supabase (Recommended)
1. Create a new project at [supabase.com](https://supabase.com)
2. Enable the pgvector extension in your database
3. Run the migrations from `infra/migrations/`
4. Update your `.env` file with Supabase credentials

### 2. Model Service Setup

```bash
cd model-service

# Install dependencies
pip install -r requirements.txt

# Download or place your GGUF model
mkdir -p models
# Place your codellama-7b-instruct.gguf file in models/

# Start the service
python -m uvicorn main:app --reload --host 0.0.0.0 --port 8000
```

### 3. Backend API Setup

```bash
cd backend

# Install dependencies
npm install

# Build the application
npm run build

# Start the service
npm start
```

### 4. Frontend Setup

```bash
cd frontend

# Install dependencies
npm install

# Start development server
npm run dev
```

## Environment Configuration

### Required Variables

```env
# Database
DATABASE_URL=postgresql://postgres:password@localhost:5432/Promptzy
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_ANON_KEY=your-supabase-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-supabase-service-role-key

# Authentication
JWT_SECRET=your-jwt-secret-key
NEXTAUTH_SECRET=your-nextauth-secret

# Model Service
MODEL_RUNTIME=llama_cpp
MODEL_PATH=./models/codellama-7b-instruct.gguf

# Redis
REDIS_URL=redis://localhost:6379
```

### Optional Variables

```env
# OAuth Providers
GOOGLE_CLIENT_ID=your-google-client-id
GOOGLE_CLIENT_SECRET=your-google-client-secret
APPLE_CLIENT_ID=your-apple-client-id
APPLE_CLIENT_SECRET=your-apple-client-secret

# External Services
STRIPE_SECRET_KEY=your-stripe-secret-key
SMTP_HOST=smtp.gmail.com
SMTP_USER=your-email@gmail.com
SMTP_PASS=your-app-password
```

## LLM Training Setup

### 1. Prepare Training Data

```bash
cd llm-training

# Create sample dataset
python prepare_dataset.py --create-sample

# Or process your own data
python prepare_dataset.py --input data/raw/your-data.json --output data/processed
```

### 2. Train the Model

```bash
# Start training
python train.py --config configs/codellama-7b.yaml

# Resume from checkpoint
python train.py --config configs/codellama-7b.yaml --resume checkpoints/codellama-7b-lora/checkpoint-1000
```

### 3. Convert to GGUF

```bash
# Merge LoRA adapters
python merge_adapters.py \
  --base-model codellama/CodeLlama-7b-Instruct-hf \
  --adapter-path checkpoints/codellama-7b-lora \
  --output-path checkpoints/codellama-7b-merged

# Convert to GGUF
bash convert_to_gguf.sh \
  --model checkpoints/codellama-7b-merged \
  --output models/codellama-7b-instruct.gguf \
  --quantization Q4_K_M
```

## Production Deployment

### Docker Compose (Recommended)

```bash
# Production deployment
docker-compose -f docker-compose.prod.yml up -d

# With SSL/TLS
docker-compose -f docker-compose.prod.yml -f docker-compose.ssl.yml up -d
```

### Individual Services

#### Model Service
```bash
# Build Docker image
docker build -t Promptzy-model-service ./model-service

# Run container
docker run -d \
  --name Promptzy-model-service \
  -p 8000:8000 \
  -v $(pwd)/models:/app/models:ro \
  -e DATABASE_URL=postgresql://... \
  Promptzy-model-service
```

#### Backend API
```bash
# Build Docker image
docker build -t Promptzy-backend ./backend

# Run container
docker run -d \
  --name Promptzy-backend \
  -p 3001:3001 \
  -e DATABASE_URL=postgresql://... \
  Promptzy-backend
```

#### Frontend
```bash
# Build Docker image
docker build -t Promptzy-frontend ./frontend

# Run container
docker run -d \
  --name Promptzy-frontend \
  -p 3000:3000 \
  -e NEXT_PUBLIC_API_URL=http://localhost:3001/api \
  Promptzy-frontend
```

## Cloud Deployment

### Vercel (Frontend)
```bash
cd frontend
vercel --prod
```

### Railway (Backend & Model Service)
```bash
# Deploy backend
railway login
railway link
railway up

# Deploy model service
cd model-service
railway up
```

### AWS/GCP/Azure
See individual service documentation for cloud-specific deployment instructions.

## Monitoring & Logging

### Health Checks
- Frontend: http://localhost:3000
- Backend: http://localhost:3001/health
- Model Service: http://localhost:8000/health

### Logs
```bash
# Docker logs
docker-compose logs -f [service-name]

# Individual service logs
tail -f logs/application.log
```

### Metrics
- Prometheus metrics: http://localhost:9090/metrics
- Grafana dashboard: http://localhost:3001/grafana

## Troubleshooting

### Common Issues

1. **Model not loading**
   - Check if GGUF file exists and is accessible
   - Verify MODEL_PATH in environment variables
   - Check model service logs for errors

2. **Database connection issues**
   - Verify DATABASE_URL format
   - Check if PostgreSQL is running
   - Ensure pgvector extension is installed

3. **Authentication errors**
   - Verify JWT_SECRET is set
   - Check Supabase credentials
   - Ensure OAuth providers are configured

4. **Rate limiting**
   - Check Redis connection
   - Verify rate limit configuration
   - Monitor rate limit logs

### Performance Optimization

1. **Model Service**
   - Use GPU acceleration when available
   - Adjust batch sizes for your hardware
   - Enable model caching

2. **Database**
   - Add appropriate indexes
   - Use connection pooling
   - Monitor query performance

3. **Frontend**
   - Enable code splitting
   - Use CDN for static assets
   - Implement caching strategies

## Security Considerations

1. **Environment Variables**
   - Never commit secrets to version control
   - Use secure secret management
   - Rotate keys regularly

2. **API Security**
   - Enable rate limiting
   - Use HTTPS in production
   - Implement proper CORS policies

3. **Model Security**
   - Validate all inputs
   - Sanitize generated code
   - Use sandboxing for execution

## Support

- GitHub Issues: [Create an issue](https://github.com/Promptzy/issues)
- Documentation: [docs.prompt.z](https://docs.prompt.z)
- Community: [Discord](https://discord.gg/Promptzy)
- Email: support@prompt.z
