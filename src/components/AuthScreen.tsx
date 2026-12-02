import { useState } from 'react'
import { supabase } from '../lib/supabase'

type AuthScreenProps = {
  onStartDemo: () => void
}

export function AuthScreen({ onStartDemo }: AuthScreenProps) {
  const [mode, setMode] = useState<'signin' | 'signup'>('signin')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [username, setUsername] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setNotice(null)
    setBusy(true)

    if (mode === 'signup') {
      const { data, error: signUpError } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: { data: { username: username.trim() } },
      })
      setBusy(false)
      if (signUpError) {
        setError(signUpError.message)
      } else if (!data.session) {
        setNotice('Check your inbox to confirm your email, then sign in to visit your island.')
      }
      return
    }

    const { error: signInError } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    })

    setBusy(false)
    if (signInError) setError(signInError.message)
  }

  function toggleMode() {
    setMode((m) => (m === 'signin' ? 'signup' : 'signin'))
    setError(null)
    setNotice(null)
  }

  return (
    <main className="auth-shell">
      <section className="auth-card">
        <div className="auth-brand">
          <span className="brand-mark" aria-hidden="true">🌿</span>
          <h1 className="auth-title">Habit Island</h1>
          <p className="auth-subtitle">
            Build gentle daily rituals and watch your living island bloom.
          </p>
        </div>

        <form onSubmit={submit} className="auth-form">
          {mode === 'signup' && (
            <input
              className="habit-input"
              placeholder="Username"
              aria-label="Username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              autoComplete="username"
              required
            />
          )}

          <input
            className="habit-input"
            type="email"
            placeholder="Email address"
            aria-label="Email address"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
            required
          />

          <div className="password-field">
            <input
              className="habit-input"
              type={showPassword ? 'text' : 'password'}
              placeholder="Password"
              aria-label="Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
              required
              minLength={6}
            />
            <button
              type="button"
              className="password-toggle"
              onClick={() => setShowPassword((s) => !s)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? 'Hide' : 'Show'}
            </button>
          </div>

          <button className="auth-submit" disabled={busy}>
            {busy ? '…' : mode === 'signup' ? 'Create my island' : 'Sign in'}
          </button>
        </form>

        {error && (
          <p className="auth-error" role="alert">
            {error}
          </p>
        )}

        {notice && (
          <p className="auth-notice" role="status">
            {notice}
          </p>
        )}

        <button className="auth-switch" onClick={toggleMode} type="button">
          {mode === 'signin' ? 'Need an account? Sign up' : 'Already have an account? Sign in'}
        </button>

        <div className="auth-divider">
          <span>or</span>
        </div>

        <button className="auth-demo" onClick={onStartDemo} type="button">
          🏝️ Preview Demo Island
        </button>
      </section>
    </main>
  )
}
