'use client'

import { useRouter } from 'next/navigation'
import { AuthShell } from '@/components/auth/auth-shell'
import { useAuth } from '@/lib/auth/auth-context'

export default function LoginPage() {
  const router = useRouter()
  const { login, loginWithGoogle, loginAsDemo } = useAuth()

  return (
    <AuthShell
      mode="login"
      onModeChange={(nextMode) => {
        router.push(nextMode === 'signup' ? '/signup' : '/login')
      }}
      onSubmit={({ email, password }) => {
        login(email, password)
        router.push('/dashboard')
      }}
      onGoogle={() => {
        loginWithGoogle()
        router.push('/dashboard')
      }}
      onDemoGuest={() => {
        loginAsDemo()
        router.push('/dashboard')
      }}
    />
  )
}
