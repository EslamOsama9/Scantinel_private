import { ArrowRight, KeyRound, Mail } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import AuthLayout from './AuthLayout'
import { Alert } from '../components/ui'
import { errorMessage } from '../lib/api'
import { useAuth } from '../lib/auth'

const demoAccounts = [
  { email: 'alice@gradproject.local', password: 'Demo@12345', label: 'Alice (5 scans)' },
  { email: 'bob@gradproject.local', password: 'Demo@12345', label: 'Bob (1 scan)' },
]

export default function Login() {
  const { login, isAuthenticated } = useAuth()
  const navigate = useNavigate()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  // Every successful login starts at the dashboard, even after a session expiry
  // or a logout from another page.
  if (isAuthenticated) return <Navigate to="/" replace />

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setError('')
    setBusy(true)
    try {
      await login(email, password)
      navigate('/', { replace: true })
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthLayout
      title="Welcome back"
      subtitle="Sign in to launch scans and review your findings."
      footer={
        <>
          New here? <Link to="/register" className="font-semibold text-emerald-700 hover:underline">Create an account</Link>
        </>
      }
    >
      <form onSubmit={submit} className="space-y-4">
        {error && <Alert variant="error">{error}</Alert>}

        <div>
          <label className="label" htmlFor="email">Email address</label>
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
            <input
              id="email"
              type="email"
              required
              autoComplete="email"
              className="input pl-10"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <label className="text-sm font-medium text-slate-700" htmlFor="password">Password</label>
            <Link to="/forgot-password" className="text-xs font-semibold text-emerald-700 hover:underline">
              Forgot password?
            </Link>
          </div>
          <div className="relative">
            <KeyRound className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
            <input
              id="password"
              type="password"
              required
              autoComplete="current-password"
              className="input pl-10"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
        </div>

        <button type="submit" className="btn-glow w-full py-3" disabled={busy}>
          {busy ? 'Signing in…' : 'Sign in'}
          {!busy && <ArrowRight className="h-4 w-4" />}
        </button>
      </form>

      <div className="mt-6 border-t border-slate-200 pt-5">
        <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-500">Demo accounts</p>
        <div className="grid gap-2 sm:grid-cols-2">
          {demoAccounts.map((account) => (
            <button
              key={account.email}
              type="button"
              onClick={() => {
                setEmail(account.email)
                setPassword(account.password)
                setError('')
              }}
              className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-left text-xs transition hover:border-emerald-300 hover:bg-emerald-50"
            >
              <span className="block font-semibold text-slate-800">{account.label}</span>
              <span className="block truncate text-slate-500">{account.email}</span>
            </button>
          ))}
        </div>
      </div>
    </AuthLayout>
  )
}
