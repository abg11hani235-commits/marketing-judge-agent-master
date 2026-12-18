"""Shared pytest fixtures, synthetic archetypes, and live-LLM guard for deterministic test runs."""

import os
from statistics import median
from typing import Callable

import pytest

from app.core.schemas import (
    CandidateOffer,
    CompetitorItem,
    DeterministicCompetitorStats,
    MarketAnalysisOutput,
    MarketTier,
    OfferArchitectOutput,
    PriceEndingStyle,
    PricingInput,
    ProductCategory,
    PurchaseFrequency,
    UnitEconomicsResult,
    ValueDriver,
)
from app.engines.stress_test import run_stress_test
from app.engines.unit_economics import compute_unit_economics


@pytest.fixture(autouse=True)
def reject_unexpected_live_llm_calls(
    monkeypatch: pytest.MonkeyPatch, request: pytest.FixtureRequest
) -> None:
    """Block real provider calls in ordinary tests unless explicitly opted in."""
    if os.getenv("RUN_LIVE_LLM") == "1" and request.node.get_closest_marker("live_llm"):
        return

    def fail_live_call(*args: object, **kwargs: object) -> None:
        pytest.fail("Live LLM calls are disabled; set RUN_LIVE_LLM=1 for an explicit smoke test.")

    monkeypatch.setattr("app.agents.llm_client.get_llm_client", fail_live_call)
    monkeypatch.setattr("app.agents.llm_client.get_fallback_llm_client", lambda: None)


# ==============================================================================
# SHARED SYNTHETIC HELPERS (merged from legacy tests/confest.py)
# ==============================================================================


def _make_market(inp: PricingInput, econ: UnitEconomicsResult) -> MarketAnalysisOutput:
    prices = sorted(item.price for item in inp.direct_competitors)
    competitor_median = median(prices)
    return MarketAnalysisOutput(
        recommended_tier=MarketTier.MID_TIER,
        competitor_stats=DeterministicCompetitorStats(
            direct_competitor_price_min=prices[0],
            direct_competitor_price_median=competitor_median,
            direct_competitor_price_max=prices[-1],
        ),
        in_middle_dead_zone=False,
        dead_zone_reasoning=(
            "The floor leaves room above it within the supplied listings."
            if econ.survival_floor_price < prices[-1]
            else "The supplied listings show no observed standalone price headroom."
        ),
        strategic_positioning_notes="These supplied listings support a descriptive price comparison.",
    )


def _make_offer(
    offer_id: str,
    hero_price: float,
    bundle_units: int,
    bundle_price: float,
    *,
    ending: PriceEndingStyle = PriceEndingStyle.CHARM_99,
) -> CandidateOffer:
    return CandidateOffer(
        offer_id=offer_id,
        hero_unit_price=hero_price,
        ending_style=ending,
        per_use_framing="Use the supplied pack count as the comparison basis.",
        bundle_name=f"{bundle_units}-Unit Test Bundle",
        bundle_units=bundle_units,
        bundle_price=bundle_price,
        free_shipping_threshold=bundle_price,
        enable_bnpl=False,
        merchandising_rationale="Synthetic offer used to exercise deterministic contract checks.",
    )


# ==============================================================================
# MEMBER 1 FIXTURES
# ==============================================================================


@pytest.fixture
def nile_roast_input() -> PricingInput:
    """Golden trapped-consumable archetype (Section 6: Nile Roast Cold Brew)."""
    return PricingInput(
        product_name="Nile Roast Cold Brew",
        category=ProductCategory.FOOD_BEVERAGE,
        purchase_frequency=PurchaseFrequency.CONSUMABLE,
        value_driver=ValueDriver.FUNCTIONAL_UTILITY,
        units_per_pack_default=1,
        landed_cogs_per_unit=2.50,
        fulfillment_shipping_per_order=7.00,
        expected_return_rate_pct=2.0,
        estimated_cac=12.00,
        future_wholesale_margin_buffer_pct=35.0,
        planned_promo_discount_buffer_pct=15.0,
        direct_competitors=[
            CompetitorItem(name="La Colombe Cold Brew", price=4.50),
            CompetitorItem(name="Chameleon Cold Brew", price=5.00),
            CompetitorItem(name="Blue Bottle Cold Brew", price=5.75),
        ],
        substitute_alternatives=[
            CompetitorItem(name="Starbucks Cafe Iced Coffee", price=6.50),
        ],
    )


