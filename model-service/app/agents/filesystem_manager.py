"""
File system security manager for sandbox environments
Handles file system restrictions, access controls, and monitoring
"""

import logging
import os
import stat
import shutil
import tempfile
from typing import Dict, List, Set, Optional
from pathlib import Path
from dataclasses import dataclass
import aiofiles
import aiofiles.os
import magic  # For MIME type detection
import hashlib

logger = logging.getLogger(__name__)

@dataclass
class FileSystemPolicy:
    """File system security policy configuration"""
    max_files: int = 100
    max_file_size: int = 10 * 1024 * 1024  # 10MB
    max_total_size: int = 100 * 1024 * 1024  # 100MB
    allowed_extensions: Set[str] = None
    allowed_mime_types: Set[str] = None
    readonly_paths: Set[str] = None
    mountpoints: Dict[str, str] = None  # target -> source
    enable_logging: bool = True

    def __post_init__(self):
        # Set default allowed extensions if none provided
        if self.allowed_extensions is None:
            self.allowed_extensions = {
                '.js', '.jsx', '.ts', '.tsx', '.json', '.html', '.css',
                '.py', '.txt', '.md', '.yaml', '.yml', '.env'
            }

        # Set default allowed MIME types if none provided
        if self.allowed_mime_types is None:
            self.allowed_mime_types = {
                'text/plain', 'text/html', 'text/css', 'text/javascript',
                'application/json', 'application/x-yaml',
                'application/javascript', 'application/typescript'
            }

        # Set default readonly paths if none provided
        if self.readonly_paths is None:
            self.readonly_paths = {
                '/app/node_modules',
                '/app/package-lock.json',
                '/app/yarn.lock'
            }

        # Set default mountpoints if none provided
        if self.mountpoints is None:
            self.mountpoints = {
                '/app': None,  # Will be set during sandbox creation
                '/tmp': 'tmpfs'
            }


