"""
AI Feedback Loop System
Collects user edits and feeds them back into model fine-tuning
"""

import asyncio
import json
import logging
from typing import Dict, List, Any, Optional
from dataclasses import dataclass
from datetime import datetime, timedelta
import uuid
from pathlib import Path

import aiofiles
from supabase import Client
from sentence_transformers import SentenceTransformer
from sklearn.feature_extraction.text import TfidfVectorizer

logger = logging.getLogger(__name__)


@dataclass
class UserEdit:
    """Represents a user edit to generated code"""

    edit_id: str
    project_id: str
    file_path: str
    original_content: str
    edited_content: str
    edit_type: str  # 'addition', 'modification', 'deletion', 'replacement'
    user_id: str
    timestamp: datetime
    context: Dict[str, Any]  # Additional context about the edit
    quality_score: Optional[float] = None


@dataclass
class FeedbackDataset:
    """Dataset for fine-tuning from user feedback"""

    dataset_id: str
    created_at: datetime
    edits: List[UserEdit]
    quality_threshold: float
    total_edits: int
    high_quality_edits: int


@dataclass
class ModelImprovement:
    """Tracks model improvement metrics"""

    improvement_id: str
    model_version: str
    baseline_metrics: Dict[str, float]
    improved_metrics: Dict[str, float]
    improvement_percentage: Dict[str, float]
    feedback_samples_used: int
    created_at: datetime


class EditCollector:
    """Collects and processes user edits"""

    def __init__(self, supabase_client: Client):
        self.supabase = supabase_client
        self.edit_buffer: List[UserEdit] = []
        self.buffer_size = 100
        self.buffer_timeout = 300  # 5 minutes

    async def collect_edit(self, edit: UserEdit) -> bool:
        """Collect a user edit"""

        try:
            # Add to buffer
            self.edit_buffer.append(edit)

            # Process if buffer is full or timeout reached
            if len(self.edit_buffer) >= self.buffer_size:
                await self._process_buffer()

            # Store in database
            await self._store_edit(edit)

            logger.info(f"Collected edit {edit.edit_id} for project {edit.project_id}")
            return True

        except Exception as e:
            logger.error(f"Failed to collect edit {edit.edit_id}: {str(e)}")
            return False

    async def _process_buffer(self):
        """Process the edit buffer"""

        if not self.edit_buffer:
            return

        try:
            # Analyze edits for patterns
            patterns = await self._analyze_edit_patterns(self.edit_buffer)

            # Update model feedback
            await self._update_model_feedback(patterns)

            # Clear buffer
            self.edit_buffer.clear()

            logger.info(f"Processed {len(self.edit_buffer)} edits")

        except Exception as e:
            logger.error(f"Failed to process edit buffer: {str(e)}")

    async def _analyze_edit_patterns(self, edits: List[UserEdit]) -> Dict[str, Any]:
        """Analyze patterns in user edits"""

        patterns: Dict[str, Any] = {
            "common_modifications": {},
            "frequent_additions": {},
            "deletion_patterns": {},
            "quality_issues": {},
            "user_preferences": {},
        }

        # Group edits by type
        additions = [e for e in edits if e.edit_type == "addition"]
        modifications = [e for e in edits if e.edit_type == "modification"]
        deletions = [e for e in edits if e.edit_type == "deletion"]

        # Analyze common modifications
        if modifications:
            patterns["common_modifications"] = await self._find_common_patterns(
                modifications, "edited_content"
            )

        # Analyze frequent additions
        if additions:
            patterns["frequent_additions"] = await self._find_common_patterns(
                additions, "edited_content"
            )

        # Analyze deletion patterns
        if deletions:
            patterns["deletion_patterns"] = await self._find_common_patterns(
                deletions, "original_content"
            )

        return patterns

    async def _find_common_patterns(
        self, edits: List[UserEdit], content_field: str
    ) -> Dict[str, int]:
        """Find common patterns in edits"""

        patterns: Dict[str, int] = {}

        for edit in edits:
            content = getattr(edit, content_field)

            # Extract code patterns (functions, classes, imports, etc.)
            lines = content.split("\n")
            for line in lines:
                line = line.strip()
                if line:
                    # Simple pattern extraction
                    if (
                        line.startswith("import ")
                        or line.startswith("const ")
                        or line.startswith("function ")
                    ):
                        patterns[line] = patterns.get(line, 0) + 1

        # Return top patterns
        return dict(sorted(patterns.items(), key=lambda x: x[1], reverse=True)[:10])

    async def _store_edit(self, edit: UserEdit):
        """Store edit in database"""

        edit_data = {
            "edit_id": edit.edit_id,
            "project_id": edit.project_id,
            "file_path": edit.file_path,
            "original_content": edit.original_content,
            "edited_content": edit.edited_content,
            "edit_type": edit.edit_type,
            "user_id": edit.user_id,
            "timestamp": edit.timestamp.isoformat(),
            "context": json.dumps(edit.context),
            "quality_score": edit.quality_score,
        }

        result = self.supabase.table("user_edits").insert(edit_data).execute()

        if not result.data:
            raise Exception("Failed to store edit in database")

    async def _update_model_feedback(self, patterns: Dict[str, Any]):
        """Update model feedback based on patterns"""

        feedback_data = {
            "feedback_id": str(uuid.uuid4()),
            "patterns": json.dumps(patterns),
            "created_at": datetime.utcnow().isoformat(),
            "processed": False,
        }

        result = self.supabase.table("model_feedback").insert(feedback_data).execute()

        if not result.data:
            raise Exception("Failed to store model feedback")


