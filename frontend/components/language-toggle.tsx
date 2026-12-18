'use client'

import { useI18n } from '@/lib/i18n/provider'
import type { Language } from '@/lib/types'
import { cn } from '@/lib/utils'

const OPTIONS: { value: Language; label: string; className?: string }[] = [
  { value: 'en', label: 'EN' },
  { value: 'ar', label: 'عربي', className: 'font-arabic' },
]

export function LanguageToggle({ className }: { className?: string }) {
  const { lang, setLang, t } = useI18n()

  return (
    <div
      dir="ltr"
      role="group"
      aria-label={t('lang.switch')}
      className={cn('inline-flex h-8 shrink-0 items-center rounded-full border border-border bg-muted p-0.5', className)}
    >
      {OPTIONS.map((option, index) => {
        const active = lang === option.value
        return (
          <div key={option.value} className="flex items-center">
            {index > 0 && <span className="h-3.5 w-px bg-border" aria-hidden="true" />}
            <button
              type="button"
              lang={option.value}
              aria-pressed={active}
              onClick={() => setLang(option.value)}
              className={cn(
                'h-7 min-w-10 rounded-full px-2.5 text-xs font-semibold transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring/50',
                option.className,
                active ? 'bg-card text-foreground shadow-xs' : 'text-muted-foreground hover:text-foreground',
              )}
            >
              {option.label}
            </button>
          </div>
        )
      })}
    </div>
  )
}
