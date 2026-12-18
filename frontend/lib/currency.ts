import { ltr } from './i18n'
import type { Currency, Language } from './types'

export const CURRENCY_RATES: Record<Currency, number> = {
  USD: 1,
  EGP: 49.5,
  SAR: 3.75,
  EUR: 0.92,
}

export const CURRENCY_SYMBOLS: Record<Currency, string> = {
  USD: '$',
  EGP: 'E£',
  SAR: 'SAR ',
  EUR: '€',
}

const ARABIC_CURRENCY_SYMBOLS: Record<Currency, string> = {
  USD: '$',
  EGP: 'ج.م ',
  SAR: 'ر.س ',
  EUR: '€',
}

export function currencySymbol(currency: Currency, lang: Language = 'en') {
  return (lang === 'ar' ? ARABIC_CURRENCY_SYMBOLS : CURRENCY_SYMBOLS)[currency]
}

export function toDisplay(usd: number, currency: Currency) {
  return usd * CURRENCY_RATES[currency]
}

export function fromDisplay(value: number, currency: Currency) {
  return value / CURRENCY_RATES[currency]
}

export function formatMoney(
  usd: number,
  currency: Currency,
  options: { decimals?: number; signed?: boolean; lang?: Language } = {},
) {
  const lang = options.lang ?? 'en'
  const value = toDisplay(usd, currency)
  const decimals = options.decimals ?? (Math.abs(value) >= 1000 ? 0 : 2)
  const formatted = Math.abs(value).toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })
  const sign = value < 0 ? '−' : options.signed && value > 0 ? '+' : ''
  return ltr(`${sign}${currencySymbol(currency, lang)}${formatted}`, lang)
}

export function formatPct(fraction: number, decimals = 1, lang: Language = 'en') {
  return ltr(`${(fraction * 100).toFixed(decimals)}%`, lang)
}

export function formatRoas(value: number, lang: Language = 'en') {
  return Number.isFinite(value) ? ltr(`${value.toFixed(2)}x`, lang) : lang === 'ar' ? 'غير متاح' : 'n/a'
}
