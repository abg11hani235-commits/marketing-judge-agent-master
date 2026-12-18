import {
  AD_SPIKE_MULTIPLIER,
  MARGIN_FLOOR,
  PROMO_STRESS_DISCOUNT,
  STRESS_PASS_MARGIN,
  charmPrice,
  computeOrder,
  median,
} from './economics'
import { isolate, ltr, translate, translatePlural, useLabelFor } from './i18n'
import type { TranslationKey, Vars } from './i18n'
import type {
  AnalysisResult,
  Benchmark,
  Category,
  ChecklistItem,
  HealthMetric,
  Language,
  ProductInput,
  Scenario,
  StageId,
} from './types'

export const CATEGORIES: Category[] = [
  'food-beverage',
  'beauty-skincare',
  'home-kitchen',
  'wellness-supplements',
  'apparel',
  'pet',
]

export const INDUSTRY_BENCHMARKS: Record<Category, { cac: number; returnRate: number }> = {
  'food-beverage': { cac: 26, returnRate: 0.03 },
  'beauty-skincare': { cac: 52, returnRate: 0.1 },
  'home-kitchen': { cac: 58, returnRate: 0.06 },
  'wellness-supplements': { cac: 41, returnRate: 0.05 },
  apparel: { cac: 38, returnRate: 0.22 },
  pet: { cac: 33, returnRate: 0.04 },
}

const DRIVER_FACTOR = { value: 0.94, quality: 1.04, prestige: 1.18 } as const
const BUNDLE_DISCOUNT: Record<number, number> = { 2: 0.08, 3: 0.12, 4: 0.15, 6: 0.2 }
const ORDERS_PER_YEAR = { 'one-time': 1.1, occasional: 1.8, replenishable: 4.2 } as const

interface BundleCandidate {
  title: string
  shortTitle: string
  units: number
  addOnCogs: number
  price: number
  savingsPct: number
}

export interface EngineTrace {
  stage: StageId
  status: 'passed' | 'revised' | 'failed'
  lines: string[]
}

function buildScenarios(
  lang: Language,
  bundle: BundleCandidate,
  cogsPerUnit: number,
  shipping: number,
  cac: number,
  returnRate: number,
): Scenario[] {
  const base = { price: bundle.price, units: bundle.units, cogsPerUnit, addOnCogs: bundle.addOnCogs, shippingPerOrder: shipping, returnRate }
  const cases = [
    { id: 'base' as const, order: computeOrder({ ...base, cac }) },
    { id: 'promo' as const, order: computeOrder({ ...base, cac, discountPct: PROMO_STRESS_DISCOUNT }) },
    { id: 'ad-spike' as const, order: computeOrder({ ...base, cac: cac * AD_SPIKE_MULTIPLIER }) },
  ]
  return cases.map(({ id, order }) => ({
    id,
    name: translate(lang, `eng.scn.${id}` as TranslationKey),
    revenue: order.revenue,
    netProfit: order.netProfit,
    netMargin: order.netMargin,
    breakEvenRoas: order.breakEvenRoas,
    pass: id === 'promo' ? order.netProfit > 0 : order.netMargin >= STRESS_PASS_MARGIN,
  }))
}

