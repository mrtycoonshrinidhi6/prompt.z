"""
Sandboxed Execution System
Provides secure code execution and testing environments
"""

import logging
import tempfile
import shutil
import docker
import uuid
from typing import Dict, List, Any, Optional
from dataclasses import dataclass
from datetime import datetime, timedelta
import aiofiles
from pathlib import Path

logger = logging.getLogger(__name__)


@dataclass
class SandboxConfig:
    """Configuration for sandbox execution with strict security settings"""

    # Resource limits
    max_memory: str = "512m"
    max_cpu: str = "0.5"
    memory_swap: str = "512m"  # Disable swap
    pids_limit: int = 50  # Limit number of processes
    blkio_weight: int = 500  # I/O weight (10-1000)
    timeout_seconds: int = 300

    # Network security
    network_enabled: bool = False
    allowed_ports: List[int] = field(default_factory=lambda: [3000, 8080])
    dns_servers: List[str] = field(default_factory=lambda: ["8.8.8.8", "8.8.4.4"])

    # File system security
    allow_file_system: bool = True
    max_files: int = 100
    max_file_size: int = 10 * 1024 * 1024  # 10MB
    allowed_paths: List[str] = field(default_factory=lambda: ["/app", "/tmp"])
    readonly_paths: List[str] = field(default_factory=lambda: ["/app/node_modules"])

    # Security policies
    enable_seccomp: bool = True
    enable_apparmor: bool = True
    privileged: bool = False
    cap_drop: List[str] = field(default_factory=lambda: [
        "ALL"  # Drop all capabilities by default
    ])
    cap_add: List[str] = field(default_factory=lambda: [
        "NET_BIND_SERVICE"  # Allow binding to ports > 1024
    ])


@dataclass
class ExecutionResult:
    """Result of code execution"""

    success: bool
    output: str
    error: Optional[str]
    exit_code: int
    execution_time: float
    memory_used: int
    files_created: List[str]
    logs: List[str]


