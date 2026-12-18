"""Server-Sent Events (SSE) route for live 6-stage pricing pipeline execution."""

from __future__ import annotations

import json
import logging
from typing import Iterator

from fastapi import APIRouter
from fastapi.responses import StreamingResponse

from app.api.schemas import AnalyzeRequest
from app.services.orchestrator import PricingInferenceError, stream_pricing_pipeline
from app.services.response_mapper import build_analysis_result, map_request_to_pricing_input

router = APIRouter(tags=["analyze"])
logger = logging.getLogger(__name__)


def _sse_line(payload: dict) -> str:
    return f"data: {json.dumps(payload, ensure_ascii=False)}\n\n"


@router.post("/analyze/stream")
def analyze_pricing_stream(payload: AnalyzeRequest) -> StreamingResponse:
    """Stream live 6-stage pricing events followed by the final AnalysisResult."""
    pricing_input, display_competitors, use_label = map_request_to_pricing_input(payload)

    def event_generator() -> Iterator[str]:
        try:
            for event in stream_pricing_pipeline(
                pricing_input,
                language=payload.language,
                value_driver_hint=payload.product.value_driver,
            ):
                if event.get("type") == "_complete":
                    result_dto = build_analysis_result(
                        payload,
                        event["run"],
                        display_competitors,
                        use_label,
                    )
                    yield _sse_line(
                        {
                            "type": "result",
                            "result": result_dto.model_dump(by_alias=True, mode="json"),
                        }
                    )
                else:
                    yield _sse_line(event)
        except PricingInferenceError as error:
            logger.warning("SSE pricing stream inference error (%s)", error.error_kind)
            message = (
                f"تعذّر إكمال التحليل ({error.error_kind}): {error.user_message}"
                if payload.language == "ar"
                else error.user_message
            )
            yield _sse_line({"type": "error", "message": message})
        except Exception:
            logger.exception("Unexpected error during pricing SSE stream")
            message = (
                "حدث خطأ غير متوقع أثناء تحليل التسعير. يُرجى المحاولة مجددًا."
                if payload.language == "ar"
                else "An unexpected error occurred while running the pricing analysis."
            )
            yield _sse_line({"type": "error", "message": message})

    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        },
    )
