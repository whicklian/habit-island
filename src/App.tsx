import { useState } from 'react'
import { useSession } from './lib/useSession'
import { AuthScreen } from './components/AuthScreen'
import { Dashboard } from './components/Dashboard'
import { DEMO_USER_ID } from './lib/demoStore'

const DEMO_MODE_KEY = 'habit-island:demo-mode'

export default function App() {
  const { session, loading } = useSession()
  const [demoMode, setDemoMode] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem(DEMO_MODE_KEY) === 'true'
    } catch {
      return false
    }
  })

  function enterDemo() {
    setDemoMode(true)
    try {
      sessionStorage.setItem(DEMO_MODE_KEY, 'true')
    } catch {
      // ignore
    }
  }

  function exitDemo() {
    setDemoMode(false)
    try {
      sessionStorage.removeItem(DEMO_MODE_KEY)
    } catch {
      // ignore
    }
  }

  if (loading && !demoMode) {
    return (
      <div className="loading-screen">
        <p className="loading-card">Loading your island…</p>
      </div>
    )
  }

  if (session) {
    const metaName =
      typeof session.user.user_metadata?.username === 'string'
        ? session.user.user_metadata.username
        : session.user.email?.split('@')[0]

    return <Dashboard userId={session.user.id} displayName={metaName} />
  }

  if (demoMode) {
    return <Dashboard userId={DEMO_USER_ID} demoMode onExitDemo={exitDemo} />
  }

  return <AuthScreen onStartDemo={enterDemo} />
}
