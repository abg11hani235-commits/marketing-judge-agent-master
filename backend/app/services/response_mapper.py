"""Maps backend domain models into the exact frontend AnalysisResult contract (EN & AR)."""

from __future__ import annotations

from decimal import Decimal, ROUND_HALF_UP
import time

from app.agents.report_writer import _sanitize_text
from app.api.schemas import (
    AnalysisResultDTO,
    AnalyzeRequest,
    BenchmarkDTO,
    BundleDTO,
    ChecklistItemDTO,
    CompetitorOutDTO,
    CompetitorPriceDTO,
    CorridorDTO,
    EconomicsSummaryDTO,
    HealthMetricDTO,
    HeroDTO,
    JudgeSummaryDTO,
    PromoDTO,
    RecoveryPlanDTO,
    ReportSummaryDTO,
    ScenarioDTO,
)
from app.core.benchmarks import AD_SPIKE_CAC_MULTIPLIER, PAYMENT_GATEWAY_FEE_PCT, get_benchmark
from app.core.checkout_policy import qualifies_for_installments
from app.core.schemas import (
    CompetitorItem,
    LaunchTactic,
    PriceEndingStyle,
    PricingInput,
    ProductCategory,
    PurchaseFrequency,
    ScenarioName,
    ValueDriver,
)
from app.engines.unit_economics import _compute_order_pnl, _to_dec
from app.services.competitor_discovery import CURATED_DISCOVERY_POOL
from app.services.orchestrator import PipelineRunResult, compute_van_westendorp_corridor

_CATEGORY_MAP: dict[str, ProductCategory] = {
    "food-beverage": ProductCategory.FOOD_BEVERAGE,
    "beauty-skincare": ProductCategory.SKINCARE,
    "home-kitchen": ProductCategory.HOME_GOODS,
    "wellness-supplements": ProductCategory.SUPPLEMENTS,
    "apparel": ProductCategory.APPAREL,
    "pet": ProductCategory.OTHER,
}

_FREQUENCY_MAP: dict[str, PurchaseFrequency] = {
    "one-time": PurchaseFrequency.ONE_TIME_DURABLE,
    "occasional": PurchaseFrequency.CONSUMABLE,
    "replenishable": PurchaseFrequency.CONSUMABLE,
}

_VALUE_DRIVER_MAP: dict[str, ValueDriver] = {
    "value": ValueDriver.FUNCTIONAL_UTILITY,
    "quality": ValueDriver.FUNCTIONAL_UTILITY,
    "prestige": ValueDriver.EMOTIONAL_STATUS,
}

_DEFAULT_USE_LABELS: dict[str, str] = {
    "food-beverage": "cup",
    "beauty-skincare": "application",
    "home-kitchen": "meal",
    "wellness-supplements": "serving",
    "apparel": "wear",
    "pet": "serving",
}

_ORDERS_PER_YEAR: dict[str, float] = {
    "one-time": 1.1,
    "occasional": 1.8,
    "replenishable": 4.2,
}

_CATEGORY_LABELS_EN: dict[str, str] = {
    "food-beverage": "Food & Beverage",
    "beauty-skincare": "Beauty & Skincare",
    "home-kitchen": "Home & Kitchen",
    "wellness-supplements": "Wellness & Supplements",
    "apparel": "Apparel",
    "pet": "Pet Care",
}

_CATEGORY_LABELS_AR: dict[str, str] = {
    "food-beverage": "الأغذية والمشروبات",
    "beauty-skincare": "الجمال والعناية بالبشرة",
    "home-kitchen": "المنزل والمطبخ",
    "wellness-supplements": "الصحة والمكملات",
    "apparel": "الأزياء والملابس",
    "pet": "مستلزمات الحيوانات الأليفة",
}

_SCENARIO_ID_MAP: dict[ScenarioName, str] = {
    ScenarioName.BASE_CASE: "base",
    ScenarioName.PROMO_CASE: "promo",
    ScenarioName.AD_SPIKE_CASE: "ad-spike",
}

_SCENARIO_NAME_AR: dict[ScenarioName, str] = {
    ScenarioName.BASE_CASE: "السيناريو الأساسي",
    ScenarioName.PROMO_CASE: "سيناريو الخصم الترويجي",
    ScenarioName.AD_SPIKE_CASE: "ارتفاع تكلفة الإعلانات (+30% CAC)",
}

