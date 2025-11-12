"""
RAG system routes for document indexing, retrieval, and management.
"""

from fastapi import APIRouter, HTTPException, Depends, BackgroundTasks
from fastapi.responses import JSONResponse
from typing import List, Dict, Any, Optional
from pydantic import BaseModel, Field
from datetime import datetime
import structlog

from ..utils.config import settings
from ..models.rag import RAGSystem
from ..models.embeddings import EmbeddingModel
from ..utils.auth import get_current_user
from ..utils.rate_limiter import rate_limit

logger = structlog.get_logger()
router = APIRouter(prefix="/v1/rag", tags=["rag"])

# Initialize RAG system
embedding_model = EmbeddingModel(settings)
rag_system = RAGSystem(settings, embedding_model)


class BulkIndexRequest(BaseModel):
    """Request model for bulk document indexing."""
    documents: List[Dict[str, Any]] = Field(
        ..., description="List of documents to index"
    )
    user_id: Optional[str] = Field(None, description="User ID for rate limiting")


@router.post("/bulk-index")
@rate_limit(requests=2, window=300)  # 2 requests per 5 minutes
async def bulk_index_documents(
    request: BulkIndexRequest,
    background_tasks: BackgroundTasks,
    current_user: dict = Depends(get_current_user),
):
    """Index multiple documents in bulk."""
    try:
        user_id = request.user_id or current_user.get("user_id", "anonymous")
        indexed_docs = []

        for doc in request.documents:
            try:
                doc_id = await rag_system.index_document(
                    content=doc["content"],
                    metadata=doc.get("metadata", {}),
                    user_id=user_id,
                )
                indexed_docs.append({"doc_id": doc_id, "status": "indexed"})
            except Exception as e:
                indexed_docs.append({"error": str(e), "status": "failed"})

        return {
            "indexed_documents": indexed_docs,
            "total": len(request.documents),
            "successful": len([d for d in indexed_docs if d["status"] == "indexed"]),
            "failed": len([d for d in indexed_docs if d["status"] == "failed"]),
            "timestamp": datetime.utcnow().isoformat(),
        }

    except Exception as e:
        logger.error("Bulk indexing failed", error=str(e))
        raise HTTPException(status_code=500, detail="Bulk indexing failed")


class FilteredRetrievalRequest(BaseModel):
    """Request model for filtered document retrieval."""
    query: str = Field(..., description="Query for retrieval")
    top_k: int = Field(5, description="Number of documents to retrieve")
    filters: Dict[str, Any] = Field(
        default_factory=dict, description="Metadata filters to apply"
    )
    min_similarity: float = Field(
        0.7, description="Minimum similarity threshold"
    )
    user_id: Optional[str] = Field(None, description="User ID for rate limiting")


@router.post("/retrieve-filtered")
@rate_limit(requests=10, window=60)  # 10 requests per minute
async def retrieve_filtered_documents(
    request: FilteredRetrievalRequest,
    current_user: dict = Depends(get_current_user),
):
    """Retrieve documents with metadata filtering."""
    try:
        user_id = request.user_id or current_user.get("user_id", "anonymous")

        # Get documents with filtering
        documents = await rag_system.retrieve(
            query=request.query,
            top_k=request.top_k,
            user_id=user_id,
            threshold=request.min_similarity,
            filters=request.filters,
        )

        # Group by metadata field if specified
        results = {
            "documents": documents,
            "query": request.query,
            "total": len(documents),
            "filters_applied": request.filters,
            "user_id": user_id,
            "timestamp": datetime.utcnow().isoformat(),
        }

        return results

    except Exception as e:
        logger.error("Filtered retrieval failed", error=str(e))
        raise HTTPException(status_code=500, detail="Document retrieval failed")


class AgentIndexRequest(BaseModel):
    """Request model for agent-suggested document indexing."""
    content: str = Field(..., description="Document content")
    metadata: Dict[str, Any] = Field(
        default_factory=dict, description="Document metadata"
    )
    agent_id: str = Field(..., description="ID of the suggesting agent")
    confidence: float = Field(
        ..., description="Agent's confidence in document relevance"
    )
    user_id: Optional[str] = Field(None, description="User ID for rate limiting")


@router.post("/agent-suggest")
@rate_limit(requests=20, window=60)  # 20 requests per minute
async def agent_suggest_document(
    request: AgentIndexRequest,
    current_user: dict = Depends(get_current_user),
):
    """Handle agent-suggested document for indexing."""
    try:
        user_id = request.user_id or current_user.get("user_id", "anonymous")

        # Add agent metadata
        metadata = {
            **request.metadata,
            "agent_suggested": True,
            "suggesting_agent": request.agent_id,
            "agent_confidence": request.confidence,
            "suggested_at": datetime.utcnow().isoformat(),
        }

        # Index the document
        doc_id = await rag_system.index_document(
            content=request.content,
            metadata=metadata,
            user_id=user_id,
        )

        return {
            "doc_id": doc_id,
            "status": "indexed",
            "metadata": metadata,
            "user_id": user_id,
            "timestamp": datetime.utcnow().isoformat(),
        }

    except Exception as e:
        logger.error("Agent suggestion failed", error=str(e))
        raise HTTPException(status_code=500, detail="Failed to process agent suggestion")


@router.get("/stats")
async def get_rag_stats(current_user: dict = Depends(get_current_user)):
    """Get RAG system statistics."""
    try:
        system_info = rag_system.get_system_info()
        # Add more stats as needed
        return system_info

    except Exception as e:
        logger.error("Failed to get RAG stats", error=str(e))
        raise HTTPException(status_code=500, detail="Failed to get RAG statistics")