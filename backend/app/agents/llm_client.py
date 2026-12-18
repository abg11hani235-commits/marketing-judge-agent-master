"""Resilient structured-output LLM client with client reuse, timeouts, backoff, per-stage models, and provider fallback."""

from __future__ import annotations

from contextlib import contextmanager
from contextvars import ContextVar
import json
import logging
import math
import os
import time
from typing import Iterator, Literal, Type, TypeVar
from urllib.parse import urlsplit, urlunsplit

from openai import (
    APIConnectionError,
    APIStatusError,
    APITimeoutError,
    BadRequestError,
    OpenAI,
    RateLimitError,
)
from pydantic import BaseModel, ValidationError

T = TypeVar("T", bound=BaseModel)
StageModelTier = Literal["fast", "judge"]

logger = logging.getLogger(__name__)

_DEFAULT_BASE_URL = "http://localhost:11434/v1"
_DEFAULT_MODEL = "qwen2.5:7b"
_DEFAULT_API_KEY = "ollama"
_LOCAL_HOSTS = frozenset({"localhost", "127.0.0.1", "::1"})
_DEFAULT_LOCAL_TIMEOUT = 180.0
_DEFAULT_REMOTE_TIMEOUT = 60.0
_DEFAULT_MAX_RETRIES = 1
_DEFAULT_BACKOFF_SECONDS = 1.0
_DEFAULT_MAX_TOKENS = 1536

_CLIENT_CACHE: dict[tuple[str, str, float], OpenAI] = {}
_ACTIVE_STAGE_TIER: ContextVar[StageModelTier | None] = ContextVar("llm_stage_tier", default=None)


@contextmanager
def stage_model_tier(tier: StageModelTier | None) -> Iterator[None]:
    """Bind an optional per-stage model tier ('fast' or 'judge') for nested LLM calls."""
    token = _ACTIVE_STAGE_TIER.set(tier)
    try:
        yield
    finally:
        _ACTIVE_STAGE_TIER.reset(token)


def _is_localhost_url(base_url: str) -> bool:
    host = urlsplit(base_url).hostname
    return host is not None and host.lower() in _LOCAL_HOSTS


def _sanitize_base_url(base_url: str) -> str:
    """Strip any embedded credentials from ``base_url`` before logging or displaying."""
    parts = urlsplit(base_url)
    if parts.username is None and parts.password is None:
        return base_url
    host = parts.hostname or ""
    if ":" in host and not host.startswith("["):
        host = f"[{host}]"
    netloc = f"{host}:{parts.port}" if parts.port is not None else host
    return urlunsplit((parts.scheme, netloc, parts.path, parts.query, parts.fragment))


def _get_timeout_seconds(base_url: str) -> float:
    default = _DEFAULT_LOCAL_TIMEOUT if _is_localhost_url(base_url) else _DEFAULT_REMOTE_TIMEOUT
    raw = os.getenv("LLM_TIMEOUT")
    if raw is None or not raw.strip():
        return default
    try:
        value = float(raw)
    except ValueError:
        logger.warning("Invalid LLM_TIMEOUT %r; using default %.1fs.", raw, default)
        return default
    if not math.isfinite(value) or value <= 0:
        logger.warning("Non-positive LLM_TIMEOUT %r; using default %.1fs.", raw, default)
        return default
    return value


def _get_max_retries() -> int:
    raw = os.getenv("LLM_MAX_RETRIES")
    if raw is None or not raw.strip():
        return _DEFAULT_MAX_RETRIES
    try:
        value = int(raw)
    except ValueError:
        logger.warning("Invalid LLM_MAX_RETRIES %r; using default %d.", raw, _DEFAULT_MAX_RETRIES)
        return _DEFAULT_MAX_RETRIES
    if value < 0:
        logger.warning("Negative LLM_MAX_RETRIES %r; using default %d.", raw, _DEFAULT_MAX_RETRIES)
        return _DEFAULT_MAX_RETRIES
    return value


