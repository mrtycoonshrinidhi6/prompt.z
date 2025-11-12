"""
API routes for multi-agent orchestration and advanced features
"""

from fastapi import APIRouter, HTTPException, Depends, BackgroundTasks
from fastapi.responses import StreamingResponse
from typing import Dict, Any, Optional
import json
import asyncio
import logging
from datetime import datetime

from ..models.llm import LLMModel
from supabase import Client, create_client
from ..utils.config import settings
from ..agents.crew_orchestrator import MultiAgentOrchestrator, ProjectContext, AgentType
from ..agents.sandbox_executor import SandboxExecutor, SandboxConfig
from ..agents.feedback_loop import FeedbackLoop, UserEdit
from ..agents.communication import MessageType, MessagePriority
from ..utils.auth import get_current_user
from ..utils.rate_limiter import rate_limit
from ..models.llm import LLMModel as LLMService

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/v1/agents", tags=["agents"])

# Global instances (would be injected in production)
orchestrator: Optional[MultiAgentOrchestrator] = None
sandbox_executor: Optional[SandboxExecutor] = None
feedback_loop: Optional[FeedbackLoop] = None


async def get_orchestrator() -> MultiAgentOrchestrator:
    """Get orchestrator instance"""
    global orchestrator
    if orchestrator is None:
        # Initialize with LLM service
        llm_service = LLMService(settings)  # Would be injected
        orchestrator = MultiAgentOrchestrator(llm_service, {})
    return orchestrator


async def get_sandbox_executor() -> SandboxExecutor:
    """Get sandbox executor instance"""
    global sandbox_executor
    if sandbox_executor is None:
        config = SandboxConfig()
        sandbox_executor = SandboxExecutor(config)
    return sandbox_executor


async def get_feedback_loop() -> FeedbackLoop:
    """Get feedback loop instance"""
    global feedback_loop
    if feedback_loop is None:
        supabase_client: Client = create_client(
            settings.supabase_url, settings.supabase_service_role_key
        )
        feedback_loop = FeedbackLoop(supabase_client, "./llm-training")
    return feedback_loop


@router.post("/generate-project")
@rate_limit(requests=5, window=300)  # 5 requests per 5 minutes
async def generate_project_with_agents(
    request: Dict[str, Any],
    background_tasks: BackgroundTasks,
    current_user: dict = Depends(get_current_user),
    orchestrator: MultiAgentOrchestrator = Depends(get_orchestrator),
):
    """
    Generate a complete project using multi-agent orchestration
    """
    try:
        # Extract request data
        description = request.get("description", "")
        requirements = request.get("requirements", [])
        tech_stack = request.get("tech_stack", {})
        user_preferences = request.get("user_preferences", {})

        if not description:
            raise HTTPException(status_code=400, detail="Description is required")

        # Create project context
        project_id = f"project_{datetime.utcnow().strftime('%Y%m%d_%H%M%S')}"
        context = ProjectContext(
            project_id=project_id,
            description=description,
            requirements=requirements,
            tech_stack=tech_stack,
            user_preferences=user_preferences,
            generated_files={},
            agent_outputs={},
            collaboration_log=[],
        )

        # Generate project using multi-agent orchestration
        result = await orchestrator.generate_project(context)

        # Store result in background
        background_tasks.add_task(store_project_result, result, current_user["user_id"])

        return {
            "project_id": project_id,
            "status": "completed",
            "generated_files": result.get("files", {}),
            "agent_outputs": result.get("agent_outputs", {}),
            "collaboration_log": result.get("collaboration_log", []),
            "generated_at": result.get("generated_at"),
        }

    except Exception as e:
        logger.error(f"Failed to generate project with agents: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/generate-project/stream")
