'use client'

import Link from 'next/link'
import { Check, ChevronDown, CreditCard, FileDown, FlaskConical, LogIn, LogOut } from 'lucide-react'
import { MarginJudgeLogo } from '@/components/brand/marginjudge-logo'
import { LanguageToggle } from '@/components/language-toggle'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { getUserInitials, useAuth } from '@/lib/auth/auth-context'
import type { TranslationKey } from '@/lib/i18n'
import { useI18n } from '@/lib/i18n/provider'
import { PRESETS } from '@/lib/presets'
import type { Currency } from '@/lib/types'
import { cn } from '@/lib/utils'
import { Pill } from './primitives'

const CURRENCY_VALUES: Currency[] = ['EGP', 'USD', 'SAR', 'EUR']

export function SiteHeader({
  activePresetId,
  onPreset,
  currency,
  onCurrency,
  disabled,
}: {
  activePresetId: string | null
  onPreset: (id: string) => void
  currency: Currency
  onCurrency: (c: Currency) => void
  disabled: boolean
}) {
  const { lang, t } = useI18n()
  const { user, isHydrated, logout } = useAuth()
  const currencyItems = CURRENCY_VALUES.map((value) => ({ value, label: t(`currency.${value}` as TranslationKey) }))
  const activePreset = PRESETS.find((p) => p.id === activePresetId)
  const firstName = user?.name.split(/\s+/)[0] ?? ''

  return (
    <header className="sticky top-0 z-30 border-b border-border bg-card/95 backdrop-blur print:static">
      <div className="flex min-h-[61px] flex-wrap items-center justify-between gap-x-3 gap-y-2 px-4 py-2.5 lg:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <Link
            href="/"
            aria-label={t('header.home')}
            className="flex items-center rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
          >
            <MarginJudgeLogo locale={lang} size={30} tagline={false} />
          </Link>
          <span className="hidden rounded-full border border-border bg-muted px-2 py-0.5 text-[11px] font-medium whitespace-nowrap text-muted-foreground xl:inline">
            {t('header.badge')}
          </span>
        </div>

        <div className="flex items-center gap-2 print:hidden">
          <DropdownMenu>
            <DropdownMenuTrigger
              disabled={disabled}
              aria-label={t('header.presets')}
              className="inline-flex h-8 items-center gap-2 rounded-lg border border-input bg-card px-2.5 text-sm font-medium whitespace-nowrap text-foreground outline-none transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50"
            >
              <FlaskConical className="size-4 text-muted-foreground" aria-hidden="true" />
              <span className="hidden sm:inline">{t('header.presets')}</span>
              <ChevronDown className="size-3.5 text-muted-foreground" aria-hidden="true" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-72 min-w-72">
              <DropdownMenuGroup>
                <DropdownMenuLabel>{t('header.presets.label')}</DropdownMenuLabel>
                {PRESETS.map((p) => {
                  const active = p.id === activePreset?.id
                  return (
                    <DropdownMenuItem key={p.id} onClick={() => onPreset(p.id)} className="items-center justify-between gap-3 py-2">
                      <span className="flex min-w-0 flex-col gap-1">
                        <span className="truncate text-sm font-medium text-foreground">{p.label}</span>
                        <Pill className={cn('w-fit', active && 'border-success/25 bg-success-soft text-success-strong')}>
                          {t(`preset.${p.id}.tag` as TranslationKey)}
                        </Pill>
                      </span>
                      {active && <Check className="size-4 shrink-0 text-success-strong" aria-hidden="true" />}
                    </DropdownMenuItem>
                  )
                })}
              </DropdownMenuGroup>
            </DropdownMenuContent>
          </DropdownMenu>

          <Select items={currencyItems} value={currency} onValueChange={(v) => v && onCurrency(v as Currency)}>
            <SelectTrigger aria-label={t('header.currency')} className="w-28 bg-card">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {currencyItems.map((c) => (
                <SelectItem key={c.value} value={c.value}>
                  {c.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <LanguageToggle />

          <Button onClick={() => window.print()} aria-label={t('header.export')} className="whitespace-nowrap">
            <FileDown data-icon="inline-start" aria-hidden="true" />
            <span className="hidden lg:inline">{t('header.export')}</span>
          </Button>

          {isHydrated && user ? (
            <DropdownMenu>
              <DropdownMenuTrigger
                aria-label={t('auth.account')}
                className="inline-flex h-8 items-center gap-2 rounded-full border border-border bg-card ps-1 pe-2.5 text-xs font-semibold text-foreground outline-none transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring/50"
              >
                <span className="flex size-6 items-center justify-center rounded-full bg-obsidian text-[11px] font-bold text-white">
                  {getUserInitials(user.name)}
                </span>
                <span className="hidden max-w-24 truncate sm:inline">{firstName}</span>
                <span
                  className={cn(
                    'hidden rounded-full px-1.5 py-0.5 text-[10px] font-bold md:inline',
                    user.plan === 'pro'
                      ? 'bg-ai-soft text-ai'
                      : user.plan === 'agency'
                        ? 'bg-margin-soft text-margin-ink'
                        : 'bg-mist text-slate-ink',
                  )}
                >
                  {t(`plan.${user.plan}.short` as TranslationKey)}
                </span>
                <ChevronDown className="size-3 text-muted-foreground" aria-hidden="true" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-60">
                <DropdownMenuGroup>
                  <DropdownMenuLabel className="flex flex-col gap-1 py-1.5">
                    <span className="flex items-center justify-between gap-2 text-sm font-semibold text-foreground">
                      <span className="truncate">{user.name}</span>
                      <span
                        className={cn(
                          'shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold',
                          user.plan === 'pro'
                            ? 'bg-ai-soft text-ai'
                            : user.plan === 'agency'
                              ? 'bg-margin-soft text-margin-ink'
                              : 'bg-mist text-slate-ink',
                        )}
                      >
                        {t(`plan.${user.plan}.short` as TranslationKey)}
                      </span>
                    </span>
                    <span className="truncate text-xs font-normal text-muted-foreground" dir="ltr">
                      {user.email}
                    </span>
                    {user.isDemo && (
                      <span className="w-fit rounded bg-ai-soft px-1.5 py-0.5 text-[10px] font-bold text-ai">
                        {t('auth.demoBadge')}
                      </span>
                    )}
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem className="p-0">
                    <Link
                      href="/pricing"
                      className="flex w-full items-center gap-2 px-2 py-1.5 text-xs font-semibold text-obsidian"
                    >
                      <CreditCard className="size-3.5 text-ai" aria-hidden="true" />
                      {t('auth.managePlan')}
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={logout} className="gap-2 text-danger-strong focus:text-danger-strong">
                    <LogOut className="size-3.5" aria-hidden="true" />
                    {t('auth.signOut')}
                  </DropdownMenuItem>
                </DropdownMenuGroup>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : (
            <Link
              href="/login"
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-card px-2.5 text-xs font-semibold whitespace-nowrap text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
            >
              <LogIn className="size-3.5 text-muted-foreground" aria-hidden="true" />
              <span className="hidden sm:inline">{t('auth.signIn')}</span>
            </Link>
          )}
        </div>
      </div>
    </header>
  )
}
