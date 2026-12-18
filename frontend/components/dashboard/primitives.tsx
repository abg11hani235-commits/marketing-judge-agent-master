import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

export type Tone = 'neutral' | 'ai' | 'success' | 'warning' | 'danger' | 'dark'

const TONE_CLASSES: Record<Tone, string> = {
  neutral: 'border-hairline bg-mist text-slate-ink',
  ai: 'border-ai/25 bg-ai-soft text-ai',
  success: 'border-margin/25 bg-margin-soft text-margin-ink',
  warning: 'border-risk/30 bg-risk-soft text-risk-ink',
  danger: 'border-loss/25 bg-loss-soft text-loss',
  dark: 'border-obsidian bg-obsidian text-white',
}

export function Pill({
  tone = 'neutral',
  className,
  children,
}: {
  tone?: Tone
  className?: string
  children: ReactNode
}) {
  return (
    <span
      className={cn(
        'inline-flex h-5 shrink-0 items-center gap-1 rounded-full border px-2 text-[11px] font-semibold whitespace-nowrap [&_svg]:size-3',
        TONE_CLASSES[tone],
        className,
      )}
    >
      {children}
    </span>
  )
}

export function Panel({
  className,
  children,
  ...props
}: React.ComponentProps<'section'>) {
  return (
    <section
      className={cn('rounded-2xl border border-hairline bg-surface text-card-foreground shadow-elev', className)}
      {...props}
    >
      {children}
    </section>
  )
}

export function PanelHeader({
  title,
  description,
  action,
  icon,
}: {
  title: string
  description?: string
  action?: ReactNode
  icon?: ReactNode
}) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-hairline px-5 py-4">
      <div className="flex items-start gap-3">
        {icon && (
          <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg border border-hairline bg-mist text-obsidian [&_svg]:size-4">
            {icon}
          </span>
        )}
        <div className="flex flex-col gap-0.5">
          <h2 className="text-sm font-bold text-obsidian text-balance">{title}</h2>
          {description && <p className="text-xs leading-relaxed text-slate-ink text-pretty">{description}</p>}
        </div>
      </div>
      {action}
    </div>
  )
}

export function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string
  value: T
  options: { value: T; label: string }[]
  onChange: (v: T) => void
}) {
  return (
    <div role="radiogroup" aria-label={label} className="grid auto-cols-fr grid-flow-col gap-1 rounded-lg border border-hairline bg-canvas p-1">
      {options.map((o) => {
        const active = o.value === value
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(o.value)}
            className={cn(
              'h-7 rounded-md px-2 text-xs font-semibold transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ai/40',
              active ? 'bg-surface text-obsidian shadow-elev-sm' : 'text-slate-ink hover:text-obsidian',
            )}
          >
            {o.label}
          </button>
        )
      })}
    </div>
  )
}
