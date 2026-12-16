import { AxiosError, AxiosHeaders, type AxiosInstance, type AxiosResponse, type InternalAxiosRequestConfig } from 'axios'
import { hostKey, parseWebsiteUrl } from '../lib/targets'
import { httpRequestLine, isActiveStatus } from '../lib/format'
import { isLikelyFalsePositive } from '../lib/verification'
import type {
  FindingStatus,
  FindingSummaryDto,
  RawFinding,
  ScanComparisonDto,
  ScanHistoryDto,
  ScanJobDto,
  ScanReportDto,
  TargetDto,
  TargetStatus,
  UserDto,
} from '../types'
import { demoCategories } from './categories'
import { createDemoState, newVerificationToken, type DemoState, type DemoWebsite } from './demoData'

/**
 * Answers the scan, finding, website and category requests inside the browser, because this version
 * of the API only has accounts. Accounts (/api/auth/*, /api/me/change-password) go to the real API.
 *
 * Each account's data lives in localStorage, so triage, deleted scans and added websites survive a
 * reload. To use real endpoints later, remove the installDemoApi call in main.tsx.
 */

const STORAGE_PREFIX = 'gradproject.demo.v1.'

class DemoError extends Error {
  constructor(readonly status: number, readonly code: string, message: string) {
    super(message)
  }
}

const notFound = (what: string) => new DemoError(404, `${what}.NotFound`, `${what} not found.`)
const notAvailable = (message: string) => new DemoError(501, 'Demo.NotAvailable', message)

interface DemoRequest {
  state: DemoState
  params: number[]
  body: Record<string, unknown>
  save: () => void
}

type Handler = (request: DemoRequest) => unknown

// ---------------- scans ----------------

const newestFirst = (a: ScanJobDto, b: ScanJobDto) => b.createdAt.localeCompare(a.createdAt)

function findScan({ state, params }: DemoRequest): ScanJobDto {
  const scan = state.scans.find((item) => item.id === params[0])
  if (!scan) throw notFound('Scan')
  return scan
}

const findingsOf = (state: DemoState, scanId: number) => state.findings.filter((finding) => finding.scanJobId === scanId)
const counted = (findings: RawFinding[]) => findings.filter((finding) => !isLikelyFalsePositive(finding))

/** Same website: the website id, or the exact URL once the website was removed. */
const sameWebsite = (a: ScanJobDto, b: ScanJobDto) =>
  a.targetId !== null ? a.targetId === b.targetId : b.targetId === null && a.targetUrl === b.targetUrl

function toSummary(raw: RawFinding): FindingSummaryDto {
  return {
    id: raw.id,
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
    source: raw.source === 'zap' ? 'OWASP ZAP' : 'Custom check',
    fingerprint: raw.fingerprint,
    status: raw.status,
    note: raw.note,
    verification: raw.verification,
    verificationDetail: raw.verificationDetail,
  }
}

const history: Handler = ({ state }): ScanHistoryDto[] =>
  [...state.scans].sort(newestFirst).map((scan) => ({
    scanId: scan.id,
    targetId: scan.targetId,
    targetUrl: scan.targetUrl,
    status: scan.status,
    progress: scan.progress,
    createdAt: scan.createdAt,
    finishedAt: scan.finishedAt,
    findingCount: counted(findingsOf(state, scan.id)).length,
  }))

const report: Handler = (request): ScanReportDto => {
  const scan = findScan(request)
  const findings = findingsOf(request.state, scan.id)
  const real = counted(findings)
  return {
    scanId: scan.id,
    targetUrl: scan.targetUrl,
    status: scan.status,
    summary: { totalFindings: real.length, categoriesCount: new Set(real.map((finding) => finding.category)).size },
    findings: findings.map(toSummary),
  }
}

