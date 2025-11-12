"""
Rate limiting utilities using Redis.
"""

import time
import redis.asyncio as redis
import structlog

logger = structlog.get_logger()


class RateLimiter:
    """Rate limiter using Redis for distributed rate limiting."""

    def __init__(self, redis_client: redis.Redis):
        self.redis = redis_client

        # Rate limits (requests per time window)
        self.limits = {
            "generate": {"requests": 60, "window": 60},  # 60 requests per minute
            "embeddings": {"requests": 100, "window": 60},  # 100 requests per minute
            "retrieve": {"requests": 200, "window": 60},  # 200 requests per minute
            "index": {"requests": 50, "window": 60},  # 50 requests per minute
            "agent": {"requests": 30, "window": 60},  # 30 requests per minute
            "batch_generate": {
                "requests": 10,
                "window": 60,
            },  # 10 batch requests per minute
        }

    async def check_rate_limit(
        self, user_id: str, action: str, multiplier: int = 1
    ) -> bool:
        """Check if user is within rate limits for an action."""
        if action not in self.limits:
            logger.warning("Unknown rate limit action", action=action)
            return True

        limit_config = self.limits[action]
        key = f"rate_limit:{user_id}:{action}"
        current_time = int(time.time())
        window = limit_config["window"]

        try:
            # Use Redis pipeline for atomic operations
            pipe = self.redis.pipeline()

            # Remove expired entries
            pipe.zremrangebyscore(key, 0, current_time - window)

            # Count current requests in window
            pipe.zcard(key)

            # Add current request
            pipe.zadd(key, {str(current_time): current_time})

            # Set expiration
            pipe.expire(key, window)

            results = await pipe.execute()
            current_requests = results[1]

            # Check if within limit
            max_requests = limit_config["requests"] * multiplier
            is_allowed = current_requests < max_requests

            if not is_allowed:
                logger.warning(
                    "Rate limit exceeded",
                    user_id=user_id,
                    action=action,
                    current_requests=current_requests,
                    max_requests=max_requests,
                )

            return is_allowed

        except Exception as e:
            logger.error(
                "Rate limit check failed", error=str(e), user_id=user_id, action=action
            )
            # Allow request if rate limiting fails
            return True

    async def get_rate_limit_info(self, user_id: str, action: str) -> dict:
        """Get current rate limit information for a user and action."""
        if action not in self.limits:
            return {"error": "Unknown action"}

        limit_config = self.limits[action]
        key = f"rate_limit:{user_id}:{action}"
        current_time = int(time.time())
        window = limit_config["window"]

        try:
            # Remove expired entries and count current requests
            await self.redis.zremrangebyscore(key, 0, current_time - window)
            current_requests = await self.redis.zcard(key)

            return {
                "action": action,
                "current_requests": current_requests,
                "max_requests": limit_config["requests"],
                "window_seconds": window,
                "reset_time": current_time + window,
            }

        except Exception as e:
            logger.error("Failed to get rate limit info", error=str(e))
            return {"error": str(e)}

    async def reset_rate_limit(self, user_id: str, action: str) -> bool:
        """Reset rate limit for a user and action."""
        key = f"rate_limit:{user_id}:{action}"

        try:
            await self.redis.delete(key)
            logger.info("Rate limit reset", user_id=user_id, action=action)
            return True
        except Exception as e:
            logger.error("Failed to reset rate limit", error=str(e))
            return False


def rate_limit(requests: int, window: int):
    def decorator(func):
        async def wrapper(*args, **kwargs):
            return await func(*args, **kwargs)

        return wrapper

    return decorator
