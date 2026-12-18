'use client'

import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { isBackendConnected, streamAnalysis } from '@/lib/api'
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
    PRESETS[0]
  )
}

function buildInitial(preset: (typeof PRESETS)[number], language: Language) {
  const { result, traces } = runPricingEngine(preset.input, language)
  const stages: StageState[] = traces.map((tr) => ({ id: tr.stage, status: tr.status, trace: tr.lines }))
  return { result, stages }
}

export function Dashboard() {
  const { lang, t } = useI18n()
  const searchParams = useSearchParams()
  const initialPreset = resolvePreset(searchParams.get('preset'))

  const [initial] = useState(() => buildInitial(initialPreset, 'en'))
  const [presetId, setPresetId] = useState<string | null>(initialPreset.id)
  const [formKey, setFormKey] = useState(0)
  const [input, setInput] = useState<ProductInput>(initialPreset.input)
  const [result, setResult] = useState<AnalysisResult>(initial.result)
  const [stages, setStages] = useState<StageState[]>(initial.stages)
  const [running, setRunning] = useState(false)
  const [traceOpen, setTraceOpen] = useState(false)
  const [currency, setCurrency] = useState<Currency>('USD')
  const [collapsed, setCollapsed] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const abortRef = useRef<AbortController | null>(null)
  const lastLangRef = useRef<Language>('en')

  useEffect(() => {
    if (lastLangRef.current === lang) return
    lastLangRef.current = lang
    if (!isBackendConnected && !running) {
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

  return (
    <div className="flex min-h-dvh flex-col">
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
          <div className="flex flex-col gap-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-semibold tracking-tight text-foreground text-balance">{result.productName}</h1>
              <span className="text-xs text-muted-foreground">{t('dash.report')}</span>
            </div>
            <p className="text-xs text-muted-foreground">
              {isBackendConnected ? t('dash.backend') : t('dash.local')} · {t('dash.values', { currency })}
            </p>
          </div>

          <AgentStepper
            stages={stages}
            running={running}
            open={traceOpen}
            onOpenChange={setTraceOpen}
            judgeNote={result.judge.note}
            revisionLoops={running ? 0 : result.judge.revisionLoops}
          />

          {error && (
            <p role="alert" className="rounded-lg border border-danger/30 bg-danger-soft px-4 py-3 text-sm text-danger-strong">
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
