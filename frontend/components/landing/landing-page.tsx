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
  ShieldCheck,
  Sparkles,
  TrendingDown,
} from 'lucide-react'
import { ContourLines } from '@/components/brand/contour-lines'
import { MarginJudgeLogo, MarginJudgeMark } from '@/components/brand/marginjudge-logo'
import { LanguageToggle } from '@/components/language-toggle'
import { PricingSection } from '@/components/pricing/pricing-section'
import { Pill } from '@/components/dashboard/primitives'
import { getUserInitials, useAuth } from '@/lib/auth/auth-context'
import { useCurrency } from '@/lib/currency-context'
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
  const { currency } = useCurrency()
  const { user, isHydrated } = useAuth()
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
            className="flex items-center rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
          >
            <MarginJudgeLogo locale={lang} size={32} tagline={false} />
          </Link>

          <nav aria-label={t('nav.primary')} className="hidden items-center gap-6 text-sm text-muted-foreground md:flex">
            <a href="#problem" className="transition-colors hover:text-foreground">
              {t('nav.how')}
            </a>
            <a href="#architecture" className="transition-colors hover:text-foreground">
              {t('nav.arch')}
            </a>
            <Link href="/pricing" className="transition-colors hover:text-foreground">
              {t('nav.pricing')}
            </Link>
            <Link href="/dashboard?preset=nile-roast" className="transition-colors hover:text-foreground">
              {t('nav.demo')}
            </Link>
          </nav>

          <div className="flex items-center gap-2">
            <LanguageToggle />
            {isHydrated && user ? (
              <Link
                href="/dashboard"
                className="inline-flex h-8 items-center gap-2 rounded-lg bg-primary px-3 text-sm font-medium whitespace-nowrap text-primary-foreground transition-colors hover:bg-obsidian-hover"
              >
                <span className="flex size-5 items-center justify-center rounded-full bg-white/15 text-[10px] font-bold">
                  {getUserInitials(user.name)}
                </span>
                <span>{t('nav.launch')}</span>
                <ArrowIcon className="size-3.5" aria-hidden="true" />
              </Link>
            ) : (
              <>
                <Link
                  href="/login"
                  className="inline-flex h-8 items-center rounded-lg border border-border bg-card px-3 text-sm font-medium whitespace-nowrap text-foreground transition-colors hover:bg-muted"
                >
                  {t('auth.signIn')}
                </Link>
                <Link
                  href="/signup"
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-primary px-3.5 text-sm font-medium whitespace-nowrap text-primary-foreground transition-colors hover:bg-obsidian-hover"
                >
                  {t('auth.getStarted')}
                  <ArrowIcon className="size-3.5" aria-hidden="true" />
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1 bg-canvas">
        {/* Hero Section */}
        <section className="relative overflow-hidden border-b border-hairline bg-surface">
          <ContourLines lines={10} seed={1.6} accent glow={false} className="text-obsidian/[0.045]" />
          <div className="relative mx-auto grid max-w-6xl items-center gap-10 px-4 py-16 lg:grid-cols-[1.1fr_0.9fr] lg:px-6 lg:py-24">
            <div className="flex flex-col gap-6">
              <Pill tone="ai" className="w-fit h-6 px-2.5 text-xs">
                <Sparkles className="size-3" aria-hidden="true" />
                {t('hero.badge')}
              </Pill>

              <h1 className="text-4xl font-extrabold tracking-tight text-obsidian text-balance sm:text-5xl lg:leading-[1.12]">
                {t('hero.title')}
              </h1>

              <p className="max-w-xl text-base leading-relaxed text-slate-ink text-pretty sm:text-lg">
                {t('hero.subtitle')}
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link
                  href="/dashboard"
                  className="inline-flex h-11 items-center gap-2 rounded-lg bg-obsidian px-5 text-sm font-bold text-white shadow-elev-sm transition-colors hover:bg-obsidian-hover"
                >
                  {t('hero.cta.primary')}
                  <ArrowIcon className="size-4" aria-hidden="true" />
                </Link>
                <Link
                  href="/dashboard?preset=nile-roast"
                  className="inline-flex h-11 items-center gap-2 rounded-lg border border-hairline bg-surface px-5 text-sm font-semibold text-obsidian shadow-elev-sm transition-colors hover:bg-mist"
                >
                  {t('hero.cta.demo')}
                </Link>
              </div>

              <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-2 text-xs font-medium text-slate-ink">
                {(['hero.trust.1', 'hero.trust.2', 'hero.trust.3'] as TranslationKey[]).map((key) => (
                  <span key={key} className="inline-flex items-center gap-1.5">
                    <CheckCircle2 className="size-3.5 text-margin" aria-hidden="true" />
                    {t(key)}
                  </span>
                ))}
              </div>
            </div>

            {/* Live Decision Preview Card (Obsidian Showcase Shell) */}
            <div className="relative overflow-hidden rounded-2xl bg-obsidian p-5 text-white shadow-elev-lg">
              <ContourLines lines={9} seed={0.6} accent className="text-white/10" />
              <div className="relative mb-4 flex items-center justify-between gap-2 border-b border-white/15 pb-3">
                <div className="flex flex-col">
                  <span className="text-[11px] font-semibold tracking-wide text-white/70 uppercase">
                    {t('hero.preview.title')}
                  </span>
                  <span className="text-sm font-bold text-white">
                    <bdi>{demo.productName}</bdi>
                  </span>
                </div>
                <span className="inline-flex h-6 items-center gap-1.5 rounded-full bg-margin/25 px-2.5 text-[11px] font-bold text-margin-glow ring-1 ring-margin-glow/30">
                  <span className="size-1.5 rounded-full bg-margin-glow" aria-hidden="true" />
                  {t('hero.preview.live')}
                </span>
              </div>

              <div className="relative flex flex-col gap-3">
                <div className="rounded-xl border border-hairline bg-surface p-4 text-obsidian shadow-elev-sm">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-slate-ink">{t('hero.preview.hero')}</span>
                    <Pill>{demo.hero.endingLabel}</Pill>
                  </div>
                  <p className="num mt-1 text-2xl font-extrabold tracking-tight text-obsidian">
                    {money(demo.hero.price, currency)}
                  </p>
                  <p className="mt-1 text-xs font-medium text-risk-ink">
                    {t('hero.preview.heroNote', { net: money(demo.hero.singleUnitNetProfit, currency, { signed: true }) })}
                  </p>
                </div>

                <div className="rounded-xl border border-margin bg-margin p-4 text-white shadow-elev">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-white/90">{t('hero.preview.bundle')}</span>
                    <span className="inline-flex h-5 items-center rounded-full bg-obsidian px-2 text-[10px] font-bold text-white">
                      {t('badge.mandatory')}
                    </span>
                  </div>
                  <div className="mt-1 flex items-baseline justify-between gap-2">
                    <p className="num text-2xl font-extrabold tracking-tight text-white">
                      {money(demo.bundle.price, currency)}
                    </p>
                    <span className="text-xs font-semibold text-white/95">
                      <bdi>{demo.bundle.title}</bdi>
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-white/85 tabular-nums">
                    {t('hero.preview.bundleNote', {
                      units: demo.bundle.units,
                      each: money(demo.bundle.price / demo.bundle.units, currency),
                      margin: pct(baseScenario.netMargin),
                    })}
                  </p>
                </div>

                <div className="rounded-xl border border-hairline bg-surface p-4 text-obsidian shadow-elev-sm">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-slate-ink">{t('hero.preview.ceiling')}</span>
                    <Pill tone="warning">{demo.promo.launchTactic}</Pill>
                  </div>
                  <p className="num mt-1 text-2xl font-extrabold tracking-tight text-obsidian">
                    {Math.round(demo.promo.maxDiscountPct * 100)}%
                  </p>
                  <p className="mt-1 text-xs text-slate-ink">{t('hero.preview.ceilingNote')}</p>
                </div>
              </div>

              <p className="relative mt-4 text-center text-[11px] text-white/65">{t('hero.preview.footer')}</p>
            </div>
          </div>
        </section>

        {/* Problem Strip */}
        <section id="problem" className="mx-auto max-w-6xl px-4 py-16 lg:px-6 lg:py-20">
          <div className="max-w-2xl">
            <span className="text-xs font-bold tracking-wide text-ai uppercase">
              {t('problem.eyebrow')}
            </span>
            <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-obsidian sm:text-3xl text-balance">
              {t('problem.title')}
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-ink sm:text-base">{t('problem.sub')}</p>
          </div>

          <div className="mt-10 grid gap-5 md:grid-cols-3">
            {[
              {
                icon: AlertTriangle,
                tone: 'warning' as const,
                title: t('problem.1.title'),
                desc: t('problem.1.desc'),
                example: t('problem.1.example', {
                  net: money(demo.hero.singleUnitNetProfit, currency, { signed: true }),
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
                <article
                  key={item.title}
                  className="flex flex-col justify-between gap-4 rounded-2xl border border-hairline bg-surface p-6 shadow-elev"
                >
                  <div className="flex flex-col gap-3">
                    <span className="flex size-10 items-center justify-center rounded-xl border border-hairline bg-mist text-obsidian shadow-elev-sm">
                      <Icon className="size-4" aria-hidden="true" />
                    </span>
                    <h3 className="text-base font-bold text-obsidian">{item.title}</h3>
                    <p className="text-sm leading-relaxed text-slate-ink">{item.desc}</p>
                  </div>
                  <div className="border-t border-hairline pt-3">
                    <Pill tone={item.tone} className="h-auto rounded-lg py-1 whitespace-normal">
                      {t('problem.example')}: {item.example}
                    </Pill>
                  </div>
                </article>
              )
            })}
          </div>
        </section>

        {/* Interactive 6-Stage Hybrid Architecture */}
        <section id="architecture" className="border-y border-hairline bg-mist/60">
          <div className="mx-auto max-w-6xl px-4 py-16 lg:px-6 lg:py-20">
            <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
              <div className="max-w-2xl">
                <span className="text-xs font-bold tracking-wide text-margin-ink uppercase">
                  {t('arch.eyebrow')}
                </span>
                <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-obsidian sm:text-3xl text-balance">
                  {t('arch.title')}
                </h2>
                <p className="mt-2 text-sm text-slate-ink sm:text-base">{t('arch.sub')}</p>
              </div>
              <div className="flex flex-wrap items-center gap-3 text-xs">
                <Pill tone="success">
                  <Cpu className="size-3" aria-hidden="true" />
                  {t('arch.legend.code')}
                </Pill>
                <Pill tone="ai">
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
                      'flex flex-col gap-3 rounded-2xl border p-4 text-start transition-all outline-none focus-visible:ring-2 focus-visible:ring-ai/40',
                      active
                        ? 'border-ai bg-surface shadow-elev ring-2 ring-ai/20'
                        : 'border-hairline bg-surface/80 hover:bg-surface hover:shadow-elev-sm',
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={cn(
                          'flex size-7 items-center justify-center rounded-lg border',
                          stage.isCode
                            ? 'border-margin/25 bg-margin-soft text-margin-ink'
                            : 'border-ai/25 bg-ai-soft text-ai',
                        )}
                      >
                        <Icon className="size-3.5" aria-hidden="true" />
                      </span>
                      <Pill tone={stage.isCode ? 'success' : 'ai'}>
                        {stage.isCode ? t('arch.code', { n: stage.codeNumber ?? 1 }) : t('arch.agent')}
                      </Pill>
                    </div>
                    <div className="flex flex-col gap-1">
                      <span className="text-[11px] font-semibold text-slate-ink tabular-nums">
                        {t('stepper.stage', { n: stage.id })}
                      </span>
                      <span className="text-xs font-bold leading-snug text-obsidian">{t(stage.titleKey)}</span>
                    </div>
                  </button>
                )
              })}
            </div>

            {/* Stage Inspector + Zero Hallucinated Math */}
            <div className="mt-5 grid gap-5 lg:grid-cols-[1.2fr_0.8fr]">
              <div className="flex flex-col justify-between gap-4 rounded-2xl border border-hairline bg-surface p-6 shadow-elev">
                <div className="flex flex-col gap-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-base font-bold text-obsidian">
                      {t('stepper.stage', { n: activeStage.id })} · {t(activeStage.titleKey)}
                    </h3>
                    <Pill tone={activeStage.isCode ? 'success' : 'ai'}>
                      {activeStage.isCode ? t('arch.legend.code') : t('arch.legend.agent')}
                    </Pill>
                  </div>
                  <p className="text-sm leading-relaxed text-slate-ink">{t(activeStage.descKey)}</p>
                </div>

                <dl className="grid gap-3 border-t border-hairline pt-4 text-xs sm:grid-cols-2">
                  <div className="flex flex-col gap-1">
                    <dt className="font-semibold text-slate-ink">{t('arch.input')}</dt>
                    <dd className="font-bold text-obsidian">{t(activeStage.inKey)}</dd>
                  </div>
                  <div className="flex flex-col gap-1">
                    <dt className="font-semibold text-slate-ink">{t('arch.output')}</dt>
                    <dd className="font-bold text-obsidian">{t(activeStage.outKey)}</dd>
                  </div>
                </dl>

                <div className="flex items-center gap-2 rounded-xl border border-risk/30 bg-risk-soft px-3.5 py-2.5 text-xs font-semibold text-risk-ink">
                  <RefreshCw className="size-3.5 shrink-0 text-risk" aria-hidden="true" />
                  {t('arch.loop')}
                </div>
              </div>

              <div className="flex flex-col justify-between gap-4 rounded-2xl border border-margin/35 bg-margin-soft/75 p-6 shadow-elev">
                <div className="flex flex-col gap-2">
                  <span className="flex size-10 items-center justify-center rounded-xl bg-margin text-white shadow-elev-sm">
                    <ShieldCheck className="size-5" aria-hidden="true" />
                  </span>
                  <h3 className="text-base font-bold text-obsidian">{t('arch.zero.title')}</h3>
                  <p className="text-sm leading-relaxed text-slate-ink">{t('arch.zero.desc')}</p>
                </div>
                <Link
                  href="/dashboard"
                  className="inline-flex h-10 w-fit items-center gap-2 rounded-lg bg-obsidian px-4 text-sm font-bold text-white shadow-elev-sm transition-colors hover:bg-obsidian-hover"
                >
                  {t('nav.launch')}
                  <ArrowIcon className="size-3.5" aria-hidden="true" />
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* Pricing & Usage Plans */}
        <PricingSection id="pricing" />

        {/* Final CTA Banner */}
        <section className="mx-auto max-w-6xl px-4 py-16 lg:px-6 lg:py-20">
          <div className="relative flex flex-col items-start justify-between gap-6 overflow-hidden rounded-2xl bg-obsidian px-6 py-10 text-primary-foreground shadow-elev-lg sm:px-10 md:flex-row md:items-center">
            <ContourLines lines={9} seed={2.4} accent className="text-white/10" />
            <div className="relative max-w-xl">
              <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">{t('cta.title')}</h2>
              <p className="mt-2 text-sm leading-relaxed text-primary-foreground/80 sm:text-base">{t('cta.desc')}</p>
            </div>
            <div className="relative flex flex-wrap items-center gap-3">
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
            <MarginJudgeMark size={20} />
            <span className="font-semibold text-foreground">{t('brand.name')}</span>
            <span>· {t('footer.tagline')}</span>
          </div>
          <span>{t('footer.rights')}</span>
        </div>
      </footer>
    </div>
  )
}
