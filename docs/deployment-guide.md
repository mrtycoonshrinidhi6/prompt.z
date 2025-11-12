# Promptzy Deployment Guide

This guide covers deploying Promptzy in various environments, from development to production.

## Table of Contents

1. [Prerequisites](#prerequisites)
2. [Development Deployment](#development-deployment)
3. [Production Deployment](#production-deployment)
4. [Cloud Deployment](#cloud-deployment)
5. [Kubernetes Deployment](#kubernetes-deployment)
6. [Docker Deployment](#docker-deployment)
7. [Environment Configuration](#environment-configuration)
8. [SSL/TLS Setup](#ssltls-setup)
9. [Monitoring & Logging](#monitoring--logging)
10. [Backup & Recovery](#backup--recovery)
11. [Troubleshooting](#troubleshooting)

## Prerequisites

### System Requirements

**Minimum Requirements:**
- CPU: 4 cores
- RAM: 8GB
- Storage: 50GB SSD
- Network: 100 Mbps

**Recommended Requirements:**
- CPU: 8+ cores
- RAM: 16GB+
- Storage: 100GB+ SSD
- Network: 1 Gbps
- GPU: NVIDIA Tesla V100 or better (for local LLM)

### Software Requirements

- **Docker**: 20.10+
- **Docker Compose**: 2.0+
- **Node.js**: 18+
- **Python**: 3.9+
- **PostgreSQL**: 15+
- **Redis**: 7+
- **Nginx**: 1.20+ (for production)

### External Services

- **Supabase**: Database and authentication
- **GitHub**: Repository management (optional)
- **Cloud Storage**: For model files and backups

## Development Deployment

### Quick Start

1. **Clone Repository**
   ```bash
   git clone https://github.com/Promptzy/prompt.z.git
   cd prompt.z
   ```

2. **Environment Setup**
   ```bash
   cp env.sample .env
   # Edit .env with your configuration
   ```

3. **Start Services**
   ```bash
   docker-compose up -d
   ```

4. **Verify Deployment**
   ```bash
   ./scripts/health-check.sh
   ```

### Manual Development Setup

1. **Database Setup**
   ```bash
   # Start PostgreSQL
   docker run -d --name postgres \
     -e POSTGRES_PASSWORD=postgres \
     -e POSTGRES_DB=Promptzy \
     -p 5432:5432 \
     postgres:15

   # Run migrations
   psql -h localhost -U postgres -d Promptzy -f infra/migrations/001_initial_schema.sql
   psql -h localhost -U postgres -d Promptzy -f infra/migrations/002_advanced_features.sql
   ```

2. **Redis Setup**
   ```bash
   docker run -d --name redis -p 6379:6379 redis:7
   ```

3. **Model Service**
   ```bash
   cd model-service
   pip install -r requirements.txt
   python -m uvicorn main:app --reload --host 0.0.0.0 --port 8000
   ```

4. **Backend Service**
   ```bash
   cd backend
   npm install
   npm run dev
   ```

5. **Frontend Service**
   ```bash
   cd frontend
   npm install
   npm run dev
   ```

## Production Deployment

### Docker Compose Production

1. **Production Configuration**
   ```yaml
   # docker-compose.prod.yml
   version: '3.8'
   
   services:
     frontend:
       build: ./frontend
       ports:
         - "80:3000"
       environment:
         - NODE_ENV=production
       depends_on:
         - backend
   
     backend:
       build: ./backend
       environment:
         - NODE_ENV=production
         - DATABASE_URL=${DATABASE_URL}
         - REDIS_URL=${REDIS_URL}
       depends_on:
         - postgres
         - redis
   
     model-service:
       build: ./model-service
       environment:
         - MODEL_RUNTIME=llama_cpp
         - MODEL_PATH=/models/codellama-7b-instruct.gguf
       volumes:
         - ./models:/models
       deploy:
         resources:
           reservations:
             devices:
               - driver: nvidia
                 count: 1
                 capabilities: [gpu]
   
     postgres:
       image: postgres:15
       environment:
         - POSTGRES_PASSWORD=${POSTGRES_PASSWORD}
         - POSTGRES_DB=Promptzy
       volumes:
         - postgres_data:/var/lib/postgresql/data
         - ./infra/migrations:/docker-entrypoint-initdb.d
   
     redis:
       image: redis:7
       volumes:
         - redis_data:/data
   
   volumes:
     postgres_data:
     redis_data:
   ```

2. **Deploy**
   ```bash
   docker-compose -f docker-compose.prod.yml up -d
   ```

### Nginx Configuration

```nginx
# /etc/nginx/sites-available/Promptzy
upstream frontend {
    server localhost:3000;
}

upstream backend {
    server localhost:3001;
}

upstream model-service {
    server localhost:8000;
}

server {
    listen 80;
    server_name prompt.z www.prompt.z;
    
    # Redirect HTTP to HTTPS
    return 301 https://$server_name$request_uri;
}

server {
    listen 443 ssl http2;
    server_name prompt.z www.prompt.z;
    
    # SSL Configuration
    ssl_certificate /etc/letsencrypt/live/prompt.z/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/prompt.z/privkey.pem;
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_ciphers ECDHE-RSA-AES256-GCM-SHA512:DHE-RSA-AES256-GCM-SHA512;
    ssl_prefer_server_ciphers off;
    
    # Security Headers
    add_header X-Frame-Options DENY;
    add_header X-Content-Type-Options nosniff;
    add_header X-XSS-Protection "1; mode=block";
    add_header Strict-Transport-Security "max-age=31536000; includeSubDomains";
    
    # Frontend
    location / {
        proxy_pass http://frontend;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
    
    # Backend API
    location /api/ {
        proxy_pass http://backend;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
    
    # Model Service
    location /v1/ {
        proxy_pass http://model-service;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        
        # WebSocket support
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
    }
    
    # Static files
    location /static/ {
        alias /var/www/Promptzy/static/;
        expires 1y;
        add_header Cache-Control "public, immutable";
    }
}
```

## Cloud Deployment

### AWS Deployment

1. **EC2 Setup**
   ```bash
   # Launch EC2 instance (t3.large or better)
   # Install Docker and Docker Compose
   sudo yum update -y
   sudo yum install -y docker
   sudo systemctl start docker
   sudo systemctl enable docker
   
   # Install Docker Compose
   sudo curl -L "https://github.com/docker/compose/releases/download/v2.20.0/docker-compose-$(uname -s)-$(uname -m)" -o /usr/local/bin/docker-compose
   sudo chmod +x /usr/local/bin/docker-compose
   ```

2. **RDS Database**
   ```bash
   # Create RDS PostgreSQL instance
   aws rds create-db-instance \
     --db-instance-identifier Promptzy-db \
     --db-instance-class db.t3.micro \
     --engine postgres \
     --master-username postgres \
     --master-user-password your-password \
     --allocated-storage 20
   ```

3. **ElastiCache Redis**
   ```bash
   # Create ElastiCache Redis cluster
   aws elasticache create-cache-cluster \
     --cache-cluster-id Promptzy-redis \
     --cache-node-type cache.t3.micro \
     --engine redis \
     --num-cache-nodes 1
   ```

4. **S3 for Model Storage**
   ```bash
   # Create S3 bucket for model files
   aws s3 mb s3://Promptzy-models
   aws s3 cp models/ s3://Promptzy-models/ --recursive
   ```

### Google Cloud Platform

1. **Compute Engine**
   ```bash
   # Create VM instance
   gcloud compute instances create Promptzy-server \
     --zone=us-central1-a \
     --machine-type=e2-standard-4 \
     --image-family=cos-stable \
     --image-project=cos-cloud \
     --boot-disk-size=50GB
   ```

2. **Cloud SQL**
   ```bash
   # Create Cloud SQL instance
   gcloud sql instances create Promptzy-db \
     --database-version=POSTGRES_15 \
     --tier=db-f1-micro \
     --region=us-central1
   ```

3. **Cloud Storage**
   ```bash
   # Create bucket for model files
   gsutil mb gs://Promptzy-models
   gsutil cp -r models/ gs://Promptzy-models/
   ```

### Azure Deployment

1. **Virtual Machine**
   ```bash
   # Create VM
   az vm create \
     --resource-group Promptzy-rg \
     --name Promptzy-vm \
     --image Ubuntu2204 \
     --size Standard_D2s_v3 \
     --admin-username azureuser
   ```

2. **Azure Database for PostgreSQL**
   ```bash
   # Create PostgreSQL server
   az postgres server create \
     --resource-group Promptzy-rg \
     --name Promptzy-db \
     --location eastus \
     --admin-user postgres \
     --admin-password your-password \
     --sku-name GP_Gen5_2
   ```

## Kubernetes Deployment

### Prerequisites

- Kubernetes cluster (1.20+)
- Helm 3.x
- NVIDIA GPU Operator (for GPU support)

### Installation

1. **Add Helm Repository**
   ```bash
   helm repo add Promptzy https://charts.prompt.z
   helm repo update
   ```

2. **Install Promptzy**
   ```bash
   helm install Promptzy Promptzy/Promptzy \
     --namespace Promptzy \
     --create-namespace \
     --values values.yaml
   ```

3. **Values Configuration**
   ```yaml
   # values.yaml
   global:
     domain: prompt.z
     tls:
       enabled: true
       secretName: Promptzy-tls
   
   modelService:
     replicas: 3
     resources:
       requests:
         cpu: "1"
         memory: "2Gi"
         nvidia.com/gpu: "1"
       limits:
         cpu: "4"
         memory: "8Gi"
         nvidia.com/gpu: "1"
   
   database:
     type: external
     host: your-postgres-host
     port: 5432
     database: Promptzy
     username: postgres
     password: your-password
   
   redis:
     type: external
     host: your-redis-host
     port: 6379
     password: your-redis-password
   
   ingress:
     enabled: true
     className: nginx
     annotations:
       cert-manager.io/cluster-issuer: letsencrypt-prod
     hosts:
       - host: prompt.z
         paths:
           - path: /
             pathType: Prefix
   ```

### GPU Support

1. **Install NVIDIA GPU Operator**
   ```bash
   helm repo add nvidia https://helm.ngc.nvidia.com/nvidia
   helm repo update
   helm install gpu-operator nvidia/gpu-operator
   ```

2. **Label GPU Nodes**
   ```bash
   kubectl label nodes <gpu-node> accelerator=nvidia-tesla-v100
   ```

## Environment Configuration

### Required Environment Variables

```bash
# Database
DATABASE_URL=postgresql://postgres:password@localhost:5432/Promptzy
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_ANON_KEY=your-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key

# Redis
REDIS_URL=redis://localhost:6379

# Authentication
JWT_SECRET=your-jwt-secret
NEXTAUTH_SECRET=your-nextauth-secret
NEXTAUTH_URL=https://prompt.z

# GitHub Integration
GITHUB_APP_ID=your-github-app-id
GITHUB_PRIVATE_KEY=your-private-key
GITHUB_WEBHOOK_SECRET=your-webhook-secret

# Model Service
MODEL_RUNTIME=llama_cpp
MODEL_PATH=/models/codellama-7b-instruct.gguf
MODEL_SERVICE_URL=http://localhost:8000

# Security
ENCRYPTION_KEY=your-32-byte-encryption-key
API_RATE_LIMIT=1000

# Monitoring
SENTRY_DSN=your-sentry-dsn
LOG_LEVEL=info
```

### Environment-Specific Configurations

**Development:**
```bash
NODE_ENV=development
LOG_LEVEL=debug
MODEL_RUNTIME=cpu
```

**Staging:**
```bash
NODE_ENV=staging
LOG_LEVEL=info
MODEL_RUNTIME=llama_cpp
```

**Production:**
```bash
NODE_ENV=production
LOG_LEVEL=warn
MODEL_RUNTIME=llama_cpp
```

## SSL/TLS Setup

### Let's Encrypt with Certbot

1. **Install Certbot**
   ```bash
   sudo apt update
   sudo apt install certbot python3-certbot-nginx
   ```

2. **Obtain Certificate**
   ```bash
   sudo certbot --nginx -d prompt.z -d www.prompt.z
   ```

3. **Auto-renewal**
   ```bash
   sudo crontab -e
   # Add: 0 12 * * * /usr/bin/certbot renew --quiet
   ```

### Cloud Load Balancer SSL

**AWS Application Load Balancer:**
```bash
# Create SSL certificate in ACM
aws acm request-certificate \
  --domain-name prompt.z \
  --validation-method DNS
```

**Google Cloud Load Balancer:**
```bash
# Create SSL certificate
gcloud compute ssl-certificates create Promptzy-ssl \
  --domains=prompt.z,www.prompt.z
```

## Monitoring & Logging

### Prometheus & Grafana

1. **Install Prometheus**
   ```bash
   helm repo add prometheus-community https://prometheus-community.github.io/helm-charts
   helm install prometheus prometheus-community/kube-prometheus-stack
   ```

2. **Configure Metrics**
   ```yaml
   # model-service/metrics.yaml
   apiVersion: v1
   kind: ConfigMap
   metadata:
     name: model-service-metrics
   data:
     metrics.yaml: |
       - name: model_requests_total
         help: Total number of model requests
         type: counter
       - name: model_response_time_seconds
         help: Model response time in seconds
         type: histogram
   ```

### ELK Stack

1. **Elasticsearch**
   ```bash
   docker run -d --name elasticsearch \
     -p 9200:9200 \
     -e "discovery.type=single-node" \
     elasticsearch:8.8.0
   ```

2. **Logstash**
   ```bash
   docker run -d --name logstash \
     -p 5044:5044 \
     -v ./logstash.conf:/usr/share/logstash/pipeline/logstash.conf \
     logstash:8.8.0
   ```

3. **Kibana**
   ```bash
   docker run -d --name kibana \
     -p 5601:5601 \
     -e "ELASTICSEARCH_HOSTS=http://elasticsearch:9200" \
     kibana:8.8.0
   ```

## Backup & Recovery

### Automated Backups

1. **Database Backup**
   ```bash
   # Add to crontab
   0 2 * * * pg_dump $DATABASE_URL | gzip > /backups/db_$(date +\%Y\%m\%d).sql.gz
   ```

2. **File System Backup**
   ```bash
   # Backup script
   #!/bin/bash
   tar -czf /backups/Promptzy_$(date +%Y%m%d).tar.gz \
     --exclude=node_modules \
     --exclude=.git \
     /opt/Promptzy
   ```

3. **Model Files Backup**
   ```bash
   # S3 sync
   aws s3 sync /models s3://Promptzy-models-backup/$(date +%Y%m%d)/
   ```

### Recovery Procedures

1. **Database Recovery**
   ```bash
   gunzip -c /backups/db_20240101.sql.gz | psql $DATABASE_URL
   ```

2. **Full System Recovery**
   ```bash
   # Stop services
   docker-compose down
   
   # Restore files
   tar -xzf /backups/Promptzy_20240101.tar.gz -C /
   
   # Restore database
   gunzip -c /backups/db_20240101.sql.gz | psql $DATABASE_URL
   
   # Start services
   docker-compose up -d
   ```

## Troubleshooting

### Common Issues

1. **Model Service Not Starting**
   ```bash
   # Check GPU availability
   nvidia-smi
   
   # Check model file
   ls -la /models/codellama-7b-instruct.gguf
   
   # Check logs
   docker-compose logs model-service
   ```

2. **Database Connection Issues**
   ```bash
   # Test connection
   psql $DATABASE_URL -c "SELECT 1;"
   
   # Check network
   telnet your-db-host 5432
   ```

3. **High Memory Usage**
   ```bash
   # Check memory usage
   docker stats
   
   # Adjust model parameters
   MODEL_MAX_MEMORY=4GB
   ```

### Performance Optimization

1. **Model Optimization**
   ```bash
   # Use quantized models
   MODEL_QUANTIZATION=Q4_K_M
   
   # Adjust context length
   MODEL_CONTEXT_LENGTH=2048
   ```

2. **Database Optimization**
   ```sql
   -- Add indexes
   CREATE INDEX CONCURRENTLY idx_projects_user_id ON projects(user_id);
   CREATE INDEX CONCURRENTLY idx_audit_events_timestamp ON audit_events(timestamp);
   ```

3. **Caching**
   ```bash
   # Redis configuration
   REDIS_MAXMEMORY=2gb
   REDIS_MAXMEMORY_POLICY=allkeys-lru
   ```

### Health Checks

```bash
# Run health check
./scripts/health-check.sh

# Check specific service
curl http://localhost:8000/health

# Check database
psql $DATABASE_URL -c "SELECT version();"

# Check Redis
redis-cli -u $REDIS_URL ping
```

### Log Analysis

```bash
# View logs
docker-compose logs -f

# Filter logs
docker-compose logs model-service | grep ERROR

# Export logs
docker-compose logs > Promptzy.log
```

## Support

- **Documentation**: [docs.prompt.z](https://docs.prompt.z)
- **Community**: [Discord](https://discord.gg/Promptzy)
- **Issues**: [GitHub Issues](https://github.com/Promptzy/prompt.z/issues)
- **Support**: support@prompt.z
