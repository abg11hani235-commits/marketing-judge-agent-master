'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import type { Currency } from './types'

export const CURRENCY_STORAGE_KEY = 'marginjudge_currency'
export const SUPPORTED_CURRENCIES: Currency[] = ['EGP', 'USD', 'SAR', 'EUR']

interface CurrencyContextValue {
  currency: Currency
  setCurrency: (next: Currency) => void
}

const CurrencyContext = createContext<CurrencyContextValue | null>(null)

function readStoredCurrency(): Currency {
  try {
    const stored = window.localStorage.getItem(CURRENCY_STORAGE_KEY)
    if (stored === 'USD' || stored === 'EGP' || stored === 'SAR' || stored === 'EUR') {
      return stored
    }
  } catch {
    return 'EGP'
  }
  return 'EGP'
}

export function CurrencyProvider({ children }: { children: ReactNode }) {
  const [currency, setCurrencyState] = useState<Currency>('EGP')

  useEffect(() => {
    setCurrencyState(readStoredCurrency())
    const onStorage = (event: StorageEvent) => {
      if (event.key === CURRENCY_STORAGE_KEY) {
        setCurrencyState(readStoredCurrency())
      }
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  const setCurrency = useCallback((next: Currency) => {
    setCurrencyState(next)
    try {
      window.localStorage.setItem(CURRENCY_STORAGE_KEY, next)
    } catch {
      // Ignore private-mode storage restrictions.
    }
  }, [])

  const value = useMemo(() => ({ currency, setCurrency }), [currency, setCurrency])

  return <CurrencyContext.Provider value={value}>{children}</CurrencyContext.Provider>
}

export function useCurrency(): CurrencyContextValue {
  const ctx = useContext(CurrencyContext)
  if (!ctx) {
    throw new Error('useCurrency must be used inside <CurrencyProvider>')
  }
  return ctx
}
