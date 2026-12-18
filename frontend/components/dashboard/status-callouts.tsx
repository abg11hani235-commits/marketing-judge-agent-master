'use client'

import { AlertTriangle, LifeBuoy } from 'lucide-react'
import { useI18n } from '@/lib/i18n/provider'
import type { AnalysisResult, Currency } from '@/lib/types'
import { Panel, PanelHeader, Pill } from './primitives'

export function TrapBanner({ result, currency }: { result: AnalysisResult; currency: Currency }) {
  const { t, tr, money } = useI18n()
  return (
    <div
      role="alert"
      className="flex items-start gap-3.5 rounded-2xl border border-risk/40 bg-risk-soft px-5 py-4 shadow-elev-sm"
    >
      <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-xl bg-risk text-white shadow-elev-sm">
        <AlertTriangle className="size-4" aria-hidden="true" />
      </span>
      <div className="flex flex-col gap-1">
        <p className="text-sm font-bold text-risk-ink">{t('trap.title')}</p>
        <p className="text-sm leading-relaxed text-obsidian/90 text-pretty">
          {tr('trap.body', {
            net: (
              <span className="num font-bold text-loss">
                {money(result.hero.singleUnitNetProfit, currency, { signed: true })}
              </span>
            ),
            bundle: <bdi className="font-semibold text-obsidian">{result.bundle.title}</bdi>,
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
    <Panel className="overflow-hidden border-loss/35">
      <PanelHeader
        icon={<LifeBuoy className="text-loss" />}
        title={t('recovery.title')}
        description={t('recovery.desc')}
        action={<Pill tone="danger">{t('recovery.badge')}</Pill>}
      />
      <div className="grid gap-px bg-hairline sm:grid-cols-2">
        <div className="flex flex-col gap-1 bg-surface px-5 py-4">
          <span className="text-xs font-semibold text-slate-ink">{t('recovery.cogs')}</span>
          <span className="num text-3xl font-extrabold tracking-tight text-loss">
            −{pct(plan.requiredCogsReductionPct, 0)}
          </span>
          <span className="text-xs text-slate-ink tabular-nums">
            {t('recovery.cogsTarget', {
              target: money(plan.targetCogsPerUnit, currency),
              from: money(result.economics.cogsPerUnit, currency),
            })}
          </span>
        </div>
        <div className="flex flex-col gap-1 bg-surface px-5 py-4">
          <span className="text-xs font-semibold text-slate-ink">{t('recovery.cac')}</span>
          <span className="num text-3xl font-extrabold tracking-tight text-loss">
            −{pct(plan.requiredCacReductionPct, 0)}
          </span>
          <span className="text-xs text-slate-ink tabular-nums">
            {t('recovery.cacTarget', {
              target: money(plan.targetCac, currency),
              from: money(result.economics.cac, currency),
            })}
          </span>
        </div>
      </div>
      <ol className="flex flex-col gap-2.5 border-t border-hairline bg-mist/40 px-5 py-4">
        {plan.steps.map((step, i) => (
          <li key={step} className="flex gap-3 text-sm leading-relaxed text-obsidian">
            <span className="num flex size-5 shrink-0 items-center justify-center rounded-md border border-hairline bg-surface text-[11px] font-bold text-obsidian shadow-elev-sm">
              {i + 1}
            </span>
            {step}
          </li>
        ))}
      </ol>
    </Panel>
  )
}
