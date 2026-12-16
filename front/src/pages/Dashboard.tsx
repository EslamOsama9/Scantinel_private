import { useQuery } from '@tanstack/react-query'
import { Activity, ArrowRight, Bug, PlusCircle, Radar, ScanSearch, ShieldAlert, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import { CategoryBars, FindingsTrend, SeverityDonut } from '../components/DashboardCharts'
import ScanStepper from '../components/ScanStepper'
import { Alert, EmptyState, PageHeader, ProgressBar, Skeleton, SkeletonRows, StatCard, StatusBadge } from '../components/ui'
import { api, errorMessage } from '../lib/api'
import {
  allCategories,
  categoryLabel,
  categoryShortLabel,
  formatDate,
  hostOf,
  isActiveStatus,
  timeAgo,
  toFindingDto,
} from '../lib/format'
import { groupFindings } from '../lib/findingGroups'
import { isOpenIssue, websiteKey } from '../lib/findingStatus'
import { confirmDeleteScan, useDeleteScan } from '../lib/scans'
import { currentStageLabel } from '../lib/scanStages'
import { isLikelyFalsePositive } from '../lib/verification'
import { severityKey, severityMeta, severityOrder, type SeverityKey } from '../lib/severity'
import type { RawFinding, ScanHistoryDto } from '../types'

const WEEK_MS = 7 * 24 * 60 * 60 * 1000
const TREND_WEEKS = 8
const RECENT_LIMIT = 8

function emptyCounts(): Record<SeverityKey, number> {
  return { high: 0, medium: 0, low: 0, info: 0 }
}

/** Monday 00:00 of the week containing `date`. */
function weekStart(date: Date): Date {
  const start = new Date(date)
  start.setHours(0, 0, 0, 0)
  start.setDate(start.getDate() - ((start.getDay() + 6) % 7))
  return start
}

function SeverityDots({ counts }: { counts?: Record<SeverityKey, number> }) {
  if (!counts) return <span className="text-xs text-slate-400">—</span>
  const shown = severityOrder.filter((key) => counts[key] > 0)
  if (shown.length === 0) return <span className="text-xs text-slate-400">None</span>
  return (
    <span className="inline-flex items-center gap-2.5">
      {shown.map((key) => (
        <span key={key} className="inline-flex items-center gap-1 text-xs tabular-nums text-slate-600" title={`${severityMeta[key].label}: ${counts[key]}`}>
          <span className="h-2 w-2 rounded-full" style={{ background: severityMeta[key].color }} />
          {counts[key]}
        </span>
      ))}
    </span>
  )
}

function ChartCard({ title, subtitle, children, loading }: { title: string; subtitle: string; children: React.ReactNode; loading?: boolean }) {
  return (
    <section className="card flex flex-col p-5">
      <h2 className="font-semibold text-slate-900">{title}</h2>
      <p className="mb-4 text-xs text-slate-500">{subtitle}</p>
      {loading ? <Skeleton className="h-64 w-full" /> : children}
    </section>
  )
}

export default function Dashboard() {
  const [showAll, setShowAll] = useState(false)
  const deleteScan = useDeleteScan()

  const askDelete = (scan: ScanHistoryDto) => {
    if (!confirmDeleteScan(scan.scanId, scan.targetUrl)) return
    deleteScan.mutate(scan.scanId, {
      onSuccess: () => toast.success(`Scan #${scan.scanId} deleted`),
      onError: (error) => toast.error('Could not delete the scan', { description: errorMessage(error) }),
    })
  }

  const history = useQuery({
    queryKey: ['history'],
    queryFn: async () => (await api.get<ScanHistoryDto[]>('/api/me/history')).data,
    refetchInterval: 5000,
  })

  // Newest 500 findings across the user's scans (API limit) — enough for the dashboard aggregates.
  const findings = useQuery({
    queryKey: ['findings'],
    queryFn: async () => (await api.get<RawFinding[]>('/api/findings')).data,
    refetchInterval: () => (history.data?.some((scan) => isActiveStatus(scan.status)) ? 10000 : 60000),
  })

  const scans = history.data ?? []
  // Likely false positives don't count anywhere on the dashboard.
  const rows = useMemo(() => (findings.data ?? []).filter((finding) => !isLikelyFalsePositive(finding)), [findings.data])

  const stats = useMemo(() => {
    const now = Date.now()
    const severity = emptyCounts()
    const perScan = new Map<number, Record<SeverityKey, number>>()
    const perCategory = new Map<string, number>()
    let newThisWeek = 0

    for (const finding of rows) {
      const key = severityKey(finding.risk)
      severity[key] += 1
      const scanCounts = perScan.get(finding.scanJobId) ?? emptyCounts()
      scanCounts[key] += 1
      perScan.set(finding.scanJobId, scanCounts)
      perCategory.set(finding.category, (perCategory.get(finding.category) ?? 0) + 1)
      if (now - new Date(finding.createdAt).getTime() < WEEK_MS) newThisWeek += 1
    }

    // Open issues = untriaged or confirmed findings in the latest completed scan of each website,
    // so fixed, accepted and false-positive findings (and older duplicates) don't count.
    const latestScanIds = new Set<number>()
    const seenWebsites = new Set<string>()
    for (const scan of [...scans].sort((a, b) => b.scanId - a.scanId)) {
      if (scan.status !== 'Completed' || seenWebsites.has(websiteKey(scan))) continue
      seenWebsites.add(websiteKey(scan))
      latestScanIds.add(scan.scanId)
    }
    const openFindings = rows.filter((finding) => latestScanIds.has(finding.scanJobId) && isOpenIssue(finding.status))
    const openWebsites = new Set(openFindings.map((finding) => finding.scanJobId)).size
    // An issue is one rule in one scan, however many URLs it hit (a missing header counts once).
    const openIssues = groupFindings(openFindings.map(toFindingDto)).length

    const highTargets = new Set(
      scans.filter((scan) => (perScan.get(scan.scanId)?.high ?? 0) > 0).map((scan) => hostOf(scan.targetUrl)),
    )

    const categories = allCategories
      .map((category) => ({
        label: categoryShortLabel(category),
        fullLabel: categoryLabel(category),
        value: perCategory.get(category) ?? 0,
      }))
      .sort((a, b) => b.value - a.value)

    const thisWeek = weekStart(new Date())
    const trend = Array.from({ length: TREND_WEEKS }, (_, index) => {
      const start = new Date(thisWeek)
      start.setDate(start.getDate() - (TREND_WEEKS - 1 - index) * 7)
      return { start, label: start.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }), value: 0 }
    })
    for (const finding of rows) {
      const created = new Date(finding.createdAt).getTime()
      const bucket = [...trend].reverse().find((week) => created >= week.start.getTime())
      if (bucket && created < thisWeek.getTime() + WEEK_MS) bucket.value += 1
    }

    return {
      severity,
      perScan,
      categories,
      trend: trend.map(({ label, value }) => ({ label, value })),
      newThisWeek,
      openIssues,
      openFindings: openFindings.length,
      openWebsites,
      highTargets: highTargets.size,
      totalFindings: scans.reduce((sum, scan) => sum + scan.findingCount, 0),
      scansThisWeek: scans.filter((scan) => now - new Date(scan.createdAt).getTime() < WEEK_MS).length,
      running: scans.filter((scan) => isActiveStatus(scan.status)),
    }
  }, [rows, scans])

  const loading = history.isPending
  const chartsLoading = findings.isPending
  const live = stats.running[0]
  const recent = showAll ? scans : scans.slice(0, RECENT_LIMIT)

  return (
    <>
      <PageHeader
        title="Security overview"
        description="Your scans across the 8 in-scope categories — updates automatically while a scan runs."
        actions={
          <Link to="/scans/new" className="btn-primary">
            <PlusCircle className="h-4 w-4" /> New scan
          </Link>
        }
      />

      {history.isError && <div className="mb-6"><Alert variant="error">{errorMessage(history.error)}</Alert></div>}

      {/* 1. KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Total scans"
          value={scans.length}
          icon={ScanSearch}
          tone="bg-sky-50 text-sky-600"
          hint={stats.scansThisWeek > 0 ? <span className="text-emerald-700">+{stats.scansThisWeek} in the last 7 days</span> : 'None in the last 7 days'}
          loading={loading}
        />
        <StatCard
          label="Open issues"
          value={<Link to="/findings?status=open" className="hover:text-emerald-700">{stats.openIssues}</Link>}
          icon={Bug}
          tone="bg-amber-50 text-amber-600"
          hint={
            stats.openIssues > 0
              ? `From ${stats.openFindings} finding${stats.openFindings === 1 ? '' : 's'} · latest scan of ${stats.openWebsites} website${stats.openWebsites === 1 ? '' : 's'}`
              : `Nothing open · ${stats.totalFindings} findings in all scans`
          }
          loading={loading || chartsLoading}
        />
        <StatCard
          label="High severity"
          value={<span className={stats.severity.high > 0 ? 'text-red-600' : undefined}>{stats.severity.high}</span>}
          icon={ShieldAlert}
          tone="bg-red-50 text-red-600"
          hint={stats.highTargets > 0 ? `Across ${stats.highTargets} target${stats.highTargets === 1 ? '' : 's'}` : 'No high-risk targets'}
          loading={loading || chartsLoading}
        />
        <StatCard
          label="Active scans"
          value={stats.running.length}
          icon={Radar}
          tone="bg-violet-50 text-violet-600"
          hint={live ? `${currentStageLabel(live.status)} · ${live.progress}%` : 'No active scans'}
          loading={loading}
        />
      </div>

      {/* 6. Live scan */}
      {live && (
        <section className="card mt-6 overflow-hidden">
          <div className="flex flex-wrap items-center gap-3 border-b border-slate-200 px-5 py-4">
            <span className="relative flex h-2.5 w-2.5">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-sky-400 opacity-75" />
              <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-sky-500" />
            </span>
            <div className="min-w-0">
              <h2 className="truncate font-semibold text-slate-900">
                {live.status === 'Pending' ? 'Queued scan' : 'Live scan'} · {hostOf(live.targetUrl)}
              </h2>
              <p className="text-xs text-slate-500">
                {live.status === 'Pending' ? `Queued ${timeAgo(live.createdAt)} · waiting for the scanner` : `Started ${timeAgo(live.createdAt)} · ${live.findingCount} findings so far`}
              </p>
            </div>
            <Link to={`/scans/${live.scanId}`} className="btn-secondary ml-auto py-2">
              Open scan <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
          <div className="px-5 py-6">
            <ScanStepper status={live.status} progress={live.progress} compact />
            <div className="mx-auto mt-6 max-w-xl"><ProgressBar value={live.progress} /></div>
          </div>
        </section>
      )}

      {/* 3, 4, 5. Charts */}
      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <ChartCard title="Findings by severity" subtitle="All your scans" loading={chartsLoading}>
          <SeverityDonut counts={stats.severity} />
        </ChartCard>
        <div className="lg:col-span-2">
          <ChartCard title="Findings by category" subtitle="The 8 in-scope categories" loading={chartsLoading}>
            <CategoryBars data={stats.categories} />
          </ChartCard>
        </div>
      </div>

      <div className="mt-6">
        <ChartCard title="Findings over time" subtitle={`New findings per week · last ${TREND_WEEKS} weeks`} loading={chartsLoading}>
          <FindingsTrend data={stats.trend} />
        </ChartCard>
      </div>

      {findings.isError && <div className="mt-4"><Alert variant="error">Charts unavailable: {errorMessage(findings.error)}</Alert></div>}

      {/* Recent scans */}
      <section className="card mt-6">
        <div className="card-header flex items-center justify-between">
          <div>
            <h2 className="font-semibold text-slate-900">Recent scans</h2>
            <p className="text-xs text-slate-500">Newest first</p>
          </div>
          <Link to="/findings" className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:underline">
            All findings <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {loading ? (
          <SkeletonRows />
        ) : scans.length === 0 ? (
          <EmptyState
            title="Run your first scan"
            description="Scan a website to see live progress, findings and a full report here."
            action={<Link to="/scans/new" className="btn-primary"><PlusCircle className="h-4 w-4" /> Start a scan</Link>}
          />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="table">
                <thead>
                  <tr>
                    <th>Target</th>
                    <th>Status</th>
                    <th>Progress</th>
                    <th>Findings</th>
                    <th>Severity</th>
                    <th>Created</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {recent.map((scan) => (
                    <tr key={scan.scanId} className="hover:bg-slate-50">
                      <td className="max-w-xs">
                        <Link to={`/scans/${scan.scanId}`} className="block truncate font-medium text-slate-800 hover:text-emerald-700">
                          {scan.targetUrl}
                        </Link>
                        <div className="text-xs text-slate-400">#{scan.scanId}</div>
                      </td>
                      <td><StatusBadge status={scan.status} /></td>
                      <td className="w-40"><ProgressBar value={scan.progress} /></td>
                      <td>
                        <span className="inline-flex items-center gap-1.5 font-medium tabular-nums text-slate-700">
                          <Activity className="h-3.5 w-3.5 text-slate-400" /> {scan.findingCount}
                        </span>
                      </td>
                      <td><SeverityDots counts={chartsLoading ? undefined : stats.perScan.get(scan.scanId) ?? emptyCounts()} /></td>
                      <td className="whitespace-nowrap text-xs text-slate-500" title={formatDate(scan.createdAt)}>{timeAgo(scan.createdAt)}</td>
                      <td className="text-right">
                        <div className="flex items-center justify-end gap-1">
                          <Link to={`/scans/${scan.scanId}`} className="text-xs font-semibold text-emerald-700 hover:underline">
                            Open →
                          </Link>
                          {!isActiveStatus(scan.status) && (
                            <button
                              type="button"
                              className="rounded p-1.5 text-slate-400 transition hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
                              onClick={() => askDelete(scan)}
                              disabled={deleteScan.isPending && deleteScan.variables === scan.scanId}
                              aria-label={`Delete scan #${scan.scanId}`}
                              title="Delete scan"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {scans.length > RECENT_LIMIT && (
              <div className="border-t border-slate-200 px-5 py-3 text-center">
                <button type="button" className="text-xs font-semibold text-slate-600 hover:text-slate-900" onClick={() => setShowAll((value) => !value)}>
                  {showAll ? 'Show fewer' : `Show all ${scans.length} scans`}
                </button>
              </div>
            )}
          </>
        )}
      </section>
    </>
  )
}
