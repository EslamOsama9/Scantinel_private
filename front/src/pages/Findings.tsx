import { useQuery } from '@tanstack/react-query'
import { ArrowUpRight, ChevronRight, ExternalLink, RefreshCw, Search, ShieldAlert, X } from 'lucide-react'
import { useMemo } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import CopyButton from '../components/CopyButton'
import Drawer from '../components/Drawer'
import { FindingsViewToggle, GroupInstanceList, UrlCountBadge, useFindingsView } from '../components/FindingGroups'
import { FindingStatusBadge, FindingTriagePanel, GroupStatusBadge } from '../components/FindingTriage'
import { LikelyFalsePositives, VerificationBadge, VerificationNote } from '../components/FindingVerification'
import VulnerabilityDetails from '../components/VulnerabilityDetails'
import { Alert, EmptyState, PageHeader, SeverityBadge, SkeletonRows } from '../components/ui'
import { api, errorMessage } from '../lib/api'
import { allCategories, categoryLabel, formatDate, hostOf, timeAgo, toFindingDto } from '../lib/format'
import { groupFindings, parametersLabel } from '../lib/findingGroups'
import { findingStatusMeta, findingStatusOrder, isOpenIssue } from '../lib/findingStatus'
import { severityKey, severityMeta, severityOrder, type SeverityKey } from '../lib/severity'
import { isLikelyFalsePositive, verificationMeta } from '../lib/verification'
import type { RawFinding, ScanHistoryDto } from '../types'

type SortKey = 'newest' | 'oldest' | 'severity'

const sortLabels: Record<SortKey, string> = {
  newest: 'Newest first',
  oldest: 'Oldest first',
  severity: 'Severity (high → info)',
}

