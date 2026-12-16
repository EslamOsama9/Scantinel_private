import { findingStatusOrder } from './findingStatus'
import { severityKey, severityMeta } from './severity'
import type { FindingStatus, VulnerabilityCategory } from '../types'

/** What grouping needs from a finding; works for full findings and report summaries alike. */
export interface GroupableFinding {
  id: number
  name: string
  category: VulnerabilityCategory
  severity: string | null
  source: string
  status: FindingStatus
  url: string | null
  parameter: string | null
  scanJobId?: number
}

/**
 * One issue in one scan: the same rule reported on many URLs (a missing header on every page,
 * the same cookie flag on every response). Findings stay separate in the database; this is only
 * how they are shown.
 */
export interface FindingGroup<T extends GroupableFinding> {
  key: string
  name: string
  category: VulnerabilityCategory
  /** Highest severity among the instances. */
  severity: string | null
  source: string
  scanJobId?: number
  findings: T[]
  /** Distinct URLs (a URL with several parameters counts once). */
  urlCount: number
  parameters: string[]
  /** Status shared by every instance, or null when they differ. */
  status: FindingStatus | null
  statusCounts: { status: FindingStatus; count: number }[]
}

export function groupKey(finding: GroupableFinding): string {
  return `${finding.scanJobId ?? ''}|${finding.category}|${finding.source}|${finding.name}`
}

/** Groups findings in their given order: a group sits where its first finding was. */
export function groupFindings<T extends GroupableFinding>(findings: T[]): FindingGroup<T>[] {
  const byKey = new Map<string, T[]>()
  for (const finding of findings) {
    const key = groupKey(finding)
    const list = byKey.get(key)
    if (list) list.push(finding)
    else byKey.set(key, [finding])
  }

  return [...byKey.entries()].map(([key, items]) => {
    const first = items[0]
    const worst = items.reduce((best, finding) =>
      severityMeta[severityKey(finding.severity)].rank < severityMeta[severityKey(best.severity)].rank ? finding : best,
    )
    const counts = new Map<FindingStatus, number>()
    items.forEach((finding) => counts.set(finding.status, (counts.get(finding.status) ?? 0) + 1))
    const statusCounts = findingStatusOrder
      .filter((status) => counts.has(status))
      .map((status) => ({ status, count: counts.get(status)! }))

    return {
      key,
      name: first.name,
      category: first.category,
      severity: worst.severity,
      source: first.source,
      scanJobId: first.scanJobId,
      findings: items,
      urlCount: new Set(items.map((finding) => finding.url ?? '')).size,
      parameters: [...new Set(items.map((finding) => finding.parameter).filter((value): value is string => Boolean(value)))],
      status: statusCounts.length === 1 ? statusCounts[0].status : null,
      statusCounts,
    }
  })
}

/** "param artist", "2 parameters", or null. */
export function parametersLabel(parameters: string[]): string | null {
  if (parameters.length === 0) return null
  return parameters.length === 1 ? `param ${parameters[0]}` : `${parameters.length} parameters`
}
