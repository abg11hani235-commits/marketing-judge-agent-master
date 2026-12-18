"""Single-source-of-truth pricing pipeline: streaming event generator and synchronous wrapper."""

from __future__ import annotations

from dataclasses import dataclass, field
from decimal import Decimal, ROUND_HALF_UP
import logging
from typing import Any, Iterator, NoReturn

from openai import (
    APIConnectionError,
    APIStatusError,
    APITimeoutError,
    AuthenticationError,
    BadRequestError,
    NotFoundError,
    OpenAIError,
    RateLimitError,
)
from pydantic import ValidationError

from app.agents.llm_client import get_llm_connection_context
from app.agents.market_analyst import run_market_analyst
from app.agents.offer_architect import run_offer_architect
from app.agents.pricing_judge import run_pricing_judge
from app.agents.report_writer import (
    _sanitize_text,
    build_deterministic_fallback_deliverable,
    run_report_writer,
)
from app.core.schemas import (
    CandidateOffer,
    FinalDeliverable,
    InternalPipelineState,
    JudgeDecision,
    MarketAnalysisOutput,
    NoViableOfferRecovery,
    OfferStressTestReport,
    PricingInput,
    UnitEconomicsResult,
    ValueDriver,
)
from app.engines.stress_test import run_stress_test
from app.engines.unit_economics import UnviableUnitEconomicsError, compute_unit_economics

MAX_RETRIES = 2

logger = logging.getLogger(__name__)


@dataclass
class PipelineRunResult:
    """Rich orchestration bundle consumed by the HTTP/SSE response mapper."""

    deliverable: FinalDeliverable
    raw_input: PricingInput
    unit_economics: UnitEconomicsResult | None = None
    market_analysis: MarketAnalysisOutput | None = None
    approved_offer: CandidateOffer | None = None
    approved_stress_report: OfferStressTestReport | None = None
    judge_verdict: JudgeDecision | None = None
    tested_reports: list[OfferStressTestReport] = field(default_factory=list)
    best_candidate: CandidateOffer | None = None
    revision_loops: int = 0
    rejected_offer_ids: list[str] = field(default_factory=list)
    sweet_spot_low: float | None = None
    sweet_spot_high: float | None = None
    recovery_required_cogs_pct: float | None = None


class PricingInferenceError(RuntimeError):
    """Inference could not complete a pricing run."""

    def __init__(
        self,
        message: str,
        *,
        error_kind: str = "inference_error",
        user_message: str | None = None,
    ) -> None:
        super().__init__(message)
        self.error_kind = error_kind
        self.user_message = user_message or message


def compute_van_westendorp_corridor(
    median_price: float,
    value_driver: ValueDriver,
    value_driver_hint: str | None = None,
) -> tuple[float, float]:
    """Compute a deterministic Van Westendorp sweet-spot price corridor around market median."""
    med = Decimal(str(median_price))
    is_prestige = value_driver_hint == "prestige" or (
        value_driver_hint is None and value_driver == ValueDriver.EMOTIONAL_STATUS
    )
    low_factor = Decimal("1.00") if is_prestige else Decimal("0.92")
    high_factor = Decimal("1.24") if is_prestige else Decimal("1.10")
    low = (med * low_factor).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
    high = (med * high_factor).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
    return float(low), float(high)


def _stage_event(stage: str, status: str, trace: str | None = None) -> dict[str, Any]:
    event: dict[str, Any] = {"type": "stage", "stage": stage, "status": status}
    if trace is not None:
        event["trace"] = trace
    return event


