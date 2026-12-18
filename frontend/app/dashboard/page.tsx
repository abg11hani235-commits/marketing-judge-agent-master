import { Suspense } from 'react'
import { Dashboard } from '@/components/dashboard/dashboard'

export default function DashboardPage() {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-background" />}>
      <Dashboard />
    </Suspense>
  )
}
