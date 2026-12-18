"""Offline tests for Phase 1A demo stability improvements."""

import importlib
import json
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch

import httpx
import openai
import pytest
from streamlit.testing.v1 import AppTest

from app.agents import llm_client
from app.core.benchmarks import PRESETS
from app.engines.stress_test import run_stress_test
from app.core.schemas import (
    CandidateOffer,
    FinalDeliverable,
    JudgeDecision,
    LaunchTactic,
    OfferArchitectOutput,
    PriceEndingStyle,
    ReportNarrativeDraft,
)
from tests.conftest import _make_market
from tests.test_judge_masking import FORBIDDEN_INTERNAL_TOKENS
from ui import input_form


def _draft(summary: str = "Tested synthetic offer for offline pipeline coverage.") -> ReportNarrativeDraft:
    return ReportNarrativeDraft(
        executive_summary=summary,
        unit_economics_health_summary="The scenario report contains deterministic order economics.",
        competitor_positioning_summary="Position against the supplied direct listing sample.",
        merchandising_checklist=["Display the price and included unit count."],
    )


def _dummy_request() -> httpx.Request:
    return httpx.Request("POST", "http://localhost:11434/v1/chat/completions")


def _dummy_response(status: int) -> httpx.Response:
    return httpx.Response(status, request=_dummy_request())


# ==============================================================================
# 1. LLM CLIENT: TIMEOUTS, CACHE REUSE, BACKOFF RETRY, JSON FALLBACK, SECRETS
# ==============================================================================


@pytest.mark.parametrize(
    ("base_url", "env_timeout", "expected_timeout"),
    [
        ("http://localhost:11434/v1", None, 180.0),
        ("http://127.0.0.1:11434/v1", None, 180.0),
        ("http://[::1]:11434/v1", None, 180.0),
        ("https://api.groq.com/openai/v1", None, 60.0),
        ("http://localhost:11434/v1", "45", 45.0),
        ("https://api.groq.com/openai/v1", "90", 90.0),
        ("https://api.groq.com/openai/v1", "not-a-number", 60.0),
        ("http://localhost:11434/v1", "-5", 180.0),
    ],
)
def test_llm_client_timeout_defaults_and_cache_reuse(
    monkeypatch: pytest.MonkeyPatch,
    base_url: str,
    env_timeout: str | None,
    expected_timeout: float,
) -> None:
    llm_client.clear_llm_client_cache()
    monkeypatch.setenv("LLM_BASE_URL", base_url)
    monkeypatch.setenv("LLM_API_KEY", "test-key")
    monkeypatch.setenv("LLM_MODEL", "qwen2.5:7b")
    if env_timeout is None:
        monkeypatch.delenv("LLM_TIMEOUT", raising=False)
    else:
        monkeypatch.setenv("LLM_TIMEOUT", env_timeout)

    created_kwargs: list[dict] = []

    class FakeOpenAI:
        def __init__(self, **kwargs):
            created_kwargs.append(kwargs)

    importlib.reload(llm_client)
    llm_client.clear_llm_client_cache()
    monkeypatch.setattr(llm_client, "OpenAI", FakeOpenAI)
    client_1, model_1 = llm_client.get_llm_client()
    client_2, model_2 = llm_client.get_llm_client()

    assert client_1 is client_2
    assert model_1 == model_2 == "qwen2.5:7b"
    assert len(created_kwargs) == 1
    assert created_kwargs[0]["timeout"] == expected_timeout
    assert created_kwargs[0]["max_retries"] == 0

    llm_client.clear_llm_client_cache()
    client_3, _ = llm_client.get_llm_client()
    assert client_3 is not client_1
    assert len(created_kwargs) == 2


