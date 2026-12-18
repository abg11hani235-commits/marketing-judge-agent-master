export const PAYMENT_FEE_PCT = 0.029
export const PAYMENT_FEE_FIXED = 0.3
export const EXTRA_UNIT_SHIPPING = 1
export const MARGIN_FLOOR = 0.12
export const STRESS_PASS_MARGIN = 0.05
export const PROMO_STRESS_DISCOUNT = 0.15
export const AD_SPIKE_MULTIPLIER = 1.3

export interface OrderInput {
  price: number
  units: number
  cogsPerUnit: number
  addOnCogs?: number
  shippingPerOrder: number
  cac: number
  returnRate: number
  discountPct?: number
}

export interface OrderEconomics {
  revenue: number
  cogs: number
  shipping: number
  returns: number
  fees: number
  contribution: number
  netProfit: number
  netMargin: number
  breakEvenRoas: number
}

export function computeOrder(input: OrderInput): OrderEconomics {
  const revenue = input.price * (1 - (input.discountPct ?? 0))
  const cogs = input.cogsPerUnit * input.units + (input.addOnCogs ?? 0)
  const shipping =
    input.shippingPerOrder + EXTRA_UNIT_SHIPPING * Math.max(0, input.units - 1)
  const returns = revenue * input.returnRate
  const fees = revenue > 0 ? revenue * PAYMENT_FEE_PCT + PAYMENT_FEE_FIXED : 0
  const contribution = revenue - cogs - shipping - returns - fees
  const netProfit = contribution - input.cac
  const netMargin = revenue > 0 ? netProfit / revenue : 0
  const breakEvenRoas = contribution > 0 ? revenue / contribution : Number.POSITIVE_INFINITY

  return {
    revenue,
    cogs,
    shipping,
    returns,
    fees,
    contribution,
    netProfit,
    netMargin,
    breakEvenRoas,
  }
}

export function charmPrice(raw: number) {
  if (raw >= 150) return Math.max(5, Math.round(raw / 5) * 5)
  const whole = Math.floor(raw)
  const fraction = raw - whole
  return fraction < 0.5 ? Math.max(0.99, whole - 0.01) : whole + 0.99
}

export function priceEndingLabel(price: number) {
  return Number.isInteger(price) ? '.00 Prestige' : '.99 Charm'
}

export function median(values: number[]) {
  if (values.length === 0) return 0
  const sorted = [...values].sort((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2
}
