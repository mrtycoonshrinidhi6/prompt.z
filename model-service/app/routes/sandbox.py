"""
Sandbox API routes with enhanced security features
Handles request validation, rate limiting, and security headers
"""

import logging
from typing import Dict, Any, Optional
from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from pydantic import BaseModel, Field, validator
import validators
from .sandbox_executor import SandboxExecutor
from .auth import get_current_user
from ..utils.rate_limiter import rate_limit

logger = logging.getLogger(__name__)
router = APIRouter()
security = HTTPBearer()

# Request Models
class SandboxResourceLimits(BaseModel):
    """Resource limits for sandbox creation"""
    cpu: str = Field("0.5", regex=r"^\d+(\.\d+)?$")
    memory: str = Field("512m", regex=r"^\d+[kmg]$")
    disk: str = Field("1g", regex=r"^\d+[kmg]$")
    timeout: int = Field(300, ge=60, le=3600)

    @validator("memory", "disk")
    def validate_size(cls, v: str) -> str:
        """Validate size format"""
        if not v[:-1].isdigit():
            raise ValueError("Invalid size format")
        if v[-1] not in "kmg":
            raise ValueError("Invalid size unit")
        return v

class SandboxConfig(BaseModel):
    """Configuration for sandbox creation"""
    sandbox_type: str = Field("docker", regex=r"^(docker|webcontainer)$")
    project_type: str = Field("mern", regex=r"^[a-zA-Z0-9_-]+$")
    resources: SandboxResourceLimits
    network_enabled: bool = False
    file_system_enabled: bool = True
    allowed_ports: list[int] = Field(default_factory=lambda: [3000, 8080])
    
    @validator("allowed_ports")
    def validate_ports(cls, v: list[int]) -> list[int]:
        """Validate port numbers"""
        for port in v:
            if not (1024 <= port <= 65535):
                raise ValueError(f"Invalid port number: {port}")
        return v

class SandboxCommandRequest(BaseModel):
    """Request model for sandbox command execution"""
    command: str = Field(..., min_length=1, max_length=1024)
    working_dir: str = Field("/app", regex=r"^/[a-zA-Z0-9/_-]+$")
    
    @validator("command")
    def validate_command(cls, v: str) -> str:
        """Validate command for security"""
        dangerous_patterns = [
            "|", "&", ";", "`",  # Command chaining
            ">(", "<(",  # Process substitution
            "$(",  # Command substitution
            "/etc/", "/var/", "/dev/",  # System directories
            "sudo", "su",  # Privilege escalation
            "..", "~",  # Directory traversal
        ]
        for pattern in dangerous_patterns:
            if pattern in v:
                raise ValueError(f"Invalid command pattern: {pattern}")
        return v

# Response Models
class SandboxCreationResponse(BaseModel):
    """Response model for sandbox creation"""
    sandbox_id: str
    status: str
    type: str
    project_type: str
    created_at: datetime
    endpoint: Optional[str]

class SandboxExecutionResponse(BaseModel):
    """Response model for sandbox execution"""
    success: bool
    output: str
    error: Optional[str]
    exit_code: int
    execution_time: float
    memory_used: int
    files_created: list[str]
    logs: list[str]

class SandboxStatusResponse(BaseModel):
    """Response model for sandbox status"""
    sandbox_id: str
    status: str
    uptime: float
    resource_usage: Dict[str, Any]
    security_info: Dict[str, Any]

# Security Headers
security_headers = {
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "X-XSS-Protection": "1; mode=block",
    "Content-Security-Policy": "default-src 'self'",
    "Strict-Transport-Security": "max-age=31536000; includeSubDomains",
    "Cache-Control": "no-store, max-age=0",
}

# API Routes
@router.post("/sandbox/create", response_model=SandboxCreationResponse)
@rate_limit(requests=10, window=300)  # 10 requests per 5 minutes
async def create_sandbox(
    request: Request,
    config: SandboxConfig,
    current_user: dict = Depends(get_current_user),
    sandbox_executor: SandboxExecutor = Depends(lambda: SandboxExecutor())
):
    """Create a sandbox environment with security controls"""
    try:
        # Add security headers
        for header, value in security_headers.items():
            request.headers[header] = value

        # Create sandbox with validated config
        sandbox_id = await sandbox_executor.create_sandbox(
            project_files={},  # Add project files validation
            project_type=config.project_type,
            sandbox_type=config.sandbox_type
        )

        return {
            "sandbox_id": sandbox_id,
            "status": "created",
            "type": config.sandbox_type,
            "project_type": config.project_type,
            "created_at": datetime.utcnow().isoformat(),
            "endpoint": f"https://sandbox-{sandbox_id}.prompt.z"
        }

    except Exception as e:
        logger.error(f"Sandbox creation failed: {str(e)}")
        raise HTTPException(
            status_code=500,
            detail={
                "error": "Sandbox creation failed",
                "message": str(e)
            }
        )

@router.post("/sandbox/{sandbox_id}/execute", response_model=SandboxExecutionResponse)
@rate_limit(requests=20, window=300)  # 20 requests per 5 minutes
async def execute_in_sandbox(
    request: Request,
    sandbox_id: str,
    cmd_request: SandboxCommandRequest,
    current_user: dict = Depends(get_current_user),
    sandbox_executor: SandboxExecutor = Depends(lambda: SandboxExecutor())
):
    """Execute command in sandbox with security controls"""
    try:
        # Add security headers
        for header, value in security_headers.items():
            request.headers[header] = value

        result = await sandbox_executor.execute_code(
            sandbox_id,
            cmd_request.command,
            cmd_request.working_dir
        )

        return result

    except Exception as e:
        logger.error(f"Command execution failed in sandbox {sandbox_id}: {str(e)}")
        raise HTTPException(
            status_code=500,
            detail={
                "error": "Command execution failed",
                "message": str(e)
            }
        )

@router.get("/sandbox/{sandbox_id}/status", response_model=SandboxStatusResponse)
@rate_limit(requests=30, window=300)  # 30 requests per 5 minutes
async def get_sandbox_status(
    request: Request,
    sandbox_id: str,
    current_user: dict = Depends(get_current_user),
    sandbox_executor: SandboxExecutor = Depends(lambda: SandboxExecutor())
):
    """Get sandbox status with security controls"""
    try:
        # Add security headers
        for header, value in security_headers.items():
            request.headers[header] = value

        status = await sandbox_executor.get_sandbox_status(sandbox_id)
        return status

    except Exception as e:
        logger.error(f"Failed to get sandbox status: {str(e)}")
        raise HTTPException(
            status_code=500,
            detail={
                "error": "Status retrieval failed",
                "message": str(e)
            }
        )

@router.delete("/sandbox/{sandbox_id}")
@rate_limit(requests=10, window=300)  # 10 requests per 5 minutes
async def delete_sandbox(
    request: Request,
    sandbox_id: str,
    current_user: dict = Depends(get_current_user),
    sandbox_executor: SandboxExecutor = Depends(lambda: SandboxExecutor())
):
    """Delete sandbox with security controls"""
    try:
        # Add security headers
        for header, value in security_headers.items():
            request.headers[header] = value

        await sandbox_executor.cleanup_sandbox(sandbox_id)
        return {"message": f"Sandbox {sandbox_id} deleted successfully"}

    except Exception as e:
        logger.error(f"Failed to delete sandbox: {str(e)}")
        raise HTTPException(
            status_code=500,
            detail={
                "error": "Sandbox deletion failed",
                "message": str(e)
            }
        )