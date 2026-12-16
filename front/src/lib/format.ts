import type { FindingDto, RawFinding, ScanStatus, VulnerabilityCategory } from '../types'

/** Maps the stored ZAP alert model to the shape used by the UI tables. */
/** First line of a ZAP request header, e.g. `GET /api/status HTTP/1.1`. */
export function httpRequestLine(requestHeader: string | null | undefined): string | null {
  const line = requestHeader?.split(/\r?\n/, 1)[0].trim()
  return line && /^[A-Z]+\s+\S+\s+HTTP\/\d/.test(line) ? line : null
}

/** HTTP status code from the first line of a ZAP response header, e.g. `HTTP/1.1 200 OK`. */
export function httpStatusCode(responseHeader: string | null | undefined): string | null {
  const firstLine = responseHeader?.split(/\r?\n/, 1)[0].trim()
  const match = firstLine?.match(/^HTTP\/\d(?:\.\d)?\s+(\d{3})\b/)
  return match?.[1] ?? null
}

/** Display name of where a finding came from; the API sends 'zap'/'custom' or a summary label. */
export function sourceLabel(source: string): string {
  return source === 'custom' || source === 'Custom check' ? 'Custom check' : 'Automated scan'
}

export function toFindingDto(raw: RawFinding): FindingDto {
  return {
    id: raw.id,
    scanJobId: raw.scanJobId,
    name: raw.alertName,
    category: raw.category,
    severity: raw.risk,
    confidence: raw.confidence,
    url: raw.url,
    method: httpRequestLine(raw.requestHeader)?.split(/\s+/, 1)[0] ?? null,
    parameter: raw.param,
    description: raw.description,
    evidence: raw.evidence,
    solution: raw.solution,
    reference: raw.reference,
    source: sourceLabel(raw.source),
    zapPluginId: raw.zapPluginId,
    attack: raw.attack,
    cweId: raw.cweId,
    wascId: raw.wascId,
    messageId: raw.messageId,
    requestHeader: raw.requestHeader,
    requestBody: raw.requestBody,
    responseHeader: raw.responseHeader,
    responseBody: raw.responseBody,
    createdAt: raw.createdAt,
    fingerprint: raw.fingerprint,
    status: raw.status,
    note: raw.note,
    statusUpdatedAt: raw.statusUpdatedAt,
    verification: raw.verification,
    verificationDetail: raw.verificationDetail,
    verifiedAt: raw.verifiedAt,
  }
}

export function formatDate(value: string | null | undefined): string {
  if (!value) return '—'
  return new Date(value).toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function formatDuration(start: string | null, end: string | null): string {
  if (!start) return '—'
  const ms = new Date(end ?? Date.now()).getTime() - new Date(start).getTime()
  if (!Number.isFinite(ms) || ms < 0) return '—'
  const seconds = Math.floor(ms / 1000)
  if (seconds < 60) return `${seconds}s`
  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return `${minutes}m ${seconds % 60}s`
  return `${Math.floor(minutes / 60)}h ${minutes % 60}m`
}

const categoryLabels: Record<VulnerabilityCategory, string> = {
  SqlInjection: 'SQL Injection',
  CrossSiteScripting: 'Cross-Site Scripting',
  PathTraversal: 'Path Traversal',
  SecurityHeadersMisconfiguration: 'Security Headers Misconfiguration',
  InsecureCookieConfiguration: 'Insecure Cookie Configuration',
  DirectoryListing: 'Directory Listing',
  SensitiveFileExposure: 'Sensitive File Exposure',
  AuthenticationMisconfiguration: 'Authentication Misconfiguration',
}

export function categoryLabel(category: string): string {
  return categoryLabels[category as VulnerabilityCategory] ?? category
}

const categoryShortLabels: Record<VulnerabilityCategory, string> = {
  SqlInjection: 'SQL injection',
  CrossSiteScripting: 'XSS',
  PathTraversal: 'Path traversal',
  SecurityHeadersMisconfiguration: 'Security headers',
  InsecureCookieConfiguration: 'Insecure cookies',
  DirectoryListing: 'Dir listing',
  SensitiveFileExposure: 'Sensitive files',
  AuthenticationMisconfiguration: 'Auth misconfig',
}

/** Compact label for chart axes. */
export function categoryShortLabel(category: string): string {
  return categoryShortLabels[category as VulnerabilityCategory] ?? category
}

export const allCategories = Object.keys(categoryLabels) as VulnerabilityCategory[]

/** "3 min ago", "2 h ago", "4 d ago". */
export function timeAgo(value: string | null | undefined): string {
  if (!value) return '—'
  const seconds = Math.max(0, Math.round((Date.now() - new Date(value).getTime()) / 1000))
  if (seconds < 60) return 'just now'
  const minutes = Math.round(seconds / 60)
  if (minutes < 60) return `${minutes} min ago`
  const hours = Math.round(minutes / 60)
  if (hours < 24) return `${hours} h ago`
  const days = Math.round(hours / 24)
  return days < 30 ? `${days} d ago` : formatDate(value)
}

export function hostOf(url: string): string {
  try {
    return new URL(url).host
  } catch {
    return url
  }
}

export function isActiveStatus(status: string): boolean {
  return !['Completed', 'Failed', 'Cancelled'].includes(status)
}

export function statusBadgeClass(status: ScanStatus | string): string {
  switch (status) {
    case 'Completed':
      return 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
    case 'Failed':
      return 'bg-red-50 text-red-700 ring-1 ring-red-200'
    case 'Cancelled':
      return 'bg-slate-100 text-slate-600 ring-1 ring-slate-200'
    default:
      return 'bg-sky-50 text-sky-700 ring-1 ring-sky-200'
  }
}

export function severityBadgeClass(severity: string | null | undefined): string {
  switch (severity?.toLowerCase()) {
    case 'critical':
      return 'bg-rose-100 text-rose-800 ring-1 ring-rose-300'
    case 'high':
      return 'bg-red-50 text-red-700 ring-1 ring-red-200'
    case 'medium':
      return 'bg-amber-50 text-amber-700 ring-1 ring-amber-200'
    case 'low':
      return 'bg-sky-50 text-sky-700 ring-1 ring-sky-200'
    case 'informational':
    case 'info':
      return 'bg-slate-100 text-slate-600 ring-1 ring-slate-200'
    default:
      return 'bg-slate-100 text-slate-500 ring-1 ring-slate-200'
  }
}

export function statusLabel(status: string): string {
  return status.replace(/([a-z])([A-Z])/g, '$1 $2')
}