@rate_limit(requests=3, window=300)  # 3 requests per 5 minutes
async def generate_project_stream(
    request: Dict[str, Any],
    current_user: dict = Depends(get_current_user),
    orchestrator: MultiAgentOrchestrator = Depends(get_orchestrator),
):
    """
    Generate project with streaming updates from agents
    """
    try:
        # Extract request data
        description = request.get("description", "")
        requirements = request.get("requirements", [])
        tech_stack = request.get("tech_stack", {})
        user_preferences = request.get("user_preferences", {})

        if not description:
            raise HTTPException(status_code=400, detail="Description is required")

        # Create project context
        project_id = f"project_{datetime.utcnow().strftime('%Y%m%d_%H%M%S')}"
        context = ProjectContext(
            project_id=project_id,
            description=description,
            requirements=requirements,
            tech_stack=tech_stack,
            user_preferences=user_preferences,
            generated_files={},
            agent_outputs={},
            collaboration_log=[],
        )

        async def generate_stream():
            """Stream project generation updates"""
            try:
                # Send initial status
                yield f"data: {json.dumps({'type': 'status', 'message': 'Starting multi-agent project generation...', 'project_id': project_id})}\n\n"

                # Simulate agent progress (in real implementation, this would be actual agent updates)
                agents = [
                    "Project Manager",
                    "Frontend Specialist",
                    "Backend Specialist",
                    "Database Specialist",
                    "DevOps Specialist",
                    "Security Specialist",
                    "Testing Specialist",
                    "Documentation Specialist",
                ]

                for i, agent in enumerate(agents):
                    await asyncio.sleep(1)  # Simulate processing time
                    progress = (i + 1) / len(agents) * 100

                    yield f"data: {json.dumps({'type': 'agent_progress', 'agent': agent, 'progress': progress, 'message': f'{agent} is working...'})}\n\n"

                # Generate actual project
                result = await orchestrator.generate_project(context)

                # Send completion
                yield f"data: {json.dumps({'type': 'completed', 'result': result, 'message': 'Project generation completed!'})}\n\n"

            except Exception as e:
                logger.error(f"Error in project generation stream: {str(e)}")
                yield f"data: {json.dumps({'type': 'error', 'message': str(e)})}\n\n"

        return StreamingResponse(
            generate_stream(),
            media_type="text/plain",
            headers={
                "Cache-Control": "no-cache",
                "Connection": "keep-alive",
                "Content-Type": "text/event-stream",
            },
        )

    except Exception as e:
        logger.error(f"Failed to start project generation stream: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/status/{project_id}")
async def get_agent_status(
    project_id: str,
    current_user: dict = Depends(get_current_user),
    orchestrator: MultiAgentOrchestrator = Depends(get_orchestrator),
):
    """
    Get the status of agents for a specific project
    """
    try:
        status = await orchestrator.get_agent_status(project_id)
        return status

    except Exception as e:
        logger.error(f"Failed to get agent status: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/collaborate")
async def collaborate_agents(
    request: Dict[str, Any],
    # current_user: dict = Depends(get_current_user),
    orchestrator: MultiAgentOrchestrator = Depends(get_orchestrator),
):
    """
    Enable collaboration between agents
    """
    try:
        project_id = request.get("project_id")
        message = request.get("message")
        from_agent = request.get("from_agent")
        to_agent = request.get("to_agent")

        if not all([project_id, message, from_agent, to_agent]):
            raise HTTPException(status_code=400, detail="Missing required fields")

        # Convert string to enum
        from_agent_enum = AgentType(from_agent)
        to_agent_enum = AgentType(to_agent)

        if not project_id or not isinstance(project_id, str):
            raise HTTPException(status_code=400, detail="Invalid project_id")
        if not message or not isinstance(message, str):
            raise HTTPException(status_code=400, detail="Invalid message")

        result = await orchestrator.collaborate_agents(
            project_id, message, from_agent_enum, to_agent_enum
        )

        return result

    except Exception as e:
        logger.error(f"Failed to collaborate agents: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/sandbox/create")
