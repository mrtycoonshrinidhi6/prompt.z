"""
Tests for the LLM model service
"""
import asyncio
import json
from unittest.mock import Mock, patch, AsyncMock

import pytest
from openai.types.chat import ChatCompletion
from openai.types.chat.chat_completion import ChatCompletionMessage, Choice
from openai.types.chat.chat_completion_chunk import ChatCompletionChunk, ChoiceDelta
from openai.types.chat.chat_completion_chunk import Choice as ChunkChoice

from app.models.llm import LLMModel, LLAMA_CPP_AVAILABLE
from app.utils.config import Settings


@pytest.fixture
def mock_settings():
    """Mock settings for testing."""
    settings = Mock(spec=Settings)
    settings.model_runtime = "llama_cpp"
    settings.model_path = "./test_model.gguf"
    settings.model_hosted_api_key = "test-key"
    settings.model_hosted_base_url = "https://api.openai.com/v1"
    return settings


@pytest.fixture
def llm_model(mock_settings):
    """Create LLM model instance for testing."""
    return LLMModel(mock_settings)


@pytest.mark.asyncio
async def test_llm_model_initialization(llm_model, mock_settings):
    """Test LLM model initialization."""
    assert llm_model.settings == mock_settings
    assert llm_model.model is None
    assert llm_model.client is None


@pytest.mark.skipif(not LLAMA_CPP_AVAILABLE, reason="llama-cpp-python not installed")
@pytest.mark.asyncio
async def test_load_llama_cpp_model(llm_model):
    """Test loading local GGUF model."""
    with patch("app.models.llm.Llama") as mock_llama:
        mock_llama.return_value = Mock()
        llm_model.settings.model_runtime = "llama_cpp"
        await llm_model.load()

        mock_llama.assert_called_once_with(
            model_path=llm_model.settings.model_path,
            n_ctx=2048,
            n_threads=4,
            verbose=False,
        )
        assert llm_model.model is not None


@pytest.mark.asyncio
async def test_load_hosted_model(llm_model):
    """Test loading hosted model client."""
    llm_model.settings.model_runtime = "hosted"

    # Correct patch target for AsyncClient
    with patch("app.models.llm.AsyncClient") as mock_async_client:
        mock_instance = AsyncMock()
        mock_async_client.return_value = mock_instance

        await llm_model.load()

        mock_async_client.assert_called_once_with(
            base_url=llm_model.settings.model_hosted_base_url,
            api_key=llm_model.settings.model_hosted_api_key,
        )
        assert llm_model.client is not None


@pytest.mark.skipif(not LLAMA_CPP_AVAILABLE, reason="llama-cpp-python not installed")
@pytest.mark.asyncio
async def test_generate_local(llm_model):
    """Test text generation with local model."""
    # Mock the model
    mock_model = Mock()
    mock_model.create_completion.return_value = {
        "choices": [{"text": "Generated response"}]
    }
    llm_model.model = mock_model
    llm_model.settings.model_runtime = "llama_cpp"

    # Mock asyncio.run_in_executor
    with patch("asyncio.get_event_loop") as mock_loop:
        future = asyncio.Future()
        future.set_result({"choices": [{"text": "Generated response"}]})
        mock_loop.return_value.run_in_executor.return_value = future

        result = await llm_model.generate("Test prompt")

        assert result == "Generated response"


@pytest.mark.asyncio
async def test_generate_hosted(llm_model):
    """Test text generation with hosted model."""
    # Create a mock response object that matches the OpenAI v1.x structure
    mock_response = ChatCompletion(
        id="chatcmpl-123",
        choices=[
            Choice(
                finish_reason="stop",
                index=0,
                message=ChatCompletionMessage(
                    content="Generated response", role="assistant"
                ),
            )
        ],
        created=1677652288,
        model="gpt-3.5-turbo-0613",
        object="chat.completion",
    )

    # Mock the client and its method chain
    mock_client = AsyncMock()
    mock_client.chat.completions.create = AsyncMock(return_value=mock_response)
    llm_model.client = mock_client
    llm_model.settings.model_runtime = "hosted"

    result = await llm_model.generate("Test prompt")

    assert result == "Generated response"
    mock_client.chat.completions.create.assert_called_once()


