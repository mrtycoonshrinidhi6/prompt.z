"""
Agent communication endpoints for multi-agent coordination.
"""

from fastapi import APIRouter, HTTPException, Depends, BackgroundTasks
from typing import Dict, List, Any, Optional
from datetime import datetime
import structlog
import json

from ..agents.crew_orchestrator import MultiAgentOrchestrator, AgentType
from ..agents.communication import MessageType, MessagePriority
from ..utils.auth import get_current_user
from ..utils.rate_limiter import rate_limit

logger = structlog.get_logger()
router = APIRouter(prefix="/v1/agent-comms", tags=["agent-communication"])


@router.post("/broadcast")
@rate_limit(requests=10, window=60)  # 10 requests per minute
async def broadcast_message(
    request: Dict[str, Any],
    current_user: dict = Depends(get_current_user),
    orchestrator: MultiAgentOrchestrator = Depends(get_orchestrator),
):
    """Broadcast a message to multiple agents."""
    try:
        project_id = request.get("project_id")
        message_type = request.get("message_type", "notification")
        content = request.get("content", {})
        metadata = request.get("metadata", {})
        from_agent = request.get("from_agent")
        exclude_agents = request.get("exclude_agents", [])
        priority = request.get("priority", "medium")

        if not all([project_id, content, from_agent]):
            raise HTTPException(status_code=400, detail="Missing required fields")

        try:
            message_type_enum = MessageType[message_type.upper()]
            priority_enum = MessagePriority[priority.upper()]
        except (KeyError, ValueError):
            raise HTTPException(status_code=400, detail="Invalid message type or priority")

        await orchestrator.communication_hub.broadcast_message(
            from_agent=from_agent,
            message_type=message_type_enum,
            content=content,
            metadata=metadata,
            project_id=project_id,
            priority=priority_enum,
            exclude_agents=exclude_agents,
        )

        return {
            "status": "broadcast_sent",
            "recipients": len(orchestrator.agents) - len(exclude_agents) - 1,
            "timestamp": datetime.utcnow().isoformat(),
        }

    except Exception as e:
        logger.error(f"Failed to broadcast message: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/resolve-conflict")
@rate_limit(requests=5, window=60)  # 5 requests per minute
async def resolve_agent_conflict(
    request: Dict[str, Any],
    current_user: dict = Depends(get_current_user),
    orchestrator: MultiAgentOrchestrator = Depends(get_orchestrator),
):
    """Resolve a conflict between agents."""
    try:
        project_id = request.get("project_id")
        conflict_type = request.get("conflict_type")
        involved_agents = request.get("involved_agents", [])
        conflict_data = request.get("conflict_data", {})

        if not all([project_id, conflict_type, involved_agents]):
            raise HTTPException(status_code=400, detail="Missing required fields")

        resolution = await orchestrator.communication_hub.resolve_conflict(
            project_id=project_id,
            conflict_type=conflict_type,
            involved_agents=involved_agents,
            conflict_data=conflict_data,
        )

        return {
            "status": "conflict_resolved",
            "resolution": resolution,
            "timestamp": datetime.utcnow().isoformat(),
        }

    except Exception as e:
        logger.error(f"Failed to resolve conflict: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/conversation/{project_id}")
async def get_conversation_history(
    project_id: str,
    agent_id: Optional[str] = None,
    current_user: dict = Depends(get_current_user),
    orchestrator: MultiAgentOrchestrator = Depends(get_orchestrator),
):
    """Get conversation history for a project."""
    try:
        history = orchestrator.communication_hub.get_conversation_history(
            project_id=project_id, agent_id=agent_id
        )

        return {
            "project_id": project_id,
            "agent_id": agent_id,
            "messages": history,
            "total_messages": len(history),
            "timestamp": datetime.utcnow().isoformat(),
        }

    except Exception as e:
        logger.error(f"Failed to get conversation history: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/active-conversations")
async def get_active_conversations(
    current_user: dict = Depends(get_current_user),
    orchestrator: MultiAgentOrchestrator = Depends(get_orchestrator),
):
    """Get all active conversations in the system."""
    try:
        active_projects = list(orchestrator.active_projects.keys())
        conversations = {}

        for project_id in active_projects:
            conversations[project_id] = orchestrator.communication_hub.get_conversation_history(
                project_id
            )

        return {
            "active_projects": active_projects,
            "conversations": conversations,
            "total_projects": len(active_projects),
            "timestamp": datetime.utcnow().isoformat(),
        }

    except Exception as e:
        logger.error(f"Failed to get active conversations: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/cleanup/{project_id}")
@rate_limit(requests=5, window=60)  # 5 requests per minute
async def cleanup_project_communications(
    project_id: str,
    current_user: dict = Depends(get_current_user),
    orchestrator: MultiAgentOrchestrator = Depends(get_orchestrator),
):
    """Clean up communication resources for a completed project."""
    try:
        await orchestrator.communication_hub.cleanup_project(project_id)

        return {
            "status": "cleanup_completed",
            "project_id": project_id,
            "timestamp": datetime.utcnow().isoformat(),
        }

    except Exception as e:
        logger.error(f"Failed to cleanup project communications: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))