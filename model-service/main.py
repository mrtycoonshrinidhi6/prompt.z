#!/usr/bin/env python3
"""
FastAPI Model Service for Promptzy
Provides LLM inference, embeddings, RAG, and AI agent capabilities.
"""

import asyncio
from contextlib import asynccontextmanager
from typing import List, Dict, Any, Optional, AsyncGenerator
import uvicorn
from fastapi import FastAPI, HTTPException, Depends, BackgroundTasks
from fastapi.middleware.cors import CORSMiddleware
from sse_starlette.sse import EventSourceResponse
import structlog
from pydantic import BaseModel, Field
import redis.asyncio as redis
from prometheus_client import Counter, Histogram, generate_latest, CONTENT_TYPE_LATEST
from fastapi.responses import Response

from app.models.llm import LLMModel
from app.models.embeddings import EmbeddingModel
from app.models.rag import RAGSystem
from app.models.agent import AIAgent
from app.utils.config import Settings
from app.utils.auth import verify_api_key
from app.utils.rate_limiter import RateLimiter
from app.utils.metrics import MetricsCollector

# Configure structured logging
structlog.configure(
    processors=[
        structlog.stdlib.filter_by_level,
        structlog.stdlib.add_logger_name,
        structlog.stdlib.add_log_level,
        structlog.stdlib.PositionalArgumentsFormatter(),
        structlog.processors.TimeStamper(fmt="iso"),
        structlog.processors.StackInfoRenderer(),
        structlog.processors.format_exc_info,
        structlog.processors.UnicodeDecoder(),
        structlog.processors.JSONRenderer(),
    ],
    context_class=dict,
    logger_factory=structlog.stdlib.LoggerFactory(),
    wrapper_class=structlog.stdlib.BoundLogger,
    cache_logger_on_first_use=True,
)

logger = structlog.get_logger()

# Prometheus metrics
REQUEST_COUNT = Counter(
    "http_requests_total", "Total HTTP requests", ["method", "endpoint", "status"]
)
REQUEST_DURATION = Histogram(
    "http_request_duration_seconds", "HTTP request duration", ["method", "endpoint"]
)
GENERATION_COUNT = Counter(
    "llm_generations_total", "Total LLM generations", ["model", "status"]
)
GENERATION_DURATION = Histogram(
    "llm_generation_duration_seconds", "LLM generation duration", ["model"]
)

