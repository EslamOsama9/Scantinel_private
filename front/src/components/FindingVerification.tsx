import { BadgeCheck, ChevronDown, ChevronUp, CircleHelp, CircleSlash, Eye } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { timeAgo } from '../lib/format'
import { verificationMeta, verificationOrder } from '../lib/verification'
import type { FindingDto, FindingVerification } from '../types'
import { FindingStatusBadge } from './FindingTriage'
import { SeverityBadge } from './ui'

const icons: Record<FindingVerification, typeof Eye> = {
  Verified: BadgeCheck,
  NeedsReview: Eye,
  LikelyFalsePositive: CircleSlash,
  NotChecked: CircleHelp,
}

/** Re-test result of one finding, or of a group ("7 Verified · 1 Needs review" when they differ). */
export function VerificationBadge({ findings }: { findings: { verification: FindingVerification }[] }) {
  const counts = verificationOrder
    .map((key) => ({ key, count: findings.filter((finding) => finding.verification === key).length }))
    .filter((item) => item.count > 0)

  if (counts.length > 1) {
    return (
      <span className="badge whitespace-nowrap bg-slate-100 text-slate-700 ring-1 ring-inset ring-slate-200" title="The URLs of this issue have different re-test results">
        {counts.map(({ key, count }) => `${count} ${verificationMeta[key].label}`).join(' · ')}
      </span>
    )
  }

  const key = counts[0]?.key ?? 'NotChecked'
  if (key === 'NotChecked') return <span className="text-xs text-slate-400" title={verificationMeta.NotChecked.hint}>—</span>
  const meta = verificationMeta[key]
  const Icon = icons[key]
  return (
    <span className={`badge whitespace-nowrap ${meta.className}`} title={meta.hint}>
      <Icon className="h-3.5 w-3.5" /> {meta.label}
    </span>
  )
}

/** What the re-test did and saw, shown with a finding's details. */
export function VerificationNote({
  finding,
}: {
  finding: { verification: FindingVerification; verificationDetail: string | null; verifiedAt?: string | null }
}) {
  const meta = verificationMeta[finding.verification]
  const Icon = icons[finding.verification]
  return (
    <section className={`flex items-start gap-3 rounded-xl p-4 ${meta.className}`}>
      <Icon className="mt-0.5 h-5 w-5 shrink-0" />
      <div className="min-w-0">
        <h3 className="text-sm font-semibold">
          {meta.label}
          {finding.verifiedAt && <span className="ml-2 text-xs font-normal opacity-80">Re-tested {timeAgo(finding.verifiedAt)}</span>}
        </h3>
        <p className="mt-0.5 break-words text-sm">{finding.verificationDetail ?? meta.hint}</p>
        {finding.verification === 'LikelyFalsePositive' && (
          <p className="mt-1 text-xs opacity-80">Is it real? Mark it Confirmed below and it goes back to the findings.</p>
        )}
      </div>
    </section>
  )
}

/**
 * Findings the re-test could not reproduce, closed by default. They are shown rather than dropped:
 * the re-test can be wrong, and the reason lets the user judge it.
 */
export function LikelyFalsePositives({
  findings,
  selectedId,
  onSelect,
  renderExpanded,
}: {
  findings: FindingDto[]
  selectedId?: number | null
  onSelect: (finding: FindingDto) => void
  renderExpanded?: (finding: FindingDto) => ReactNode
}) {
  const [open, setOpen] = useState(false)
  if (findings.length === 0) return null

  return (
    <section className="card mt-6">
      <button
        type="button"
        className="flex w-full items-center gap-3 px-5 py-4 text-left"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
      >
        <CircleSlash className="h-5 w-5 shrink-0 text-violet-600" />
        <span className="min-w-0 flex-1">
          <span className="block font-semibold text-slate-900">Likely false positives ({findings.length})</span>
          <span className="block text-xs text-slate-500">
            Reported by the scan, but not there when tested again. Not counted as findings.
          </span>
        </span>
        {open ? <ChevronUp className="h-4 w-4 text-slate-400" /> : <ChevronDown className="h-4 w-4 text-slate-400" />}
      </button>

      {open && (
        <ul className="divide-y divide-slate-100 border-t border-slate-200">
          {findings.map((finding) => {
            const selected = selectedId === finding.id
            return (
              <li key={finding.id}>
                <button
                  type="button"
                  className="flex w-full items-start gap-3 px-5 py-3 text-left hover:bg-slate-50"
                  onClick={() => onSelect(finding)}
                  aria-expanded={renderExpanded ? selected : undefined}
                >
                  <SeverityBadge severity={finding.severity} />
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium text-slate-800">{finding.name}</span>
                    <span className="block truncate text-xs text-slate-500" title={finding.url ?? undefined}>{finding.url ?? '—'}</span>
                    <span className="mt-1 block text-xs text-slate-600">{finding.verificationDetail}</span>
                  </span>
                  {finding.status !== 'Open' && <FindingStatusBadge status={finding.status} />}
                </button>
                {selected && renderExpanded && <div className="border-t border-slate-100 bg-slate-50 p-4">{renderExpanded(finding)}</div>}
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
