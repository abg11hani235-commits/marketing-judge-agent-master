'use client'

import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { Globe2, Radio, ShieldCheck, TriangleAlert } from 'lucide-react'
import { ContourLines } from '@/components/brand/contour-lines'
import { isBackendConnected, streamAnalysis } from '@/lib/api'
import { useCurrency } from '@/lib/currency-context'
import { useI18n } from '@/lib/i18n/provider'
import { PRESETS } from '@/lib/presets'
import { runPricingEngine } from '@/lib/pricing-engine'
import type { AnalysisResult, Currency, Language, ProductInput, StageState } from '@/lib/types'
import { AgentStepper, STAGES } from './agent-stepper'
import { DecisionCards } from './decision-cards'
import { InputPanel } from './input-panel'
import { PriceCorridorChart } from './price-corridor-chart'
import { SiteHeader } from './site-header'
import { RecoveryPlanCard, TrapBanner } from './status-callouts'
import { StrategicReport } from './strategic-report'
import { StressTestChart } from './stress-test-chart'
import { WhatIfSimulator } from './what-if-simulator'

const pendingStages = (): StageState[] => STAGES.map((s) => ({ id: s.id, status: 'pending', trace: [] }))

function resolvePreset(param: string | null) {
  if (!param) return PRESETS[0]
  const normalized = param.toLowerCase()
  return (
    PRESETS.find((p) => p.id === normalized) ??
    PRESETS.find((p) => normalized.includes('coffee') && p.id.includes('nile')) ??
    PRESETS.find((p) => normalized.includes('lumina') && p.id.includes('lumina')) ??
    PRESETS.find((p) => normalized.includes('aether') && p.id.includes('aether')) ??
    PRESETS.find((p) => normalized.includes('oasis') && p.id.includes('oasis')) ??
    PRESETS[0]
  )
}

function buildInitial(presetInput: ProductInput, language: Language) {
  const { result, traces } = runPricingEngine(presetInput, language)
  const stages: StageState[] = traces.map((tr) => ({ id: tr.stage, status: tr.status, trace: tr.lines }))
  return { result, stages }
}

