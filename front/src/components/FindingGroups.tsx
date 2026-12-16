import { ExternalLink, Layers, List } from 'lucide-react'
import type { ReactNode } from 'react'
import { useSearchParams } from 'react-router-dom'
import { FindingStatusBadge } from './FindingTriage'
import type { GroupableFinding } from '../lib/findingGroups'

export type FindingsView = 'grouped' | 'all'

/** Grouped is the default; `?view=all` shows one row per finding, so the choice survives a refresh. */
export function useFindingsView(): [FindingsView, (view: FindingsView) => void] {
  const [params, setParams] = useSearchParams()
  const view: FindingsView = params.get('view') === 'all' ? 'all' : 'grouped'
  const setView = (next: FindingsView) => {
    const updated = new URLSearchParams(params)
    if (next === 'all') updated.set('view', 'all')
    else updated.delete('view')
    setParams(updated, { replace: true })
  }
  return [view, setView]
}

export function FindingsViewToggle({
  view,
  onChange,
  groupCount,
  findingCount,
}: {
  view: FindingsView
  onChange: (view: FindingsView) => void
  groupCount: number
  findingCount: number
}) {
  const options: { key: FindingsView; label: string; count: number; icon: typeof Layers }[] = [
    { key: 'grouped', label: 'Grouped', count: groupCount, icon: Layers },
    { key: 'all', label: 'All findings', count: findingCount, icon: List },
  ]
  return (
    <div role="radiogroup" aria-label="Findings view" className="inline-flex rounded-lg border border-slate-200 bg-surface p-0.5">
      {options.map(({ key, label, count, icon: Icon }) => {
        const active = view === key
        return (
          <button
            key={key}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(key)}
            className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-semibold transition ${
              active ? 'bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-200' : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <Icon className="h-3.5 w-3.5" /> {label}
            <span className={`tabular-nums ${active ? 'text-emerald-600' : 'text-slate-400'}`}>{count}</span>
          </button>
        )
      })}
    </div>
  )
}

export function UrlCountBadge({ count }: { count: number }) {
  return (
    <span className="badge whitespace-nowrap bg-slate-100 text-slate-600 ring-1 ring-inset ring-slate-200">
      {count} URL{count === 1 ? '' : 's'}
    </span>
  )
}

/**
 * The findings of one grouped issue: URL, parameter and status per row.
 * `renderAside` adds per-row content (e.g. a "New" badge); `renderExpanded` shows details under the
 * selected row; `onSelect` is called with the clicked finding.
 */
export function GroupInstanceList<T extends GroupableFinding>({
  findings,
  selectedId,
  onSelect,
  renderAside,
  renderExpanded,
}: {
  findings: T[]
  selectedId?: number | null
  onSelect: (finding: T) => void
  renderAside?: (finding: T) => ReactNode
  renderExpanded?: (finding: T) => ReactNode
}) {
  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-surface">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-3 border-b border-slate-200 px-4 py-2 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
        <span>URL / parameter</span>
        <span>Status</span>
      </div>
      <ul className="max-h-[28rem] divide-y divide-slate-100 overflow-y-auto">
        {findings.map((finding) => {
          const selected = selectedId === finding.id
          return (
            <li key={finding.id}>
              <div
                role="button"
                tabIndex={0}
                aria-expanded={renderExpanded ? selected : undefined}
                onClick={() => onSelect(finding)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault()
                    onSelect(finding)
                  }
                }}
                className={`grid cursor-pointer grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-2.5 text-sm transition hover:bg-slate-50 ${selected ? 'bg-slate-50' : ''}`}
              >
                <div className="min-w-0">
                  <div className="flex min-w-0 items-center gap-1.5">
                    <span className="truncate text-xs text-slate-700" title={finding.url ?? undefined}>{finding.url ?? '—'}</span>
                    {finding.url && (
                      <a
                        href={finding.url}
                        target="_blank"
                        rel="noreferrer"
                        onClick={(event) => event.stopPropagation()}
                        className="shrink-0 text-slate-400 hover:text-sky-700"
                        aria-label="Open URL"
                      >
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                  {finding.parameter && <div className="text-[11px] text-slate-400">param: {finding.parameter}</div>}
                </div>
                <div className="flex items-center gap-2">
                  {renderAside?.(finding)}
                  <FindingStatusBadge status={finding.status} />
                </div>
              </div>
              {selected && renderExpanded && <div className="border-t border-slate-100 bg-slate-50 p-4">{renderExpanded(finding)}</div>}
            </li>
          )
        })}
      </ul>
    </div>
  )
}
