"""
Multi-Agent Orchestration System using CrewAI
Coordinates specialized agents for full-stack project generation
"""

import json
import logging
from typing import Dict, List, Any, Optional
from dataclasses import dataclass
from enum import Enum
import uuid
from datetime import datetime

from crewai import Agent, Task, Crew, Process
from crewai.tools import BaseTool

logger = logging.getLogger(__name__)


class AgentType(Enum):
    """Types of specialized agents"""

    PROJECT_MANAGER = "project_manager"
    FRONTEND_SPECIALIST = "frontend_specialist"
    BACKEND_SPECIALIST = "backend_specialist"
    DATABASE_SPECIALIST = "database_specialist"
    DEVOPS_SPECIALIST = "devops_specialist"
    SECURITY_SPECIALIST = "security_specialist"
    TESTING_SPECIALIST = "testing_specialist"
    DOCUMENTATION_SPECIALIST = "documentation_specialist"


@dataclass
class ProjectContext:
    """Context shared between agents"""

    project_id: str
    description: str
    requirements: List[str]
    tech_stack: Dict[str, Any]
    user_preferences: Dict[str, Any]
    generated_files: Dict[str, str]
    agent_outputs: Dict[str, Any]
    collaboration_log: List[Dict[str, Any]]


class ProjectGenerationTool(BaseTool):
    """Tool for agents to generate project files"""

    name: str = "generate_project_file"
    description: str = "Generate a specific file for the project"

    def _run(self, file_path: str, content: str, file_type: str = "code") -> str:
        """Generate a project file"""
        return f"Generated {file_type} file at {file_path}"


class CodeReviewTool(BaseTool):
    """Tool for agents to review code"""

    name: str = "review_code"
    description: str = "Review code for quality, security, and best practices"

    def _run(self, code: str, file_path: str, review_type: str = "general") -> str:
        """Review code and provide feedback"""
        return f"Code review completed for {file_path}"


class CollaborationTool(BaseTool):
    """Tool for agents to collaborate and share information"""

    name: str = "collaborate"
    description: str = "Share information with other agents"

    def _run(
        self, message: str, target_agent: str, data: Optional[Dict[str, Any]] = None
    ) -> str:
        """Share information with another agent"""
        return f"Information shared with {target_agent}"