@rate_limit(requests=10, window=300)  # 10 requests per 5 minutes
async def create_sandbox(
    request: Dict[str, Any],
    current_user: dict = Depends(get_current_user),
    sandbox_executor: SandboxExecutor = Depends(get_sandbox_executor),
):
    """
    Create a sandbox environment for code execution
    """
    try:
        project_files = request.get("project_files", {})
        project_type = request.get("project_type", "mern")
        sandbox_type = request.get("sandbox_type", "docker")

        if not project_files:
            raise HTTPException(status_code=400, detail="Project files are required")

        sandbox_id = await sandbox_executor.create_sandbox(
            project_files, project_type, sandbox_type
        )

        return {
            "sandbox_id": sandbox_id,
            "status": "created",
            "type": sandbox_type,
            "project_type": project_type,
            "created_at": datetime.utcnow().isoformat(),
        }

    except Exception as e:
        logger.error(f"Failed to create sandbox: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/sandbox/{sandbox_id}/execute")
@rate_limit(requests=20, window=300)  # 20 requests per 5 minutes
async def execute_in_sandbox(
    sandbox_id: str,
    request: Dict[str, Any],
    current_user: dict = Depends(get_current_user),
    sandbox_executor: SandboxExecutor = Depends(get_sandbox_executor),
):
    """
    Execute code in a sandbox environment
    """
    try:
        command = request.get("command")
        if not command:
            raise HTTPException(status_code=400, detail="Command is required")

        result = await sandbox_executor.execute_code(sandbox_id, command)

        return {
            "sandbox_id": sandbox_id,
            "success": result.success,
            "output": result.output,
            "error": result.error,
            "exit_code": result.exit_code,
            "execution_time": result.execution_time,
            "memory_used": result.memory_used,
            "logs": result.logs,
        }

    except Exception as e:
        logger.error(f"Failed to execute in sandbox: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/sandbox/{sandbox_id}/run")
@rate_limit(requests=5, window=300)  # 5 requests per 5 minutes
async def run_project_in_sandbox(
    sandbox_id: str,
    current_user: dict = Depends(get_current_user),
    sandbox_executor: SandboxExecutor = Depends(get_sandbox_executor),
):
    """
    Run the complete project in sandbox
    """
    try:
        result = await sandbox_executor.run_project(sandbox_id)

        return {
            "sandbox_id": sandbox_id,
            "success": result.success,
            "output": result.output,
            "error": result.error,
            "exit_code": result.exit_code,
            "execution_time": result.execution_time,
            "memory_used": result.memory_used,
            "logs": result.logs,
        }

    except Exception as e:
        logger.error(f"Failed to run project in sandbox: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/sandbox/{sandbox_id}/status")
