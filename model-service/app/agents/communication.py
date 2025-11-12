"""
Agent Communication Hub for centralized message routing and coordination.
"""

from typing import Dict, List, Optional, Any, Set
from enum import Enum
import asyncio
from dataclasses import dataclass
from datetime import datetime
import uuid
import structlog
from collections import defaultdict
import json

logger = structlog.get_logger()


class MessageType(Enum):
    """Types of messages that agents can exchange."""

    QUERY = "query"  # Request for information
    RESPONSE = "response"  # Response to a query
    UPDATE = "update"  # Status or progress update
    ACTION = "action"  # Request for action
    NOTIFICATION = "notification"  # General notification
    ERROR = "error"  # Error notification
    CONFLICT = "conflict"  # Conflict resolution request


class MessagePriority(Enum):
    """Priority levels for agent messages."""

    LOW = "low"
    MEDIUM = "medium"
    HIGH = "high"
    CRITICAL = "critical"


@dataclass
class AgentMessage:
    """Message exchanged between agents."""

    message_id: str
    from_agent: str
    to_agent: str
    message_type: MessageType
    priority: MessagePriority
    content: Dict[str, Any]
    metadata: Dict[str, Any]
    project_id: str
    timestamp: datetime
    in_reply_to: Optional[str] = None
    requires_response: bool = False
    ttl: Optional[int] = None  # Time-to-live in seconds


