'use client'

import { useState } from 'react'
import { RotateCcw, SlidersHorizontal } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Slider } from '@/components/ui/slider'
import { MARGIN_FLOOR, computeOrder } from '@/lib/economics'
import { useI18n } from '@/lib/i18n/provider'
import type { AnalysisResult, Currency } from '@/lib/types'
import { cn } from '@/lib/utils'
import { Panel, PanelHeader, Pill } from './primitives'

function SliderRow({
  id,
  label,
  display,
  value,
  min,
  max,
  step,
  onChange,
}: {
  id: string
  label: string
  display: string
  value: number
  min: number
  max: number
  step: number
  onChange: (n: number) => void
}) {
  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex items-center justify-between">
        <label id={`${id}-label`} className="text-xs font-medium text-muted-foreground">
          {label}
        </label>
        <span className="text-sm font-semibold text-foreground tabular-nums">{display}</span>
      </div>
      <Slider
        aria-labelledby={`${id}-label`}
        value={[value]}
        min={min}
        max={max}
        step={step}
        onValueChange={(v) => onChange(Array.isArray(v) ? v[0] : v)}
      />
    </div>
  )
}

export function WhatIfSimulator({ result, currency }: { result: AnalysisResult; currency: Currency }) {
  const { t, money, pct, roas } = useI18n()
  const defaults = {
    price: result.bundle.price,
    cac: result.economics.cac,
    promo: 0,
    returnRate: result.economics.returnRate * 100,
  }
  const [price, setPrice] = useState(defaults.price)
  const [cac, setCac] = useState(defaults.cac)
  const [promo, setPromo] = useState(defaults.promo)
  const [returnRate, setReturnRate] = useState(defaults.returnRate)

  const order = computeOrder({
    price,
    units: result.bundle.units,
    cogsPerUnit: result.economics.cogsPerUnit,
    addOnCogs: result.bundle.addOnCogs,
    shippingPerOrder: result.economics.shippingPerOrder,
    cac,
    returnRate: returnRate / 100,
    discountPct: promo / 100,
  })

  const verdict =
    order.netProfit < 0
      ? { label: t('sim.under'), tone: 'danger' as const }
      : order.netMargin < MARGIN_FLOOR
        ? { label: t('sim.thin'), tone: 'warning' as const }
        : { label: t('sim.profitable'), tone: 'success' as const }

  const reset = () => {
    setPrice(defaults.price)
    setCac(defaults.cac)
    setPromo(defaults.promo)
    setReturnRate(defaults.returnRate)
  }

  const priceStep = result.bundle.price > 150 ? 1 : 0.5

  return (
    <Panel>
      <PanelHeader
        icon={<SlidersHorizontal />}
        title={t('sim.title')}
        description={t('sim.desc')}
        action={
          <Button variant="ghost" size="sm" onClick={reset}>
            <RotateCcw data-icon="inline-start" aria-hidden="true" />
            {t('sim.reset')}
          </Button>
        }
      />
      <div className="grid gap-6 px-5 py-5 lg:grid-cols-[1fr_320px]">
        <div className="grid gap-6 sm:grid-cols-2">
          <SliderRow
            id="sim-price"
            label={result.bundle.units > 1 ? t('sim.bundlePrice') : t('sim.offerPrice')}
            display={money(price, currency)}
            value={price}
            min={Math.round(result.bundle.price * 0.5)}
            max={Math.round(result.bundle.price * 1.5)}
            step={priceStep}
            onChange={setPrice}
          />
          <SliderRow
            id="sim-cac"
            label={t('sim.cac')}
            display={money(cac, currency)}
            value={cac}
            min={0}
            max={Math.round(result.economics.cac * 2.5)}
            step={0.5}
            onChange={setCac}
          />
          <SliderRow id="sim-promo" label={t('sim.promo')} display={`${promo}%`} value={promo} min={0} max={50} step={1} onChange={setPromo} />
          <SliderRow
            id="sim-returns"
            label={t('sim.returns')}
            display={`${returnRate.toFixed(0)}%`}
            value={returnRate}
            min={0}
            max={30}
            step={1}
            onChange={setReturnRate}
          />
        </div>

        <div
          aria-live="polite"
          className={cn(
            'flex flex-col gap-4 rounded-xl border p-4',
            verdict.tone === 'success' && 'border-success/30 bg-success-soft',
            verdict.tone === 'warning' && 'border-warning/40 bg-warning-soft',
            verdict.tone === 'danger' && 'border-danger/30 bg-danger-soft',
          )}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">{t('sim.verdict')}</span>
            <Pill tone={verdict.tone}>
              <span className="size-1.5 rounded-full bg-current" aria-hidden="true" />
              {verdict.label}
            </Pill>
          </div>
          <div className="flex flex-col">
            <span className="text-xs text-muted-foreground">{t('sim.netProfit')}</span>
            <span
              className={cn(
                'text-3xl font-semibold tracking-tight tabular-nums',
                order.netProfit < 0 ? 'text-danger-strong' : 'text-foreground',
              )}
            >
              {money(order.netProfit, currency)}
            </span>
          </div>
          <dl className="grid grid-cols-2 gap-3 border-t border-foreground/10 pt-3">
            <div className="flex flex-col">
              <dt className="text-xs text-muted-foreground">{t('sim.netMargin')}</dt>
              <dd className="text-base font-semibold text-foreground tabular-nums">{pct(order.netMargin)}</dd>
            </div>
            <div className="flex flex-col">
              <dt className="text-xs text-muted-foreground">{t('sim.roas')}</dt>
              <dd className="text-base font-semibold text-foreground tabular-nums">{roas(order.breakEvenRoas)}</dd>
            </div>
          </dl>
        </div>
      </div>
    </Panel>
  )
}