export function runPricingEngine(
  input: ProductInput,
  lang: Language = 'en',
): { result: AnalysisResult; traces: EngineTrace[] } {
  const t = (key: TranslationKey, vars?: Vars) => translate(lang, key, vars)
  const money = (n: number) => ltr(`${n < 0 ? '−' : ''}$${Math.abs(n).toFixed(2)}`, lang)
  const pct = (n: number) => ltr(`${(n * 100).toFixed(1)}%`, lang)
  const num = (value: string) => ltr(value, lang)
  const useWord = useLabelFor(lang, input.useLabel)
  const loopsText = (n: number) => translatePlural(lang, 'loop', n)
  const packShort = (units: number) => translatePlural(lang, 'packshort', units)
  const categoryLabel = t(`category.${input.category}` as TranslationKey)
  const endingLabel = (price: number) => t(Number.isInteger(price) ? 'eng.ending.prestige' : 'eng.ending.charm')

  const shortName = input.name.split(' ').slice(0, 2).join(' ')
  const nameIso = isolate(shortName, lang)

  const bundleCandidates = (hero: number): BundleCandidate[] => {
    if (input.purchaseFrequency === 'one-time') {
      return [
        { title: t('eng.kit.care', { name: nameIso }), shortTitle: t('eng.kit.care', { name: nameIso }), units: 1, addOnCogs: input.landedCogs * 0.22, price: charmPrice(hero * 1.2), savingsPct: 0.1 },
        { title: t('eng.kit.signature', { name: nameIso }), shortTitle: t('eng.kit.signature', { name: nameIso }), units: 1, addOnCogs: input.landedCogs * 0.35, price: charmPrice(hero * 1.32), savingsPct: 0.14 },
      ]
    }
    const unitSteps = input.purchaseFrequency === 'replenishable' ? [3, 4, 6] : [2, 3, 4]
    return unitSteps.map((units) => ({
      title: translatePlural(lang, 'pack', units, { name: nameIso }),
      shortTitle: packShort(units),
      units,
      addOnCogs: 0,
      price: charmPrice(hero * units * (1 - BUNDLE_DISCOUNT[units])),
      savingsPct: BUNDLE_DISCOUNT[units],
    }))
  }

  const bench = INDUSTRY_BENCHMARKS[input.category]
  const returnRate = input.returnRateUnknown ? bench.returnRate : input.returnRatePct / 100
  const cac = input.cacUnknown ? bench.cac : input.cac
  const cogsPerUnit = input.landedCogs
  const shipping = input.shippingPerOrder
  const traces: EngineTrace[] = []

  const competitorPrices = input.competitors.map((c) => c.price).filter((p) => p > 0)
  const fallback = cogsPerUnit * 4
  const min = competitorPrices.length ? Math.min(...competitorPrices) : fallback * 0.8
  const max = competitorPrices.length ? Math.max(...competitorPrices) : fallback * 1.3
  const med = competitorPrices.length ? median(competitorPrices) : fallback

  const singleCheck = computeOrder({ price: med, units: 1, cogsPerUnit, shippingPerOrder: shipping, cac, returnRate })
  traces.push({
    stage: 'unit-economics',
    status: 'passed',
    lines: [
      t('eng.ue.1', { cogs: money(cogsPerUnit), ship: money(shipping) }),
      t('eng.ue.2', {
        rr: pct(returnRate),
        rrSrc: input.returnRateUnknown ? t('eng.benchSuffix') : '',
        cac: money(cac),
        cacSrc: input.cacUnknown ? t('eng.benchSuffix') : '',
      }),
      t('eng.ue.3', { v: money(singleCheck.contribution) }),
    ],
  })

  const factor = DRIVER_FACTOR[input.valueDriver]
  const heroPrice = charmPrice(med * factor)
  const sweetSpotLow = med * (input.valueDriver === 'prestige' ? 1.0 : 0.92)
  const sweetSpotHigh = med * (input.valueDriver === 'prestige' ? 1.24 : 1.1)
  traces.push({
    stage: 'market-analyst',
    status: 'passed',
    lines: [
      t('eng.ma.1', { n: competitorPrices.length, min: money(min), max: money(max), med: money(med) }),
      t('eng.ma.2', {
        lo: money(sweetSpotLow),
        hi: money(sweetSpotHigh),
        driver: t(`eng.driver.${input.valueDriver}` as TranslationKey),
      }),
      t('eng.ma.3', { price: money(heroPrice), ending: endingLabel(heroPrice) }),
    ],
  })

  const single = computeOrder({ price: heroPrice, units: 1, cogsPerUnit, shippingPerOrder: shipping, cac, returnRate })
  const singleUnitTrap = single.netProfit < 0

  const candidates = bundleCandidates(heroPrice)
  traces.push({
    stage: 'offer-architect',
    status: 'passed',
    lines: [
      t(singleUnitTrap ? 'eng.oa.trap' : 'eng.oa.ok', { v: money(single.netProfit) }),
      t('eng.oa.proposed', { title: candidates[0].title, price: money(candidates[0].price) }),
    ],
  })

  let chosenIndex = -1
  let revisionLoops = 0
  const judgeLines: string[] = []
  for (let i = 0; i < candidates.length; i++) {
    const scenarios = buildScenarios(lang, candidates[i], cogsPerUnit, shipping, cac, returnRate)
    const base = scenarios[0]
    const spike = scenarios[2]
    const passes = base.netMargin >= MARGIN_FLOOR && spike.pass
    if (passes) {
      chosenIndex = i
      break
    }
    revisionLoops++
    judgeLines.push(
      t('eng.judge.reject', { title: candidates[i].title, base: pct(base.netMargin), spike: pct(spike.netMargin) }),
    )
  }

  const isViable = chosenIndex >= 0
  const bestIndex = isViable
    ? chosenIndex
    : candidates.reduce(
        (best, c, i) =>
          buildScenarios(lang, c, cogsPerUnit, shipping, cac, returnRate)[0].netMargin >
          buildScenarios(lang, candidates[best], cogsPerUnit, shipping, cac, returnRate)[0].netMargin
            ? i
            : best,
        0,
      )
  const bundle = candidates[bestIndex]
  const scenarios = buildScenarios(lang, bundle, cogsPerUnit, shipping, cac, returnRate)

  traces.push({
    stage: 'stress-test',
    status: scenarios.every((s) => s.pass) ? 'passed' : 'failed',
    lines: scenarios.map((s) =>
      t('eng.stress.line', {
        name: s.name,
        net: money(s.netProfit),
        margin: pct(s.netMargin),
        roas: Number.isFinite(s.breakEvenRoas) ? num(`${s.breakEvenRoas.toFixed(2)}x`) : t('eng.na'),
        verdict: t(s.pass ? 'eng.pass' : 'eng.fail'),
      }),
    ),
  })

  let judgeNote = t('eng.judge.first')
  if (isViable && revisionLoops > 0) {
    judgeNote = t('eng.judge.revised', {
      loops: loopsText(revisionLoops),
      offer: bundle.units > 1 ? bundle.shortTitle : bundle.title,
    })
  } else if (!isViable) {
    judgeNote = t('eng.judge.exhausted', { loops: loopsText(revisionLoops) })
  }
  traces.push({
    stage: 'pricing-judge',
    status: !isViable ? 'failed' : revisionLoops > 0 ? 'revised' : 'passed',
    lines: [...judgeLines, judgeNote],
  })

  const baseScenario = scenarios[0]
  let maxDiscountPct = 0
  for (let d = 0; d <= 0.5; d += 0.01) {
    const o = computeOrder({ price: bundle.price, units: bundle.units, cogsPerUnit, addOnCogs: bundle.addOnCogs, shippingPerOrder: shipping, cac, returnRate, discountPct: d })
    if (o.netMargin >= STRESS_PASS_MARGIN) maxDiscountPct = d
    else break
  }
  if (input.promoBufferPct > 0) maxDiscountPct = Math.min(maxDiscountPct, input.promoBufferPct / 100 + 0.05)
  maxDiscountPct = Math.round(maxDiscountPct * 100) / 100

  let recovery: AnalysisResult['recovery'] = null
  if (!isViable) {
    const targetProfit = MARGIN_FLOOR * baseScenario.revenue
    const gap = targetProfit - baseScenario.netProfit
    const totalCogs = cogsPerUnit * bundle.units + bundle.addOnCogs
    const cogsCut = Math.min(0.95, gap / totalCogs)
    const cacCut = Math.min(0.95, gap / cac)
    recovery = {
      requiredCogsReductionPct: cogsCut,
      targetCogsPerUnit: cogsPerUnit * (1 - cogsCut),
      requiredCacReductionPct: cacCut,
      targetCac: cac * (1 - cacCut),
      steps: [
        t('eng.recovery.1', { cogs: money(cogsPerUnit * (1 - cogsCut)) }),
        t('eng.recovery.2', { cac: money(cac * (1 - cacCut)) }),
        t('eng.recovery.3'),
        t('eng.recovery.4', { bundle: bundle.title, floor: pct(MARGIN_FLOOR) }),
      ],
    }
  }

  const freeShippingThreshold = Math.max(
    Math.ceil((heroPrice * 1.05) / 5) * 5,
    Math.floor((bundle.price * 0.95) / 5) * 5,
  )
  const bnpl = bundle.price >= 100
  const launchTactic = t(
    !isViable
      ? 'eng.tactic.hold'
      : singleUnitTrap
        ? 'eng.tactic.bundle'
        : bnpl
          ? 'eng.tactic.founding'
          : 'eng.tactic.spotlight',
  )
  const guardrail = singleUnitTrap ? t('eng.guard.trap', { bundle: bundle.title }) : t('eng.guard.stack')

  traces.push({
    stage: 'report-synthesizer',
    status: 'passed',
    lines: [
      t('eng.report.line', {
        name: isolate(input.name, lang),
        status: t(isViable ? 'eng.report.ready' : 'eng.report.recovery'),
      }),
    ],
  })

  const ordersPerYear = ORDERS_PER_YEAR[input.purchaseFrequency]
  const annualContribution = baseScenario.netProfit + cac + (ordersPerYear - 1) * (baseScenario.netProfit + cac) * 0.9
  const ltvToCac = annualContribution / cac
  const grossMargin = 1 - (cogsPerUnit * bundle.units + bundle.addOnCogs) / bundle.price
  const wholesalePrice = heroPrice * (1 - input.wholesaleBufferPct / 100)
  const wholesaleMarkup = wholesalePrice / cogsPerUnit

  const health: HealthMetric[] = [
    {
      label: t('eng.h.gross'),
      value: pct(grossMargin),
      status: grossMargin >= 0.65 ? 'good' : grossMargin >= 0.5 ? 'warn' : 'bad',
      hint: t('eng.h.gross.hint'),
    },
    {
      label: t('eng.h.net'),
      value: pct(baseScenario.netMargin),
      status: baseScenario.netMargin >= MARGIN_FLOOR ? 'good' : baseScenario.netMargin > 0 ? 'warn' : 'bad',
      hint: t('eng.h.net.hint', { floor: pct(MARGIN_FLOOR) }),
    },
    {
      label: t('eng.h.single'),
      value: money(single.netProfit),
      status: single.netProfit >= 0 ? 'good' : 'bad',
      hint: t('eng.h.single.hint'),
    },
    {
      label: t('eng.h.ltv'),
      value: num(`${ltvToCac.toFixed(1)}x`),
      status: ltvToCac >= 3 ? 'good' : ltvToCac >= 1.5 ? 'warn' : 'bad',
      hint: t('eng.h.ltv.hint', { orders: ordersPerYear }),
    },
    {
      label: t('eng.h.wholesale'),
      value: ltr(t('eng.h.wholesale.value', { x: wholesaleMarkup.toFixed(1) }), lang),
      status: wholesaleMarkup >= 2 ? 'good' : wholesaleMarkup >= 1.5 ? 'warn' : 'bad',
      hint: t('eng.h.wholesale.hint', { price: money(wholesalePrice), buffer: input.wholesaleBufferPct }),
    },
    {
      label: t('eng.h.roas'),
      value: Number.isFinite(baseScenario.breakEvenRoas) ? num(`${baseScenario.breakEvenRoas.toFixed(2)}x`) : t('eng.na'),
      status: baseScenario.breakEvenRoas <= 2 ? 'good' : baseScenario.breakEvenRoas <= 3 ? 'warn' : 'bad',
      hint: t('eng.h.roas.hint'),
    },
  ]

  const benchmarks: Benchmark[] = [
    { label: t('eng.b.cac'), value: money(cac), source: t('eng.b.cac.src', { category: categoryLabel }), autoApplied: input.cacUnknown },
    { label: t('eng.b.return'), value: pct(returnRate), source: t('eng.b.return.src', { category: categoryLabel }), autoApplied: input.returnRateUnknown },
    { label: t('eng.b.pay'), value: num(t('eng.b.pay.value')), source: t('eng.b.pay.src'), autoApplied: true },
    { label: t('eng.b.extra'), value: num(t('eng.b.extra.value')), source: t('eng.b.extra.src'), autoApplied: true },
    { label: t('eng.b.promo'), value: num('15%'), source: t('eng.b.promo.src'), autoApplied: true },
    { label: t('eng.b.spike'), value: num(t('eng.b.spike.value')), source: t('eng.b.spike.src'), autoApplied: true },
    { label: t('eng.b.floor'), value: pct(MARGIN_FLOOR), source: t('eng.b.floor.src'), autoApplied: true },
  ]

  const checklist: ChecklistItem[] = [
    { id: 'pdp-anchor', label: t('eng.c.pdp', { price: money(heroPrice), use: useWord }), owner: t('eng.owner.merch') },
    {
      id: 'default-bundle',
      label: bundle.units > 1 || singleUnitTrap ? t('eng.c.default', { bundle: bundle.title }) : t('eng.c.upsell', { bundle: bundle.title }),
      owner: t('eng.owner.merch'),
    },
    { id: 'free-ship', label: t('eng.c.ship', { amount: money(freeShippingThreshold) }), owner: t('eng.owner.ops') },
    { id: 'discount-cap', label: t('eng.c.cap', { pct: num(String(Math.round(maxDiscountPct * 100))) }), owner: t('eng.owner.growth') },
    {
      id: 'roas-guard',
      label: t('eng.c.roas', {
        roas: Number.isFinite(baseScenario.breakEvenRoas) ? num((baseScenario.breakEvenRoas * 1.15).toFixed(2)) : '—',
      }),
      owner: t('eng.owner.paid'),
    },
    ...(bnpl ? [{ id: 'bnpl', label: t('eng.c.bnpl'), owner: t('eng.owner.ops') }] : []),
    { id: 'telemetry', label: t('eng.c.telemetry'), owner: t('eng.owner.analytics') },
  ]

  const productIso = isolate(input.name, lang)
  const result: AnalysisResult = {
    id: `${input.name}-${Date.now()}`,
    productName: input.name,
    isViable,
    singleUnitTrap,
    hero: {
      price: heroPrice,
      endingLabel: endingLabel(heroPrice),
      perUseValue: heroPrice / Math.max(1, input.usesPerUnit),
      useLabel: input.useLabel,
      singleUnitNetProfit: single.netProfit,
    },
    bundle: {
      title: bundle.title,
      units: bundle.units,
      price: bundle.price,
      addOnCogs: bundle.addOnCogs,
      savingsPct: bundle.savingsPct,
      freeShippingThreshold,
      bnpl,
      mandatoryDefault: singleUnitTrap,
    },
    promo: { launchTactic, maxDiscountPct, guardrail },
    corridor: { min, median: med, max, sweetSpotLow, sweetSpotHigh, competitors: input.competitors.filter((c) => c.price > 0) },
    scenarios,
    judge: { revisionLoops, note: judgeNote },
    recovery,
    economics: { cogsPerUnit, shippingPerOrder: shipping, cac, returnRate },
    summary: {
      headline: isViable
        ? singleUnitTrap
          ? t('eng.sum.headline.trap', { name: productIso, bundle: money(bundle.price), hero: money(heroPrice) })
          : t('eng.sum.headline.ok', { name: productIso, hero: money(heroPrice), bundle: bundle.title })
        : t('eng.sum.headline.bad', { name: productIso }),
      positioning: t(`eng.sum.pos.${input.valueDriver}` as TranslationKey, { use: useWord }),
      rationale: [
        t(heroPrice >= med ? 'eng.sum.r1.above' : 'eng.sum.r1.below', { hero: money(heroPrice), med: money(med) }),
        singleUnitTrap
          ? t('eng.sum.r2.trap', { v: money(Math.abs(single.netProfit)) })
          : t('eng.sum.r2.ok', { v: money(single.netProfit) }),
        t('eng.sum.r3', { bundle: bundle.title, price: money(bundle.price), margin: pct(baseScenario.netMargin) }),
        revisionLoops > 0 && isViable
          ? t('eng.sum.r4.loops', { loops: loopsText(revisionLoops) })
          : t('eng.sum.r4.all', { floor: pct(STRESS_PASS_MARGIN) }),
      ],
    },
    health,
    checklist,
    benchmarks,
  }

  return { result, traces }
}
