"""
Configuration management for the model service.
"""

from typing import Optional
from pydantic_settings import BaseSettings
from pydantic import Field


class Settings(BaseSettings):
    """Application settings."""

    # Model Configuration
    model_runtime: str = Field(
        default="llama_cpp", description="Model runtime: llama_cpp or hosted"
    )
    model_path: str = Field(
        default="./models/codellama-7b-instruct.gguf", description="Path to GGUF model"
    )
    model_hosted_api_key: Optional[str] = Field(
        default=None, description="API key for hosted model"
    )
    model_hosted_base_url: str = Field(
        default="https://api.openai.com/v1", description="Base URL for hosted model"
    )

    # Database Configuration
    database_url: str = Field(
        default="postgresql://postgres:password@localhost:5432/Promptzy",
        description="Database URL",
    )
    supabase_url: str = Field(default="", description="Supabase URL")
    supabase_anon_key: str = Field(default="", description="Supabase anonymous key")
    supabase_service_role_key: str = Field(
        default="", description="Supabase service role key"
    )

    # Redis Configuration
    redis_url: str = Field(default="redis://localhost:6379", description="Redis URL")
    redis_password: Optional[str] = Field(default=None, description="Redis password")

    # API Configuration
    api_port: int = Field(default=8000, description="API port")
    cors_origin: str = Field(default="http://localhost:3000", description="CORS origin")

    # Rate Limiting
    rate_limit_requests_per_minute: int = Field(
        default=60, description="Requests per minute limit"
    )
    rate_limit_requests_per_hour: int = Field(
        default=1000, description="Requests per hour limit"
    )
    rate_limit_tokens_per_day: int = Field(
        default=100000, description="Tokens per day limit"
    )

    # Security
    jwt_secret: str = Field(default="your-jwt-secret-key", description="JWT secret key")
    encryption_key: str = Field(
        default="your-32-character-encryption-key", description="Encryption key"
    )
    allowed_origins: str = Field(
        default="http://localhost:3000,https://prompt.z.com",
        description="Allowed origins",
    )

    # Monitoring
    log_level: str = Field(default="INFO", description="Log level")
    enable_metrics: bool = Field(default=True, description="Enable metrics collection")
    metrics_port: int = Field(default=9090, description="Metrics port")

    # File Storage
    upload_max_size: int = Field(
        default=10485760, description="Max upload size in bytes"
    )
    storage_path: str = Field(default="./uploads", description="Storage path")

    class Config:
        env_file = ".env"
        env_file_encoding = "utf-8"
        case_sensitive = False


# Global settings instance
settings = Settings()
