'use client'

import { useState } from 'react'
import { Loader2, PanelLeftClose, PanelLeftOpen, Play, Plus, Sparkles, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { discoverCompetitors } from '@/lib/api'
import { fromDisplay, toDisplay } from '@/lib/currency'
import type { TranslationKey } from '@/lib/i18n'
import { useI18n } from '@/lib/i18n/provider'
import { CATEGORIES, INDUSTRY_BENCHMARKS } from '@/lib/pricing-engine'
import type { Category, Competitor, Currency, ProductInput } from '@/lib/types'
import { Pill, Segmented } from './primitives'

const CATEGORY_VALUES: Category[] = CATEGORIES

function round2(n: number) {
  return Math.round(n * 100) / 100
}

function SectionTitle({ step, title }: { step: number; title: string }) {
  return (
    <div className="flex items-center gap-2">
      <span className="num flex size-5 items-center justify-center rounded-md bg-obsidian text-[10px] font-bold text-white shadow-elev-sm">
        {step}
      </span>
      <h3 className="text-xs font-bold tracking-wide text-obsidian uppercase">{title}</h3>
    </div>
  )
}

function NumberField({
  id,
  label,
  value,
  onChange,
  prefix,
  suffix,
  disabled,
}: {
  id: string
  label: string
  value: number
  onChange: (n: number) => void
  prefix?: string
  suffix?: string
  disabled?: boolean
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id} className="text-xs font-medium text-slate-ink">
        {label}
      </Label>
      <div className="relative">
        {prefix && (
          <span className="pointer-events-none absolute top-1/2 start-2.5 -translate-y-1/2 text-xs font-medium text-slate-ink">
            {prefix.trim()}
          </span>
        )}
        <Input
          id={id}
          type="number"
          inputMode="decimal"
          min={0}
          step="0.01"
          disabled={disabled}
          defaultValue={value}
          onChange={(e) => {
            const n = Number.parseFloat(e.target.value)
            onChange(Number.isFinite(n) ? n : 0)
          }}
          className={`h-8 border-hairline bg-surface text-obsidian shadow-elev-sm tabular-nums ${prefix ? (prefix.trim().length > 1 ? 'ps-10' : 'ps-6') : ''} ${suffix ? 'pe-7' : ''}`}
        />
        {suffix && (
          <span className="pointer-events-none absolute top-1/2 end-2.5 -translate-y-1/2 text-xs font-medium text-slate-ink">
            {suffix}
          </span>
        )}
      </div>
    </div>
  )
}

function UnknownToggle({
  id,
  label,
  checked,
  onChange,
  benchmarkText,
}: {
  id: string
  label: string
  checked: boolean
  onChange: (b: boolean) => void
  benchmarkText: string
}) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl border border-hairline bg-surface px-3 py-2.5 shadow-elev-sm">
      <div className="flex flex-col gap-1">
        <Label htmlFor={id} className="text-xs font-semibold text-obsidian">
          {label}
        </Label>
        {checked && (
          <Pill tone="ai">
            <Sparkles aria-hidden="true" />
            {benchmarkText}
          </Pill>
        )}
      </div>
      <Switch id={id} checked={checked} onCheckedChange={onChange} />
    </div>
  )
}

