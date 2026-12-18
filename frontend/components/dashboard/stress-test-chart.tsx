'use client'

import { Bar, BarChart, CartesianGrid, Cell, ReferenceLine, XAxis, YAxis } from 'recharts'
import { CheckCircle2, XCircle } from 'lucide-react'
import { ChartContainer, ChartTooltip, type ChartConfig } from '@/components/ui/chart'
import { toDisplay } from '@/lib/currency'
import { localizeScenarioName } from '@/lib/i18n'
import { useI18n } from '@/lib/i18n/provider'
import type { AnalysisResult, Currency } from '@/lib/types'
import { cn } from '@/lib/utils'
import { Panel, PanelHeader } from './primitives'

const config = {
  profit: { label: 'Net Profit', color: 'var(--obsidian)' },
  margin: { label: 'Net Margin', color: 'var(--ai)' },
} satisfies ChartConfig

export function StressTestChart({ result, currency }: { result: AnalysisResult; currency: Currency }) {
  const { lang, t, money, pct, roas, symbol } = useI18n()
  const sym = symbol(currency).trim()

  const data = result.scenarios.map((s) => {
    const localizedName = localizeScenarioName(lang, s.id, s.name)
    return {
      id: s.id,
      name: localizedName.replace(/ \(.*\)/, ''),
      fullName: localizedName,
      profit: toDisplay(s.netProfit, currency),
      margin: s.netMargin * 100,
      pass: s.pass,
      isBaseline: s.id === 'base',
      scenario: s,
    }
  })

  return (
    <Panel className="flex flex-col">
      <PanelHeader
        title={t('stress.title')}
        description={t('stress.desc', { bundle: result.bundle.title })}
        action={
          <div className="flex flex-wrap items-center gap-3 text-[11px] font-semibold text-slate-ink">
            <span className="flex items-center gap-1.5">
              <span className="size-2.5 rounded-[2px] bg-obsidian" aria-hidden="true" />
              {t('stress.profit')}
            </span>
            <span className="flex items-center gap-1.5">
              <span className="size-2.5 rounded-[2px] bg-margin" aria-hidden="true" />
              {t('stress.pass')}
            </span>
            <span className="flex items-center gap-1.5">
              <span className="size-2.5 rounded-[2px] bg-ai" aria-hidden="true" />
              {t('stress.margin')}
            </span>
          </div>
        }
      />
      <div className="flex flex-col gap-4 px-5 py-4">
        <ChartContainer config={config} className="aspect-auto h-48 w-full" dir="ltr">
          <BarChart data={data} margin={{ top: 10, right: 6, bottom: 0, left: 6 }} barGap={6}>
            <CartesianGrid vertical={false} stroke="var(--hairline)" strokeDasharray="3 3" />
            <XAxis
              dataKey="name"
              tickLine={false}
              axisLine={false}
              fontSize={11}
              tick={{ fill: 'var(--slate-ink)' }}
            />
            <YAxis
              yAxisId="profit"
              tickLine={false}
              axisLine={false}
              width={48}
              fontSize={11}
              tick={{ fill: 'var(--slate-ink)' }}
              tickFormatter={(v: number) => `${sym}${Math.round(v)}`}
            />
            <YAxis
              yAxisId="margin"
              orientation="right"
              tickLine={false}
              axisLine={false}
              width={38}
              fontSize={11}
              tick={{ fill: 'var(--slate-ink)' }}
              tickFormatter={(v: number) => `${Math.round(v)}%`}
            />
            <ReferenceLine yAxisId="profit" y={0} stroke="var(--loss)" strokeDasharray="4 4" strokeOpacity={0.75} />
            <ChartTooltip
              cursor={{ fill: 'var(--mist)' }}
              content={({ active, payload }) => {
                const p = payload?.[0]?.payload as (typeof data)[number] | undefined
                if (!active || !p) return null
                return (
                  <div className="flex flex-col gap-1 rounded-xl border border-hairline bg-obsidian px-3.5 py-2.5 text-xs text-white shadow-elev">
                    <p className="font-bold text-white">{p.fullName}</p>
                    <p className="text-white/85">
                      {t('stress.netProfit', {
                        v: money(p.scenario.netProfit, currency, { signed: true }),
                      })}
                    </p>
                    <p className="text-margin-glow">
                      {t('stress.netMargin', { v: pct(p.scenario.netMargin) })}
                    </p>
                  </div>
                )
              }}
            />
            <Bar yAxisId="profit" dataKey="profit" radius={[5, 5, 0, 0]} maxBarSize={38}>
              {data.map((d) => (
                <Cell
                  key={d.id}
                  fill={!d.pass ? 'var(--loss)' : d.isBaseline ? 'var(--obsidian)' : 'var(--margin)'}
                />
              ))}
            </Bar>
            <Bar yAxisId="margin" dataKey="margin" radius={[5, 5, 0, 0]} maxBarSize={38}>
              {data.map((d) => (
                <Cell
                  key={d.id}
                  fill={d.pass ? 'var(--ai)' : 'var(--loss)'}
                  fillOpacity={d.pass ? 0.9 : 0.45}
                />
              ))}
            </Bar>
          </BarChart>
        </ChartContainer>

        <table className="w-full text-xs">
          <caption className="sr-only">{t('stress.caption')}</caption>
          <thead>
            <tr className="border-b border-hairline text-start text-slate-ink">
              <th scope="col" className="py-2 text-start font-semibold">{t('stress.col.scenario')}</th>
              <th scope="col" className="py-2 text-end font-semibold">{t('stress.col.net')}</th>
              <th scope="col" className="py-2 text-end font-semibold">{t('stress.col.margin')}</th>
              <th scope="col" className="py-2 text-end font-semibold">{t('stress.col.roas')}</th>
              <th scope="col" className="py-2 text-end font-semibold">{t('stress.col.verdict')}</th>
            </tr>
          </thead>
          <tbody>
            {data.map((row) => {
              const s = row.scenario
              return (
                <tr key={s.id} className="border-b border-hairline last:border-0">
                  <th scope="row" className="py-2.5 text-start font-semibold text-obsidian">{row.fullName}</th>
                  <td
                    className={cn(
                      'num py-2.5 text-end font-bold',
                      s.netProfit < 0 ? 'text-loss' : 'text-obsidian',
                    )}
                  >
                    {money(s.netProfit, currency, { signed: true })}
                  </td>
                  <td className="num py-2.5 text-end font-semibold text-obsidian">{pct(s.netMargin)}</td>
                  <td className="num py-2.5 text-end font-medium text-slate-ink">{roas(s.breakEvenRoas)}</td>
                  <td className="py-2.5 text-end">
                    <span
                      className={cn(
                        'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold',
                        s.pass ? 'bg-margin-soft text-margin-ink' : 'bg-loss-soft text-loss',
                      )}
                    >
                      {s.pass ? <CheckCircle2 className="size-3" aria-hidden="true" /> : <XCircle className="size-3" aria-hidden="true" />}
                      {s.pass ? t('stress.pass') : t('stress.fail')}
                    </span>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </Panel>
  )
}
