import { CalendarDays, CheckCircle2, KeyRound, LogOut, Mail, UserRound } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { Alert, PageHeader } from '../components/ui'
import { errorMessage } from '../lib/api'
import { useAuth } from '../lib/auth'
import { formatDate } from '../lib/format'

export default function Profile() {
  const { user, changePassword, logout } = useAuth()
  const navigate = useNavigate()
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setError('')
    setMessage('')
    setBusy(true)
    try {
      const result = await changePassword(currentPassword, newPassword)
      setMessage(result)
      toast.success('Password changed')
      setCurrentPassword('')
      setNewPassword('')
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  const handleLogout = async () => {
    await logout()
    navigate('/login', { replace: true })
  }

  return (
    <>
      <PageHeader title="Profile" description="Your account details and password settings." />

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="card p-6">
          <h2 className="mb-5 flex items-center gap-2 font-semibold text-slate-900">
            <UserRound className="h-4 w-4 text-emerald-600" /> Account
          </h2>
          <dl className="space-y-4">
            {[
              { icon: UserRound, label: 'Display name', value: user?.displayName || '—' },
              { icon: Mail, label: 'Email', value: user?.email || '—' },
              { icon: CalendarDays, label: 'Member since', value: formatDate(user?.createdAt) },
            ].map(({ icon: Icon, label, value }) => (
              <div key={label} className="flex items-start gap-3">
                <Icon className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                <div>
                  <dt className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">{label}</dt>
                  <dd className="text-sm text-slate-800">{value}</dd>
                </div>
              </div>
            ))}
          </dl>
          <button type="button" className="btn-danger mt-6" onClick={handleLogout}>
            <LogOut className="h-4 w-4" /> Log out
          </button>
        </div>

        <div className="card p-6">
          <h2 className="mb-5 flex items-center gap-2 font-semibold text-slate-900">
            <KeyRound className="h-4 w-4 text-emerald-600" /> Change password
          </h2>
          <form onSubmit={submit} className="space-y-4">
            {error && <Alert variant="error">{error}</Alert>}
            {message && <Alert variant="success"><CheckCircle2 className="h-4 w-4" />{message}</Alert>}

            <div>
              <label className="label" htmlFor="currentPassword">Current password</label>
              <input
                id="currentPassword"
                type="password"
                required
                autoComplete="current-password"
                className="input"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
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
              />
            </div>
            <button type="submit" className="btn-primary" disabled={busy}>
              {busy ? 'Updating…' : 'Update password'}
            </button>
            <p className="text-xs text-slate-500">
              Changing your password revokes all refresh tokens, so other devices must sign in again.
            </p>
          </form>
        </div>
      </div>
    </>
  )
}
