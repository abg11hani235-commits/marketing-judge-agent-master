'use client'

import { CreditCard, Package, Rocket, ShieldAlert, Tag, Truck } from 'lucide-react'
import { useI18n } from '@/lib/i18n/provider'
import type { AnalysisResult, Currency } from '@/lib/types'
import { cn } from '@/lib/utils'
import { Pill } from './primitives'

function CardShell({
  label,
  icon,
  className,
  badge,
  children,
}: {
  label: string
  icon: React.ReactNode
  className?: string
  badge?: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <article className={cn('flex flex-col gap-4 rounded-xl border border-border bg-card p-5 shadow-xs', className)}>
      <header className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-2 text-xs font-medium text-muted-foreground [&_svg]:size-3.5">
          {icon}
          {label}
        </span>
        {badge}
      </header>
      {children}
    </article>
  )
}

export function DecisionCards({ result, currency }: { result: AnalysisResult; currency: Currency }) {
  const { t, money, unitLabel } = useI18n()
  const { hero, bundle, promo, isViable } = result
  const notApproved = !isViable && <Pill tone="danger">{t('badge.notApproved')}</Pill>
  const savePct = Math.round(bundle.savingsPct * 100)

  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <CardShell label={t('card.hero')} icon={<Tag />} badge={notApproved || <Pill>{hero.endingLabel}</Pill>}>
        <div className="flex flex-col gap-1">
          <span className="text-4xl font-semibold tracking-tight text-foreground tabular-nums">
            {money(hero.price, currency)}
          </span>
          <span className="text-sm text-muted-foreground tabular-nums">
            {'≈ '}
            <span className="font-medium text-foreground">{money(hero.perUseValue, currency)}</span>{' '}
            {t('card.perUse', { use: unitLabel(hero.useLabel) })}
          </span>
        </div>
        <div className="mt-auto flex items-center justify-between border-t border-border pt-3 text-xs">
          <span className="text-muted-foreground">{t('card.singleNets')}</span>
          <span className={cn('font-semibold tabular-nums', hero.singleUnitNetProfit < 0 ? 'text-danger-strong' : 'text-success-strong')}>
            {money(hero.singleUnitNetProfit, currency, { signed: true })}
          </span>
        </div>
      </CardShell>

      <CardShell
        label={t('card.bundle')}
        icon={<Package />}
        className={cn(bundle.mandatoryDefault && isViable && 'border-success ring-2 ring-success/20')}
        badge={
          notApproved ||
          (bundle.mandatoryDefault ? <Pill tone="success">{t('badge.mandatory')}</Pill> : <Pill>{t('badge.upsell')}</Pill>)
        }
      >
        <div className="flex flex-col gap-1">
          <span className="text-sm font-medium text-foreground">
            <bdi>{bundle.title}</bdi>
          </span>
          <div className="flex items-baseline gap-2">
            <span className="text-4xl font-semibold tracking-tight text-foreground tabular-nums">
              {money(bundle.price, currency)}
            </span>
            <span className="text-sm text-success-strong tabular-nums">{t('card.save', { pct: savePct })}</span>
          </div>
          <span className="text-xs text-muted-foreground tabular-nums">
            {bundle.units > 1
              ? t('card.unitsEach', { n: bundle.units, each: money(bundle.price / bundle.units, currency) })
              : t('card.addon')}
          </span>
        </div>
        <div className="mt-auto flex flex-wrap items-center gap-2 border-t border-border pt-3">
          <Pill>
            <Truck className="rtl:-scale-x-100" aria-hidden="true" />
            <span className="tabular-nums">
              {t('card.freeShip', { amount: money(bundle.freeShippingThreshold, currency, { decimals: 0 }) })}
            </span>
          </Pill>
          <Pill tone={bundle.bnpl ? 'success' : 'neutral'}>
            <CreditCard aria-hidden="true" />
            {bundle.bnpl ? t('card.bnplOn') : t('card.bnplOff')}
          </Pill>
        </div>
      </CardShell>

      <CardShell
        label={t('card.promo')}
        icon={<Rocket />}
        badge={<Pill tone={isViable ? 'dark' : 'danger'}>{promo.launchTactic}</Pill>}
      >
        <div className="flex flex-col gap-1">
          <span className="text-xs text-muted-foreground">{t('card.ceiling')}</span>
          <span className="text-4xl font-bold tracking-tight text-foreground tabular-nums" dir="ltr">
            <span className="block text-start">{Math.round(promo.maxDiscountPct * 100)}%</span>
          </span>
          <span className="text-xs text-muted-foreground">{t('card.ceilingNote')}</span>
        </div>
        <p className="mt-auto flex items-start gap-2 rounded-lg border border-warning/30 bg-warning-soft px-3 py-2 text-xs leading-relaxed text-warning-strong">
          <ShieldAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
          {promo.guardrail}
        </p>
      </CardShell>
    </div>
  )
}
