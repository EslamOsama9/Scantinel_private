export interface UserDto {
  id: number
  email: string
  displayName: string
  createdAt: string
}

export interface AuthResponse {
  token: string
  tokenType: string
  expiresAt: string
  refreshToken: string
  refreshTokenExpiresAt: string
  user: UserDto
}

export interface RegisterResponse {
  user: UserDto
  message: string
}

export interface MessageResponse {
  message: string
}

export interface ScanJobDto {
  id: number
  targetId: number | null
  targetUrl: string
  status: ScanStatus
  progress: number
  createdAt: string
  startedAt: string | null
  finishedAt: string | null
  error: string | null
  notes: string[]
  summary: unknown
  zapSpiderScanId: number | null
  zapActiveScanId: number | null
}

export interface ScanHistoryDto {
  scanId: number
  targetId: number | null
  targetUrl: string
  status: ScanStatus
  progress: number
  createdAt: string
  finishedAt: string | null
  findingCount: number
}

export interface FindingSummaryDto {
  id: number
  name: string
  category: VulnerabilityCategory
  severity: string | null
  confidence: string | null
  url: string | null
  method: string | null
  parameter: string | null
  description: string | null
  evidence: string | null
  solution: string | null
  reference: string | null
  source: string
  fingerprint: string
  status: FindingStatus
  note: string | null
  verification: FindingVerification
  verificationDetail: string | null
}

/** Raw model returned by GET /api/findings and GET /api/scans/{id}/findings. */
export interface RawFinding {
  id: number
  scanJobId: number
  category: VulnerabilityCategory
  source: string
  zapPluginId: number | null
  alertName: string
  risk: string | null
  confidence: string | null
  url: string | null
  param: string | null
  attack: string | null
  evidence: string | null
  description: string | null
  solution: string | null
  reference: string | null
  cweId: number | null
  wascId: number | null
  messageId: number | null
  requestHeader: string | null
  requestBody: string | null
  responseHeader: string | null
  responseBody: string | null
  rawAlertJson: string
  createdAt: string
  fingerprint: string
  status: FindingStatus
  note: string | null
  statusUpdatedAt: string | null
  verification: FindingVerification
  verificationDetail: string | null
  verifiedAt: string | null
}

/** Normalised finding used by the UI tables. */
export interface FindingDto extends FindingSummaryDto {
  scanJobId: number
  zapPluginId: number | null
  attack: string | null
  cweId: number | null
  wascId: number | null
  messageId: number | null
  requestHeader: string | null
  requestBody: string | null
  responseHeader: string | null
  responseBody: string | null
  createdAt: string
  statusUpdatedAt: string | null
  verifiedAt: string | null
}

export interface ScanSummaryDto {
  totalFindings: number
  categoriesCount: number
}

export interface ScanReportDto {
  scanId: number
  targetUrl: string
  status: ScanStatus
  summary: ScanSummaryDto
  findings: FindingSummaryDto[]
}

export interface CategoryRule {
  pluginId: number
  name: string
  kind: 'active' | 'passive'
  addonStatus: string
}

export interface CategoryInfo {
  category: VulnerabilityCategory
  rules: CategoryRule[]
  customChecks: string[]
}

/**
 * Error body returned by the API (RFC 9457 ProblemDetails).
 * - Business errors: `errors` is `[code, description]`.
 * - Validation errors: `errors` is `{ field: [messages] }`.
 * `error` / `message` are kept for older responses.
 */
export interface ApiErrorResponse {
  title?: string
  status?: number
  errors?: string[] | Record<string, string[]>
  error?: string
  message?: string
}

export type ScanStatus =
  | 'Pending'
  | 'Configuring'
  | 'Spidering'
  | 'ActiveScanning'
  | 'WaitingPassive'
  | 'CollectingFindings'
  | 'CustomChecks'
  | 'Verifying'
  | 'Completed'
  | 'Failed'
  | 'Cancelled'

/** Result of the automatic re-test after a scan. Separate from the user's triage status. */
export type FindingVerification = 'NotChecked' | 'Verified' | 'LikelyFalsePositive' | 'NeedsReview'

export type VulnerabilityCategory =
  | 'SqlInjection'
  | 'CrossSiteScripting'
  | 'PathTraversal'
  | 'SecurityHeadersMisconfiguration'
  | 'InsecureCookieConfiguration'
  | 'DirectoryListing'
  | 'SensitiveFileExposure'
  | 'AuthenticationMisconfiguration'

export type TargetStatus = 'Verified' | 'Trusted' | 'NotRequired' | 'Pending'

export type TargetVerificationMethod = 'File' | 'Dns'

/** A website the user scans. `canScan` is false until ownership is verified. */
export interface TargetDto {
  id: number
  url: string
  host: string
  status: TargetStatus
  canScan: boolean
  verificationToken: string
  fileUrl: string
  dnsRecordName: string
  verifiedAt: string | null
  verifiedVia: TargetVerificationMethod | null
  lastCheckedAt: string | null
  lastCheckError: string | null
  createdAt: string
  scanCount: number
  lastScanAt: string | null
}

export type FindingStatus = 'Open' | 'Confirmed' | 'FalsePositive' | 'AcceptedRisk' | 'Fixed'

/** GET /api/scans/{id}/compare: this scan against the previous completed scan of the same website. */
export interface ScanComparisonDto {
  scanId: number
  baselineScanId: number | null
  baselineCreatedAt: string | null
  newFindingIds: number[]
  persistingFindingIds: number[]
  fixedFindings: FindingSummaryDto[]
}
