"""Offline FastAPI endpoint, SSE stream, bilingual, and LLM fallback tests."""

from __future__ import annotations

import json
from types import SimpleNamespace
from unittest.mock import patch

import httpx
import openai
import pytest
from fastapi.testclient import TestClient

from app.agents import llm_client
from app.core.schemas import (
    CandidateOffer,
    JudgeDecision,
    LaunchTactic,
    OfferArchitectOutput,
    PriceEndingStyle,
    ReportNarrativeDraft,
)
from app.engines.unit_economics import compute_unit_economics
from app.main import app
from app.services.response_mapper import map_request_to_pricing_input
from app.api.schemas import AnalyzeRequest
from tests.conftest import _make_market
from tests.test_judge_masking import FORBIDDEN_INTERNAL_TOKENS

client = TestClient(app)


def _parse_sse(body: str) -> list[dict]:
    events: list[dict] = []
    for raw in body.split("\n\n"):
        lines = [line[5:].strip() for line in raw.splitlines() if line.startswith("data:")]
        if lines:
            events.append(json.loads("".join(lines)))
    return events


def _nile_roast_payload(language: str = "en") -> dict:
    return {
        "language": language,
        "product": {
            "name": "Nile Roast Cold Brew",
            "category": "food-beverage",
            "purchase_frequency": "replenishable",
            "value_driver": "quality",
            "uses_per_unit": 8,
            "use_label": "cup",
        },
        "unit_economics": {
            "landed_cogs": 3.8,
            "shipping_per_order": 6.95,
            "wholesale_buffer_pct": 45,
            "promo_buffer_pct": 15,
            "return_rate_pct": 3,
            "cac": 24,
        },
        "competitors": [
            {"name": "Saqqara Cold Coffee", "price": 16.99},
            {"name": "Delta Bean Co.", "price": 18.50},
            {"name": "Brewline Concentrate", "price": 21.99},
            {"name": "Morning Ritual Cold Brew", "price": 24.99},
        ],
    }


def _lumina_payload(language: str = "en") -> dict:
    return {
        "language": language,
        "product": {
            "name": "Lumina Vitamin C Serum",
            "category": "beauty-skincare",
            "purchase_frequency": "replenishable",
            "value_driver": "prestige",
            "uses_per_unit": 60,
        },
        "unit_economics": {
            "landed_cogs": 8.5,
            "shipping_per_order": 6.0,
            "wholesale_buffer_pct": 45,
            "promo_buffer_pct": 15,
            "return_rate_pct": None,
            "cac": None,
        },
        "competitors": [
            {"name": "Naturium Vitamin C Complex", "price": 44.0},
            {"name": "Glow Recipe Guava Vitamin C", "price": 58.0},
            {"name": "Summer Fridays CC Me Serum", "price": 62.0},
            {"name": "Drunk Elephant C-Firma", "price": 78.0},
        ],
    }


def _draft(ar: bool = False) -> ReportNarrativeDraft:
    if ar:
        return ReportNarrativeDraft(
            executive_summary="أطلق المنتج مع الحزمة المعتمدة كخيار الدفع الرئيسي وسقف خصم منضبط.",
            unit_economics_health_summary="نتائج اختبارات الضغط موجبة عبر السيناريوهات الثلاثة المعتمدة.",
            competitor_positioning_summary="التموضع السعري متوازن أمام المنافسين المباشرين المُدخلين.",
            merchandising_checklist=[
                "عرض عدد وحدات الحزمة بوضوح على صفحة المنتج.",
                "تثبيت حد الشحن المجاني لتعزيز متوسط قيمة السلة.",
            ],
        )
    return ReportNarrativeDraft(
        executive_summary="Launch with the approved bundle checkout and disciplined discount cap.",
        unit_economics_health_summary="All modeled scenarios remain positive under current costs.",
        competitor_positioning_summary="Positioned cleanly within the observed direct competitor range.",
        merchandising_checklist=[
            "Display unit count and per-use anchor clearly on the PDP.",
            "Set the free-shipping bar to steer shoppers to the primary cart.",
        ],
    )