export function InputPanel({
  input,
  onChange,
  onRun,
  running,
  currency,
  collapsed,
  onToggleCollapsed,
}: {
  input: ProductInput
  onChange: (patch: Partial<ProductInput>) => void
  onRun: () => void
  running: boolean
  currency: Currency
  collapsed: boolean
  onToggleCollapsed: () => void
}) {
  const { lang, t, symbol: getSymbol, money: formatMoney } = useI18n()
  const [discovering, setDiscovering] = useState(false)
  const symbol = getSymbol(currency)
  const bench = INDUSTRY_BENCHMARKS[input.category]
  const moneyVal = (usd: number) => round2(toDisplay(usd, currency))
  const setMoney = (key: keyof ProductInput) => (n: number) => onChange({ [key]: fromDisplay(n, currency) })

  const categoryItems = CATEGORY_VALUES.map((value) => ({
    value,
    label: t(`category.${value}` as TranslationKey),
  }))

  const updateCompetitor = (id: string, patch: Partial<Competitor>) =>
    onChange({ competitors: input.competitors.map((c) => (c.id === id ? { ...c, ...patch } : c)) })

  async function handleDiscover() {
    setDiscovering(true)
    try {
      const found = await discoverCompetitors(input, lang)
      onChange({ competitors: found })
    } finally {
      setDiscovering(false)
    }
  }

  if (collapsed) {
    return (
      <aside className="hidden shrink-0 border-e border-hairline bg-mist lg:flex lg:w-14 lg:flex-col lg:items-center lg:gap-3 lg:py-4 print:hidden">
        <Button variant="ghost" size="icon" onClick={onToggleCollapsed} aria-label={t('inp.expand')}>
          <PanelLeftOpen aria-hidden="true" />
        </Button>
        <Button
          size="icon"
          onClick={onRun}
          disabled={running}
          aria-label={t('inp.run')}
          className="bg-obsidian text-white hover:bg-obsidian-hover"
        >
          {running ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Play aria-hidden="true" />}
        </Button>
      </aside>
    )
  }

  return (
    <aside className="flex w-full shrink-0 flex-col border-b border-hairline bg-mist lg:sticky lg:top-[61px] lg:h-[calc(100dvh-61px)] lg:w-[368px] lg:border-e lg:border-b-0 print:hidden">
      <div className="flex items-center justify-between border-b border-hairline bg-surface/80 px-5 py-3.5 backdrop-blur-xs">
        <div className="flex flex-col">
          <h2 className="text-sm font-bold text-obsidian">{t('inp.title')}</h2>
          <p className="text-xs text-slate-ink">{t('inp.subtitle')}</p>
        </div>
        <Button
          variant="ghost"
          size="icon-sm"
          onClick={onToggleCollapsed}
          aria-label={t('inp.collapse')}
          className="hidden text-slate-ink hover:bg-mist hover:text-obsidian lg:inline-flex"
        >
          <PanelLeftClose aria-hidden="true" />
        </Button>
      </div>

      <div className="flex flex-1 flex-col gap-6 overflow-y-auto px-5 py-5">
        <fieldset className="flex flex-col gap-3">
          <legend className="sr-only">{t('inp.sec.profile')}</legend>
          <SectionTitle step={1} title={t('inp.sec.profile')} />
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="product-name" className="text-xs font-medium text-slate-ink">
              {t('inp.name')}
            </Label>
            <Input
              id="product-name"
              defaultValue={input.name}
              onChange={(e) => onChange({ name: e.target.value })}
              className="h-8 border-hairline bg-surface text-obsidian shadow-elev-sm"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label className="text-xs font-medium text-slate-ink">{t('inp.category')}</Label>
            <Select items={categoryItems} value={input.category} onValueChange={(v) => v && onChange({ category: v as Category })}>
              <SelectTrigger aria-label={t('inp.category')} className="w-full border-hairline bg-surface text-obsidian shadow-elev-sm">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {categoryItems.map((c) => (
                  <SelectItem key={c.value} value={c.value}>
                    {c.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-slate-ink">{t('inp.frequency')}</span>
            <Segmented
              label={t('inp.frequency')}
              value={input.purchaseFrequency}
              onChange={(purchaseFrequency) => onChange({ purchaseFrequency })}
              options={[
                { value: 'one-time', label: t('inp.freq.one-time') },
                { value: 'occasional', label: t('inp.freq.occasional') },
                { value: 'replenishable', label: t('inp.freq.replenishable') },
              ]}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-slate-ink">{t('inp.driver')}</span>
            <Segmented
              label={t('inp.driver')}
              value={input.valueDriver}
              onChange={(valueDriver) => onChange({ valueDriver })}
              options={[
                { value: 'value', label: t('inp.driver.value') },
                { value: 'quality', label: t('inp.driver.quality') },
                { value: 'prestige', label: t('inp.driver.prestige') },
              ]}
            />
          </div>
        </fieldset>

        <fieldset className="flex flex-col gap-3 border-t border-hairline pt-5">
          <legend className="sr-only">{t('inp.sec.economics')}</legend>
          <SectionTitle step={2} title={t('inp.sec.economics')} />
          <div className="grid grid-cols-2 gap-3">
            <NumberField id="cogs" label={t('inp.cogs')} prefix={symbol} value={moneyVal(input.landedCogs)} onChange={setMoney('landedCogs')} />
            <NumberField id="shipping" label={t('inp.shipping')} prefix={symbol} value={moneyVal(input.shippingPerOrder)} onChange={setMoney('shippingPerOrder')} />
            <NumberField id="wholesale" label={t('inp.wholesale')} suffix="%" value={input.wholesaleBufferPct} onChange={(n) => onChange({ wholesaleBufferPct: n })} />
            <NumberField id="promo-buffer" label={t('inp.promoBuffer')} suffix="%" value={input.promoBufferPct} onChange={(n) => onChange({ promoBufferPct: n })} />
          </div>
          <UnknownToggle
            id="return-unknown"
            label={t('inp.returnUnknown')}
            checked={input.returnRateUnknown}
            onChange={(returnRateUnknown) => onChange({ returnRateUnknown })}
            benchmarkText={t('inp.benchmark', { value: `${(bench.returnRate * 100).toFixed(0)}%` })}
          />
          {!input.returnRateUnknown && (
            <NumberField id="return-rate" label={t('inp.returnRate')} suffix="%" value={input.returnRatePct} onChange={(n) => onChange({ returnRatePct: n })} />
          )}
          <UnknownToggle
            id="cac-unknown"
            label={t('inp.cacUnknown')}
            checked={input.cacUnknown}
            onChange={(cacUnknown) => onChange({ cacUnknown })}
            benchmarkText={t('inp.benchmark', { value: formatMoney(bench.cac, currency, { decimals: 0 }) })}
          />
          {!input.cacUnknown && (
            <NumberField id="cac" label={t('inp.cac')} prefix={symbol} value={moneyVal(input.cac)} onChange={setMoney('cac')} />
          )}
        </fieldset>

        <fieldset className="flex flex-col gap-3 border-t border-hairline pt-5">
          <legend className="sr-only">{t('inp.sec.competitors')}</legend>
          <div className="flex items-center justify-between">
            <SectionTitle step={3} title={t('inp.sec.competitors')} />
            <span className="num text-xs font-semibold text-slate-ink">{input.competitors.length}/5</span>
          </div>
          <Button
            variant="outline"
            onClick={handleDiscover}
            disabled={discovering || running}
            className="h-9 w-full border-ai/35 bg-ai-soft font-semibold text-ai shadow-elev-sm transition-colors hover:border-ai/60 hover:bg-ai/15 hover:text-ai"
          >
            {discovering ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Sparkles aria-hidden="true" />}
            {discovering ? t('inp.discovering') : t('inp.discover')}
          </Button>
          <ul className="flex flex-col gap-2" aria-busy={discovering}>
            {discovering
              ? Array.from({ length: 4 }, (_, i) => <li key={i} className="h-8 animate-pulse rounded-lg bg-hairline/70" />)
              : input.competitors.map((c, i) => (
                  <li key={c.id} className="flex items-center gap-2">
                    <Input
                      aria-label={t('inp.competitorName', { n: i + 1 })}
                      defaultValue={c.name}
                      onChange={(e) => updateCompetitor(c.id, { name: e.target.value })}
                      className="h-8 flex-1 border-hairline bg-surface text-obsidian shadow-elev-sm"
                    />
                    <div className="relative w-24">
                      <span className="pointer-events-none absolute top-1/2 start-2 -translate-y-1/2 text-xs font-medium text-slate-ink">
                        {symbol.trim()}
                      </span>
                      <Input
                        aria-label={t('inp.competitorPrice', { n: i + 1 })}
                        type="number"
                        min={0}
                        step="0.01"
                        defaultValue={moneyVal(c.price)}
                        onChange={(e) => updateCompetitor(c.id, { price: fromDisplay(Number.parseFloat(e.target.value) || 0, currency) })}
                        className={`h-8 border-hairline bg-surface text-obsidian shadow-elev-sm tabular-nums ${symbol.trim().length > 1 ? 'ps-9' : 'ps-5'}`}
                      />
                    </div>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label={t('inp.remove', { name: c.name || t('inp.removeFallback') })}
                      disabled={input.competitors.length <= 3}
                      onClick={() => onChange({ competitors: input.competitors.filter((x) => x.id !== c.id) })}
                      className="text-slate-ink hover:bg-surface hover:text-loss"
                    >
                      <Trash2 aria-hidden="true" />
                    </Button>
                  </li>
                ))}
          </ul>
          {input.competitors.length < 5 && !discovering && (
            <Button
              variant="ghost"
              size="sm"
              className="self-start text-slate-ink hover:bg-surface hover:text-obsidian"
              onClick={() => onChange({ competitors: [...input.competitors, { id: `n${Date.now()}`, name: '', price: 0 }] })}
            >
              <Plus data-icon="inline-start" aria-hidden="true" />
              {t('inp.add')}
            </Button>
          )}
        </fieldset>
      </div>

      <div className="border-t border-hairline bg-surface/90 p-4 backdrop-blur-xs">
        <Button
          size="lg"
          className="h-11 w-full bg-obsidian font-bold text-white shadow-elev-sm transition-colors hover:bg-obsidian-hover"
          onClick={onRun}
          disabled={running || discovering}
        >
          {running ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Play aria-hidden="true" />}
          {running ? t('inp.running') : t('inp.run')}
        </Button>
      </div>
    </aside>
  )
}
