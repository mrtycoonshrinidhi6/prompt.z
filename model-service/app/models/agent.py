"""
AI Agent system with LangChain-style tools and planning.
Provides intelligent task execution with RAG integration.
"""

import json
from typing import List, Dict, Any
import structlog

from app.utils.config import Settings
from app.models.llm import LLMModel
from app.models.rag import RAGSystem

logger = structlog.get_logger()


class Tool:
    """Base class for AI agent tools."""

    def __init__(self, name: str, description: str):
        self.name = name
        self.description = description

    async def execute(self, **kwargs) -> Dict[str, Any]:
        """Execute the tool with given parameters."""
        raise NotImplementedError


class CodeGenerationTool(Tool):
    """Tool for generating code."""

    def __init__(self, llm_model: LLMModel):
        super().__init__(
            name="code_generation",
            description="Generate code based on requirements and context",
        )
        self.llm_model = llm_model

    async def execute(self, **kwargs) -> Dict[str, Any]:
        """Generate code."""
        instruction = kwargs.get("instruction", "")
        language = kwargs.get("language", "javascript")
        context = kwargs.get("context", "")

        try:
            code = await self.llm_model.generate_code(
                instruction=instruction, context=context, language=language
            )

            return {
                "success": True,
                "code": code,
                "language": language,
                "instruction": instruction,
            }
        except Exception as e:
            logger.error("Code generation failed", error=str(e))
            return {"success": False, "error": str(e)}


class DocumentSearchTool(Tool):
    """Tool for searching documents using RAG."""

    def __init__(self, rag_system: RAGSystem):
        super().__init__(
            name="document_search",
            description="Search for relevant documents and information with filtering",
        )
        self.rag_system = rag_system

    async def execute(self, **kwargs) -> Dict[str, Any]:
        """Search documents with advanced filtering."""
        query = kwargs.get("query", "")
        top_k = kwargs.get("top_k", 5)
        user_id = kwargs.get("user_id", "")
        filters = kwargs.get("filters", {})
        min_similarity = kwargs.get("min_similarity", 0.7)

        try:
            # Search with filters
            documents = await self.rag_system.retrieve(
                query=query,
                top_k=top_k,
                user_id=user_id,
                threshold=min_similarity,
                filters=filters,
            )

            # Suggest indexing useful documents if found in agent's task context
            if task_context := kwargs.get("task_context", {}):
                await self._suggest_documents_for_indexing(
                    task_context=task_context,
                    user_id=user_id,
                )

            return {
                "success": True,
                "documents": documents,
                "query": query,
                "filters_applied": filters,
                "count": len(documents),
            }
        except Exception as e:
            logger.error("Document search failed", error=str(e))
            return {"success": False, "error": str(e)}

    async def _suggest_documents_for_indexing(
        self, task_context: Dict[str, Any], user_id: str
    ):
        """Suggest relevant documents for indexing based on task context."""
        try:
            # Analyze task context for relevant text/documentation that should be indexed
            if content := task_context.get("generated_documentation"):
                # Check content relevance and quality
                confidence = 0.85  # Placeholder for actual confidence calculation

                # Suggest indexing through agent API
                await self._request_document_indexing(
                    content=content,
                    metadata={
                        "source": "agent_generated",
                        "task_id": task_context.get("task_id"),
                        "task_type": task_context.get("task_type"),
                    },
                    agent_id=task_context.get("agent_id", "unknown"),
                    confidence=confidence,
                    user_id=user_id,
                )
        except Exception as e:
            logger.error("Document suggestion failed", error=str(e))

    async def _request_document_indexing(
        self,
        content: str,
        metadata: Dict[str, Any],
        agent_id: str,
        confidence: float,
        user_id: str,
    ):
        """Request indexing of a suggested document."""
        try:
            # Call agent suggestion API endpoint
            async with httpx.AsyncClient() as client:
                response = await client.post(
                    "http://localhost:8000/v1/rag/agent-suggest",
                    json={
                        "content": content,
                        "metadata": metadata,
                        "agent_id": agent_id,
                        "confidence": confidence,
                        "user_id": user_id,
                    },
                    headers={"Content-Type": "application/json"},
                )
                response.raise_for_status()
        except Exception as e:
            logger.error("Document indexing request failed", error=str(e))


class MERNGeneratorTool(Tool):
    """Tool for generating MERN stack applications."""

    def __init__(self, llm_model: LLMModel):
        super().__init__(
            name="mern_generator",
            description="Generate complete MERN stack applications",
        )
        self.llm_model = llm_model

    async def execute(self, **kwargs) -> Dict[str, Any]:
        """Generate MERN stack application."""
        description = kwargs.get("description", "")
        features = kwargs.get("features", [])

        try:
            app_files = await self.llm_model.generate_mern_stack(
                description=description, features=features
            )

            return {
                "success": True,
                "files": app_files,
                "description": description,
                "features": features,
            }
        except Exception as e:
            logger.error("MERN generation failed", error=str(e))
            return {"success": False, "error": str(e)}


