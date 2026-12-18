'use client'

import { Calculator, ChevronDown, FileText, Gavel, Layers, Radar, ShieldCheck } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { localizeJudgeNote, type TranslationKey } from '@/lib/i18n'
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
  running: 'ai',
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
          <span className="absolute inline-flex size-full animate-ping rounded-full bg-ai opacity-75" />
          <span className="relative inline-flex size-1.5 rounded-full bg-ai" />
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
  bundleTitle = '',
}: {
  stages: StageState[]
  running: boolean
  open: boolean
  onOpenChange: (o: boolean) => void
  judgeNote: string
  revisionLoops: number
  bundleTitle?: string
}) {
  const { lang, t, tp } = useI18n()
  const done = stages.filter((s) => s.status !== 'pending' && s.status !== 'running').length
  const localizedNote = localizeJudgeNote(lang, judgeNote, revisionLoops, bundleTitle)
  const logLines = stages.flatMap((s) => {
    const meta = STAGES.find((x) => x.id === s.id)
    const stageTitle = meta ? t(meta.titleKey) : s.id
    return s.trace.map((line, i) => ({ key: `${s.id}-${i}`, stage: stageTitle, line, status: s.status }))
  })

  return (
    <Panel aria-label={t('stepper.aria')} className="overflow-hidden print:hidden">
      <Collapsible open={open || running} onOpenChange={onOpenChange}>
        <div className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <span className="relative flex size-2.5" aria-hidden="true">
              {running && <span className="absolute inline-flex size-full animate-ping rounded-full bg-ai opacity-75" />}
              <span className={cn('relative inline-flex size-2.5 rounded-full', running ? 'bg-ai' : 'bg-margin')} />
            </span>
            <div className="flex flex-col">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-sm font-bold text-obsidian">
                  {running ? t('stepper.running') : t('stepper.complete')}
                </h2>
                {revisionLoops > 0 && !running && (
                  <Pill tone="warning">{tp('loop', revisionLoops)}</Pill>
                )}
              </div>
              <p className="text-xs text-slate-ink tabular-nums">
                {t('stepper.resolved', { done, total: STAGES.length })}
              </p>
            </div>
          </div>
          {!running && (
            <CollapsibleTrigger className="group inline-flex items-center gap-1.5 self-start rounded-lg border border-hairline bg-mist px-2.5 py-1 text-xs font-semibold text-obsidian outline-none transition-colors hover:bg-ai-soft hover:text-ai focus-visible:ring-2 focus-visible:ring-ai/40 sm:self-auto">
              {open ? t('stepper.hide') : t('stepper.view')}
              <ChevronDown className="size-3.5 transition-transform group-data-[panel-open]:rotate-180" aria-hidden="true" />
            </CollapsibleTrigger>
          )}
        </div>

        <ol className="grid grid-cols-2 gap-px border-t border-hairline bg-hairline md:grid-cols-3 xl:grid-cols-6">
          {STAGES.map((meta, i) => {
            const state = stages.find((s) => s.id === meta.id)
            const status = state?.status ?? 'pending'
            const Icon = meta.icon
            const isAgent = meta.kindKey === 'kind.agent'
            return (
              <li
                key={meta.id}
                aria-current={status === 'running' ? 'step' : undefined}
                className={cn(
                  'flex flex-col gap-2 bg-surface px-4 py-3.5 transition-colors',
                  status === 'running' && 'bg-ai-soft/50',
                  status === 'revised' && 'bg-risk-soft/45',
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-ink tabular-nums">
                    <Icon className={cn('size-3.5', isAgent ? 'text-ai' : 'text-obsidian')} aria-hidden="true" />
                    {t('stepper.stage', { n: i + 1 })}
                  </span>
                  <StatusBadge status={status} />
                </div>
                <div className="flex flex-col">
                  <span className="text-xs font-bold leading-snug text-obsidian text-pretty">{t(meta.titleKey)}</span>
                  <span className="text-[11px] font-medium text-slate-ink">{t(meta.kindKey)}</span>
                </div>
                {meta.id === 'pricing-judge' && status === 'revised' && (
                  <Pill tone="warning" className="h-auto rounded-lg py-1 leading-snug whitespace-normal">
                    {localizedNote}
                  </Pill>
                )}
              </li>
            )
          })}
        </ol>

        <CollapsibleContent>
          <div className="border-t border-hairline bg-mist/60 px-5 py-4">
            <h3 className="mb-2 text-[11px] font-bold tracking-wide text-slate-ink uppercase">{t('stepper.trace')}</h3>
            <ul className="flex max-h-64 flex-col gap-1.5 overflow-y-auto font-mono text-xs leading-relaxed" aria-live="polite">
              {logLines.length === 0 && <li className="text-slate-ink">{t('stepper.waiting')}</li>}
              {logLines.map((l) => (
                <li key={l.key} className="flex gap-2">
                  <span className="shrink-0 font-semibold text-ai">[{l.stage}]</span>
                  <span
                    className={cn(
                      'text-obsidian',
                      /FAIL|Rejected|loses|not yet viable|exhausted|فشل|مرفوض|يخسر/.test(l.line) && 'text-loss',
                      /Revision Loop|دورة مراجعة|جولة مراجعة|مراجعة/.test(l.line) && 'text-risk-ink',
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
