"""
RAG (Retrieval-Augmented Generation) system for document retrieval.
Integrates with Supabase and pgvector for vector storage and search.
"""

import uuid
from typing import List, Dict, Any, Optional
import numpy as np
from supabase import create_client, Client
import structlog

from app.utils.config import Settings
from app.models.embeddings import EmbeddingModel

logger = structlog.get_logger()


class RAGSystem:
    """RAG system for document retrieval and augmentation."""

    def __init__(self, settings: Settings, embedding_model: EmbeddingModel):
        self.settings = settings
        self.embedding_model = embedding_model
        self.supabase: Optional[Client] = None
        self.embedding_dim = 384

    async def initialize(self):
        """Initialize the RAG system."""
        if self.settings.supabase_url and self.settings.supabase_service_role_key:
            self.supabase = create_client(
                self.settings.supabase_url, self.settings.supabase_service_role_key
            )
            logger.info("RAG system initialized with Supabase")
        else:
            logger.warning("Supabase not configured, using in-memory storage")
            self._documents = {}  # In-memory fallback

    async def index_document(
        self, content: str, metadata: Dict[str, Any], user_id: str
    ) -> str:
        """Index a document for retrieval."""
        doc_id = str(uuid.uuid4())

        # Generate embedding
        embedding = await self.embedding_model.embed_text(content)

        document_data = {
            "id": doc_id,
            "content": content,
            "embedding": embedding,
            "metadata": metadata,
            "user_id": user_id,
            "created_at": "now()",
        }

        if self.supabase:
            try:
                self.supabase.table("documents").insert(document_data).execute()
                logger.info("Document indexed", doc_id=doc_id, user_id=user_id)
                return doc_id
            except Exception as e:
                logger.error("Failed to index document in Supabase", error=str(e))
                raise
        else:
            # In-memory fallback
            self._documents[doc_id] = document_data
            logger.info("Document indexed in memory", doc_id=doc_id, user_id=user_id)
            return doc_id

    async def retrieve(
        self,
        query: str,
        top_k: int = 5,
        user_id: Optional[str] = None,
        threshold: float = 0.7,
        filters: Optional[Dict[str, Any]] = None,
    ) -> List[Dict[str, Any]]:
        """Retrieve relevant documents for a query."""
        # Generate query embedding
        query_embedding = await self.embedding_model.embed_query(query)

        if self.supabase:
            return await self._retrieve_supabase(
                query_embedding, top_k, user_id, threshold, filters
            )
        else:
            return await self._retrieve_memory(
                query_embedding, top_k, user_id, threshold, filters
            )

    async def _retrieve_supabase(
        self,
        query_embedding: List[float],
        top_k: int,
        user_id: Optional[str],
        threshold: float,
        filters: Optional[Dict[str, Any]] = None,
    ) -> List[Dict[str, Any]]:
        """Retrieve documents from Supabase using pgvector."""
        if self.supabase:
            try:
                # Start with base query
                query = self.supabase.table("documents").select("*")

                # Apply user filter if provided
                if user_id:
                    query = query.eq("user_id", user_id)

                # Apply metadata filters if provided
                if filters:
                    for key, value in filters.items():
                        if key.startswith("metadata."):
                            # Handle nested metadata filters
                            metadata_key = key.replace("metadata.", "")
                            query = query.contains("metadata", {metadata_key: value})
                        else:
                            # Handle direct field filters
                            query = query.eq(key, value)

                # Execute query
                response = query.execute()

                if not response.data:
                    return []

                # Calculate similarities and apply threshold
                documents = []
                for doc in response.data:
                    if doc.get("embedding"):
                        similarity = self._cosine_similarity(
                            query_embedding, doc["embedding"]
                        )
                        if similarity >= threshold:
                            documents.append(
                                {
                                    "id": doc["id"],
                                    "content": doc["content"],
                                    "metadata": doc["metadata"],
                                    "similarity": similarity,
                                    "created_at": doc["created_at"],
                                }
                            )

                # Sort by similarity and return top_k
                documents.sort(key=lambda x: x["similarity"], reverse=True)
                return documents[:top_k]

            except Exception as e:
                logger.error("Failed to retrieve from Supabase", error=str(e))
                return []
        return []

    async def _retrieve_memory(
        self,
        query_embedding: List[float],
        top_k: int,
        user_id: Optional[str],
        threshold: float,
        filters: Optional[Dict[str, Any]] = None,
    ) -> List[Dict[str, Any]]:
        """Retrieve documents from in-memory storage."""
        documents = []

        for doc_id, doc_data in self._documents.items():
            # Apply user filter
            if user_id and doc_data.get("user_id") != user_id:
                continue

            # Apply metadata filters
            if filters:
                skip = False
                for key, value in filters.items():
                    if key.startswith("metadata."):
                        # Handle nested metadata filters
                        metadata_key = key.replace("metadata.", "")
                        if doc_data.get("metadata", {}).get(metadata_key) != value:
                            skip = True
                            break
                    else:
                        # Handle direct field filters
                        if doc_data.get(key) != value:
                            skip = True
                            break
                if skip:
                    continue

            # Calculate similarity if document has embedding
            if doc_data.get("embedding"):
                similarity = self._cosine_similarity(
                    query_embedding, doc_data["embedding"]
                )
                if similarity >= threshold:
                    documents.append(
                        {
                            "id": doc_id,
                            "content": doc_data["content"],
                            "metadata": doc_data["metadata"],
                            "similarity": similarity,
                            "created_at": doc_data.get("created_at", "unknown"),
                        }
                    )

        # Sort by similarity and return top_k
        documents.sort(key=lambda x: x["similarity"], reverse=True)
        return documents[:top_k]

    def _cosine_similarity(self, vec1: List[float], vec2: List[float]) -> float:
        """Calculate cosine similarity between two vectors."""
        np_vec1 = np.array(vec1)
        np_vec2 = np.array(vec2)

        dot_product = np.dot(np_vec1, np_vec2)
        norm1 = np.linalg.norm(np_vec1)
        norm2 = np.linalg.norm(np_vec2)

        if norm1 == 0 or norm2 == 0:
            return 0.0

        return float(dot_product / (norm1 * norm2))

    async def delete_document(self, doc_id: str, user_id: str) -> bool:
        """Delete a document from the index."""
        if self.supabase:
            try:
                self.supabase.table("documents").delete().eq("id", doc_id).eq(
                    "user_id", user_id
                ).execute()
                logger.info("Document deleted", doc_id=doc_id, user_id=user_id)
                return True
            except Exception as e:
                logger.error("Failed to delete document", error=str(e))
                return False
        else:
            # In-memory fallback
            if (
                doc_id in self._documents
                and self._documents[doc_id].get("user_id") == user_id
            ):
                del self._documents[doc_id]
                logger.info(
                    "Document deleted from memory", doc_id=doc_id, user_id=user_id
                )
                return True
            return False

    async def update_document(
        self, doc_id: str, content: str, metadata: Dict[str, Any], user_id: str
    ) -> bool:
        """Update a document in the index."""
        # Generate new embedding
        embedding = await self.embedding_model.embed_text(content)

        update_data = {
            "content": content,
            "embedding": embedding,
            "metadata": metadata,
            "updated_at": "now()",
        }

        if self.supabase:
            try:
                self.supabase.table("documents").update(update_data).eq(
                    "id", doc_id
                ).eq("user_id", user_id).execute()
                logger.info("Document updated", doc_id=doc_id, user_id=user_id)
                return True
            except Exception as e:
                logger.error("Failed to update document", error=str(e))
                return False
        else:
            # In-memory fallback
            if (
                doc_id in self._documents
                and self._documents[doc_id].get("user_id") == user_id
            ):
                self._documents[doc_id].update(update_data)
                logger.info(
                    "Document updated in memory", doc_id=doc_id, user_id=user_id
                )
                return True
            return False

    async def get_document(self, doc_id: str, user_id: str) -> Optional[Dict[str, Any]]:
        """Get a specific document by ID."""
        if self.supabase:
            try:
                result = (
                    self.supabase.table("documents")
                    .select("*")
                    .eq("id", doc_id)
                    .eq("user_id", user_id)
                    .execute()
                )
                if result.data:
                    return result.data[0]
                return None
            except Exception as e:
                logger.error("Failed to get document", error=str(e))
                return None
        else:
            # In-memory fallback
            doc = self._documents.get(doc_id)
            if doc and doc.get("user_id") == user_id:
                return doc
            return None

    async def list_documents(
        self, user_id: str, limit: int = 100
    ) -> List[Dict[str, Any]]:
        """List documents for a user."""
        if self.supabase:
            try:
                result = (
                    self.supabase.table("documents")
                    .select("*")
                    .eq("user_id", user_id)
                    .limit(limit)
                    .execute()
                )
                return result.data or []
            except Exception as e:
                logger.error("Failed to list documents", error=str(e))
                return []
        else:
            # In-memory fallback
            user_docs = [
                {
                    k: v for k, v in doc.items() if k != "embedding"
                }  # Exclude embedding for listing
                for doc in self._documents.values()
                if doc.get("user_id") == user_id
            ]
            return user_docs[:limit]

    def get_system_info(self) -> Dict[str, Any]:
        """Get RAG system information."""
        return {
            "embedding_model": self.embedding_model.model_name,
            "embedding_dimension": self.embedding_dim,
            "storage_backend": "supabase" if self.supabase else "memory",
            "supabase_configured": bool(self.supabase),
        }