class DockerSandbox:
    """Docker-based sandbox for code execution"""

    def __init__(self, config: SandboxConfig):
        """Initialize Docker sandbox with security configuration"""
        self.config = config
        self.client = docker.from_env()
        self.active_containers: Dict[str, Any] = {}
        
        # Initialize security managers
        self.network_manager = NetworkManager()
        self.filesystem_manager = FileSystemManager()
        self.process_manager = ProcessManager()
        self.cleanup_manager = CleanupManager(self)

        # Start cleanup manager
        asyncio.create_task(self.cleanup_manager.start())
        
    def _load_seccomp_policy(self) -> Dict[str, Any]:
        """Load seccomp security policy"""
        return {
            "defaultAction": "SCMP_ACT_ERRNO",
            "architectures": ["SCMP_ARCH_X86_64", "SCMP_ARCH_X86", "SCMP_ARCH_AARCH64"],
            "syscalls": [
                {
                    "names": [
                        "accept4", "access", "arch_prctl", "bind", "brk", "chdir",
                        "chmod", "chown", "close", "connect", "dup2", "execve",
                        "exit_group", "faccessat", "fchdir", "fchmod", "fchmodat",
                        "fchown", "fchownat", "fcntl", "fdatasync", "flock", "fstat",
                        "fstatfs", "fsync", "ftruncate", "futex", "getcwd", "getdents64",
                        "getegid", "geteuid", "getgid", "getpeername", "getpgrp",
                        "getpid", "getppid", "getpriority", "getrandom", "getresgid",
                        "getresuid", "getsockname", "getsockopt", "gettid", "gettimeofday",
                        "getuid", "ioctl", "listen", "lseek", "mkdir", "mmap", "mount",
                        "mprotect", "munmap", "nanosleep", "newfstatat", "open",
                        "openat", "pipe2", "poll", "prctl", "pread64", "prlimit64",
                        "pselect6", "pwrite64", "read", "readlink", "readlinkat",
                        "recvfrom", "recvmsg", "rename", "rmdir", "rt_sigaction",
                        "rt_sigprocmask", "rt_sigqueueinfo", "rt_sigreturn",
                        "rt_sigsuspend", "sendmsg", "sendto", "set_robust_list",
                        "set_tid_address", "setgid", "setgroups", "setitimer",
                        "setpgid", "setresgid", "setresuid", "setsid", "setsockopt",
                        "setuid", "shmat", "shmctl", "shmdt", "shmget", "shutdown",
                        "socket", "socketpair", "stat", "statfs", "symlink",
                        "symlinkat", "sync", "sysinfo", "umask", "uname", "unlink",
                        "unlinkat", "wait4", "write", "writev"
                    ],
                    "action": "SCMP_ACT_ALLOW"
                }
            ]
        }

    async def create_sandbox(
        self, project_files: Dict[str, str], project_type: str = "mern"
    ) -> str:
        """Create a new sandbox environment"""

        sandbox_id = str(uuid.uuid4())

        try:
            # Create temporary directory for project files
            temp_dir = tempfile.mkdtemp(prefix=f"sandbox_{sandbox_id}_")

            # Write project files to temporary directory
            await self._write_project_files(temp_dir, project_files)

            # Create Dockerfile based on project type
            dockerfile_content = self._generate_dockerfile(project_type)
            dockerfile_path = Path(temp_dir) / "Dockerfile"
            async with aiofiles.open(dockerfile_path, "w") as f:
                await f.write(dockerfile_content)

            # Initialize file system with security policy
            fs_policy = FileSystemPolicy(
                max_files=self.config.max_files,
                max_file_size=self.config.max_file_size,
                max_total_size=self.config.max_file_size * 10,  # 10x single file limit
                allowed_extensions={
                    '.js', '.jsx', '.ts', '.tsx', '.json', '.html', '.css',
                    '.py', '.txt', '.md', '.yaml', '.yml', '.env'
                },
                allowed_mime_types={
                    'text/plain', 'text/html', 'text/css', 'text/javascript',
                    'application/json', 'application/x-yaml',
                    'application/javascript', 'application/typescript'
                },
                readonly_paths=self.config.readonly_paths,
                enable_logging=True
            )
            
            mountpoints = await self.filesystem_manager.initialize_sandbox(sandbox_id, fs_policy)
            
            # Write project files securely
            for file_path, content in project_files.items():
                await self.filesystem_manager.write_file(
                    sandbox_id,
                    file_path,
                    content.encode('utf-8')
                )

            # Build Docker image with security options
            image_tag = f"promptzy-sandbox-{sandbox_id}"
            image, build_logs = self.client.images.build(
                path=temp_dir,
                tag=image_tag,
                rm=True,
                forcerm=True,
                buildargs={
                    "USER": "sandbox",
                    "UID": "10000",
                    "GID": "10000"
                }
            )

            # Create security-enhanced mount points
            mounts = [
                docker.types.Mount(
                    target="/app",
                    source=temp_dir,
                    type="bind",
                    read_only=True
                ),
                docker.types.Mount(
                    target="/tmp",
                    source=None,
                    type="tmpfs",
                    tmpfs_size=52428800  # 50MB tmpfs
                )
            ]

            # Set up network if enabled
            network_id = None
            if self.config.network_enabled:
                network_policy = NetworkPolicy(
                    allow_outbound=True,
                    allowed_ports=self.config.allowed_ports,
                    allowed_hosts=[],  # Restrict outbound connections
                    allowed_subnets=[],  # Restrict outbound connections
                    max_bandwidth="10mbps",
                    rate_limit=True,
                    enable_logging=True
                )
                network_id = await self.network_manager.create_network(sandbox_id, network_policy)

            # Create process isolation policy
            process_policy = self.process_manager.create_isolation_policy(sandbox_id)
            security_opts = self.process_manager.get_container_security_opts(sandbox_id)

            # Create container with enhanced security options
            container = self.client.containers.create(
                image=image,
                name=f"sandbox-{sandbox_id}",
                mounts=mounts,
                mem_limit=self.config.max_memory,
                memswap_limit=self.config.memory_swap,
                cpu_quota=int(float(self.config.max_cpu) * 100000),
                pids_limit=security_opts["pids_limit"],
                blkio_weight=self.config.blkio_weight,
                network_mode="none" if not self.config.network_enabled else "default",
                dns=self.config.dns_servers if self.config.network_enabled else None,
                security_opt=[
                    f"seccomp={json.dumps(security_opts['seccomp'])}" if process_policy.enable_seccomp else None,
                    f"apparmor={security_opts['apparmor_profile']}" if process_policy.enable_apparmor else None,
                    "no-new-privileges=true"
                ],
                cap_drop=security_opts["cap_drop"],
                cap_add=security_opts["cap_add"],
                privileged=False,  # Never allow privileged mode
                read_only=True,
                auto_remove=True,
                detach=True,
                userns_mode=security_opts["userns_mode"],
                pid_mode=security_opts["pid_mode"],
                ipc_mode=security_opts["ipc_mode"],
                uts_mode=security_opts["uts_mode"],
                cgroupns_mode=security_opts["cgroupns_mode"],
                ulimits=security_opts["ulimits"]
            )

            # Connect container to network if enabled
            if network_id:
                await self.network_manager.connect_container(sandbox_id, container.id)

            # Store sandbox info with enhanced monitoring
            self.active_containers[sandbox_id] = {
                "container": container,
                "image": image,
                "temp_dir": temp_dir,
                "created_at": datetime.utcnow(),
                "status": "ready",
                "resource_usage": {
                    "memory": 0,
                    "cpu": 0,
                    "io": 0,
                    "files_created": 0
                },
                "security_info": {
                    "seccomp": self.config.enable_seccomp,
                    "apparmor": self.config.enable_apparmor,
                    "network": self.config.network_enabled,
                    "readonly_paths": self.config.readonly_paths.copy()
                }
            }

            # Register with cleanup manager
            cleanup_policy = CleanupPolicy(
                max_lifetime=3600,  # 1 hour
                idle_timeout=900,  # 15 minutes
                check_interval=60,  # 1 minute
                grace_period=30,  # 30 seconds
                zombie_process_timeout=5,  # 5 seconds
                enable_logging=True,
                cleanup_events={
                    "expired", "idle", "error", "resource_limit", "manual"
                }
            )
            self.cleanup_manager.register_sandbox(sandbox_id, cleanup_policy)

            logger.info(f"Created sandbox {sandbox_id} with image {image_tag}")
            return sandbox_id

        except Exception as e:
            logger.error(f"Failed to create sandbox {sandbox_id}: {str(e)}")
            # Cleanup on failure
            if sandbox_id in self.active_containers:
                await self.cleanup_sandbox(sandbox_id)
            raise

    async def execute_code(
        self, sandbox_id: str, command: str, working_dir: str = "/app"
    ) -> ExecutionResult:
        """Execute code in the sandbox"""

        if sandbox_id not in self.active_containers:
            raise ValueError(f"Sandbox {sandbox_id} not found")

        sandbox_info = self.active_containers[sandbox_id]
        start_time = datetime.utcnow()

        try:
            # Validate command
            if not self._validate_command(command):
                raise ValueError("Invalid or potentially dangerous command")

            container = sandbox_info["container"]

            # Update container security settings
            if not self.config.network_enabled and "network" in container.attrs["HostConfig"]:
                container.update(network_mode="none")

            # Run command with enhanced monitoring
            # Update activity timestamp
            self.cleanup_manager.update_activity(sandbox_id)

            exec_id = container.exec_run(
                cmd=command,
                workdir=working_dir,
                privileged=False,
                user="sandbox",
                environment={
                    "PATH": "/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin",
                    "NODE_ENV": "production",
                    "SANDBOX_ID": sandbox_id
                },
                detach=True,
                stdout=True,
                stderr=True
            )

            # Wait for execution with timeout
            try:
                result = container.wait(timeout=self.config.timeout_seconds)
                exit_code = result["StatusCode"]

                # Get output
                output = container.logs(stdout=True, stderr=False).decode("utf-8")
                error = container.logs(stdout=False, stderr=True).decode("utf-8")

                execution_time = (datetime.utcnow() - start_time).total_seconds()

                # Get memory usage
                stats = container.stats(stream=False)
                memory_used = stats.get("memory_stats", {}).get("usage", 0)

                return ExecutionResult(
                    success=exit_code == 0,
                    output=output,
                    error=error if error else None,
                    exit_code=exit_code,
                    execution_time=execution_time,
                    memory_used=memory_used,
                    files_created=[],
                    logs=[output, error],
                )

            except Exception:
                container.kill()
                raise

        except Exception as e:
            logger.error(f"Failed to execute code in sandbox {sandbox_id}: {str(e)}")
            return ExecutionResult(
                success=False,
                output="",
                error=str(e),
                exit_code=1,
                execution_time=(datetime.utcnow() - start_time).total_seconds(),
                memory_used=0,
                files_created=[],
                logs=[str(e)],
            )

    async def run_project(
        self, sandbox_id: str, project_type: str = "mern"
    ) -> ExecutionResult:
        """Run the complete project in sandbox"""

        if project_type == "mern":
            # Install dependencies and start the project
            install_result = await self.execute_code(
                sandbox_id, "npm install && npm run build"
            )

            if not install_result.success:
                return install_result

            # Start the project
            start_result = await self.execute_code(
                sandbox_id,
                "npm start",
            )

            return start_result

        elif project_type == "react":
            install_result = await self.execute_code(
                sandbox_id, "npm install && npm run build"
            )

            if not install_result.success:
                return install_result

            return await self.execute_code(sandbox_id, "npm start")

        else:
            return ExecutionResult(
                success=False,
                output="",
                error=f"Unsupported project type: {project_type}",
                exit_code=1,
                execution_time=0,
                memory_used=0,
                files_created=[],
                logs=[],
            )

    async def _validate_project_files(self, project_files: Dict[str, str]) -> int:
        """Validate project files for security and size limits"""
        total_size = 0
        file_count = 0

        for path, content in project_files.items():
            # Check path traversal
            if ".." in path or path.startswith("/"):
                raise ValueError(f"Invalid file path: {path}")

            # Check file count
            file_count += 1
            if file_count > self.config.max_files:
                raise ValueError(f"Too many files: {file_count} > {self.config.max_files}")

            # Check file size
            size = len(content.encode('utf-8'))
            total_size += size
            if size > self.config.max_file_size:
                raise ValueError(f"File too large: {path} ({size} > {self.config.max_file_size})")

            # Check file extension
            if path.endswith((".exe", ".dll", ".so", ".dylib", ".sh", ".bash")):
                raise ValueError(f"Forbidden file type: {path}")

        return total_size

    def _validate_command(self, command: str) -> bool:
        """Validate command for security"""
        # Split command into parts
        if isinstance(command, str):
            parts = command.split()
        else:
            parts = command

        # List of allowed commands
        allowed_commands = {
            "node", "npm", "python", "pip", "yarn",
            "ls", "cat", "head", "tail", "grep",
            "mkdir", "rm", "cp", "mv", "touch"
        }

        # Check if base command is allowed
        base_cmd = parts[0].lower()
        if base_cmd not in allowed_commands:
            return False

        # Check for dangerous patterns
        dangerous_patterns = [
            "|", "&", ";", "`",  # Command chaining
            ">(", "<(",  # Process substitution
            "$(",  # Command substitution
            "/etc/", "/var/", "/dev/",  # System directories
            "sudo", "su",  # Privilege escalation
            "..", "~",  # Directory traversal
        ]

        command_str = " ".join(str(part) for part in parts)
        return not any(pattern in command_str for pattern in dangerous_patterns)

    def _monitor_resource_usage(self, sandbox_id: str) -> Dict[str, Any]:
        """Monitor container resource usage"""
        if sandbox_id not in self.active_containers:
            return {}

        container = self.active_containers[sandbox_id]["container"]
        stats = container.stats(stream=False)

        return {
            "memory": stats.get("memory_stats", {}).get("usage", 0),
            "cpu": stats.get("cpu_stats", {}).get("cpu_usage", {}).get("total_usage", 0),
            "io": {
                "read": stats.get("blkio_stats", {}).get("io_service_bytes_recursive", [{}])[0].get("value", 0),
                "write": stats.get("blkio_stats", {}).get("io_service_bytes_recursive", [{}])[1].get("value", 0)
            },
            "network": {
                "rx_bytes": stats.get("networks", {}).get("eth0", {}).get("rx_bytes", 0),
                "tx_bytes": stats.get("networks", {}).get("eth0", {}).get("tx_bytes", 0)
            } if self.config.network_enabled else None
        }

    async def cleanup_sandbox(self, sandbox_id: str):
        """Clean up sandbox resources securely"""
        if sandbox_id not in self.active_containers:
            return

        sandbox_info = self.active_containers[sandbox_id]

        try:
            # Disconnect from network if enabled
            if self.config.network_enabled and "container" in sandbox_info:
                try:
                    container = sandbox_info["container"]
                    await self.network_manager.disconnect_container(sandbox_id, container.id)
                except Exception as e:
                    logger.error(f"Failed to disconnect container from network for sandbox {sandbox_id}: {str(e)}")

            # Clean up network
            if self.config.network_enabled:
                try:
                    await self.network_manager.cleanup_network(sandbox_id)
                except Exception as e:
                    logger.error(f"Failed to clean up network for sandbox {sandbox_id}: {str(e)}")

            # Stop and remove container
            if "container" in sandbox_info:
                try:
                    container = sandbox_info["container"]
                    container.stop(timeout=5)
                    container.remove(force=True)
                except Exception as e:
                    logger.error(f"Failed to remove container for sandbox {sandbox_id}: {str(e)}")

            # Remove Docker image
            if "image" in sandbox_info:
                try:
                    self.client.images.remove(sandbox_info["image"].id, force=True)
                except Exception as e:
                    logger.error(f"Failed to remove image for sandbox {sandbox_id}: {str(e)}")

            # Clean up file system
            try:
                await self.filesystem_manager.cleanup_sandbox(sandbox_id)
            except Exception as e:
                logger.error(f"Failed to clean up file system for sandbox {sandbox_id}: {str(e)}")

            # Clean up process isolation
            try:
                self.process_manager.cleanup_sandbox(sandbox_id)
            except Exception as e:
                logger.error(f"Failed to clean up process isolation for sandbox {sandbox_id}: {str(e)}")

            # Remove from active containers
            del self.active_containers[sandbox_id]

            logger.info(f"Cleaned up sandbox {sandbox_id}")

        except Exception as e:
            logger.error(f"Failed to cleanup sandbox {sandbox_id}: {str(e)}")
            # Ensure sandbox is removed from tracking even if cleanup fails
            self.active_containers.pop(sandbox_id, None)
            try:
                self.process_manager.cleanup_sandbox(sandbox_id)
            except:
                pass  # Best effort cleanup

    async def _write_project_files(self, temp_dir: str, project_files: Dict[str, str]):
        """Write project files to temporary directory"""

        for file_path, content in project_files.items():
            full_path = Path(temp_dir) / file_path
            full_path.parent.mkdir(parents=True, exist_ok=True)

            async with aiofiles.open(full_path, "w", encoding="utf-8") as f:
                await f.write(content)

    def _generate_dockerfile(self, project_type: str) -> str:
        """Generate Dockerfile based on project type"""

        if project_type == "mern":
            return """
FROM node:18-alpine

WORKDIR /app

# Install dependencies
COPY package*.json ./
RUN npm install

# Copy source code
COPY . .

# Expose port
EXPOSE 3000

# Start command
CMD ["npm", "start"]
"""

        elif project_type == "react":
            return """
FROM node:18-alpine

WORKDIR /app

# Install dependencies
COPY package*.json ./
RUN npm install

# Copy source code
COPY . .

# Build the app
RUN npm run build

# Expose port
EXPOSE 3000

# Start command
CMD ["npm", "start"]
"""

        else:
            return """
FROM node:18-alpine

WORKDIR /app

# Install dependencies
COPY package*.json ./
RUN npm install

# Copy source code
COPY . .

# Expose port
EXPOSE 3000

# Start command
CMD ["npm", "start"]
"""