# ==============================================================================
# 1. HEALTH, SIMULATE, AND COMPETITOR DISCOVERY
# ==============================================================================


def test_health_endpoint() -> None:
    resp = client.get("/api/health")
    assert resp.status_code == 200
    assert resp.json() == {"status": "ok", "service": "marginjudge-ai"}


def test_simulate_exact_math_matches_frontend_economics() -> None:
    payload = {
        "price": 54.99,
        "units": 3,
        "cogsPerUnit": 3.80,
        "addOnCogs": 0.0,
        "shippingPerOrder": 6.95,
        "cac": 24.0,
        "returnRate": 0.03,
        "discountPct": 0.10,
    }
    resp = client.post("/api/simulate", json=payload)
    assert resp.status_code == 200
    data = resp.json()

    # Mirror frontend/lib/economics.ts exact formulas
    expected_revenue = 54.99 * 0.90
    expected_cogs = 3.80 * 3
    expected_shipping = 6.95 + 1.0 * (3 - 1)
    expected_returns = expected_revenue * 0.03
    expected_fees = expected_revenue * 0.029 + 0.30
    expected_contribution = (
        expected_revenue - expected_cogs - expected_shipping - expected_returns - expected_fees
    )
    expected_net_profit = expected_contribution - 24.0
    expected_net_margin = expected_net_profit / expected_revenue
    expected_roas = expected_revenue / expected_contribution

    assert data["revenue"] == pytest.approx(expected_revenue, rel=1e-6)
    assert data["cogs"] == pytest.approx(expected_cogs, rel=1e-6)
    assert data["shipping"] == pytest.approx(expected_shipping, rel=1e-6)
    assert data["returns"] == pytest.approx(expected_returns, rel=1e-6)
    assert data["fees"] == pytest.approx(expected_fees, rel=1e-6)
    assert data["contribution"] == pytest.approx(expected_contribution, rel=1e-6)
    assert data["netProfit"] == pytest.approx(expected_net_profit, rel=1e-6)
    assert data["netMargin"] == pytest.approx(expected_net_margin, rel=1e-6)
    assert data["breakEvenRoas"] == pytest.approx(expected_roas, rel=1e-6)