export default function Findings() {
  // Filters live in the URL so a filtered view can be linked or refreshed.
  const [params, setParams] = useSearchParams()
  const search = params.get('q') ?? ''
  const category = params.get('category') ?? ''
  const scanId = params.get('scan') ?? ''
  // '' = any status, 'open' = Open + Confirmed, or one exact status.
  const status = params.get('status') ?? ''
  const retest = params.get('retest') ?? ''
  const sort = (params.get('sort') as SortKey | null) ?? 'newest'
  const severities = (params.get('severity')?.split(',').filter(Boolean) ?? []) as SeverityKey[]
  const selectedId = Number(params.get('finding')) || null
  const selectedGroupKey = params.get('group')
  const [view, setView] = useFindingsView()

  const update = (changes: Record<string, string | null>) => {
    const next = new URLSearchParams(params)
    for (const [key, value] of Object.entries(changes)) {
      if (value) next.set(key, value)
      else next.delete(key)
    }
    setParams(next, { replace: true })
  }

  const findings = useQuery({
    queryKey: ['findings'],
    queryFn: async () => (await api.get<RawFinding[]>('/api/findings')).data,
    refetchInterval: 15000,
  })

  const history = useQuery({
    queryKey: ['history'],
    queryFn: async () => (await api.get<ScanHistoryDto[]>('/api/me/history')).data,
  })

  const all = useMemo(() => (findings.data ?? []).map(toFindingDto), [findings.data])
  // Likely false positives are listed apart and left out of the counts.
  const counted = useMemo(() => all.filter((finding) => !isLikelyFalsePositive(finding)), [all])
  const targets = useMemo(() => new Map((history.data ?? []).map((scan) => [scan.scanId, scan.targetUrl])), [history.data])

  const counts = useMemo(() => {
    const result: Record<SeverityKey, number> = { high: 0, medium: 0, low: 0, info: 0 }
    counted.forEach((finding) => (result[severityKey(finding.severity)] += 1))
    return result
  }, [counted])

  const matching = useMemo(() => {
    const term = search.trim().toLowerCase()
    const filtered = all.filter((finding) => {
      if (category && finding.category !== category) return false
      if (scanId && String(finding.scanJobId) !== scanId) return false
      if (status === 'open' ? !isOpenIssue(finding.status) : status && finding.status !== status) return false
      if (retest && !isLikelyFalsePositive(finding) && finding.verification !== retest) return false
      if (severities.length && !severities.includes(severityKey(finding.severity))) return false
      if (term) {
        const haystack = [finding.name, finding.url, finding.parameter, finding.description, categoryLabel(finding.category)]
          .join(' ')
          .toLowerCase()
        if (!haystack.includes(term)) return false
      }
      return true
    })

    return filtered.sort((a, b) => {
      if (sort === 'severity') {
        const diff = severityMeta[severityKey(a.severity)].rank - severityMeta[severityKey(b.severity)].rank
        if (diff !== 0) return diff
      }
      const time = new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      return sort === 'oldest' ? -time || a.id - b.id : time || b.id - a.id
    })
  }, [all, category, retest, scanId, search, severities, sort, status])

  const rows = useMemo(() => matching.filter((finding) => !isLikelyFalsePositive(finding)), [matching])
  const falsePositives = useMemo(() => matching.filter(isLikelyFalsePositive), [matching])

  const selected = selectedId ? all.find((finding) => finding.id === selectedId) : undefined
  // Groups keep the order of the sorted rows. The open group is looked up among all findings, so
  // it stays open when triage moves its findings out of the current status filter.
  const groups = useMemo(() => groupFindings(rows), [rows])
  const selectedGroup = useMemo(
    () => (selectedGroupKey ? groupFindings(counted).find((group) => group.key === selectedGroupKey) : undefined),
    [counted, selectedGroupKey],
  )
  const groupNote = selectedGroup?.findings.every((item) => item.note === selectedGroup.findings[0].note)
    ? selectedGroup.findings[0].note
    : null
  const filtersActive = Boolean(search || category || scanId || status || retest || severities.length)

  const toggleSeverity = (key: SeverityKey) => {
    const next = severities.includes(key) ? severities.filter((item) => item !== key) : [...severities, key]
    update({ severity: next.join(',') || null })
  }

  return (
    <>
      <PageHeader
        title="Findings"
        description="Every in-scope finding from your scans. Search, filter and open any finding for full evidence."
        actions={
          <button className="btn-secondary" onClick={() => void findings.refetch()} disabled={findings.isFetching}>
            <RefreshCw className={`h-4 w-4 ${findings.isFetching ? 'animate-spin' : ''}`} /> Refresh
          </button>
        }
      />

      {/* Severity chips double as quick filters */}
      <div className="mb-4 flex flex-wrap gap-2">
        {severityOrder.map((key) => {
          const active = severities.includes(key)
          return (
            <button
              key={key}
              type="button"
              onClick={() => toggleSeverity(key)}
              aria-pressed={active}
              className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-sm font-medium transition ${
                active
                  ? 'border-slate-900 bg-slate-900 text-slate-50'
                  : 'border-slate-200 bg-surface text-slate-600 hover:border-slate-300 hover:text-slate-900'
              }`}
            >
              <span className="h-2 w-2 rounded-full" style={{ background: severityMeta[key].color }} />
              {severityMeta[key].label}
              <span className={`tabular-nums ${active ? 'text-slate-300' : 'text-slate-400'}`}>{counts[key]}</span>
            </button>
          )
        })}
      </div>

      <div className="card mb-6 grid gap-3 p-4 md:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-[minmax(0,1fr)_12rem_11rem_11rem_11rem_11rem]">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            className="input pl-9"
            placeholder="Search name, URL, parameter…"
            value={search}
            onChange={(event) => update({ q: event.target.value || null })}
            aria-label="Search findings"
          />
        </div>
        <select className="input" value={category} onChange={(event) => update({ category: event.target.value || null })} aria-label="Category">
          <option value="">All categories</option>
          {allCategories.map((item) => (
            <option key={item} value={item}>{categoryLabel(item)}</option>
          ))}
        </select>
        <select className="input" value={scanId} onChange={(event) => update({ scan: event.target.value || null })} aria-label="Scan">
          <option value="">All scans</option>
          {(history.data ?? []).map((scan) => (
            <option key={scan.scanId} value={scan.scanId}>#{scan.scanId} · {hostOf(scan.targetUrl)}</option>
          ))}
        </select>
        <select className="input" value={status} onChange={(event) => update({ status: event.target.value || null })} aria-label="Status">
          <option value="">Any status</option>
          <option value="open">Needs attention</option>
          {findingStatusOrder.map((key) => (
            <option key={key} value={key}>{findingStatusMeta[key].label}</option>
          ))}
        </select>
        <select className="input" value={retest} onChange={(event) => update({ retest: event.target.value || null })} aria-label="Re-test result">
          <option value="">Any re-test result</option>
          {(['Verified', 'NeedsReview', 'NotChecked'] as const).map((key) => (
            <option key={key} value={key}>{verificationMeta[key].label}</option>
          ))}
        </select>
        <select className="input" value={sort} onChange={(event) => update({ sort: event.target.value === 'newest' ? null : event.target.value })} aria-label="Sort">
          {Object.entries(sortLabels).map(([key, label]) => (
            <option key={key} value={key}>{label}</option>
          ))}
        </select>
      </div>

      {findings.isError && <div className="mb-4"><Alert variant="error">{errorMessage(findings.error)}</Alert></div>}

      <section className="card">
        <div className="card-header flex items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 font-semibold text-slate-900">
            <ShieldAlert className="h-4 w-4 text-emerald-600" />
            {filtersActive ? `${rows.length} of ${counted.length} findings` : `${counted.length} findings`}
            {view === 'grouped' && rows.length > 0 && (
              <span className="text-sm font-normal text-slate-500">· {groups.length} issue{groups.length === 1 ? '' : 's'}</span>
            )}
          </h2>
          <div className="flex flex-wrap items-center gap-3">
            {filtersActive && (
              <button
                type="button"
                className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-slate-900"
                onClick={() => setParams(view === 'all' ? { view: 'all' } : {}, { replace: true })}
              >
                <X className="h-3.5 w-3.5" /> Clear filters
              </button>
            )}
            {all.length > 0 && <FindingsViewToggle view={view} onChange={setView} groupCount={groups.length} findingCount={rows.length} />}
          </div>
        </div>

        {findings.isPending ? (
          <SkeletonRows rows={8} />
        ) : rows.length === 0 ? (
          filtersActive ? (
            <EmptyState title="No matching findings" description="Try a different search or clear the filters." />
          ) : (
            <EmptyState
              title="No findings yet"
              description="Findings from your scans show up here."
              action={<Link to="/scans/new" className="btn-primary">Start a scan</Link>}
            />
          )
        ) : view === 'grouped' ? (
          <div className="overflow-x-auto">
            <table className="table">
              <thead>
                <tr>
                  <th>Severity</th>
                  <th>Status</th>
                  <th>Re-test</th>
                  <th>Issue</th>
                  <th>Affected</th>
                  <th>Scan</th>
                  <th>Found</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {groups.map((group) => {
                  const single = group.findings.length === 1 ? group.findings[0] : null
                  const paramText = parametersLabel(group.parameters)
                  const newest = group.findings.reduce((latest, item) => (item.createdAt > latest ? item.createdAt : latest), group.findings[0].createdAt)
                  return (
                    <tr
                      key={group.key}
                      className="cursor-pointer hover:bg-slate-50"
                      onClick={() => update(single ? { finding: String(single.id), group: null } : { group: group.key, finding: null })}
                    >
                      <td><SeverityBadge severity={group.severity} /></td>
                      <td><GroupStatusBadge statusCounts={group.statusCounts} /></td>
                      <td><VerificationBadge findings={group.findings} /></td>
                      <td className="max-w-md">
                        <div className="truncate font-medium text-slate-800">{group.name}</div>
                        <div className="truncate text-xs text-slate-500" title={single?.url ?? undefined}>
                          {single?.url ?? categoryLabel(group.category)}
                          {paramText && <> · {paramText}</>}
                        </div>
                      </td>
                      <td><UrlCountBadge count={group.urlCount} /></td>
                      <td>
                        <Link
                          to={`/scans/${group.scanJobId}`}
                          onClick={(event) => event.stopPropagation()}
                          className="text-xs font-semibold text-emerald-700 hover:underline"
                          title={group.scanJobId != null ? targets.get(group.scanJobId) : undefined}
                        >
                          #{group.scanJobId}
                        </Link>
                      </td>
                      <td className="whitespace-nowrap text-xs text-slate-500" title={formatDate(newest)}>{timeAgo(newest)}</td>
                      <td className="text-right text-slate-400"><ChevronRight className="ml-auto h-4 w-4" /></td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="table">
              <thead>
                <tr>
                  <th>Severity</th>
                  <th>Status</th>
                  <th>Re-test</th>
                  <th>Finding</th>
                  <th>Target</th>
                  <th>Scan</th>
                  <th>Found</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {rows.map((finding) => (
                  <tr
                    key={finding.id}
                    className="cursor-pointer hover:bg-slate-50"
                    onClick={() => update({ finding: String(finding.id) })}
                  >
                    <td><SeverityBadge severity={finding.severity} /></td>
                    <td><FindingStatusBadge status={finding.status} /></td>
                    <td><VerificationBadge findings={[finding]} /></td>
                    <td className="max-w-md">
                      <div className="truncate font-medium text-slate-800">{finding.name}</div>
                      <div className="truncate text-xs text-slate-500">
                        {categoryLabel(finding.category)}
                        {finding.parameter && <> · param <code className="font-mono">{finding.parameter}</code></>}
                      </div>
                    </td>
                    <td className="max-w-xs">
                      <div className="truncate text-xs text-slate-600" title={finding.url ?? undefined}>{finding.url ?? '—'}</div>
                    </td>
                    <td>
                      <Link
                        to={`/scans/${finding.scanJobId}`}
                        onClick={(event) => event.stopPropagation()}
                        className="text-xs font-semibold text-emerald-700 hover:underline"
                        title={targets.get(finding.scanJobId)}
                      >
                        #{finding.scanJobId}
                      </Link>
                    </td>
                    <td className="whitespace-nowrap text-xs text-slate-500" title={formatDate(finding.createdAt)}>{timeAgo(finding.createdAt)}</td>
                    <td className="text-right text-slate-400"><ChevronRight className="ml-auto h-4 w-4" /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <LikelyFalsePositives findings={falsePositives} onSelect={(item) => update({ finding: String(item.id), group: null })} />

      <Drawer
        open={Boolean(selectedGroup) && !selected}
        onClose={() => update({ group: null })}
        title={selectedGroup?.name}
        subtitle={
          selectedGroup && (
            <>
              {selectedGroup.findings.length} findings on {selectedGroup.urlCount} URL{selectedGroup.urlCount === 1 ? '' : 's'} · scan #{selectedGroup.scanJobId} ·{' '}
              {categoryLabel(selectedGroup.category)}
            </>
          )
        }
        actions={
          selectedGroup?.scanJobId != null && (
            <Link to={`/scans/${selectedGroup.scanJobId}`} className="btn-ghost" title="Open scan" aria-label="Open scan">
              <ArrowUpRight className="h-4 w-4" />
            </Link>
          )
        }
      >
        {selectedGroup && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-2">
              <SeverityBadge severity={selectedGroup.severity} />
              <GroupStatusBadge statusCounts={selectedGroup.statusCounts} />
              <VerificationBadge findings={selectedGroup.findings} />
            </div>
            <FindingTriagePanel
              key={`${selectedGroup.key}-${selectedGroup.statusCounts.map((item) => `${item.status}${item.count}`).join()}-${groupNote ?? ''}`}
              finding={{ id: selectedGroup.findings[0].id, status: selectedGroup.status, note: groupNote }}
              findingIds={selectedGroup.findings.map((item) => item.id)}
            />
            <div>
              <p className="mb-2 text-xs text-slate-500">Open a URL for its evidence and its own triage.</p>
              <GroupInstanceList
                findings={selectedGroup.findings}
                onSelect={(item) => update({ finding: String(item.id) })}
                renderAside={(item) => <VerificationBadge findings={[item]} />}
              />
            </div>
          </div>
        )}
      </Drawer>

      <Drawer
        open={Boolean(selected)}
        onClose={() => update({ finding: null })}
        title={selected?.name}
        subtitle={selected && <>Finding #{selected.id} · scan #{selected.scanJobId} · {formatDate(selected.createdAt)}</>}
        actions={
          selected && (
            <>
              {selected.url && <CopyButton value={selected.url} label="Copy URL" />}
              {selected.url && (
                <a href={selected.url} target="_blank" rel="noreferrer" className="btn-ghost" title="Open URL" aria-label="Open URL">
                  <ExternalLink className="h-4 w-4" />
                </a>
              )}
              <Link to={`/scans/${selected.scanJobId}`} className="btn-ghost" title="Open scan" aria-label="Open scan">
                <ArrowUpRight className="h-4 w-4" />
              </Link>
            </>
          )
        }
      >
        {selected && (
          <div className="space-y-5">
            <VerificationNote finding={selected} />
            <FindingTriagePanel key={`${selected.id}-${selected.status}-${selected.note ?? ''}`} finding={selected} />
            <VulnerabilityDetails finding={selected} />
          </div>
        )}
      </Drawer>
    </>
  )
}
