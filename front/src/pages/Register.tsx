import { ArrowRight, ExternalLink, KeyRound, Mail, MailCheck, UserRound } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import AuthLayout from './AuthLayout'
import { Alert } from '../components/ui'
import { api, errorMessage } from '../lib/api'
import type { RegisterResponse } from '../types'

/** Web inbox for the common providers, so "Check your inbox" can link straight to it. */
function inboxUrl(email: string): string | null {
  const domain = email.split('@')[1]?.toLowerCase()
  if (domain === 'gmail.com' || domain === 'googlemail.com') return 'https://mail.google.com/'
  if (domain && ['outlook.com', 'hotmail.com', 'live.com'].includes(domain)) return 'https://outlook.live.com/mail/'
  if (domain === 'yahoo.com') return 'https://mail.yahoo.com/'
  return null
}

export default function Register() {
  const [email, setEmail] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(false)

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setError('')
    setBusy(true)
    try {
      await api.post<RegisterResponse>('/api/auth/register', {
        email,
        password,
        displayName: displayName || null,
      })
      setDone(true)
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  if (done) {
    const inbox = inboxUrl(email)
    return (
      <AuthLayout
        title="Check your inbox"
        subtitle="One last step: confirm your email address to activate your account."
        footer={<Link to="/login" className="font-semibold text-emerald-700 hover:underline">Back to login</Link>}
      >
        <div className="space-y-4">
          <div className="flex flex-col items-center rounded-xl border border-emerald-200 bg-emerald-50 px-5 py-6 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-600 text-white">
              <MailCheck className="h-6 w-6" />
            </span>
            <p className="mt-3 text-sm text-emerald-900">
              We sent a confirmation link to <strong className="break-all">{email}</strong>.
            </p>
            <p className="mt-1 text-xs text-emerald-800">Open it to activate your account. Check your spam folder if you don&apos;t see it.</p>
          </div>
          {inbox && (
            <a href={inbox} target="_blank" rel="noreferrer" className="btn-glow w-full py-3">
              Open my inbox <ExternalLink className="h-4 w-4" />
            </a>
          )}
          <Link to={`/confirm-email?email=${encodeURIComponent(email)}`} className="btn-secondary w-full">
            Didn&apos;t get the email? Resend it
          </Link>
        </div>
      </AuthLayout>
    )
  }

  return (
    <AuthLayout
      title="Create your account"
      subtitle="Start scanning your websites in minutes. Every report stays private to you."
      footer={
        <>
          Already registered? <Link to="/login" className="font-semibold text-emerald-700 hover:underline">Sign in</Link>
        </>
      }
    >
      <form onSubmit={submit} className="space-y-4">
        {error && <Alert variant="error">{error}</Alert>}

        <div>
          <label className="label" htmlFor="displayName">Display name <span className="font-normal text-slate-400">(optional)</span></label>
          <div className="relative">
            <UserRound className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
            <input
              id="displayName"
              className="input pl-10"
              placeholder="Alice"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
            />
          </div>
        </div>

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
          <label className="label" htmlFor="password">Password</label>
          <div className="relative">
            <KeyRound className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
            <input
              id="password"
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              className="input pl-10"
              placeholder="At least 8 characters"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
        </div>

        <button type="submit" className="btn-glow w-full py-3" disabled={busy}>
          {busy ? 'Creating account…' : 'Create account'}
          {!busy && <ArrowRight className="h-4 w-4" />}
        </button>
      </form>

    </AuthLayout>
  )
}
