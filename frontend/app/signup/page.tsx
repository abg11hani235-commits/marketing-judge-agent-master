'use client'

import { Suspense } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { Sparkles } from 'lucide-react'
import { AuthShell } from '@/components/auth/auth-shell'
import { isPlanId, useAuth, type PlanId } from '@/lib/auth/auth-context'
import { useCurrency } from '@/lib/currency-context'
import { useI18n } from '@/lib/i18n/provider'
import { getPlanById, type BillingCycle } from '@/lib/pricing/plans'

function SignupContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const { t, money } = useI18n()
  const { currency } = useCurrency()
  const { signup, loginWithGoogle, loginAsDemo } = useAuth()

  const planParam = searchParams.get('plan')
  const billingParam = searchParams.get('billing')
  const selectedPlan: PlanId | null = isPlanId(planParam) ? planParam : null
  const billing: BillingCycle = billingParam === 'monthly' ? 'monthly' : 'annual'

  const planMeta = selectedPlan ? getPlanById(selectedPlan) : null
  const unitUsd = planMeta
    ? billing === 'annual'
      ? planMeta.annualMonthlyUsd
      : planMeta.monthlyUsd
    : 0

  const selectedPlanBadge = planMeta ? (
    <div className="mb-1 inline-flex w-fit flex-wrap items-center gap-2 rounded-full border border-ai/25 bg-ai-soft px-3 py-1 text-xs font-bold text-ai">
      <Sparkles className="size-3.5 shrink-0" aria-hidden="true" />
      <span>
        {t('auth.selectedPlan', {
          plan: t(planMeta.nameKey),
          billing: t(billing === 'annual' ? 'pricing.annual' : 'pricing.monthly'),
        })}
      </span>
      <span className="num rounded-full bg-surface px-2 py-0.5 text-[11px] font-extrabold text-obsidian shadow-elev-sm">
        {money(unitUsd, currency, { decimals: 0 })}
        {t('pricing.perMonth')}
      </span>
    </div>
  ) : undefined

  return (
    <AuthShell
      mode="signup"
      selectedPlanBadge={selectedPlanBadge}
      onModeChange={(nextMode) => {
        router.push(nextMode === 'login' ? '/login' : '/signup')
      }}
      onSubmit={({ name, email, password }) => {
        signup(name ?? '', email, password, selectedPlan ?? 'starter')
        router.push('/dashboard')
      }}
      onGoogle={() => {
        loginWithGoogle(selectedPlan ?? 'pro')
        router.push('/dashboard')
      }}
      onDemoGuest={() => {
        loginAsDemo(selectedPlan ?? 'pro')
        router.push('/dashboard')
      }}
    />
  )
}

export default function SignupPage() {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-background" />}>
      <SignupContent />
    </Suspense>
  )
}