async def get_sandbox_status(
    sandbox_id: str,
    current_user: dict = Depends(get_current_user),
    sandbox_executor: SandboxExecutor = Depends(get_sandbox_executor),
):
    """
    Get sandbox status
    """
    try:
        status = await sandbox_executor.get_sandbox_status(sandbox_id)
        return status

    except Exception as e:
        logger.error(f"Failed to get sandbox status: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))


@router.delete("/sandbox/{sandbox_id}")
async def cleanup_sandbox(
    sandbox_id: str,
    current_user: dict = Depends(get_current_user),
    sandbox_executor: SandboxExecutor = Depends(get_sandbox_executor),
):
    """
    Clean up sandbox resources
    """
    try:
        await sandbox_executor.cleanup_sandbox(sandbox_id)

        return {
            "sandbox_id": sandbox_id,
            "status": "cleaned_up",
            "cleaned_at": datetime.utcnow().isoformat(),
        }

    except Exception as e:
        logger.error(f"Failed to cleanup sandbox: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/feedback/collect")
async def collect_user_edit(
    request: Dict[str, Any],
    current_user: dict = Depends(get_current_user),
    feedback_loop: FeedbackLoop = Depends(get_feedback_loop),
):
    """
    Collect user edit for feedback loop
    """
    try:
        # Extract edit data
        project_id = request.get("project_id")
        file_path = request.get("file_path")
        original_content = request.get("original_content")
        edited_content = request.get("edited_content")
        edit_type = request.get("edit_type", "modification")
        context = request.get("context", {})

        if not all([project_id, file_path, original_content, edited_content]):
            raise HTTPException(status_code=400, detail="Missing required fields")

        if not project_id or not isinstance(project_id, str):
            raise HTTPException(status_code=400, detail="Invalid project_id")
        if not file_path or not isinstance(file_path, str):
            raise HTTPException(status_code=400, detail="Invalid file_path")
        if not original_content or not isinstance(original_content, str):
            raise HTTPException(status_code=400, detail="Invalid original_content")
        if not edited_content or not isinstance(edited_content, str):
            raise HTTPException(status_code=400, detail="Invalid edited_content")

        # Create user edit
        edit = UserEdit(
            edit_id=f"edit_{datetime.utcnow().strftime('%Y%m%d_%H%M%S')}",
            project_id=project_id,
            file_path=file_path,
            original_content=original_content,
            edited_content=edited_content,
            edit_type=edit_type,
            user_id="user_id",  # Replace with actual user ID
            timestamp=datetime.utcnow(),
            context=context,
        )

        # Process edit
        success = await feedback_loop.process_user_edit(edit)

        return {
            "edit_id": edit.edit_id,
            "success": success,
            "quality_score": edit.quality_score,
            "processed_at": datetime.utcnow().isoformat(),
        }

    except Exception as e:
        logger.error(f"Failed to collect user edit: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/feedback/cycle")
@rate_limit(requests=1, window=3600)  # 1 request per hour
async def run_feedback_cycle(
    request: Dict[str, Any],
    background_tasks: BackgroundTasks,
    current_user: dict = Depends(get_current_user),
    feedback_loop: FeedbackLoop = Depends(get_feedback_loop),
):
    """
    Run a complete feedback cycle for model improvement
    """
    try:
        min_edits = request.get("min_edits", 100)
        min_quality_threshold = request.get("min_quality_threshold", 0.7)

        # Run feedback cycle in background
        background_tasks.add_task(
            run_feedback_cycle_background,
            feedback_loop,
            min_edits,
            min_quality_threshold,
        )

        return {
            "status": "started",
            "message": "Feedback cycle started in background",
            "min_edits": min_edits,
            "min_quality_threshold": min_quality_threshold,
            "started_at": datetime.utcnow().isoformat(),
        }

    except Exception as e:
        logger.error(f"Failed to start feedback cycle: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/feedback/stats")
async def get_feedback_stats(
    current_user: dict = Depends(get_current_user),
    feedback_loop: FeedbackLoop = Depends(get_feedback_loop),
):
    """
    Get feedback statistics
    """
    try:
        stats = await feedback_loop.get_feedback_stats()
        return stats

    except Exception as e:
        logger.error(f"Failed to get feedback stats: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))


async def store_project_result(result: Dict[str, Any], user_id: str):
    """Store project result in background"""
    try:
        # Store in database
        logger.info(f"Storing project result for user {user_id}")
        # Implementation would store in database
    except Exception as e:
        logger.error(f"Failed to store project result: {str(e)}")


async def run_feedback_cycle_background(
    feedback_loop: FeedbackLoop, min_edits: int, min_quality_threshold: float
):
    """Run feedback cycle in background"""
    try:
        improvement = await feedback_loop.run_feedback_cycle(
            min_edits, min_quality_threshold
        )
        if improvement:
            logger.info(
                f"Feedback cycle completed with {improvement.improvement_percentage}% improvement"
            )
        else:
            logger.info("Feedback cycle completed - no improvement made")
    except Exception as e:
        logger.error(f"Background feedback cycle failed: {str(e)}")