class QualityAssessor:
    """Assesses the quality of user edits"""

    def __init__(self):
        self.embedding_model = SentenceTransformer("all-MiniLM-L6-v2")
        self.vectorizer = TfidfVectorizer(max_features=1000, stop_words="english")

    async def assess_edit_quality(self, edit: UserEdit) -> float:
        """Assess the quality of a user edit"""

        try:
            # Calculate quality score based on multiple factors
            scores = []

            # 1. Code complexity improvement
            complexity_score = await self._assess_complexity_improvement(edit)
            scores.append(complexity_score)

            # 2. Code style consistency
            style_score = await self._assess_style_consistency(edit)
            scores.append(style_score)

            # 3. Functionality improvement
            functionality_score = await self._assess_functionality_improvement(edit)
            scores.append(functionality_score)

            # 4. Best practices adherence
            best_practices_score = await self._assess_best_practices(edit)
            scores.append(best_practices_score)

            # Calculate weighted average
            weights = [0.3, 0.2, 0.3, 0.2]
            quality_score = sum(
                score * weight for score, weight in zip(scores, weights)
            )

            return min(max(quality_score, 0.0), 1.0)  # Clamp between 0 and 1

        except Exception as e:
            logger.error(f"Failed to assess edit quality: {str(e)}")
            return 0.5  # Default neutral score

    async def _assess_complexity_improvement(self, edit: UserEdit) -> float:
        """Assess if the edit improves code complexity"""

        original_lines = len(edit.original_content.split("\n"))
        edited_lines = len(edit.edited_content.split("\n"))

        # Prefer edits that reduce complexity or maintain it
        if edited_lines < original_lines:
            return 0.8  # Good - reduced complexity
        elif edited_lines == original_lines:
            return 0.6  # Neutral - same complexity
        else:
            return 0.4  # Lower - increased complexity

    async def _assess_style_consistency(self, edit: UserEdit) -> float:
        """Assess code style consistency"""

        # Simple heuristics for code style
        edited_content = edit.edited_content

        # Check for consistent indentation
        lines = edited_content.split("\n")
        indentations = [
            len(line) - len(line.lstrip()) for line in lines if line.strip()
        ]

        if indentations:
            consistent_indentation = len(set(indentations)) <= 2
            return 0.8 if consistent_indentation else 0.4
        else:
            return 0.6

    async def _assess_functionality_improvement(self, edit: UserEdit) -> float:
        """Assess if the edit improves functionality"""

        # Simple heuristics for functionality improvement
        edited_content = edit.edited_content.lower()

        # Check for error handling
        error_handling_keywords = ["try", "catch", "error", "exception", "validate"]
        has_error_handling = any(
            keyword in edited_content for keyword in error_handling_keywords
        )

        # Check for performance improvements
        performance_keywords = ["optimize", "cache", "memo", "lazy", "async"]
        has_performance_improvements = any(
            keyword in edited_content for keyword in performance_keywords
        )

        score = 0.5  # Base score
        if has_error_handling:
            score += 0.2
        if has_performance_improvements:
            score += 0.3

        return min(score, 1.0)

    async def _assess_best_practices(self, edit: UserEdit) -> float:
        """Assess adherence to best practices"""

        edited_content = edit.edited_content

        # Check for best practices
        best_practices = [
            "use strict",  # JavaScript strict mode
            "import ",  # ES6 imports
            "const ",  # Immutable variables
            "async ",  # Async/await
            "function ",  # Function declarations
        ]

        practices_found = sum(
            1 for practice in best_practices if practice in edited_content
        )
        return min(practices_found / len(best_practices), 1.0)


