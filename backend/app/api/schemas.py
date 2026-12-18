"""API request/response Pydantic DTOs matching frontend/lib/api.ts, types.ts, and economics.ts."""

from __future__ import annotations

from typing import Literal, Optional

from pydantic import BaseModel, ConfigDict, Field


LanguageCode = Literal["en", "ar"]
FrontendCategory = Literal[
    "food-beverage",
    "beauty-skincare",
    "home-kitchen",
    "wellness-supplements",
    "apparel",
    "pet",
]
FrontendPurchaseFrequency = Literal["one-time", "occasional", "replenishable"]
FrontendValueDriver = Literal["value", "quality", "prestige"]


# ---------------------------------------------------------------------------
# GET /api/health
# ---------------------------------------------------------------------------
class HealthResponse(BaseModel):
    status: Literal["ok"] = "ok"
    service: str = "marginjudge-ai"


# ---------------------------------------------------------------------------
# POST /api/simulate (matches frontend/lib/economics.ts)
# ---------------------------------------------------------------------------
class OrderInputDTO(BaseModel):
    price: float = Field(..., ge=0.0)
    units: int = Field(..., ge=1)
    cogsPerUnit: float = Field(..., ge=0.0)
    addOnCogs: float = Field(default=0.0, ge=0.0)
    shippingPerOrder: float = Field(..., ge=0.0)
    cac: float = Field(..., ge=0.0)
    returnRate: float = Field(..., ge=0.0, le=1.0)
    discountPct: float = Field(default=0.0, ge=0.0, le=1.0)


class OrderEconomicsDTO(BaseModel):
    revenue: float
    cogs: float
    shipping: float
    returns: float
    fees: float
    contribution: float
    netProfit: float
    netMargin: float
    breakEvenRoas: Optional[float]


# ---------------------------------------------------------------------------
# POST /api/discover-competitors (matches frontend/lib/api.ts)
# ---------------------------------------------------------------------------
class DiscoverCompetitorsRequest(BaseModel):
    language: LanguageCode = "en"
    name: str = Field(..., min_length=1)
    category: str = Field(default="food-beverage")
    value_driver: FrontendValueDriver = "quality"


class CompetitorPriceDTO(BaseModel):
    name: str = Field(..., min_length=1)
    price: float = Field(..., gt=0.0)


class DiscoverCompetitorsResponse(BaseModel):
    competitors: list[CompetitorPriceDTO]


# ---------------------------------------------------------------------------
# POST /api/analyze/stream Request (matches frontend/lib/api.ts toPayload)
# ---------------------------------------------------------------------------
class AnalyzeProductDTO(BaseModel):
    name: str = Field(..., min_length=1)
    category: FrontendCategory
    purchase_frequency: FrontendPurchaseFrequency
    value_driver: FrontendValueDriver
    uses_per_unit: int = Field(default=1, ge=1)
    use_label: Optional[str] = None


class AnalyzeUnitEconomicsDTO(BaseModel):
    landed_cogs: float = Field(..., gt=0.0)
    shipping_per_order: float = Field(..., ge=0.0)
    wholesale_buffer_pct: float = Field(default=35.0, ge=0.0, le=70.0)
    promo_buffer_pct: float = Field(default=15.0, ge=0.0, le=50.0)
    return_rate_pct: Optional[float] = Field(default=None, ge=0.0, le=90.0)
    cac: Optional[float] = Field(default=None, gt=0.0)


class AnalyzeRequest(BaseModel):
    language: LanguageCode = "en"
    product: AnalyzeProductDTO
    unit_economics: AnalyzeUnitEconomicsDTO
    competitors: list[CompetitorPriceDTO] = Field(default_factory=list)


# ---------------------------------------------------------------------------
# POST /api/analyze/stream Result DTO (matches frontend/lib/types.ts AnalysisResult)
# ---------------------------------------------------------------------------
class CompetitorOutDTO(BaseModel):
    id: str
    name: str
    price: float


class HeroDTO(BaseModel):
    price: float
    endingLabel: str
    perUseValue: float
    useLabel: str
    singleUnitNetProfit: float


class BundleDTO(BaseModel):
    title: str
    units: int
    price: float
    addOnCogs: float
    savingsPct: float
    freeShippingThreshold: float
    bnpl: bool
    mandatoryDefault: bool


class PromoDTO(BaseModel):
    launchTactic: str
    maxDiscountPct: float
    guardrail: str


class CorridorDTO(BaseModel):
    min: float
    median: float
    max: float
    sweetSpotLow: float
    sweetSpotHigh: float
    competitors: list[CompetitorOutDTO]


class ScenarioDTO(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    id: Literal["base", "promo", "ad-spike"]
    name: str
    revenue: float
    netProfit: float
    netMargin: float
    breakEvenRoas: Optional[float]
    passed: bool = Field(alias="pass")


class JudgeSummaryDTO(BaseModel):
    revisionLoops: int
    note: str


class RecoveryPlanDTO(BaseModel):
    requiredCogsReductionPct: float
    targetCogsPerUnit: float
    requiredCacReductionPct: float
    targetCac: float
    steps: list[str]


class EconomicsSummaryDTO(BaseModel):
    cogsPerUnit: float
    shippingPerOrder: float
    cac: float
    returnRate: float


class ReportSummaryDTO(BaseModel):
    headline: str
    positioning: str
    rationale: list[str]


class HealthMetricDTO(BaseModel):
    label: str
    value: str
    status: Literal["good", "warn", "bad"]
    hint: str


class ChecklistItemDTO(BaseModel):
    id: str
    label: str
    owner: str


class BenchmarkDTO(BaseModel):
    label: str
    value: str
    source: str
    autoApplied: bool


class AnalysisResultDTO(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    id: str
    productName: str
    isViable: bool
    singleUnitTrap: bool
    hero: HeroDTO
    bundle: BundleDTO
    promo: PromoDTO
    corridor: CorridorDTO
    scenarios: list[ScenarioDTO]
    judge: JudgeSummaryDTO
    recovery: Optional[RecoveryPlanDTO] = None
    economics: EconomicsSummaryDTO
    summary: ReportSummaryDTO
    health: list[HealthMetricDTO]
    checklist: list[ChecklistItemDTO]
    benchmarks: list[BenchmarkDTO]
