'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Calculator,
  CheckCircle2,
  Cpu,
  FileText,
  Gavel,
  Layers,
  Percent,
  Radar,
  RefreshCw,
  Scale,
  ShieldCheck,
  Sparkles,
  TrendingDown,
} from 'lucide-react'
import { LanguageToggle } from '@/components/language-toggle'
import { Pill } from '@/components/dashboard/primitives'
import type { TranslationKey } from '@/lib/i18n'
import { useI18n } from '@/lib/i18n/provider'
import { PRESETS } from '@/lib/presets'
import { runPricingEngine } from '@/lib/pricing-engine'
import { cn } from '@/lib/utils'

const ARCH_STAGES = [
  {
    id: 1,
    codeNumber: 1,
    isCode: true,
    icon: Calculator,
    titleKey: 'stage.unit-economics.title' as TranslationKey,
    descKey: 'arch.s1.desc' as TranslationKey,
    inKey: 'arch.s1.in' as TranslationKey,
    outKey: 'arch.s1.out' as TranslationKey,
  },
  {
    id: 2,
    codeNumber: null,
    isCode: false,
    icon: Radar,
    titleKey: 'stage.market-analyst.title' as TranslationKey,
    descKey: 'arch.s2.desc' as TranslationKey,
    inKey: 'arch.s2.in' as TranslationKey,
    outKey: 'arch.s2.out' as TranslationKey,
  },
  {
    id: 3,
    codeNumber: null,
    isCode: false,
    icon: Layers,
    titleKey: 'stage.offer-architect.title' as TranslationKey,
    descKey: 'arch.s3.desc' as TranslationKey,
    inKey: 'arch.s3.in' as TranslationKey,
    outKey: 'arch.s3.out' as TranslationKey,
  },
  {
    id: 4,
    codeNumber: 2,
    isCode: true,
    icon: ShieldCheck,
    titleKey: 'stage.stress-test.title' as TranslationKey,
    descKey: 'arch.s4.desc' as TranslationKey,
    inKey: 'arch.s4.in' as TranslationKey,
    outKey: 'arch.s4.out' as TranslationKey,
  },
  {
    id: 5,
    codeNumber: null,
    isCode: false,
    icon: Gavel,
    titleKey: 'stage.pricing-judge.title' as TranslationKey,
    descKey: 'arch.s5.desc' as TranslationKey,
    inKey: 'arch.s5.in' as TranslationKey,
    outKey: 'arch.s5.out' as TranslationKey,
  },
  {
    id: 6,
    codeNumber: null,
    isCode: false,
    icon: FileText,
    titleKey: 'stage.report-synthesizer.title' as TranslationKey,
    descKey: 'arch.s6.desc' as TranslationKey,
    inKey: 'arch.s6.in' as TranslationKey,
    outKey: 'arch.s6.out' as TranslationKey,
  },
]