def _classify_inference_error(stage_message: str, error: Exception) -> tuple[str, str]:
    base_url, model = get_llm_connection_context()
    if isinstance(error, APITimeoutError):
        return (
            "timeout",
            f"{stage_message} The model '{model}' at {base_url} timed out. "
            "Wait a moment, use a smaller/faster model, or increase LLM_TIMEOUT.",
        )
    if isinstance(error, AuthenticationError):
        return (
            "auth",
            f"{stage_message} Authentication failed for {base_url}. "
            "Verify that LLM_API_KEY is set and valid.",
        )
    if isinstance(error, RateLimitError):
        return (
            "rate_limit",
            f"{stage_message} Rate limit reached for model '{model}' at {base_url} (HTTP 429). "
            "Wait briefly and retry, or switch to another model/provider.",
        )
    if isinstance(error, NotFoundError):
        return (
            "not_found",
            f"{stage_message} Model '{model}' or endpoint {base_url} was not found. "
            "Verify LLM_MODEL is installed/available and LLM_BASE_URL ends with /v1.",
        )
    if isinstance(error, BadRequestError):
        return (
            "bad_request",
            f"{stage_message} The provider at {base_url} rejected the structured-output request "
            f"for model '{model}'. Try a model that supports JSON / structured outputs.",
        )
    if isinstance(error, APIStatusError):
        return (
            "provider_status",
            f"{stage_message} The provider at {base_url} returned HTTP {error.status_code} "
            f"for model '{model}'.",
        )
    if isinstance(error, APIConnectionError):
        return (
            "connection",
            f"{stage_message} Could not connect to {base_url}. "
            "Ensure your LLM server (e.g., Ollama) is running and LLM_BASE_URL is reachable.",
        )
    if isinstance(error, OpenAIError):
        return (
            "provider_error",
            f"{stage_message} Provider error from {base_url} while calling model '{model}'.",
        )
    return (
        "invalid_response",
        f"{stage_message} Model '{model}' returned an invalid or unusable structured response.",
    )


def _raise_inference_error(stage_message: str, error: Exception) -> NoReturn:
    error_kind, user_message = _classify_inference_error(stage_message, error)
    logger.warning(
        "Pricing pipeline failed (%s): %s [%s]",
        error_kind,
        stage_message,
        type(error).__name__,
    )
    raise PricingInferenceError(
        stage_message,
        error_kind=error_kind,
        user_message=user_message,
    ) from error


def _format_architect_error(error: Exception) -> str:
    """Return a concise, safe validation summary without raw payloads or URLs."""
    if isinstance(error, ValidationError):
        parts: list[str] = []
        for item in error.errors(include_url=False, include_context=False, include_input=False):
            loc = ".".join(str(segment) for segment in item.get("loc", ()))
            msg = str(item.get("msg", "Invalid value")).strip()
            parts.append(f"{loc}: {msg}" if loc else msg)
        summary = "; ".join(parts) or "Invalid structured output"
    elif isinstance(error, ValueError):
        summary = " ".join(str(error).split()) or "Validation rule failed"
    else:
        return (
            "The previous model call failed or returned invalid numeric values; "
            "return finite cent-precision prices matching the schema."
        )
    if len(summary) > 400:
        return summary[:397] + "..."
    return summary


def _recovery_deliverable(
    recovery: NoViableOfferRecovery, economics: UnitEconomicsResult | None = None
) -> FinalDeliverable:
    return FinalDeliverable(
        is_viable=False,
        executive_summary=recovery.headline_message,
        unit_economics_health_summary=recovery.minimal_adjustment_required,
        competitor_positioning_summary="",
        assumed_benchmarks_disclosure=economics.assumed_defaults_notes if economics else [],
        no_viable_offer=recovery,
    )


