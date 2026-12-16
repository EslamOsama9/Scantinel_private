import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Check, ClipboardList, LoaderCircle } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { api, errorMessage } from '../lib/api'
import { timeAgo } from '../lib/format'
import { findingStatusMeta, findingStatusOrder } from '../lib/findingStatus'
import type { FindingStatus, RawFinding } from '../types'

export function FindingStatusBadge({ status }: { status: FindingStatus }) {
  const meta = findingStatusMeta[status]
  return (
    <span className={`badge whitespace-nowrap ${meta.className}`} title={meta.hint}>
      {meta.label}
    </span>
  )
}

/** One badge when every instance shares a status, otherwise a breakdown such as "2 Open · 2 Fixed". */
export function GroupStatusBadge({ statusCounts }: { statusCounts: { status: FindingStatus; count: number }[] }) {
  if (statusCounts.length === 1) return <FindingStatusBadge status={statusCounts[0].status} />
  return (
    <span className="badge whitespace-nowrap bg-slate-100 text-slate-700 ring-1 ring-inset ring-slate-200" title="The URLs of this issue have different statuses">
      {statusCounts.map(({ status, count }) => `${count} ${findingStatusMeta[status].label}`).join(' · ')}
    </span>
  )
}

/**
 * Status buttons and a note for one finding, or for every finding of a grouped issue when
 * `findingIds` is given. The API applies them to the same issue in every scan of the website.
 * A null status means the group's findings differ and nothing is preselected.
 */
export function FindingTriagePanel({
  finding,
  findingIds,
}: {
  finding: { id: number; status: FindingStatus | null; note: string | null; statusUpdatedAt?: string | null }
  findingIds?: number[]
}) {
  const queryClient = useQueryClient()
  const bulk = findingIds !== undefined && findingIds.length > 1
  const [status, setStatus] = useState<FindingStatus | null>(finding.status)
  const [note, setNote] = useState(finding.note ?? '')
  const dirty = status !== null && (status !== finding.status || note.trim() !== (finding.note ?? ''))

  const save = useMutation({
    mutationFn: async (): Promise<FindingStatus> => {
      const body = { status, note: note.trim() || null }
      if (bulk) {
        await api.patch('/api/findings/status', { ...body, findingIds })
        return status!
      }
      return (await api.patch<RawFinding>(`/api/findings/${finding.id}`, body)).data.status
    },
    onSuccess: (saved) => {
      const label = findingStatusMeta[saved].label.toLowerCase()
      toast.success(bulk ? `Marked ${findingIds!.length} findings ${label}` : `Marked ${label}`, {
        description: bulk ? 'Applied to every finding of this issue, in every scan of the website.' : 'Applied to this issue in every scan of the website.',
      })
      for (const key of [['findings'], ['scan-findings'], ['scan'], ['scan-compare']]) {
        void queryClient.invalidateQueries({ queryKey: key })
      }
    },
  })

  return (
    <section className="rounded-xl border border-slate-200 bg-surface p-4">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
          <ClipboardList className="h-4 w-4 text-slate-500" /> {bulk ? `Triage this issue · ${findingIds!.length} findings` : 'Triage'}
        </h3>
        {finding.statusUpdatedAt && <span className="text-xs text-slate-400">Updated {timeAgo(finding.statusUpdatedAt)}</span>}
      </div>

      <div role="radiogroup" aria-label="Finding status" className="flex flex-wrap gap-1.5">
        {findingStatusOrder.map((key) => {
          const active = status === key
          return (
            <button
              key={key}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => setStatus(key)}
              className={`inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                active ? findingStatusMeta[key].className : 'border border-slate-200 text-slate-500 hover:border-slate-300 hover:text-slate-800'
              }`}
            >
              {active && <Check className="h-3.5 w-3.5" />}
              {findingStatusMeta[key].label}
            </button>
          )
        })}
      </div>
      <p className="mt-2 text-xs text-slate-500">
        {status ? findingStatusMeta[status].hint : 'These findings have different statuses. Pick one to apply to all of them.'}
      </p>

      <label htmlFor={`note-${finding.id}`} className="label mt-3">Note</label>
      <textarea
        id={`note-${finding.id}`}
        rows={3}
        maxLength={2000}
        className="input resize-y"
        placeholder="Why this status? e.g. Fixed in release 1.4, parameter is now bound."
        value={note}
        onChange={(event) => setNote(event.target.value)}
      />

      {save.isError && <p className="mt-2 text-sm text-red-600">{errorMessage(save.error)}</p>}

      <div className="mt-3 flex items-center gap-3">
        <button type="button" className="btn-primary py-2" disabled={!dirty || save.isPending} onClick={() => save.mutate()}>
          {save.isPending ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
          {save.isPending ? 'Saving…' : bulk ? `Apply to ${findingIds!.length}` : 'Save'}
        </button>
        {!dirty && status !== null && !save.isPending && <span className="text-xs text-slate-400">No changes</span>}
      </div>
    </section>
  )
}