export function LandingPage() {
  const { lang, isRtl, t, money, pct, roas } = useI18n()
  const [selectedStage, setSelectedStage] = useState(1)

  const demo = useMemo(() => runPricingEngine(PRESETS[0].input, lang).result, [lang])
  const promoScenario = demo.scenarios.find((s) => s.id === 'promo') ?? demo.scenarios[1]
  const baseScenario = demo.scenarios.find((s) => s.id === 'base') ?? demo.scenarios[0]
  const activeStage = ARCH_STAGES.find((s) => s.id === selectedStage) ?? ARCH_STAGES[0]
  const ArrowIcon = isRtl ? ArrowLeft : ArrowRight

  return (
    <div className="flex min-h-dvh flex-col bg-background text-foreground">
      {/* Sticky Navbar */}
      <header className="sticky top-0 z-30 border-b border-border bg-card/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 lg:px-6">
          <Link
            href="/"
            aria-label={t('nav.home')}
            className="flex items-center gap-2.5 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
          >
            <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <Scale className="size-4" aria-hidden="true" />
            </span>
            <span className="text-base font-semibold tracking-tight whitespace-nowrap text-foreground">
              {t('brand.name')}
            </span>
          </Link>

          <nav aria-label={t('nav.primary')} className="hidden items-center gap-6 text-sm text-muted-foreground md:flex">
            <a href="#problem" className="transition-colors hover:text-foreground">
              {t('nav.how')}
            </a>
            <a href="#architecture" className="transition-colors hover:text-foreground">
              {t('nav.arch')}
            </a>
            <Link href="/dashboard?preset=nile-roast" className="transition-colors hover:text-foreground">
              {t('nav.demo')}
            </Link>
          </nav>

          <div className="flex items-center gap-2.5">
            <LanguageToggle />
            <Link
              href="/dashboard"
              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-primary px-3.5 text-sm font-medium whitespace-nowrap text-primary-foreground transition-colors hover:bg-primary/90"
            >
              {t('nav.launch')}
              <ArrowIcon className="size-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero Section */}
        <section className="border-b border-border bg-card">
          <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-16 lg:grid-cols-[1.1fr_0.9fr] lg:px-6 lg:py-24">
            <div className="flex flex-col gap-6">
              <Pill tone="success" className="w-fit">
                <Sparkles className="size-3" aria-hidden="true" />
                {t('hero.badge')}
              </Pill>

              <h1 className="text-4xl font-semibold tracking-tight text-foreground text-balance sm:text-5xl lg:leading-[1.12]">
                {t('hero.title')}
              </h1>

              <p className="max-w-xl text-base leading-relaxed text-muted-foreground text-pretty sm:text-lg">
                {t('hero.subtitle')}
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link
                  href="/dashboard"
                  className="inline-flex h-11 items-center gap-2 rounded-lg bg-primary px-5 text-sm font-medium text-primary-foreground shadow-sm transition-colors hover:bg-primary/90"
                >
                  {t('hero.cta.primary')}
                  <ArrowIcon className="size-4" aria-hidden="true" />
                </Link>
                <Link
                  href="/dashboard?preset=nile-roast"
                  className="inline-flex h-11 items-center gap-2 rounded-lg border border-border bg-card px-5 text-sm font-medium text-foreground transition-colors hover:bg-muted"
                >
                  {t('hero.cta.demo')}
                </Link>
              </div>

              <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-2 text-xs text-muted-foreground">
                {(['hero.trust.1', 'hero.trust.2', 'hero.trust.3'] as TranslationKey[]).map((key) => (
                  <span key={key} className="inline-flex items-center gap-1.5">
                    <CheckCircle2 className="size-3.5 text-success-strong" aria-hidden="true" />
                    {t(key)}
                  </span>
                ))}
              </div>
            </div>

            {/* Live Decision Preview Card */}
            <div className="rounded-2xl border border-border bg-background p-5 shadow-sm">
              <div className="mb-4 flex items-center justify-between gap-2 border-b border-border pb-3">
                <div className="flex flex-col">
                  <span className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                    {t('hero.preview.title')}
                  </span>
                  <span className="text-sm font-semibold text-foreground">{demo.productName}</span>
                </div>
                <Pill tone="success">
                  <span className="size-1.5 rounded-full bg-success" aria-hidden="true" />
                  {t('hero.preview.live')}
                </Pill>
              </div>

              <div className="flex flex-col gap-3">
                <div className="rounded-xl border border-border bg-card p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs text-muted-foreground">{t('hero.preview.hero')}</span>
                    <Pill>{demo.hero.endingLabel}</Pill>
                  </div>
                  <p className="mt-1 text-2xl font-semibold tracking-tight text-foreground tabular-nums">
                    {money(demo.hero.price, 'USD')}
                  </p>
                  <p className="mt-1 text-xs text-warning-strong tabular-nums">
                    {t('hero.preview.heroNote', { net: money(demo.hero.singleUnitNetProfit, 'USD', { signed: true }) })}
                  </p>
                </div>

                <div className="rounded-xl border border-success/40 bg-success-soft/50 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-success-strong">{t('hero.preview.bundle')}</span>
                    <Pill tone="success">{t('badge.mandatory')}</Pill>
                  </div>
                  <div className="mt-1 flex items-baseline justify-between gap-2">
                    <p className="text-2xl font-semibold tracking-tight text-foreground tabular-nums">
                      {money(demo.bundle.price, 'USD')}
                    </p>
                    <span className="text-xs font-medium text-foreground">{demo.bundle.title}</span>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground tabular-nums">
                    {t('hero.preview.bundleNote', {
                      units: demo.bundle.units,
                      each: money(demo.bundle.price / demo.bundle.units, 'USD'),
                      margin: pct(baseScenario.netMargin),
                    })}
                  </p>
                </div>

                <div className="rounded-xl border border-border bg-card p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs text-muted-foreground">{t('hero.preview.ceiling')}</span>
                    <Pill tone="warning">{demo.promo.launchTactic}</Pill>
                  </div>
                  <p className="mt-1 text-2xl font-semibold tracking-tight text-foreground tabular-nums">
                    {demo.promo.maxDiscountPct}%
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">{t('hero.preview.ceilingNote')}</p>
                </div>
              </div>

              <p className="mt-4 text-center text-[11px] text-muted-foreground">{t('hero.preview.footer')}</p>
            </div>
          </div>
        </section>

        {/* Problem Strip */}
        <section id="problem" className="mx-auto max-w-6xl px-4 py-16 lg:px-6 lg:py-20">
          <div className="max-w-2xl">
            <span className="text-xs font-semibold tracking-wide text-success-strong uppercase">
              {t('problem.eyebrow')}
            </span>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight text-foreground sm:text-3xl text-balance">
              {t('problem.title')}
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground sm:text-base">{t('problem.sub')}</p>
          </div>

          <div className="mt-10 grid gap-5 md:grid-cols-3">
            {[
              {
                icon: AlertTriangle,
                tone: 'warning' as const,
                title: t('problem.1.title'),
                desc: t('problem.1.desc'),
                example: t('problem.1.example', {
                  net: money(demo.hero.singleUnitNetProfit, 'USD', { signed: true }),
                }),
              },
              {
                icon: Percent,
                tone: 'danger' as const,
                title: t('problem.2.title'),
                desc: t('problem.2.desc'),
                example: t('problem.2.example', { roas: roas(promoScenario.breakEvenRoas) }),
              },
              {
                icon: TrendingDown,
                tone: 'success' as const,
                title: t('problem.3.title'),
                desc: t('problem.3.desc'),
                example: t('problem.3.example'),
              },
            ].map((item) => {
              const Icon = item.icon
              return (
                <article key={item.title} className="flex flex-col justify-between gap-4 rounded-xl border border-border bg-card p-6">
                  <div className="flex flex-col gap-3">
                    <span className="flex size-9 items-center justify-center rounded-lg border border-border bg-muted text-foreground">
                      <Icon className="size-4" aria-hidden="true" />
                    </span>
                    <h3 className="text-base font-semibold text-foreground">{item.title}</h3>
                    <p className="text-sm leading-relaxed text-muted-foreground">{item.desc}</p>
                  </div>
                  <div className="border-t border-border pt-3">
                    <Pill tone={item.tone} className="h-auto py-1 whitespace-normal">
                      {t('problem.example')}: {item.example}
                    </Pill>
                  </div>
                </article>
              )
            })}
          </div>
        </section>

        {/* Interactive 6-Stage Hybrid Architecture */}
        <section id="architecture" className="border-y border-border bg-card">
          <div className="mx-auto max-w-6xl px-4 py-16 lg:px-6 lg:py-20">
            <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
              <div className="max-w-2xl">
                <span className="text-xs font-semibold tracking-wide text-success-strong uppercase">
                  {t('arch.eyebrow')}
                </span>
                <h2 className="mt-2 text-2xl font-semibold tracking-tight text-foreground sm:text-3xl text-balance">
                  {t('arch.title')}
                </h2>
                <p className="mt-2 text-sm text-muted-foreground sm:text-base">{t('arch.sub')}</p>
              </div>
              <div className="flex flex-wrap items-center gap-3 text-xs">
                <Pill tone="success">
                  <Cpu className="size-3" aria-hidden="true" />
                  {t('arch.legend.code')}
                </Pill>
                <Pill>
                  <Sparkles className="size-3" aria-hidden="true" />
                  {t('arch.legend.agent')}
                </Pill>
              </div>
            </div>

            <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
              {ARCH_STAGES.map((stage) => {
                const Icon = stage.icon
                const active = stage.id === activeStage.id
                return (
                  <button
                    key={stage.id}
                    type="button"
                    onClick={() => setSelectedStage(stage.id)}
                    className={cn(
                      'flex flex-col gap-3 rounded-xl border p-4 text-start transition-all outline-none focus-visible:ring-2 focus-visible:ring-ring/50',
                      active
                        ? 'border-primary bg-primary/[0.03] shadow-sm ring-1 ring-primary/20'
                        : 'border-border bg-background hover:bg-muted/50',
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex size-7 items-center justify-center rounded-md border border-border bg-card text-foreground">
                        <Icon className="size-3.5" aria-hidden="true" />
                      </span>
                      <Pill tone={stage.isCode ? 'success' : 'neutral'}>
                        {stage.isCode ? t('arch.code', { n: stage.codeNumber ?? 1 }) : t('arch.agent')}
                      </Pill>
                    </div>
                    <div className="flex flex-col gap-1">
                      <span className="text-[11px] font-medium text-muted-foreground tabular-nums">
                        {t('stepper.stage', { n: stage.id })}
                      </span>
                      <span className="text-xs font-semibold leading-snug text-foreground">{t(stage.titleKey)}</span>
                    </div>
                  </button>
                )
              })}
            </div>

            {/* Stage Inspector + Zero Hallucinated Math */}
            <div className="mt-5 grid gap-5 lg:grid-cols-[1.2fr_0.8fr]">
              <div className="flex flex-col justify-between gap-4 rounded-xl border border-border bg-background p-5">
                <div className="flex flex-col gap-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-base font-semibold text-foreground">
                      {t('stepper.stage', { n: activeStage.id })} · {t(activeStage.titleKey)}
                    </h3>
                    <Pill tone={activeStage.isCode ? 'success' : 'neutral'}>
                      {activeStage.isCode ? t('arch.legend.code') : t('arch.legend.agent')}
                    </Pill>
                  </div>
                  <p className="text-sm leading-relaxed text-muted-foreground">{t(activeStage.descKey)}</p>
                </div>

                <dl className="grid gap-3 border-t border-border pt-4 text-xs sm:grid-cols-2">
                  <div className="flex flex-col gap-1">
                    <dt className="font-medium text-muted-foreground">{t('arch.input')}</dt>
                    <dd className="font-semibold text-foreground">{t(activeStage.inKey)}</dd>
                  </div>
                  <div className="flex flex-col gap-1">
                    <dt className="font-medium text-muted-foreground">{t('arch.output')}</dt>
                    <dd className="font-semibold text-foreground">{t(activeStage.outKey)}</dd>
                  </div>
                </dl>

                <div className="flex items-center gap-2 rounded-lg border border-warning/30 bg-warning-soft px-3 py-2 text-xs font-medium text-warning-strong">
                  <RefreshCw className="size-3.5 shrink-0" aria-hidden="true" />
                  {t('arch.loop')}
                </div>
              </div>

              <div className="flex flex-col justify-between gap-4 rounded-xl border border-success/30 bg-success-soft/60 p-5">
                <div className="flex flex-col gap-2">
                  <span className="flex size-9 items-center justify-center rounded-lg bg-success text-white">
                    <ShieldCheck className="size-5" aria-hidden="true" />
                  </span>
                  <h3 className="text-base font-semibold text-foreground">{t('arch.zero.title')}</h3>
                  <p className="text-sm leading-relaxed text-muted-foreground">{t('arch.zero.desc')}</p>
                </div>
                <Link
                  href="/dashboard"
                  className="inline-flex h-9 w-fit items-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
                >
                  {t('nav.launch')}
                  <ArrowIcon className="size-3.5" aria-hidden="true" />
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* Final CTA Banner */}
        <section className="mx-auto max-w-6xl px-4 py-16 lg:px-6 lg:py-20">
          <div className="flex flex-col items-start justify-between gap-6 rounded-2xl bg-primary px-6 py-10 text-primary-foreground sm:px-10 md:flex-row md:items-center">
            <div className="max-w-xl">
              <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">{t('cta.title')}</h2>
              <p className="mt-2 text-sm leading-relaxed text-primary-foreground/80 sm:text-base">{t('cta.desc')}</p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <Link
                href="/dashboard"
                className="inline-flex h-10 items-center gap-2 rounded-lg bg-card px-5 text-sm font-medium text-foreground transition-colors hover:bg-card/90"
              >
                {t('cta.primary')}
                <ArrowIcon className="size-4" aria-hidden="true" />
              </Link>
              <Link
                href="/dashboard?preset=nile-roast"
                className="inline-flex h-10 items-center gap-2 rounded-lg border border-primary-foreground/25 px-4 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary-foreground/10"
              >
                {t('cta.secondary')}
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-border bg-card">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-4 py-6 text-xs text-muted-foreground sm:flex-row lg:px-6">
          <div className="flex items-center gap-2">
            <Scale className="size-4 text-foreground" aria-hidden="true" />
            <span className="font-semibold text-foreground">{t('brand.name')}</span>
            <span>· {t('footer.tagline')}</span>
          </div>
          <span>{t('footer.rights')}</span>
        </div>
      </footer>
    </div>
  )
}
