"""
Embedding model for text vectorization.
Supports both local and hosted embedding models.
"""

import asyncio
from typing import List, Dict, Any, Optional
from sentence_transformers import SentenceTransformer
import structlog

from app.utils.config import Settings

logger = structlog.get_logger()


class EmbeddingModel:
    """Embedding model for text vectorization."""

    def __init__(self, settings: Settings):
        self.settings = settings
        self.model = None
        self.client = None
        self.model_name = "sentence-transformers/all-MiniLM-L6-v2"
        self.embedding_dim = 384

    async def load(self):
        """Load the embedding model."""
        try:
            # Load local sentence transformer model
            self.model = SentenceTransformer(self.model_name)
            logger.info("Embedding model loaded", model=self.model_name)
        except Exception as e:
            logger.error("Failed to load embedding model", error=str(e))
            raise

    async def embed_texts(self, texts: List[str]) -> List[List[float]]:
        """Generate embeddings for a list of texts."""
        if not self.model:
            raise RuntimeError("Embedding model not loaded")

        try:
            # Run in thread pool to avoid blocking
            loop = asyncio.get_event_loop()
            embeddings = await loop.run_in_executor(
                None, lambda: self.model.encode(texts, convert_to_tensor=False)
            )

            # Convert to list of lists
            return embeddings.tolist()

        except Exception as e:
            logger.error("Embedding generation failed", error=str(e))
            raise

    async def embed_text(self, text: str) -> List[float]:
        """Generate embedding for a single text."""
        embeddings = await self.embed_texts([text])
        return embeddings[0]

    async def embed_query(self, query: str) -> List[float]:
        """Generate embedding for a search query."""
        return await self.embed_text(query)

    async def embed_document(
        self, content: str, metadata: Optional[Dict[str, Any]] = None
    ) -> Dict[str, Any]:
        """Generate embedding for a document with metadata."""
        embedding = await self.embed_text(content)

        return {
            "content": content,
            "embedding": embedding,
            "metadata": metadata or {},
            "model": self.model_name,
            "dimension": self.embedding_dim,
        }

    def get_model_info(self) -> Dict[str, Any]:
        """Get model information."""
        return {
            "model_name": self.model_name,
            "embedding_dimension": self.embedding_dim,
            "max_sequence_length": 256,
        }