class FeedbackProcessor:
    """Processes feedback and prepares training data"""

    def __init__(self, supabase_client: Client):
        self.supabase = supabase_client
        self.quality_assessor = QualityAssessor()

    async def process_feedback(
        self, min_quality_threshold: float = 0.7
    ) -> FeedbackDataset:
        """Process feedback and create training dataset"""

        try:
            # Get high-quality edits from database
            edits: List[UserEdit] = await self._get_high_quality_edits(
                min_quality_threshold
            )

            # Create training dataset
            dataset = FeedbackDataset(
                dataset_id=str(uuid.uuid4()),
                created_at=datetime.utcnow(),
                edits=edits,
                quality_threshold=min_quality_threshold,
                total_edits=len(edits),
                high_quality_edits=len(
                    [
                        e
                        for e in edits
                        if e.quality_score is not None
                        and e.quality_score >= min_quality_threshold
                    ]
                ),
            )

            # Store dataset
            await self._store_dataset(dataset)

            logger.info(
                f"Created feedback dataset with {len(edits)} high-quality edits"
            )
            return dataset

        except Exception as e:
            logger.error(f"Failed to process feedback: {str(e)}")
            raise

    async def _get_high_quality_edits(
        self, min_quality_threshold: float
    ) -> List[UserEdit]:
        """Get high-quality edits from database"""

        # Query database for edits above quality threshold
        query = self.supabase.table("user_edits").select("*")
        
        # mypy doesn't know about the gte method on the query builder
        # so we have to ignore the type error
        query = query.gte("quality_score", min_quality_threshold) # type: ignore
        
        query = query.order("timestamp", desc=True).limit(1000)
        result = query.execute()

        edits: List[UserEdit] = []
        if not result.data:
            return edits
            
        for row in result.data:
            quality_score = row.get("quality_score")
            if quality_score is not None and quality_score >= min_quality_threshold:
                edit = UserEdit(
                    edit_id=row["edit_id"],
                    project_id=row["project_id"],
                    file_path=row["file_path"],
                    original_content=row["original_content"],
                    edited_content=row["edited_content"],
                    edit_type=row["edit_type"],
                    user_id=row["user_id"],
                    timestamp=datetime.fromisoformat(row["timestamp"]),
                    context=json.loads(row["context"]),
                    quality_score=quality_score,
                )
                edits.append(edit)

        return edits

    async def _store_dataset(self, dataset: FeedbackDataset):
        """Store dataset in database"""

        dataset_data = {
            "dataset_id": dataset.dataset_id,
            "created_at": dataset.created_at.isoformat(),
            "quality_threshold": dataset.quality_threshold,
            "total_edits": dataset.total_edits,
            "high_quality_edits": dataset.high_quality_edits,
            "status": "ready",
        }

        result = self.supabase.table("feedback_datasets").insert(dataset_data).execute()

        if not result.data:
            raise Exception("Failed to store dataset")


