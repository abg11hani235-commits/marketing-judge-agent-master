import type { Language } from '../types'
import { ar } from './ar'
import { en } from './en'

export type TranslationKey = keyof typeof en
export type Vars = Record<string, string | number>

const dictionaries: Record<Language, Record<string, string>> = { en, ar }

export const RTL_LANGUAGES: Language[] = ['ar']

export function dirFor(lang: Language): 'ltr' | 'rtl' {
  return RTL_LANGUAGES.includes(lang) ? 'rtl' : 'ltr'
}

export function interpolate(template: string, vars?: Vars) {
  if (!vars) return template
  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    name in vars ? String(vars[name]) : match,
  )
}

export function translate(lang: Language, key: TranslationKey, vars?: Vars) {
  return interpolate(dictionaries[lang][key] ?? en[key] ?? key, vars)
}

/** Resolves `<base>.<plural-category>` using Intl.PluralRules, falling back to `<base>.other`. */
export function translatePlural(lang: Language, base: string, n: number, vars?: Vars) {
  const category = new Intl.PluralRules(lang).select(n)
  const dict = dictionaries[lang]
  const template = dict[`${base}.${category}`] ?? dict[`${base}.other`] ?? ''
  return interpolate(template, { n, ...vars })
}

/** Wraps a string in a Unicode LTR isolate so numbers and currency keep their order inside RTL text. */
export function ltr(value: string, lang: Language) {
  return lang === 'ar' ? `\u2066${value}\u2069` : value
}

/** Isolates user-supplied text (such as Latin product names) inside RTL sentences. */
export function isolate(value: string, lang: Language) {
  return lang === 'ar' ? `\u2068${value}\u2069` : value
}

export function useLabelFor(lang: Language, label: string) {
  const key = `use.${label}` as TranslationKey
  return key in en ? translate(lang, key) : label
}