def _get_backoff_seconds() -> float:
    raw = os.getenv("LLM_BACKOFF_SECONDS")
    if raw is None or not raw.strip():
        return _DEFAULT_BACKOFF_SECONDS
    try:
        value = float(raw)
    except ValueError:
        logger.warning(
            "Invalid LLM_BACKOFF_SECONDS %r; using default %.1fs.",
            raw,
            _DEFAULT_BACKOFF_SECONDS,
        )
        return _DEFAULT_BACKOFF_SECONDS
    if not math.isfinite(value) or value < 0:
        logger.warning(
            "Negative LLM_BACKOFF_SECONDS %r; using default %.1fs.",
            raw,
            _DEFAULT_BACKOFF_SECONDS,
        )
        return _DEFAULT_BACKOFF_SECONDS
    return value


def _get_max_tokens() -> int:
    raw = os.getenv("LLM_MAX_TOKENS")
    if raw is None or not raw.strip():
        return _DEFAULT_MAX_TOKENS
    try:
        value = int(raw)
    except ValueError:
        logger.warning("Invalid LLM_MAX_TOKENS %r; using default %d.", raw, _DEFAULT_MAX_TOKENS)
        return _DEFAULT_MAX_TOKENS
    if value <= 0:
        logger.warning("Non-positive LLM_MAX_TOKENS %r; using default %d.", raw, _DEFAULT_MAX_TOKENS)
        return _DEFAULT_MAX_TOKENS
    return value


def _resolve_stage_model(default_model: str, tier: StageModelTier | None) -> str:
    """Resolve optional LLM_MODEL_FAST / LLM_MODEL_JUDGE overrides, defaulting to ``default_model``."""
    active_tier = tier or _ACTIVE_STAGE_TIER.get()
    if active_tier == "fast":
        override = os.getenv("LLM_MODEL_FAST", "").strip()
        if override:
            return override
    elif active_tier == "judge":
        override = os.getenv("LLM_MODEL_JUDGE", "").strip()
        if override:
            return override
    return default_model


def _get_cached_openai_client(base_url: str, api_key: str) -> OpenAI:
    timeout = _get_timeout_seconds(base_url)
    cache_key = (base_url, api_key, timeout)
    client = _CLIENT_CACHE.get(cache_key)
    if client is None:
        client = OpenAI(base_url=base_url, api_key=api_key, timeout=timeout, max_retries=0)
        _CLIENT_CACHE[cache_key] = client
    return client


def clear_llm_client_cache() -> None:
    """Clear cached OpenAI client instances."""
    _CLIENT_CACHE.clear()


def get_llm_connection_context() -> tuple[str, str]:
    """Return ``(sanitized_base_url, model)`` without reading or exposing ``LLM_API_KEY``."""
    base_url = os.getenv("LLM_BASE_URL", _DEFAULT_BASE_URL)
    model = os.getenv("LLM_MODEL", _DEFAULT_MODEL)
    return _sanitize_base_url(base_url), model


def get_llm_client() -> tuple[OpenAI, str]:
    """
    Defaults to local Ollama (qwen2.5:7b).
    Set LLM_BASE_URL, LLM_API_KEY, and LLM_MODEL to switch to Groq, Gemini, or OpenRouter.
    """
    base_url = os.getenv("LLM_BASE_URL", _DEFAULT_BASE_URL)
    api_key = os.getenv("LLM_API_KEY", _DEFAULT_API_KEY)
    model = os.getenv("LLM_MODEL", _DEFAULT_MODEL)
    return _get_cached_openai_client(base_url, api_key), model


def get_fallback_llm_client() -> tuple[OpenAI, str] | None:
    """Return a cached fallback ``(OpenAI, model)`` pair when ``LLM_FALLBACK_*`` is configured."""
    base_url = os.getenv("LLM_FALLBACK_BASE_URL", "").strip()
    model = os.getenv("LLM_FALLBACK_MODEL", "").strip()
    if not base_url or not model:
        return None
    api_key = os.getenv("LLM_FALLBACK_API_KEY", "").strip() or _DEFAULT_API_KEY
    return _get_cached_openai_client(base_url, api_key), model


def _is_retryable_openai_error(error: Exception) -> bool:
    if isinstance(error, (RateLimitError, APITimeoutError, APIConnectionError)):
        return True
    if isinstance(error, APIStatusError):
        return error.status_code >= 500
    return False


