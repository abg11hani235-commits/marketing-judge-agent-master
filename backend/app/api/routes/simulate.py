"""Deterministic instant what-if P&L route matching frontend/lib/economics.ts."""

from decimal import Decimal

from fastapi import APIRouter

from app.api.schemas import OrderEconomicsDTO, OrderInputDTO

router = APIRouter(tags=["simulate"])

_PAYMENT_FEE_PCT = Decimal("0.029")
_PAYMENT_FEE_FIXED = Decimal("0.30")
_EXTRA_UNIT_SHIPPING = Decimal("1")
_ZERO = Decimal("0")
_ONE = Decimal("1")


def _dec(value: float | int) -> Decimal:
    return Decimal(str(value))


@router.post("/simulate", response_model=OrderEconomicsDTO)
def simulate_order(payload: OrderInputDTO) -> OrderEconomicsDTO:
    """Compute exact order P&L without LLM calls (< 5ms)."""
    price = _dec(payload.price)
    units = payload.units
    cogs_per_unit = _dec(payload.cogsPerUnit)
    add_on_cogs = _dec(payload.addOnCogs)
    shipping_per_order = _dec(payload.shippingPerOrder)
    cac = _dec(payload.cac)
    return_rate = _dec(payload.returnRate)
    discount_pct = _dec(payload.discountPct)

    revenue = price * (_ONE - discount_pct)
    cogs = cogs_per_unit * Decimal(units) + add_on_cogs
    shipping = shipping_per_order + _EXTRA_UNIT_SHIPPING * Decimal(max(0, units - 1))
    returns = revenue * return_rate
    fees = (revenue * _PAYMENT_FEE_PCT + _PAYMENT_FEE_FIXED) if revenue > _ZERO else _ZERO
    contribution = revenue - cogs - shipping - returns - fees
    net_profit = contribution - cac
    net_margin = (net_profit / revenue) if revenue > _ZERO else _ZERO
    break_even_roas = float(revenue / contribution) if contribution > _ZERO else None

    return OrderEconomicsDTO(
        revenue=float(revenue),
        cogs=float(cogs),
        shipping=float(shipping),
        returns=float(returns),
        fees=float(fees),
        contribution=float(contribution),
        netProfit=float(net_profit),
        netMargin=float(net_margin),
        breakEvenRoas=break_even_roas,
    )
