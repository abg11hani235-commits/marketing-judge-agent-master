import { cn } from '@/lib/utils'

export type LogoVariant = 'primary' | 'reversed' | 'icon'

type MarkProps = {
  /** `reversed` is for Deep Obsidian Navy surfaces. */
  tone?: 'primary' | 'reversed'
  size?: number
  className?: string
}

/**
 * Prism-equilibrium mark: two mirrored facets of one prism, split by a precise vertical gap.
 * The Royal Indigo diamond sits on the axis of balance, the point where six agents converge on one verdict.
 */
export function MarginJudgeMark({ tone = 'primary', size = 40, className }: MarkProps) {
  const reversed = tone === 'reversed'
  const ink = reversed ? '#ffffff' : 'var(--obsidian)'
  const node = reversed ? 'var(--ai-glow)' : 'var(--ai)'

  return (
    <svg
      role="img"
      aria-label="MarginJudge AI"
      width={size}
      height={size}
      viewBox="0 0 48 48"
      className={cn('shrink-0', className)}
    >
      <path d="M22.4 5.5 4.6 41.5a1 1 0 0 0 .9 1.5h16.9V5.5Z" fill={ink} />
      <path d="M25.6 5.5l17.8 36a1 1 0 0 1-.9 1.5H25.6V5.5Z" fill={ink} fillOpacity={reversed ? 0.62 : 0.82} />
      <path d="M24 17.5 29.5 25 24 32.5 18.5 25 24 17.5Z" fill={node} />
      <path d="M24 17.5 29.5 25 24 32.5 18.5 25 24 17.5Z" fill="none" stroke={reversed ? '#0f172a' : '#ffffff'} strokeWidth="1.6" strokeLinejoin="round" />
    </svg>
  )
}

type LogoProps = {
  variant?: LogoVariant
  locale?: 'en' | 'ar'
  /** Height of the mark in px; the wordmark scales with it. */
  size?: number
  /** Show the Arabic descriptor under the wordmark. Defaults to on for the Arabic locale. */
  tagline?: boolean
  className?: string
}

export const ARABIC_TAGLINE = 'محرك ذكاء التسعير متعدد الوكلاء'

export function MarginJudgeLogo({ variant = 'primary', locale = 'en', size = 40, tagline, className }: LogoProps) {
  if (variant === 'icon') {
    return <MarginJudgeMark size={size} className={className} />
  }

  const reversed = variant === 'reversed'
  const showTagline = tagline ?? locale === 'ar'
  const textSize = Math.round(size * 0.56)

  return (
    <span
      className={cn('inline-flex items-center gap-3', className)}
      aria-label={showTagline ? `MarginJudge AI — ${ARABIC_TAGLINE}` : 'MarginJudge AI'}
      role="img"
    >
      <MarginJudgeMark tone={reversed ? 'reversed' : 'primary'} size={size} />
      <span aria-hidden="true" className="flex flex-col items-start gap-1.5">
        <span dir="ltr" className="flex items-center gap-1.5 leading-none" style={{ fontSize: textSize }}>
          <span className="font-sans font-extrabold tracking-tight">
            <span className={reversed ? 'text-margin-glow' : 'text-margin'}>Margin</span>
            <span className={reversed ? 'text-white' : 'text-obsidian'}>Judge</span>
          </span>
          <span
            className={cn(
              'rounded-md px-1.5 py-1 font-sans font-extrabold tracking-wider',
              reversed ? 'bg-ai text-white' : 'bg-ai-soft text-ai',
            )}
            style={{ fontSize: Math.max(textSize * 0.5, 10) }}
          >
            AI
          </span>
        </span>
        {showTagline && (
          <span
            dir="rtl"
            lang="ar"
            className={cn('font-arabic font-medium leading-none', reversed ? 'text-white/75' : 'text-slate-ink')}
            style={{ fontSize: Math.max(Math.round(size * 0.32), 12) }}
          >
            {ARABIC_TAGLINE}
          </span>
        )}
      </span>
    </span>
  )
}