# Global variables for models
llm_model: Optional[LLMModel] = None
embedding_model: Optional[EmbeddingModel] = None
rag_system: Optional[RAGSystem] = None
ai_agent: Optional[AIAgent] = None
rate_limiter: Optional[RateLimiter] = None
metrics_collector: Optional[MetricsCollector] = None


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Application lifespan manager."""
    global llm_model, embedding_model, rag_system, ai_agent, rate_limiter, metrics_collector

    logger.info("Starting Promptzy Model Service...")

    # Load settings
    settings = Settings()

    # Initialize Redis connection
    redis_client = redis.from_url(settings.redis_url)

    # Initialize rate limiter
    rate_limiter = RateLimiter(redis_client)

    # Initialize metrics collector
    metrics_collector = MetricsCollector()

    # Initialize models
    try:
        logger.info("Loading LLM model...")
        llm_model = LLMModel(settings)
        await llm_model.load()

        logger.info("Loading embedding model...")
        embedding_model = EmbeddingModel(settings)
        await embedding_model.load()

        logger.info("Initializing RAG system...")
        rag_system = RAGSystem(settings, embedding_model)
        await rag_system.initialize()

        logger.info("Initializing AI agent...")
        ai_agent = AIAgent(settings, llm_model, rag_system)
        await ai_agent.initialize()

        logger.info("All models loaded successfully!")

    except Exception as e:
        logger.error("Failed to load models", error=str(e))
        raise

    yield

    # Cleanup
    logger.info("Shutting down Promptzy Model Service...")
    if redis_client:
        await redis_client.close()


# Create FastAPI app
app = FastAPI(
    title="Promptzy Model Service",
    description="LLM inference, embeddings, RAG, and AI agent service",
    version="1.0.0",
    lifespan=lifespan,
)

# Add CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Configure properly for production
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# Pydantic models
class GenerateRequest(BaseModel):
    prompt: str = Field(..., description="Input prompt for generation")
    max_tokens: int = Field(512, description="Maximum tokens to generate")
    temperature: float = Field(0.7, description="Sampling temperature")
    top_p: float = Field(0.9, description="Top-p sampling parameter")
    top_k: int = Field(50, description="Top-k sampling parameter")
    repetition_penalty: float = Field(1.1, description="Repetition penalty")
    stream: bool = Field(True, description="Whether to stream the response")
    user_id: Optional[str] = Field(None, description="User ID for rate limiting")


class EmbeddingRequest(BaseModel):
    texts: List[str] = Field(..., description="Texts to embed")
    user_id: Optional[str] = Field(None, description="User ID for rate limiting")


class RAGRequest(BaseModel):
    query: str = Field(..., description="Query for retrieval")
    top_k: int = Field(5, description="Number of documents to retrieve")
    user_id: Optional[str] = Field(None, description="User ID for rate limiting")


class AgentRequest(BaseModel):
    task: str = Field(..., description="Task for the AI agent")
    context: Optional[Dict[str, Any]] = Field(None, description="Additional context")
    user_id: Optional[str] = Field(None, description="User ID for rate limiting")


class DocumentRequest(BaseModel):
    content: str = Field(..., description="Document content")
    metadata: Optional[Dict[str, Any]] = Field(None, description="Document metadata")
    user_id: Optional[str] = Field(None, description="User ID for rate limiting")


# Dependency for API key verification
async def get_current_user(api_key: str = Depends(verify_api_key)):
    return {"user_id": api_key}


# Health check endpoint
@app.get("/health")
async def health_check():
    """Health check endpoint."""
    return {"status": "healthy", "service": "Promptzy-model-service", "version": "1.0.0"}


# Metrics endpoint
@app.get("/metrics")
async def metrics():
    """Prometheus metrics endpoint."""
    return Response(generate_latest(), media_type=CONTENT_TYPE_LATEST)


# LLM Generation endpoint
@app.post("/v1/generate")
async def generate(
    request: GenerateRequest,
    background_tasks: BackgroundTasks,
    current_user: dict = Depends(get_current_user),
):
    """Generate text using the LLM."""
    if not llm_model:
        raise HTTPException(status_code=503, detail="LLM model not loaded")
    if not rate_limiter:
        raise HTTPException(status_code=503, detail="Rate limiter not initialized")

    # Rate limiting
    user_id = request.user_id or current_user.get("user_id", "anonymous")
    if not await rate_limiter.check_rate_limit(user_id, "generate"):
        raise HTTPException(status_code=429, detail="Rate limit exceeded")

    try:
        if request.stream:
            return EventSourceResponse(
                stream_generation(request, user_id), media_type="text/plain"
            )
        else:
            response = await llm_model.generate(
                prompt=request.prompt,
                max_tokens=request.max_tokens,
                temperature=request.temperature,
                top_p=request.top_p,
                top_k=request.top_k,
                repetition_penalty=request.repetition_penalty,
            )

            # Record metrics
            GENERATION_COUNT.labels(model="codellama-7b", status="success").inc()

            return {"response": response, "user_id": user_id}

    except Exception as e:
        logger.error("Generation failed", error=str(e), user_id=user_id)
        GENERATION_COUNT.labels(model="codellama-7b", status="error").inc()
        raise HTTPException(status_code=500, detail="Generation failed")


async def stream_generation(
    request: GenerateRequest, user_id: str
) -> AsyncGenerator[str, None]:
    """Stream LLM generation."""
    if not llm_model:
        raise HTTPException(status_code=503, detail="LLM model not loaded")
    try:
        async for chunk in llm_model.generate_stream(
            prompt=request.prompt,
            max_tokens=request.max_tokens,
            temperature=request.temperature,
            top_p=request.top_p,
            top_k=request.top_k,
            repetition_penalty=request.repetition_penalty,
        ):
            yield f"data: {chunk}\n\n"

        yield "data: [DONE]\n\n"

    except Exception as e:
        logger.error("Streaming generation failed", error=str(e), user_id=user_id)
        yield f"data: {{'error': '{str(e)}'}}\n\n"


# Embeddings endpoint
@app.post("/v1/embeddings")
async def create_embeddings(
    request: EmbeddingRequest, current_user: dict = Depends(get_current_user)
):
    """Create embeddings for the given texts."""
    if not embedding_model:
        raise HTTPException(status_code=503, detail="Embedding model not loaded")
    if not rate_limiter:
        raise HTTPException(status_code=503, detail="Rate limiter not initialized")

    # Rate limiting
    user_id = request.user_id or current_user.get("user_id", "anonymous")
    if not await rate_limiter.check_rate_limit(user_id, "embeddings"):
        raise HTTPException(status_code=429, detail="Rate limit exceeded")
    try:
        embeddings = await embedding_model.embed_texts(request.texts)

        return {
            "embeddings": embeddings,
            "model": "sentence-transformers/all-MiniLM-L6-v2",
            "usage": {
                "prompt_tokens": sum(len(text.split()) for text in request.texts),
                "total_tokens": sum(len(text.split()) for text in request.texts),
            },
        }

    except Exception as e:
        logger.error("Embedding creation failed", error=str(e), user_id=user_id)
        raise HTTPException(status_code=500, detail="Embedding creation failed")


# RAG Retrieval endpoint
@app.post("/v1/retrieve")
async def retrieve_documents(
    request: RAGRequest, current_user: dict = Depends(get_current_user)
):
    """Retrieve relevant documents using RAG."""
    if not rag_system:
        raise HTTPException(status_code=503, detail="RAG system not initialized")
    if not rate_limiter:
        raise HTTPException(status_code=503, detail="Rate limiter not initialized")

    # Rate limiting
    user_id = request.user_id or current_user.get("user_id", "anonymous")
    if not await rate_limiter.check_rate_limit(user_id, "retrieve"):
        raise HTTPException(status_code=429, detail="Rate limit exceeded")

    try:
        results = await rag_system.retrieve(
            query=request.query, top_k=request.top_k, user_id=user_id
        )

        return {"documents": results, "query": request.query, "user_id": user_id}

    except Exception as e:
        logger.error("Document retrieval failed", error=str(e), user_id=user_id)
        raise HTTPException(status_code=500, detail="Document retrieval failed")


# Document indexing endpoint
@app.post("/v1/index/doc")
async def index_document(
    request: DocumentRequest, current_user: dict = Depends(get_current_user)
):
    """Index a document for RAG retrieval."""
    if not rag_system:
        raise HTTPException(status_code=503, detail="RAG system not initialized")
    if not rate_limiter:
        raise HTTPException(status_code=503, detail="Rate limiter not initialized")

    # Rate limiting
    user_id = request.user_id or current_user.get("user_id", "anonymous")
    if not await rate_limiter.check_rate_limit(user_id, "index"):
        raise HTTPException(status_code=429, detail="Rate limit exceeded")

    try:
        doc_id = await rag_system.index_document(
            content=request.content, metadata=request.metadata or {}, user_id=user_id
        )

        return {"document_id": doc_id, "status": "indexed", "user_id": user_id}

    except Exception as e:
        logger.error("Document indexing failed", error=str(e), user_id=user_id)
        raise HTTPException(status_code=500, detail="Document indexing failed")


# AI Agent endpoint
@app.post("/v1/agent/run")
async def run_agent(
    request: AgentRequest,
    background_tasks: BackgroundTasks,
    current_user: dict = Depends(get_current_user),
):
    """Run the AI agent with the given task."""
    if not ai_agent:
        raise HTTPException(status_code=503, detail="AI agent not initialized")
    if not rate_limiter:
        raise HTTPException(status_code=503, detail="Rate limiter not initialized")

    # Rate limiting
    user_id = request.user_id or current_user.get("user_id", "anonymous")
    if not await rate_limiter.check_rate_limit(user_id, "agent"):
        raise HTTPException(status_code=429, detail="Rate limit exceeded")

    try:
        result = await ai_agent.run_task(
            task=request.task, context=request.context or {}, user_id=user_id
        )

        return {"result": result, "task": request.task, "user_id": user_id}

    except Exception as e:
        logger.error("Agent execution failed", error=str(e), user_id=user_id)
        raise HTTPException(status_code=500, detail="Agent execution failed")


# Batch processing endpoint
@app.post("/v1/batch/generate")
async def batch_generate(
    requests: List[GenerateRequest], current_user: dict = Depends(get_current_user)
):
    """Process multiple generation requests in batch."""
    if not llm_model:
        raise HTTPException(status_code=503, detail="LLM model not loaded")
    if not rate_limiter:
        raise HTTPException(status_code=503, detail="Rate limiter not initialized")

    # Rate limiting
    user_id = current_user.get("user_id", "anonymous")
    if not await rate_limiter.check_rate_limit(
        user_id, "batch_generate", len(requests)
    ):
        raise HTTPException(status_code=429, detail="Rate limit exceeded")

    try:
        results = []
        for req in requests:
            response = await llm_model.generate(
                prompt=req.prompt,
                max_tokens=req.max_tokens,
                temperature=req.temperature,
                top_p=req.top_p,
                top_k=req.top_k,
                repetition_penalty=req.repetition_penalty,
            )
            results.append({"response": response, "prompt": req.prompt})

        return {"results": results, "count": len(results)}

    except Exception as e:
        logger.error("Batch generation failed", error=str(e), user_id=user_id)
        raise HTTPException(status_code=500, detail="Batch generation failed")


# Advanced Agent Endpoints
@app.post("/v1/agents/generate-project")
async def generate_project_with_agents(
    request: dict,
    background_tasks: BackgroundTasks,
    current_user: dict = Depends(get_current_user),
):
    """Generate a complete project using multi-agent orchestration"""
    try:
        # This would integrate with the MultiAgentOrchestrator
        # For now, return a mock response
        return {
            "project_id": f"project_{asyncio.get_event_loop().time()}",
            "status": "completed",
            "message": "Multi-agent project generation completed",
            "generated_files": {},
            "agent_outputs": {},
            "collaboration_log": [],
        }
    except Exception as e:
        logger.error("Multi-agent project generation failed", error=str(e))
        raise HTTPException(status_code=500, detail="Multi-agent generation failed")


@app.post("/v1/agents/sandbox/create")
async def create_sandbox(request: dict, current_user: dict = Depends(get_current_user)):
    """Create a sandbox environment for code execution"""
    try:
        # This would integrate with the SandboxExecutor
        # For now, return a mock response
        sandbox_id = f"sandbox_{asyncio.get_event_loop().time()}"
        return {
            "sandbox_id": sandbox_id,
            "status": "created",
            "type": request.get("sandbox_type", "docker"),
            "project_type": request.get("project_type", "mern"),
            "created_at": "2024-01-01T00:00:00Z",
        }
    except Exception as e:
        logger.error("Sandbox creation failed", error=str(e))
        raise HTTPException(status_code=500, detail="Sandbox creation failed")


@app.post("/v1/agents/feedback/collect")
async def collect_user_edit(
    request: dict, current_user: dict = Depends(get_current_user)
):
    """Collect user edit for feedback loop"""
    try:
        # This would integrate with the FeedbackLoop
        # For now, return a mock response
        edit_id = f"edit_{asyncio.get_event_loop().time()}"
        return {
            "edit_id": edit_id,
            "success": True,
            "quality_score": 0.85,
            "processed_at": "2024-01-01T00:00:00Z",
        }
    except Exception as e:
        logger.error("Edit collection failed", error=str(e))
        raise HTTPException(status_code=500, detail="Edit collection failed")


@app.get("/v1/agents/feedback/stats")
async def get_feedback_stats(current_user: dict = Depends(get_current_user)):
    """Get feedback statistics"""
    try:
        # This would integrate with the FeedbackLoop
        # For now, return mock statistics
        return {
            "total_edits": 1250,
            "high_quality_edits": 980,
            "recent_edits": 45,
            "quality_rate": 0.784,
            "last_updated": "2024-01-01T00:00:00Z",
        }
    except Exception as e:
        logger.error("Failed to get feedback stats", error=str(e))
        raise HTTPException(status_code=500, detail="Failed to get feedback stats")


if __name__ == "__main__":
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True, log_level="info")
