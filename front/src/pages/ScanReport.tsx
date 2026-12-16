import { useQuery } from '@tanstack/react-query'
import { ArrowLeft, Printer } from 'lucide-react'
import { useEffect, useMemo } from 'react'
import { Link, useParams } from 'react-router-dom'
import { VerificationBadge } from '../components/FindingVerification'
import { LogoMark, Wordmark } from '../components/Logo'
import { Alert, SeverityBadge, Spinner } from '../components/ui'
import { api, errorMessage } from '../lib/api'
import { groupFindings, type FindingGroup } from '../lib/findingGroups'
import { allCategories, categoryLabel, formatDate, formatDuration, hostOf, sourceLabel, statusLabel } from '../lib/format'
import { severityKey, severityMeta, severityOrder } from '../lib/severity'
import { isLikelyFalsePositive } from '../lib/verification'
import type { FindingSummaryDto, ScanJobDto, ScanReportDto } from '../types'

/** Reports are documents: always render them light, even when the app is in dark mode. */
function useForceLightTheme() {
  useEffect(() => {
    const root = document.documentElement
    const wasDark = root.classList.contains('dark')
    root.classList.remove('dark')
    return () => {
      if (wasDark) root.classList.add('dark')
    }
  }, [])
}

function Field({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div>
      <dt className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">{label}</dt>
      <dd className="mt-0.5 break-words text-sm text-slate-900">{value}</dd>
    </div>
  )
}

function Block({ label, text, mono = false }: { label: string; text: string | null; mono?: boolean }) {
  if (!text?.trim()) return null
  return (
    <div className="mt-3">
      <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">{label}</p>
      <p className={`mt-1 whitespace-pre-wrap break-words text-[13px] leading-relaxed text-slate-800 ${mono ? 'rounded border border-slate-200 bg-slate-50 p-2 font-mono text-xs' : ''}`}>
        {text.trim()}
      </p>
    </div>
  )
}

/** One issue: shared description and solution once, then every affected URL. */
function IssueEntry({ group, index }: { group: FindingGroup<FindingSummaryDto>; index: number }) {
  const first = group.findings[0]
  const single = group.findings.length === 1
  const methods = [...new Set(group.findings.map((finding) => finding.method).filter(Boolean))].join(', ')
  return (
    <article className="break-inside-avoid border-t border-slate-200 py-5">
      <div className="flex items-start gap-3">
        <span className="mt-0.5 text-sm font-semibold tabular-nums text-slate-400">{index}.</span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-[15px] font-semibold text-slate-900">{group.name}</h3>
            <SeverityBadge severity={group.severity} />
            {group.findings.some((finding) => finding.verification !== 'NotChecked') && <VerificationBadge findings={group.findings} />}
          </div>
          <dl className="mt-3 grid grid-cols-2 gap-x-6 gap-y-2 sm:grid-cols-4">
            <Field label="Category" value={categoryLabel(group.category)} />
            <Field label="Confidence" value={first.confidence ?? '—'} />
            <Field label="Affected" value={`${group.urlCount} URL${group.urlCount === 1 ? '' : 's'}${methods ? ` · ${methods}` : ''}`} />
            <Field label="Source" value={sourceLabel(group.source)} />
          </dl>
          <div className="mt-3">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
              {single ? 'Affected URL' : `Affected URLs (${group.findings.length})`}
            </p>
            <ul className="mt-1 space-y-0.5">
              {group.findings.map((finding) => (
                <li key={finding.id} className="break-all font-mono text-xs text-slate-800">
                  {finding.url ?? '—'}
                  {finding.parameter && <span className="text-slate-500"> · param {finding.parameter}</span>}
                </li>
              ))}
            </ul>
          </div>
          <Block label={single ? 'Re-test' : 'Re-test (first URL)'} text={first.verificationDetail} />
          <Block label="Description" text={first.description} />
          <Block label={single ? 'Evidence' : 'Evidence (first URL)'} text={first.evidence} mono />
          <Block label="Recommended solution" text={first.solution} />
          <Block label="References" text={first.reference} />
        </div>
      </div>
    </article>
  )
}

