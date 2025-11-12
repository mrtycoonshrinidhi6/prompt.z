"""
Cleanup manager for sandbox environments
Handles automated resource cleanup and leak prevention
"""

import logging
import asyncio
import time
from typing import Dict, List, Optional, Any, Set
from datetime import datetime, timedelta
from dataclasses import dataclass, field

logger = logging.getLogger(__name__)

@dataclass
class CleanupPolicy:
    """Cleanup policy configuration"""
    max_lifetime: int = 3600  # 1 hour in seconds
    idle_timeout: int = 900  # 15 minutes in seconds
    check_interval: int = 60  # 1 minute in seconds
    grace_period: int = 30  # 30 seconds for graceful shutdown
    zombie_process_timeout: int = 5  # 5 seconds to force kill zombies
    enable_logging: bool = True
    cleanup_events: Set[str] = field(default_factory=lambda: {
        "expired", "idle", "error", "resource_limit", "manual"
    })


class CleanupManager:
    """Manages automated cleanup of sandbox resources"""

    def __init__(self, sandbox_executor):
        """Initialize cleanup manager"""
        self.sandbox_executor = sandbox_executor
        self.active_cleanups: Dict[str, Any] = {}
        self.cleanup_tasks: Dict[str, asyncio.Task] = {}
        self.last_activity: Dict[str, float] = {}
        self.policies: Dict[str, CleanupPolicy] = {}
        self._running = False
        self._cleanup_task = None

    async def start(self):
        """Start the cleanup manager"""
        if not self._running:
            self._running = True
            self._cleanup_task = asyncio.create_task(self._cleanup_loop())
            logger.info("Cleanup manager started")

    async def stop(self):
        """Stop the cleanup manager"""
        self._running = False
        if self._cleanup_task:
            self._cleanup_task.cancel()
            try:
                await self._cleanup_task
            except asyncio.CancelledError:
                pass
        logger.info("Cleanup manager stopped")

    def register_sandbox(self, sandbox_id: str, policy: Optional[CleanupPolicy] = None):
        """Register a sandbox for cleanup management"""
        if not policy:
            policy = CleanupPolicy()
        
        self.policies[sandbox_id] = policy
        self.last_activity[sandbox_id] = time.time()
        
        # Create cleanup task
        cleanup_time = time.time() + policy.max_lifetime
        self.active_cleanups[sandbox_id] = {
            "scheduled_time": cleanup_time,
            "policy": policy,
            "created_at": time.time()
        }

        logger.info(
            f"Registered sandbox {sandbox_id} for cleanup "
            f"(lifetime: {policy.max_lifetime}s, "
            f"idle_timeout: {policy.idle_timeout}s)"
        )

    def update_activity(self, sandbox_id: str):
        """Update last activity time for sandbox"""
        if sandbox_id in self.last_activity:
            self.last_activity[sandbox_id] = time.time()
            if self.policies[sandbox_id].enable_logging:
                logger.debug(f"Updated activity for sandbox {sandbox_id}")

    async def _cleanup_loop(self):
        """Main cleanup loop"""
        while self._running:
            try:
                await self._check_sandboxes()
                await asyncio.sleep(min(
                    policy.check_interval
                    for policy in self.policies.values()
                    if policy.check_interval > 0
                ) if self.policies else 60)
            except Exception as e:
                logger.error(f"Error in cleanup loop: {str(e)}")
                await asyncio.sleep(5)  # Short delay on error

    async def _check_sandboxes(self):
        """Check sandboxes for cleanup conditions"""
        current_time = time.time()
        sandboxes_to_cleanup = []

        # Find sandboxes that need cleanup
        for sandbox_id, cleanup_info in self.active_cleanups.items():
            policy = cleanup_info["policy"]
            
            try:
                # Check lifetime expiration
                if current_time >= cleanup_info["scheduled_time"]:
                    sandboxes_to_cleanup.append((sandbox_id, "expired"))
                    continue

                # Check idle timeout
                last_active = self.last_activity.get(sandbox_id, 0)
                if current_time - last_active >= policy.idle_timeout:
                    sandboxes_to_cleanup.append((sandbox_id, "idle"))
                    continue

                # Check resource limits
                if await self._check_resource_limits(sandbox_id):
                    sandboxes_to_cleanup.append((sandbox_id, "resource_limit"))
                    continue

            except Exception as e:
                logger.error(f"Error checking sandbox {sandbox_id}: {str(e)}")
                sandboxes_to_cleanup.append((sandbox_id, "error"))

        # Perform cleanup
        for sandbox_id, reason in sandboxes_to_cleanup:
            await self._cleanup_sandbox(sandbox_id, reason)

    async def _check_resource_limits(self, sandbox_id: str) -> bool:
        """Check if sandbox has exceeded resource limits"""
        try:
            # Get container stats
            container = self.sandbox_executor.active_containers.get(sandbox_id, {}).get("container")
            if not container:
                return False

            stats = container.stats(stream=False)
            
            # Check memory usage
            memory_usage = stats.get("memory_stats", {}).get("usage", 0)
            memory_limit = stats.get("memory_stats", {}).get("limit", float("inf"))
            if memory_usage / memory_limit > 0.9:  # 90% memory usage
                logger.warning(f"Sandbox {sandbox_id} exceeded memory limit")
                return True

            # Check CPU usage
            cpu_delta = stats.get("cpu_stats", {}).get("cpu_usage", {}).get("total_usage", 0) - \
                       stats.get("precpu_stats", {}).get("cpu_usage", {}).get("total_usage", 0)
            system_delta = stats.get("cpu_stats", {}).get("system_cpu_usage", 0) - \
                          stats.get("precpu_stats", {}).get("system_cpu_usage", 0)
            if system_delta > 0:
                cpu_percent = (cpu_delta / system_delta) * 100
                if cpu_percent > 90:  # 90% CPU usage
                    logger.warning(f"Sandbox {sandbox_id} exceeded CPU limit")
                    return True

            return False

        except Exception as e:
            logger.error(f"Error checking resource limits for {sandbox_id}: {str(e)}")
            return False

    async def _cleanup_sandbox(self, sandbox_id: str, reason: str):
        """Clean up a specific sandbox"""
        if sandbox_id not in self.active_cleanups:
            return

        policy = self.policies[sandbox_id]
        if reason not in policy.cleanup_events:
            return

        try:
            if policy.enable_logging:
                logger.info(f"Cleaning up sandbox {sandbox_id} (reason: {reason})")

            # Grace period for running processes
            await self._graceful_shutdown(sandbox_id)

            # Perform actual cleanup
            await self.sandbox_executor.cleanup_sandbox(sandbox_id)

            # Remove from tracking
            self.active_cleanups.pop(sandbox_id, None)
            self.last_activity.pop(sandbox_id, None)
            self.policies.pop(sandbox_id, None)

            logger.info(f"Completed cleanup of sandbox {sandbox_id}")

        except Exception as e:
            logger.error(f"Error cleaning up sandbox {sandbox_id}: {str(e)}")
            # Ensure removal from tracking even on error
            self.active_cleanups.pop(sandbox_id, None)
            self.last_activity.pop(sandbox_id, None)
            self.policies.pop(sandbox_id, None)

    async def _graceful_shutdown(self, sandbox_id: str):
        """Attempt graceful shutdown of sandbox processes"""
        try:
            container = self.sandbox_executor.active_containers.get(sandbox_id, {}).get("container")
            if not container:
                return

            policy = self.policies[sandbox_id]

            # Send SIGTERM
            try:
                container.kill(signal="SIGTERM")
                await asyncio.sleep(policy.grace_period)
            except:
                pass

            # Check if still running
            try:
                container.reload()
                if container.status == "running":
                    # Send SIGKILL
                    container.kill(signal="SIGKILL")
                    await asyncio.sleep(policy.zombie_process_timeout)
            except:
                pass

        except Exception as e:
            logger.error(f"Error during graceful shutdown of {sandbox_id}: {str(e)}")
            # Continue with cleanup even if graceful shutdown fails