class WebContainerSandbox:
    """WebContainer-based sandbox for browser execution"""

    def __init__(self, config: SandboxConfig):
        self.config = config
        self.active_containers: Dict[str, Any] = {}

    async def create_sandbox(self, project_files: Dict[str, str]) -> str:
        """Create a WebContainer sandbox"""

        sandbox_id = str(uuid.uuid4())

        try:
            # Initialize WebContainer
            # This would integrate with WebContainers.dev API
            container_info = {
                "id": sandbox_id,
                "files": project_files,
                "created_at": datetime.utcnow(),
                "status": "ready",
            }

            self.active_containers[sandbox_id] = container_info

            logger.info(f"Created WebContainer sandbox {sandbox_id}")
            return sandbox_id

        except Exception as e:
            logger.error(
                f"Failed to create WebContainer sandbox {sandbox_id}: {str(e)}"
            )
            raise

    async def execute_code(self, sandbox_id: str, command: str) -> ExecutionResult:
        """Execute code in WebContainer"""

        if sandbox_id not in self.active_containers:
            raise ValueError(f"WebContainer sandbox {sandbox_id} not found")

        # This would integrate with WebContainers.dev API
        # For now, return a mock result
        return ExecutionResult(
            success=True,
            output="WebContainer execution result",
            error=None,
            exit_code=0,
            execution_time=1.0,
            memory_used=0,
            files_created=[],
            logs=["WebContainer execution completed"],
        )

    async def cleanup_sandbox(self, sandbox_id: str):
        """Clean up WebContainer sandbox"""

        if sandbox_id in self.active_containers:
            del self.active_containers[sandbox_id]
            logger.info(f"Cleaned up WebContainer sandbox {sandbox_id}")