class FileSystemManager:
    """Manages file system security for sandbox environments"""

    def __init__(self):
        self.sandboxes: Dict[str, Dict] = {}
        self.policies: Dict[str, FileSystemPolicy] = {}

    async def initialize_sandbox(
        self, sandbox_id: str, policy: FileSystemPolicy
    ) -> Dict[str, str]:
        """Initialize sandbox file system with security policy"""
        try:
            # Create sandbox root directory
            root_dir = Path(tempfile.mkdtemp(prefix=f"sandbox_{sandbox_id}_"))
            app_dir = root_dir / "app"
            app_dir.mkdir(exist_ok=True)

            # Update policy with actual app directory
            policy.mountpoints['/app'] = str(app_dir)

            # Store sandbox info
            self.sandboxes[sandbox_id] = {
                "root_dir": str(root_dir),
                "app_dir": str(app_dir),
                "files": set(),
                "total_size": 0,
                "created_at": datetime.utcnow()
            }
            self.policies[sandbox_id] = policy

            # Return mountpoints for container creation
            return policy.mountpoints

        except Exception as e:
            logger.error(f"Failed to initialize sandbox file system {sandbox_id}: {str(e)}")
            await self.cleanup_sandbox(sandbox_id)
            raise

    async def validate_file(
        self, sandbox_id: str, file_path: str, content: bytes
    ) -> bool:
        """Validate file against security policy"""
        if sandbox_id not in self.policies:
            raise ValueError(f"No policy found for sandbox {sandbox_id}")

        policy = self.policies[sandbox_id]
        sandbox_info = self.sandboxes[sandbox_id]

        try:
            # Normalize and validate path
            path = Path(file_path)
            if ".." in str(path.resolve()):
                raise ValueError(f"Path traversal attempt detected: {file_path}")

            # Check if path is in readonly location
            for readonly_path in policy.readonly_paths:
                if str(path).startswith(readonly_path):
                    raise ValueError(f"Attempted write to readonly path: {file_path}")

            # Check file extension
            if path.suffix not in policy.allowed_extensions:
                raise ValueError(f"File extension not allowed: {path.suffix}")

            # Check MIME type
            mime_type = magic.from_buffer(content, mime=True)
            if mime_type not in policy.allowed_mime_types:
                raise ValueError(f"File type not allowed: {mime_type}")

            # Check file size
            file_size = len(content)
            if file_size > policy.max_file_size:
                raise ValueError(
                    f"File size exceeds limit: {file_size} > {policy.max_file_size}"
                )

            # Check total size
            new_total = sandbox_info["total_size"] + file_size
            if new_total > policy.max_total_size:
                raise ValueError(
                    f"Total size would exceed limit: {new_total} > {policy.max_total_size}"
                )

            # Check file count
            if len(sandbox_info["files"]) >= policy.max_files:
                raise ValueError(
                    f"File count would exceed limit: {len(sandbox_info['files'])} >= {policy.max_files}"
                )

            return True

        except ValueError as e:
            logger.warning(f"File validation failed for {file_path}: {str(e)}")
            raise
        except Exception as e:
            logger.error(f"Error validating file {file_path}: {str(e)}")
            raise

    async def write_file(
        self, sandbox_id: str, file_path: str, content: bytes
    ) -> str:
        """Write file to sandbox with security checks"""
        if sandbox_id not in self.sandboxes:
            raise ValueError(f"Sandbox {sandbox_id} not found")

        sandbox_info = self.sandboxes[sandbox_id]
        abs_path = Path(sandbox_info["app_dir"]) / file_path

        try:
            # Validate file
            await self.validate_file(sandbox_id, file_path, content)

            # Create directory if needed
            abs_path.parent.mkdir(parents=True, exist_ok=True)

            # Write file with restricted permissions
            async with aiofiles.open(abs_path, 'wb') as f:
                await f.write(content)

            # Set file permissions (read-only for others)
            os.chmod(abs_path, stat.S_IRUSR | stat.S_IWUSR | stat.S_IRGRP | stat.S_IROTH)

            # Update tracking
            sandbox_info["files"].add(str(abs_path))
            sandbox_info["total_size"] += len(content)

            # Calculate file hash for integrity checking
            file_hash = hashlib.sha256(content).hexdigest()

            if self.policies[sandbox_id].enable_logging:
                logger.info(
                    f"Wrote file {file_path} to sandbox {sandbox_id} "
                    f"(size: {len(content)}, hash: {file_hash})"
                )

            return file_hash

        except Exception as e:
            logger.error(f"Failed to write file {file_path}: {str(e)}")
            raise

    async def read_file(
        self, sandbox_id: str, file_path: str
    ) -> Optional[bytes]:
        """Read file from sandbox with security checks"""
        if sandbox_id not in self.sandboxes:
            raise ValueError(f"Sandbox {sandbox_id} not found")

        sandbox_info = self.sandboxes[sandbox_id]
        abs_path = Path(sandbox_info["app_dir"]) / file_path

        try:
            # Validate path
            if ".." in str(abs_path.resolve()):
                raise ValueError(f"Path traversal attempt detected: {file_path}")

            if not abs_path.exists():
                return None

            # Read file
            async with aiofiles.open(abs_path, 'rb') as f:
                content = await f.read()

            if self.policies[sandbox_id].enable_logging:
                logger.info(f"Read file {file_path} from sandbox {sandbox_id}")

            return content

        except Exception as e:
            logger.error(f"Failed to read file {file_path}: {str(e)}")
            raise

    async def delete_file(self, sandbox_id: str, file_path: str):
        """Delete file from sandbox with security checks"""
        if sandbox_id not in self.sandboxes:
            raise ValueError(f"Sandbox {sandbox_id} not found")

        sandbox_info = self.sandboxes[sandbox_id]
        abs_path = Path(sandbox_info["app_dir"]) / file_path

        try:
            # Validate path
            if ".." in str(abs_path.resolve()):
                raise ValueError(f"Path traversal attempt detected: {file_path}")

            # Check if path is in readonly location
            policy = self.policies[sandbox_id]
            for readonly_path in policy.readonly_paths:
                if str(abs_path).startswith(readonly_path):
                    raise ValueError(f"Attempted deletion in readonly path: {file_path}")

            if abs_path.exists():
                file_size = abs_path.stat().st_size
                abs_path.unlink()

                # Update tracking
                sandbox_info["files"].remove(str(abs_path))
                sandbox_info["total_size"] -= file_size

                if policy.enable_logging:
                    logger.info(f"Deleted file {file_path} from sandbox {sandbox_id}")

        except Exception as e:
            logger.error(f"Failed to delete file {file_path}: {str(e)}")
            raise

    async def cleanup_sandbox(self, sandbox_id: str):
        """Clean up sandbox file system"""
        if sandbox_id not in self.sandboxes:
            return

        sandbox_info = self.sandboxes[sandbox_id]

        try:
            # Remove sandbox directory
            root_dir = sandbox_info["root_dir"]
            if os.path.exists(root_dir):
                shutil.rmtree(root_dir, ignore_errors=True)

            # Remove from tracking
            del self.sandboxes[sandbox_id]
            self.policies.pop(sandbox_id, None)

            logger.info(f"Cleaned up file system for sandbox {sandbox_id}")

        except Exception as e:
            logger.error(f"Failed to clean up sandbox file system: {str(e)}")
            # Ensure sandbox is removed from tracking even if cleanup fails
            self.sandboxes.pop(sandbox_id, None)
            self.policies.pop(sandbox_id, None)