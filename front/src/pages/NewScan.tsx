import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowRight, CircleAlert, Globe, Info, Play, Plus, ShieldCheck, Trash2, X } from 'lucide-react'
import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'
import { TargetStatusBadge, TargetVerificationCard } from '../components/TargetVerification'
import { Alert, PageHeader, Skeleton, Spinner } from '../components/ui'
import { api, errorMessage } from '../lib/api'
import { categoryLabel } from '../lib/format'
import { confirmRemoveTarget, hostKey, parseWebsiteUrl, targetStatusMeta, useAddTarget, useRemoveTarget, useTargets } from '../lib/targets'
import type { CategoryInfo, ScanJobDto, TargetDto } from '../types'

function AddWebsiteForm({ onAdded, onCancel, existing }: { onAdded: (target: TargetDto) => void; onCancel?: () => void; existing: TargetDto[] }) {
  const [value, setValue] = useState('')
  const [error, setError] = useState<string | null>(null)
  const add = useAddTarget()

  const submit = (event: FormEvent) => {
    event.preventDefault()
    const parsed = parseWebsiteUrl(value)
    if ('error' in parsed) return setError(parsed.error)

    // Already in the list: just select it instead of failing with a conflict.
    const match = existing.find((target) => target.host === hostKey(parsed.url))
    if (match) return onAdded(match)

    add.mutate(parsed.url.toString(), {
      onSuccess: (target) => {
        toast.success(`${target.host} added`)
        onAdded(target)
      },
    })
  }

  return (
    <form onSubmit={submit} className="space-y-3" noValidate>
      <label className="label" htmlFor="websiteUrl">Website URL</label>
      <div className="flex flex-col gap-2 sm:flex-row">
        <input
          id="websiteUrl"
          type="url"
          autoFocus
          className="input min-w-0 flex-1 font-mono text-sm"
          placeholder="https://myshop.com"
          value={value}
          onChange={(e) => {
            setValue(e.target.value)
            setError(null)
            add.reset()
          }}
        />
        <div className="flex gap-2">
          <button type="submit" className="btn-primary shrink-0" disabled={add.isPending}>
            <Plus className="h-4 w-4" /> {add.isPending ? 'Adding…' : 'Add website'}
          </button>
          {onCancel && (
            <button type="button" className="btn-ghost" onClick={onCancel} aria-label="Cancel">
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>
      {(error || add.isError) && <p className="text-sm text-red-600">{error ?? errorMessage(add.error)}</p>}
    </form>
  )
}

export default function NewScan() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [searchParams, setSearchParams] = useSearchParams()
  const targets = useTargets()
  const list = useMemo(() => targets.data ?? [], [targets.data])

  const requestedId = Number(searchParams.get('target')) || null
  const [adding, setAdding] = useState(false)
  const [scanUrl, setScanUrl] = useState('')
  const [scanUrlError, setScanUrlError] = useState<string | null>(null)

  // Selection lives in the URL (?target=id) so links from the Websites page land on the right one.
  const selected =
    list.find((target) => target.id === requestedId) ?? list.find((target) => target.canScan) ?? list[0] ?? null

  const select = (id: number) => setSearchParams({ target: String(id) }, { replace: true })

  const remove = useRemoveTarget()
  const removeSelected = () => {
    if (!selected || !confirmRemoveTarget(selected)) return
    const host = selected.host
    remove.mutate(selected, {
      onSuccess: () => {
        toast.success(`${host} removed`, { description: 'Its past scans are kept.' })
        setSearchParams({}, { replace: true })
      },
      onError: (error) => toast.error('Could not remove the website', { description: errorMessage(error) }),
    })
  }

  useEffect(() => {
    setScanUrl(selected?.url ?? '')
    setScanUrlError(null)
  }, [selected?.id, selected?.url])

  const categories = useQuery({
    queryKey: ['categories'],
    queryFn: async () => (await api.get<CategoryInfo[]>('/api/categories')).data,
    staleTime: 5 * 60 * 1000,
  })

  const start = useMutation({
    mutationFn: async (url: string) => (await api.post<ScanJobDto>('/api/scans', { targetUrl: url })).data,
    onSuccess: async (job) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['history'] }),
        queryClient.invalidateQueries({ queryKey: ['findings'] }),
        queryClient.invalidateQueries({ queryKey: ['targets'] }),
      ])
      toast.success('Scan started', { description: job.targetUrl })
      navigate(`/scans/${job.id}`)
    },
  })

  const submitScan = (event: FormEvent) => {
    event.preventDefault()
    if (!selected) return
    const parsed = parseWebsiteUrl(scanUrl)
    if ('error' in parsed) return setScanUrlError(parsed.error)
    if (hostKey(parsed.url) !== selected.host) return setScanUrlError(`The start URL must be on ${selected.host}.`)
    start.mutate(parsed.url.toString())
  }

  const onAdded = (target: TargetDto) => {
    setAdding(false)
    select(target.id)
  }

  return (
    <>
      <PageHeader
        title="New scan"
        description="Pick one of your websites. Only websites you have verified can be scanned."
        actions={<Link to="/targets" className="btn-secondary"><Globe className="h-4 w-4" /> Manage websites</Link>}
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <div className="card p-6">
            {targets.isPending ? (
              <div className="space-y-3">
                <Skeleton className="h-4 w-24" />
                <Skeleton className="h-10 w-full" />
              </div>
            ) : targets.isError ? (
              <Alert variant="error">{errorMessage(targets.error)}</Alert>
            ) : list.length === 0 || adding ? (
              <div className="space-y-4">
                {list.length === 0 && (
                  <div>
                    <h2 className="font-semibold text-slate-900">Add the website you want to scan</h2>
                    <p className="mt-1 text-sm text-slate-500">
                      You'll get a short code to put on the site, so we know it's yours. You do this once per website.
                    </p>
                  </div>
                )}
                <AddWebsiteForm existing={list} onAdded={onAdded} onCancel={list.length ? () => setAdding(false) : undefined} />
              </div>
            ) : (
              selected && (
                <form onSubmit={submitScan} className="space-y-5">
                  {start.isError && <Alert variant="error">{errorMessage(start.error)}</Alert>}

                  <div>
                    <label className="label" htmlFor="target">Website</label>
                    <div className="flex flex-col gap-2 sm:flex-row">
                      <select
                        id="target"
                        className="input min-w-0 flex-1"
                        value={selected.id}
                        onChange={(e) => {
                          select(Number(e.target.value))
                          start.reset()
                        }}
                      >
                        {list.map((target) => (
                          <option key={target.id} value={target.id}>
                            {target.host} — {targetStatusMeta[target.status].label}
                          </option>
                        ))}
                      </select>
                      <div className="flex shrink-0 gap-2">
                        <button type="button" className="btn-secondary" onClick={() => setAdding(true)}>
                          <Plus className="h-4 w-4" /> Add website
                        </button>
                        <button
                          type="button"
                          className="btn-secondary px-3 text-slate-500 hover:text-red-600"
                          onClick={removeSelected}
                          disabled={remove.isPending}
                          aria-label={`Remove ${selected.host}`}
                          title={`Remove ${selected.host}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <TargetStatusBadge status={selected.status} />
                      <span>{targetStatusMeta[selected.status].hint}</span>
                    </div>
                  </div>

                  {selected.canScan && (
                    <>
                      <div>
                        <label className="label" htmlFor="scanUrl">Start URL</label>
                        <input
                          id="scanUrl"
                          type="url"
                          className="input font-mono text-sm"
                          value={scanUrl}
                          onChange={(e) => {
                            setScanUrl(e.target.value)
                            setScanUrlError(null)
                          }}
                        />
                        {scanUrlError ? (
                          <p className="mt-2 text-sm text-red-600">{scanUrlError}</p>
                        ) : (
                          <p className="mt-2 text-xs text-slate-500">
                            Any page on <strong>{selected.host}</strong>. The URL must be reachable <strong>from the scanner</strong>:
                            for an app on your machine use <code className="rounded bg-slate-100 px-1 py-0.5">host.docker.internal</code> instead of localhost.
                          </p>
                        )}
                      </div>

                      <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
                        <p className="flex items-center gap-2 text-sm font-semibold text-slate-800">
                          <ShieldCheck className="h-4 w-4 text-emerald-600" /> Scope is enforced by the backend
                        </p>
                        <p className="mt-1.5 text-xs leading-relaxed text-slate-500">
                          Active and passive scanners are disabled by default; only whitelisted rule IDs and approved custom
                          checks run. Alerts outside the catalog are dropped before storage.
                        </p>
                      </div>

                      <div className="flex items-center gap-3">
                        <button type="submit" className="btn-primary" disabled={start.isPending}>
                          <Play className="h-4 w-4" /> {start.isPending ? 'Starting…' : 'Start scan'}
                        </button>
                        <span className="text-xs text-slate-400">You can follow progress live on the next screen.</span>
                      </div>
                    </>
                  )}
                </form>
              )
            )}
          </div>

          {selected && !selected.canScan && !adding && (
            <div className="card">
              <div className="card-header">
                <h2 className="font-semibold text-slate-900">Verify you own {selected.host}</h2>
                <p className="mt-0.5 text-sm text-slate-500">Pick one method. Once verified, you can scan this website any time.</p>
              </div>
              <div className="p-6">
                <TargetVerificationCard key={selected.id} target={selected} />
              </div>
            </div>
          )}
        </div>

        <div className="card h-fit p-6">
          <h2 className="flex items-center gap-2 font-semibold text-slate-900">
            <Info className="h-4 w-4 text-sky-600" /> What will be checked
          </h2>
          {categories.isPending ? (
            <Spinner label="Loading categories…" />
          ) : categories.isError ? (
            <div className="mt-3 text-sm text-red-600">{errorMessage(categories.error)}</div>
          ) : (
            <ul className="mt-4 space-y-2">
              {categories.data?.map((category) => (
                <li key={category.category} className="flex items-start gap-2 text-sm text-slate-600">
                  <ArrowRight className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" />
                  <span>{categoryLabel(category.category)}</span>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-4 border-t border-slate-100 pt-4 text-xs text-slate-400">
            DOM XSS and authenticated-only checks are documented limitations.
          </p>
        </div>
      </div>

      <div className="mt-6 flex items-start gap-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
        <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" />
        <span>Only scan targets you own or have explicit written permission to test.</span>
      </div>
    </>
  )
}
