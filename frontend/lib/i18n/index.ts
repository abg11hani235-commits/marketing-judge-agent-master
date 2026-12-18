import type { Language, Scenario } from '../types'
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

/** Localizes known scenario IDs so English labels never leak into Arabic RTL charts/tables. */
export function localizeScenarioName(lang: Language, id: Scenario['id'], rawName: string): string {
  if (lang !== 'ar') return rawName
  if (id === 'base' || /^base case/i.test(rawName)) return translate('ar', 'eng.scn.base')
  if (id === 'promo' || /^promo case/i.test(rawName)) return translate('ar', 'eng.scn.promo')
  if (id === 'ad-spike' || /^ad-?spike/i.test(rawName)) return translate('ar', 'eng.scn.ad-spike')
  return rawName
}

/** Localizes price ending labels and isolates `.99`/`.95`/`.00` in RTL so they never flip to `99.`. */
export function localizeEndingLabel(lang: Language, rawLabel: string): string {
  if (lang !== 'ar') return rawLabel
  if (/99|charm/i.test(rawLabel) && !/95/.test(rawLabel)) return 'نهاية \u2066.99\u2069 جذّابة'
  if (/95/.test(rawLabel)) return 'نهاية \u2066.95\u2069 جذّابة'
  if (/00|prestige|whole/i.test(rawLabel)) return 'رقم صحيح \u2066.00\u2069 فاخر'
  return rawLabel
}

/** Localizes known English launch tactics if present when UI switches to Arabic RTL. */
export function localizeLaunchTactic(lang: Language, rawTactic: string): string {
  if (lang !== 'ar') return rawTactic
  const normalized = rawTactic.trim().toLowerCase()
  if (normalized.includes('bundle-first')) return translate('ar', 'eng.tactic.bundle')
  if (normalized.includes('hold paid') || normalized.includes('hold launch')) return translate('ar', 'eng.tactic.hold')
  if (normalized.includes('founding')) return translate('ar', 'eng.tactic.founding')
  if (normalized.includes('spotlight')) return translate('ar', 'eng.tactic.spotlight')
  if (normalized.includes('full-price skimming')) return 'تسعير كامل بدون خصم مبدئي'
  if (normalized.includes('welcome code')) return 'كود ترحيبي محكوم بسقف ربحية'
  return rawTactic
}

/** Localizes known English guardrail warnings & judge notes if UI switches to Arabic RTL. */
export function localizeGuardrail(lang: Language, rawGuardrail: string, bundleTitle: string): string {
  if (lang !== 'ar') return rawGuardrail
  if (/never discount the standalone unit/i.test(rawGuardrail)) {
    return translate('ar', 'eng.guard.trap', { bundle: bundleTitle })
  }
  if (/do not stack sitewide/i.test(rawGuardrail)) {
    return translate('ar', 'eng.guard.stack')
  }
  if (/keep launch discounts at or below/i.test(rawGuardrail)) {
    const match = rawGuardrail.match(/(\d+(?:\.\d+)?%)/)
    const cap = match ? ltr(match[1], 'ar') : ''
    return `التزم بعدم تجاوز سقف خصم الإطلاق البالغ ${cap}. أعد التحقق من الربحية قبل تعديل العرض أو زيادة الإنفاق.`
  }
  if (/do not launch paid promotions/i.test(rawGuardrail)) {
    return 'لا تطلق حملات خصم قبل خفض تكلفة الوحدة أو تكلفة الاستحواذ.'
  }
  return rawGuardrail
}

/** Localizes English revision-loop judge notes when UI is in Arabic RTL. */
export function localizeJudgeNote(
  lang: Language,
  rawNote: string,
  revisionLoops: number,
  bundleTitle: string,
): string {
  if (lang !== 'ar') return rawNote
  if (/approved on first pass/i.test(rawNote)) return translate('ar', 'eng.judge.first')
  if (/revision loop/i.test(rawNote)) {
    return translate('ar', 'eng.judge.revised', {
      loops: translatePlural('ar', 'loop', Math.max(1, revisionLoops)),
      offer: bundleTitle,
    })
  }
  if (/exhausted/i.test(rawNote)) {
    return translate('ar', 'eng.judge.exhausted', {
      loops: translatePlural('ar', 'loop', Math.max(1, revisionLoops)),
    })
  }
  return rawNote
}
