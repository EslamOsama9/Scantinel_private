import { Globe, Play, Plus, ShieldQuestion, Trash2 } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import Drawer from '../components/Drawer'
import { TargetStatusBadge, TargetVerificationCard } from '../components/TargetVerification'
import { Alert, EmptyState, PageHeader, SkeletonRows } from '../components/ui'
import { errorMessage } from '../lib/api'
import { formatDate, timeAgo } from '../lib/format'
import { confirmRemoveTarget, hostKey, parseWebsiteUrl, targetStatusMeta, useAddTarget, useRemoveTarget, useTargets } from '../lib/targets'
import type { TargetDto } from '../types'

export default function Targets() {
  const targets = useTargets()
  const add = useAddTarget()
  const [value, setValue] = useState('')
  const [formError, setFormError] = useState<string | null>(null)
  const [openId, setOpenId] = useState<number | null>(null)
  const open = targets.data?.find((target) => target.id === openId) ?? null

  const remove = useRemoveTarget()

  const submit = (event: FormEvent) => {
    event.preventDefault()
    const parsed = parseWebsiteUrl(value)
    if ('error' in parsed) return setFormError(parsed.error)
    const existing = targets.data?.find((target) => target.host === hostKey(parsed.url))
    if (existing) return setFormError(`${existing.host} is already in your websites.`)

    add.mutate(parsed.url.toString(), {
      onSuccess: (target) => {
        setValue('')
        toast.success(`${target.host} added`)
        if (!target.canScan) setOpenId(target.id)
      },
    })
  }

  const confirmRemove = (target: TargetDto) => {
    if (!confirmRemoveTarget(target)) return
    remove.mutate(target, {
      onSuccess: () => {
        toast.success(`${target.host} removed`, { description: 'Its past scans are kept.' })
        setOpenId(null)
      },
      onError: (error) => toast.error(errorMessage(error)),
    })
  }

  const list = targets.data ?? []

  return (
    <>
      <PageHeader title="Websites" description="Websites you can scan. Each one needs a one-time ownership check." />

      <div className="card mb-6 p-5">
        <form onSubmit={submit} noValidate className="flex flex-col gap-2 sm:flex-row sm:items-start">
          <div className="flex-1">
            <label htmlFor="newWebsite" className="sr-only">Website URL</label>
            <input
              id="newWebsite"
              type="url"
              className="input font-mono text-sm"
              placeholder="https://myshop.com"
              value={value}
              onChange={(e) => {
                setValue(e.target.value)
                setFormError(null)
                add.reset()
              }}
            />
            {(formError || add.isError) && <p className="mt-2 text-sm text-red-600">{formError ?? errorMessage(add.error)}</p>}
          </div>
          <button type="submit" className="btn-primary shrink-0" disabled={add.isPending}>
            <Plus className="h-4 w-4" /> {add.isPending ? 'Adding…' : 'Add website'}
          </button>
        </form>
      </div>

      <div className="card overflow-hidden">
        {targets.isPending ? (
          <SkeletonRows rows={4} />
        ) : targets.isError ? (
          <div className="p-5"><Alert variant="error">{errorMessage(targets.error)}</Alert></div>
        ) : list.length === 0 ? (
          <EmptyState title="Add your first website" description="Enter its URL above. You'll get a code to put on the site to prove it's yours." />
        ) : (
          <div className="overflow-x-auto">
            <table className="table">
              <thead>
                <tr>
                  <th>Website</th>
                  <th>Status</th>
                  <th className="text-right">Scans</th>
                  <th>Last scan</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {list.map((target) => (
                  <tr key={target.id} className="hover:bg-slate-50">
                    <td>
                      <div className="flex items-center gap-3">
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-500">
                          <Globe className="h-4 w-4" />
                        </span>
                        <div className="min-w-0">
                          <div className="font-medium text-slate-900">{target.host}</div>
                          <div className="truncate font-mono text-xs text-slate-500">{target.url}</div>
                        </div>
                      </div>
                    </td>
                    <td>
                      <TargetStatusBadge status={target.status} />
                      {target.verifiedAt && (
                        <div className="mt-1 text-xs text-slate-400">
                          via {target.verifiedVia === 'Dns' ? 'DNS' : 'file'}, {formatDate(target.verifiedAt)}
                        </div>
                      )}
                    </td>
                    <td className="text-right tabular-nums text-slate-700">{target.scanCount}</td>
                    <td className="text-slate-500">{target.lastScanAt ? timeAgo(target.lastScanAt) : '—'}</td>
                    <td>
                      <div className="flex justify-end gap-1.5">
                        {target.canScan ? (
                          <Link to={`/scans/new?target=${target.id}`} className="btn-secondary px-3 py-1.5 text-xs">
                            <Play className="h-3.5 w-3.5" /> Scan
                          </Link>
                        ) : (
                          <button type="button" className="btn-primary px-3 py-1.5 text-xs" onClick={() => setOpenId(target.id)}>
                            <ShieldQuestion className="h-3.5 w-3.5" /> Verify
                          </button>
                        )}
                        <button
                          type="button"
                          className="btn-ghost px-2 py-1.5 text-slate-400 hover:text-red-600"
                          onClick={() => confirmRemove(target)}
                          aria-label={`Remove ${target.host}`}
                          title="Remove"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Drawer
        open={open !== null}
        onClose={() => setOpenId(null)}
        title={open ? `Verify ${open.host}` : ''}
        subtitle={open ? targetStatusMeta[open.status].hint : undefined}
      >
        {open &&
          (open.canScan ? (
            <div className="space-y-4">
              <Alert variant="success">{open.host} is ready to scan.</Alert>
              <Link to={`/scans/new?target=${open.id}`} className="btn-primary"><Play className="h-4 w-4" /> Start a scan</Link>
            </div>
          ) : (
            <TargetVerificationCard key={open.id} target={open} />
          ))}
      </Drawer>
    </>
  )
}
