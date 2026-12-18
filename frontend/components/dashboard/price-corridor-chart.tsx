'use client'

import { CartesianGrid, ReferenceArea, ReferenceLine, Scatter, ScatterChart, XAxis, YAxis, ZAxis } from 'recharts'
import { ChartContainer, ChartTooltip, type ChartConfig } from '@/components/ui/chart'
import { toDisplay } from '@/lib/currency'
import { useI18n } from '@/lib/i18n/provider'
import type { AnalysisResult, Currency } from '@/lib/types'
import { Panel, PanelHeader } from './primitives'

const config = {
  competitors: { label: 'Competitors', color: 'var(--obsidian)' },
  hero: { label: 'Hero Price', color: 'var(--ai)' },
  sweet: { label: 'Sweet Spot', color: 'var(--margin)' },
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
      <PanelHeader
        title={t('corridor.title')}
        description={t('corridor.desc')}
        action={
          <div className="hidden items-center gap-3 text-[11px] font-semibold text-slate-ink sm:flex">
            <span className="flex items-center gap-1.5">
              <span className="size-2.5 rounded-full bg-obsidian" aria-hidden="true" />
              {t('corridor.min')}/{t('corridor.max')}
            </span>
            <span className="flex items-center gap-1.5">
              <span className="size-2.5 rounded-[2px] bg-margin" aria-hidden="true" />
              {t('corridor.sweet')}
            </span>
            <span className="flex items-center gap-1.5">
              <span className="size-2.5 rounded-full bg-ai" aria-hidden="true" />
              {t('corridor.ourHero')}
            </span>
          </div>
        }
      />
      <div className="flex flex-col gap-4 px-5 py-4">
        <ChartContainer config={config} className="aspect-auto h-56 w-full" dir="ltr">
          <ScatterChart margin={{ top: 28, right: 16, bottom: 8, left: 16 }}>
            <CartesianGrid horizontal={false} stroke="var(--hairline)" strokeDasharray="3 3" />
            <XAxis
              type="number"
              dataKey="x"
              domain={domain}
              tickLine={false}
              axisLine={false}
              tick={{ fill: 'var(--slate-ink)' }}
              tickFormatter={(v: number) => `${sym}${Math.round(v)}`}
              className="tabular-nums"
            />
            <YAxis type="number" dataKey="y" domain={[0, 2]} hide />
            <ZAxis range={[95, 95]} />
            <ReferenceArea
              x1={d(corridor.sweetSpotLow)}
              x2={d(corridor.sweetSpotHigh)}
              y1={0.35}
              y2={1.65}
              fill="var(--margin)"
              fillOpacity={0.14}
              stroke="var(--margin)"
              strokeOpacity={0.5}
              label={{ value: t('corridor.sweet'), position: 'insideBottom', fill: 'var(--margin-ink)', fontSize: 11, fontWeight: 600 }}
            />
            {[
              { v: corridor.min, label: t('corridor.min') },
              { v: corridor.median, label: t('corridor.median') },
              { v: corridor.max, label: t('corridor.max') },
            ].map((r) => (
              <ReferenceLine
                key={r.label}
                x={d(r.v)}
                stroke="var(--slate-ink)"
                strokeDasharray="4 4"
                strokeOpacity={0.5}
                label={{ value: r.label, position: 'top', fill: 'var(--slate-ink)', fontSize: 11 }}
              />
            ))}
            <ReferenceLine x={d(hero.price)} stroke="var(--ai)" strokeWidth={2.5} />
            <Scatter data={competitorPoints} fill="var(--obsidian)" />
            <Scatter
              data={heroPoint}
              fill="var(--ai)"
              shape={(props: { cx?: number; cy?: number }) => (
                <g>
                  <circle cx={props.cx} cy={props.cy} r={10} fill="var(--surface)" stroke="var(--ai)" strokeWidth={2.5} />
                  <circle cx={props.cx} cy={props.cy} r={4.5} fill="var(--ai)" />
                </g>
              )}
            />
            <ChartTooltip
              cursor={false}
              content={({ active, payload }) => {
                const p = payload?.[0]?.payload as { name: string; usd: number } | undefined
                if (!active || !p) return null
                return (
                  <div className="rounded-xl border border-hairline bg-obsidian px-3 py-2 text-xs text-white shadow-elev">
                    <p className="font-bold text-white">{p.name}</p>
                    <p className="num mt-0.5 text-margin-glow">{money(p.usd, currency)}</p>
                  </div>
                )
              }}
            />
          </ScatterChart>
        </ChartContainer>
        <dl className="grid grid-cols-2 gap-3 border-t border-hairline pt-3.5 text-xs sm:grid-cols-4">
          {[
            { k: t('corridor.competitorMin'), v: money(corridor.min, currency), tone: 'text-obsidian' },
            { k: t('corridor.median'), v: money(corridor.median, currency), tone: 'text-obsidian' },
            {
              k: t('corridor.sweet'),
              v: `${money(corridor.sweetSpotLow, currency, { decimals: 0 })}–${money(corridor.sweetSpotHigh, currency, { decimals: 0 })}`,
              tone: 'text-margin-ink',
            },
            { k: t('corridor.ourHero'), v: money(hero.price, currency), tone: 'text-ai' },
          ].map((item) => (
            <div key={item.k} className="flex flex-col gap-0.5">
              <dt className="font-medium text-slate-ink">{item.k}</dt>
              <dd className={`num font-bold ${item.tone}`}>{item.v}</dd>
            </div>
          ))}
        </dl>
      </div>
    </Panel>
  )
}
