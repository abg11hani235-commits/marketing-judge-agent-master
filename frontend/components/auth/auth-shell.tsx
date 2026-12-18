'use client'

import { useId, useState, type FormEvent } from 'react'
import Link from 'next/link'
import {
  ArrowLeft,
  ArrowRight,
  Eye,
  EyeOff,
  Lock,
  Mail,
  ShieldCheck,
  Sparkles,
  UserRound,
} from 'lucide-react'
import { ContourLines } from '@/components/brand/contour-lines'
import { MarginJudgeLogo } from '@/components/brand/marginjudge-logo'
import { LanguageToggle } from '@/components/language-toggle'
import { useI18n } from '@/lib/i18n/provider'
import { cn } from '@/lib/utils'

export type AuthMode = 'login' | 'signup'
export type AuthLocale = 'ar' | 'en'

type AuthShellProps = {
  mode: AuthMode
  locale?: AuthLocale
  selectedPlanBadge?: React.ReactNode
  onModeChange?: (mode: AuthMode) => void
  onSubmit?: (values: { name?: string; email: string; password: string }) => void
  onGoogle?: () => void
  onDemoGuest?: () => void
  className?: string
}

const copy = {
  en: {
    backHome: 'Back to Home',
    showcaseEyebrow: 'Multi-agent pricing intelligence',
    showcaseTitle: 'Price with proof, not instinct.',
    showcaseBody: 'Six specialist agents stress-test every price before it ships to your customers.',
    verdictLabel: 'Live pricing verdict',
    verdictProduct: 'Nile Roast Cold Brew',
    verdictBadge: 'Launch',
    verdictPrice: 'Recommended price',
    verdictMargin: 'Net margin',
    verdictAgents: 'agents completed',
    verdictNote: 'Holds above the 25% margin floor under every stress scenario.',
    login: {
      title: 'Welcome back',
      subtitle: 'Sign in to review your latest pricing verdicts.',
      submit: 'Sign in',
      switchText: 'New to MarginJudge?',
      switchAction: 'Create an account',
    },
    signup: {
      title: 'Create your workspace',
      subtitle: 'Start judging margins in minutes. No card required.',
      submit: 'Create account',
      switchText: 'Already have an account?',
      switchAction: 'Sign in',
    },
    name: 'Full name',
    email: 'Email address',
    password: 'Password',
    showPassword: 'Show password',
    hidePassword: 'Hide password',
    forgot: 'Forgot password?',
    or: 'or',
    google: 'Continue with Google',
    demo: 'Continue as Demo Guest',
    demoHint: 'Explore a pre-filled workspace in one click',
    secure: 'Encrypted end to end',
  },
  ar: {
    backHome: 'العودة للرئيسية',
    showcaseEyebrow: 'ذكاء تسعير متعدد الوكلاء',
    showcaseTitle: 'سعّر بالدليل، مش بالتخمين.',
    showcaseBody: 'ستة وكلاء متخصصين يختبرون كل سعر تحت الضغط قبل ما يوصل لعملائك.',
    verdictLabel: 'حكم التسعير المباشر',
    verdictProduct: 'Nile Roast Cold Brew',
    verdictBadge: 'أطلق',
    verdictPrice: 'السعر الموصى به',
    verdictMargin: 'صافي الهامش',
    verdictAgents: 'وكلاء أنهوا التحليل',
    verdictNote: 'يظل فوق حد الهامش 25% في كل سيناريوهات اختبار الضغط.',
    login: {
      title: 'أهلاً بعودتك',
      subtitle: 'سجّل الدخول لمراجعة آخر أحكام التسعير.',
      submit: 'تسجيل الدخول',
      switchText: 'جديد على MarginJudge؟',
      switchAction: 'أنشئ حساباً',
    },
    signup: {
      title: 'أنشئ مساحة عملك',
      subtitle: 'ابدأ بتقييم هوامشك في دقائق. بدون بطاقة.',
      submit: 'إنشاء الحساب',
      switchText: 'عندك حساب بالفعل؟',
      switchAction: 'سجّل الدخول',
    },
    name: 'الاسم الكامل',
    email: 'البريد الإلكتروني',
    password: 'كلمة المرور',
    showPassword: 'إظهار كلمة المرور',
    hidePassword: 'إخفاء كلمة المرور',
    forgot: 'نسيت كلمة المرور؟',
    or: 'أو',
    google: 'المتابعة باستخدام Google',
    demo: 'المتابعة كضيف تجريبي',
    demoHint: 'استكشف مساحة عمل جاهزة بضغطة واحدة',
    secure: 'تشفير كامل للبيانات',
  },
} as const

