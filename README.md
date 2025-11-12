# Promptzy - AI-Powered Full-Stack Website Generator

A production-ready platform that allows you to train LLM (CodeLlama-7B-Instruct) and generate complete MERN stack websites from chat prompts.

## 🏗️ Architecture

```
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   Frontend      │    │   Backend       │    │  Model Service  │
│   (Next.js)     │◄──►│   (Node.js)     │◄──►│   (FastAPI)     │
│   - Chat UI     │    │   - Auth        │    │   - LLM Serving │
│   - Workspace   │    │   - Projects    │    │   - RAG         │
│   - Editor      │    │   - Credits     │    │   - Agents      │
└─────────────────┘    └─────────────────┘    └─────────────────┘
         │                       │                       │
         └───────────────────────┼───────────────────────┘
                                 │
                    ┌─────────────────┐
                    │   Database      │
                    │   (Supabase)    │
                    │   - Users       │
                    │   - Projects    │
                    │   - Embeddings  │
                    └─────────────────┘
```

## 🚀 Quick Start

### Prerequisites
- Python 3.9+
- Node.js 18+
- Docker & Docker Compose
- CUDA-capable GPU (optional, for local LLM)

### 1. Clone and Setup
```bash
git clone <repository>
cd prompt.z
cp .env.sample .env
# Edit .env with your API keys
```

### 2. Start with Docker
```bash
docker-compose up -d
```

### 3. Train Your LLM (Optional)
```bash
cd llm-training
python prepare_dataset.py
python train.py --config configs/codellama-7b.yaml
bash convert_to_gguf.sh
```

### 4. Run Development
```bash
# Terminal 1: Model Service
cd model-service && python -m uvicorn main:app --reload

# Terminal 2: Backend
cd backend && npm run dev

# Terminal 3: Frontend
cd frontend && npm run dev
```

## 📁 Project Structure

```
prompt.z/
├── llm-training/          # LLM fine-tuning scripts
├── model-service/         # FastAPI LLM service
├── backend/              # Node.js API server
├── frontend/             # Next.js web application
├── infra/                # Database migrations
├── scripts/              # Utility scripts
├── docker-compose.yml    # Container orchestration
└── .env.sample          # Environment template
```

## 🔧 Features

### LLM Training & Serving
- ✅ CodeLlama-7B-Instruct fine-tuning with LoRA/QLoRA
- ✅ GGUF conversion for efficient inference
- ✅ Streaming responses with SSE
- ✅ CPU fallback mode for testing

### RAG & AI Agents
- ✅ Supabase + pgvector for embeddings
- ✅ Document indexing and retrieval
- ✅ LangChain-style agent with tools
- ✅ Real-time chat with source citations

### Full-Stack Generation
- ✅ MERN stack website generation
- ✅ Monaco editor with file tree
- ✅ Live preview and deployment
- ✅ Multi-user collaboration

### Production Features
- ✅ Authentication (Google, Apple, Supabase)
- ✅ Credit system and rate limiting
- ✅ Dark/light mode support
- ✅ Mobile responsive design
- ✅ Security sandboxing

## 🛠️ Development

### Training Your Model
```bash
cd llm-training
python prepare_dataset.py --input data/raw --output data/processed
python train.py --config configs/codellama-7b.yaml --resume
bash convert_to_gguf.sh --model checkpoints/codellama-7b-lora
```

### API Endpoints
- `POST /v1/generate` - Stream LLM responses
- `POST /v1/embeddings` - Generate embeddings
- `POST /v1/agent/run` - Execute AI agent
- `GET /v1/retrieve` - RAG document retrieval

### Frontend Development
```bash
cd frontend
npm run dev          # Development server
npm run build        # Production build
npm run test         # Run tests
```

## 🚀 Deployment

### Production Deployment
1. Set up environment variables
2. Run database migrations
3. Deploy with Docker Compose
4. Configure SSL/TLS
5. Set up monitoring

### Cloud Deployment Options
- **Vercel**: Frontend deployment
- **Railway/Render**: Backend services
- **Supabase**: Database and auth
- **Docker Swarm/K8s**: Full container orchestration

## 📊 Monitoring

- Model response times and accuracy
- User activity and credit usage
- RAG retrieval quality metrics
- System resource monitoring
- Error tracking and alerts

## 🔒 Security

- Input sanitization and validation
- Rate limiting per user/workspace
- Sandboxed code execution
- API authentication and authorization
- Regular security audits

## 📚 Documentation

- [Training Guide](docs/training.md)
- [API Reference](docs/api.md)
- [Deployment Guide](docs/deployment.md)
- [Contributing](docs/contributing.md)

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests
5. Submit a pull request

## 📄 License

MIT License - see [LICENSE](LICENSE) for details.

## 🆘 Support

- GitHub Issues for bug reports
- Discussions for questions
- Documentation for guides
- Email: support@prompt.z

---

**Built with ❤️ for the AI development community**
