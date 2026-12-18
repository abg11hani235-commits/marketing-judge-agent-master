import type { PlanId } from '@/lib/auth/auth-context'
import type { TranslationKey } from '@/lib/i18n'

export type BillingCycle = 'monthly' | 'annual'

export interface PricingPlan {
  id: PlanId
  nameKey: TranslationKey
  shortKey: TranslationKey
  descKey: TranslationKey
  ctaKey: TranslationKey
  monthlyUsd: number
  annualMonthlyUsd: number
  popular?: boolean
  featureKeys: TranslationKey[]
}

export const PRICING_PLANS: PricingPlan[] = [
  {
    id: 'starter',
    nameKey: 'pricing.starter.name',
    shortKey: 'plan.starter.short',
    descKey: 'pricing.starter.desc',
    ctaKey: 'pricing.starter.cta',
    monthlyUsd: 0,
    annualMonthlyUsd: 0,
    featureKeys: [
      'pricing.starter.f1',
      'pricing.starter.f2',
      'pricing.starter.f3',
      'pricing.starter.f4',
    ],
  },
  {
    id: 'pro',
    nameKey: 'pricing.pro.name',
    shortKey: 'plan.pro.short',
    descKey: 'pricing.pro.desc',
    ctaKey: 'pricing.pro.cta',
    monthlyUsd: 29,
    annualMonthlyUsd: 23,
    popular: true,
    featureKeys: [
      'pricing.pro.f1',
      'pricing.pro.f2',
      'pricing.pro.f3',
      'pricing.pro.f4',
      'pricing.pro.f5',
    ],
  },
  {
    id: 'agency',
    nameKey: 'pricing.agency.name',
    shortKey: 'plan.agency.short',
    descKey: 'pricing.agency.desc',
    ctaKey: 'pricing.agency.cta',
    monthlyUsd: 99,
    annualMonthlyUsd: 79,
    featureKeys: [
      'pricing.agency.f1',
      'pricing.agency.f2',
      'pricing.agency.f3',
      'pricing.agency.f4',
      'pricing.agency.f5',
    ],
  },
]

export function getPlanById(id: PlanId): PricingPlan {
  return PRICING_PLANS.find((p) => p.id === id) ?? PRICING_PLANS[0]
}

export type ComparisonCell = boolean | TranslationKey

export interface ComparisonRow {
  featureKey: TranslationKey
  starter: ComparisonCell
  pro: ComparisonCell
  agency: ComparisonCell
}

export const COMPARISON_ROWS: ComparisonRow[] = [
  {
    featureKey: 'pricing.compare.r1',
    starter: 'pricing.compare.r1.starter',
    pro: 'pricing.compare.r1.pro',
    agency: 'pricing.compare.r1.agency',
  },
  { featureKey: 'pricing.compare.r2', starter: true, pro: true, agency: true },
  { featureKey: 'pricing.compare.r3', starter: true, pro: true, agency: true },
  { featureKey: 'pricing.compare.r4', starter: false, pro: true, agency: true },
  { featureKey: 'pricing.compare.r5', starter: false, pro: true, agency: true },
  { featureKey: 'pricing.compare.r6', starter: false, pro: true, agency: true },
  { featureKey: 'pricing.compare.r7', starter: false, pro: true, agency: true },
  {
    featureKey: 'pricing.compare.r8',
    starter: 'pricing.compare.r8.starter',
    pro: 'pricing.compare.r8.pro',
    agency: 'pricing.compare.r8.agency',
  },
]

export const PRICING_FAQ_ITEMS: { qKey: TranslationKey; aKey: TranslationKey }[] = [
  { qKey: 'pricing.faq.q1', aKey: 'pricing.faq.a1' },
  { qKey: 'pricing.faq.q2', aKey: 'pricing.faq.a2' },
  { qKey: 'pricing.faq.q3', aKey: 'pricing.faq.a3' },
  { qKey: 'pricing.faq.q4', aKey: 'pricing.faq.a4' },
]
