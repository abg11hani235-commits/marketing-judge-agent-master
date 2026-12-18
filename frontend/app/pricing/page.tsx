'use client'

import { useState } from 'react'
import Link from 'next/link'
import { ArrowLeft, ArrowRight, Check, ChevronDown, Minus } from 'lucide-react'
import { MarginJudgeLogo, MarginJudgeMark } from '@/components/brand/marginjudge-logo'
import { LanguageToggle } from '@/components/language-toggle'
import { PricingSection } from '@/components/pricing/pricing-section'
import { getUserInitials, useAuth } from '@/lib/auth/auth-context'
import { useI18n } from '@/lib/i18n/provider'
import { COMPARISON_ROWS, PRICING_FAQ_ITEMS, type ComparisonCell } from '@/lib/pricing/plans'
import { cn } from '@/lib/utils'

function MatrixCell({ cell, highlight = false }: { cell: ComparisonCell; highlight?: boolean }) {
  const { t } = useI18n()
  if (typeof cell === 'boolean') {
    return cell ? (
      <span
        className={cn(
          'inline-flex size-6 items-center justify-center rounded-full',
          highlight ? 'bg-margin text-white shadow-elev-sm' : 'bg-margin-soft text-margin-ink',
        )}
      >
        <Check className="size-3.5" strokeWidth={3} aria-hidden="true" />
      </span>
    ) : (
      <Minus className="mx-auto size-4 text-slate-ink/40" aria-hidden="true" />
    )
  }
  return (
    <span className={cn('text-xs font-bold', highlight ? 'text-obsidian' : 'text-slate-ink')}>
      {t(cell)}
    </span>
  )
}

