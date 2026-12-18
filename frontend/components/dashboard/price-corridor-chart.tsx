'use client'

import { CartesianGrid, ReferenceArea, ReferenceLine, Scatter, ScatterChart, XAxis, YAxis, ZAxis } from 'recharts'
import { ChartContainer, ChartTooltip, type ChartConfig } from '@/components/ui/chart'
import { toDisplay } from '@/lib/currency'
import { useI18n } from '@/lib/i18n/provider'
import type { AnalysisResult, Currency } from '@/lib/types'
import { Panel, PanelHeader } from './primitives'

const config = {
  competitors: { label: 'Competitors', color: 'var(--chart-5)' },
  hero: { label: 'Hero Price', color: 'var(--chart-1)' },
  sweet: { label: 'Sweet Spot', color: 'var(--chart-2)' },
} satisfies ChartConfig

export function PriceCorridorChart({ result, currency }: { result: AnalysisResult; currency: Currency }) {
  const { t, money, symbol } = useI18n()
  const { corridor, hero } = result
  const d = (n: number) => toDisplay(n, currency)
  const sym = symbol(currency).trim()
  const competitorPoints = corridor.competitors.map((c) => ({ x: d(c.price), y: 1, name: c.name, usd: c.price }))
  const heroPoint = [{ x: d(hero.price), y: 1, name: t('corridor.hero'), usd: hero.price }]
  const lo = Math.min(corridor.min, hero.price, corridor.sweetSpotLow)
  const hi = Math.max(corridor.max, hero.price, corridor.sweetSpotHigh)
  const pad = (hi - lo) * 0.12 || hi * 0.1
  const domain = [Math.max(0, d(lo - pad)), d(hi + pad)]

  return (
    <Panel className="flex flex-col">
      <PanelHeader title={t('corridor.title')} description={t('corridor.desc')} />
      <div className="flex flex-col gap-4 px-5 py-4">
        <ChartContainer config={config} className="aspect-auto h-56 w-full" dir="ltr">
          <ScatterChart margin={{ top: 28, right: 16, bottom: 8, left: 16 }}>
            <CartesianGrid horizontal={false} strokeDasharray="3 3" />
            <XAxis
              type="number"
              dataKey="x"
              domain={domain}
              tickLine={false}
              axisLine={false}
              tickFormatter={(v: number) => `${sym}${Math.round(v)}`}
              className="tabular-nums"
            />
            <YAxis type="number" dataKey="y" domain={[0, 2]} hide />
            <ZAxis range={[90, 90]} />
            <ReferenceArea
              x1={d(corridor.sweetSpotLow)}
              x2={d(corridor.sweetSpotHigh)}
              y1={0.35}
              y2={1.65}
              fill="var(--color-sweet)"
              fillOpacity={0.12}
              stroke="var(--color-sweet)"
              strokeOpacity={0.4}
              label={{ value: t('corridor.sweet'), position: 'insideBottom', fill: 'var(--success-strong)', fontSize: 11 }}
            />
            {[
              { v: corridor.min, label: t('corridor.min') },
              { v: corridor.median, label: t('corridor.median') },
              { v: corridor.max, label: t('corridor.max') },
            ].map((r) => (
              <ReferenceLine
                key={r.label}
                x={d(r.v)}
                stroke="var(--muted-foreground)"
                strokeDasharray="4 4"
                strokeOpacity={0.6}
                label={{ value: r.label, position: 'top', fill: 'var(--muted-foreground)', fontSize: 11 }}
              />
            ))}
            <ReferenceLine x={d(hero.price)} stroke="var(--color-hero)" strokeWidth={2} />
            <Scatter data={competitorPoints} fill="var(--color-competitors)" />
            <Scatter
              data={heroPoint}
              fill="var(--color-hero)"
              shape={(props: { cx?: number; cy?: number }) => (
                <g>
                  <circle cx={props.cx} cy={props.cy} r={9} fill="var(--card)" stroke="var(--color-hero)" strokeWidth={2.5} />
                  <circle cx={props.cx} cy={props.cy} r={4} fill="var(--color-hero)" />
                </g>
              )}
            />
            <ChartTooltip
              cursor={false}
              content={({ active, payload }) => {
                const p = payload?.[0]?.payload as { name: string; usd: number } | undefined
                if (!active || !p) return null
                return (
                  <div className="rounded-lg border border-border bg-card px-3 py-2 text-xs shadow-md">
                    <p className="font-medium text-foreground">{p.name}</p>
                    <p className="text-muted-foreground tabular-nums">{money(p.usd, currency)}</p>
                  </div>
                )
              }}
            />
          </ScatterChart>
        </ChartContainer>
        <dl className="grid grid-cols-2 gap-3 border-t border-border pt-3 text-xs sm:grid-cols-4">
          {[
            { k: t('corridor.competitorMin'), v: money(corridor.min, currency) },
            { k: t('corridor.median'), v: money(corridor.median, currency) },
            { k: t('corridor.sweet'), v: `${money(corridor.sweetSpotLow, currency, { decimals: 0 })}–${money(corridor.sweetSpotHigh, currency, { decimals: 0 })}` },
            { k: t('corridor.ourHero'), v: money(hero.price, currency) },
          ].map((item) => (
            <div key={item.k} className="flex flex-col gap-0.5">
              <dt className="text-muted-foreground">{item.k}</dt>
              <dd className="font-semibold text-foreground tabular-nums">{item.v}</dd>
            </div>
          ))}
        </dl>
      </div>
    </Panel>
  )
}
