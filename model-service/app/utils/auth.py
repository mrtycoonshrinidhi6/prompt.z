"""
Authentication utilities for the model service.
"""

import os
from typing import Optional
from fastapi import Depends, Header
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials, OAuth2PasswordBearer
import structlog

logger = structlog.get_logger()

# Security scheme
security = HTTPBearer(auto_error=False)
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="token")


async def verify_api_key(
    authorization: Optional[str] = Header(None),
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(security),
) -> str:
    """Verify API key from header or bearer token."""

    # Check for API key in environment (for development)
    dev_api_key = os.getenv("DEV_API_KEY")
    if dev_api_key:
        return dev_api_key

    # Check Authorization header
    if authorization:
        if authorization.startswith("Bearer "):
            api_key = authorization[7:]
        else:
            api_key = authorization

        # In production, you would validate against a database
        # For now, we'll accept any non-empty key
        if api_key:
            return api_key

    # Check bearer token
    if credentials and credentials.credentials:
        return credentials.credentials

    # For development, allow requests without authentication
    logger.warning("No API key provided, allowing request (development mode)")
    return "anonymous"


async def verify_user_permissions(user_id: str, required_permission: str) -> bool:
    """Verify user has required permission."""
    # In production, check against user permissions in database
    # For now, allow all authenticated users
    return user_id != "anonymous"


def get_current_user(token: str = Depends(oauth2_scheme)):
    # In a real application, you would decode the token and get the user
    return {"user_id": "test_user"}
