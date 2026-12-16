import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  ArrowLeft,
  Ban,
  ChevronDown,
  ChevronUp,
  CircleAlert,
  Clock3,
  ExternalLink,
  Link2,
  CircleCheck,
  CirclePlus,
  GitCompareArrows,
  History,
  RefreshCw,
  RotateCw,
  ShieldAlert,
  Trash2,
} from 'lucide-react'
import { FileDown } from 'lucide-react'
import { Fragment, useState, type ReactNode } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { toast } from 'sonner'
import { FindingsViewToggle, GroupInstanceList, UrlCountBadge, useFindingsView } from '../components/FindingGroups'
import { FindingStatusBadge, FindingTriagePanel, GroupStatusBadge } from '../components/FindingTriage'
import ScanStepper from '../components/ScanStepper'
import { LikelyFalsePositives, VerificationBadge, VerificationNote } from '../components/FindingVerification'
import VulnerabilityDetails from '../components/VulnerabilityDetails'
import { Alert, EmptyState, PageHeader, ProgressBar, SeverityBadge, Skeleton, SkeletonRows, StatusBadge } from '../components/ui'
import { api, errorMessage } from '../lib/api'
import { categoryLabel, categoryShortLabel, formatDate, formatDuration, isActiveStatus, toFindingDto } from '../lib/format'
import { groupFindings, parametersLabel } from '../lib/findingGroups'
import { confirmDeleteScan, useDeleteScan } from '../lib/scans'
import { currentStageLabel } from '../lib/scanStages'
import { isLikelyFalsePositive } from '../lib/verification'
import { severityKey, severityMeta, severityOrder } from '../lib/severity'
import type { FindingDto, RawFinding, ScanComparisonDto, ScanJobDto, ScanReportDto } from '../types'

function ChangeBadge({ kind }: { kind: 'new' | 'persisting' }) {
  return kind === 'new' ? (
    <span className="badge bg-sky-50 text-sky-700 ring-1 ring-inset ring-sky-200" title="Not in the previous scan">
      <CirclePlus className="h-3.5 w-3.5" /> New
    </span>
  ) : (
    <span className="badge bg-slate-100 text-slate-600 ring-1 ring-inset ring-slate-200" title="Also in the previous scan">
      <History className="h-3.5 w-3.5" /> Still present
    </span>
  )
}