function GoogleMark() {
  return (
    <svg aria-hidden="true" viewBox="0 0 48 48" className="size-5">
      <path
        fill="#EA4335"
        d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5Z"
      />
      <path
        fill="#4285F4"
        d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.6 5.9c4.4-4.1 7-10.1 7-17.6Z"
      />
      <path
        fill="#FBBC05"
        d="M10.5 28.7a14.5 14.5 0 0 1 0-9.4l-7.9-6.1a24 24 0 0 0 0 21.6l7.9-6.1Z"
      />
      <path
        fill="#34A853"
        d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.6-5.9c-2.1 1.4-4.9 2.3-8.3 2.3-6.3 0-11.6-4.1-13.5-9.8l-7.9 6.1C6.5 42.6 14.6 48 24 48Z"
      />
    </svg>
  )
}

function ShowcasePanel({ locale }: { locale: AuthLocale }) {
  const t = copy[locale]

  return (
    <section
      aria-label={t.showcaseTitle}
      className="relative flex min-h-[420px] flex-col justify-between gap-10 overflow-hidden bg-obsidian p-8 text-white sm:p-10 lg:min-h-0"
    >
      <ContourLines lines={12} seed={1.2} accent className="text-white/10" />

      <div className="relative flex flex-col gap-8">
        <Link href="/" className="w-fit rounded-lg focus-ring">
          <MarginJudgeLogo variant="reversed" locale={locale} size={38} />
        </Link>
        <div className="flex max-w-md flex-col gap-3">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-white/75 rtl:tracking-normal">
            {t.showcaseEyebrow}
          </p>
          <h2 className="text-balance text-3xl font-extrabold leading-tight sm:text-4xl">{t.showcaseTitle}</h2>
          <p className="text-pretty leading-relaxed text-white/80">{t.showcaseBody}</p>
        </div>
      </div>

      <div className="relative max-w-sm rounded-xl bg-surface p-5 text-obsidian shadow-elev-lg">
        <div className="flex items-center justify-between gap-3">
          <p className="text-xs font-semibold text-slate-ink">{t.verdictLabel}</p>
          <span className="inline-flex items-center gap-1.5 rounded-md bg-margin-soft px-2.5 py-1 text-xs font-bold text-margin-ink">
            <span className="size-1.5 rounded-full bg-margin" aria-hidden="true" />
            {t.verdictBadge}
          </span>
        </div>
        <p className="mt-3 font-sans text-lg font-bold" dir="ltr">
          {t.verdictProduct}
        </p>
        <dl className="mt-4 grid grid-cols-2 gap-4">
          <div>
            <dt className="text-xs text-slate-ink">{t.verdictPrice}</dt>
            <dd className="num mt-1 text-2xl font-extrabold text-obsidian">
              189 <span className="text-sm font-semibold text-slate-ink">EGP</span>
            </dd>
          </div>
          <div>
            <dt className="text-xs text-slate-ink">{t.verdictMargin}</dt>
            <dd className="num mt-1 text-2xl font-extrabold text-margin-ink">42%</dd>
          </div>
        </dl>
        <div className="mt-4 flex items-center gap-2" aria-hidden="true">
          {Array.from({ length: 6 }, (_, i) => (
            <span key={i} className="h-1.5 flex-1 rounded-sm bg-ai" />
          ))}
        </div>
        <p className="mt-2 flex items-center gap-2 text-xs font-semibold text-slate-ink">
          <ShieldCheck className="size-4 text-ai" aria-hidden="true" />
          <span>
            <span className="num">6/6</span> {t.verdictAgents}
          </span>
        </p>
        <p className="mt-3 border-t border-hairline pt-3 text-xs leading-relaxed text-slate-ink">
          {t.verdictNote}
        </p>
      </div>
    </section>
  )
}