class MultiAgentOrchestrator:
    """Orchestrates multiple specialized agents for project generation"""

    def __init__(self, llm_service, config: Dict[str, Any]):
        self.llm_service = llm_service
        self.config = config
        self.agents: Dict[AgentType, Agent] = {}
        self.tools = [ProjectGenerationTool(), CodeReviewTool(), CollaborationTool()]
        self._initialize_agents()

    def _initialize_agents(self):
        """Initialize all specialized agents"""

        # Project Manager Agent
        self.agents[AgentType.PROJECT_MANAGER] = Agent(
            role="Senior Project Manager",
            goal="Orchestrate the entire project development process and ensure all components work together seamlessly",
            backstory="""You are an experienced project manager with deep technical knowledge. 
            You coordinate between different specialists to ensure the final product meets all requirements.
            You understand both business and technical aspects of software development.""",
            verbose=True,
            allow_delegation=True,
            tools=self.tools,
            llm=self.llm_service.get_llm(),
        )

        # Frontend Specialist Agent
        self.agents[AgentType.FRONTEND_SPECIALIST] = Agent(
            role="Senior Frontend Developer",
            goal="Create modern, responsive, and user-friendly frontend applications",
            backstory="""You are a senior frontend developer with expertise in React, Next.js, TypeScript, 
            and modern CSS frameworks. You create beautiful, accessible, and performant user interfaces.
            You understand UX/UI principles and implement best practices for frontend development.""",
            verbose=True,
            tools=self.tools,
            llm=self.llm_service.get_llm(),
        )

        # Backend Specialist Agent
        self.agents[AgentType.BACKEND_SPECIALIST] = Agent(
            role="Senior Backend Developer",
            goal="Design and implement robust, scalable backend APIs and services",
            backstory="""You are a senior backend developer with expertise in Node.js, Express, 
            database design, and API development. You create secure, performant, and maintainable 
            backend systems that can scale with business needs.""",
            verbose=True,
            tools=self.tools,
            llm=self.llm_service.get_llm(),
        )

        # Database Specialist Agent
        self.agents[AgentType.DATABASE_SPECIALIST] = Agent(
            role="Database Architect",
            goal="Design optimal database schemas and data management strategies",
            backstory="""You are a database architect with expertise in PostgreSQL, MongoDB, 
            Redis, and data modeling. You design efficient database schemas, optimize queries, 
            and ensure data integrity and security.""",
            verbose=True,
            tools=self.tools,
            llm=self.llm_service.get_llm(),
        )

        # DevOps Specialist Agent
        self.agents[AgentType.DEVOPS_SPECIALIST] = Agent(
            role="DevOps Engineer",
            goal="Set up deployment, monitoring, and infrastructure for the project",
            backstory="""You are a DevOps engineer with expertise in Docker, Kubernetes, CI/CD, 
            cloud platforms, and infrastructure as code. You ensure applications are deployed 
            reliably and can scale efficiently.""",
            verbose=True,
            tools=self.tools,
            llm=self.llm_service.get_llm(),
        )

        # Security Specialist Agent
        self.agents[AgentType.SECURITY_SPECIALIST] = Agent(
            role="Security Engineer",
            goal="Ensure the application follows security best practices and is protected against common vulnerabilities",
            backstory="""You are a security engineer with expertise in application security, 
            OWASP guidelines, authentication, authorization, and data protection. You identify 
            and mitigate security risks throughout the development process.""",
            verbose=True,
            tools=self.tools,
            llm=self.llm_service.get_llm(),
        )

        # Testing Specialist Agent
        self.agents[AgentType.TESTING_SPECIALIST] = Agent(
            role="QA Engineer",
            goal="Create comprehensive test suites and ensure code quality",
            backstory="""You are a QA engineer with expertise in unit testing, integration testing, 
            end-to-end testing, and test automation. You ensure the application is reliable, 
            performant, and bug-free.""",
            verbose=True,
            tools=self.tools,
            llm=self.llm_service.get_llm(),
        )

        # Documentation Specialist Agent
        self.agents[AgentType.DOCUMENTATION_SPECIALIST] = Agent(
            role="Technical Writer",
            goal="Create comprehensive documentation for the project",
            backstory="""You are a technical writer with expertise in creating clear, 
            comprehensive documentation for developers and users. You write API documentation, 
            setup guides, and user manuals that make the project easy to understand and use.""",
            verbose=True,
            tools=self.tools,
            llm=self.llm_service.get_llm(),
        )

    async def generate_project(self, context: ProjectContext) -> Dict[str, Any]:
        """Generate a complete project using multi-agent collaboration"""

        logger.info(
            f"Starting multi-agent project generation for project {context.project_id}"
        )

        # Create tasks for each agent
        tasks = self._create_tasks(context)

        # Create and run the crew
        crew = Crew(
            agents=list(self.agents.values()),
            tasks=tasks,
            process=Process.hierarchical,
            manager_agent=self.agents[AgentType.PROJECT_MANAGER],
            verbose=True,
        )

        try:
            # Execute the crew
            result = crew.kickoff()

            # Process results
            generated_project = self._process_results(result, context)

            logger.info(
                f"Multi-agent project generation completed for project {context.project_id}"
            )
            return generated_project

        except Exception as e:
            logger.error(f"Error in multi-agent project generation: {str(e)}")
            raise

    def _create_tasks(self, context: ProjectContext) -> List[Task]:
        """Create tasks for each agent"""

        tasks = []

        # Project Manager Task
        tasks.append(
            Task(
                description=f"""
            As the Project Manager, coordinate the development of a {context.description} project.
            
            Requirements: {', '.join(context.requirements)}
            Tech Stack: {json.dumps(context.tech_stack, indent=2)}
            User Preferences: {json.dumps(context.user_preferences, indent=2)}
            
            Your responsibilities:
            1. Analyze requirements and create a comprehensive project plan
            2. Coordinate with all specialist agents
            3. Ensure all components integrate properly
            4. Review final deliverables for completeness
            5. Create project structure and file organization
            
            Collaborate with all agents to ensure the project meets all requirements.
            """,
                agent=self.agents[AgentType.PROJECT_MANAGER],
                expected_output="Comprehensive project plan and coordination summary",
            )
        )

        # Frontend Specialist Task
        tasks.append(
            Task(
                description=f"""
            As the Frontend Specialist, create the frontend application for: {context.description}
            
            Requirements: {', '.join(context.requirements)}
            Tech Stack: {json.dumps(context.tech_stack, indent=2)}
            
            Your responsibilities:
            1. Design and implement the user interface
            2. Create responsive and accessible components
            3. Implement state management and routing
            4. Ensure optimal performance and user experience
            5. Integrate with backend APIs
            
            Generate all necessary frontend files including components, pages, styles, and configuration.
            """,
                agent=self.agents[AgentType.FRONTEND_SPECIALIST],
                expected_output="Complete frontend application with all necessary files",
            )
        )

        # Backend Specialist Task
        tasks.append(
            Task(
                description=f"""
            As the Backend Specialist, create the backend API for: {context.description}
            
            Requirements: {', '.join(context.requirements)}
            Tech Stack: {json.dumps(context.tech_stack, indent=2)}
            
            Your responsibilities:
            1. Design and implement RESTful APIs
            2. Create authentication and authorization systems
            3. Implement business logic and data processing
            4. Ensure API security and performance
            5. Create middleware and utilities
            
            Generate all necessary backend files including routes, controllers, models, and middleware.
            """,
                agent=self.agents[AgentType.BACKEND_SPECIALIST],
                expected_output="Complete backend API with all necessary files",
            )
        )

        # Database Specialist Task
        tasks.append(
            Task(
                description=f"""
            As the Database Specialist, design the database schema for: {context.description}
            
            Requirements: {', '.join(context.requirements)}
            Tech Stack: {json.dumps(context.tech_stack, indent=2)}
            
            Your responsibilities:
            1. Design optimal database schema
            2. Create migration scripts
            3. Implement data models and relationships
            4. Optimize for performance and scalability
            5. Ensure data integrity and security
            
            Generate database schemas, migrations, models, and seed data.
            """,
                agent=self.agents[AgentType.DATABASE_SPECIALIST],
                expected_output="Complete database design with schemas and migrations",
            )
        )

        # DevOps Specialist Task
        tasks.append(
            Task(
                description=f"""
            As the DevOps Specialist, set up deployment and infrastructure for: {context.description}
            
            Requirements: {', '.join(context.requirements)}
            Tech Stack: {json.dumps(context.tech_stack, indent=2)}
            
            Your responsibilities:
            1. Create Docker configuration
            2. Set up CI/CD pipelines
            3. Configure monitoring and logging
            4. Create deployment scripts
            5. Set up environment configurations
            
            Generate Docker files, deployment scripts, and infrastructure configuration.
            """,
                agent=self.agents[AgentType.DEVOPS_SPECIALIST],
                expected_output="Complete DevOps setup with Docker and deployment configuration",
            )
        )

        # Security Specialist Task
        tasks.append(
            Task(
                description=f"""
            As the Security Specialist, ensure security best practices for: {context.description}
            
            Requirements: {', '.join(context.requirements)}
            Tech Stack: {json.dumps(context.tech_stack, indent=2)}
            
            Your responsibilities:
            1. Implement authentication and authorization
            2. Add input validation and sanitization
            3. Configure security headers and CORS
            4. Implement rate limiting and protection
            5. Add security middleware and utilities
            
            Review all code for security vulnerabilities and implement necessary protections.
            """,
                agent=self.agents[AgentType.SECURITY_SPECIALIST],
                expected_output="Security implementation and vulnerability assessment",
            )
        )

        # Testing Specialist Task
        tasks.append(
            Task(
                description=f"""
            As the Testing Specialist, create comprehensive tests for: {context.description}
            
            Requirements: {', '.join(context.requirements)}
            Tech Stack: {json.dumps(context.tech_stack, indent=2)}
            
            Your responsibilities:
            1. Create unit tests for all components
            2. Implement integration tests
            3. Add end-to-end tests
            4. Set up test automation
            5. Ensure code coverage and quality
            
            Generate test files and testing configuration for the entire project.
            """,
                agent=self.agents[AgentType.TESTING_SPECIALIST],
                expected_output="Complete test suite with unit, integration, and e2e tests",
            )
        )

        # Documentation Specialist Task
        tasks.append(
            Task(
                description=f"""
            As the Documentation Specialist, create comprehensive documentation for: {context.description}
            
            Requirements: {', '.join(context.requirements)}
            Tech Stack: {json.dumps(context.tech_stack, indent=2)}
            
            Your responsibilities:
            1. Create README with setup instructions
            2. Write API documentation
            3. Create user guides and tutorials
            4. Document deployment procedures
            5. Add inline code documentation
            
            Generate comprehensive documentation for developers and users.
            """,
                agent=self.agents[AgentType.DOCUMENTATION_SPECIALIST],
                expected_output="Complete project documentation including README, API docs, and guides",
            )
        )

        return tasks

    def _process_results(self, result: Any, context: ProjectContext) -> Dict[str, Any]:
        """Process the results from multi-agent collaboration"""

        return {
            "project_id": context.project_id,
            "generated_at": datetime.utcnow().isoformat(),
            "description": context.description,
            "requirements": context.requirements,
            "tech_stack": context.tech_stack,
            "files": context.generated_files,
            "agent_outputs": context.agent_outputs,
            "collaboration_log": context.collaboration_log,
            "result": str(result),
            "status": "completed",
        }

    async def get_agent_status(self, project_id: str) -> Dict[str, Any]:
        """Get the status of agents for a specific project"""

        return {
            "project_id": project_id,
            "agents": {
                agent_type.value: {
                    "status": "active",
                    "last_activity": datetime.utcnow().isoformat(),
                    "tasks_completed": 0,
                    "current_task": None,
                }
                for agent_type in AgentType
            },
            "overall_status": "in_progress",
        }

    async def collaborate_agents(
        self, project_id: str, message: str, from_agent: AgentType, to_agent: AgentType
    ) -> Dict[str, Any]:
        """Enable direct collaboration between agents"""

        collaboration_entry = {
            "timestamp": datetime.utcnow().isoformat(),
            "from_agent": from_agent.value,
            "to_agent": to_agent.value,
            "message": message,
            "project_id": project_id,
        }

        logger.info(
            f"Agent collaboration: {from_agent.value} -> {to_agent.value}: {message}"
        )

        return {
            "collaboration_id": str(uuid.uuid4()),
            "entry": collaboration_entry,
            "status": "sent",
        }
