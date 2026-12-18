'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowLeft, ArrowRight, Check, Globe2, Sparkles } from 'lucide-react'
import { ContourLines } from '@/components/brand/contour-lines'
import { useAuth, type PlanId } from '@/lib/auth/auth-context'
import { SUPPORTED_CURRENCIES, useCurrency } from '@/lib/currency-context'
import type { TranslationKey } from '@/lib/i18n'
import { useI18n } from '@/lib/i18n/provider'
import { PRICING_PLANS, type BillingCycle } from '@/lib/pricing/plans'
import { cn } from '@/lib/utils'

interface PricingSectionProps {
  id?: string
  className?: string
  showEyebrow?: boolean
}

export function PricingSection({ id = 'pricing', className, showEyebrow = true }: PricingSectionProps) {
  const router = useRouter()
  const { isRtl, t, money } = useI18n()
  const { currency, setCurrency } = useCurrency()
  const { user, isHydrated, setPlan } = useAuth()
  const [billing, setBilling] = useState<BillingCycle>('annual')
  const ArrowIcon = isRtl ? ArrowLeft : ArrowRight

  function handleSelectPlan(planId: PlanId) {
    if (isHydrated && user) {
      setPlan(planId)
      router.push('/dashboard')
      return
    }
    router.push(`/signup?plan=${planId}&billing=${billing}`)
  }

  return (
    <section id={id} className={cn('mx-auto max-w-6xl px-4 py-16 lg:px-6 lg:py-20', className)}>
      <div className="flex flex-col items-center text-center">
        {showEyebrow && (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-ai/25 bg-ai-soft px-3 py-1 text-xs font-bold text-ai">
            <Sparkles className="size-3" aria-hidden="true" />
            {t('pricing.eyebrow')}
          </span>
        )}
        <h2 className="mt-3 max-w-2xl text-3xl font-extrabold tracking-tight text-obsidian text-balance sm:text-4xl">
          {t('pricing.title')}
        </h2>
        <p className="mt-3 max-w-xl text-sm leading-relaxed text-slate-ink text-pretty sm:text-base">
          {t('pricing.subtitle')}
        </p>

        {/* Billing Cycle Toggle + Currency Switcher */}
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <div
            role="group"
            aria-label={t('pricing.eyebrow')}
            className="inline-flex items-center gap-1 rounded-xl border border-hairline bg-mist p-1 shadow-elev-sm"
          >
            <button
              type="button"
              aria-pressed={billing === 'monthly'}
              onClick={() => setBilling('monthly')}
              className={cn(
                'focus-ring h-9 rounded-lg px-4 text-xs font-bold transition-colors',
                billing === 'monthly'
                  ? 'bg-surface text-obsidian shadow-elev-sm'
                  : 'text-slate-ink hover:text-obsidian',
              )}
            >
              {t('pricing.monthly')}
            </button>
            <button
              type="button"
              aria-pressed={billing === 'annual'}
              onClick={() => setBilling('annual')}
              className={cn(
                'focus-ring inline-flex h-9 items-center gap-2 rounded-lg px-4 text-xs font-bold transition-colors',
                billing === 'annual'
                  ? 'bg-surface text-obsidian shadow-elev-sm'
                  : 'text-slate-ink hover:text-obsidian',
              )}
            >
              <span>{t('pricing.annual')}</span>
              <span className="rounded-full bg-margin-soft px-2 py-0.5 text-[10px] font-extrabold text-margin-ink">
                {t('pricing.save20')}
              </span>
            </button>
          </div>

          <div
            dir="ltr"
            role="group"
            aria-label={t('pricing.currencyLabel')}
            className="inline-flex items-center gap-1 rounded-xl border border-hairline bg-surface p-1 shadow-elev-sm"
          >
            <span className="flex items-center px-2 text-slate-ink" aria-hidden="true">
              <Globe2 className="size-3.5" />
            </span>
            {SUPPORTED_CURRENCIES.map((code) => {
              const active = currency === code
              return (
                <button
                  key={code}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setCurrency(code)}
                  className={cn(
                    'num focus-ring h-9 rounded-lg px-2.5 text-xs font-bold transition-colors',
                    active
                      ? 'bg-obsidian text-white shadow-elev-sm'
                      : 'text-slate-ink hover:bg-mist hover:text-obsidian',
                  )}
                >
                  {code}
                </button>
              )
            })}
          </div>
        </div>
      </div>

      {/* 3 Responsive Tier Cards */}
      <div className="mt-10 grid gap-6 lg:grid-cols-3 lg:items-stretch">
        {PRICING_PLANS.map((plan, index) => {
          const isPro = Boolean(plan.popular)
          const unitUsd = billing === 'annual' ? plan.annualMonthlyUsd : plan.monthlyUsd
          const annualTotalUsd = plan.annualMonthlyUsd * 12
          const isCurrent = Boolean(isHydrated && user && user.plan === plan.id)
          const priceDisplay = money(unitUsd, currency, { decimals: 0 })
          const annualTotalDisplay = money(annualTotalUsd, currency, { decimals: 0 })

          const ctaLabel = isCurrent
            ? t('pricing.currentPlan')
            : isHydrated && user
              ? t('pricing.switchToPlan', { plan: t(plan.shortKey) })
              : t(plan.ctaKey)

          return (
            <article
              key={plan.id}
              style={{ ['--i' as string]: index + 1 }}
              className={cn(
                'rise-in relative flex flex-col justify-between gap-6 overflow-hidden rounded-2xl border p-6 sm:p-7',
                isPro
                  ? 'border-obsidian bg-obsidian text-white shadow-elev-lg lg:-my-2 lg:py-9'
                  : 'border-hairline bg-surface text-obsidian shadow-elev',
              )}
            >
              {isPro && <ContourLines lines={10} seed={1.8} accent className="text-white/10" />}

              <div className="relative flex flex-col gap-5">
                <header className="flex items-start justify-between gap-3">
                  <div className="flex flex-col gap-1">
                    <h3 className={cn('text-lg font-extrabold', isPro ? 'text-white' : 'text-obsidian')}>
                      {t(plan.nameKey)}
                    </h3>
                    <p className={cn('text-xs leading-relaxed', isPro ? 'text-white/75' : 'text-slate-ink')}>
                      {t(plan.descKey)}
                    </p>
                  </div>
                  {isPro && (
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-ai px-2.5 py-1 text-[11px] font-bold text-white shadow-elev-sm">
                      <Sparkles className="size-3" aria-hidden="true" />
                      {t('pricing.popular')}
                    </span>
                  )}
                </header>

                <div className="flex flex-col gap-1">
                  <div className="flex items-baseline gap-1.5">
                    <span className={cn('num text-4xl font-extrabold tracking-tight', isPro ? 'text-white' : 'text-obsidian')}>
                      {priceDisplay}
                    </span>
                    <span className={cn('text-xs font-semibold', isPro ? 'text-white/70' : 'text-slate-ink')}>
                      {t('pricing.perMonth')}
                    </span>
                  </div>
                  <p className={cn('text-xs font-medium', isPro ? 'text-margin-glow' : 'text-slate-ink')}>
                    {unitUsd === 0
                      ? t('pricing.freeForever')
                      : billing === 'annual'
                        ? t('pricing.billedAnnually', { total: annualTotalDisplay })
                        : `${t('pricing.monthly')} · ${t(`currency.${currency}` as TranslationKey)}`}
                  </p>
                </div>

                <ul
                  className={cn(
                    'flex flex-col gap-3 border-t pt-5 text-sm',
                    isPro ? 'border-white/15 text-white/90' : 'border-hairline text-obsidian',
                  )}
                >
                  {plan.featureKeys.map((fKey) => (
                    <li key={fKey} className="flex items-start gap-2.5 leading-snug">
                      <span
                        className={cn(
                          'mt-0.5 flex size-4.5 shrink-0 items-center justify-center rounded-full',
                          isPro ? 'bg-margin/25 text-margin-glow' : 'bg-margin-soft text-margin-ink',
                        )}
                      >
                        <Check className="size-3" strokeWidth={3} aria-hidden="true" />
                      </span>
                      <span>{t(fKey)}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <button
                type="button"
                onClick={() => handleSelectPlan(plan.id)}
                className={cn(
                  'focus-ring relative mt-2 inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl px-4 text-sm font-bold shadow-elev-sm transition-colors',
                  isPro
                    ? 'bg-margin text-white hover:bg-margin-ink'
                    : isCurrent
                      ? 'border border-margin/35 bg-margin-soft text-margin-ink hover:bg-margin-soft/80'
                      : 'bg-obsidian text-white hover:bg-obsidian-hover',
                )}
              >
                <span>{ctaLabel}</span>
                <ArrowIcon className="size-4" aria-hidden="true" />
              </button>
            </article>
          )
        })}
      </div>
    </section>
  )
}