def test_llm_connection_context_strips_url_credentials_and_hides_api_key(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    secret = "sk-secret-key-should-never-leak"
    monkeypatch.setenv("LLM_BASE_URL", "https://user:pass-token@api.example.com:8443/v1")
    monkeypatch.setenv("LLM_API_KEY", secret)
    monkeypatch.setenv("LLM_MODEL", "demo-model")

    endpoint, model = llm_client.get_llm_connection_context()
    assert endpoint == "https://api.example.com:8443/v1"
    assert model == "demo-model"
    assert "pass-token" not in endpoint
    assert secret not in endpoint


@pytest.mark.parametrize("error_kind", ["rate_limit", "timeout"])
def test_llm_client_retries_transient_errors_with_backoff(
    monkeypatch: pytest.MonkeyPatch,
    error_kind: str,
) -> None:
    expected = _draft()
    attempts = 0
    sleeps: list[float] = []

    def fake_parse(**_kwargs):
        nonlocal attempts
        attempts += 1
        if attempts == 1:
            if error_kind == "rate_limit":
                raise openai.RateLimitError("429", response=_dummy_response(429), body=None)
            raise openai.APITimeoutError(request=_dummy_request())
        return SimpleNamespace(choices=[SimpleNamespace(message=SimpleNamespace(parsed=expected))])

    fake_client = SimpleNamespace(
        base_url="http://localhost:11434/v1",
        beta=SimpleNamespace(chat=SimpleNamespace(completions=SimpleNamespace(parse=fake_parse))),
    )
    monkeypatch.setattr(llm_client, "get_llm_client", lambda: (fake_client, "demo-model"))
    monkeypatch.setenv("LLM_MAX_RETRIES", "1")
    monkeypatch.setenv("LLM_BACKOFF_SECONDS", "0.5")
    monkeypatch.setattr(llm_client.time, "sleep", sleeps.append)

    result = llm_client.call_structured_llm("sys", "{}", ReportNarrativeDraft)
    assert result == expected
    assert attempts == 2
    assert sleeps == [0.5]


def test_llm_client_falls_back_to_json_object_on_bad_request(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    expected = _draft("Parsed via json_object fallback.")
    create_calls: list[dict] = []

    def fake_parse(**_kwargs):
        raise openai.BadRequestError("json_schema not supported", response=_dummy_response(400), body=None)

    def fake_create(**kwargs):
        create_calls.append(kwargs)
        return SimpleNamespace(
            choices=[SimpleNamespace(message=SimpleNamespace(content=expected.model_dump_json()))]
        )

    fake_client = SimpleNamespace(
        base_url="https://api.groq.com/openai/v1",
        beta=SimpleNamespace(chat=SimpleNamespace(completions=SimpleNamespace(parse=fake_parse))),
        chat=SimpleNamespace(completions=SimpleNamespace(create=fake_create)),
    )
    monkeypatch.setattr(llm_client, "get_llm_client", lambda: (fake_client, "groq-model"))

    result = llm_client.call_structured_llm("sys", "{}", ReportNarrativeDraft)
    assert result == expected
    assert len(create_calls) == 1
    assert create_calls[0]["response_format"] == {"type": "json_object"}
    assert "JSON Schema" in create_calls[0]["messages"][0]["content"]


# ==============================================================================
# 2. ORCHESTRATOR: EXACT ARCHITECT VALIDATION FEEDBACK & REPORT RETRY/FALLBACK
# ==============================================================================


def test_orchestrator_passes_exact_offer_architect_validation_error(
    trapped_consumable_input,
    trapped_consumable_unit_econ,
    trapped_consumable_market,
    valid_and_invalid_candidates,
) -> None:
    from app.services.orchestrator import run_pricing_pipeline

    _, approved = valid_and_invalid_candidates.candidates
    second_offer = approved.model_copy(
        update={
            "offer_id": "offer_approved_4pack",
            "bundle_units": 4,
            "bundle_price": 54.99,
            "free_shipping_threshold": 54.99,
        }
    )
    good_batch = OfferArchitectOutput(candidates=[approved, second_offer])
    feedbacks: list[str | None] = []

    def fake_architect(*, revision_feedback=None, **_kwargs):
        feedbacks.append(revision_feedback)
        if len(feedbacks) == 1:
            raise ValueError("hero_unit_price ending does not match ending_style")
        return good_batch

    verdict = JudgeDecision(
        approved=True,
        selected_offer_id=approved.offer_id,
        launch_tactic_name=LaunchTactic.FULL_PRICE_SKIMMING,
        approved_max_discount_ceiling_pct=10.0,
        judge_reasoning="Approved on retry.",
    )
    with (
        patch("app.services.orchestrator.run_market_analyst", return_value=trapped_consumable_market),
        patch("app.services.orchestrator.run_offer_architect", side_effect=fake_architect),
        patch("app.services.orchestrator.run_pricing_judge", return_value=verdict),
        patch("app.agents.report_writer._invoke_report_llm", return_value=_draft()),
    ):
        result = run_pricing_pipeline(trapped_consumable_input)

    assert result.is_viable
    assert feedbacks[0] is None
    assert feedbacks[1] is not None
    assert "hero_unit_price ending does not match ending_style" in feedbacks[1]


def test_orchestrator_formats_pydantic_validation_error_compactly_for_architect(
    trapped_consumable_input,
    trapped_consumable_unit_econ,
    trapped_consumable_market,
    valid_and_invalid_candidates,
) -> None:
    from app.services.orchestrator import run_pricing_pipeline

    _, approved = valid_and_invalid_candidates.candidates
    second_offer = approved.model_copy(
        update={
            "offer_id": "offer_approved_4pack",
            "bundle_units": 4,
            "bundle_price": 54.99,
            "free_shipping_threshold": 54.99,
        }
    )
    good_batch = OfferArchitectOutput(candidates=[approved, second_offer])
    feedbacks: list[str | None] = []

    def fake_architect(*, revision_feedback=None, **_kwargs):
        feedbacks.append(revision_feedback)
        if len(feedbacks) == 1:
            OfferArchitectOutput.model_validate({"candidates": []})
        return good_batch

    verdict = JudgeDecision(
        approved=True,
        selected_offer_id=approved.offer_id,
        launch_tactic_name=LaunchTactic.FULL_PRICE_SKIMMING,
        approved_max_discount_ceiling_pct=10.0,
        judge_reasoning="Approved on retry.",
    )
    with (
        patch("app.services.orchestrator.run_market_analyst", return_value=trapped_consumable_market),
        patch("app.services.orchestrator.run_offer_architect", side_effect=fake_architect),
        patch("app.services.orchestrator.run_pricing_judge", return_value=verdict),
        patch("app.agents.report_writer._invoke_report_llm", return_value=_draft()),
    ):
        result = run_pricing_pipeline(trapped_consumable_input)

    assert result.is_viable
    assert feedbacks[1] is not None
    assert "candidates" in feedbacks[1]
    assert "https://errors.pydantic.dev" not in feedbacks[1]


def test_orchestrator_retries_report_writer_with_corrective_feedback_and_succeeds(
    trapped_consumable_input,
    trapped_consumable_unit_econ,
    trapped_consumable_market,
    valid_and_invalid_candidates,
) -> None:
    from app.services.orchestrator import run_pricing_pipeline

    _, approved = valid_and_invalid_candidates.candidates
    second_offer = approved.model_copy(
        update={
            "offer_id": "offer_approved_4pack",
            "bundle_units": 4,
            "bundle_price": 54.99,
            "free_shipping_threshold": 54.99,
        }
    )
    batch = OfferArchitectOutput(candidates=[approved, second_offer])
    verdict = JudgeDecision(
        approved=True,
        selected_offer_id=approved.offer_id,
        launch_tactic_name=LaunchTactic.WELCOME_CODE_PENETRATION,
        approved_max_discount_ceiling_pct=10.0,
        judge_reasoning="Approved.",
    )
    captured_payloads: list[dict] = []

    def fake_report_llm(_prompt: str, payload_json: str) -> ReportNarrativeDraft:
        payload = json.loads(payload_json)
        captured_payloads.append(payload)
        if len(captured_payloads) == 1:
            return _draft("Launch with a 40% discount right away.")
        return _draft("Launch with up to a 10% welcome discount.")

    with (
        patch("app.services.orchestrator.run_market_analyst", return_value=trapped_consumable_market),
        patch("app.services.orchestrator.run_offer_architect", return_value=batch),
        patch("app.services.orchestrator.run_pricing_judge", return_value=verdict),
        patch("app.agents.report_writer._invoke_report_llm", side_effect=fake_report_llm),
    ):
        result = run_pricing_pipeline(trapped_consumable_input)

    assert len(captured_payloads) == 2
    assert "revision_feedback" not in captured_payloads[0]
    assert "10%" in captured_payloads[1]["revision_feedback"]
    assert result.is_viable
    assert result.used_fallback_template is False
    assert "10% welcome discount" in result.executive_summary


@pytest.mark.parametrize("failure_mode", ["discount_violation", "connection_error"])
def test_orchestrator_falls_back_to_deterministic_template_when_report_retry_fails(
    trapped_consumable_input,
    trapped_consumable_unit_econ,
    trapped_consumable_market,
    valid_and_invalid_candidates,
    failure_mode: str,
) -> None:
    from app.services.orchestrator import run_pricing_pipeline

    rejected, approved = valid_and_invalid_candidates.candidates
    batch = OfferArchitectOutput(candidates=[rejected, approved])
    stress = run_stress_test(approved, trapped_consumable_input, trapped_consumable_unit_econ)
    verdict = JudgeDecision(
        approved=True,
        selected_offer_id=approved.offer_id,
        launch_tactic_name=LaunchTactic.WELCOME_CODE_PENETRATION,
        approved_max_discount_ceiling_pct=min(10.0, stress.max_safe_discount_pct),
        judge_reasoning="Approved.",
    )

    def fake_report_llm(_prompt: str, _payload_json: str):
        if failure_mode == "discount_violation":
            return _draft("Offer 99% off to every customer.")
        raise openai.APIConnectionError(request=_dummy_request())

    with (
        patch("app.services.orchestrator.run_market_analyst", return_value=trapped_consumable_market),
        patch("app.services.orchestrator.run_offer_architect", return_value=batch),
        patch("app.services.orchestrator.run_pricing_judge", return_value=verdict),
        patch("app.agents.report_writer._invoke_report_llm", side_effect=fake_report_llm) as report_llm,
    ):
        result = run_pricing_pipeline(trapped_consumable_input)

    assert report_llm.call_count == 2
    assert result.is_viable is True
    assert result.used_fallback_template is True
    assert result.decision_1_hero.retail_price_formatted == f"${approved.hero_unit_price:,.2f}"
    assert result.decision_2_bundle.bundle_units == approved.bundle_units
    assert result.decision_2_bundle.bundle_price_formatted == f"${approved.bundle_price:,.2f}"
    assert len(result.stress_test_matrix) == 3
    serialized = result.model_dump_json()
    for token in FORBIDDEN_INTERNAL_TOKENS:
        assert token not in serialized, f"Leaked internal token in fallback output: {token}"


# ==============================================================================
# 3. ERROR CLASSIFICATION & SECRET SAFETY
# ==============================================================================


@pytest.mark.parametrize(
    ("exc_factory", "expected_kind", "expected_hint"),
    [
        (lambda: openai.APITimeoutError(request=_dummy_request()), "timeout", "timed out"),
        (lambda: openai.APIConnectionError(request=_dummy_request()), "connection", "connect"),
        (
            lambda: openai.AuthenticationError("bad key", response=_dummy_response(401), body=None),
            "auth",
            "LLM_API_KEY",
        ),
        (
            lambda: openai.RateLimitError("429", response=_dummy_response(429), body=None),
            "rate_limit",
            "429",
        ),
        (
            lambda: openai.NotFoundError("not found", response=_dummy_response(404), body=None),
            "not_found",
            "not found",
        ),
        (
            lambda: openai.BadRequestError("bad schema", response=_dummy_response(400), body=None),
            "bad_request",
            "structured-output",
        ),
    ],
)
def test_orchestrator_classifies_llm_errors_without_leaking_api_key(
    monkeypatch: pytest.MonkeyPatch,
    trapped_consumable_input,
    exc_factory,
    expected_kind: str,
    expected_hint: str,
) -> None:
    from app.services.orchestrator import PricingInferenceError, run_pricing_pipeline

    secret = "sk-super-secret-token-never-print"
    monkeypatch.setenv("LLM_BASE_URL", "https://user:hidden@api.example.com/v1")
    monkeypatch.setenv("LLM_MODEL", "demo-model")
    monkeypatch.setenv("LLM_API_KEY", secret)

    with (
        patch("app.agents.market_analyst.call_structured_llm", side_effect=exc_factory()),
        pytest.raises(PricingInferenceError, match=r"^Market analysis could not be completed\.$") as exc_info,
    ):
        run_pricing_pipeline(trapped_consumable_input)

    err = exc_info.value
    assert err.error_kind == expected_kind
    assert expected_hint.lower() in err.user_message.lower()
    assert secret not in err.user_message
    assert secret not in str(err)
    assert "hidden" not in err.user_message


# ==============================================================================
# 4. STREAMLIT UI: STALE REPORT CLEARING, CLEAR ERRORS, FALLBACK NOTICE
# ==============================================================================


def test_apply_preset_to_state_clears_previous_deliverable() -> None:
    state: dict = {"deliverable": "stale-deliverable"}
    input_form.apply_preset_to_state(PRESETS["Skincare"], state)
    assert "deliverable" not in state


def test_streamlit_clears_old_report_on_preset_change_and_new_analysis_failure() -> None:
    app_path = Path(__file__).resolve().parents[1] / "ui" / "app.py"
    skincare = PRESETS["Skincare"]
    from app.engines.unit_economics import compute_unit_economics

    econ = compute_unit_economics(skincare)
    market = _make_market(skincare, econ)
    offers = OfferArchitectOutput(
        candidates=[
            CandidateOffer(
                offer_id="offer_serum_a",
                hero_unit_price=55.00,
                ending_style=PriceEndingStyle.WHOLE_PRESTIGE,
                per_use_framing="compare_prices",
                bundle_name="Two-Bottle Routine Duo",
                bundle_units=2,
                bundle_price=98.00,
                free_shipping_threshold=98.00,
                enable_bnpl=True,
                merchandising_rationale="Optional duo.",
            ),
            CandidateOffer(
                offer_id="offer_serum_b",
                hero_unit_price=58.00,
                ending_style=PriceEndingStyle.WHOLE_PRESTIGE,
                per_use_framing="compare_prices",
                bundle_name="Three-Bottle Routine Set",
                bundle_units=3,
                bundle_price=140.00,
                free_shipping_threshold=98.00,
                enable_bnpl=True,
                merchandising_rationale="Larger routine set.",
            ),
        ]
    )
    verdict = JudgeDecision(
        approved=True,
        selected_offer_id="offer_serum_a",
        launch_tactic_name=LaunchTactic.FULL_PRICE_SKIMMING,
        approved_max_discount_ceiling_pct=10.0,
        judge_reasoning="Approved.",
    )

    with (
        patch("app.agents.market_analyst.call_structured_llm", return_value=market),
        patch("app.agents.offer_architect.call_structured_llm", return_value=offers),
        patch("app.agents.pricing_judge._invoke_judge_llm", return_value=verdict),
        patch("app.agents.report_writer._invoke_report_llm", return_value=_draft("Skincare launch summary.")),
    ):
        app = AppTest.from_file(str(app_path)).run(timeout=15)
        app.button(key="pricing_form_preset_btn_Skincare").click().run(timeout=15)
        app.button(key="pricing_form_submit_btn").click().run(timeout=15)

    assert not app.exception
    assert "Skincare launch summary." in [t.value for t in app.text]
    assert app.table

    # Switching presets clears the old report immediately.
    app.button(key="pricing_form_preset_btn_High-Ticket Durable").click().run(timeout=15)
    assert not app.exception
    assert "deliverable" not in app.session_state
    assert "Skincare launch summary." not in [t.value for t in app.text]
    assert not app.table

    # Running a new analysis that succeeds then running one that fails clears the stale report
    # and shows the specific LLM connection error.
    durable = PRESETS["High-Ticket Durable"]
    durable_econ = compute_unit_economics(durable)
    durable_market = _make_market(durable, durable_econ)
    durable_offers = OfferArchitectOutput(
        candidates=[
            CandidateOffer(
                offer_id="offer_durable_a",
                hero_unit_price=169.00,
                ending_style=PriceEndingStyle.WHOLE_PRESTIGE,
                per_use_framing="compare_prices",
                bundle_name="Single Dutch Oven",
                bundle_units=1,
                bundle_price=169.00,
                free_shipping_threshold=150.00,
                enable_bnpl=True,
                merchandising_rationale="Flagship unit.",
            ),
            CandidateOffer(
                offer_id="offer_durable_b",
                hero_unit_price=189.00,
                ending_style=PriceEndingStyle.WHOLE_PRESTIGE,
                per_use_framing="compare_prices",
                bundle_name="Two-Oven Bundle",
                bundle_units=2,
                bundle_price=349.00,
                free_shipping_threshold=150.00,
                enable_bnpl=True,
                merchandising_rationale="Gift bundle.",
            ),
        ]
    )
    durable_verdict = JudgeDecision(
        approved=True,
        selected_offer_id="offer_durable_a",
        launch_tactic_name=LaunchTactic.FULL_PRICE_SKIMMING,
        approved_max_discount_ceiling_pct=15.0,
        judge_reasoning="Approved.",
    )
    with (
        patch("app.agents.market_analyst.call_structured_llm", return_value=durable_market),
        patch("app.agents.offer_architect.call_structured_llm", return_value=durable_offers),
        patch("app.agents.pricing_judge._invoke_judge_llm", return_value=durable_verdict),
        patch("app.agents.report_writer._invoke_report_llm", return_value=_draft("Durable run summary.")),
    ):
        app.button(key="pricing_form_submit_btn").click().run(timeout=15)
    assert "Durable run summary." in [t.value for t in app.text]

    with patch(
        "app.agents.market_analyst.call_structured_llm",
        side_effect=openai.APIConnectionError(request=_dummy_request()),
    ):
        app.button(key="pricing_form_submit_btn").click().run(timeout=15)

    assert not app.exception
    assert "deliverable" not in app.session_state
    assert "Durable run summary." not in [t.value for t in app.text]
    assert app.error
    assert "Could not connect to" in app.error[0].value


def test_streamlit_report_view_discloses_fallback_template() -> None:
    fixture_path = Path(__file__).parent / "fixtures" / "market_offer" / "viable_final_deliverable.json"
    deliverable = FinalDeliverable.model_validate(
        {**json.loads(fixture_path.read_text(encoding="utf-8")), "used_fallback_template": True}
    )
    serialized = deliverable.model_dump_json()
    app = AppTest.from_string(
        "import json\n"
        "from app.core.schemas import FinalDeliverable\n"
        "from ui.report_view import render_report_view\n"
        f"deliverable = FinalDeliverable.model_validate(json.loads({serialized!r}))\n"
        "render_report_view(deliverable)\n"
    ).run(timeout=15)
    assert not app.exception
    assert app.info
    notice = app.info[0].value.lower()
    assert "template" in notice
    assert "not ai-written" in notice