class AIAgent:
    """AI Agent with tool integration and planning capabilities."""

    def __init__(self, settings: Settings, llm_model: LLMModel, rag_system: RAGSystem):
        self.settings = settings
        self.llm_model = llm_model
        self.rag_system = rag_system
        self.tools: Dict[str, Tool] = {}
        self.conversation_history: List[Dict[str, str]] = []

    async def initialize(self):
        """Initialize the AI agent with tools."""
        # Register tools
        self.tools["code_generation"] = CodeGenerationTool(self.llm_model)
        self.tools["document_search"] = DocumentSearchTool(self.rag_system)
        self.tools["mern_generator"] = MERNGeneratorTool(self.llm_model)

        logger.info("AI Agent initialized", tools=list(self.tools.keys()))

    async def run_task(
        self, task: str, context: Dict[str, Any], user_id: str
    ) -> Dict[str, Any]:
        """Run a task using the AI agent."""
        logger.info("Running agent task", task=task, user_id=user_id)

        # Plan the task
        plan = await self._plan_task(task, context)

        # Execute the plan
        results = []
        for step in plan["steps"]:
            result = await self._execute_step(step, context, user_id)
            results.append(result)

        # Generate final response
        final_response = await self._generate_final_response(task, results, context)

        return {
            "task": task,
            "plan": plan,
            "results": results,
            "response": final_response,
            "user_id": user_id,
        }

    async def _plan_task(self, task: str, context: Dict[str, Any]) -> Dict[str, Any]:
        """Plan the execution of a task."""
        planning_prompt = f"""<s>[INST] You are an AI agent that needs to plan the execution of a task.

Task: {task}
Context: {json.dumps(context, indent=2)}

Available tools:
{self._get_tools_description()}

Create a step-by-step plan to accomplish this task. For each step, specify:
1. The tool to use
2. The parameters for the tool
3. The expected outcome

Respond with a JSON object containing:
- "steps": array of step objects with "tool", "parameters", and "description"
- "reasoning": explanation of the plan

Example format:
{{
  "steps": [
    {{
      "tool": "document_search",
      "parameters": {{"query": "react components", "top_k": 5}},
      "description": "Search for relevant React component examples"
    }}
  ],
  "reasoning": "First search for examples, then generate code"
}} [/INST]"""

        response = await self.llm_model.generate(planning_prompt, max_tokens=1024)

        try:
            plan = json.loads(response)
            return plan
        except json.JSONDecodeError:
            # Fallback plan if JSON parsing fails
            return {
                "steps": [
                    {
                        "tool": "code_generation",
                        "parameters": {"instruction": task},
                        "description": f"Generate code for: {task}",
                    }
                ],
                "reasoning": "Fallback plan due to parsing error",
            }

    async def _execute_step(
        self, step: Dict[str, Any], context: Dict[str, Any], user_id: str
    ) -> Dict[str, Any]:
        """Execute a single step in the plan."""
        tool_name = step.get("tool")
        parameters = step.get("parameters", {})

        if tool_name not in self.tools:
            return {
                "success": False,
                "error": f"Unknown tool: {tool_name}",
                "step": step,
            }

        # Add user_id to parameters
        parameters["user_id"] = user_id

        try:
            result = await self.tools[tool_name].execute(**parameters)
            result["step"] = step
            return result
        except Exception as e:
            logger.error("Step execution failed", error=str(e), step=step)
            return {"success": False, "error": str(e), "step": step}

    async def _generate_final_response(
        self, task: str, results: List[Dict[str, Any]], context: Dict[str, Any]
    ) -> str:
        """Generate a final response based on the task execution results."""
        response_prompt = f"""<s>[INST] You are an AI agent that has completed a task. Generate a comprehensive response.

Original Task: {task}
Context: {json.dumps(context, indent=2)}

Execution Results:
{json.dumps(results, indent=2)}

Provide a clear, helpful response that:
1. Summarizes what was accomplished
2. Highlights key results or outputs
3. Provides any relevant code, files, or information generated
4. Suggests next steps if appropriate

Be concise but comprehensive. [/INST]"""

        return await self.llm_model.generate(response_prompt, max_tokens=1024)

    def _get_tools_description(self) -> str:
        """Get description of available tools."""
        descriptions = []
        for tool_name, tool in self.tools.items():
            descriptions.append(f"- {tool_name}: {tool.description}")
        return "\n".join(descriptions)

    async def chat(
        self, message: str, user_id: str, include_rag: bool = True
    ) -> Dict[str, Any]:
        """Chat with the AI agent."""
        # Add to conversation history
        self.conversation_history.append({"role": "user", "content": message})

        # Get relevant context from RAG if enabled
        context = {}
        if include_rag:
            try:
                documents = await self.rag_system.retrieve(
                    query=message, top_k=3, user_id=user_id
                )
                if documents:
                    context["relevant_documents"] = documents
            except Exception as e:
                logger.error("RAG retrieval failed in chat", error=str(e))

        # Generate response
        chat_prompt = self._build_chat_prompt(message, context)
        response = await self.llm_model.generate(chat_prompt, max_tokens=512)

        # Add to conversation history
        self.conversation_history.append({"role": "assistant", "content": response})

        return {"response": response, "context": context, "user_id": user_id}

    def _build_chat_prompt(self, message: str, context: Dict[str, Any]) -> str:
        """Build chat prompt with context."""
        prompt = "<s>[INST] You are a helpful AI assistant for Promptzy, a platform for generating full-stack applications.\n\n"

        if context.get("relevant_documents"):
            prompt += "Relevant context from your knowledge base:\n"
            for doc in context["relevant_documents"]:
                prompt += f"- {doc['content'][:200]}...\n"
            prompt += "\n"

        prompt += f"User message: {message}\n\n"
        prompt += "Provide a helpful response. If the user is asking about code generation or MERN stack development, offer to help with specific tools. [/INST]"

        return prompt

    def get_agent_info(self) -> Dict[str, Any]:
        """Get agent information."""
        return {
            "tools": list(self.tools.keys()),
            "conversation_length": len(self.conversation_history),
            "rag_enabled": bool(self.rag_system),
        }