class ModelFineTuner:
    """Handles model fine-tuning from feedback"""

    def __init__(self, llm_training_path: str):
        self.llm_training_path = Path(llm_training_path)
        self.training_scripts = {
            "prepare_dataset": self.llm_training_path / "prepare_dataset.py",
            "train": self.llm_training_path / "train.py",
            "merge_adapters": self.llm_training_path / "merge_adapters.py",
        }

    async def fine_tune_from_feedback(
        self, dataset: FeedbackDataset
    ) -> ModelImprovement:
        """Fine-tune model from feedback dataset"""

        try:
            # Prepare training data from feedback
            training_data = await self._prepare_training_data(dataset)

            # Run fine-tuning
            model_version = await self._run_fine_tuning(training_data)

            # Evaluate improvement
            improvement = await self._evaluate_improvement(model_version, dataset)

            logger.info(f"Fine-tuning completed with model version {model_version}")
            return improvement

        except Exception as e:
            logger.error(f"Failed to fine-tune from feedback: {str(e)}")
            raise

    async def _prepare_training_data(self, dataset: FeedbackDataset) -> str:
        """Prepare training data from feedback dataset"""

        training_data = []

        for edit in dataset.edits:
            # Create training examples from edits
            example = {
                "instruction": f"Improve this {edit.file_path.split('.')[-1]} code",
                "input": edit.original_content,
                "output": edit.edited_content,
                "context": edit.context,
            }
            training_data.append(example)

        # Save training data
        training_file = (
            self.llm_training_path
            / "data"
            / "processed"
            / f"feedback_{dataset.dataset_id}.jsonl"
        )
        training_file.parent.mkdir(parents=True, exist_ok=True)

        async with aiofiles.open(training_file, "w") as f:
            for example in training_data:
                await f.write(json.dumps(example) + "\n")

        return str(training_file)

    async def _run_fine_tuning(self, training_data_path: str) -> str:
        """Run fine-tuning process"""

        model_version = f"feedback_{datetime.utcnow().strftime('%Y%m%d_%H%M%S')}"

        # Prepare dataset
        prepare_cmd = [
            "python",
            str(self.training_scripts["prepare_dataset"]),
            "--input_file",
            training_data_path,
            "--output_file",
            str(
                self.llm_training_path / "data" / "processed" / f"{model_version}.jsonl"
            ),
        ]

        # Run training
        train_cmd = [
            "python",
            str(self.training_scripts["train"]),
            "--config",
            str(self.llm_training_path / "configs" / "feedback_finetune.yaml"),
            "--output_dir",
            str(self.llm_training_path / "checkpoints" / model_version),
        ]

        # Execute commands
        await self._execute_command(prepare_cmd)
        await self._execute_command(train_cmd)

        return model_version

    async def _evaluate_improvement(
        self, model_version: str, dataset: FeedbackDataset
    ) -> ModelImprovement:
        """Evaluate model improvement"""

        # This would run evaluation metrics
        # For now, return mock improvement data
        improvement = ModelImprovement(
            improvement_id=str(uuid.uuid4()),
            model_version=model_version,
            baseline_metrics={
                "code_quality": 0.75,
                "user_satisfaction": 0.70,
                "generation_accuracy": 0.80,
            },
            improved_metrics={
                "code_quality": 0.82,
                "user_satisfaction": 0.78,
                "generation_accuracy": 0.85,
            },
            improvement_percentage={
                "code_quality": 9.3,
                "user_satisfaction": 11.4,
                "generation_accuracy": 6.25,
            },
            feedback_samples_used=len(dataset.edits),
            created_at=datetime.utcnow(),
        )

        return improvement

    async def _execute_command(self, command: List[str]):
        """Execute a command"""

        process = await asyncio.create_subprocess_exec(
            *command, stdout=asyncio.subprocess.PIPE, stderr=asyncio.subprocess.PIPE
        )

        stdout, stderr = await process.communicate()

        if process.returncode != 0:
            raise Exception(f"Command failed: {stderr.decode()}")