export default function PricingPage() {
  const { lang, isRtl, t } = useI18n()
  const { user, isHydrated } = useAuth()
  const [openFaq, setOpenFaq] = useState<number | null>(0)
  const ArrowIcon = isRtl ? ArrowLeft : ArrowRight

  return (
    <div className="flex min-h-dvh flex-col bg-canvas text-obsidian">
      {/* Institutional Navbar */}
      <header className="sticky top-0 z-30 border-b border-hairline bg-surface/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 lg:px-6">
          <Link
            href="/"
            aria-label={t('nav.home')}
            className="flex items-center rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-ai/40"
          >
            <MarginJudgeLogo locale={lang} size={32} tagline={false} />
          </Link>

          <nav aria-label={t('nav.primary')} className="hidden items-center gap-6 text-sm text-slate-ink md:flex">
            <Link href="/#problem" className="transition-colors hover:text-obsidian">
              {t('nav.how')}
            </Link>
            <Link href="/#architecture" className="transition-colors hover:text-obsidian">
              {t('nav.arch')}
            </Link>
            <Link href="/pricing" className="font-bold text-obsidian">
              {t('nav.pricing')}
            </Link>
            <Link href="/dashboard?preset=nile-roast" className="transition-colors hover:text-obsidian">
              {t('nav.demo')}
            </Link>
          </nav>

          <div className="flex items-center gap-2">
            <LanguageToggle />
            {isHydrated && user ? (
              <Link
                href="/dashboard"
                className="inline-flex h-8 items-center gap-2 rounded-lg bg-obsidian px-3 text-sm font-semibold whitespace-nowrap text-white transition-colors hover:bg-obsidian-hover"
              >
                <span className="flex size-5 items-center justify-center rounded-full bg-white/15 text-[10px] font-bold">
                  {getUserInitials(user.name)}
                </span>
                <span>{t('nav.launch')}</span>
                <ArrowIcon className="size-3.5" aria-hidden="true" />
              </Link>
            ) : (
              <>
                <Link
                  href="/login"
                  className="inline-flex h-8 items-center rounded-lg border border-hairline bg-surface px-3 text-sm font-semibold whitespace-nowrap text-obsidian transition-colors hover:bg-mist"
                >
                  {t('auth.signIn')}
                </Link>
                <Link
                  href="/signup"
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-obsidian px-3.5 text-sm font-semibold whitespace-nowrap text-white transition-colors hover:bg-obsidian-hover"
                >
                  {t('auth.getStarted')}
                  <ArrowIcon className="size-3.5" aria-hidden="true" />
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1">
        <PricingSection id="plans" className="pt-14 pb-12" />

        {/* Feature Comparison Matrix */}
        <section className="border-y border-hairline bg-surface">
          <div className="mx-auto max-w-6xl px-4 py-16 lg:px-6">
            <div className="mb-8 flex flex-col gap-2">
              <span className="text-xs font-bold tracking-wide text-ai uppercase">
                {t('pricing.compare.eyebrow')}
              </span>
              <h2 className="text-2xl font-extrabold tracking-tight text-obsidian sm:text-3xl">
                {t('pricing.compare.title')}
              </h2>
            </div>

            <div className="overflow-x-auto rounded-2xl border border-hairline bg-surface shadow-elev">
              <table className="w-full min-w-[600px] text-sm">
                <thead>
                  <tr className="border-b border-hairline bg-mist/70 text-xs font-bold text-obsidian">
                    <th scope="col" className="px-5 py-4 text-start">
                      {t('pricing.compare.feature')}
                    </th>
                    <th scope="col" className="px-4 py-4 text-center">
                      {t('plan.starter.short')}
                    </th>
                    <th scope="col" className="bg-ai-soft/60 px-4 py-4 text-center text-ai">
                      {t('pricing.pro.name')}
                    </th>
                    <th scope="col" className="px-4 py-4 text-center">
                      {t('plan.agency.short')}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {COMPARISON_ROWS.map((row) => (
                    <tr key={row.featureKey} className="border-b border-hairline last:border-0">
                      <th scope="row" className="px-5 py-3.5 text-start font-semibold text-obsidian">
                        {t(row.featureKey)}
                      </th>
                      <td className="px-4 py-3.5 text-center">
                        <MatrixCell cell={row.starter} />
                      </td>
                      <td className="bg-ai-soft/25 px-4 py-3.5 text-center">
                        <MatrixCell cell={row.pro} highlight />
                      </td>
                      <td className="px-4 py-3.5 text-center">
                        <MatrixCell cell={row.agency} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        {/* Bilingual 4-Question FAQ */}
        <section className="mx-auto max-w-4xl px-4 py-16 lg:px-6">
          <div className="mb-8 flex flex-col items-center gap-2 text-center">
            <span className="text-xs font-bold tracking-wide text-margin-ink uppercase">
              {t('pricing.faq.eyebrow')}
            </span>
            <h2 className="text-2xl font-extrabold tracking-tight text-obsidian sm:text-3xl">
              {t('pricing.faq.title')}
            </h2>
          </div>

          <div className="flex flex-col gap-3">
            {PRICING_FAQ_ITEMS.map((item, idx) => {
              const isOpen = openFaq === idx
              return (
                <div
                  key={item.qKey}
                  className="overflow-hidden rounded-2xl border border-hairline bg-surface shadow-elev-sm"
                >
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="focus-ring flex w-full items-center justify-between gap-4 px-5 py-4 text-start text-sm font-bold text-obsidian transition-colors hover:bg-mist/50"
                  >
                    <span>{t(item.qKey)}</span>
                    <ChevronDown
                      className={cn(
                        'size-4 shrink-0 text-slate-ink transition-transform duration-200',
                        isOpen && 'rotate-180 text-ai',
                      )}
                      aria-hidden="true"
                    />
                  </button>
                  {isOpen && (
                    <div className="border-t border-hairline bg-mist/30 px-5 py-4 text-sm leading-relaxed text-slate-ink">
                      {t(item.aKey)}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </section>
      </main>

      <footer className="border-t border-hairline bg-surface">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-4 py-6 text-xs text-slate-ink sm:flex-row lg:px-6">
          <div className="flex items-center gap-2">
            <MarginJudgeMark size={20} />
            <span className="font-semibold text-obsidian">{t('brand.name')}</span>
            <span>· {t('footer.tagline')}</span>
          </div>
          <span>{t('footer.rights')}</span>
        </div>
      </footer>
    </div>
  )
}
