'use client'

import { Fragment, createContext, useCallback, useContext, useEffect, useMemo, useSyncExternalStore } from 'react'
import type { ReactNode } from 'react'
import { DirectionProvider } from '@base-ui/react/direction-provider'
import { currencySymbol, formatMoney, formatPct, formatRoas } from '../currency'
import type { Currency, Language } from '../types'
import { dirFor, interpolate, translate, translatePlural, useLabelFor } from './index'
import type { TranslationKey, Vars } from './index'

export const LANGUAGE_STORAGE_KEY = 'marginjudge-lang'

const listeners = new Set<() => void>()
let memoryLang: Language = 'en'

function readStoredLanguage(): Language {
  try {
    const stored = window.localStorage.getItem(LANGUAGE_STORAGE_KEY)
    if (stored === 'ar' || stored === 'en') return stored
  } catch {
    return memoryLang
  }
  return memoryLang
}

function subscribe(callback: () => void) {
  listeners.add(callback)
  window.addEventListener('storage', callback)
  return () => {
    listeners.delete(callback)
    window.removeEventListener('storage', callback)
  }
}

function writeLanguage(next: Language) {
  memoryLang = next
  try {
    window.localStorage.setItem(LANGUAGE_STORAGE_KEY, next)
  } catch {
    // Private mode: the in-memory value still drives this session.
  }
  listeners.forEach((l) => l())
}

interface I18nValue {
  lang: Language
  dir: 'ltr' | 'rtl'
  isRtl: boolean
  setLang: (lang: Language) => void
  t: (key: TranslationKey, vars?: Vars) => string
  /** Same as `t`, but placeholders may be React nodes (for bold or styled fragments). */
  tr: (key: TranslationKey, vars: Record<string, ReactNode>) => ReactNode
  tp: (base: string, n: number, vars?: Vars) => string
  money: (usd: number, currency: Currency, options?: { decimals?: number; signed?: boolean }) => string
  pct: (fraction: number, decimals?: number) => string
  roas: (value: number) => string
  symbol: (currency: Currency) => string
  unitLabel: (label: string) => string
}

const I18nContext = createContext<I18nValue | null>(null)

export function LanguageProvider({ children }: { children: ReactNode }) {
  const lang = useSyncExternalStore(subscribe, readStoredLanguage, () => 'en' as Language)
  const dir = dirFor(lang)

  useEffect(() => {
    document.documentElement.lang = lang
    document.documentElement.dir = dir
  }, [lang, dir])

  const setLang = useCallback((next: Language) => writeLanguage(next), [])

  const value = useMemo<I18nValue>(() => {
    const t: I18nValue['t'] = (key, vars) => translate(lang, key, vars)
    const tr: I18nValue['tr'] = (key, vars) => {
      const template = translate(lang, key)
      return template.split(/(\{\w+\})/g).map((part, i) => {
        const match = /^\{(\w+)\}$/.exec(part)
        const replacement = match ? vars[match[1]] : undefined
        return <Fragment key={i}>{match && replacement !== undefined ? replacement : interpolate(part)}</Fragment>
      })
    }
    return {
      lang,
      dir,
      isRtl: dir === 'rtl',
      setLang,
      t,
      tr,
      tp: (base, n, vars) => translatePlural(lang, base, n, vars),
      money: (usd, currency, options) => formatMoney(usd, currency, { ...options, lang }),
      pct: (fraction, decimals) => formatPct(fraction, decimals, lang),
      roas: (value) => formatRoas(value, lang),
      symbol: (currency) => currencySymbol(currency, lang),
      unitLabel: (label) => useLabelFor(lang, label),
    }
  }, [lang, dir, setLang])

  return (
    <I18nContext.Provider value={value}>
      <DirectionProvider direction={dir}>{children}</DirectionProvider>
    </I18nContext.Provider>
  )
}

export function useI18n() {
  const ctx = useContext(I18nContext)
  if (!ctx) throw new Error('useI18n must be used inside <LanguageProvider>')
  return ctx
}