class SandboxExecutor:
    """Main sandbox executor that manages different sandbox types"""

    def __init__(self, config: SandboxConfig):
        self.config = config
        self.docker_sandbox = DockerSandbox(config)
        self.webcontainer_sandbox = WebContainerSandbox(config)
        self.active_sandboxes: Dict[str, Any] = {}

    async def create_sandbox(
        self,
        project_files: Dict[str, str],
        project_type: str = "mern",
        sandbox_type: str = "docker",
    ) -> str:
        """Create a new sandbox"""

        if sandbox_type == "docker":
            sandbox_id = await self.docker_sandbox.create_sandbox(
                project_files, project_type
            )
        elif sandbox_type == "webcontainer":
            sandbox_id = await self.webcontainer_sandbox.create_sandbox(project_files)
        else:
            raise ValueError(f"Unsupported sandbox type: {sandbox_type}")

        self.active_sandboxes[sandbox_id] = {
            "type": sandbox_type,
            "project_type": project_type,
            "created_at": datetime.utcnow(),
            "status": "ready",
        }

        return sandbox_id

    async def execute_code(self, sandbox_id: str, command: str) -> ExecutionResult:
        """Execute code in sandbox"""

        if sandbox_id not in self.active_sandboxes:
            raise ValueError(f"Sandbox {sandbox_id} not found")

        sandbox_info = self.active_sandboxes[sandbox_id]

        if sandbox_info["type"] == "docker":
            return await self.docker_sandbox.execute_code(sandbox_id, command)
        elif sandbox_info["type"] == "webcontainer":
            return await self.webcontainer_sandbox.execute_code(sandbox_id, command)
        else:
            raise ValueError(f"Unknown sandbox type: {sandbox_info['type']}")

    async def run_project(self, sandbox_id: str) -> ExecutionResult:
        """Run the complete project in sandbox"""

        if sandbox_id not in self.active_sandboxes:
            raise ValueError(f"Sandbox {sandbox_id} not found")

        sandbox_info = self.active_sandboxes[sandbox_id]

        if sandbox_info["type"] == "docker":
            return await self.docker_sandbox.run_project(
                sandbox_id, sandbox_info["project_type"]
            )
        else:
            return ExecutionResult(
                success=False,
                output="",
                error="Project running not supported for this sandbox type",
                exit_code=1,
                execution_time=0,
                memory_used=0,
                files_created=[],
                logs=[],
            )

    async def get_sandbox_status(self, sandbox_id: str) -> Dict[str, Any]:
        """Get sandbox status"""

        if sandbox_id not in self.active_sandboxes:
            return {"status": "not_found"}

        sandbox_info = self.active_sandboxes[sandbox_id]

        return {
            "sandbox_id": sandbox_id,
            "type": sandbox_info["type"],
            "project_type": sandbox_info["project_type"],
            "status": sandbox_info["status"],
            "created_at": sandbox_info["created_at"].isoformat(),
            "uptime": (datetime.utcnow() - sandbox_info["created_at"]).total_seconds(),
        }

    async def cleanup_sandbox(self, sandbox_id: str):
        """Clean up sandbox"""

        if sandbox_id not in self.active_sandboxes:
            return

        sandbox_info = self.active_sandboxes[sandbox_id]

        if sandbox_info["type"] == "docker":
            await self.docker_sandbox.cleanup_sandbox(sandbox_id)
        elif sandbox_info["type"] == "webcontainer":
            await self.webcontainer_sandbox.cleanup_sandbox(sandbox_id)

        del self.active_sandboxes[sandbox_id]

    async def cleanup_expired_sandboxes(self, max_age_hours: int = 24):
        """Clean up expired sandboxes"""

        cutoff_time = datetime.utcnow() - timedelta(hours=max_age_hours)
        expired_sandboxes = []

        for sandbox_id, sandbox_info in self.active_sandboxes.items():
            if sandbox_info["created_at"] < cutoff_time:
                expired_sandboxes.append(sandbox_id)

        for sandbox_id in expired_sandboxes:
            await self.cleanup_sandbox(sandbox_id)
            logger.info(f"Cleaned up expired sandbox {sandbox_id}")
