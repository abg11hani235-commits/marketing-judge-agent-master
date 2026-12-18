'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'

export const AUTH_STORAGE_KEY = 'marginjudge_user'

export type PlanId = 'starter' | 'pro' | 'agency'

export interface AuthUser {
  name: string
  email: string
  isDemo: boolean
  plan: PlanId
}

interface AuthContextValue {
  user: AuthUser | null
  isHydrated: boolean
  login: (email: string, password: string) => void
  signup: (name: string, email: string, password: string, plan?: PlanId) => void
  loginWithGoogle: (plan?: PlanId) => void
  loginAsDemo: (plan?: PlanId) => void
  setPlan: (plan: PlanId) => void
  logout: () => void
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function isPlanId(value: string | null | undefined): value is PlanId {
  return value === 'starter' || value === 'pro' || value === 'agency'
}

function deriveNameFromEmail(email: string): string {
  const local = email.split('@')[0]?.trim()
  if (!local) return 'Founder'
  return local
    .split(/[._-]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ')
}

function readStoredUser(): AuthUser | null {
  try {
    const raw = window.localStorage.getItem(AUTH_STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<AuthUser>
    if (typeof parsed.name === 'string' && typeof parsed.email === 'string') {
      const isDemo = Boolean(parsed.isDemo)
      const plan: PlanId = isPlanId(parsed.plan) ? parsed.plan : isDemo ? 'pro' : 'starter'
      return {
        name: parsed.name,
        email: parsed.email,
        isDemo,
        plan,
      }
    }
  } catch {
    return null
  }
  return null
}

function persistUser(next: AuthUser | null) {
  try {
    if (next) {
      window.localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(next))
    } else {
      window.localStorage.removeItem(AUTH_STORAGE_KEY)
    }
  } catch {
    // Ignore storage errors in restricted/private browser sessions.
  }
}

export function getUserInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return 'MJ'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null)
  const [isHydrated, setIsHydrated] = useState(false)

  useEffect(() => {
    setUser(readStoredUser())
    setIsHydrated(true)

    const onStorage = (event: StorageEvent) => {
      if (event.key === AUTH_STORAGE_KEY) {
        setUser(readStoredUser())
      }
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  const applyUser = useCallback((next: AuthUser | null) => {
    setUser(next)
    persistUser(next)
  }, [])

  const login = useCallback(
    (email: string, _password: string) => {
      const normalized = email.trim() || 'founder@marginjudge.ai'
      const existing = readStoredUser()
      applyUser({
        name: deriveNameFromEmail(normalized),
        email: normalized,
        isDemo: false,
        plan: existing?.email === normalized ? existing.plan : 'starter',
      })
    },
    [applyUser],
  )

  const signup = useCallback(
    (name: string, email: string, _password: string, plan: PlanId = 'starter') => {
      const normalized = email.trim() || 'founder@marginjudge.ai'
      const cleanName = name.trim() || deriveNameFromEmail(normalized)
      applyUser({
        name: cleanName,
        email: normalized,
        isDemo: false,
        plan,
      })
    },
    [applyUser],
  )

  const loginWithGoogle = useCallback(
    (plan: PlanId = 'pro') => {
      applyUser({
        name: 'Google Workspace Founder',
        email: 'founder@workspace.google',
        isDemo: false,
        plan,
      })
    },
    [applyUser],
  )

  const loginAsDemo = useCallback(
    (plan: PlanId = 'pro') => {
      applyUser({
        name: 'Demo Guest',
        email: 'demo@marginjudge.ai',
        isDemo: true,
        plan,
      })
    },
    [applyUser],
  )

  const setPlan = useCallback(
    (plan: PlanId) => {
      setUser((prev) => {
        if (!prev) return prev
        const updated = { ...prev, plan }
        persistUser(updated)
        return updated
      })
    },
    [],
  )

  const logout = useCallback(() => {
    applyUser(null)
  }, [applyUser])

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isHydrated,
      login,
      signup,
      loginWithGoogle,
      loginAsDemo,
      setPlan,
      logout,
    }),
    [user, isHydrated, login, signup, loginWithGoogle, loginAsDemo, setPlan, logout],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) {
    throw new Error('useAuth must be used inside <AuthProvider>')
  }
  return ctx
}