_ENDING_LABEL_AR: dict[PriceEndingStyle, str] = {
    PriceEndingStyle.CHARM_99: "نهاية ‎.99 جذّابة",
    PriceEndingStyle.CHARM_95: "نهاية ‎.95 جذّابة",
    PriceEndingStyle.WHOLE_PRESTIGE: "رقم صحيح فخم",
}

_LAUNCH_TACTIC_AR: dict[LaunchTactic, str] = {
    LaunchTactic.FULL_PRICE_SKIMMING: "تسعير كامل بدون خصم مبدئي",
    LaunchTactic.WELCOME_CODE_PENETRATION: "كود ترحيبي محكوم بسقف ربحية",
}


def _round2(value: float) -> float:
    return float(Decimal(str(value)).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP))


def _round4(value: float) -> float:
    return float(Decimal(str(value)).quantize(Decimal("0.0001"), rounding=ROUND_HALF_UP))


def _select_five_representative(items: list[CompetitorItem]) -> list[CompetitorItem]:
    ordered = sorted(items, key=lambda c: c.price)
    if len(ordered) <= 5:
        return ordered
    indices = [0, len(ordered) // 4, len(ordered) // 2, (3 * len(ordered)) // 4, len(ordered) - 1]
    chosen: list[CompetitorItem] = []
    used: set[int] = set()
    for idx in indices:
        while idx in used and idx + 1 < len(ordered):
            idx += 1
        used.add(idx)
        chosen.append(ordered[idx])
    return chosen[:5]


def map_request_to_pricing_input(
    req: AnalyzeRequest,
) -> tuple[PricingInput, list[CompetitorPriceDTO], str]:
    """Translate the Next.js AnalyzeRequest payload into the canonical domain PricingInput."""
    category = _CATEGORY_MAP[req.product.category]
    frequency = _FREQUENCY_MAP[req.product.purchase_frequency]
    value_driver = _VALUE_DRIVER_MAP[req.product.value_driver]
    use_label = (req.product.use_label or "").strip() or _DEFAULT_USE_LABELS.get(
        req.product.category, "use"
    )

    valid_competitors = [c for c in req.competitors if c.price > 0]
    display_competitors = list(valid_competitors)

    # PricingInput requires 3..5 direct competitors; pad from curated pool if user supplied fewer.
    if len(valid_competitors) < 3:
        pool = CURATED_DISCOVERY_POOL.get(req.product.category) or CURATED_DISCOVERY_POOL["default"]
        existing_names = {c.name.casefold() for c in valid_competitors}
        for item in pool:
            if len(valid_competitors) >= 3:
                break
            if str(item["name"]).casefold() not in existing_names:
                valid_competitors.append(
                    CompetitorPriceDTO(name=str(item["name"]), price=float(item["price"]))
                )
        if not display_competitors:
            display_competitors = list(valid_competitors)

    direct_items = _select_five_representative(
        [CompetitorItem(name=c.name, price=c.price) for c in valid_competitors]
    )

    product_name = req.product.name.strip()
    if len(product_name) < 2:
        product_name = f"{product_name} SKU"

    pricing_input = PricingInput(
        product_name=product_name,
        category=category,
        purchase_frequency=frequency,
        value_driver=value_driver,
        units_per_pack_default=1,
        landed_cogs_per_unit=req.unit_economics.landed_cogs,
        fulfillment_shipping_per_order=req.unit_economics.shipping_per_order,
        expected_return_rate_pct=req.unit_economics.return_rate_pct,
        estimated_cac=req.unit_economics.cac,
        future_wholesale_margin_buffer_pct=req.unit_economics.wholesale_buffer_pct,
        planned_promo_discount_buffer_pct=req.unit_economics.promo_buffer_pct,
        direct_competitors=direct_items,
        substitute_alternatives=[],
    )
    return pricing_input, display_competitors, use_label


def _median_price(prices: list[float]) -> float:
    ordered = sorted(prices)
    n = len(ordered)
    if n == 0:
        return 0.0
    mid = n // 2
    return ordered[mid] if n % 2 == 1 else (ordered[mid - 1] + ordered[mid]) / 2.0


def _checklist_owner(index: int, is_ar: bool) -> str:
    owners_ar = ["التجارة والعرض", "العمليات", "النمو", "الإعلانات المدفوعة", "التحليلات"]
    owners_en = ["Merchandising", "Operations", "Growth", "Paid Media", "Analytics"]
    pool = owners_ar if is_ar else owners_en
    return pool[index % len(pool)]


def build_analysis_result(
    req: AnalyzeRequest,
    run: PipelineRunResult,
    display_competitors: list[CompetitorPriceDTO],
    use_label: str,
) -> AnalysisResultDTO:
    """Convert PipelineRunResult into the strict frontend AnalysisResult contract."""
    is_ar = req.language == "ar"
    deliverable = run.deliverable
    econ = run.unit_economics
    raw = run.raw_input
    benchmark = get_benchmark(raw.category)

    applied_cac = econ.applied_cac if econ else (raw.estimated_cac or benchmark.cac)
    applied_rr_pct = (
        econ.applied_return_rate_pct
        if econ
        else (
            raw.expected_return_rate_pct
            if raw.expected_return_rate_pct is not None
            else benchmark.return_rate_pct
        )
    )
    return_rate_frac = _round4(applied_rr_pct / 100.0)
    single_unit_trap = econ.single_unit_trap if econ else True

    forbidden_ids = list(run.rejected_offer_ids)
    if run.approved_offer:
        forbidden_ids.append(run.approved_offer.offer_id)

    def clean(text: str) -> str:
        return _sanitize_text(text, forbidden_ids)

    # Competitor corridor stats
    if run.market_analysis is not None:
        c_min = run.market_analysis.competitor_stats.direct_competitor_price_min
        c_med = run.market_analysis.competitor_stats.direct_competitor_price_median
        c_max = run.market_analysis.competitor_stats.direct_competitor_price_max
    else:
        prices = [c.price for c in raw.direct_competitors]
        c_min = min(prices)
        c_med = _median_price(prices)
        c_max = max(prices)

    if run.sweet_spot_low is not None and run.sweet_spot_high is not None:
        sweet_low, sweet_high = run.sweet_spot_low, run.sweet_spot_high
    else:
        sweet_low, sweet_high = compute_van_westendorp_corridor(
            c_med, raw.value_driver, req.product.value_driver
        )

    corridor = CorridorDTO(
        min=_round2(c_min),
        median=_round2(c_med),
        max=_round2(c_max),
        sweetSpotLow=_round2(sweet_low),
        sweetSpotHigh=_round2(sweet_high),
        competitors=[
            CompetitorOutDTO(id=f"c{idx + 1}", name=item.name, price=_round2(item.price))
            for idx, item in enumerate(display_competitors)
        ],
    )

    # Resolve hero, bundle, scenarios, promo, and recovery
    active_offer = run.approved_offer or run.best_candidate
    if active_offer is not None:
        hero_price = _round2(active_offer.hero_unit_price)
        ending_style = active_offer.ending_style
        bundle_title = clean(active_offer.bundle_name)
        bundle_units = active_offer.bundle_units
        bundle_price = _round2(active_offer.bundle_price)
        free_ship = _round2(active_offer.free_shipping_threshold)
        bnpl_enabled = qualifies_for_installments(bundle_price)
    else:
        hero_price = _round2(c_med)
        ending_style = PriceEndingStyle.WHOLE_PRESTIGE if float(hero_price).is_integer() else PriceEndingStyle.CHARM_99
        bundle_units = econ.recommended_min_bundle_units if econ else 3
        bundle_price = _round2(hero_price * bundle_units)
        bundle_title = (
            f"حزمة {bundle_units} وحدات — {raw.product_name}"
            if is_ar
            else f"{raw.product_name} {bundle_units}-Pack"
        )
        free_ship = _round2(max(hero_price * 1.1, bundle_price * 0.95))
        bnpl_enabled = qualifies_for_installments(bundle_price)

    ending_label = _ENDING_LABEL_AR[ending_style] if is_ar else ending_style.value
    per_use_value = _round2(hero_price / max(1, req.product.uses_per_unit))

    # Single-unit net profit from deterministic PnL engine
    if run.approved_stress_report is not None:
        single_unit_net = run.approved_stress_report.hero_scenarios[0].net_profit_per_order
    else:
        single_pnl = _compute_order_pnl(
            price=_to_dec(hero_price),
            units=1,
            cogs_per_unit=_to_dec(raw.landed_cogs_per_unit),
            shipping_per_order=_to_dec(raw.fulfillment_shipping_per_order),
            return_rate_frac=_to_dec(applied_rr_pct) / Decimal("100"),
            fee_frac=_to_dec(PAYMENT_GATEWAY_FEE_PCT) / Decimal("100"),
            cac=_to_dec(applied_cac),
        )
        single_unit_net = _round2(float(single_pnl.net_profit))

    savings_pct = (
        max(0.0, _round4(1.0 - (bundle_price / (hero_price * bundle_units))))
        if bundle_units > 1 and hero_price > 0
        else 0.0
    )

    hero_dto = HeroDTO(
        price=hero_price,
        endingLabel=ending_label,
        perUseValue=per_use_value,
        useLabel=use_label,
        singleUnitNetProfit=_round2(single_unit_net),
    )

    bundle_dto = BundleDTO(
        title=bundle_title,
        units=bundle_units,
        price=bundle_price,
        addOnCogs=0.0,
        savingsPct=savings_pct,
        freeShippingThreshold=free_ship,
        bnpl=bnpl_enabled,
        mandatoryDefault=single_unit_trap,
    )

    # Scenarios
    source_report = run.approved_stress_report or (run.tested_reports[-1] if run.tested_reports else None)
    scenarios: list[ScenarioDTO] = []
    if source_report is not None:
        raw_scenarios = (
            source_report.bundle_scenarios if single_unit_trap else source_report.hero_scenarios
        )
        for s in raw_scenarios:
            sc_id = _SCENARIO_ID_MAP[s.scenario]
            sc_name = _SCENARIO_NAME_AR[s.scenario] if is_ar else s.scenario.value
            scenarios.append(
                ScenarioDTO(
                    id=sc_id,  # type: ignore[arg-type]
                    name=sc_name,
                    revenue=_round2(s.effective_revenue),
                    netProfit=_round2(s.net_profit_per_order),
                    netMargin=_round4(s.net_margin_pct / 100.0),
                    breakEvenRoas=None if s.break_even_roas >= 999.99 else _round2(s.break_even_roas),
                    **{"pass": s.passed},
                )
            )
    else:
        # Stage 1 unviable recovery: compute exact 3-scenario view on the reference bundle
        promo_frac = _to_dec(raw.planned_promo_discount_buffer_pct) / Decimal("100")
        rr_dec = _to_dec(applied_rr_pct) / Decimal("100")
        fee_dec = _to_dec(PAYMENT_GATEWAY_FEE_PCT) / Decimal("100")
        cases = [
            (ScenarioName.BASE_CASE, _to_dec(bundle_price), _to_dec(applied_cac)),
            (ScenarioName.PROMO_CASE, _to_dec(bundle_price) * (Decimal("1") - promo_frac), _to_dec(applied_cac)),
            (ScenarioName.AD_SPIKE_CASE, _to_dec(bundle_price), _to_dec(applied_cac) * _to_dec(AD_SPIKE_CAC_MULTIPLIER)),
        ]
        for sc_enum, sc_price, sc_cac in cases:
            pnl = _compute_order_pnl(
                price=sc_price,
                units=bundle_units,
                cogs_per_unit=_to_dec(raw.landed_cogs_per_unit),
                shipping_per_order=_to_dec(raw.fulfillment_shipping_per_order),
                return_rate_frac=rr_dec,
                fee_frac=fee_dec,
                cac=sc_cac,
            )
            roas_val = float(pnl.break_even_roas)
            scenarios.append(
                ScenarioDTO(
                    id=_SCENARIO_ID_MAP[sc_enum],  # type: ignore[arg-type]
                    name=_SCENARIO_NAME_AR[sc_enum] if is_ar else sc_enum.value,
                    revenue=_round2(float(pnl.effective_revenue)),
                    netProfit=_round2(float(pnl.net_profit)),
                    netMargin=_round4(float(pnl.net_margin_pct) / 100.0),
                    breakEvenRoas=None if roas_val >= 999.99 else _round2(roas_val),
                    **{"pass": pnl.passed},
                )
            )

    # Promo rulebook
    if deliverable.is_viable and deliverable.decision_3_rulebook and run.judge_verdict:
        tactic = deliverable.decision_3_rulebook.launch_pricing_tactic
        launch_tactic_str = _LAUNCH_TACTIC_AR[tactic] if is_ar else tactic.value
        max_discount_frac = _round4(run.judge_verdict.approved_max_discount_ceiling_pct / 100.0)
        guardrail = clean(deliverable.decision_3_rulebook.guardrail_warning)
    else:
        launch_tactic_str = "تعليق الإطلاق حتى معالجة التكاليف" if is_ar else "Hold Launch Pending Cost Fix"
        max_discount_frac = 0.0
        guardrail = (
            "لا تطلق حملات خصم قبل تحسين هامش المساهمة أو خفض تكلفة الوحدة وتكلفة الاستحواذ."
            if is_ar
            else "Do not launch paid promotions until unit costs or acquisition costs are reduced."
        )

    promo_dto = PromoDTO(
        launchTactic=launch_tactic_str,
        maxDiscountPct=max_discount_frac,
        guardrail=guardrail,
    )

    # Judge summary
    if run.judge_verdict is not None:
        judge_note = clean(run.judge_verdict.judge_reasoning)
    elif deliverable.no_viable_offer is not None:
        judge_note = clean(deliverable.no_viable_offer.minimal_adjustment_required)
    else:
        judge_note = (
            "تم اعتماد العرض بعد اجتياز كافة فحوصات الاقتصاديات واختبارات الضغط."
            if is_ar
            else "Offer approved after clearing all deterministic economics and stress checks."
        )

    judge_dto = JudgeSummaryDTO(revisionLoops=run.revision_loops, note=judge_note)

    # Recovery plan when non-viable
    recovery_dto: RecoveryPlanDTO | None = None
    if not deliverable.is_viable and deliverable.no_viable_offer is not None:
        rec = deliverable.no_viable_offer
        base_sc = scenarios[0]
        target_profit = 0.12 * max(base_sc.revenue, 1.0)
        profit_gap = max(0.01, target_profit - base_sc.netProfit)
        total_cogs = max(0.01, raw.landed_cogs_per_unit * bundle_units)

        if rec.required_cogs_reduction_pct is not None:
            cogs_cut_frac = min(0.95, _round4(rec.required_cogs_reduction_pct / 100.0))
        else:
            cogs_cut_frac = min(0.95, _round4(profit_gap / total_cogs))

        if rec.required_cac_reduction_pct is not None:
            cac_cut_frac = min(0.95, _round4(rec.required_cac_reduction_pct / 100.0))
        else:
            cac_cut_frac = min(0.95, _round4(profit_gap / max(0.01, applied_cac)))

        recovery_dto = RecoveryPlanDTO(
            requiredCogsReductionPct=cogs_cut_frac,
            targetCogsPerUnit=_round2(raw.landed_cogs_per_unit * (1.0 - cogs_cut_frac)),
            requiredCacReductionPct=cac_cut_frac,
            targetCac=_round2(applied_cac * (1.0 - cac_cut_frac)),
            steps=[clean(step) for step in rec.actionable_next_steps],
        )

    # Economics summary
    economics_dto = EconomicsSummaryDTO(
        cogsPerUnit=_round2(raw.landed_cogs_per_unit),
        shippingPerOrder=_round2(raw.fulfillment_shipping_per_order),
        cac=_round2(applied_cac),
        returnRate=return_rate_frac,
    )

    # Summary + rationale
    rationale_items: list[str] = []
    if deliverable.unit_economics_health_summary:
        rationale_items.append(clean(deliverable.unit_economics_health_summary))
    if deliverable.single_unit_warning_callout:
        rationale_items.append(clean(deliverable.single_unit_warning_callout))
    if run.market_analysis and run.market_analysis.dead_zone_reasoning:
        rationale_items.append(clean(run.market_analysis.dead_zone_reasoning))
    if judge_note and judge_note not in rationale_items:
        rationale_items.append(judge_note)
    if not rationale_items:
        rationale_items.append(clean(deliverable.executive_summary))

    positioning_text = clean(
        deliverable.competitor_positioning_summary
        or (run.market_analysis.strategic_positioning_notes if run.market_analysis else "")
        or deliverable.unit_economics_health_summary
    )
    summary_dto = ReportSummaryDTO(
        headline=clean(deliverable.executive_summary),
        positioning=positioning_text,
        rationale=rationale_items[:4],
    )

    # Health metrics (6 cards)
    base_sc = scenarios[0]
    gross_margin = max(0.0, 1.0 - (raw.landed_cogs_per_unit * bundle_units) / max(0.01, bundle_price))
    orders_per_year = _ORDERS_PER_YEAR.get(req.product.purchase_frequency, 1.8)
    annual_contrib = (base_sc.netProfit + applied_cac) + (orders_per_year - 1.0) * (base_sc.netProfit + applied_cac) * 0.9
    ltv_cac = annual_contrib / max(0.01, applied_cac)
    wholesale_price = hero_price * (1.0 - raw.future_wholesale_margin_buffer_pct / 100.0)
    wholesale_markup = wholesale_price / max(0.01, raw.landed_cogs_per_unit)

    roas_display = (
        f"{base_sc.breakEvenRoas:.2f}x"
        if base_sc.breakEvenRoas is not None
        else ("غير متاح" if is_ar else "n/a")
    )
    roas_status = (
        "good"
        if (base_sc.breakEvenRoas is not None and base_sc.breakEvenRoas <= 2.0)
        else "warn"
        if (base_sc.breakEvenRoas is not None and base_sc.breakEvenRoas <= 3.0)
        else "bad"
    )

    if is_ar:
        health = [
            HealthMetricDTO(
                label="هامش الربح الإجمالي",
                value=f"{gross_margin * 100:.1f}%",
                status="good" if gross_margin >= 0.65 else "warn" if gross_margin >= 0.50 else "bad",
                hint="يُفضّل تجاوز 65% لتمويل الإعلانات المدفوعة والتوسّع بأمان.",
            ),
            HealthMetricDTO(
                label="صافي الهامش (الأساسي)",
                value=f"{base_sc.netMargin * 100:.1f}%",
                status="good" if base_sc.netMargin >= 0.12 else "warn" if base_sc.netMargin > 0 else "bad",
                hint="هامش الربح الصافي للطلب بعد جميع التكاليف وتكلفة الاستحواذ.",
            ),
            HealthMetricDTO(
                label="صافي ربح الوحدة المفردة",
                value=f"{'-' if single_unit_net < 0 else ''}${abs(single_unit_net):.2f}",
                status="good" if single_unit_net >= 0 else "bad",
                hint="ربحية بيع وحدة واحدة عبر الإعلانات المدفوعة.",
            ),
            HealthMetricDTO(
                label="نسبة القيمة الدائمة إلى الاستحواذ (LTV:CAC)",
                value=f"{ltv_cac:.1f}x",
                status="good" if ltv_cac >= 3.0 else "warn" if ltv_cac >= 1.5 else "bad",
                hint=f"تقدير سنوي على أساس {orders_per_year:.1f} طلب/سنة.",
            ),
            HealthMetricDTO(
                label="جاهزية البيع بالجملة",
                value=f"{wholesale_markup:.1f}x",
                status="good" if wholesale_markup >= 2.0 else "warn" if wholesale_markup >= 1.5 else "bad",
                hint=f"سعر الجملة المتوقع ${wholesale_price:.2f} بعد هامش {raw.future_wholesale_margin_buffer_pct:.0f}%.",
            ),
            HealthMetricDTO(
                label="عائد الإعلانات لنقطة التعادل (ROAS)",
                value=roas_display,
                status=roas_status,
                hint="أدنى عائد إنفاق إعلاني مطلوب لعدم تحقيق خسارة.",
            ),
        ]
    else:
        health = [
            HealthMetricDTO(
                label="Gross Margin",
                value=f"{gross_margin * 100:.1f}%",
                status="good" if gross_margin >= 0.65 else "warn" if gross_margin >= 0.50 else "bad",
                hint="Target 65%+ to fund paid acquisition and promos safely.",
            ),
            HealthMetricDTO(
                label="Base Net Margin",
                value=f"{base_sc.netMargin * 100:.1f}%",
                status="good" if base_sc.netMargin >= 0.12 else "warn" if base_sc.netMargin > 0 else "bad",
                hint="Order net margin after COGS, shipping, returns, fees, and CAC.",
            ),
            HealthMetricDTO(
                label="Single-Unit Net",
                value=f"{'-' if single_unit_net < 0 else ''}${abs(single_unit_net):.2f}",
                status="good" if single_unit_net >= 0 else "bad",
                hint="Paid-acquisition contribution of a standalone 1-unit checkout.",
            ),
            HealthMetricDTO(
                label="Est. LTV : CAC",
                value=f"{ltv_cac:.1f}x",
                status="good" if ltv_cac >= 3.0 else "warn" if ltv_cac >= 1.5 else "bad",
                hint=f"Modeled 12-month contribution at {orders_per_year:.1f} orders/year.",
            ),
            HealthMetricDTO(
                label="Wholesale Viability",
                value=f"{wholesale_markup:.1f}x",
                status="good" if wholesale_markup >= 2.0 else "warn" if wholesale_markup >= 1.5 else "bad",
                hint=f"Wholesale price ${wholesale_price:.2f} after {raw.future_wholesale_margin_buffer_pct:.0f}% buffer.",
            ),
            HealthMetricDTO(
                label="Break-Even ROAS",
                value=roas_display,
                status=roas_status,
                hint="Minimum return on ad spend required to break even.",
            ),
        ]

    # Checklist
    raw_checklist = deliverable.merchandising_checklist or (
        deliverable.no_viable_offer.actionable_next_steps if deliverable.no_viable_offer else []
    )
    checklist = [
        ChecklistItemDTO(
            id=f"chk-{idx + 1}",
            label=clean(item),
            owner=_checklist_owner(idx, is_ar),
        )
        for idx, item in enumerate(raw_checklist)
    ]

    # Benchmarks disclosure (never exposing internal token names or raw gateway rate)
    cat_label = (
        _CATEGORY_LABELS_AR[req.product.category]
        if is_ar
        else _CATEGORY_LABELS_EN[req.product.category]
    )
    cac_auto = req.unit_economics.cac is None
    rr_auto = req.unit_economics.return_rate_pct is None
    if is_ar:
        benchmarks = [
            BenchmarkDTO(
                label="تكلفة الاستحواذ على العميل (CAC)",
                value=f"${applied_cac:.2f}",
                source=f"معيار فئة {cat_label}" if cac_auto else "مُدخل من المستخدم",
                autoApplied=cac_auto,
            ),
            BenchmarkDTO(
                label="معدل المرتجعات",
                value=f"{applied_rr_pct:.1f}%",
                source=f"معيار فئة {cat_label}" if rr_auto else "مُدخل من المستخدم",
                autoApplied=rr_auto,
            ),
            BenchmarkDTO(
                label="اختبار ضغط الخصم الترويجي",
                value=f"{raw.planned_promo_discount_buffer_pct:.0f}%",
                source="احتياطي الخصم المخطط للإطلاق",
                autoApplied=False,
            ),
            BenchmarkDTO(
                label="اختبار ارتفاع تكلفة الإعلانات",
                value="+30% CAC",
                source="معيار محرك اختبار الضغط",
                autoApplied=True,
            ),
            BenchmarkDTO(
                label="هامش البيع بالجملة المستقبلي",
                value=f"{raw.future_wholesale_margin_buffer_pct:.0f}%",
                source="إعدادات الهامش للمنتج",
                autoApplied=False,
            ),
        ]
    else:
        benchmarks = [
            BenchmarkDTO(
                label="Customer Acquisition Cost (CAC)",
                value=f"${applied_cac:.2f}",
                source=f"{cat_label} benchmark" if cac_auto else "Operator supplied",
                autoApplied=cac_auto,
            ),
            BenchmarkDTO(
                label="Expected Return Rate",
                value=f"{applied_rr_pct:.1f}%",
                source=f"{cat_label} benchmark" if rr_auto else "Operator supplied",
                autoApplied=rr_auto,
            ),
            BenchmarkDTO(
                label="Promo Stress Discount",
                value=f"{raw.planned_promo_discount_buffer_pct:.0f}%",
                source="Planned promo buffer",
                autoApplied=False,
            ),
            BenchmarkDTO(
                label="Ad-Spike Stress Multiplier",
                value="+30% CAC",
                source="Deterministic stress engine",
                autoApplied=True,
            ),
            BenchmarkDTO(
                label="Wholesale Margin Buffer",
                value=f"{raw.future_wholesale_margin_buffer_pct:.0f}%",
                source="Product configuration",
                autoApplied=False,
            ),
        ]

    return AnalysisResultDTO(
        id=f"{raw.product_name}-{int(time.time() * 1000)}",
        productName=raw.product_name,
        isViable=deliverable.is_viable,
        singleUnitTrap=single_unit_trap,
        hero=hero_dto,
        bundle=bundle_dto,
        promo=promo_dto,
        corridor=corridor,
        scenarios=scenarios,
        judge=judge_dto,
        recovery=recovery_dto,
        economics=economics_dto,
        summary=summary_dto,
        health=health,
        checklist=checklist,
        benchmarks=benchmarks,
    )
