'use client'

import { AlertTriangle, LifeBuoy } from 'lucide-react'
import { useI18n } from '@/lib/i18n/provider'
import type { AnalysisResult, Currency } from '@/lib/types'
import { Panel, PanelHeader, Pill } from './primitives'

export function TrapBanner({ result, currency }: { result: AnalysisResult; currency: Currency }) {
  const { t, tr, money } = useI18n()
  return (
    <div role="alert" className="flex items-start gap-3 rounded-xl border border-warning/40 bg-warning-soft px-5 py-4">
      <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-warning text-foreground">
        <AlertTriangle className="size-4" aria-hidden="true" />
      </span>
      <div className="flex flex-col gap-1">
        <p className="text-sm font-semibold text-warning-strong">{t('trap.title')}</p>
        <p className="text-sm leading-relaxed text-warning-strong/90 text-pretty">
          {tr('trap.body', {
            net: <span className="font-semibold tabular-nums">{money(result.hero.singleUnitNetProfit, currency)}</span>,
            bundle: <bdi>{result.bundle.title}</bdi>,
          })}
        </p>
      </div>
    </div>
  )
}

export function RecoveryPlanCard({ result, currency }: { result: AnalysisResult; currency: Currency }) {
  const { t, money, pct } = useI18n()
  const plan = result.recovery
  if (!plan) return null
  return (
    <Panel className="border-danger/30">
      <PanelHeader
        icon={<LifeBuoy />}
        title={t('recovery.title')}
        description={t('recovery.desc')}
        action={<Pill tone="danger">{t('recovery.badge')}</Pill>}
      />
      <div className="grid gap-px bg-border sm:grid-cols-2">
        <div className="flex flex-col gap-1 bg-card px-5 py-4">
          <span className="text-xs text-muted-foreground">{t('recovery.cogs')}</span>
          <span className="text-3xl font-semibold tracking-tight text-danger-strong tabular-nums" dir="ltr">
            −{pct(plan.requiredCogsReductionPct, 0)}
          </span>
          <span className="text-xs text-muted-foreground tabular-nums">
            {t('recovery.cogsTarget', {
              target: money(plan.targetCogsPerUnit, currency),
              from: money(result.economics.cogsPerUnit, currency),
            })}
          </span>
        </div>
        <div className="flex flex-col gap-1 bg-card px-5 py-4">
          <span className="text-xs text-muted-foreground">{t('recovery.cac')}</span>
          <span className="text-3xl font-semibold tracking-tight text-danger-strong tabular-nums" dir="ltr">
            −{pct(plan.requiredCacReductionPct, 0)}
          </span>
          <span className="text-xs text-muted-foreground tabular-nums">
            {t('recovery.cacTarget', {
              target: money(plan.targetCac, currency),
              from: money(result.economics.cac, currency),
            })}
          </span>
        </div>
      </div>
      <ol className="flex flex-col gap-2 border-t border-border px-5 py-4">
        {plan.steps.map((step, i) => (
          <li key={step} className="flex gap-3 text-sm leading-relaxed text-foreground">
            <span className="flex size-5 shrink-0 items-center justify-center rounded-full border border-border text-[11px] font-medium text-muted-foreground tabular-nums">
              {i + 1}
            </span>
            {step}
          </li>
        ))}
      </ol>
    </Panel>
  )
}
