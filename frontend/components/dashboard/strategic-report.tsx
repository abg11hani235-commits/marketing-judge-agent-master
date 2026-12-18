'use client'

import { useState } from 'react'
import { Sparkles } from 'lucide-react'
import { Checkbox } from '@/components/ui/checkbox'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import type { TranslationKey } from '@/lib/i18n'
import { useI18n } from '@/lib/i18n/provider'
import type { AnalysisResult } from '@/lib/types'
import { cn } from '@/lib/utils'
import { Panel, Pill } from './primitives'

const HEALTH_TONE = { good: 'success', warn: 'warning', bad: 'danger' } as const

export function StrategicReport({ result }: { result: AnalysisResult }) {
  const { t } = useI18n()
  const [checked, setChecked] = useState<Record<string, boolean>>({})
  const doneCount = result.checklist.filter((c) => checked[c.id]).length

  return (
    <Panel>
      <Tabs defaultValue="summary" className="gap-0">
        <div className="overflow-x-auto border-b border-border px-5 pt-3">
          <TabsList variant="line" className="h-10">
            <TabsTrigger value="summary">{t('report.tab.summary')}</TabsTrigger>
            <TabsTrigger value="health">{t('report.tab.health')}</TabsTrigger>
            <TabsTrigger value="checklist">{t('report.tab.checklist')}</TabsTrigger>
            <TabsTrigger value="benchmarks">{t('report.tab.benchmarks')}</TabsTrigger>
          </TabsList>
        </div>

        <TabsContent value="summary" className="flex flex-col gap-5 px-5 py-5">
          <p className="max-w-3xl text-lg font-semibold leading-snug tracking-tight text-foreground text-balance">
            {result.summary.headline}
          </p>
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="flex flex-col gap-2">
              <h3 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">{t('report.positioning')}</h3>
              <p className="leading-relaxed text-foreground text-pretty">{result.summary.positioning}</p>
            </div>
            <div className="flex flex-col gap-2">
              <h3 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">{t('report.rationale')}</h3>
              <ul className="flex flex-col gap-2">
                {result.summary.rationale.map((r) => (
                  <li key={r} className="flex gap-2 leading-relaxed text-foreground">
                    <span className="mt-2 size-1 shrink-0 rounded-full bg-foreground" aria-hidden="true" />
                    {r}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </TabsContent>

        <TabsContent value="health" className="px-5 py-5">
          <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {result.health.map((m) => (
              <li key={m.label} className="flex flex-col gap-2 rounded-lg border border-border p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs text-muted-foreground">{m.label}</span>
                  <Pill tone={HEALTH_TONE[m.status]}>{t(`report.health.${m.status}` as TranslationKey)}</Pill>
                </div>
                <span className="text-2xl font-semibold tracking-tight text-foreground tabular-nums">{m.value}</span>
                <p className="text-xs leading-relaxed text-muted-foreground text-pretty">{m.hint}</p>
              </li>
            ))}
          </ul>
        </TabsContent>

        <TabsContent value="checklist" className="flex flex-col gap-4 px-5 py-5">
          <div className="flex items-center gap-3">
            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-success transition-all"
                style={{ width: `${result.checklist.length ? (doneCount / result.checklist.length) * 100 : 0}%` }}
              />
            </div>
            <span className="text-xs font-medium text-muted-foreground tabular-nums">
              {t('report.complete', { done: doneCount, total: result.checklist.length })}
            </span>
          </div>
          <ul className="flex flex-col divide-y divide-border rounded-lg border border-border">
            {result.checklist.map((item) => {
              const isChecked = Boolean(checked[item.id])
              return (
                <li key={item.id}>
                  <label className="flex cursor-pointer items-center gap-3 px-4 py-3 hover:bg-muted/50">
                    <Checkbox
                      checked={isChecked}
                      onCheckedChange={(v) => setChecked((prev) => ({ ...prev, [item.id]: Boolean(v) }))}
                    />
                    <span className={cn('flex-1 text-sm text-foreground', isChecked && 'text-muted-foreground line-through')}>
                      {item.label}
                    </span>
                    <Pill>{item.owner}</Pill>
                  </label>
                </li>
              )
            })}
          </ul>
        </TabsContent>

        <TabsContent value="benchmarks" className="px-5 py-5">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <caption className="sr-only">{t('report.bench.caption')}</caption>
              <thead>
                <tr className="border-b border-border text-start text-xs text-muted-foreground">
                  <th scope="col" className="py-2 text-start font-medium">{t('report.col.assumption')}</th>
                  <th scope="col" className="py-2 text-start font-medium">{t('report.col.value')}</th>
                  <th scope="col" className="py-2 text-start font-medium">{t('report.col.source')}</th>
                  <th scope="col" className="py-2 text-end font-medium">{t('report.col.origin')}</th>
                </tr>
              </thead>
              <tbody>
                {result.benchmarks.map((b) => (
                  <tr key={b.label} className="border-b border-border last:border-0">
                    <th scope="row" className="py-2.5 text-start font-medium text-foreground">{b.label}</th>
                    <td className="py-2.5 text-foreground tabular-nums">{b.value}</td>
                    <td className="py-2.5 text-muted-foreground">{b.source}</td>
                    <td className="py-2.5 text-end">
                      {b.autoApplied ? (
                        <Pill tone="success">
                          <Sparkles aria-hidden="true" />
                          {t('report.auto')}
                        </Pill>
                      ) : (
                        <Pill>{t('report.user')}</Pill>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </TabsContent>
      </Tabs>
    </Panel>
  )
}