def _call_json_object_fallback(
    client: OpenAI,
    model: str,
    system_prompt: str,
    user_payload: str,
    schema: Type[T],
    max_tokens: int,
) -> T:
    """Fallback for providers that reject strict ``response_format`` JSON schemas."""
    schema_hint = json.dumps(schema.model_json_schema(), ensure_ascii=False)
    fallback_system = (
        f"{system_prompt}\n\n"
        f"Return a single valid JSON object matching this JSON Schema:\n{schema_hint}"
    )
    try:
        completion = client.chat.completions.create(
            model=model,
            temperature=0.1,
            max_tokens=max_tokens,
            messages=[
                {"role": "system", "content": fallback_system},
                {"role": "user", "content": user_payload},
            ],
            response_format={"type": "json_object"},
        )
        content = completion.choices[0].message.content if completion.choices else None
    except (AttributeError, LookupError, TypeError) as error:
        raise ValueError(f"LLM returned a malformed response for {schema.__name__}") from error
    if not isinstance(content, str) or not content.strip():
        raise ValueError(f"LLM failed to return structured output for {schema.__name__}")
    try:
        return schema.model_validate_json(content)
    except ValidationError as error:
        raise ValueError(f"LLM failed to return structured output for {schema.__name__}") from error


def _invoke_once(
    client: OpenAI,
    model: str,
    system_prompt: str,
    user_payload: str,
    schema: Type[T],
    max_tokens: int,
) -> T:
    try:
        completion = client.beta.chat.completions.parse(
            model=model,
            temperature=0.1,
            max_tokens=max_tokens,
            messages=[
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_payload},
            ],
            response_format=schema,
        )
        parsed = completion.choices[0].message.parsed if completion.choices else None
    except BadRequestError as error:
        logger.warning(
            "Strict schema parse rejected for schema=%s model=%s; trying json_object fallback (%s)",
            schema.__name__,
            model,
            type(error).__name__,
        )
        return _call_json_object_fallback(
            client, model, system_prompt, user_payload, schema, max_tokens
        )
    except (AttributeError, LookupError, TypeError) as error:
        raise ValueError(f"LLM returned a malformed response for {schema.__name__}") from error

    if parsed is None:
        raise ValueError(f"LLM failed to return structured output for {schema.__name__}")
    return parsed


def call_structured_llm(
    system_prompt: str,
    user_payload: str,
    schema: Type[T],
    *,
    model_tier: StageModelTier | None = None,
) -> T:
    """Invoke the configured LLM with retries, strict schema parsing, and automatic provider fallback."""
    client, default_model = get_llm_client()
    model = _resolve_stage_model(default_model, model_tier)
    max_retries = _get_max_retries()
    backoff_seconds = _get_backoff_seconds()
    max_tokens = _get_max_tokens()
    safe_url = _sanitize_base_url(str(getattr(client, "base_url", "")))

    last_retryable_error: Exception | None = None
    for attempt in range(max_retries + 1):
        logger.debug(
            "Calling structured LLM schema=%s model=%s endpoint=%s attempt=%d/%d",
            schema.__name__,
            model,
            safe_url,
            attempt + 1,
            max_retries + 1,
        )
        try:
            return _invoke_once(client, model, system_prompt, user_payload, schema, max_tokens)
        except Exception as error:
            if _is_retryable_openai_error(error):
                last_retryable_error = error
                if attempt < max_retries:
                    delay = backoff_seconds * (2**attempt)
                    logger.warning(
                        "Transient LLM error (%s) for schema=%s attempt=%d/%d; retrying in %.2fs",
                        type(error).__name__,
                        schema.__name__,
                        attempt + 1,
                        max_retries + 1,
                        delay,
                    )
                    if delay > 0:
                        time.sleep(delay)
                    continue
                break
            raise

    if last_retryable_error is not None:
        fallback = get_fallback_llm_client()
        if fallback is not None:
            fb_client, fb_model = fallback
            fb_safe_url = _sanitize_base_url(str(getattr(fb_client, "base_url", "")))
            logger.warning(
                "Primary LLM failed (%s); failing over to fallback model=%s endpoint=%s for schema=%s",
                type(last_retryable_error).__name__,
                fb_model,
                fb_safe_url,
                schema.__name__,
            )
            return _invoke_once(fb_client, fb_model, system_prompt, user_payload, schema, max_tokens)
        raise last_retryable_error

    raise ValueError(f"LLM failed to return structured output for {schema.__name__}")