function ComparisonCard({ comparison }: { comparison: ScanComparisonDto }) {
  const [showFixed, setShowFixed] = useState(false)

  if (comparison.baselineScanId == null) {
    return (
      <div className="card mb-6 flex items-center gap-3 px-5 py-4 text-sm text-slate-600">
        <GitCompareArrows className="h-4 w-4 shrink-0 text-slate-400" />
        First completed scan of this website. Rescan later to see what changed.
      </div>
    )
  }

  const tiles = [
    { label: 'New', value: comparison.newFindingIds.length, icon: CirclePlus, tone: 'text-sky-600', hint: 'Not in the previous scan' },
    { label: 'Still present', value: comparison.persistingFindingIds.length, icon: History, tone: 'text-slate-500', hint: 'Found again' },
    { label: 'Fixed', value: comparison.fixedFindings.length, icon: CircleCheck, tone: 'text-emerald-600', hint: 'Gone since the previous scan' },
  ]

  return (
    <section className="card mb-6">
      <div className="card-header flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 font-semibold text-slate-900">
          <GitCompareArrows className="h-4 w-4 text-emerald-600" /> Changes since the previous scan
        </h2>
        <Link to={`/scans/${comparison.baselineScanId}`} className="text-xs font-semibold text-emerald-700 hover:underline">
          Compared with scan #{comparison.baselineScanId} · {formatDate(comparison.baselineCreatedAt)}
        </Link>
      </div>
      <div className="grid gap-3 p-5 sm:grid-cols-3">
        {tiles.map(({ label, value, icon: Icon, tone, hint }) => (
          <div key={label} className="rounded-lg border border-slate-200 px-4 py-3">
            <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
              <Icon className={`h-4 w-4 ${tone}`} /> {label}
            </div>
            <div className="mt-1 text-2xl font-bold tabular-nums text-slate-900">{value}</div>
            <div className="text-xs text-slate-400">{hint}</div>
          </div>
        ))}
      </div>
      {comparison.fixedFindings.length > 0 && (
        <div className="border-t border-slate-200 px-5 py-3">
          <button
            type="button"
            className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 hover:text-slate-900"
            onClick={() => setShowFixed((value) => !value)}
            aria-expanded={showFixed}
          >
            {showFixed ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
            {showFixed ? 'Hide' : 'Show'} fixed findings
          </button>
          {showFixed && (
            <ul className="mt-3 divide-y divide-slate-100">
              {comparison.fixedFindings.map((finding) => (
                <li key={finding.id} className="flex flex-wrap items-center gap-3 py-2 text-sm">
                  <CircleCheck className="h-4 w-4 shrink-0 text-emerald-600" />
                  <SeverityBadge severity={finding.severity} />
                  <span className="font-medium text-slate-800">{finding.name}</span>
                  <span className="min-w-0 truncate text-xs text-slate-500">{finding.url ?? categoryLabel(finding.category)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  )
}

/** Triage plus full evidence for one finding. */
function FindingDetail({ finding }: { finding: FindingDto }) {
  return (
    <div className="space-y-4">
      <VerificationNote finding={finding} />
      <FindingTriagePanel key={`${finding.id}-${finding.status}-${finding.note ?? ''}`} finding={finding} />
      <VulnerabilityDetails finding={finding} />
    </div>
  )
}

/** "New" / "Still present" for a whole group, or "2 new" when only some of its findings are new. */
function GroupChange({ findings, changeOf }: { findings: FindingDto[]; changeOf: (id: number) => 'new' | 'persisting' | null }) {
  const kinds = findings.map((finding) => changeOf(finding.id))
  if (kinds.every((kind) => kind === 'new')) return <div className="mt-1"><ChangeBadge kind="new" /></div>
  if (kinds.every((kind) => kind === 'persisting')) return <div className="mt-1"><ChangeBadge kind="persisting" /></div>
  const fresh = kinds.filter((kind) => kind === 'new').length
  if (fresh === 0) return null
  return (
    <div className="mt-1">
      <span className="badge bg-sky-50 text-sky-700 ring-1 ring-inset ring-sky-200" title="Some URLs were not in the previous scan">
        <CirclePlus className="h-3.5 w-3.5" /> {fresh} new
      </span>
    </div>
  )
}

function DetailRow({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div>
      <dt className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">{label}</dt>
      <dd className="mt-1 break-words text-sm text-slate-800">{value}</dd>
    </div>
  )
}

export default function ScanDetail() {
  const { id } = useParams()
  const scanId = Number(id)
  const enabled = Number.isInteger(scanId) && scanId > 0
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const [expanded, setExpanded] = useState<number | null>(null)
  const [expandedGroup, setExpandedGroup] = useState<string | null>(null)
  const [view, setView] = useFindingsView()

  // GET /api/scans/{id} is a ScanReportDto (scanId, status, summary, findings).
  // Progress/notes/timestamps live on the ScanJobDto returned by GET /api/scans.
  const report = useQuery({
    queryKey: ['scan', scanId],
    enabled,
    queryFn: async () => (await api.get<ScanReportDto>(`/api/scans/${scanId}`)).data,
    refetchInterval: (query) => {
      const data = query.state.data as ScanReportDto | undefined
      return data && isActiveStatus(data.status) ? 3000 : false
    },
  })

  const jobs = useQuery({
    queryKey: ['scan-jobs'],
    enabled,
    queryFn: async () => (await api.get<ScanJobDto[]>('/api/scans')).data,
    refetchInterval: () => (report.data && isActiveStatus(report.data.status) ? 3000 : false),
  })

  const findings = useQuery({
    queryKey: ['scan-findings', scanId],
    enabled,
    queryFn: async () => (await api.get<RawFinding[]>(`/api/scans/${scanId}/findings`)).data,
    refetchInterval: () => (report.data && isActiveStatus(report.data.status) ? 3000 : false),
  })

  const completed = report.data?.status === 'Completed'
  const comparison = useQuery({
    queryKey: ['scan-compare', scanId],
    enabled: enabled && completed,
    queryFn: async () => (await api.get<ScanComparisonDto>(`/api/scans/${scanId}/compare`)).data,
  })

  const rescan = useMutation({
    mutationFn: async () => (await api.post<ScanJobDto>(`/api/scans/${scanId}/rescan`)).data,
    onSuccess: (job) => {
      toast.success('Rescan started', { description: `Scan #${job.id} will be compared with this one when it finishes.` })
      void queryClient.invalidateQueries({ queryKey: ['history'] })
      void queryClient.invalidateQueries({ queryKey: ['scan-jobs'] })
      navigate(`/scans/${job.id}`)
    },
    onError: (error) => toast.error('Could not start the rescan', { description: errorMessage(error) }),
  })

  const deleteScan = useDeleteScan()
  const askDelete = (targetUrl: string) => {
    if (!confirmDeleteScan(scanId, targetUrl)) return
    deleteScan.mutate(scanId, {
      onSuccess: () => {
        toast.success(`Scan #${scanId} deleted`)
        navigate('/', { replace: true })
      },
      onError: (error) => toast.error('Could not delete the scan', { description: errorMessage(error) }),
    })
  }

  const cancel = useMutation({
    mutationFn: async () => (await api.post(`/api/scans/${scanId}/cancel`)).data,
    onSuccess: () => {
      toast.success('Cancellation requested', { description: `Scan #${scanId} will stop shortly.` })
      void queryClient.invalidateQueries({ queryKey: ['scan', scanId] })
      void queryClient.invalidateQueries({ queryKey: ['scan-jobs'] })
      void queryClient.invalidateQueries({ queryKey: ['scan-findings', scanId] })
      void queryClient.invalidateQueries({ queryKey: ['history'] })
    },
    onError: (error) => toast.error('Could not cancel the scan', { description: errorMessage(error) }),
  })

  if (!enabled) return <Alert variant="error">Invalid scan id.</Alert>
  if (report.isPending || jobs.isPending) {
    return (
      <div className="space-y-6" role="status" aria-label="Loading scan">
        <Skeleton className="h-9 w-64" />
        <div className="card space-y-5 p-6">
          <Skeleton className="h-8 w-full" />
          <Skeleton className="h-2 w-full" />
          <div className="grid gap-5 sm:grid-cols-4">
            {Array.from({ length: 4 }, (_, index) => <Skeleton key={index} className="h-10" />)}
          </div>
        </div>
        <div className="card"><SkeletonRows /></div>
      </div>
    )
  }
  if (report.isError) return <Alert variant="error">{errorMessage(report.error, 'Scan not found.')}</Alert>
  if (!report.data) return <Alert variant="error">Scan not found.</Alert>

  const data = report.data
  const job = jobs.data?.find((item) => item.id === scanId)
  const allFindings = (findings.data ?? []).map(toFindingDto)
  const rows = allFindings.filter((finding) => !isLikelyFalsePositive(finding))
  const falsePositives = allFindings.filter(isLikelyFalsePositive)
  // Worst severity first, then the issues that hit the most URLs.
  const groups = groupFindings(rows).sort(
    (a, b) => severityMeta[severityKey(a.severity)].rank - severityMeta[severityKey(b.severity)].rank || b.findings.length - a.findings.length,
  )
  const active = isActiveStatus(data.status)
  const changes = comparison.data?.baselineScanId != null ? comparison.data : null
  const changeOf = (id: number): 'new' | 'persisting' | null =>
    changes ? (changes.newFindingIds.includes(id) ? 'new' : changes.persistingFindingIds.includes(id) ? 'persisting' : null) : null
  const severityCounts = severityOrder.map((key) => ({
    key,
    count: data.findings.filter((finding) => !isLikelyFalsePositive(finding) && severityKey(finding.severity) === key).length,
  }))

  return (
    <>
      <PageHeader
        title={`Scan #${data.scanId}`}
        description={data.targetUrl}
        actions={
          <>
            <Link to="/" className="btn-secondary"><ArrowLeft className="h-4 w-4" /> Dashboard</Link>
            {active && (
              <button className="btn-danger" onClick={() => cancel.mutate()} disabled={cancel.isPending}>
                <Ban className="h-4 w-4" /> {cancel.isPending ? 'Cancelling…' : 'Cancel scan'}
              </button>
            )}
            {!active && (
              <button className="btn-secondary" onClick={() => rescan.mutate()} disabled={rescan.isPending} title="Scan the same URL again and compare">
                <RotateCw className={`h-4 w-4 ${rescan.isPending ? 'animate-spin' : ''}`} /> {rescan.isPending ? 'Starting…' : 'Rescan'}
              </button>
            )}
            {!active && (
              <button className="btn-danger" onClick={() => askDelete(data.targetUrl)} disabled={deleteScan.isPending} title="Delete this scan and its findings">
                <Trash2 className="h-4 w-4" /> {deleteScan.isPending ? 'Deleting…' : 'Delete'}
              </button>
            )}
            <button className="btn-secondary" onClick={() => void report.refetch()}>
              <RefreshCw className="h-4 w-4" /> Refresh
            </button>
            <Link
              to={`/scans/${data.scanId}/report`}
              target="_blank"
              className={active ? 'btn-secondary pointer-events-none opacity-50' : 'btn-primary'}
              aria-disabled={active}
              title={active ? 'Available when the scan finishes' : 'Open a printable report and save it as PDF'}
            >
              <FileDown className="h-4 w-4" /> Export PDF
            </Link>
          </>
        }
      />

      <div className="card mb-6 p-5 sm:p-6">
        <div className="mb-6 flex flex-wrap items-center gap-3">
          <StatusBadge status={data.status} />
          <span className="text-sm text-slate-500">
            {active ? `${currentStageLabel(data.status)} · ${job?.progress ?? 0}%` : `Finished ${formatDate(job?.finishedAt ?? null)}`}
          </span>
          {active && (
            <span className="ml-auto inline-flex items-center gap-1.5 text-xs font-medium text-sky-700">
              <RefreshCw className="h-3.5 w-3.5 animate-spin" /> Live · refreshes every 3s
            </span>
          )}
        </div>
        <ScanStepper status={data.status} progress={job?.progress ?? 0} />
        <div className="mt-6"><ProgressBar value={job?.progress ?? 0} /></div>

        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {severityCounts.map(({ key, count }) => (
            <div key={key} className="rounded-lg border border-slate-200 px-4 py-3">
              <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
                <span className="h-2 w-2 rounded-full" style={{ background: severityMeta[key].color }} />
                {severityMeta[key].label}
              </div>
              <div className="mt-1 text-2xl font-bold tabular-nums text-slate-900">{count}</div>
            </div>
          ))}
        </div>

        <dl className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          <DetailRow label="Created" value={formatDate(job?.createdAt)} />
          <DetailRow label="Started" value={formatDate(job?.startedAt ?? null)} />
          <DetailRow label="Finished" value={formatDate(job?.finishedAt ?? null)} />
          <DetailRow label="Duration" value={formatDuration(job?.startedAt ?? null, job?.finishedAt ?? null)} />
          <DetailRow label="Findings" value={data.summary.totalFindings} />
          <DetailRow label="Categories hit" value={data.summary.categoriesCount} />
        </dl>

        {job?.error && (
          <div className="mt-5"><Alert variant="error"><CircleAlert className="h-4 w-4" />{job.error}</Alert></div>
        )}

        {(job?.notes.length ?? 0) > 0 && (
          <div className="mt-5 rounded-lg border border-slate-200 bg-slate-50 p-4">
            <p className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
              <Clock3 className="h-3.5 w-3.5" /> Scan notes
            </p>
            <ul className="list-inside list-disc space-y-1 text-xs leading-relaxed text-slate-600">
              {job?.notes.map((note, index) => <li key={index}>{note}</li>)}
            </ul>
          </div>
        )}
      </div>

      {comparison.data && <ComparisonCard comparison={comparison.data} />}

      <div className="card">
        <div className="card-header flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 font-semibold text-slate-900">
              <ShieldAlert className="h-4 w-4 text-emerald-600" /> Findings
            </h2>
            <p className="text-xs text-slate-500">
              {rows.length > 0
                ? `${groups.length} issue${groups.length === 1 ? '' : 's'} across ${rows.length} finding${rows.length === 1 ? '' : 's'}. Only the 8 in-scope categories can appear here.`
                : 'Only the 8 in-scope categories can appear here.'}
            </p>
          </div>
          {rows.length > 0 && (
            <FindingsViewToggle view={view} onChange={setView} groupCount={groups.length} findingCount={rows.length} />
          )}
        </div>

        {findings.isPending ? (
          <SkeletonRows />
        ) : findings.isError ? (
          <div className="p-5 text-sm text-red-600">{errorMessage(findings.error)}</div>
        ) : rows.length === 0 ? (
          <EmptyState
            title={active ? 'Scan is still running' : 'No findings'}
            description={active ? 'Findings appear as soon as they are detected.' : falsePositives.length > 0 ? 'Everything the scan reported looks like a false positive. Check the list below.' : 'This target produced no in-scope findings. That is a good result.'}
          />
        ) : view === 'grouped' ? (
          <div className="overflow-x-auto">
            <table className="table">
              <thead>
                <tr>
                  <th>Severity</th>
                  <th>Status</th>
                  <th>Re-test</th>
                  <th>Issue</th>
                  <th>Category</th>
                  <th>Affected</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {groups.map((group) => {
                  const isOpen = expandedGroup === group.key
                  const single = group.findings.length === 1 ? group.findings[0] : null
                  const params = parametersLabel(group.parameters)
                  const commonNote = group.findings.every((item) => item.note === group.findings[0].note) ? group.findings[0].note : null
                  return (
                    <Fragment key={group.key}>
                      <tr
                        className="cursor-pointer hover:bg-slate-50/70"
                        onClick={() => {
                          setExpandedGroup(isOpen ? null : group.key)
                          setExpanded(null)
                        }}
                      >
                        <td><SeverityBadge severity={group.severity} /></td>
                        <td><GroupStatusBadge statusCounts={group.statusCounts} /></td>
                        <td><VerificationBadge findings={group.findings} /></td>
                        <td className="min-w-56 max-w-sm">
                          <div className="font-medium text-slate-800">{group.name}</div>
                          {single?.url ? (
                            <div className="truncate text-xs text-slate-500" title={single.url}>
                              {single.url}{params && <> · {params}</>}
                            </div>
                          ) : params && <div className="text-xs text-slate-500">{params}</div>}
                          <GroupChange findings={group.findings} changeOf={changeOf} />
                        </td>
                        <td className="whitespace-nowrap text-xs text-slate-600" title={categoryLabel(group.category)}>{categoryShortLabel(group.category)}</td>
                        <td><UrlCountBadge count={group.urlCount} /></td>
                        <td className="text-right">
                          <span className="inline-flex rounded p-1 text-slate-400" aria-hidden="true">
                            {isOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                          </span>
                        </td>
                      </tr>
                      {isOpen && (
                        <tr>
                          <td colSpan={7} className="bg-slate-50 p-4">
                            {single ? (
                              <FindingDetail finding={single} />
                            ) : (
                              <div className="space-y-4">
                                <FindingTriagePanel
                                  key={`${group.key}-${group.statusCounts.map((item) => `${item.status}${item.count}`).join()}-${commonNote ?? ''}`}
                                  finding={{ id: group.findings[0].id, status: group.status, note: commonNote }}
                                  findingIds={group.findings.map((item) => item.id)}
                                />
                                <GroupInstanceList
                                  findings={group.findings}
                                  selectedId={expanded}
                                  onSelect={(item) => setExpanded(expanded === item.id ? null : item.id)}
                                  renderAside={(item) => (
                                    <>
                                      {changeOf(item.id) && <ChangeBadge kind={changeOf(item.id)!} />}
                                      <VerificationBadge findings={[item]} />
                                    </>
                                  )}
                                  renderExpanded={(item) => <FindingDetail finding={item} />}
                                />
                              </div>
                            )}
                          </td>
                        </tr>
                      )}
                    </Fragment>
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
                  <th>Category</th>
                  <th>URL / parameter</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {rows.map((finding) => {
                  const isOpen = expanded === finding.id
                  return (
                    <Fragment key={finding.id}>
                      <tr className="hover:bg-slate-50/70">
                        <td><SeverityBadge severity={finding.severity} /></td>
                        <td><FindingStatusBadge status={finding.status} /></td>
                        <td><VerificationBadge findings={[finding]} /></td>
                        <td className="min-w-56 max-w-sm">
                          <div className="font-medium text-slate-800">{finding.name}</div>
                          {changeOf(finding.id) && <div className="mt-1"><ChangeBadge kind={changeOf(finding.id)!} /></div>}
                        </td>
                        <td className="whitespace-nowrap text-xs text-slate-600" title={categoryLabel(finding.category)}>{categoryShortLabel(finding.category)}</td>
                        <td className="max-w-xs">
                          {finding.url ? (
                            <a href={finding.url} target="_blank" rel="noreferrer" className="inline-flex max-w-full items-center gap-1 text-xs text-sky-700 hover:underline">
                              <Link2 className="h-3 w-3 shrink-0" />
                              <span className="truncate">{finding.url}</span>
                              <ExternalLink className="h-3 w-3 shrink-0" />
                            </a>
                          ) : <span className="text-xs text-slate-400">—</span>}
                          {finding.parameter && <div className="text-[11px] text-slate-400">param: {finding.parameter}</div>}
                        </td>
                        <td className="text-right">
                          <button
                            type="button"
                            className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                            onClick={() => setExpanded(isOpen ? null : finding.id)}
                            aria-label={isOpen ? 'Collapse details' : 'Expand details'}
                          >
                            {isOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                          </button>
                        </td>
                      </tr>
                      {isOpen && (
                        <tr>
                          <td colSpan={7} className="bg-slate-50 p-4">
                            <FindingDetail finding={finding} />
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <LikelyFalsePositives
        findings={falsePositives}
        selectedId={expanded}
        onSelect={(item) => setExpanded(expanded === item.id ? null : item.id)}
        renderExpanded={(item) => <FindingDetail finding={item} />}
      />
    </>
  )
}