@pytest.fixture
def skincare_input() -> PricingInput:
    """Non-trap mid-tier skincare archetype showcasing FR-03 zero-telemetry fallbacks."""
    return PricingInput(
        product_name="Lumina Vitamin C Glow Serum",
        category=ProductCategory.SKINCARE,
        purchase_frequency=PurchaseFrequency.CONSUMABLE,
        value_driver=ValueDriver.EMOTIONAL_STATUS,
        units_per_pack_default=1,
        landed_cogs_per_unit=8.50,
        fulfillment_shipping_per_order=6.00,
        expected_return_rate_pct=None,
        estimated_cac=None,
        future_wholesale_margin_buffer_pct=45.0,
        planned_promo_discount_buffer_pct=15.0,
        direct_competitors=[
            CompetitorItem(name="Naturium Vitamin C Complex", price=44.00),
            CompetitorItem(name="Glow Recipe Guava Vitamin C", price=58.00),
            CompetitorItem(name="Summer Fridays CC Me Serum", price=62.00),
            CompetitorItem(name="Drunk Elephant C-Firma", price=78.00),
        ],
        substitute_alternatives=[
            CompetitorItem(name="Drugstore Niacinamide", price=16.00),
        ],
    )


@pytest.fixture
def high_ticket_input() -> PricingInput:
    """Non-trap high-ticket durable archetype (Cast-Iron Dutch Oven)."""
    return PricingInput(
        product_name="Aether Cast-Iron Dutch Oven",
        category=ProductCategory.HOME_GOODS,
        purchase_frequency=PurchaseFrequency.ONE_TIME_DURABLE,
        value_driver=ValueDriver.EMOTIONAL_STATUS,
        units_per_pack_default=1,
        landed_cogs_per_unit=42.00,
        fulfillment_shipping_per_order=18.00,
        expected_return_rate_pct=8.0,
        estimated_cac=45.00,
        future_wholesale_margin_buffer_pct=40.0,
        planned_promo_discount_buffer_pct=15.0,
        direct_competitors=[
            CompetitorItem(name="Lodge Enameled Dutch Oven", price=110.00),
            CompetitorItem(name="Great Jones The Dutchess", price=220.00),
            CompetitorItem(name="Le Creuset Signature", price=380.00),
        ],
        substitute_alternatives=[
            CompetitorItem(name="Stainless Steel Stockpot", price=75.00),
        ],
    )


@pytest.fixture
def unit_econ_nile(nile_roast_input: PricingInput) -> UnitEconomicsResult:
    """Computed UnitEconomicsResult for the golden Nile Roast input."""
    return compute_unit_economics(nile_roast_input)


@pytest.fixture
def make_offer() -> Callable[..., CandidateOffer]:
    """Factory fixture returning a CandidateOffer defaulting to the golden Nile Roast 12-pack."""

    def _factory(**overrides: object) -> CandidateOffer:
        defaults: dict[str, object] = {
            "offer_id": "offer_nile_12pack",
            "hero_unit_price": 10.99,
            "ending_style": PriceEndingStyle.CHARM_99,
            "per_use_framing": "$4.50 per bottle in 12-pack",
            "bundle_name": "12-Bottle Cold Brew Case",
            "bundle_units": 12,
            "bundle_price": 54.00,
            "free_shipping_threshold": 45.00,
            "enable_bnpl": False,
            "merchandising_rationale": "Case pack clears shipping and CAC while beating cafe prices.",
        }
        defaults.update(overrides)
        return CandidateOffer(**defaults)

    return _factory


# ==============================================================================
# MEMBER 2 & 3 ARCHETYPE FIXTURES (merged from legacy tests/confest.py)
# ==============================================================================


@pytest.fixture
def trapped_consumable_input() -> PricingInput:
    return PricingInput(
        product_name="Nile Roast Cold Brew Concentrate (32oz)",
        category=ProductCategory.FOOD_BEVERAGE,
        purchase_frequency=PurchaseFrequency.CONSUMABLE,
        value_driver=ValueDriver.FUNCTIONAL_UTILITY,
        units_per_pack_default=1,
        landed_cogs_per_unit=4.50,
        fulfillment_shipping_per_order=6.00,
        expected_return_rate_pct=3.0,
        estimated_cac=14.00,
        future_wholesale_margin_buffer_pct=35.0,
        planned_promo_discount_buffer_pct=15.0,
        direct_competitors=[
            CompetitorItem(name="Wand Bear Cold Brew", price=16.99),
            CompetitorItem(name="Chameleon Concentrate", price=14.50),
            CompetitorItem(name="Blue Bottle Carton", price=19.00),
        ],
    )