class AgentCommunicationHub:
    """Central hub for agent communication and coordination."""

    def __init__(self):
        self.message_queues: Dict[str, asyncio.Queue] = defaultdict(asyncio.Queue)
        self.active_conversations: Dict[str, List[str]] = defaultdict(list)
        self.message_history: Dict[str, List[AgentMessage]] = defaultdict(list)
        self.waiting_responses: Dict[str, Set[str]] = defaultdict(set)
        self.conflict_resolution_queue: asyncio.Queue = asyncio.Queue()
        self.synchronization_lock = asyncio.Lock()

    async def send_message(
        self, message: AgentMessage, wait_for_response: bool = False
    ) -> Optional[AgentMessage]:
        """Send a message from one agent to another."""
        try:
            # Add to message history
            self.message_history[message.project_id].append(message)

            # Track conversation
            self.active_conversations[message.project_id].append(message.message_id)

            # Add to recipient's queue
            await self.message_queues[message.to_agent].put(message)

            logger.info(
                "Message sent",
                message_id=message.message_id,
                from_agent=message.from_agent,
                to_agent=message.to_agent,
                type=message.message_type.value,
            )

            if wait_for_response:
                # Track expected response
                self.waiting_responses[message.message_id].add(message.to_agent)
                # Wait for response with timeout
                try:
                    response = await asyncio.wait_for(
                        self._wait_for_response(message.message_id), timeout=30.0
                    )
                    return response
                except asyncio.TimeoutError:
                    logger.warning(
                        "Response timeout",
                        message_id=message.message_id,
                        from_agent=message.from_agent,
                        to_agent=message.to_agent,
                    )
                    return None

            return None

        except Exception as e:
            logger.error(
                "Failed to send message",
                message_id=message.message_id,
                error=str(e),
            )
            raise

    async def get_messages(self, agent_id: str) -> List[AgentMessage]:
        """Get all pending messages for an agent."""
        messages = []
        try:
            while not self.message_queues[agent_id].empty():
                message = await self.message_queues[agent_id].get()
                messages.append(message)
                self.message_queues[agent_id].task_done()
        except Exception as e:
            logger.error(
                "Failed to get messages", agent_id=agent_id, error=str(e)
            )
        return messages

    async def broadcast_message(
        self,
        from_agent: str,
        message_type: MessageType,
        content: Dict[str, Any],
        metadata: Dict[str, Any],
        project_id: str,
        priority: MessagePriority = MessagePriority.MEDIUM,
        exclude_agents: Optional[List[str]] = None,
    ) -> None:
        """Broadcast a message to all agents except excluded ones."""
        exclude_agents = exclude_agents or []
        tasks = []

        for agent_queue in self.message_queues.keys():
            if agent_queue not in exclude_agents and agent_queue != from_agent:
                message = AgentMessage(
                    message_id=str(uuid.uuid4()),
                    from_agent=from_agent,
                    to_agent=agent_queue,
                    message_type=message_type,
                    priority=priority,
                    content=content,
                    metadata=metadata,
                    project_id=project_id,
                    timestamp=datetime.utcnow(),
                )
                tasks.append(self.send_message(message))

        await asyncio.gather(*tasks)

    async def resolve_conflict(
        self,
        project_id: str,
        conflict_type: str,
        involved_agents: List[str],
        conflict_data: Dict[str, Any],
    ) -> Dict[str, Any]:
        """Resolve conflicts between agents."""
        async with self.synchronization_lock:
            # Create conflict resolution message
            conflict_message = AgentMessage(
                message_id=str(uuid.uuid4()),
                from_agent="system",
                to_agent="project_manager",
                message_type=MessageType.CONFLICT,
                priority=MessagePriority.HIGH,
                content={
                    "conflict_type": conflict_type,
                    "involved_agents": involved_agents,
                    "conflict_data": conflict_data,
                },
                metadata={
                    "requires_resolution": True,
                    "escalation_level": 1,
                },
                project_id=project_id,
                timestamp=datetime.utcnow(),
            )

            # Add to conflict queue
            await self.conflict_resolution_queue.put(conflict_message)

            # Wait for resolution
            try:
                resolution = await asyncio.wait_for(
                    self._wait_for_conflict_resolution(
                        conflict_message.message_id
                    ),
                    timeout=60.0,
                )
                return resolution
            except asyncio.TimeoutError:
                # Escalate if resolution times out
                return await self._escalate_conflict(conflict_message)

    async def _wait_for_response(self, message_id: str) -> Optional[AgentMessage]:
        """Wait for a response to a specific message."""
        while True:
            if message_id not in self.waiting_responses:
                # Response received
                for messages in self.message_history.values():
                    for message in messages:
                        if message.in_reply_to == message_id:
                            return message
                break
            await asyncio.sleep(0.1)
        return None

    async def _wait_for_conflict_resolution(
        self, conflict_id: str
    ) -> Dict[str, Any]:
        """Wait for conflict resolution."""
        while True:
            # Check if resolution exists
            for messages in self.message_history.values():
                for message in messages:
                    if (
                        message.metadata.get("resolves_conflict")
                        == conflict_id
                    ):
                        return message.content
            await asyncio.sleep(0.1)

    async def _escalate_conflict(self, conflict_message: AgentMessage) -> Dict[str, Any]:
        """Escalate unresolved conflict to higher authority."""
        escalated_message = AgentMessage(
            message_id=str(uuid.uuid4()),
            from_agent="system",
            to_agent="human_supervisor",  # Escalate to human
            message_type=MessageType.CONFLICT,
            priority=MessagePriority.CRITICAL,
            content={
                **conflict_message.content,
                "escalation_reason": "Timeout in resolution",
                "original_conflict_id": conflict_message.message_id,
            },
            metadata={
                "requires_resolution": True,
                "escalation_level": 2,
            },
            project_id=conflict_message.project_id,
            timestamp=datetime.utcnow(),
        )

        await self.send_message(escalated_message)
        return {
            "status": "escalated",
            "message": "Conflict escalated to human supervisor",
            "escalated_message_id": escalated_message.message_id,
        }

    def get_conversation_history(
        self, project_id: str, agent_id: Optional[str] = None
    ) -> List[Dict[str, Any]]:
        """Get conversation history for a project, optionally filtered by agent."""
        history = []
        for message in self.message_history.get(project_id, []):
            if agent_id is None or message.from_agent == agent_id or message.to_agent == agent_id:
                history.append({
                    "message_id": message.message_id,
                    "from_agent": message.from_agent,
                    "to_agent": message.to_agent,
                    "type": message.message_type.value,
                    "priority": message.priority.value,
                    "content": message.content,
                    "timestamp": message.timestamp.isoformat(),
                    "in_reply_to": message.in_reply_to,
                })
        return history

    async def cleanup_project(self, project_id: str) -> None:
        """Clean up resources for a completed project."""
        try:
            # Clean up message history
            if project_id in self.message_history:
                del self.message_history[project_id]

            # Clean up active conversations
            if project_id in self.active_conversations:
                del self.active_conversations[project_id]

            # Clean up waiting responses
            for message_id in list(self.waiting_responses.keys()):
                for message in self.message_history.get(project_id, []):
                    if message.message_id == message_id:
                        del self.waiting_responses[message_id]
                        break

            logger.info("Project cleanup completed", project_id=project_id)

        except Exception as e:
            logger.error(
                "Failed to cleanup project",
                project_id=project_id,
                error=str(e),
            )