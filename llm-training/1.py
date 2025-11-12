#!/usr/bin/env python3
"""
Synthetic Dataset Generator for Promptzy
Uses GPT-4 to bootstrap large instruction datasets for MERN tasks
"""

import asyncio
import json
import logging
import os
import random
import time
from datetime import datetime
from typing import Dict, List, Optional
import openai
from openai import AsyncOpenAI
from dataclasses import dataclass, asdict
from pathlib import Path

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)


@dataclass
class MERNTask:
    """Represents a MERN stack development task"""

    id: str
    title: str
    description: str
    category: str
    complexity: str  # beginner, intermediate, advanced
    requirements: List[str]
    expected_output: str
    test_cases: List[str]
    implementation_notes: str
    created_at: str


@dataclass
class CodeExample:
    """Represents a code example for a MERN task"""

    task_id: str
    language: str  # javascript, typescript, python, etc.
    file_path: str
    code: str
    explanation: str
    dependencies: List[str]


class SyntheticDatasetGenerator:
    """Generates synthetic datasets for MERN stack tasks using GPT-4"""

    def __init__(self, openai_api_key: str, output_dir: str = "data/synthetic"):
        self.output_dir = Path(output_dir)
        self.output_dir.mkdir(parents=True, exist_ok=True)

        # Initialize OpenAI client
        self.client = AsyncOpenAI(api_key=openai_api_key)

        # MERN task categories and templates
        self.categories = {
            "authentication": {
                "templates": [
                    "Implement user authentication with JWT",
                    "Create login and registration forms",
                    "Add password reset functionality",
                    "Implement OAuth with Google/GitHub",
                    "Add role-based access control",
                ],
                "complexity_levels": ["beginner", "intermediate", "advanced"],
            },
            "crud_operations": {
                "templates": [
                    "Create a REST API for {entity} management",
                    "Build CRUD operations for {entity}",
                    "Implement data validation and error handling",
                    "Add pagination and filtering",
                    "Create admin dashboard for {entity} management",
                ],
                "complexity_levels": ["beginner", "intermediate", "advanced"],
            },
            "real_time_features": {
                "templates": [
                    "Implement real-time chat functionality",
                    "Add live notifications system",
                    "Create collaborative editing features",
                    "Build real-time dashboard updates",
                    "Implement WebSocket connections",
                ],
                "complexity_levels": ["intermediate", "advanced"],
            },
            "e_commerce": {
                "templates": [
                    "Build shopping cart functionality",
                    "Implement payment processing",
                    "Create product catalog with search",
                    "Add order management system",
                    "Build customer dashboard",
                ],
                "complexity_levels": ["intermediate", "advanced"],
            },
            "data_visualization": {
                "templates": [
                    "Create interactive charts and graphs",
                    "Build data dashboard with filters",
                    "Implement data export functionality",
                    "Add real-time data updates",
                    "Create custom data visualization components",
                ],
                "complexity_levels": ["intermediate", "advanced"],
            },
        }

        self.entities = [
            "users",
            "products",
            "orders",
            "posts",
            "comments",
            "categories",
            "inventory",
            "customers",
            "reviews",
            "notifications",
            "messages",
            "files",
            "projects",
            "tasks",
            "teams",
            "organizations",
        ]

    async def generate_task(
        self, category: str, template: str, complexity: str
    ) -> Optional[MERNTask]:
        """Generate a single MERN task using GPT-4"""

        # Prepare the prompt
        entity = random.choice(self.entities)
        template_with_entity = template.format(entity=entity)

        prompt = f"""
        Generate a comprehensive MERN stack development task with the following specifications:
        
        Category: {category}
        Template: {template_with_entity}
        Complexity: {complexity}
        
        Please provide a detailed task specification including:
        1. A clear, descriptive title
        2. Detailed description of what needs to be built
        3. Specific requirements and features
        4. Expected output/deliverables
        5. Test cases to validate the implementation
        6. Implementation notes and best practices
        
        Format the response as a JSON object with the following structure:
        {{
            "title": "Task title",
            "description": "Detailed description",
            "requirements": ["requirement1", "requirement2", ...],
            "expected_output": "What should be delivered",
            "test_cases": ["test1", "test2", ...],
            "implementation_notes": "Notes and best practices"
        }}
        """

        try:
            response = await self.client.chat.completions.create(
                model="gpt-4",
                messages=[
                    {
                        "role": "system",
                        "content": "You are an expert MERN stack developer and technical writer. Generate detailed, practical development tasks.",
                    },
                    {"role": "user", "content": prompt},
                ],
                max_tokens=1500,
                temperature=0.7,
            )

            if not response or not response.choices:
                return None

            content = response.choices[0].message.content
            if not content:
                return None

            # Parse JSON response
            task_data = json.loads(content)

            # Create MERNTask object
            task = MERNTask(
                id=f"task_{int(time.time())}_{random.randint(1000, 9999)}",
                title=task_data["title"],
                description=task_data["description"],
                category=category,
                complexity=complexity,
                requirements=task_data["requirements"],
                expected_output=task_data["expected_output"],
                test_cases=task_data["test_cases"],
                implementation_notes=task_data["implementation_notes"],
                created_at=datetime.now().isoformat(),
            )

            return task

        except Exception as e:
            logger.error(f"Error generating task: {e}")
            return None

    async def generate_code_examples(self, task: MERNTask) -> List[CodeExample]:
        """Generate code examples for a MERN task"""

        examples = []

        # Generate examples for different parts of the MERN stack
        code_prompts = [
            {
                "language": "javascript",
                "file_path": "frontend/src/components/",
                "description": "React component implementation",
            },
            {
                "language": "javascript",
                "file_path": "backend/routes/",
                "description": "Express.js API route implementation",
            },
            {
                "language": "sql",
                "file_path": "database/migrations/",
                "description": "Database schema and migrations",
            },
            {
                "language": "javascript",
                "file_path": "frontend/src/services/",
                "description": "API service layer",
            },
        ]

        for prompt_info in code_prompts:
            try:
                code_prompt = f"""
                Generate a {prompt_info['description']} for the following MERN stack task:
                
                Title: {task.title}
                Description: {task.description}
                Requirements: {', '.join(task.requirements)}
                
                Please provide:
                1. Complete, working code
                2. Clear explanation of the implementation
                3. Required dependencies
                4. Usage examples
                
                Format as JSON:
                {{
                    "code": "complete code here",
                    "explanation": "explanation of the code",
                    "dependencies": ["dep1", "dep2", ...],
                    "usage": "how to use this code"
                }}
                """

                response = await self.client.chat.completions.create(
                    model="gpt-4",
                    messages=[
                        {
                            "role": "system",
                            "content": f"You are an expert {prompt_info['language']} developer. Generate clean, production-ready code.",
                        },
                        {"role": "user", "content": code_prompt},
                    ],
                    max_tokens=2000,
                    temperature=0.5,
                )
                if not response or not response.choices:
                    continue

                content = response.choices[0].message.content
                if not content:
                    continue
                
                code_data = json.loads(content)

                example = CodeExample(
                    task_id=task.id,
                    language=prompt_info["language"],
                    file_path=prompt_info["file_path"],
                    code=code_data["code"],
                    explanation=code_data["explanation"],
                    dependencies=code_data["dependencies"],
                )

                examples.append(example)

            except Exception as e:
                logger.error(f"Error generating code example: {e}")
                continue

        return examples

    async def generate_dataset(self, num_tasks: int = 100) -> Dict:
        """Generate a complete synthetic dataset"""

        logger.info(f"Generating {num_tasks} synthetic MERN tasks...")

        tasks = []
        code_examples = []

        # Generate tasks
        for i in range(num_tasks):
            # Select random category and template
            category = random.choice(list(self.categories.keys()))
            template = random.choice(self.categories[category]["templates"])
            complexity = random.choice(self.categories[category]["complexity_levels"])

            # Generate task
            task = await self.generate_task(category, template, complexity)
            if task:
                tasks.append(task)

                # Generate code examples for the task
                examples = await self.generate_code_examples(task)
                code_examples.extend(examples)

            # Rate limiting
            await asyncio.sleep(1)

            if (i + 1) % 10 == 0:
                logger.info(f"Generated {i + 1}/{num_tasks} tasks")

        # Create dataset
        dataset = {
            "metadata": {
                "generated_at": datetime.now().isoformat(),
                "total_tasks": len(tasks),
                "total_code_examples": len(code_examples),
                "categories": list(self.categories.keys()),
                "generator_version": "1.0.0",
            },
            "tasks": [asdict(task) for task in tasks],
            "code_examples": [asdict(example) for example in code_examples],
        }

        return dataset

    def save_dataset(self, dataset: Dict, filename: Optional[str] = None) -> str:
        """Save dataset to JSON file"""

        if filename is None:
            timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
            filename = f"synthetic_dataset_{timestamp}.json"

        filepath = self.output_dir / filename

        with open(filepath, "w", encoding="utf-8") as f:
            json.dump(dataset, f, indent=2, ensure_ascii=False)

        logger.info(f"Dataset saved to {filepath}")
        return str(filepath)

    def convert_to_training_format(self, dataset: Dict) -> List[Dict]:
        """Convert dataset to training format for fine-tuning"""

        training_data = []

        for task in dataset["tasks"]:
            # Create instruction-following examples
            instruction = f"Create a MERN stack application for: {task['title']}\n\nDescription: {task['description']}\n\nRequirements: {', '.join(task['requirements'])}"

            # Combine code examples for this task
            task_examples = [
                ex for ex in dataset["code_examples"] if ex["task_id"] == task["id"]
            ]

            if task_examples:
                response = "Here's the complete MERN stack implementation:\n\n"

                for example in task_examples:
                    response += f"## {example['file_path']}\n"
                    response += f"```{example['language']}\n{example['code']}\n```\n"
                    response += f"**Explanation:** {example['explanation']}\n\n"

                training_data.append(
                    {"instruction": instruction, "input": "", "output": response}
                )

        return training_data

    async def generate_and_save(
        self, num_tasks: int = 100, save_training_format: bool = True
    ):
        """Generate dataset and save in multiple formats"""

        # Generate dataset
        dataset = await self.generate_dataset(num_tasks)

        # Save original dataset
        original_file = self.save_dataset(dataset)

        if save_training_format:
            # Convert to training format
            training_data = self.convert_to_training_format(dataset)

            # Save training format
            timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
            training_file = self.output_dir / f"training_data_{timestamp}.jsonl"

            with open(training_file, "w", encoding="utf-8") as f:
                for item in training_data:
                    f.write(json.dumps(item, ensure_ascii=False) + "\n")

            logger.info(f"Training data saved to {training_file}")

        return original_file


async def main():
    """Main function to run the synthetic dataset generator"""

    # Configuration
    OPENAI_API_KEY = os.getenv("OPENAI_API_KEY")
    if not OPENAI_API_KEY:
        logger.error("OPENAI_API_KEY environment variable is required")
        return

    NUM_TASKS = int(os.getenv("NUM_TASKS", "50"))
    OUTPUT_DIR = os.getenv("OUTPUT_DIR", "data/synthetic")

    # Create generator
    generator = SyntheticDatasetGenerator(OPENAI_API_KEY, OUTPUT_DIR)

    # Generate dataset
    logger.info("Starting synthetic dataset generation...")
    await generator.generate_and_save(NUM_TASKS)
    logger.info("Dataset generation completed!")


if __name__ == "__main__":
    asyncio.run(main())
