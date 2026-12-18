'use client'

import { CreditCard, Package, Rocket, ShieldAlert, Tag, Truck } from 'lucide-react'
import { localizeEndingLabel, localizeGuardrail, localizeLaunchTactic } from '@/lib/i18n'
import { useI18n } from '@/lib/i18n/provider'
import type { AnalysisResult, Currency } from '@/lib/types'
import { cn } from '@/lib/utils'
import { Pill } from './primitives'

function CardShell({
  label,
  icon,
  className,
  badge,
  inverted = false,
  index = 0,
  children,
}: {
  label: string
  icon: React.ReactNode
  className?: string
  badge?: React.ReactNode
  inverted?: boolean
  index?: number
  children: React.ReactNode
}) {
  return (
    <article
      style={{ ['--i' as string]: index }}
      className={cn(
        'rise-in relative flex flex-col gap-4 overflow-hidden rounded-2xl border p-6 transition-shadow',
        inverted
          ? 'border-margin bg-margin text-white shadow-elev-lg'
          : 'border-hairline bg-surface text-obsidian shadow-elev',
        className,
      )}
    >
      {inverted && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(70%_80%_at_100%_0%,rgb(255_255_255/0.2),transparent_70%)]"
        />
      )}
      <header className="relative flex items-center justify-between gap-2">
        <span
          className={cn(
            'flex items-center gap-2 text-xs font-bold [&_svg]:size-3.5',
            inverted ? 'text-white/90' : 'text-slate-ink',
          )}
        >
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
  const { lang, t, money, unitLabel } = useI18n()
  const { hero, bundle, promo, isViable } = result
  const notApproved = !isViable && <Pill tone="danger">{t('badge.notApproved')}</Pill>
  const savePct = Math.round(bundle.savingsPct * 100)
  const highlightBundle = isViable && bundle.mandatoryDefault

  const endingLabel = localizeEndingLabel(lang, hero.endingLabel)
  const launchTactic = localizeLaunchTactic(lang, promo.launchTactic)
  const guardrailText = localizeGuardrail(lang, promo.guardrail, bundle.title)

  return (
    <div className="grid gap-4 lg:grid-cols-3">
      {/* Card 1: Hero Single-Unit Price */}
      <CardShell
        index={1}
        label={t('card.hero')}
        icon={<Tag />}
        badge={notApproved || <Pill tone="neutral">{endingLabel}</Pill>}
      >
        <div className="relative flex flex-col gap-1.5">
          <span className="num text-4xl font-extrabold tracking-tight text-obsidian">
            {money(hero.price, currency)}
          </span>
          <span className="text-sm text-slate-ink">
            {'≈ '}
            <span className="num font-semibold text-obsidian">{money(hero.perUseValue, currency)}</span>{' '}
            {t('card.perUse', { use: unitLabel(hero.useLabel) })}
          </span>
        </div>
        <div className="relative mt-auto flex items-center justify-between border-t border-hairline pt-3.5 text-xs">
          <span className="font-medium text-slate-ink">{t('card.singleNets')}</span>
          <span
            className={cn(
              'num font-bold',
              hero.singleUnitNetProfit < 0 ? 'text-loss' : 'text-margin-ink',
            )}
          >
            {money(hero.singleUnitNetProfit, currency, { signed: true })}
          </span>
        </div>
      </CardShell>

      {/* Card 2: Recommended Primary Bundle (Precision Emerald Highlight) */}
      <CardShell
        index={2}
        label={t('card.bundle')}
        icon={<Package />}
        inverted={highlightBundle}
        className={cn(!highlightBundle && isViable && 'border-margin/40 ring-2 ring-margin/15')}
        badge={
          notApproved ||
          (bundle.mandatoryDefault ? (
            <span className="inline-flex h-5 items-center rounded-full bg-obsidian px-2.5 text-[11px] font-bold whitespace-nowrap text-white">
              {t('badge.mandatory')}
            </span>
          ) : (
            <Pill tone="success">{t('badge.upsell')}</Pill>
          ))
        }
      >
        <div className="relative flex flex-col gap-1.5">
          <span className={cn('text-sm font-bold', highlightBundle ? 'text-white' : 'text-obsidian')}>
            <bdi>{bundle.title}</bdi>
          </span>
          <div className="flex flex-wrap items-baseline gap-2.5">
            <span className={cn('num text-4xl font-extrabold tracking-tight', highlightBundle ? 'text-white' : 'text-obsidian')}>
              {money(bundle.price, currency)}
            </span>
            {savePct > 0 && (
              <span
                className={cn(
                  'rounded-md px-2 py-0.5 text-xs font-bold tabular-nums',
                  highlightBundle ? 'bg-obsidian/25 text-white ring-1 ring-white/25' : 'bg-margin-soft text-margin-ink',
                )}
              >
                {t('card.save', { pct: savePct })}
              </span>
            )}
          </div>
          <span className={cn('text-xs font-medium', highlightBundle ? 'text-white/85' : 'text-slate-ink')}>
            {bundle.units > 1
              ? t('card.unitsEach', { n: bundle.units, each: money(bundle.price / bundle.units, currency) })
              : t('card.addon')}
          </span>
        </div>
        <div
          className={cn(
            'relative mt-auto flex flex-wrap items-center gap-2 border-t pt-3.5',
            highlightBundle ? 'border-white/25' : 'border-hairline',
          )}
        >
          <span
            className={cn(
              'inline-flex h-6 items-center gap-1.5 rounded-full px-2.5 text-[11px] font-semibold',
              highlightBundle
                ? 'bg-obsidian/25 text-white ring-1 ring-white/20'
                : 'border border-hairline bg-mist text-obsidian',
            )}
          >
            <Truck className="size-3 rtl:-scale-x-100" aria-hidden="true" />
            <span className="tabular-nums">
              {t('card.freeShip', { amount: money(bundle.freeShippingThreshold, currency, { decimals: 0 }) })}
            </span>
          </span>
          <span
            className={cn(
              'inline-flex h-6 items-center gap-1.5 rounded-full px-2.5 text-[11px] font-semibold',
              highlightBundle
                ? 'bg-obsidian/25 text-white ring-1 ring-white/20'
                : bundle.bnpl
                  ? 'border border-margin/25 bg-margin-soft text-margin-ink'
                  : 'border border-hairline bg-mist text-slate-ink',
            )}
          >
            <CreditCard className="size-3" aria-hidden="true" />
            {bundle.bnpl ? t('card.bnplOn') : t('card.bnplOff')}
          </span>
        </div>
      </CardShell>

      {/* Card 3: Launch Promo Rulebook (Signal Amber Accent) */}
      <CardShell
        index={3}
        label={t('card.promo')}
        icon={<Rocket />}
        className="border-risk/30 bg-risk-soft/55"
        badge={<Pill tone={isViable ? 'dark' : 'danger'}>{launchTactic}</Pill>}
      >
        <div className="relative flex flex-col gap-1">
          <span className="text-xs font-semibold text-slate-ink">{t('card.ceiling')}</span>
          <span className="num text-4xl font-extrabold tracking-tight text-obsidian">
            {Math.round(promo.maxDiscountPct * 100)}%
          </span>
          <span className="text-xs text-slate-ink">{t('card.ceilingNote')}</span>
        </div>
        <p className="relative mt-auto flex items-start gap-2 rounded-xl border border-risk/35 bg-surface px-3.5 py-2.5 text-xs font-medium leading-relaxed text-risk-ink shadow-elev-sm">
          <ShieldAlert className="mt-0.5 size-4 shrink-0 text-risk" aria-hidden="true" />
          <span>{guardrailText}</span>
        </p>
      </CardShell>
    </div>
  )
}