def _recover_unit_economics(
    error: UnviableUnitEconomicsError, *, language: str = "en"
) -> FinalDeliverable:
    reduction = error.required_cogs_reduction_pct
    if language == "ar":
        if reduction is None:
            adjustment = "راجع وخفّض معدل المرتجعات المتوقع قبل تحديد سعر الإطلاق."
            steps = ["تحقّق من افتراضات المرتجعات مقارنة بالطلبات الأخيرة أو اختبار تجريبي صغير."]
        else:
            adjustment = f"خفّض تكلفة الوحدة (COGS) بنسبة لا تقل عن {reduction:g}% عند السعر المرجعي الحالي."
            steps = [
                "تفاوض مع المورّدين لخفض تكلفة الوحدة الواصلة للمخزن.",
                "إذا تعذّر خفض التكلفة، اجمع منافسين مباشرين في شريحة سعرية أعلى وأعد التشغيل.",
            ]
        headline = "التكاليف الحالية وأسعار السوق لا تترك هامش مساهمة كافيًا للإطلاق."
    else:
        if reduction is None:
            adjustment = "Review and reduce the expected return rate before setting a launch price."
            steps = ["Check return assumptions against recent orders or a small pilot."]
        else:
            adjustment = f"Reduce landed unit cost by at least {reduction:g}% at the current reference price."
            steps = [
                "Request a lower landed unit cost from suppliers.",
                "If the cost cannot change, collect comparable listings at a higher price and rerun.",
            ]
        headline = "Current costs and market prices leave too little contribution to launch."

    return _recovery_deliverable(
        NoViableOfferRecovery(
            headline_message=headline,
            minimal_adjustment_required=adjustment,
            required_cogs_reduction_pct=reduction,
            actionable_next_steps=steps,
        )
    )


def _recover_exhausted_proposals(
    economics: UnitEconomicsResult,
    tested: list[OfferStressTestReport],
    *,
    language: str = "en",
) -> FinalDeliverable:
    passed_stress = any(report.overall_passed for report in tested)
    if language == "ar":
        adjustment = "عدّل سعر العرض أو حجم الحزمة أو التكاليف ثم أعد تشغيل فحوصات الإطلاق."
        headline = "لم يجتز أي عرض مقترح فحوصات الإطلاق."
        steps = [
            "راجع تكلفة الوحدة وتكلفة الشحن وتكلفة الاستحواذ على العميل (CAC).",
            "اختبر سلة وعرضًا ترويجيًا معدّلين مقابل التكاليف المحدّثة قبل الإطلاق.",
        ]
    else:
        adjustment = "Revise the offer price, order quantity or costs, then rerun the launch checks."
        headline = "No proposed offer cleared the launch checks."
        steps = [
            "Review landed costs, shipping and customer acquisition costs.",
            "Test a revised cart and promotion against the updated costs before launch.",
        ]

    if tested and not passed_stress:
        closest_worst_profit = max(
            min(
                scenario.net_profit_per_order
                for scenario in (
                    report.bundle_scenarios
                    if economics.single_unit_trap
                    else report.hero_scenarios + report.bundle_scenarios
                )
            )
            for report in tested
        )
        improvement = max(0.01, 0.01 - closest_worst_profit)
        if language == "ar":
            adjustment = (
                f"حسّن صافي الربح بمقدار ${improvement:.2f} لكل طلب في أضعف سيناريو "
                "لأقرب عرض تم اختباره."
            )
        else:
            adjustment = (
                f"Improve net profit by ${improvement:.2f} per order in the weakest scenario "
                "of the closest tested offer."
            )

    return _recovery_deliverable(
        NoViableOfferRecovery(
            no_profitable_price_possible=not passed_stress,
            headline_message=headline,
            minimal_adjustment_required=adjustment,
            actionable_next_steps=steps,
        ),
        economics,
    )


def _call_market_analyst(
    raw_input: PricingInput, economics: UnitEconomicsResult, language: str
) -> MarketAnalysisOutput:
    if language != "en":
        return run_market_analyst(raw_input, economics, language=language)
    return run_market_analyst(raw_input, economics)


def _call_offer_architect(
    raw_input: PricingInput,
    economics: UnitEconomicsResult,
    market: MarketAnalysisOutput,
    feedback: str | None,
    language: str,
) -> Any:
    if language != "en":
        return run_offer_architect(
            raw_input=raw_input,
            unit_economics=economics,
            market_analysis=market,
            revision_feedback=feedback,
            language=language,
        )
    return run_offer_architect(
        raw_input=raw_input,
        unit_economics=economics,
        market_analysis=market,
        revision_feedback=feedback,
    )


