"""
Process isolation manager for sandbox environments
Handles process security, namespaces, and seccomp/AppArmor profiles
"""

import logging
import json
from typing import Dict, List, Optional, Any
from dataclasses import dataclass, field

logger = logging.getLogger(__name__)

@dataclass
class ProcessIsolationPolicy:
    """Process isolation policy configuration"""
    enable_user_namespace: bool = True
    enable_pid_namespace: bool = True
    enable_ipc_namespace: bool = True
    enable_uts_namespace: bool = True
    enable_cgroup_namespace: bool = True
    enable_seccomp: bool = True
    enable_apparmor: bool = True
    enable_selinux: bool = False  # Default to False as it requires system support
    max_processes: int = 50
    allowed_syscalls: List[str] = field(default_factory=list)
    denied_syscalls: List[str] = field(default_factory=list)
    capabilities: List[str] = field(default_factory=list)
    enable_logging: bool = True


class ProcessManager:
    """Manages process isolation and security for sandbox environments"""

    def __init__(self):
        self.policies: Dict[str, ProcessIsolationPolicy] = {}

    def create_isolation_policy(self, sandbox_id: str) -> ProcessIsolationPolicy:
        """Create default process isolation policy"""
        policy = ProcessIsolationPolicy(
            allowed_syscalls=[
                # Process management
                "exit", "exit_group", "waitid", "wait4", "clone", "fork", "vfork",
                "execve", "kill",
                
                # File operations
                "open", "close", "read", "write", "stat", "fstat", "lstat",
                "poll", "lseek", "mmap", "mprotect", "munmap", "brk",
                "rt_sigaction", "rt_sigprocmask", "ioctl", "pread64", "pwrite64",
                "readv", "writev", "access", "pipe", "select", "mremap",
                "msync", "mincore", "madvise", "shmget", "shmat", "shmctl",
                "dup", "dup2", "pause", "nanosleep", "getitimer", "setitimer",
                "getpid", "sendfile", "socket", "connect", "accept", "sendto",
                "recvfrom", "sendmsg", "recvmsg", "shutdown", "bind",
                "listen", "getsockname", "getpeername", "socketpair", "setsockopt",
                "getsockopt", "clone", "fork", "vfork", "execve",
                "newstat", "newfstat", "newlstat", "newfstatat",
                
                # Process info
                "gettid", "getpid", "getppid", "geteuid", "getegid",
                "getuid", "getgid", "gettimeofday", "getrlimit", "getrusage",
                "sysinfo", "times", "getresuid", "getresgid",
                
                # File system operations
                "getcwd", "chdir", "fchdir", "rename", "mkdir", "rmdir",
                "creat", "link", "unlink", "symlink", "readlink", "chmod",
                "fchmod", "chown", "fchown", "lchown", "umask",
                
                # System operations
                "arch_prctl", "sched_yield", "sched_getaffinity",
                "set_tid_address", "set_robust_list",
                
                # Memory management
                "brk", "mmap", "munmap"
            ],
            denied_syscalls=[
                # Dangerous system calls
                "reboot", "mount", "umount2", "kexec_load", "init_module",
                "delete_module", "swapon", "swapoff", "syslog", "acct",
                
                # Process manipulation
                "ptrace", "personality", "process_vm_readv",
                "process_vm_writev", "set_thread_area",
                
                # System settings
                "sethostname", "setdomainname", "sysctl", "quotactl"
            ],
            capabilities=[
                "AUDIT_WRITE",
                "CHOWN",
                "DAC_OVERRIDE",
                "FOWNER",
                "FSETID",
                "KILL",
                "MKNOD",
                "NET_BIND_SERVICE",
                "NET_RAW",
                "SETFCAP",
                "SETGID",
                "SETPCAP",
                "SETUID",
                "SYS_CHROOT"
            ]
        )

        self.policies[sandbox_id] = policy
        return policy

    def get_seccomp_profile(self, sandbox_id: str) -> Dict[str, Any]:
        """Generate seccomp profile for sandbox"""
        if sandbox_id not in self.policies:
            raise ValueError(f"No policy found for sandbox {sandbox_id}")

        policy = self.policies[sandbox_id]

        return {
            "defaultAction": "SCMP_ACT_ERRNO",
            "architectures": [
                "SCMP_ARCH_X86_64",
                "SCMP_ARCH_X86",
                "SCMP_ARCH_AARCH64"
            ],
            "syscalls": [
                {
                    "names": policy.allowed_syscalls,
                    "action": "SCMP_ACT_ALLOW"
                },
                {
                    "names": policy.denied_syscalls,
                    "action": "SCMP_ACT_ERRNO"
                }
            ]
        }

    def get_apparmor_profile(self, sandbox_id: str) -> str:
        """Generate AppArmor profile for sandbox"""
        if sandbox_id not in self.policies:
            raise ValueError(f"No policy found for sandbox {sandbox_id}")

        return f"""
#include <tunables/global>

profile sandbox-{sandbox_id} flags=(attach_disconnected) {{
    #include <abstractions/base>
    #include <abstractions/nameservice>

    # Capabilities
    capability chown,
    capability dac_override,
    capability fowner,
    capability fsetid,
    capability kill,
    capability setgid,
    capability setuid,
    capability sys_chroot,
    capability sys_admin,

    # Allow reading from /usr
    /usr/** r,

    # Allow reading from /etc
    /etc/passwd r,
    /etc/group r,
    /etc/nsswitch.conf r,

    # Sandbox directory access
    /sandbox/{sandbox_id}/** rw,
    /tmp/** rw,

    # Deny everything else
    deny /** rwxm,
}}
"""

    def get_container_security_opts(self, sandbox_id: str) -> Dict[str, Any]:
        """Get container security options for sandbox"""
        if sandbox_id not in self.policies:
            raise ValueError(f"No policy found for sandbox {sandbox_id}")

        policy = self.policies[sandbox_id]
        security_opts = {}

        # Basic namespace isolation
        security_opts.update({
            "userns_mode": "auto" if policy.enable_user_namespace else "",
            "pid_mode": "private" if policy.enable_pid_namespace else "",
            "ipc_mode": "private" if policy.enable_ipc_namespace else "",
            "uts_mode": "private" if policy.enable_uts_namespace else "",
            "cgroupns_mode": "private" if policy.enable_cgroup_namespace else "",
        })

        # Process limits
        security_opts.update({
            "pids_limit": policy.max_processes,
            "cpu_rt_runtime": 0,  # Disable real-time scheduling
            "ulimits": [
                {"name": "nproc", "soft": policy.max_processes, "hard": policy.max_processes},
                {"name": "nofile", "soft": 1024, "hard": 2048},
                {"name": "core", "soft": 0, "hard": 0}  # Disable core dumps
            ]
        })

        # Security profiles
        if policy.enable_seccomp:
            security_opts["seccomp"] = self.get_seccomp_profile(sandbox_id)

        if policy.enable_apparmor:
            security_opts["apparmor_profile"] = f"sandbox-{sandbox_id}"

        if policy.enable_selinux:
            security_opts["selinux_opts"] = ["label=type:sandbox_t"]

        # Capabilities
        security_opts.update({
            "cap_drop": ["ALL"],
            "cap_add": policy.capabilities
        })

        return security_opts

    def cleanup_sandbox(self, sandbox_id: str):
        """Clean up process isolation resources"""
        if sandbox_id in self.policies:
            policy = self.policies[sandbox_id]

            if policy.enable_logging:
                logger.info(f"Cleaning up process isolation for sandbox {sandbox_id}")

            # Remove custom AppArmor profile if it exists
            if policy.enable_apparmor:
                try:
                    import apparmor
                    apparmor.remove_profile(f"sandbox-{sandbox_id}")
                except:
                    pass  # Ignore errors as AppArmor might not be available

            # Remove from tracking
            del self.policies[sandbox_id]