type FieldProps = {
  label: string
  type: string
  autoComplete: string
  icon: React.ReactNode
  value: string
  onChange: (value: string) => void
  trailing?: React.ReactNode
}

function Field({ label, type, autoComplete, icon, value, onChange, trailing }: FieldProps) {
  const id = useId()
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-semibold text-obsidian">
        {label}
      </label>
      <div className="relative">
        <span className="pointer-events-none absolute inset-y-0 start-3.5 flex items-center text-slate-ink">
          {icon}
        </span>
        <input
          id={id}
          type={type}
          autoComplete={autoComplete}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          required
          className={cn(
            'h-12 w-full rounded-lg border border-hairline bg-surface ps-11 text-sm text-obsidian shadow-elev-sm transition-colors placeholder:text-slate-ink/60 hover:border-ai/40 focus-visible:border-ai focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ai/25',
            trailing ? 'pe-12' : 'pe-4',
          )}
        />
        {trailing && <span className="absolute inset-y-0 end-2 flex items-center">{trailing}</span>}
      </div>
    </div>
  )
}

function FormPanel({
  mode,
  locale,
  selectedPlanBadge,
  onModeChange,
  onSubmit,
  onGoogle,
  onDemoGuest,
}: Required<Pick<AuthShellProps, 'mode' | 'locale'>> &
  Pick<AuthShellProps, 'selectedPlanBadge' | 'onModeChange' | 'onSubmit' | 'onGoogle' | 'onDemoGuest'>) {
  const t = copy[locale]
  const m = t[mode]
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    onSubmit?.({ name: mode === 'signup' ? name : undefined, email, password })
  }

  return (
    <section className="flex flex-col justify-between bg-background px-6 py-8 sm:px-12">
      <div className="mx-auto flex w-full max-w-sm items-center justify-between gap-3 pb-6">
        <Link
          href="/"
          className="focus-ring inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-semibold text-slate-ink transition-colors hover:bg-mist hover:text-obsidian"
        >
          <ArrowLeft className="size-3.5 rtl:rotate-180" aria-hidden="true" />
          {t.backHome}
        </Link>
        <LanguageToggle />
      </div>

      <div className="mx-auto my-auto flex w-full max-w-sm flex-col gap-7 py-2">
        <header className="flex flex-col gap-2">
          {selectedPlanBadge}
          <h1 className="text-balance text-3xl font-extrabold text-obsidian">{m.title}</h1>
          <p className="text-pretty leading-relaxed text-slate-ink">{m.subtitle}</p>
        </header>

        <button
          type="button"
          onClick={onDemoGuest}
          className="focus-ring group flex items-center gap-3 rounded-xl border border-ai/25 bg-ai-soft p-3.5 text-start transition-colors hover:border-ai/60"
        >
          <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-surface text-ai shadow-elev-sm">
            <Sparkles className="size-5" aria-hidden="true" />
          </span>
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="text-sm font-bold text-obsidian">{t.demo}</span>
            <span className="text-xs text-slate-ink">{t.demoHint}</span>
          </span>
          <ArrowRight
            className="size-4 shrink-0 text-ai transition-transform group-hover:translate-x-0.5 rtl:rotate-180 rtl:group-hover:-translate-x-0.5"
            aria-hidden="true"
          />
        </button>

        <div className="flex items-center gap-3 text-xs font-semibold text-slate-ink" role="separator">
          <span className="h-px flex-1 bg-hairline" />
          {t.or}
          <span className="h-px flex-1 bg-hairline" />
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          {mode === 'signup' && (
            <Field
              label={t.name}
              type="text"
              autoComplete="name"
              icon={<UserRound className="size-4" aria-hidden="true" />}
              value={name}
              onChange={setName}
            />
          )}
          <Field
            label={t.email}
            type="email"
            autoComplete="email"
            icon={<Mail className="size-4" aria-hidden="true" />}
            value={email}
            onChange={setEmail}
          />
          <div className="flex flex-col gap-1.5">
            <Field
              label={t.password}
              type={showPassword ? 'text' : 'password'}
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              icon={<Lock className="size-4" aria-hidden="true" />}
              value={password}
              onChange={setPassword}
              trailing={
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? t.hidePassword : t.showPassword}
                  className="focus-ring flex size-9 items-center justify-center rounded-lg text-slate-ink transition-colors hover:bg-mist"
                >
                  {showPassword ? (
                    <EyeOff className="size-4" aria-hidden="true" />
                  ) : (
                    <Eye className="size-4" aria-hidden="true" />
                  )}
                </button>
              }
            />
            {mode === 'login' && (
              <a
                href="#"
                onClick={(e) => e.preventDefault()}
                className="focus-ring self-end rounded text-xs font-semibold text-ai hover:underline"
              >
                {t.forgot}
              </a>
            )}
          </div>

          <button
            type="submit"
            className="focus-ring mt-1 h-12 rounded-lg bg-obsidian text-sm font-bold text-primary-foreground shadow-elev-sm transition-colors hover:bg-obsidian-hover"
          >
            {m.submit}
          </button>

          <button
            type="button"
            onClick={onGoogle}
            className="focus-ring flex h-12 items-center justify-center gap-2.5 rounded-lg border border-hairline bg-surface text-sm font-semibold text-obsidian shadow-elev-sm transition-colors hover:bg-mist"
          >
            <GoogleMark />
            {t.google}
          </button>
        </form>

        <footer className="flex flex-col items-center gap-3 text-sm text-slate-ink">
          <p>
            {m.switchText}{' '}
            <button
              type="button"
              onClick={() => onModeChange?.(mode === 'login' ? 'signup' : 'login')}
              className="focus-ring rounded font-bold text-ai hover:underline"
            >
              {m.switchAction}
            </button>
          </p>
          <p className="flex items-center gap-1.5 text-xs">
            <ShieldCheck className="size-3.5 text-ai" aria-hidden="true" />
            {t.secure}
          </p>
        </footer>
      </div>

      <div aria-hidden="true" className="h-2" />
    </section>
  )
}

/**
 * Split-screen auth layout for /login and /signup. Wired to global i18n context by default.
 */
export function AuthShell({
  mode,
  locale,
  selectedPlanBadge,
  onModeChange,
  onSubmit,
  onGoogle,
  onDemoGuest,
  className,
}: AuthShellProps) {
  const { lang } = useI18n()
  const activeLocale: AuthLocale = locale ?? lang

  return (
    <div
      dir={activeLocale === 'ar' ? 'rtl' : 'ltr'}
      lang={activeLocale}
      className={cn(
        'grid min-h-dvh overflow-hidden bg-background lg:grid-cols-[1.05fr_1fr]',
        activeLocale === 'ar' && 'font-arabic',
        className,
      )}
    >
      <ShowcasePanel locale={activeLocale} />
      <FormPanel
        key={`${mode}-${activeLocale}`}
        mode={mode}
        locale={activeLocale}
        selectedPlanBadge={selectedPlanBadge}
        onModeChange={onModeChange}
        onSubmit={onSubmit}
        onGoogle={onGoogle}
        onDemoGuest={onDemoGuest}
      />
    </div>
  )
}
