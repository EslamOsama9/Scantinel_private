import { CheckCircle2, RefreshCw } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import AuthLayout from './AuthLayout'
import { Alert } from '../components/ui'
import { api, errorMessage } from '../lib/api'
import { useAuth } from '../lib/auth'
import type { MessageResponse } from '../types'

export default function ConfirmEmail() {
  const { confirmEmail } = useAuth()
  const navigate = useNavigate()
  const [params] = useSearchParams()

  const [email, setEmail] = useState(params.get('email') ?? '')
  const [token, setToken] = useState(params.get('token') ?? '')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setError('')
    setBusy(true)
    try {
      await confirmEmail(email, token)
      navigate('/', { replace: true })
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  const resend = async () => {
    setError('')
    setNotice('')
    setBusy(true)
    try {
      const { data } = await api.post<MessageResponse>('/api/auth/resend-confirmation', { email })
      setNotice(data.message)
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthLayout
      title="Confirm your email"
      subtitle={
        params.get('token')
          ? 'Your confirmation token is filled in. Click Confirm email to activate your account.'
          : 'Open the confirmation link we emailed you. It fills in the token for you.'
      }
      footer={<Link to="/login" className="font-semibold text-emerald-700 hover:underline">Back to login</Link>}
    >
      <form onSubmit={submit} className="space-y-4">
        {error && <Alert variant="error">{error}</Alert>}
        {notice && <Alert variant="success"><CheckCircle2 className="h-4 w-4" />{notice}</Alert>}

        <div>
          <label className="label" htmlFor="email">Email address</label>
          <input id="email" type="email" required className="input" value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="token">Confirmation token</label>
          <textarea
            id="token"
            required
            rows={3}
            className="input resize-none font-mono text-xs"
            placeholder="Paste token here"
            value={token}
            onChange={(e) => setToken(e.target.value)}
          />
        </div>

        <button type="submit" className="btn-primary w-full" disabled={busy || !email || !token}>
          {busy ? 'Confirming…' : 'Confirm email'}
        </button>
        <button type="button" className="btn-secondary w-full" onClick={resend} disabled={busy || !email}>
          <RefreshCw className="h-4 w-4" /> Resend confirmation
        </button>
      </form>
    </AuthLayout>
  )
}
