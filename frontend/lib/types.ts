export type Currency = 'USD' | 'EGP' | 'SAR' | 'EUR'

export type Language = 'en' | 'ar'

export type Category =
  | 'food-beverage'
  | 'beauty-skincare'
  | 'home-kitchen'
  | 'wellness-supplements'
  | 'apparel'
  | 'pet'

export type PurchaseFrequency = 'one-time' | 'occasional' | 'replenishable'
export type ValueDriver = 'value' | 'quality' | 'prestige'

export interface Competitor {
  id: string
  name: string
  price: number
}

export interface ProductInput {
  name: string
  category: Category
  purchaseFrequency: PurchaseFrequency
  valueDriver: ValueDriver
  landedCogs: number
  shippingPerOrder: number
  wholesaleBufferPct: number
  promoBufferPct: number
  returnRatePct: number
  returnRateUnknown: boolean
  cac: number
  cacUnknown: boolean
  competitors: Competitor[]
  usesPerUnit: number
  useLabel: string
}

export type StageId =
  | 'unit-economics'
  | 'market-analyst'
  | 'offer-architect'
  | 'stress-test'
  | 'pricing-judge'
  | 'report-synthesizer'

export type StageStatus = 'pending' | 'running' | 'passed' | 'revised' | 'failed'

export interface StageState {
  id: StageId
  status: StageStatus
  trace: string[]
}

export interface Scenario {
  id: 'base' | 'promo' | 'ad-spike'
  name: string
  revenue: number
  netProfit: number
  netMargin: number
  breakEvenRoas: number
  pass: boolean
}

export interface HealthMetric {
  label: string
  value: string
  status: 'good' | 'warn' | 'bad'
  hint: string
}

export interface Benchmark {
  label: string
  value: string
  source: string
  autoApplied: boolean
}

export interface ChecklistItem {
  id: string
  label: string
  owner: string
}

export interface RecoveryPlan {
  requiredCogsReductionPct: number
  targetCogsPerUnit: number
  requiredCacReductionPct: number
  targetCac: number
  steps: string[]
}

export interface AnalysisResult {
  id: string
  productName: string
  isViable: boolean
  singleUnitTrap: boolean
  hero: {
    price: number
    endingLabel: string
    perUseValue: number
    useLabel: string
    singleUnitNetProfit: number
  }
  bundle: {
    title: string
    units: number
    price: number
    addOnCogs: number
    savingsPct: number
    freeShippingThreshold: number
    bnpl: boolean
    mandatoryDefault: boolean
  }
  promo: {
    launchTactic: string
    maxDiscountPct: number
    guardrail: string
  }
  corridor: {
    min: number
    median: number
    max: number
    sweetSpotLow: number
    sweetSpotHigh: number
    competitors: Competitor[]
  }
  scenarios: Scenario[]
  judge: {
    revisionLoops: number
    note: string
  }
  recovery: RecoveryPlan | null
  economics: {
    cogsPerUnit: number
    shippingPerOrder: number
    cac: number
    returnRate: number
  }
  summary: {
    headline: string
    positioning: string
    rationale: string[]
  }
  health: HealthMetric[]
  checklist: ChecklistItem[]
  benchmarks: Benchmark[]
}

export type AnalysisEvent =
  | { type: 'stage'; stage: StageId; status: StageStatus; trace?: string }
  | { type: 'result'; result: AnalysisResult }
  | { type: 'error'; message: string }