def _call_pricing_judge(
    economics: UnitEconomicsResult,
    market: MarketAnalysisOutput,
    batch: Any,
    stress_tests: list[OfferStressTestReport],
    language: str,
) -> JudgeDecision:
    if language != "en":
        return run_pricing_judge(
            unit_economics=economics,
            market_analysis=market,
            offer_candidates=batch,
            stress_tests=stress_tests,
            language=language,
        )
    return run_pricing_judge(
        unit_economics=economics,
        market_analysis=market,
        offer_candidates=batch,
        stress_tests=stress_tests,
    )


def _call_report_writer(
    raw_input: PricingInput,
    economics: UnitEconomicsResult,
    market: MarketAnalysisOutput,
    approved_offer: CandidateOffer,
    approved_report: OfferStressTestReport,
    decision: JudgeDecision,
    rejected_ids: list[str],
    language: str,
    revision_feedback: str | None = None,
) -> FinalDeliverable:
    kwargs: dict[str, Any] = {
        "raw_input": raw_input,
        "unit_economics": economics,
        "market_analysis": market,
        "approved_offer": approved_offer,
        "approved_stress_report": approved_report,
        "judge_verdict": decision,
        "rejected_offer_ids": rejected_ids,
    }
    if revision_feedback is not None:
        kwargs["revision_feedback"] = revision_feedback
    if language != "en":
        kwargs["language"] = language
    return run_report_writer(**kwargs)