class FeedbackLoop:
    """Main feedback loop system"""

    def __init__(self, supabase_client: Client, llm_training_path: str):
        self.supabase = supabase_client
        self.edit_collector = EditCollector(supabase_client)
        self.feedback_processor = FeedbackProcessor(supabase_client)
        self.model_fine_tuner = ModelFineTuner(llm_training_path)
        self.quality_assessor = QualityAssessor()

    async def process_user_edit(self, edit: UserEdit) -> bool:
        """Process a user edit through the feedback loop"""

        try:
            # Assess edit quality
            quality_score = await self.quality_assessor.assess_edit_quality(edit)
            edit.quality_score = quality_score

            # Collect edit
            success = await self.edit_collector.collect_edit(edit)

            if success:
                logger.info(
                    f"Processed user edit {edit.edit_id} with quality score {quality_score}"
                )

            return success

        except Exception as e:
            logger.error(f"Failed to process user edit: {str(e)}")
            return False

    async def run_feedback_cycle(
        self, min_edits: int = 100, min_quality_threshold: float = 0.7
    ) -> Optional[ModelImprovement]:
        """Run a complete feedback cycle"""

        try:
            # Check if we have enough high-quality edits
            high_quality_count = await self._count_high_quality_edits(
                min_quality_threshold
            )

            if high_quality_count < min_edits:
                logger.info(
                    f"Not enough high-quality edits ({high_quality_count}/{min_edits})"
                )
                return None

            # Process feedback
            dataset = await self.feedback_processor.process_feedback(
                min_quality_threshold
            )

            # Fine-tune model
            improvement = await self.model_fine_tuner.fine_tune_from_feedback(dataset)

            logger.info(
                f"Feedback cycle completed with {improvement.improvement_percentage}% improvement"
            )
            return improvement

        except Exception as e:
            logger.error(f"Failed to run feedback cycle: {str(e)}")
            return None

    async def _count_high_quality_edits(self, min_quality_threshold: float) -> int:
        """Count high-quality edits in database"""

        result = (
            self.supabase.table("user_edits")
            .select("edit_id")
            .gte("quality_score", min_quality_threshold)
            .execute()
        )
        return len(result.data) if result.data else 0

    async def get_feedback_stats(self) -> Dict[str, Any]:
        """Get feedback statistics"""

        # Get total edits
        total_result = (
            self.supabase.table("user_edits").select("edit_id").execute()
        )
        total_edits = len(total_result.data) if total_result.data else 0

        # Get high-quality edits
        high_quality_result = (
            self.supabase.table("user_edits")
            .select("edit_id")
            .gte("quality_score", 0.7)
            .execute()
        )
        high_quality_edits = len(high_quality_result.data) if high_quality_result.data else 0

        # Get recent edits (last 24 hours)
        recent_cutoff = (datetime.utcnow() - timedelta(hours=24)).isoformat()
        recent_result = (
            self.supabase.table("user_edits")
            .select("edit_id")
            .gte("timestamp", recent_cutoff)
            .execute()
        )
        recent_edits = len(recent_result.data) if recent_result.data else 0

        return {
            "total_edits": total_edits,
            "high_quality_edits": high_quality_edits,
            "recent_edits": recent_edits,
            "quality_rate": high_quality_edits / total_edits if total_edits > 0 else 0,
            "last_updated": datetime.utcnow().isoformat(),
        }