export default function ScanReport() {
  useForceLightTheme()
  const { id } = useParams()
  const scanId = Number(id)

  const report = useQuery({
    queryKey: ['scan', scanId],
    enabled: scanId > 0,
    queryFn: async () => (await api.get<ScanReportDto>(`/api/scans/${scanId}`)).data,
  })
  const jobs = useQuery({
    queryKey: ['scan-jobs'],
    enabled: scanId > 0,
    queryFn: async () => (await api.get<ScanJobDto[]>('/api/scans')).data,
  })

  const data = report.data
  const job = jobs.data?.find((item) => item.id === scanId)

  const counted = useMemo(() => (data?.findings ?? []).filter((finding) => !isLikelyFalsePositive(finding)), [data])

  // One entry per issue (same rule in this scan), worst severity first, then the widest issues.
  const issues = useMemo(
    () =>
      groupFindings([...counted].sort((a, b) => a.id - b.id)).sort(
        (a, b) =>
          severityMeta[severityKey(a.severity)].rank - severityMeta[severityKey(b.severity)].rank ||
          b.findings.length - a.findings.length,
      ),
    [counted],
  )

  useEffect(() => {
    if (data) document.title = `Scantinel report — ${hostOf(data.targetUrl)} (#${data.scanId})`
    return () => {
      document.title = 'Scantinel — Vulnerability Scanner'
    }
  }, [data])

  if (report.isPending || jobs.isPending) return <Spinner label="Preparing report…" />
  if (report.isError || !data) {
    return <div className="mx-auto max-w-3xl p-8"><Alert variant="error">{errorMessage(report.error, 'Scan not found.')}</Alert></div>
  }

  const counts = Object.fromEntries(
    severityOrder.map((key) => [key, issues.filter((issue) => severityKey(issue.severity) === key).length]),
  ) as Record<(typeof severityOrder)[number], number>

  const verifiedCount = counted.filter((finding) => finding.verification === 'Verified').length
  const reviewCount = counted.filter((finding) => finding.verification === 'NeedsReview').length
  const excludedCount = data.findings.length - counted.length
  const retested = verifiedCount + reviewCount + excludedCount > 0

  const perCategory = allCategories
    .map((category) => {
      const items = counted.filter((finding) => finding.category === category)
      const worst = items.reduce((best, finding) => Math.min(best, severityMeta[severityKey(finding.severity)].rank), 99)
      return {
        category,
        issues: issues.filter((issue) => issue.category === category).length,
        count: items.length,
        worst: severityOrder.find((key) => severityMeta[key].rank === worst),
      }
    })
    .sort((a, b) => b.issues - a.issues || b.count - a.count)

  return (
    <div className="min-h-screen bg-slate-100 py-8 print:bg-white print:py-0">
      {/* Toolbar (not printed) */}
      <div className="mx-auto mb-4 flex max-w-[210mm] items-center gap-2 px-4 print:hidden">
        <Link to={`/scans/${scanId}`} className="btn-secondary"><ArrowLeft className="h-4 w-4" /> Back to scan</Link>
        <p className="ml-auto hidden text-xs text-slate-500 sm:block">Choose “Save as PDF” as the printer.</p>
        <button type="button" className="btn-primary" onClick={() => window.print()}>
          <Printer className="h-4 w-4" /> Print / Save as PDF
        </button>
      </div>

      <main className="mx-auto max-w-[210mm] bg-white px-10 py-10 shadow-sm print:max-w-none print:px-0 print:py-0 print:shadow-none">
        {/* Cover */}
        <header className="flex items-start justify-between border-b-2 border-slate-900 pb-5">
          <div>
            <div className="flex items-center gap-2">
              <LogoMark tone="light" className="h-7 w-7" />
              <Wordmark tone="light" className="text-base" />
            </div>
            <h1 className="mt-3 text-2xl font-bold tracking-tight text-slate-900">Vulnerability scan report</h1>
            <p className="mt-1 break-all text-sm text-slate-600">{data.targetUrl}</p>
          </div>
          <div className="text-right text-xs text-slate-500">
            <div>Scan #{data.scanId}</div>
            <div>Generated {formatDate(new Date().toISOString())}</div>
          </div>
        </header>

        <dl className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-4">
          <Field label="Status" value={statusLabel(data.status)} />
          <Field label="Started" value={formatDate(job?.startedAt ?? null)} />
          <Field label="Finished" value={formatDate(job?.finishedAt ?? null)} />
          <Field label="Duration" value={formatDuration(job?.startedAt ?? null, job?.finishedAt ?? null)} />
        </dl>

        {/* Summary */}
        <section className="mt-8 break-inside-avoid">
          <h2 className="text-base font-bold text-slate-900">1. Summary</h2>
          <p className="mt-1 text-[13px] text-slate-600">
            {data.summary.totalFindings === 0
              ? 'No findings were reported in the 8 in-scope vulnerability categories.'
              : `${issues.length} issue${issues.length === 1 ? '' : 's'} (${data.summary.totalFindings} finding${data.summary.totalFindings === 1 ? '' : 's'} on individual URLs) across ${data.summary.categoriesCount} of the 8 in-scope categories. Severity counts below are per issue.`}
          </p>
          {retested && (
            <p className="mt-1 text-[13px] text-slate-600">
              Every finding was tested again after the scan: {verifiedCount} verified, {reviewCount} need{reviewCount === 1 ? 's' : ''} manual review, and{' '}
              {excludedCount} likely false positive{excludedCount === 1 ? ' was' : 's were'} left out of this report.
            </p>
          )}
          <div className="mt-4 grid grid-cols-4 gap-3">
            {severityOrder.map((key) => (
              <div key={key} className="rounded-lg border border-slate-200 p-3" style={{ borderTop: `3px solid ${severityMeta[key].color}` }}>
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">{severityMeta[key].label}</div>
                <div className="mt-1 text-2xl font-bold tabular-nums text-slate-900">{counts[key]}</div>
              </div>
            ))}
          </div>

          <table className="mt-5 w-full text-left text-[13px]">
            <thead>
              <tr className="border-b border-slate-300 text-[11px] uppercase tracking-wider text-slate-500">
                <th className="py-2 font-semibold">Category</th>
                <th className="py-2 text-right font-semibold">Issues</th>
                <th className="py-2 text-right font-semibold">Findings</th>
                <th className="py-2 pl-6 font-semibold">Highest severity</th>
              </tr>
            </thead>
            <tbody>
              {perCategory.map((row) => (
                <tr key={row.category} className="border-b border-slate-100">
                  <td className="py-1.5 text-slate-800">{categoryLabel(row.category)}</td>
                  <td className="py-1.5 text-right tabular-nums text-slate-900">{row.issues}</td>
                  <td className="py-1.5 text-right tabular-nums text-slate-500">{row.count}</td>
                  <td className="py-1.5 pl-6">{row.worst ? <SeverityBadge severity={severityMeta[row.worst].label} /> : <span className="text-slate-400">—</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        {/* Findings */}
        <section className="mt-8">
          <h2 className="text-base font-bold text-slate-900">2. Findings</h2>
          <p className="mb-2 mt-1 text-[13px] text-slate-600">One entry per issue, ordered by severity, with every URL it was found on. Descriptions and solutions are reported by the automated scan and the custom checks.</p>
          {issues.length === 0 ? (
            <p className="border-t border-slate-200 py-5 text-sm text-slate-500">No findings.</p>
          ) : (
            issues.map((issue, index) => <IssueEntry key={issue.key} group={issue} index={index + 1} />)
          )}
        </section>

        {/* Methodology */}
        <section className="mt-8 break-inside-avoid border-t-2 border-slate-900 pt-5">
          <h2 className="text-base font-bold text-slate-900">3. Scope and method</h2>
          <p className="mt-1 text-[13px] leading-relaxed text-slate-600">
            The scan was restricted to 8 predefined categories: {allCategories.map(categoryLabel).join(', ')}. Only the
            approved detection rules for these categories and the project&apos;s custom checks were run; alerts outside
            this scope are never stored or reported.
          </p>
          {(job?.notes.length ?? 0) > 0 && (
            <ul className="mt-3 list-inside list-disc space-y-0.5 text-xs text-slate-500">
              {job?.notes.map((note, index) => <li key={index}>{note}</li>)}
            </ul>
          )}
        </section>
      </main>
    </div>
  )
}