def stream_pricing_pipeline(
    raw_input: PricingInput,
    *,
    language: str = "en",
    value_driver_hint: str | None = None,
) -> Iterator[dict[str, Any]]:
    """Run all 6 pricing stages, yielding live SSE-compatible stage events and final PipelineRunResult."""
    is_ar = language == "ar"
    logger.info("Starting pricing pipeline for product=%r language=%s", raw_input.product_name, language)

    # ------------------------------------------------------------------
    # Stage 1: Deterministic Unit Economics Engine
    # ------------------------------------------------------------------
    yield _stage_event("unit-economics", "running")
    try:
        economics = compute_unit_economics(raw_input)
    except UnviableUnitEconomicsError as error:
        logger.info("Stage 1 unit economics unviable: %s", error)
        if is_ar:
            fail_line = "المساهمة لكل وحدة غير موجبة عند السعر السوقي الحالي — تفعيل مسار التعافي."
            rec_line = f"تم إعداد خطة تعافي اقتصادية لـ {raw_input.product_name}."
        else:
            fail_line = "Per-unit contribution is non-positive at current market pricing — entering recovery."
            rec_line = f"Prepared economics recovery plan for {raw_input.product_name}."
        yield _stage_event("unit-economics", "running", fail_line)
        yield _stage_event("unit-economics", "failed")
        yield _stage_event("report-synthesizer", "running", rec_line)
        yield _stage_event("report-synthesizer", "passed")
        deliverable = _recover_unit_economics(error, language=language)
        yield {
            "type": "_complete",
            "run": PipelineRunResult(
                deliverable=deliverable,
                raw_input=raw_input,
                recovery_required_cogs_pct=error.required_cogs_reduction_pct,
            ),
        }
        return

    if is_ar:
        yield _stage_event(
            "unit-economics",
            "running",
            f"تكلفة الوحدة ${raw_input.landed_cogs_per_unit:.2f} · الشحن لكل طلب ${raw_input.fulfillment_shipping_per_order:.2f}.",
        )
        yield _stage_event(
            "unit-economics",
            "running",
            f"معدل المرتجعات المطبّق {economics.applied_return_rate_pct:.1f}% · تكلفة الاستحواذ ${economics.applied_cac:.2f}.",
        )
        trap_trace = (
            f"تم رصد فخ الوحدة المفردة — الحد الأدنى المقترح للحزمة {economics.recommended_min_bundle_units} وحدات."
            if economics.single_unit_trap
            else "اقتصاديات الوحدة المفردة موجبة — البيع الفردي قابل للتنفيذ."
        )
    else:
        yield _stage_event(
            "unit-economics",
            "running",
            f"Landed COGS ${raw_input.landed_cogs_per_unit:.2f} · shipping ${raw_input.fulfillment_shipping_per_order:.2f}/order.",
        )
        yield _stage_event(
            "unit-economics",
            "running",
            f"Applied return rate {economics.applied_return_rate_pct:.1f}% · CAC ${economics.applied_cac:.2f}.",
        )
        trap_trace = (
            f"Single-unit paid-ad trap detected — bundle default recommended ({economics.recommended_min_bundle_units}+ units)."
            if economics.single_unit_trap
            else "Standalone unit economics clear paid acquisition — bundle available as optional upsell."
        )
    yield _stage_event("unit-economics", "running", trap_trace)
    yield _stage_event("unit-economics", "passed")

    # ------------------------------------------------------------------
    # Stage 2: Market Analyst Agent + Van Westendorp Corridor
    # ------------------------------------------------------------------
    yield _stage_event("market-analyst", "running")
    try:
        market = _call_market_analyst(raw_input, economics, language)
    except (OpenAIError, ValueError, ArithmeticError) as error:
        yield _stage_event("market-analyst", "failed")
        _raise_inference_error("Market analysis could not be completed.", error)

    stats = market.competitor_stats
    sweet_low, sweet_high = compute_van_westendorp_corridor(
        stats.direct_competitor_price_median,
        raw_input.value_driver,
        value_driver_hint,
    )
    if is_ar:
        yield _stage_event(
            "market-analyst",
            "running",
            f"تم تحليل {len(raw_input.direct_competitors)} منافسين مباشرين: ${stats.direct_competitor_price_min:.2f}–${stats.direct_competitor_price_max:.2f} (الوسيط ${stats.direct_competitor_price_median:.2f}).",
        )
        yield _stage_event(
            "market-analyst",
            "running",
            f"النطاق الأمثل للتسعير (Van Westendorp): ${sweet_low:.2f}–${sweet_high:.2f} · الشريحة: {market.recommended_tier.value}.",
        )
    else:
        yield _stage_event(
            "market-analyst",
            "running",
            f"Analyzed {len(raw_input.direct_competitors)} direct listings: ${stats.direct_competitor_price_min:.2f}–${stats.direct_competitor_price_max:.2f} (median ${stats.direct_competitor_price_median:.2f}).",
        )
        yield _stage_event(
            "market-analyst",
            "running",
            f"Van Westendorp sweet-spot corridor: ${sweet_low:.2f}–${sweet_high:.2f} · tier: {market.recommended_tier.value}.",
        )
    yield _stage_event("market-analyst", "passed")

    state = InternalPipelineState(
        raw_input=raw_input,
        unit_economics=economics,
        market_analysis=market,
        competitor_stats=stats,
    )
    all_seen_offer_ids: set[str] = set()
    tested: list[OfferStressTestReport] = []
    tested_candidates_by_id: dict[str, CandidateOffer] = {}
    feedback: str | None = None
    revision_loops = 0

    for attempt in range(MAX_RETRIES + 1):
        state.retry_count = attempt
        logger.info("Running offer architect attempt %d/%d", attempt + 1, MAX_RETRIES + 1)

        # ------------------------------------------------------------------
        # Stage 3: Offer Architect Agent
        # ------------------------------------------------------------------
        yield _stage_event("offer-architect", "running")
        try:
            batch = _call_offer_architect(raw_input, economics, market, feedback, language)
        except (OpenAIError, ValueError, ArithmeticError) as error:
            if attempt == MAX_RETRIES:
                yield _stage_event("offer-architect", "failed")
                _raise_inference_error("Offer proposals could not be completed.", error)
            detail = _format_architect_error(error)
            logger.warning("Offer architect attempt %d failed validation/inference: %s", attempt + 1, detail)
            revision_loops += 1
            trace_msg = (
                f"إعادة صياغة العرض بعد ملاحظة التحقق (المحاولة {attempt + 1}/{MAX_RETRIES + 1})."
                if is_ar
                else f"Revising offer batch after schema/boundary check (attempt {attempt + 1}/{MAX_RETRIES + 1})."
            )
            yield _stage_event("offer-architect", "revised", trace_msg)
            feedback = (
                f"Fix the previous proposal validation error: {detail}."
                + (f" Previous revision feedback: {feedback}" if feedback else "")
            )
            continue

        state.offer_candidates = batch
        all_seen_offer_ids.update(candidate.offer_id for candidate in batch.candidates)
        for cand in batch.candidates:
            tested_candidates_by_id[cand.offer_id] = cand

        eligible, rejected = batch.partition_candidates(economics)
        lead_offer = eligible[0] if eligible else batch.candidates[0]
        if is_ar:
            yield _stage_event(
                "offer-architect",
                "running",
                f"تم اقتراح {len(batch.candidates)} عروض ({len(eligible)} مؤهلة اقتصاديًا) — العرض الرئيسي: {lead_offer.bundle_name} بسعر ${lead_offer.bundle_price:.2f}.",
            )
        else:
            yield _stage_event(
                "offer-architect",
                "running",
                f"Proposed {len(batch.candidates)} offers ({len(eligible)} cleared pre-stress checks) — lead cart: {lead_offer.bundle_name} at ${lead_offer.bundle_price:.2f}.",
            )
        yield _stage_event("offer-architect", "passed")

        reasons = [
            f"{candidate.offer_id} (hero ${candidate.hero_unit_price:.2f}, "
            f"{candidate.bundle_units} units at ${candidate.bundle_price:.2f}): "
            + ", ".join(violations)
            for candidate, violations in rejected
        ]
        state.rejected_candidates_log.extend(reasons)
        state.all_candidates_failed_economics = not eligible

        # ------------------------------------------------------------------
        # Stage 4: Deterministic Stress-Test Engine
        # ------------------------------------------------------------------
        yield _stage_event("stress-test", "running")
        try:
            state.stress_tests = [run_stress_test(offer, raw_input, economics) for offer in eligible]
        except (ArithmeticError, ValueError) as error:
            yield _stage_event("stress-test", "failed")
            _raise_inference_error("Offer economics could not be evaluated.", error)
        tested.extend(state.stress_tests)

        if not eligible:
            logger.info("All %d candidates failed pre-stress economics on attempt %d", len(rejected), attempt + 1)
            fail_trace = (
                "لم تجتز العروض المقترحة حدود الاقتصاديات المبدئية — إرسال ملاحظات للمراجعة."
                if is_ar
                else "All proposed candidates failed pre-stress economics checks — requesting revision."
            )
            yield _stage_event("stress-test", "failed", fail_trace)
            if attempt < MAX_RETRIES:
                revision_loops += 1
                yield _stage_event(
                    "pricing-judge",
                    "revised",
                    "طلب المراجعة: تعديل السعر وحجم الحزمة لتجاوز حدود الربحية."
                    if is_ar
                    else "Revision requested: adjust cart size and pricing to clear contribution checks.",
                )
            feedback = "Revise the proposals to clear the economics checks. " + " | ".join(reasons)
            continue

        # Emit deterministic scenario lines for the top passing (or first) report
        preview_report = next((r for r in state.stress_tests if r.overall_passed), state.stress_tests[0])
        active_scenarios = (
            preview_report.bundle_scenarios
            if economics.single_unit_trap
            else preview_report.hero_scenarios
        )
        for sc in active_scenarios:
            verdict_txt = ("ناجح" if sc.passed else "فاشل") if is_ar else ("PASS" if sc.passed else "FAIL")
            roas_txt = "غير متاح" if (is_ar and sc.break_even_roas >= 999.99) else (
                "n/a" if sc.break_even_roas >= 999.99 else f"{sc.break_even_roas:.2f}x"
            )
            yield _stage_event(
                "stress-test",
                "running",
                f"{sc.scenario.value}: ${sc.net_profit_per_order:.2f} ({sc.net_margin_pct:.1f}%) · ROAS {roas_txt} [{verdict_txt}]",
            )
        any_passed = any(r.overall_passed for r in state.stress_tests)
        yield _stage_event("stress-test", "passed" if any_passed else "failed")

        # ------------------------------------------------------------------
        # Stage 5: Pricing Judge Agent
        # ------------------------------------------------------------------
        yield _stage_event("pricing-judge", "running")
        try:
            decision = _call_pricing_judge(economics, market, batch, state.stress_tests, language)
        except (OpenAIError, ValueError, ArithmeticError) as error:
            if attempt == MAX_RETRIES:
                yield _stage_event("pricing-judge", "failed")
                _raise_inference_error("Offer review could not be completed.", error)
            detail = _format_architect_error(error)
            logger.warning("Pricing judge attempt %d failed: %s", attempt + 1, detail)
            revision_loops += 1
            yield _stage_event(
                "pricing-judge",
                "revised",
                "إعادة التقييم مع مهندس العروض." if is_ar else "Requesting revised offer batch for review.",
            )
            feedback = "Submit offers that can be assessed against the launch checks."
            continue
        state.judge_verdict = decision

        passing_reports = {
            report.offer_id: report for report in state.stress_tests if report.overall_passed
        }
        approved_offer = next(
            (offer for offer in eligible if offer.offer_id == decision.selected_offer_id), None
        )
        if decision.approved and approved_offer and approved_offer.offer_id in passing_reports:
            approved_report = passing_reports[approved_offer.offer_id]
            rejected_ids = sorted(all_seen_offer_ids - {approved_offer.offer_id})
            safe_judge_note = _sanitize_text(decision.judge_reasoning, [approved_offer.offer_id, *rejected_ids])
            judge_status = "revised" if revision_loops > 0 else "passed"
            yield _stage_event("pricing-judge", judge_status, safe_judge_note)

            # ------------------------------------------------------------------
            # Stage 6: Report Synthesizer Agent (with retry + deterministic fallback)
            # ------------------------------------------------------------------
            yield _stage_event("report-synthesizer", "running")
            deliverable: FinalDeliverable
            try:
                deliverable = _call_report_writer(
                    raw_input=raw_input,
                    economics=economics,
                    market=market,
                    approved_offer=approved_offer,
                    approved_report=approved_report,
                    decision=decision,
                    rejected_ids=rejected_ids,
                    language=language,
                )
            except (OpenAIError, ValueError, ArithmeticError) as error:
                detail = _format_architect_error(error)
                logger.warning("Report writer attempt 1 failed (%s); retrying with corrective feedback", detail)
                if "discount ceiling" in detail.lower():
                    report_feedback = (
                        "Your previous narrative mentioned a discount above the approved limit of "
                        f"{decision.approved_max_discount_ceiling_pct:g}%. "
                        "Rewrite the narrative without any discount percentage above "
                        f"{decision.approved_max_discount_ceiling_pct:g}%."
                    )
                else:
                    report_feedback = (
                        f"Fix the previous report error ({detail}) and return a valid "
                        "ReportNarrativeDraft using only the supplied facts."
                    )
                try:
                    deliverable = _call_report_writer(
                        raw_input=raw_input,
                        economics=economics,
                        market=market,
                        approved_offer=approved_offer,
                        approved_report=approved_report,
                        decision=decision,
                        rejected_ids=rejected_ids,
                        language=language,
                        revision_feedback=report_feedback,
                    )
                except (OpenAIError, ValueError, ArithmeticError) as retry_error:
                    logger.warning(
                        "Report writer retry failed (%s); falling back to deterministic template",
                        type(retry_error).__name__,
                    )
                    fallback_kwargs: dict[str, Any] = {
                        "raw_input": raw_input,
                        "unit_economics": economics,
                        "market_analysis": market,
                        "approved_offer": approved_offer,
                        "approved_stress_report": approved_report,
                        "judge_verdict": decision,
                        "rejected_offer_ids": rejected_ids,
                    }
                    if language != "en":
                        fallback_kwargs["language"] = language
                    deliverable = build_deterministic_fallback_deliverable(**fallback_kwargs)

            done_trace = (
                f"تم إعداد التقرير التنفيذي المعتمد لـ {raw_input.product_name}."
                if is_ar
                else f"Final executive pricing report ready for {raw_input.product_name}."
            )
            yield _stage_event("report-synthesizer", "passed", done_trace)
            yield {
                "type": "_complete",
                "run": PipelineRunResult(
                    deliverable=deliverable,
                    raw_input=raw_input,
                    unit_economics=economics,
                    market_analysis=market,
                    approved_offer=approved_offer,
                    approved_stress_report=approved_report,
                    judge_verdict=decision,
                    tested_reports=tested,
                    best_candidate=approved_offer,
                    revision_loops=revision_loops,
                    rejected_offer_ids=rejected_ids,
                    sweet_spot_low=sweet_low,
                    sweet_spot_high=sweet_high,
                ),
            }
            return

        # Judge rejected — loop back to Offer Architect if retries remain
        feedback = decision.revision_feedback_for_architect or "Propose an offer that clears the launch checks."
        safe_feedback = _sanitize_text(feedback, sorted(all_seen_offer_ids))
        if attempt < MAX_RETRIES:
            revision_loops += 1
            loop_trace = (
                f"جولة مراجعة #{revision_loops}: {safe_feedback[:180]}"
                if is_ar
                else f"Revision loop #{revision_loops}: {safe_feedback[:180]}"
            )
            yield _stage_event("pricing-judge", "revised", loop_trace)
        else:
            yield _stage_event(
                "pricing-judge",
                "failed",
                f"استنفاد محاولات المراجعة ({revision_loops}): {safe_feedback[:180]}"
                if is_ar
                else f"Revisions exhausted ({revision_loops}): {safe_feedback[:180]}",
            )

    state.revisions_exhausted = True
    logger.info("Revisions exhausted after %d attempts; returning recovery deliverable", MAX_RETRIES + 1)
    deliverable = _recover_exhausted_proposals(economics, tested, language=language)
    best_candidate: CandidateOffer | None = None
    if tested:
        best_report = max(
            tested,
            key=lambda r: min(
                s.net_profit_per_order
                for s in (r.bundle_scenarios if economics.single_unit_trap else r.hero_scenarios)
            ),
        )
        best_candidate = tested_candidates_by_id.get(best_report.offer_id)
    elif state.offer_candidates and state.offer_candidates.candidates:
        best_candidate = state.offer_candidates.candidates[0]

    yield _stage_event(
        "report-synthesizer",
        "passed",
        f"تم إعداد خطة التعافي لـ {raw_input.product_name}."
        if is_ar
        else f"Recovery plan prepared for {raw_input.product_name}.",
    )
    yield {
        "type": "_complete",
        "run": PipelineRunResult(
            deliverable=deliverable,
            raw_input=raw_input,
            unit_economics=economics,
            market_analysis=market,
            judge_verdict=state.judge_verdict,
            tested_reports=tested,
            best_candidate=best_candidate,
            revision_loops=revision_loops,
            rejected_offer_ids=sorted(all_seen_offer_ids),
            sweet_spot_low=sweet_low,
            sweet_spot_high=sweet_high,
        ),
    }


def run_pricing_pipeline(raw_input: PricingInput, *, language: str = "en") -> FinalDeliverable:
    """Return an approved report or recovery after one proposal and at most two revisions."""
    final_run: PipelineRunResult | None = None
    for event in stream_pricing_pipeline(raw_input, language=language):
        if event.get("type") == "_complete":
            final_run = event["run"]
    if final_run is None:
        raise PricingInferenceError("Pricing pipeline exited without a result.")
    return final_run.deliverable
