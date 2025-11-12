"""
Metrics collection and monitoring utilities.
"""

import time
from typing import Dict, Any, Optional
from prometheus_client import Counter, Histogram, Gauge, Info
import structlog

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

EMBEDDING_COUNT = Counter(
    "embeddings_created_total", "Total embeddings created", ["model", "status"]
)

RAG_RETRIEVAL_COUNT = Counter(
    "rag_retrievals_total", "Total RAG retrievals", ["status"]
)

AGENT_EXECUTION_COUNT = Counter(
    "agent_executions_total", "Total agent executions", ["status"]
)

ACTIVE_CONNECTIONS = Gauge("active_connections", "Number of active connections")

MODEL_INFO = Info("model_info", "Model information")


class MetricsCollector:
    """Metrics collector for the model service."""

    def __init__(self):
        self.start_time = time.time()
        self.request_counts: Dict[str, int] = {}
        self.generation_counts: Dict[str, int] = {}
        self.error_counts: Dict[str, int] = {}

    def record_request(
        self, method: str, endpoint: str, status_code: int, duration: float
    ):
        """Record HTTP request metrics."""
        REQUEST_COUNT.labels(method=method, endpoint=endpoint, status=status_code).inc()

        REQUEST_DURATION.labels(method=method, endpoint=endpoint).observe(duration)

        # Update internal counters
        key = f"{method}:{endpoint}"
        self.request_counts[key] = self.request_counts.get(key, 0) + 1

    def record_generation(
        self,
        model: str,
        status: str,
        duration: float,
        tokens_generated: Optional[int] = None,
    ):
        """Record LLM generation metrics."""
        GENERATION_COUNT.labels(model=model, status=status).inc()
        GENERATION_DURATION.labels(model=model).observe(duration)

        # Update internal counters
        key = f"{model}:{status}"
        self.generation_counts[key] = self.generation_counts.get(key, 0) + 1

    def record_embedding(self, model: str, status: str, text_count: int):
        """Record embedding creation metrics."""
        EMBEDDING_COUNT.labels(model=model, status=status).inc()

    def record_rag_retrieval(self, status: str, documents_retrieved: int):
        """Record RAG retrieval metrics."""
        RAG_RETRIEVAL_COUNT.labels(status=status).inc()

    def record_agent_execution(self, status: str, tools_used: int):
        """Record agent execution metrics."""
        AGENT_EXECUTION_COUNT.labels(status=status).inc()

    def set_active_connections(self, count: int):
        """Set the number of active connections."""
        ACTIVE_CONNECTIONS.set(count)

    def set_model_info(self, info: Dict[str, str]):
        """Set model information."""
        MODEL_INFO.info(info)

    def get_stats(self) -> Dict[str, Any]:
        """Get current statistics."""
        uptime = time.time() - self.start_time

        return {
            "uptime_seconds": uptime,
            "uptime_human": self._format_duration(uptime),
            "request_counts": self.request_counts,
            "generation_counts": self.generation_counts,
            "error_counts": self.error_counts,
            "total_requests": sum(self.request_counts.values()),
            "total_generations": sum(self.generation_counts.values()),
            "total_errors": sum(self.error_counts.values()),
        }

    def _format_duration(self, seconds: float) -> str:
        """Format duration in human-readable format."""
        if seconds < 60:
            return f"{seconds:.1f}s"
        elif seconds < 3600:
            return f"{seconds/60:.1f}m"
        else:
            return f"{seconds/3600:.1f}h"

    def record_error(self, error_type: str, error_message: str):
        """Record an error."""
        self.error_counts[error_type] = self.error_counts.get(error_type, 0) + 1
        logger.error(
            "Error recorded", error_type=error_type, error_message=error_message
        )