@pytest.fixture
def trapped_consumable_unit_econ(trapped_consumable_input: PricingInput) -> UnitEconomicsResult:
    return compute_unit_economics(trapped_consumable_input)


@pytest.fixture
def trapped_consumable_market(
    trapped_consumable_input: PricingInput,
    trapped_consumable_unit_econ: UnitEconomicsResult,
) -> MarketAnalysisOutput:
    return _make_market(trapped_consumable_input, trapped_consumable_unit_econ)


@pytest.fixture
def mid_tier_skincare_input() -> PricingInput:
    return PricingInput(
        product_name="Niacinamide Barrier Repair Serum",
        category=ProductCategory.SKINCARE,
        purchase_frequency=PurchaseFrequency.CONSUMABLE,
        value_driver=ValueDriver.FUNCTIONAL_UTILITY,
        units_per_pack_default=1,
        landed_cogs_per_unit=6.20,
        fulfillment_shipping_per_order=5.00,
        expected_return_rate_pct=None,
        estimated_cac=None,
        future_wholesale_margin_buffer_pct=40.0,
        planned_promo_discount_buffer_pct=15.0,
        direct_competitors=[
            CompetitorItem(name="Glow Recipe Dew Drops", price=35.00),
            CompetitorItem(name="Paula's Choice 10% Niacinamide", price=44.00),
            CompetitorItem(name="Mid-Tier Barrier Serum", price=58.00),
        ],
        substitute_alternatives=[CompetitorItem(name="The Ordinary Niacinamide", price=10.80)],
    )


@pytest.fixture
def mid_tier_skincare_unit_econ(mid_tier_skincare_input: PricingInput) -> UnitEconomicsResult:
    return compute_unit_economics(mid_tier_skincare_input)


@pytest.fixture
def high_ticket_durable_input() -> PricingInput:
    return PricingInput(
        product_name="Cast Iron Dutch Oven 5.5 Qt",
        category=ProductCategory.HOME_GOODS,
        purchase_frequency=PurchaseFrequency.ONE_TIME_DURABLE,
        value_driver=ValueDriver.EMOTIONAL_STATUS,
        units_per_pack_default=1,
        landed_cogs_per_unit=34.00,
        fulfillment_shipping_per_order=14.00,
        expected_return_rate_pct=5.0,
        estimated_cac=38.00,
        future_wholesale_margin_buffer_pct=35.0,
        planned_promo_discount_buffer_pct=15.0,
        direct_competitors=[
            CompetitorItem(name="Lodge Enameled Dutch Oven", price=99.95),
            CompetitorItem(name="Misen Dutch Oven", price=165.00),
            CompetitorItem(name="Le Creuset Signature", price=420.00),
        ],
    )


@pytest.fixture
def valid_and_invalid_candidates(
    trapped_consumable_unit_econ: UnitEconomicsResult,
) -> OfferArchitectOutput:
    econ = trapped_consumable_unit_econ
    return OfferArchitectOutput(
        candidates=[
            _make_offer(
                "offer_trap_violator",
                round(econ.survival_floor_price - 0.01, 2),
                max(2, econ.recommended_min_bundle_units - 1),
                round(econ.minimum_viable_cart_aov - 0.01, 2),
            ),
            _make_offer(
                "offer_approved_3pack",
                17.99,
                3,
                44.99,
            ),
        ]
    )


@pytest.fixture
def mixed_stress_test_reports(
    trapped_consumable_input: PricingInput,
    trapped_consumable_unit_econ: UnitEconomicsResult,
    valid_and_invalid_candidates: OfferArchitectOutput,
):
    return [
        run_stress_test(offer, trapped_consumable_input, trapped_consumable_unit_econ)
        for offer in valid_and_invalid_candidates.candidates
    ]


@pytest.fixture
def failing_stress_test_reports(
    trapped_consumable_input: PricingInput,
    trapped_consumable_unit_econ: UnitEconomicsResult,
    valid_and_invalid_candidates: OfferArchitectOutput,
):
    # Complete, deterministic scenario reports whose bundle carts lose money.
    failing_candidates = [
        offer.model_copy(update={"bundle_units": 2, "bundle_price": 20.00})
        for offer in valid_and_invalid_candidates.candidates
    ]
    return [
        run_stress_test(offer, trapped_consumable_input, trapped_consumable_unit_econ)
        for offer in failing_candidates
    ]