export function Dashboard() {
  const { lang, t, money, pct } = useI18n()
  const { currency, setCurrency } = useCurrency()
  const searchParams = useSearchParams()
  const initialPreset = resolvePreset(searchParams.get('preset'))

  const [initial] = useState(() => buildInitial(initialPreset.input, 'en'))
  const [presetId, setPresetId] = useState<string | null>(initialPreset.id)
  const [formKey, setFormKey] = useState(0)
  const [input, setInput] = useState<ProductInput>(initialPreset.input)
  const [result, setResult] = useState<AnalysisResult>(initial.result)
  const [stages, setStages] = useState<StageState[]>(initial.stages)
  const [running, setRunning] = useState(false)
  const [traceOpen, setTraceOpen] = useState(false)
  const [collapsed, setCollapsed] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const abortRef = useRef<AbortController | null>(null)
  const lastLangRef = useRef<Language>('en')
  const hasLiveBackendResultRef = useRef(false)

  // Re-localize the initial deterministic preview whenever language changes (including initial RTL hydration).
  useEffect(() => {
    if (lastLangRef.current === lang) return
    lastLangRef.current = lang
    if (!running && (!isBackendConnected || !hasLiveBackendResultRef.current)) {
      const { result: nextResult, traces } = runPricingEngine(input, lang)
      setResult(nextResult)
      setStages(traces.map((tr) => ({ id: tr.stage, status: tr.status, trace: tr.lines })))
    }
  }, [lang, input, running])

  async function runAudit(target: ProductInput, activeLang: Language = lang) {
    abortRef.current?.abort()
    const controller = new AbortController()
    abortRef.current = controller
    setStages(pendingStages())
    setRunning(true)
    setError(null)
    try {
      await streamAnalysis(
        target,
        activeLang,
        (event) => {
          if (event.type === 'stage') {
            setStages((prev) =>
              prev.map((s) =>
                s.id === event.stage
                  ? { ...s, status: event.status, trace: event.trace ? [...s.trace, event.trace] : s.trace }
                  : s,
              ),
            )
          } else if (event.type === 'result') {
            if (isBackendConnected) hasLiveBackendResultRef.current = true
            setResult(event.result)
          } else {
            setError(event.message)
          }
        },
        controller.signal,
      )
      setTraceOpen(false)
    } catch (err) {
      if ((err as Error).name !== 'AbortError') setError((err as Error).message)
    } finally {
      if (abortRef.current === controller) setRunning(false)
    }
  }

  function loadPreset(id: string) {
    const preset = PRESETS.find((p) => p.id === id)
    if (!preset) return
    setPresetId(id)
    setInput(preset.input)
    setFormKey((k) => k + 1)
    runAudit(preset.input, lang)
  }

  function changeCurrency(c: Currency) {
    setCurrency(c)
    setFormKey((k) => k + 1)
  }

  function patchInput(patch: Partial<ProductInput>) {
    setInput((prev) => ({ ...prev, ...patch }))
    setPresetId(null)
    if (patch.competitors && patch.competitors.some((c) => c.id.startsWith('d'))) setFormKey((k) => k + 1)
  }

  const completedStages = stages.filter((s) => s.status !== 'pending' && s.status !== 'running').length
  const baseScenario = result.scenarios.find((s) => s.id === 'base') ?? result.scenarios[0]
  const weakestScenario = result.scenarios.reduce(
    (minSc, sc) => (sc.netMargin < minSc.netMargin ? sc : minSc),
    result.scenarios[0],
  )
  const headlinePrice = result.singleUnitTrap ? result.bundle.price : result.hero.price

  return (
    <div className="flex min-h-dvh flex-col bg-canvas">
      <SiteHeader
        activePresetId={presetId}
        onPreset={loadPreset}
        currency={currency}
        onCurrency={changeCurrency}
        disabled={running}
      />
      <div className="flex flex-1 flex-col lg:flex-row">
        <InputPanel
          key={formKey}
          input={input}
          onChange={patchInput}
          onRun={() => runAudit(input, lang)}
          running={running}
          currency={currency}
          collapsed={collapsed}
          onToggleCollapsed={() => setCollapsed((c) => !c)}
        />

        <main className="flex min-w-0 flex-1 flex-col gap-5 px-4 py-5 lg:px-6 lg:py-6">
          {/* Deep Obsidian Navy Executive Hero Banner */}
          <section
            aria-labelledby="dashboard-hero-title"
            className="relative overflow-hidden rounded-2xl bg-obsidian p-6 text-white shadow-elev-lg sm:p-8"
          >
            <ContourLines lines={11} seed={0.8} accent className="text-white/10" />

            <div className="relative flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
              <div className="flex max-w-2xl flex-col gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-md bg-ai/25 px-2.5 py-1 text-xs font-bold text-white ring-1 ring-ai-glow/40">
                    <ShieldCheck className="size-3.5 text-ai-glow" aria-hidden="true" />
                    {running
                      ? t('dash.hero.agentsRunning', { done: completedStages, total: STAGES.length })
                      : t('dash.hero.agentsDone', { done: completedStages, total: STAGES.length })}
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-md bg-white/10 px-2.5 py-1 text-xs font-semibold text-white/90 ring-1 ring-white/15">
                    <Radio
                      className={isBackendConnected ? 'size-3 text-margin-glow' : 'size-3 text-white/70'}
                      aria-hidden="true"
                    />
                    {isBackendConnected ? t('dash.backend') : t('dash.local')}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-md bg-white/10 px-2.5 py-1 text-xs font-semibold text-white/90 ring-1 ring-white/15">
                    <Globe2 className="size-3 text-white/70" aria-hidden="true" />
                    <span className="num">{currency}</span>
                  </span>
                </div>

                <div className="flex flex-col gap-1">
                  <p className="text-xs font-semibold tracking-wide text-white/70 uppercase">
                    {t('dash.hero.eyebrow')}
                  </p>
                  <h1
                    id="dashboard-hero-title"
                    className="text-balance text-2xl font-extrabold tracking-tight text-white sm:text-4xl"
                  >
                    <bdi>{result.productName}</bdi>
                  </h1>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 text-sm leading-relaxed text-white/85">
                  {result.isViable ? (
                    <>
                      <span className="inline-flex items-center rounded-md bg-margin px-2.5 py-1 text-xs font-extrabold text-white shadow-elev-sm">
                        {t('dash.hero.verdictLaunch', { price: money(headlinePrice, currency) })}
                      </span>
                      <span>
                        {t('dash.hero.marginNote', {
                          margin: baseScenario ? pct(baseScenario.netMargin) : '—',
                        })}
                      </span>
                    </>
                  ) : (
                    <>
                      <span className="inline-flex items-center gap-1.5 rounded-md bg-loss px-2.5 py-1 text-xs font-extrabold text-white shadow-elev-sm">
                        <TriangleAlert className="size-3.5" aria-hidden="true" />
                        {t('dash.hero.verdictRecovery')}
                      </span>
                      <span>{t('dash.hero.recoveryNote')}</span>
                    </>
                  )}
                </div>
              </div>

              <dl className="grid shrink-0 grid-cols-2 gap-3">
                <div className="rounded-xl bg-white/10 px-4 py-3.5 ring-1 ring-white/15 backdrop-blur-xs">
                  <dt className="text-[11px] font-semibold text-white/75">{t('dash.hero.baseMargin')}</dt>
                  <dd className="num mt-1 text-2xl font-extrabold text-white sm:text-3xl">
                    {baseScenario ? pct(baseScenario.netMargin) : '—'}
                  </dd>
                </div>
                <div className="rounded-xl bg-surface px-4 py-3.5 text-obsidian shadow-elev-sm">
                  <dt className="text-[11px] font-semibold text-slate-ink">{t('dash.hero.floorMargin')}</dt>
                  <dd
                    className={
                      weakestScenario && weakestScenario.netMargin < 0.05
                        ? 'num mt-1 text-2xl font-extrabold text-loss sm:text-3xl'
                        : weakestScenario && weakestScenario.netMargin < 0.12
                          ? 'num mt-1 text-2xl font-extrabold text-risk-ink sm:text-3xl'
                          : 'num mt-1 text-2xl font-extrabold text-margin-ink sm:text-3xl'
                    }
                  >
                    {weakestScenario ? pct(weakestScenario.netMargin) : '—'}
                  </dd>
                </div>
              </dl>
            </div>
          </section>

          <AgentStepper
            stages={stages}
            running={running}
            open={traceOpen}
            onOpenChange={setTraceOpen}
            judgeNote={result.judge.note}
            revisionLoops={running ? 0 : result.judge.revisionLoops}
            bundleTitle={result.bundle.title}
          />

          {error && (
            <p role="alert" className="rounded-xl border border-loss/30 bg-loss-soft px-4 py-3 text-sm font-medium text-loss shadow-elev-sm">
              {t('dash.error', { message: error })}
            </p>
          )}

          <div
            className={running ? 'pointer-events-none flex flex-col gap-5 opacity-50 transition-opacity' : 'flex flex-col gap-5 transition-opacity'}
            aria-busy={running}
          >
            {!result.isViable && <RecoveryPlanCard result={result} currency={currency} />}
            {result.isViable && result.singleUnitTrap && <TrapBanner result={result} currency={currency} />}
            <DecisionCards result={result} currency={currency} />
            <div className="grid gap-5 xl:grid-cols-2">
              <PriceCorridorChart result={result} currency={currency} />
              <StressTestChart result={result} currency={currency} />
            </div>
            <WhatIfSimulator key={result.id} result={result} currency={currency} />
            <StrategicReport key={`report-${result.id}`} result={result} />
          </div>
        </main>
      </div>
    </div>
  )
}