@pytest.mark.asyncio
async def test_generate_code(llm_model):
    """Test code generation."""
    with patch.object(llm_model, "generate", new_callable=AsyncMock) as mock_generate:
        mock_generate.return_value = (
            "const Component = () => { return <div>Hello</div>; };"
        )

        result = await llm_model.generate_code(
            instruction="Create a React component", language="javascript"
        )

        assert "const Component" in result
        mock_generate.assert_called_once()


@pytest.mark.asyncio
async def test_generate_mern_stack(llm_model):
    """Test MERN stack generation."""
    with patch.object(llm_model, "generate", new_callable=AsyncMock) as mock_generate:
        mock_response = {
            "package.json": '{"name": "test-app"}',
            "App.js": "import React from 'react';",
            "server.js": "const express = require('express');",
        }
        # The generate function returns a string, which is then parsed as JSON
        mock_generate.return_value = json.dumps(mock_response)

        result = await llm_model.generate_mern_stack(
            description="Test app", features=["auth", "crud"]
        )

        assert isinstance(result, dict)
        assert "package.json" in result


def test_get_model_info(llm_model):
    """Test getting model information."""
    info = llm_model.get_model_info()

    assert "model_name" in info
    assert "runtime" in info
    assert info["runtime"] == llm_model.settings.model_runtime


@pytest.mark.skipif(not LLAMA_CPP_AVAILABLE, reason="llama-cpp-python not installed")
@pytest.mark.asyncio
async def test_stream_generation_local(llm_model):
    """Test streaming generation with local model."""
    llm_model.settings.model_runtime = "llama_cpp"

    # The streamer from llama-cpp-python yields dictionaries
    def mock_streamer():
        yield {"choices": [{"text": "This "}]}
        yield {"choices": [{"text": "is "}]}
        yield {"choices": [{"text": "a "}]}
        yield {"choices": [{"text": "streaming "}]}
        yield {"choices": [{"text": "response"}]}

    mock_model = Mock()
    mock_model.create_completion.return_value = mock_streamer()
    llm_model.model = mock_model

    chunks = []
    async for chunk in llm_model.generate_stream("Test prompt"):
        chunks.append(chunk)

    # The llm.py wraps the output in JSON strings
    full_response = "".join(json.loads(c)["text"] for c in chunks if json.loads(c).get("text"))
    assert "This is a streaming response" in full_response


@pytest.mark.asyncio
async def test_stream_generation_hosted(llm_model):
    """Test streaming generation with hosted model."""
    llm_model.settings.model_runtime = "hosted"

    # Create an async generator to mock the streaming response
    async def mock_stream_generator():
        yield ChatCompletionChunk(
            id="chunk-1",
            choices=[
                ChunkChoice(
                    delta=ChoiceDelta(content="Hello"), finish_reason=None, index=0
                )
            ],
            created=1,
            model="gpt-3.5-turbo",
            object="chat.completion.chunk",
        )
        yield ChatCompletionChunk(
            id="chunk-2",
            choices=[
                ChunkChoice(
                    delta=ChoiceDelta(content=" World"), finish_reason=None, index=0
                )
            ],
            created=1,
            model="gpt-3.5-turbo",
            object="chat.completion.chunk",
        )

    # Mock the client and its method to return the async generator
    mock_client = AsyncMock()
    mock_client.chat.completions.create = AsyncMock(
        return_value=mock_stream_generator()
    )
    llm_model.client = mock_client

    chunks = []
    async for chunk in llm_model.generate_stream("Test prompt"):
        chunks.append(chunk)

    assert len(chunks) == 2
    assert chunks[0] == "Hello"
    assert chunks[1] == " World"
    mock_client.chat.completions.create.assert_called_once()