/** New, still-present and fixed issues compared with the previous completed scan of the same website. */
const compare: Handler = (request): ScanComparisonDto => {
  const { state } = request
  const scan = findScan(request)
  const baseline = state.scans
    .filter((item) => item.id < scan.id && item.status === 'Completed' && sameWebsite(scan, item))
    .sort((a, b) => b.id - a.id)[0]
  if (!baseline) {
    return { scanId: scan.id, baselineScanId: null, baselineCreatedAt: null, newFindingIds: [], persistingFindingIds: [], fixedFindings: [] }
  }

  const current = findingsOf(state, scan.id)
  const previous = findingsOf(state, baseline.id)
  const currentIssues = new Set(current.map((finding) => finding.fingerprint))
  const previousIssues = new Set(previous.map((finding) => finding.fingerprint))
  const fixed = new Map<string, RawFinding>()
  for (const finding of counted(previous)) {
    if (!currentIssues.has(finding.fingerprint) && !fixed.has(finding.fingerprint)) fixed.set(finding.fingerprint, finding)
  }

  return {
    scanId: scan.id,
    baselineScanId: baseline.id,
    baselineCreatedAt: baseline.createdAt,
    newFindingIds: counted(current).filter((finding) => !previousIssues.has(finding.fingerprint)).map((finding) => finding.id),
    persistingFindingIds: counted(current).filter((finding) => previousIssues.has(finding.fingerprint)).map((finding) => finding.id),
    fixedFindings: [...fixed.values()].map(toSummary),
  }
}

const scanNotAvailable: Handler = () => {
  throw notAvailable('Running a scan is not available in this version yet. The scans you see are examples.')
}

const cancelScan: Handler = (request) => {
  const scan = findScan(request)
  if (!isActiveStatus(scan.status)) {
    throw new DemoError(409, 'ScanJob.AlreadyFinished', `Job already finished with status ${scan.status}.`)
  }
  scan.status = 'Cancelled'
  scan.finishedAt = new Date().toISOString()
  request.save()
  return { message: 'Cancellation requested.', id: scan.id }
}

const deleteScan: Handler = (request) => {
  const { state } = request
  const scan = findScan(request)
  if (isActiveStatus(scan.status)) {
    throw new DemoError(409, 'ScanJob.StillRunning', 'This scan is still queued or running. Cancel it before deleting it.')
  }
  state.scans = state.scans.filter((item) => item.id !== scan.id)
  state.findings = state.findings.filter((finding) => finding.scanJobId !== scan.id)
  request.save()
}

// ---------------- findings ----------------

/** Saves the decision on each finding and on the same issue in every other scan of its website. */
function triage({ state, body, save }: DemoRequest, ids: number[]): void {
  const now = new Date().toISOString()
  const scans = new Map(state.scans.map((scan) => [scan.id, scan]))
  const selected = ids.map((id) => {
    const finding = state.findings.find((item) => item.id === id)
    if (!finding) throw notFound('Finding')
    return finding
  })

  for (const finding of state.findings) {
    const affected = selected.some(
      (item) =>
        item.fingerprint === finding.fingerprint &&
        sameWebsite(scans.get(item.scanJobId)!, scans.get(finding.scanJobId)!),
    )
    if (!affected) continue
    finding.status = body.status as FindingStatus
    finding.note = (body.note as string | null) ?? null
    finding.statusUpdatedAt = now
  }
  save()
}

// ---------------- websites ----------------

function findWebsite({ state, params }: DemoRequest): DemoWebsite {
  const website = state.websites.find((item) => item.id === params[0])
  if (!website) throw notFound('Website')
  return website
}

function toTarget(state: DemoState, website: DemoWebsite): TargetDto {
  const scans = state.scans.filter((scan) => scan.targetId === website.id)
  const status: TargetStatus = website.verifiedAt ? 'Verified' : 'Pending'
  return {
    ...website,
    status,
    canScan: status === 'Verified',
    fileUrl: `${website.url}.well-known/scantinel.txt`,
    dnsRecordName: website.host,
    lastCheckError: null,
    scanCount: scans.length,
    lastScanAt: [...scans].sort(newestFirst)[0]?.createdAt ?? null,
  }
}

const addWebsite: Handler = ({ state, body, save }) => {
  const parsed = parseWebsiteUrl(String(body.url ?? ''))
  if ('error' in parsed) throw new DemoError(400, 'Target.InvalidUrl', parsed.error)
  const host = hostKey(parsed.url)
  if (state.websites.some((item) => item.host === host)) {
    throw new DemoError(409, 'Target.AlreadyAdded', `${host} is already in your websites.`)
  }

  const website: DemoWebsite = {
    id: Math.max(0, ...state.websites.map((item) => item.id)) + 1,
    url: `${parsed.url.origin}/`,
    host,
    verificationToken: newVerificationToken(),
    verifiedAt: null,
    verifiedVia: null,
    lastCheckedAt: null,
    createdAt: new Date().toISOString(),
  }
  state.websites.push(website)
  save()
  return toTarget(state, website)
}

