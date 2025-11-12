"""
LLM model wrapper for CodeLlama inference.
Supports both local GGUF and hosted API models.
"""

import asyncio
import json
from typing import List, Dict, Any, Optional, AsyncGenerator

try:
    from llama_cpp import Llama

    LLAMA_CPP_AVAILABLE = True
except ImportError:
    LLAMA_CPP_AVAILABLE = False
from openai import AsyncClient
from pydantic import BaseModel
import structlog

from app.utils.config import Settings

logger = structlog.get_logger()


class GenerationConfig(BaseModel):
    """Configuration for text generation."""

    max_tokens: int = 512
    temperature: float = 0.7
    top_p: float = 0.9
    top_k: int = 50
    repetition_penalty: float = 1.1
    stop: Optional[List[str]] = None


class LLMModel:
    """LLM model wrapper for CodeLlama inference."""

    def __init__(self, settings: Settings):
        self.settings = settings
        self.model: Optional[Llama] = None
        self.client: Optional[AsyncClient] = None
        self.model_name = "codellama-7b-instruct"
        if not LLAMA_CPP_AVAILABLE:
            logger.warning(
                "llama-cpp-python not found. Forcing 'hosted' model runtime."
            )
            self.settings.model_runtime = "hosted"

    async def load(self):
        """Load the model based on runtime configuration."""
        if self.settings.model_runtime == "llama_cpp" and LLAMA_CPP_AVAILABLE:
            await self._load_llama_cpp()
        elif self.settings.model_runtime == "hosted":
            await self._load_hosted()
        else:
            # If llama_cpp is not available, we default to hosted.
            # This case handles if the config is explicitly set to something else.
            logger.warning(
                f"Unsupported model runtime '{self.settings.model_runtime}' or required libraries not installed. Falling back to 'hosted'."
            )
            self.settings.model_runtime = "hosted"
            await self._load_hosted()

        logger.info(
            "LLM model loaded successfully", runtime=self.settings.model_runtime
        )

    async def _load_llama_cpp(self):
        """Load local GGUF model using llama-cpp-python."""
        if not LLAMA_CPP_AVAILABLE:
            logger.error(
                "Attempted to load llama_cpp model, but library is not installed."
            )
            logger.info("Falling back to hosted model.")
            self.settings.model_runtime = "hosted"
            await self._load_hosted()
            return

        try:
            self.model = Llama(
                model_path=self.settings.model_path,
                n_ctx=2048,
                n_threads=4,
                verbose=False,
            )
            logger.info("Local GGUF model loaded", path=self.settings.model_path)
        except Exception as e:
            logger.error("Failed to load local model", error=str(e))
            # Fallback to hosted model
            logger.info("Falling back to hosted model")
            self.settings.model_runtime = "hosted"
            await self._load_hosted()

    async def _load_hosted(self):
        """Load hosted model client."""
        if not self.settings.model_hosted_api_key:
            raise ValueError("Hosted model API key not provided")

        self.client = AsyncClient(
            base_url=self.settings.model_hosted_base_url,
            api_key=self.settings.model_hosted_api_key,
        )
        logger.info(
            "Hosted model client initialized",
            base_url=self.settings.model_hosted_base_url,
        )

    async def generate(
        self,
        prompt: str,
        max_tokens: int = 512,
        temperature: float = 0.7,
        top_p: float = 0.9,
        top_k: int = 50,
        repetition_penalty: float = 1.1,
        **kwargs,
    ) -> str:
        """Generate text from prompt."""
        config = GenerationConfig(
            max_tokens=max_tokens,
            temperature=temperature,
            top_p=top_p,
            top_k=top_k,
            repetition_penalty=repetition_penalty,
            **kwargs,
        )

        if (
            self.settings.model_runtime == "llama_cpp"
            and self.model
            and LLAMA_CPP_AVAILABLE
        ):
            return await self._generate_local(prompt, config)
        elif self.settings.model_runtime == "hosted" and self.client:
            return await self._generate_hosted(prompt, config)
        else:
            raise RuntimeError("Model not properly loaded")

    async def _generate_local(self, prompt: str, config: GenerationConfig) -> str:
        """Generate text using local GGUF model."""
        if not LLAMA_CPP_AVAILABLE or not self.model:
            raise RuntimeError(
                "Cannot generate locally, llama-cpp-python is not installed or model not loaded."
            )
        try:
            # Run in thread pool to avoid blocking
            loop = asyncio.get_event_loop()
            response = await loop.run_in_executor(
                None,
                lambda: self.model.create_completion(
                    prompt,
                    max_tokens=config.max_tokens,
                    temperature=config.temperature,
                    top_p=config.top_p,
                    top_k=config.top_k,
                    repeat_penalty=config.repetition_penalty,
                    stop=config.stop or ["</s>", "[INST]", "[/INST]"],
                    echo=False,
                ),
            )

            return response["choices"][0]["text"].strip()

        except Exception as e:
            logger.error("Local generation failed", error=str(e))
            raise

    async def _generate_hosted(self, prompt: str, config: GenerationConfig) -> str:
        """Generate text using hosted API."""
        if not self.client:
            raise RuntimeError("Hosted client not initialized.")
        try:
            response = await self.client.chat.completions.create(
                model="gpt-3.5-turbo",  # or codellama if available
                messages=[{"role": "user", "content": prompt}],
                max_tokens=config.max_tokens,
                temperature=config.temperature,
                top_p=config.top_p,
                stop=config.stop,
            )
            if response.choices and response.choices[0].message.content:
                return response.choices[0].message.content.strip()
            return ""

        except Exception as e:
            logger.error("Hosted generation failed", error=str(e))
            raise

    async def generate_stream(
        self,
        prompt: str,
        max_tokens: int = 512,
        temperature: float = 0.7,
        top_p: float = 0.9,
        top_k: int = 50,
        repetition_penalty: float = 1.1,
        **kwargs,
    ) -> AsyncGenerator[str, None]:
        """Generate text with streaming."""
        config = GenerationConfig(
            max_tokens=max_tokens,
            temperature=temperature,
            top_p=top_p,
            top_k=top_k,
            repetition_penalty=repetition_penalty,
            **kwargs,
        )

        if (
            self.settings.model_runtime == "llama_cpp"
            and self.model
            and LLAMA_CPP_AVAILABLE
        ):
            async for chunk in self._generate_local_stream(prompt, config):
                yield chunk
        elif self.settings.model_runtime == "hosted" and self.client:
            async for chunk in self._generate_hosted_stream(prompt, config):
                yield chunk
        else:
            raise RuntimeError("Model not properly loaded")

    async def _generate_local_stream(
        self, prompt: str, config: GenerationConfig
    ) -> AsyncGenerator[str, None]:
        """Generate text with streaming using local model."""
        if not LLAMA_CPP_AVAILABLE or not self.model:
            yield json.dumps({"error": "Local model not available", "finished": True})
            return
        try:
            stream = self.model.create_completion(
                prompt,
                max_tokens=config.max_tokens,
                temperature=config.temperature,
                top_p=config.top_p,
                top_k=config.top_k,
                repeat_penalty=config.repetition_penalty,
                stop=config.stop or ["</s>", "[INST]", "[/INST]"],
                stream=True,
            )
            for output in stream:
                yield json.dumps(
                    {"text": output["choices"][0]["text"], "finished": False}
                )
        except Exception as e:
            logger.error("Local streaming generation failed", error=str(e))
            yield json.dumps({"error": str(e), "finished": True})
        finally:
            yield json.dumps({"text": "", "finished": True})

    async def _generate_hosted_stream(
        self, prompt: str, config: GenerationConfig
    ) -> AsyncGenerator[str, None]:
        """Generate text with streaming using hosted API."""
        if not self.client:
            raise RuntimeError("Hosted client not initialized.")
        try:
            stream = await self.client.chat.completions.create(
                model="gpt-3.5-turbo",
                messages=[{"role": "user", "content": prompt}],
                max_tokens=config.max_tokens,
                temperature=config.temperature,
                top_p=config.top_p,
                stream=True,
            )

            async for chunk in stream:
                if chunk.choices and chunk.choices[0].delta.content:
                    yield chunk.choices[0].delta.content

        except Exception as e:
            logger.error("Hosted streaming generation failed", error=str(e))
            yield json.dumps({"error": str(e), "finished": True})

    async def generate_code(
        self,
        instruction: str,
        context: Optional[str] = None,
        language: str = "javascript",
        **kwargs,
    ) -> str:
        """Generate code based on instruction."""
        if context:
            prompt = f"<s>[INST] {instruction}\n\nContext: {context}\n\nGenerate {language} code: [/INST]"
        else:
            prompt = f"<s>[INST] {instruction}\n\nGenerate {language} code: [/INST]"

        return await self.generate(prompt, **kwargs)

    async def generate_mern_stack(
        self, description: str, features: List[str], **kwargs
    ) -> Dict[str, str]:
        """Generate a complete MERN stack application."""
        prompt = f"""<s>[INST] Create a complete MERN stack application based on this description:

Description: {description}
Features: {', '.join(features)}

Generate the following files:
1. package.json (with all dependencies)
2. server.js (Express.js backend)
3. App.js (React frontend)
4. Database schema (MongoDB)
5. README.md (setup instructions)

Format the response as JSON with file paths as keys and file contents as values. [/INST]"""

        response = await self.generate(prompt, max_tokens=2048, **kwargs)

        try:
            # Try to parse as JSON
            return json.loads(response)
        except json.JSONDecodeError:
            # If not JSON, return as single file
            return {"app.js": response}

    def get_model_info(self) -> Dict[str, Any]:
        """Get model information."""
        return {
            "model_name": self.model_name,
            "runtime": self.settings.model_runtime,
            "model_path": (
                self.settings.model_path
                if self.settings.model_runtime == "llama_cpp"
                else None
            ),
            "hosted_base_url": (
                self.settings.model_hosted_base_url
                if self.settings.model_runtime == "hosted"
                else None
            ),
        }
