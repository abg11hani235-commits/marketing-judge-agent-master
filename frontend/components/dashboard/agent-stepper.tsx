'use client'

import { Calculator, ChevronDown, FileText, Gavel, Layers, Radar, ShieldCheck } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import type { TranslationKey } from '@/lib/i18n'
import { useI18n } from '@/lib/i18n/provider'
import type { StageId, StageState, StageStatus } from '@/lib/types'
import { cn } from '@/lib/utils'
import { Panel, Pill, type Tone } from './primitives'

export const STAGES: { id: StageId; titleKey: TranslationKey; kindKey: TranslationKey; icon: LucideIcon }[] = [
  { id: 'unit-economics', titleKey: 'stage.unit-economics.title', kindKey: 'kind.math', icon: Calculator },
  { id: 'market-analyst', titleKey: 'stage.market-analyst.title', kindKey: 'kind.agent', icon: Radar },
  { id: 'offer-architect', titleKey: 'stage.offer-architect.title', kindKey: 'kind.agent', icon: Layers },
  { id: 'stress-test', titleKey: 'stage.stress-test.title', kindKey: 'kind.engine', icon: ShieldCheck },
  { id: 'pricing-judge', titleKey: 'stage.pricing-judge.title', kindKey: 'kind.agent', icon: Gavel },
  { id: 'report-synthesizer', titleKey: 'stage.report-synthesizer.title', kindKey: 'kind.agent', icon: FileText },
]

const STATUS_TONE: Record<StageStatus, Tone> = {
  pending: 'neutral',
  running: 'dark',
  passed: 'success',
  revised: 'warning',
  failed: 'danger',
}

function StatusBadge({ status }: { status: StageStatus }) {
  const { t } = useI18n()
  return (
    <Pill tone={STATUS_TONE[status]}>
      {status === 'running' && (
        <span className="relative flex size-1.5" aria-hidden="true">
          <span className="absolute inline-flex size-full animate-ping rounded-full bg-success opacity-75" />
          <span className="relative inline-flex size-1.5 rounded-full bg-success" />
        </span>
      )}
      {t(`status.${status}` as TranslationKey)}
    </Pill>
  )
}

export function AgentStepper({
  stages,
  running,
  open,
  onOpenChange,
  judgeNote,
  revisionLoops,
}: {
  stages: StageState[]
  running: boolean
  open: boolean
  onOpenChange: (o: boolean) => void
  judgeNote: string
  revisionLoops: number
}) {
  const { t, tp } = useI18n()
  const done = stages.filter((s) => s.status !== 'pending' && s.status !== 'running').length
  const logLines = stages.flatMap((s) => {
    const meta = STAGES.find((x) => x.id === s.id)
    const stageTitle = meta ? t(meta.titleKey) : s.id
    return s.trace.map((line, i) => ({ key: `${s.id}-${i}`, stage: stageTitle, line, status: s.status }))
  })

  return (
    <Panel aria-label={t('stepper.aria')} className="print:hidden">
      <Collapsible open={open || running} onOpenChange={onOpenChange}>
        <div className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <span className="relative flex size-2" aria-hidden="true">
              {running && <span className="absolute inline-flex size-full animate-ping rounded-full bg-success opacity-75" />}
              <span className={cn('relative inline-flex size-2 rounded-full', running ? 'bg-success' : 'bg-muted-foreground/40')} />
            </span>
            <div className="flex flex-col">
              <h2 className="text-sm font-semibold text-foreground">
                {running ? t('stepper.running') : t('stepper.complete')}
              </h2>
              <p className="text-xs text-muted-foreground tabular-nums">
                {t('stepper.resolved', { done, total: STAGES.length })}
                {revisionLoops > 0 && ` · ${tp('loop', revisionLoops)}`}
              </p>
            </div>
          </div>
          {!running && (
            <CollapsibleTrigger className="group inline-flex items-center gap-1.5 self-start rounded-md px-2 py-1 text-xs font-medium text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50 sm:self-auto">
              {open ? t('stepper.hide') : t('stepper.view')}
              <ChevronDown className="size-3.5 transition-transform group-data-[panel-open]:rotate-180" aria-hidden="true" />
            </CollapsibleTrigger>
          )}
        </div>

        <ol className="grid grid-cols-2 gap-px border-t border-border bg-border md:grid-cols-3 xl:grid-cols-6">
          {STAGES.map((meta, i) => {
            const state = stages.find((s) => s.id === meta.id)
            const status = state?.status ?? 'pending'
            const Icon = meta.icon
            return (
              <li
                key={meta.id}
                aria-current={status === 'running' ? 'step' : undefined}
                className={cn('flex flex-col gap-2 bg-card px-4 py-3 transition-colors', status === 'running' && 'bg-muted/60')}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5 text-[11px] text-muted-foreground tabular-nums">
                    <Icon className="size-3.5" aria-hidden="true" />
                    {t('stepper.stage', { n: i + 1 })}
                  </span>
                  <StatusBadge status={status} />
                </div>
                <div className="flex flex-col">
                  <span className="text-xs font-medium leading-snug text-foreground text-pretty">{t(meta.titleKey)}</span>
                  <span className="text-[11px] text-muted-foreground">{t(meta.kindKey)}</span>
                </div>
                {meta.id === 'pricing-judge' && status === 'revised' && (
                  <Pill tone="warning" className="h-auto py-0.5 whitespace-normal">
                    {judgeNote}
                  </Pill>
                )}
              </li>
            )
          })}
        </ol>

        <CollapsibleContent>
          <div className="border-t border-border bg-muted/40 px-5 py-4">
            <h3 className="mb-2 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">{t('stepper.trace')}</h3>
            <ul className="flex max-h-64 flex-col gap-1.5 overflow-y-auto font-mono text-xs leading-relaxed" aria-live="polite">
              {logLines.length === 0 && <li className="text-muted-foreground">{t('stepper.waiting')}</li>}
              {logLines.map((l) => (
                <li key={l.key} className="flex gap-2">
                  <span className="shrink-0 text-muted-foreground">[{l.stage}]</span>
                  <span
                    className={cn(
                      'text-foreground',
                      /FAIL|Rejected|loses|not yet viable|exhausted|فشل|مرفوض|يخسر/.test(l.line) && 'text-danger-strong',
                      /Revision Loop|دورة مراجعة|مراجعة/.test(l.line) && 'text-warning-strong',
                    )}
                  >
                    {l.line}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </CollapsibleContent>
      </Collapsible>
    </Panel>
  )
}
