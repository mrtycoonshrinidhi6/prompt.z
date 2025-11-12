"""
Synthetic Dataset Generator for Promptzy (Offline/Ollama)
Uses local ollama gpt-oss:20b model to bootstrap large instruction datasets for MERN tasks
"""

import asyncio
import json
import logging
import os
import random
import time
from datetime import datetime
from typing import Dict, List, Optional
from dataclasses import dataclass, asdict
from pathlib import Path
import requests

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

OLLAMA_MODEL = os.getenv("OLLAMA_MODEL", "gpt-oss:20b")
OLLAMA_HOST = os.getenv("OLLAMA_HOST", "http://localhost:11434")

@dataclass
class MERNTask:
    id: str
    title: str
    description: str
    category: str
    complexity: str
    requirements: List[str]
    expected_output: str
    test_cases: List[str]
    implementation_notes: str
    created_at: str

@dataclass
class CodeExample:
    task_id: str
    language: str
    file_path: str
    code: str
    explanation: str
    dependencies: List[str]

class SyntheticDatasetGeneratorOllama:
    def __init__(self, output_dir: str = "data/synthetic_ollama"):
        self.output_dir = Path(output_dir)
        self.output_dir.mkdir(parents=True, exist_ok=True)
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
            "users", "products", "orders", "posts", "comments", "categories",
            "inventory", "customers", "reviews", "notifications", "messages",
            "files", "projects", "tasks", "teams", "organizations"
        ]

    def ollama_chat(self, prompt: str) -> Optional[str]:
        payload = {
            "model": OLLAMA_MODEL,
            "messages": [
                {"role": "system", "content": "You are an expert MERN stack developer and technical writer. Generate detailed, practical development tasks."},
                {"role": "user", "content": prompt}
            ],
            "stream": False
        }
        try:
            response = requests.post(f"{OLLAMA_HOST}/api/generate", json=payload, timeout=120)
            response.raise_for_status()
            data = response.json()
            return data.get("message", {}).get("content")
        except Exception as e:
            logger.error(f"Ollama chat error: {e}")
            return None

    def ollama_generate(self, prompt: str) -> Optional[str]:
        payload = {
            "model": OLLAMA_MODEL,
            "prompt": prompt,
            "stream": False
        }
        try:
            response = requests.post(f"{OLLAMA_HOST}/api/generate", json=payload, timeout=300)
            response.raise_for_status()
            data = response.json()
            return data.get("response")
        except Exception as e:
            logger.error(f"Ollama generate error: {e}")
            return None

    def generate_task(self, category: str, template: str, complexity: str) -> Optional[MERNTask]:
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
        content = self.ollama_chat(prompt)
        if not content:
            return None
        try:
            task_data = json.loads(content)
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
            logger.error(f"Error parsing task JSON: {e}")
            return None

    def generate_code_examples(self, task: MERNTask) -> List[CodeExample]:
        examples = []
        code_prompts = [
            {"language": "javascript", "file_path": "frontend/src/components/", "description": "React component implementation"},
            {"language": "javascript", "file_path": "backend/routes/", "description": "Express.js API route implementation"},
            {"language": "sql", "file_path": "database/migrations/", "description": "Database schema and migrations"},
            {"language": "javascript", "file_path": "frontend/src/services/", "description": "API service layer"},
        ]
        for prompt_info in code_prompts:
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
            content = self.ollama_chat(code_prompt)
            if not content:
                continue
            try:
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
                logger.error(f"Error parsing code example JSON: {e}")
                continue
        return examples

    def generate_dataset(self, num_tasks: int = 100) -> Dict:
        logger.info(f"Generating {num_tasks} synthetic MERN tasks with ollama {OLLAMA_MODEL}...")
        tasks = []
        code_examples = []
        for i in range(num_tasks):
            category = random.choice(list(self.categories.keys()))
            template = random.choice(self.categories[category]["templates"])
            complexity = random.choice(self.categories[category]["complexity_levels"])
            task = self.generate_task(category, template, complexity)
            if task:
                tasks.append(task)
                examples = self.generate_code_examples(task)
                code_examples.extend(examples)
            time.sleep(1)
            if (i + 1) % 10 == 0:
                logger.info(f"Generated {i + 1}/{num_tasks} tasks")
        dataset = {
            "metadata": {
                "generated_at": datetime.now().isoformat(),
                "total_tasks": len(tasks),
                "total_code_examples": len(code_examples),
                "categories": list(self.categories.keys()),
                "generator_version": "ollama-1.0.0",
                "model": OLLAMA_MODEL,
            },
            "tasks": [asdict(task) for task in tasks],
            "code_examples": [asdict(example) for example in code_examples],
        }
        return dataset

    def save_dataset(self, dataset: Dict, filename: Optional[str] = None) -> str:
        if filename is None:
            timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
            filename = f"synthetic_ollama_dataset_{timestamp}.json"
        filepath = self.output_dir / filename
        with open(filepath, "w", encoding="utf-8") as f:
            json.dump(dataset, f, indent=2, ensure_ascii=False)
        logger.info(f"Dataset saved to {filepath}")
        return str(filepath)

    def convert_to_training_format(self, dataset: Dict) -> List[Dict]:
        training_data = []
        for task in dataset["tasks"]:
            instruction = f"Create a MERN stack application for: {task['title']}\n\nDescription: {task['description']}\n\nRequirements: {', '.join(task['requirements'])}"
            task_examples = [ex for ex in dataset["code_examples"] if ex["task_id"] == task["id"]]
            if task_examples:
                response = "Here's the complete MERN stack implementation:\n\n"
                for example in task_examples:
                    response += f"## {example['file_path']}\n"
                    response += f"```{example['language']}\n{example['code']}\n```\n"
                    response += f"**Explanation:** {example['explanation']}\n\n"
                training_data.append({"instruction": instruction, "input": "", "output": response})
        return training_data

    def generate_and_save(self, num_tasks: int = 100, save_training_format: bool = True):
        dataset = self.generate_dataset(num_tasks)
        original_file = self.save_dataset(dataset)
        if save_training_format:
            training_data = self.convert_to_training_format(dataset)
            timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
            training_file = self.output_dir / f"training_data_{timestamp}.jsonl"
            with open(training_file, "w", encoding="utf-8") as f:
                for item in training_data:
                    f.write(json.dumps(item, ensure_ascii=False) + "\n")
            logger.info(f"Training data saved to {training_file}")
        return original_file

def main():
    NUM_TASKS = int(os.getenv("NUM_TASKS", "5"))
    OUTPUT_DIR = os.getenv("OUTPUT_DIR", "data/synthetic_ollama")
    generator = SyntheticDatasetGeneratorOllama(OUTPUT_DIR)
    logger.info("Starting synthetic dataset generation with ollama...")
    generator.generate_and_save(NUM_TASKS)
    logger.info("Dataset generation completed!")

if __name__ == "__main__":
    main()
