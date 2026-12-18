'use client'

import { Bar, BarChart, CartesianGrid, Cell, ReferenceLine, XAxis, YAxis } from 'recharts'
import { CheckCircle2, XCircle } from 'lucide-react'
import { ChartContainer, ChartTooltip, type ChartConfig } from '@/components/ui/chart'
import { toDisplay } from '@/lib/currency'
import { useI18n } from '@/lib/i18n/provider'
import type { AnalysisResult, Currency } from '@/lib/types'
import { cn } from '@/lib/utils'
import { Panel, PanelHeader } from './primitives'

const config = {
  profit: { label: 'Net Profit', color: 'var(--chart-1)' },
  margin: { label: 'Net Margin', color: 'var(--chart-2)' },
} satisfies ChartConfig

export function StressTestChart({ result, currency }: { result: AnalysisResult; currency: Currency }) {
  const { t, money, pct, roas, symbol } = useI18n()
  const sym = symbol(currency).trim()
  const data = result.scenarios.map((s) => ({
    name: s.name.replace(/ \(.*\)/, ''),
    profit: toDisplay(s.netProfit, currency),
    margin: s.netMargin * 100,
    pass: s.pass,
    scenario: s,
  }))

  return (
    <Panel className="flex flex-col">
      <PanelHeader
        title={t('stress.title')}
        description={t('stress.desc', { bundle: result.bundle.title })}
        action={
          <div className="flex items-center gap-3 text-[11px] text-muted-foreground">
            <span className="flex items-center gap-1.5">
              <span className="size-2 rounded-sm bg-chart-1" aria-hidden="true" />
              {t('stress.profit')}
            </span>
            <span className="flex items-center gap-1.5">
              <span className="size-2 rounded-sm bg-chart-2" aria-hidden="true" />
              {t('stress.margin')}
            </span>
          </div>
        }
      />
      <div className="flex flex-col gap-4 px-5 py-4">
        <ChartContainer config={config} className="aspect-auto h-44 w-full" dir="ltr">
          <BarChart data={data} margin={{ top: 8, right: 4, bottom: 0, left: 4 }} barGap={4}>
            <CartesianGrid vertical={false} strokeDasharray="3 3" />
            <XAxis dataKey="name" tickLine={false} axisLine={false} fontSize={11} />
            <YAxis yAxisId="profit" tickLine={false} axisLine={false} width={44} fontSize={11} tickFormatter={(v: number) => `${sym}${Math.round(v)}`} />
            <YAxis yAxisId="margin" orientation="right" tickLine={false} axisLine={false} width={36} fontSize={11} tickFormatter={(v: number) => `${Math.round(v)}%`} />
            <ReferenceLine yAxisId="profit" y={0} stroke="var(--border)" />
            <ChartTooltip
              cursor={{ fill: 'var(--muted)' }}
              content={({ active, payload }) => {
                const p = payload?.[0]?.payload as (typeof data)[number] | undefined
                if (!active || !p) return null
                return (
                  <div className="flex flex-col gap-0.5 rounded-lg border border-border bg-card px-3 py-2 text-xs shadow-md tabular-nums">
                    <p className="font-medium text-foreground">{p.scenario.name}</p>
                    <p className="text-muted-foreground">{t('stress.netProfit', { v: money(p.scenario.netProfit, currency) })}</p>
                    <p className="text-muted-foreground">{t('stress.netMargin', { v: pct(p.scenario.netMargin) })}</p>
                  </div>
                )
              }}
            />
            <Bar yAxisId="profit" dataKey="profit" radius={[4, 4, 0, 0]} maxBarSize={36}>
              {data.map((d) => (
                <Cell key={d.name} fill={d.pass ? 'var(--color-profit)' : 'var(--danger)'} />
              ))}
            </Bar>
            <Bar yAxisId="margin" dataKey="margin" radius={[4, 4, 0, 0]} maxBarSize={36}>
              {data.map((d) => (
                <Cell key={d.name} fill={d.pass ? 'var(--color-margin)' : 'var(--danger)'} fillOpacity={d.pass ? 1 : 0.45} />
              ))}
            </Bar>
          </BarChart>
        </ChartContainer>

        <table className="w-full text-xs">
          <caption className="sr-only">{t('stress.caption')}</caption>
          <thead>
            <tr className="border-b border-border text-start text-muted-foreground">
              <th scope="col" className="py-2 text-start font-medium">{t('stress.col.scenario')}</th>
              <th scope="col" className="py-2 text-end font-medium">{t('stress.col.net')}</th>
              <th scope="col" className="py-2 text-end font-medium">{t('stress.col.margin')}</th>
              <th scope="col" className="py-2 text-end font-medium">{t('stress.col.roas')}</th>
              <th scope="col" className="py-2 text-end font-medium">{t('stress.col.verdict')}</th>
            </tr>
          </thead>
          <tbody>
            {result.scenarios.map((s) => (
              <tr key={s.id} className="border-b border-border last:border-0">
                <th scope="row" className="py-2 text-start font-medium text-foreground">{s.name}</th>
                <td className={cn('py-2 text-end tabular-nums', s.netProfit < 0 ? 'text-danger-strong' : 'text-foreground')}>
                  {money(s.netProfit, currency)}
                </td>
                <td className="py-2 text-end text-foreground tabular-nums">{pct(s.netMargin)}</td>
                <td className="py-2 text-end text-foreground tabular-nums">{roas(s.breakEvenRoas)}</td>
                <td className="py-2 text-end">
                  <span className={cn('inline-flex items-center gap-1 font-semibold', s.pass ? 'text-success-strong' : 'text-danger-strong')}>
                    {s.pass ? <CheckCircle2 className="size-3.5" aria-hidden="true" /> : <XCircle className="size-3.5" aria-hidden="true" />}
                    {s.pass ? t('stress.pass') : t('stress.fail')}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Panel>
  )
}
