'use client'

import Link from 'next/link'
import { Check, ChevronDown, FileDown, FlaskConical, Scale } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { LanguageToggle } from '@/components/language-toggle'
import { useI18n } from '@/lib/i18n/provider'
import type { TranslationKey } from '@/lib/i18n'
import { PRESETS } from '@/lib/presets'
import type { Currency } from '@/lib/types'
import { cn } from '@/lib/utils'
import { Pill } from './primitives'

const CURRENCY_VALUES: Currency[] = ['USD', 'EGP', 'SAR', 'EUR']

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
  const { t } = useI18n()
  const currencyItems = CURRENCY_VALUES.map((value) => ({ value, label: t(`currency.${value}` as TranslationKey) }))
  const activePreset = PRESETS.find((p) => p.id === activePresetId)

  return (
    <header className="sticky top-0 z-30 border-b border-border bg-card/95 backdrop-blur print:static">
      <div className="flex min-h-[61px] flex-wrap items-center justify-between gap-x-3 gap-y-2 px-4 py-2.5 lg:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <Link
            href="/"
            aria-label={t('header.home')}
            className="flex items-center gap-2.5 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
          >
            <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <Scale className="size-4" aria-hidden="true" />
            </span>
            <span className="text-base font-semibold tracking-tight whitespace-nowrap text-foreground">
              {t('brand.name')}
            </span>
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
        </div>
      </div>
    </header>
  )
}