const regenerateCode: Handler = (request) => {
  const website = findWebsite(request)
  website.verificationToken = newVerificationToken()
  request.save()
  return toTarget(request.state, website)
}

/** Past scans stay; they only lose the link to the website. */
const removeWebsite: Handler = (request) => {
  const { state } = request
  const website = findWebsite(request)
  state.websites = state.websites.filter((item) => item.id !== website.id)
  for (const scan of state.scans) if (scan.targetId === website.id) scan.targetId = null
  request.save()
}

// ---------------- routing ----------------

const routes: Array<[method: string, path: RegExp, handler: Handler]> = [
  ['get', /^\/api\/me\/history$/, history],
  ['get', /^\/api\/categories$/, () => demoCategories],

  ['get', /^\/api\/scans$/, ({ state }) => [...state.scans].sort((a, b) => b.id - a.id)],
  ['post', /^\/api\/scans$/, scanNotAvailable],
  ['get', /^\/api\/scans\/(\d+)$/, report],
  ['delete', /^\/api\/scans\/(\d+)$/, deleteScan],
  ['get', /^\/api\/scans\/(\d+)\/findings$/, (request) => findingsOf(request.state, findScan(request).id)],
  ['get', /^\/api\/scans\/(\d+)\/compare$/, compare],
  ['post', /^\/api\/scans\/(\d+)\/rescan$/, scanNotAvailable],
  ['post', /^\/api\/scans\/(\d+)\/cancel$/, cancelScan],

  ['get', /^\/api\/findings$/, ({ state }) => [...state.findings].sort((a, b) => b.id - a.id)],
  ['patch', /^\/api\/findings\/status$/, (request) => triage(request, request.body.findingIds as number[])],
  [
    'patch',
    /^\/api\/findings\/(\d+)$/,
    (request) => {
      triage(request, request.params)
      return request.state.findings.find((finding) => finding.id === request.params[0])
    },
  ],

  ['get', /^\/api\/targets$/, ({ state }) => [...state.websites].sort((a, b) => b.id - a.id).map((item) => toTarget(state, item))],
  ['post', /^\/api\/targets$/, addWebsite],
  ['delete', /^\/api\/targets\/(\d+)$/, removeWebsite],
  ['post', /^\/api\/targets\/(\d+)\/regenerate-code$/, regenerateCode],
  [
    'post',
    /^\/api\/targets\/(\d+)\/verify$/,
    () => {
      throw notAvailable('Checking the file or DNS record is not available in this version yet.')
    },
  ],
]

function loadState(key: string, email: string): DemoState {
  const saved = localStorage.getItem(key)
  if (saved) {
    try {
      return JSON.parse(saved) as DemoState
    } catch {
      // Unreadable data: start again from the example data.
    }
  }
  const state = createDemoState(email)
  localStorage.setItem(key, JSON.stringify(state))
  return state
}

function respond(config: InternalAxiosRequestConfig, status: number, data: unknown): AxiosResponse {
  return { data, status, statusText: '', headers: new AxiosHeaders(), config }
}

export function installDemoApi(api: AxiosInstance, currentUser: () => UserDto | null): void {
  api.interceptors.request.use((config) => {
    const method = (config.method ?? 'get').toLowerCase()
    const route = routes.find(([verb, path]) => verb === method && path.test(config.url ?? ''))
    const user = currentUser()
    if (!route || !user) return config

    const [, path, handler] = route
    config.adapter = async (request) => {
      const key = STORAGE_PREFIX + user.email.toLowerCase()
      const state = loadState(key, user.email)
      try {
        const data = handler({
          state,
          params: path.exec(request.url ?? '')!.slice(1).map(Number),
          body: typeof request.data === 'string' ? (JSON.parse(request.data) as Record<string, unknown>) : {},
          save: () => localStorage.setItem(key, JSON.stringify(state)),
        })
        return respond(request, data === undefined ? 204 : 200, data)
      } catch (error) {
        if (!(error instanceof DemoError)) throw error
        const response = respond(request, error.status, { status: error.status, errors: [error.code, error.message] })
        throw new AxiosError(error.message, AxiosError.ERR_BAD_RESPONSE, request, undefined, response)
      }
    }
    return config
  })
}
