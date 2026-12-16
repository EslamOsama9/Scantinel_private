import { KeyRound } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import AuthLayout from './AuthLayout'
import { Alert } from '../components/ui'
import { api, errorMessage } from '../lib/api'

export default function ResetPassword() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const [email, setEmail] = useState(params.get('email') ?? '')
  const [token, setToken] = useState(params.get('token') ?? '')
  const [newPassword, setNewPassword] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setError('')
    setBusy(true)
    try {
      const { data } = await api.post<{ message: string }>('/api/auth/reset-password', {
        email,
        token,
        newPassword,
      })
      setMessage(data.message)
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthLayout
      title="Choose a new password"
      subtitle="Enter the token from your reset link and a new password."
      footer={<Link to="/login" className="font-semibold text-emerald-700 hover:underline">Back to login</Link>}
    >
      {message ? (
        <div className="space-y-4">
          <Alert variant="success">{message}</Alert>
          <button type="button" className="btn-primary w-full" onClick={() => navigate('/login', { replace: true })}>
            Go to login
          </button>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          {error && <Alert variant="error">{error}</Alert>}

          <div>
            <label className="label" htmlFor="email">Email address</label>
            <input id="email" type="email" required className="input" value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <div>
            <label className="label" htmlFor="token">Reset token</label>
            <textarea
              id="token"
              required
              rows={2}
              className="input resize-none font-mono text-xs"
              value={token}
              onChange={(e) => setToken(e.target.value)}
            />
          </div>
          <div>
            <label className="label" htmlFor="newPassword">New password</label>
            <input
              id="newPassword"
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              className="input"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="At least 8 characters"
            />
          </div>

          <button type="submit" className="btn-primary w-full" disabled={busy}>
            <KeyRound className="h-4 w-4" /> {busy ? 'Resetting…' : 'Reset password'}
          </button>
        </form>
      )}
    </AuthLayout>
  )
}
