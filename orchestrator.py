"""Run the pricing stages and route exhausted proposals to founder-facing recovery."""

import logging
from typing import NoReturn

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

from agents.llm_client import get_llm_connection_context
from agents.market_analyst import run_market_analyst
from agents.offer_architect import run_offer_architect
from agents.pricing_judge import run_pricing_judge
from agents.report_writer import build_deterministic_fallback_deliverable, run_report_writer
from engines.stress_test import run_stress_test
from engines.unit_economics import UnviableUnitEconomicsError, compute_unit_economics
from schemas import (
    FinalDeliverable,
    InternalPipelineState,
    NoViableOfferRecovery,
    OfferStressTestReport,
    PricingInput,
    UnitEconomicsResult,
)

MAX_RETRIES = 2

logger = logging.getLogger(__name__)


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


def _recover_unit_economics(error: UnviableUnitEconomicsError) -> FinalDeliverable:
    reduction = error.required_cogs_reduction_pct
    if reduction is None:
        adjustment = "Review and reduce the expected return rate before setting a launch price."
        steps = ["Check return assumptions against recent orders or a small pilot."]
    else:
        adjustment = f"Reduce landed unit cost by at least {reduction:g}% at the current reference price."
        steps = [
            "Request a lower landed unit cost from suppliers.",
            "If the cost cannot change, collect comparable listings at a higher price and rerun.",
        ]
    return _recovery_deliverable(
        NoViableOfferRecovery(
            headline_message="Current costs and market prices leave too little contribution to launch.",
            minimal_adjustment_required=adjustment,
            required_cogs_reduction_pct=reduction,
            actionable_next_steps=steps,
        )
    )


def _recover_exhausted_proposals(
    economics: UnitEconomicsResult, tested: list[OfferStressTestReport]
) -> FinalDeliverable:
    adjustment = "Revise the offer price, order quantity or costs, then rerun the launch checks."
    passed_stress = any(report.overall_passed for report in tested)
    if tested and not passed_stress:
        # A trapped hero is only a reference. Use both checkout paths when standalone sales are allowed.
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
        # Add a cent for display rounding and the engine's strict positive contribution rule.
        improvement = max(0.01, 0.01 - closest_worst_profit)
        adjustment = (
            f"Improve net profit by ${improvement:.2f} per order in the weakest scenario "
            "of the closest tested offer."
        )

    return _recovery_deliverable(
        NoViableOfferRecovery(
            no_profitable_price_possible=not passed_stress,
            headline_message="No proposed offer cleared the launch checks.",
            minimal_adjustment_required=adjustment,
            actionable_next_steps=[
                "Review landed costs, shipping and customer acquisition costs.",
                "Test a revised cart and promotion against the updated costs before launch.",
            ],
        ),
        economics,
    )


def run_pricing_pipeline(raw_input: PricingInput) -> FinalDeliverable:
    """Return an approved report or recovery after one proposal and at most two revisions."""
    logger.info("Starting pricing pipeline for product=%r", raw_input.product_name)
    try:
        economics = compute_unit_economics(raw_input)
    except UnviableUnitEconomicsError as error:
        logger.info("Stage 1 unit economics unviable: %s", error)
        return _recover_unit_economics(error)

    try:
        market = run_market_analyst(raw_input, economics)
    except (OpenAIError, ValueError, ArithmeticError) as error:
        _raise_inference_error("Market analysis could not be completed.", error)

    state = InternalPipelineState(
        raw_input=raw_input,
        unit_economics=economics,
        market_analysis=market,
        competitor_stats=market.competitor_stats,
    )
    all_seen_offer_ids: set[str] = set()
    tested: list[OfferStressTestReport] = []
    feedback: str | None = None

    for attempt in range(MAX_RETRIES + 1):
        state.retry_count = attempt
        logger.info("Running offer architect attempt %d/%d", attempt + 1, MAX_RETRIES + 1)
        try:
            batch = run_offer_architect(
                raw_input=raw_input,
                unit_economics=economics,
                market_analysis=market,
                revision_feedback=feedback,
            )
        except (OpenAIError, ValueError, ArithmeticError) as error:
            if attempt == MAX_RETRIES:
                _raise_inference_error("Offer proposals could not be completed.", error)
            detail = _format_architect_error(error)
            logger.warning("Offer architect attempt %d failed validation/inference: %s", attempt + 1, detail)
            feedback = (
                f"Fix the previous proposal validation error: {detail}."
                + (f" Previous revision feedback: {feedback}" if feedback else "")
            )
            continue

        state.offer_candidates = batch
        all_seen_offer_ids.update(candidate.offer_id for candidate in batch.candidates)
        eligible, rejected = batch.partition_candidates(economics)
        reasons = [
            f"{candidate.offer_id} (hero ${candidate.hero_unit_price:.2f}, "
            f"{candidate.bundle_units} units at ${candidate.bundle_price:.2f}): "
            + ", ".join(violations)
            for candidate, violations in rejected
        ]
        state.rejected_candidates_log.extend(reasons)
        state.all_candidates_failed_economics = not eligible
        try:
            state.stress_tests = [run_stress_test(offer, raw_input, economics) for offer in eligible]
        except (ArithmeticError, ValueError) as error:
            _raise_inference_error("Offer economics could not be evaluated.", error)
        tested.extend(state.stress_tests)
        if not eligible:
            logger.info("All %d candidates failed pre-stress economics on attempt %d", len(rejected), attempt + 1)
            feedback = "Revise the proposals to clear the economics checks. " + " | ".join(reasons)
            continue

        try:
            decision = run_pricing_judge(
                unit_economics=economics,
                market_analysis=market,
                offer_candidates=batch,
                stress_tests=state.stress_tests,
            )
        except (OpenAIError, ValueError, ArithmeticError) as error:
            if attempt == MAX_RETRIES:
                _raise_inference_error("Offer review could not be completed.", error)
            detail = _format_architect_error(error)
            logger.warning("Pricing judge attempt %d failed: %s", attempt + 1, detail)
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
            try:
                return run_report_writer(
                    raw_input=raw_input,
                    unit_economics=economics,
                    market_analysis=market,
                    approved_offer=approved_offer,
                    approved_stress_report=approved_report,
                    judge_verdict=decision,
                    rejected_offer_ids=rejected_ids,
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
                    return run_report_writer(
                        raw_input=raw_input,
                        unit_economics=economics,
                        market_analysis=market,
                        approved_offer=approved_offer,
                        approved_stress_report=approved_report,
                        judge_verdict=decision,
                        rejected_offer_ids=rejected_ids,
                        revision_feedback=report_feedback,
                    )
                except (OpenAIError, ValueError, ArithmeticError) as retry_error:
                    logger.warning(
                        "Report writer retry failed (%s); falling back to deterministic template",
                        type(retry_error).__name__,
                    )
                    return build_deterministic_fallback_deliverable(
                        raw_input=raw_input,
                        unit_economics=economics,
                        market_analysis=market,
                        approved_offer=approved_offer,
                        approved_stress_report=approved_report,
                        judge_verdict=decision,
                        rejected_offer_ids=rejected_ids,
                    )

        feedback = decision.revision_feedback_for_architect or "Propose an offer that clears the launch checks."

    state.revisions_exhausted = True
    logger.info("Revisions exhausted after %d attempts; returning recovery deliverable", MAX_RETRIES + 1)
    return _recover_exhausted_proposals(economics, tested)