def test_simulate_handles_non_positive_contribution() -> None:
    resp = client.post(
        "/api/simulate",
        json={
            "price": 10.0,
            "units": 1,
            "cogsPerUnit": 15.0,
            "shippingPerOrder": 5.0,
            "cac": 10.0,
            "returnRate": 0.05,
        },
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["contribution"] < 0
    assert data["breakEvenRoas"] is None


def test_discover_competitors_curated_fallback(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("TAVILY_API_KEY", raising=False)
    resp = client.post(
        "/api/discover-competitors",
        json={
            "language": "en",
            "name": "Nile Roast Cold Brew",
            "category": "food-beverage",
            "value_driver": "quality",
        },
    )
    assert resp.status_code == 200
    competitors = resp.json()["competitors"]
    assert 3 <= len(competitors) <= 5
    assert all(item["name"] and item["price"] > 0 for item in competitors)


def test_discover_competitors_tavily_live_parsing(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("TAVILY_API_KEY", "tvly-test-key")
    fake_tavily_json = {
        "results": [
            {"title": "Brand Alpha Serum | Official", "content": "Retails for $42.00 per bottle."},
            {"title": "Brand Beta Vitamin C - Shop", "content": "On sale now at $54.50 USD."},
            {"title": "Brand Gamma Glow — DTC", "content": "Signature formula priced at $68."},
        ]
    }

    class FakeResp:
        def raise_for_status(self) -> None:
            return None

        def json(self) -> dict:
            return fake_tavily_json

    class FakeClient:
        def __init__(self, **_kwargs):
            pass

        def __enter__(self):
            return self

        def __exit__(self, *_args):
            return None

        def post(self, *_args, **_kwargs):
            return FakeResp()

    monkeypatch.setattr("app.services.competitor_discovery.httpx.Client", FakeClient)
    resp = client.post(
        "/api/discover-competitors",
        json={
            "language": "en",
            "name": "Lumina Serum",
            "category": "beauty-skincare",
            "value_driver": "prestige",
        },
    )
    assert resp.status_code == 200
    competitors = resp.json()["competitors"]
    assert len(competitors) == 3
    assert [c["price"] for c in competitors] == [42.0, 54.5, 68.0]


# ==============================================================================
# 2. SSE STREAMING PIPELINE (/api/analyze/stream)
# ==============================================================================


def test_analyze_stream_trapped_nile_roast() -> None:
    payload = _nile_roast_payload("en")
    pricing_input, _, _ = map_request_to_pricing_input(AnalyzeRequest.model_validate(payload))
    econ = compute_unit_economics(pricing_input)
    assert econ.single_unit_trap is True
    market = _make_market(pricing_input, econ)

    offers = OfferArchitectOutput(
        candidates=[
            CandidateOffer(
                offer_id="offer_nile_3pack",
                hero_unit_price=19.99,
                ending_style=PriceEndingStyle.CHARM_99,
                per_use_framing="bundle_savings",
                bundle_name="Nile Roast 3-Pack Case",
                bundle_units=3,
                bundle_price=54.99,
                free_shipping_threshold=50.00,
                enable_bnpl=False,
                merchandising_rationale="Three-pack clears paid acquisition and shipping.",
            ),
            CandidateOffer(
                offer_id="offer_nile_4pack",
                hero_unit_price=19.99,
                ending_style=PriceEndingStyle.CHARM_99,
                per_use_framing="bundle_savings",
                bundle_name="Nile Roast 4-Pack Case",
                bundle_units=4,
                bundle_price=69.99,
                free_shipping_threshold=55.00,
                enable_bnpl=False,
                merchandising_rationale="Higher margin four-pack case.",
            ),
        ]
    )
    verdict = JudgeDecision(
        approved=True,
        selected_offer_id="offer_nile_3pack",
        launch_tactic_name=LaunchTactic.WELCOME_CODE_PENETRATION,
        approved_max_discount_ceiling_pct=10.0,
        judge_reasoning="The 3-pack clears all deterministic stress scenarios.",
    )

    with (
        patch("app.agents.market_analyst.call_structured_llm", return_value=market),
        patch("app.agents.offer_architect.call_structured_llm", return_value=offers),
        patch("app.agents.pricing_judge._invoke_judge_llm", return_value=verdict),
        patch("app.agents.report_writer._invoke_report_llm", return_value=_draft(False)),
    ):
        resp = client.post("/api/analyze/stream", json=payload)

    assert resp.status_code == 200
    assert "text/event-stream" in resp.headers["content-type"]
    events = _parse_sse(resp.text)
    stage_ids = {e["stage"] for e in events if e["type"] == "stage"}
    assert stage_ids == {
        "unit-economics",
        "market-analyst",
        "offer-architect",
        "stress-test",
        "pricing-judge",
        "report-synthesizer",
    }

    result_events = [e for e in events if e["type"] == "result"]
    assert len(result_events) == 1
    result = result_events[0]["result"]
    assert result["isViable"] is True
    assert result["singleUnitTrap"] is True
    assert result["bundle"]["mandatoryDefault"] is True
    assert result["bundle"]["units"] == 3
    assert result["bundle"]["price"] == 54.99
    assert 0.0 <= result["promo"]["maxDiscountPct"] <= 1.0
    assert result["corridor"]["sweetSpotLow"] < result["corridor"]["sweetSpotHigh"]
    assert len(result["scenarios"]) == 3
    assert all("pass" in s for s in result["scenarios"])
    assert result["recovery"] is None
    assert len(result["health"]) == 6
    assert len(result["checklist"]) >= 1
    assert len(result["benchmarks"]) >= 3

    serialized = json.dumps(result)
    for token in FORBIDDEN_INTERNAL_TOKENS:
        assert token not in serialized, f"Leaked internal token: {token}"


def test_analyze_stream_zero_telemetry_lumina() -> None:
    payload = _lumina_payload("en")
    pricing_input, _, _ = map_request_to_pricing_input(AnalyzeRequest.model_validate(payload))
    econ = compute_unit_economics(pricing_input)
    assert econ.single_unit_trap is False
    market = _make_market(pricing_input, econ)

    offers = OfferArchitectOutput(
        candidates=[
            CandidateOffer(
                offer_id="offer_lumina_duo",
                hero_unit_price=58.00,
                ending_style=PriceEndingStyle.WHOLE_PRESTIGE,
                per_use_framing="compare_prices",
                bundle_name="Lumina AM/PM Duo",
                bundle_units=2,
                bundle_price=104.00,
                free_shipping_threshold=95.00,
                enable_bnpl=True,
                merchandising_rationale="Optional duo routine with installment checkout.",
            ),
            CandidateOffer(
                offer_id="offer_lumina_trio",
                hero_unit_price=60.00,
                ending_style=PriceEndingStyle.WHOLE_PRESTIGE,
                per_use_framing="compare_prices",
                bundle_name="Lumina 3-Bottle Set",
                bundle_units=3,
                bundle_price=148.00,
                free_shipping_threshold=95.00,
                enable_bnpl=True,
                merchandising_rationale="Larger replenishment option.",
            ),
        ]
    )
    verdict = JudgeDecision(
        approved=True,
        selected_offer_id="offer_lumina_duo",
        launch_tactic_name=LaunchTactic.FULL_PRICE_SKIMMING,
        approved_max_discount_ceiling_pct=12.0,
        judge_reasoning="Standalone and duo both clear all launch scenarios.",
    )

    with (
        patch("app.agents.market_analyst.call_structured_llm", return_value=market),
        patch("app.agents.offer_architect.call_structured_llm", return_value=offers),
        patch("app.agents.pricing_judge._invoke_judge_llm", return_value=verdict),
        patch("app.agents.report_writer._invoke_report_llm", return_value=_draft(False)),
    ):
        resp = client.post("/api/analyze/stream", json=payload)

    assert resp.status_code == 200
    events = _parse_sse(resp.text)
    result = [e for e in events if e["type"] == "result"][0]["result"]
    assert result["isViable"] is True
    assert result["singleUnitTrap"] is False
    assert result["bundle"]["bnpl"] is True
    auto_applied = [b for b in result["benchmarks"] if b["autoApplied"]]
    assert len(auto_applied) >= 2


def test_analyze_stream_unviable_recovery_path() -> None:
    payload = _nile_roast_payload("en")
    payload["unit_economics"]["landed_cogs"] = 50.0  # Unviable against $17-$25 market

    resp = client.post("/api/analyze/stream", json=payload)
    assert resp.status_code == 200
    events = _parse_sse(resp.text)
    result = [e for e in events if e["type"] == "result"][0]["result"]

    assert result["isViable"] is False
    assert result["recovery"] is not None
    assert 0.0 < result["recovery"]["requiredCogsReductionPct"] <= 1.0
    assert result["recovery"]["targetCogsPerUnit"] < 50.0
    assert len(result["recovery"]["steps"]) >= 1
    assert len(result["scenarios"]) == 3


def test_analyze_stream_judge_revision_emits_revised_status() -> None:
    payload = _nile_roast_payload("en")
    pricing_input, _, _ = map_request_to_pricing_input(AnalyzeRequest.model_validate(payload))
    econ = compute_unit_economics(pricing_input)
    market = _make_market(pricing_input, econ)

    offers = OfferArchitectOutput(
        candidates=[
            CandidateOffer(
                offer_id="offer_nile_3pack",
                hero_unit_price=19.99,
                ending_style=PriceEndingStyle.CHARM_99,
                per_use_framing="bundle_savings",
                bundle_name="Nile Roast 3-Pack Case",
                bundle_units=3,
                bundle_price=54.99,
                free_shipping_threshold=50.00,
                enable_bnpl=False,
                merchandising_rationale="Three-pack clears paid acquisition.",
            ),
            CandidateOffer(
                offer_id="offer_nile_4pack",
                hero_unit_price=19.99,
                ending_style=PriceEndingStyle.CHARM_99,
                per_use_framing="bundle_savings",
                bundle_name="Nile Roast 4-Pack Case",
                bundle_units=4,
                bundle_price=69.99,
                free_shipping_threshold=55.00,
                enable_bnpl=False,
                merchandising_rationale="Four-pack case.",
            ),
        ]
    )
    verdicts = [
        JudgeDecision(
            approved=False,
            selected_offer_id=None,
            revision_feedback_for_architect="Raise bundle price slightly for stronger ad-spike buffer.",
            launch_tactic_name=LaunchTactic.FULL_PRICE_SKIMMING,
            approved_max_discount_ceiling_pct=0.0,
            judge_reasoning="Needs higher buffer before approval.",
        ),
        JudgeDecision(
            approved=True,
            selected_offer_id="offer_nile_4pack",
            launch_tactic_name=LaunchTactic.WELCOME_CODE_PENETRATION,
            approved_max_discount_ceiling_pct=10.0,
            judge_reasoning="Approved after revision.",
        ),
    ]

    with (
        patch("app.agents.market_analyst.call_structured_llm", return_value=market),
        patch("app.agents.offer_architect.call_structured_llm", return_value=offers),
        patch("app.agents.pricing_judge._invoke_judge_llm", side_effect=verdicts),
        patch("app.agents.report_writer._invoke_report_llm", return_value=_draft(False)),
    ):
        resp = client.post("/api/analyze/stream", json=payload)

    assert resp.status_code == 200
    events = _parse_sse(resp.text)
    revised_events = [
        e for e in events if e["type"] == "stage" and e["stage"] == "pricing-judge" and e["status"] == "revised"
    ]
    assert len(revised_events) >= 1
    result = [e for e in events if e["type"] == "result"][0]["result"]
    assert result["isViable"] is True
    assert result["judge"]["revisionLoops"] == 1


def test_analyze_stream_arabic_language_output() -> None:
    payload = _nile_roast_payload("ar")
    pricing_input, _, _ = map_request_to_pricing_input(AnalyzeRequest.model_validate(payload))
    econ = compute_unit_economics(pricing_input)
    market = _make_market(pricing_input, econ)

    offers = OfferArchitectOutput(
        candidates=[
            CandidateOffer(
                offer_id="offer_ar_3pack",
                hero_unit_price=19.99,
                ending_style=PriceEndingStyle.CHARM_99,
                per_use_framing="bundle_savings",
                bundle_name="حزمة 3 عبوات نايل روست",
                bundle_units=3,
                bundle_price=54.99,
                free_shipping_threshold=50.00,
                enable_bnpl=False,
                merchandising_rationale="حزمة تغطي الشحن والاستحواذ بهامش آمن.",
            ),
            CandidateOffer(
                offer_id="offer_ar_4pack",
                hero_unit_price=19.99,
                ending_style=PriceEndingStyle.CHARM_99,
                per_use_framing="bundle_savings",
                bundle_name="حزمة 4 عبوات نايل روست",
                bundle_units=4,
                bundle_price=69.99,
                free_shipping_threshold=55.00,
                enable_bnpl=False,
                merchandising_rationale="حزمة أكبر لرفع قيمة السلة.",
            ),
        ]
    )
    verdict = JudgeDecision(
        approved=True,
        selected_offer_id="offer_ar_3pack",
        launch_tactic_name=LaunchTactic.WELCOME_CODE_PENETRATION,
        approved_max_discount_ceiling_pct=10.0,
        judge_reasoning="اجتازت حزمة 3 عبوات جميع اختبارات الضغط المالي.",
    )

    captured_prompts: list[str] = []

    def fake_report_llm(system_prompt: str, _user_payload: str) -> ReportNarrativeDraft:
        captured_prompts.append(system_prompt)
        return _draft(ar=True)

    with (
        patch("app.agents.market_analyst.call_structured_llm", return_value=market),
        patch("app.agents.offer_architect.call_structured_llm", return_value=offers),
        patch("app.agents.pricing_judge._invoke_judge_llm", return_value=verdict),
        patch("app.agents.report_writer._invoke_report_llm", side_effect=fake_report_llm),
    ):
        resp = client.post("/api/analyze/stream", json=payload)

    assert resp.status_code == 200
    events = _parse_sse(resp.text)
    trace_lines = [e["trace"] for e in events if e["type"] == "stage" and "trace" in e]
    assert any("تكلفة الوحدة" in line for line in trace_lines)
    assert captured_prompts and "Arabic" in captured_prompts[0]

    result = [e for e in events if e["type"] == "result"][0]["result"]
    assert result["isViable"] is True
    assert result["scenarios"][0]["name"] == "السيناريو الأساسي"
    assert any("هامش" in h["label"] for h in result["health"])
    assert any("الاستحواذ" in b["label"] for b in result["benchmarks"])
    serialized = json.dumps(result, ensure_ascii=False)
    for token in FORBIDDEN_INTERNAL_TOKENS:
        assert token not in serialized, f"Leaked internal token in AR output: {token}"


# ==============================================================================
# 3. LLM CLIENT FALLBACK PROVIDER & PER-STAGE MODEL OVERRIDES
# ==============================================================================


def test_llm_client_falls_back_to_secondary_provider_on_rate_limit(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    expected = _draft(False)
    req = httpx.Request("POST", "https://api.groq.com/openai/v1/chat/completions")
    resp_429 = httpx.Response(429, request=req)
    fallback_models_called: list[str] = []

    def primary_parse(**_kwargs):
        raise openai.RateLimitError("429", response=resp_429, body=None)

    def fallback_parse(**kwargs):
        fallback_models_called.append(kwargs["model"])
        return SimpleNamespace(choices=[SimpleNamespace(message=SimpleNamespace(parsed=expected))])

    primary_client = SimpleNamespace(
        base_url="https://api.groq.com/openai/v1",
        beta=SimpleNamespace(chat=SimpleNamespace(completions=SimpleNamespace(parse=primary_parse))),
    )
    fallback_client = SimpleNamespace(
        base_url="https://generativelanguage.googleapis.com/v1beta/openai/",
        beta=SimpleNamespace(chat=SimpleNamespace(completions=SimpleNamespace(parse=fallback_parse))),
    )
    monkeypatch.setattr(llm_client, "get_llm_client", lambda: (primary_client, "primary-model"))
    monkeypatch.setattr(
        llm_client, "get_fallback_llm_client", lambda: (fallback_client, "gemini-fallback")
    )
    monkeypatch.setenv("LLM_MAX_RETRIES", "0")

    result = llm_client.call_structured_llm("sys", "{}", ReportNarrativeDraft)
    assert result == expected
    assert fallback_models_called == ["gemini-fallback"]


def test_llm_client_respects_per_stage_model_overrides(monkeypatch: pytest.MonkeyPatch) -> None:
    expected = _draft(False)
    models_seen: list[str] = []

    def fake_parse(**kwargs):
        models_seen.append(kwargs["model"])
        return SimpleNamespace(choices=[SimpleNamespace(message=SimpleNamespace(parsed=expected))])

    fake_client = SimpleNamespace(
        base_url="https://api.groq.com/openai/v1",
        beta=SimpleNamespace(chat=SimpleNamespace(completions=SimpleNamespace(parse=fake_parse))),
    )
    monkeypatch.setattr(llm_client, "get_llm_client", lambda: (fake_client, "base-model"))
    monkeypatch.setenv("LLM_MODEL_FAST", "fast-stage-model")
    monkeypatch.setenv("LLM_MODEL_JUDGE", "judge-stage-model")

    with llm_client.stage_model_tier("fast"):
        llm_client.call_structured_llm("sys", "{}", ReportNarrativeDraft)
    with llm_client.stage_model_tier("judge"):
        llm_client.call_structured_llm("sys", "{}", ReportNarrativeDraft)
    llm_client.call_structured_llm("sys", "{}", ReportNarrativeDraft)

    assert models_seen == ["fast-stage-model", "judge-stage-model", "base-model"]
