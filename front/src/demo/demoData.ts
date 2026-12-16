import { isLikelyFalsePositive } from '../lib/verification'
import type {
  FindingStatus,
  FindingVerification,
  RawFinding,
  ScanJobDto,
  ScanStatus,
  TargetVerificationMethod,
  VulnerabilityCategory,
} from '../types'

/**
 * Example websites, scans and findings of the two demo accounts. The same data is seeded in the
 * database by back/src/ScannerApi/Persistence/DemoScans.cs; keep the two in step.
 * The websites do not exist.
 */

export interface DemoWebsite {
  id: number
  url: string
  host: string
  verificationToken: string
  verifiedAt: string | null
  verifiedVia: TargetVerificationMethod | null
  lastCheckedAt: string | null
  createdAt: string
}

export interface DemoState {
  websites: DemoWebsite[]
  scans: ScanJobDto[]
  findings: RawFinding[]
}

const SHOP = 'http://shop.example.com/'
const API = 'http://api.example.com/'
const LEGACY = 'http://legacy.example.com/'
const NEW_FEATURE = 'http://new-feature.example.com/'
const BLOG = 'http://blog.example.com/'
const BOB_PORTAL = 'http://bob-portal.example.com/'

const MINUTE = 60_000
const DAY = 24 * 60 * MINUTE

/** Starting data by account email. Every other account starts empty. */
export function createDemoState(email: string): DemoState {
  switch (email.toLowerCase()) {
    case 'alice@gradproject.local':
      return aliceState()
    case 'bob@gradproject.local':
      return bobState()
    default:
      return { websites: [], scans: [], findings: [] }
  }
}

export function newVerificationToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  return `scantinel-verify=${[...bytes].map((byte) => byte.toString(16).padStart(2, '0')).join('')}`
}

function aliceState(): DemoState {
  const websites = [
    website(1, LEGACY, 12, 'File'),
    website(2, SHOP, 11, 'File'),
    website(3, API, 6, 'Dns'),
    website(4, NEW_FEATURE, 1, 'Dns'),
    // Left unverified to show the ownership check.
    website(5, BLOG, 1, null),
  ]

  const legacy = scan(1, websites[0], 'Failed', 10)
  legacy.progress = 2
  legacy.error = "Scanner error 'internal_error': scan could not be configured."

  const shopBefore = scan(2, websites[1], 'Completed', 8)
  const shopBeforeFindings = [...shopFindings(shopBefore), ...shopFindingsFixedLater(shopBefore)]

  const api = scan(3, websites[2], 'Completed', 4)
  const apiScanFindings = [...apiFindings(api)]

  const shopAfter = scan(5, websites[1], 'Completed', 1)
  const shopAfterFindings = [...shopFindings(shopAfter), ...shopFindingsAddedLater(shopAfter)]
  triage(shopAfterFindings, 'SQL Injection', 'Confirmed', 'Checked with the product page team. Fix planned for the next release.')
  triage(shopAfterFindings, 'Cookie without SameSite Attribute', 'AcceptedRisk', 'The payment provider needs this cookie on its own pages.')

  // Left Pending deliberately: cancelling can be tried on it.
  const pending = scan(6, websites[3], 'Pending', 0)

  summarise(shopBefore, shopBeforeFindings)
  summarise(api, apiScanFindings)
  summarise(shopAfter, shopAfterFindings)

  return {
    websites,
    scans: [legacy, shopBefore, api, shopAfter, pending],
    findings: numbered([...shopBeforeFindings, ...apiScanFindings, ...shopAfterFindings], 1),
  }
}

function bobState(): DemoState {
  const websites = [website(6, BOB_PORTAL, 3, 'File')]
  const portal = scan(4, websites[0], 'Completed', 2)
  const findings = [...bobFindings(portal)]
  summarise(portal, findings)
  return { websites, scans: [portal], findings: numbered(findings, 101) }
}

// ---------------- findings ----------------

function* shopFindings(scan: ScanJobDto): Generator<RawFinding> {
  yield found(scan, 'SqlInjection', 40018, 'SQL Injection', 'High', 'shop/product?id=3%20AND%201%3D1%20--%20', 'id',
    '3 AND 1=1 -- ', null, 'Verified',
    'The database evaluates conditions typed in "id": a true condition returns the normal page and a false one changes it.', 89)
  yield found(scan, 'SqlInjection', 40019, 'SQL Injection - MySQL (Time Based)', 'High',
    'shop/category?name=shoes%20and%200%20in%20%28select%20sleep%285%29%20%29%20--%20', 'name',
    'shoes and 0 in (select sleep(5) ) -- ', null, 'LikelyFalsePositive',
    'The database did not wait when told to. The scanner probably met a slow answer.', 89)
  yield found(scan, 'CrossSiteScripting', 40012, 'Cross Site Scripting (Reflected)', 'High',
    'shop/search?q=%3CscrIpt%3Ealert%281%29%3B%3C%2FscRipt%3E', 'q', '<scrIpt>alert(1);</scRipt>', '<scrIpt>alert(1);</scRipt>', 'Verified',
    "A made-up tag sent in \"q\" became part of the page without being encoded, so a visitor's browser would run injected code.", 79)
  yield found(scan, 'CrossSiteScripting', 40012, 'Cross Site Scripting (Reflected)', 'High',
    'shop/track?order=%3CscrIpt%3Ealert%281%29%3B%3C%2FscRipt%3E', 'order', '<scrIpt>alert(1);</scRipt>', null, 'LikelyFalsePositive',
    'The page shows the value of "order" encoded as text, so it cannot run.', 79)
  yield found(scan, 'PathTraversal', 6, 'Path Traversal', 'High', 'shop/invoice?file=..%2F..%2F..%2F..%2Fetc%2Fpasswd', 'file',
    '../../../../etc/passwd', 'root:x:0:0', 'Verified',
    "The website returned the content of the server's passwd file through \"file\", and nothing for a file that does not exist.", 22)
  yield found(scan, 'DirectoryListing', 0, 'Directory Browsing', 'Medium', 'shop/uploads/', null, null, 'Index of /uploads/', 'Verified',
    'The folder still shows its list of files, and a random folder answers differently (HTTP 404).', 548)
  yield found(scan, 'SensitiveFileExposure', 40034, '.env Information Leak', 'High', 'shop/.env', null, null, 'APP_KEY=demo', 'Verified',
    'The file opens and contains settings written as KEY=value. A random file name answers differently (HTTP 404).', 215)
  yield found(scan, 'SensitiveFileExposure', 40035, 'Hidden File Found', 'Medium', 'shop/phpinfo.php', null, null, 'HTTP/1.1 200 OK', 'LikelyFalsePositive',
    'The website gives the same answer for a random file name that does not exist.', 538)

  for (const page of ['shop/', 'shop/product', 'shop/search', 'shop/cart', 'shop/login', 'shop/contact']) {
    yield found(scan, 'SecurityHeadersMisconfiguration', 10038, 'Content Security Policy (CSP) Header Not Set', 'Medium', page, null, null, null, 'Verified',
      'Requested the page again: it has no Content-Security-Policy, in the headers or in a META tag.', 693)
  }
  for (const page of ['shop/', 'shop/product', 'shop/cart', 'shop/login']) {
    yield found(scan, 'SecurityHeadersMisconfiguration', 10020, 'Missing Anti-clickjacking Header', 'Medium', page, 'x-frame-options', null, null, 'Verified',
      'Requested the page again: it has neither X-Frame-Options nor a CSP frame-ancestors directive.', 1021)
  }
  yield found(scan, 'SecurityHeadersMisconfiguration', 10035, 'Strict-Transport-Security Header Not Set', 'Low', 'shop/', null, null, null, 'LikelyFalsePositive',
    'The page is served over HTTP, where this header has no effect. It only applies to HTTPS.', 319)

  yield found(scan, 'InsecureCookieConfiguration', 10010, 'Cookie No HttpOnly Flag', 'Low', 'shop/login', 'session', null, 'Set-Cookie: session', 'Verified',
    'The cookie "session" was set again without HttpOnly, so scripts can read it.', 1004)
  yield found(scan, 'InsecureCookieConfiguration', 10054, 'Cookie without SameSite Attribute', 'Low', 'shop/login', 'session', null, 'Set-Cookie: session', 'Verified',
    'The cookie "session" was set again without SameSite.', 1275)
  yield found(scan, 'AuthenticationMisconfiguration', null, 'Login page served over unencrypted HTTP', 'High', 'shop/login', null, null,
    'GET /login returned 200 over HTTP without redirecting to HTTPS; password field present: True', 'Verified',
    'The login form opens over plain HTTP, without a redirect to HTTPS.', 319)
  yield found(scan, 'AuthenticationMisconfiguration', 40023, 'Possible Username Enumeration', 'Info', 'shop/login', 'email', null, null, 'NeedsReview',
    'Checking this needs a real account and a login, which the automatic re-test does not do.', 204)
}

function* shopFindingsFixedLater(scan: ScanJobDto): Generator<RawFinding> {
  yield found(scan, 'SensitiveFileExposure', 40035, 'Hidden File Found', 'Medium', 'shop/.git/HEAD', null, null, 'HTTP/1.1 200 OK', 'Verified',
    'The file opens and contains the current Git branch. A random file name answers differently (HTTP 404).', 538)
  yield found(scan, 'SecurityHeadersMisconfiguration', 10098, 'Cross-Domain Misconfiguration', 'Medium', 'shop/cart', null, null, 'Access-Control-Allow-Origin: *', 'Verified',
    'The page sends Access-Control-Allow-Origin: *, so any website can read it.', 264)
}

function* shopFindingsAddedLater(scan: ScanJobDto): Generator<RawFinding> {
  yield found(scan, 'CrossSiteScripting', 40014, 'Cross Site Scripting (Persistent)', 'High', 'shop/reviews', 'comment',
    '</p><scrIpt>alert(1);</scRipt><p>', null, 'Verified',
    'The code the scanner saved earlier is still in the page as a real script, so every visitor would run it.', 79)
  yield found(scan, 'SensitiveFileExposure', 10095, 'Backup File Disclosure', 'Medium', 'shop/price-list.bak', null, null, null, 'NeedsReview',
    'The file opens, but its content does not clearly show that it is sensitive.', 530)
}

function* apiFindings(scan: ScanJobDto): Generator<RawFinding> {
  yield found(scan, 'PathTraversal', 6, 'Path Traversal', 'High', 'api/files?name=..%2F..%2F..%2Fetc%2Fpasswd', 'name',
    '../../../etc/passwd', null, 'LikelyFalsePositive',
    'Asking for passwd through "name" does not return the content of that file.', 22)
  yield found(scan, 'SqlInjection', 40018, 'SQL Injection', 'High', 'api/orders', 'customerId', '7 OR 1=1 -- ', null, 'NeedsReview',
    'Found on a POST request. It was not repeated, because that could change data on the website.', 89, 'POST')
  yield found(scan, 'SecurityHeadersMisconfiguration', 10098, 'Cross-Domain Misconfiguration', 'Medium', 'api/status', null, null, 'Access-Control-Allow-Origin: *', 'Verified',
    'The page sends Access-Control-Allow-Origin: *, so any website can read it.', 264)
  for (const page of ['api/status', 'api/products', 'api/version']) {
    yield found(scan, 'SecurityHeadersMisconfiguration', 10021, 'X-Content-Type-Options Header Missing', 'Low', page, 'x-content-type-options', null, null, 'Verified',
      'Requested the page again: the X-Content-Type-Options header is missing.', 693)
  }
}

function* bobFindings(scan: ScanJobDto): Generator<RawFinding> {
  yield found(scan, 'SqlInjection', 40019, 'SQL Injection - MySQL (Time Based)', 'High',
    'bob-portal/report?id=1%20and%200%20in%20%28select%20sleep%285%29%20%29%20--%20', 'id',
    '1 and 0 in (select sleep(5) ) -- ', null, 'Verified',
    'The answer is delayed by the time typed in "id": 2.1s when asked to wait 2 seconds, 4.1s for 4, and 0.1s for none.', 89)
  yield found(scan, 'InsecureCookieConfiguration', 10010, 'Cookie No HttpOnly Flag', 'Low', 'bob-portal/', 'sid', null, 'Set-Cookie: sid', 'Verified',
    'The cookie "sid" was set again without HttpOnly, so scripts can read it.', 1004)
  yield found(scan, 'DirectoryListing', 10033, 'Directory Browsing', 'Medium', 'bob-portal/help/', null, null, 'Index of', 'LikelyFalsePositive',
    'The address opens a normal page, not a list of files.', 548)
  yield found(scan, 'SecurityHeadersMisconfiguration', 10063, 'Permissions Policy Header Not Set', 'Low', 'bob-portal/', null, null, null, 'NeedsReview',
    'The website gave different answers when this was re-tested twice.', 693)
}

// ---------------- building blocks ----------------

const texts: Record<VulnerabilityCategory, { description: string; solution: string }> = {
  SqlInjection: {
    description: 'What is typed in this parameter becomes part of a database query, so an attacker could read or change the database.',
    solution: 'Use parameterized queries. Never build SQL from user input.',
  },
  CrossSiteScripting: {
    description: "Text from the request or the database is put in the page as code, so an attacker could run scripts in a visitor's browser.",
    solution: 'HTML-encode output for the place it is printed in, and add a Content-Security-Policy.',
  },
  PathTraversal: {
    description: "The parameter is used as a file path, so an attacker could read files outside the website's folder.",
    solution: 'Resolve the path against a fixed folder and refuse anything outside it.',
  },
  SecurityHeadersMisconfiguration: {
    description: 'The page does not send a header that turns on a browser protection.',
    solution: 'Send the missing security header from the web server for every page.',
  },
  InsecureCookieConfiguration: {
    description: 'A cookie is sent without a flag that protects it.',
    solution: 'Set HttpOnly, Secure and SameSite on session cookies.',
  },
  DirectoryListing: {
    description: 'The server shows the list of files in this folder to anyone.',
    solution: 'Turn off directory browsing in the web server.',
  },
  SensitiveFileExposure: {
    description: 'A file that is not meant for visitors can be opened.',
    solution: "Remove the file from the website's folder or block it in the web server.",
  },
  AuthenticationMisconfiguration: {
    description: 'The way this page handles logins can expose accounts.',
    solution: 'Redirect HTTP to HTTPS, enable HSTS, and use the same message for every failed login.',
  },
}

function found(
  scan: ScanJobDto,
  category: VulnerabilityCategory,
  rule: number | null,
  name: string,
  risk: string,
  path: string,
  param: string | null,
  attack: string | null,
  evidence: string | null,
  verification: FindingVerification,
  detail: string,
  cwe: number,
  method = 'GET',
): RawFinding {
  // 'shop/cart' is the page /cart of http://shop.example.com.
  const slash = path.indexOf('/')
  const host = `${path.slice(0, slash)}.example.com`
  const url = `http://${host}${path.slice(slash)}`
  const source = rule === null ? 'custom' : 'zap'
  return {
    id: 0,
    scanJobId: scan.id,
    category,
    source,
    zapPluginId: rule,
    alertName: name,
    risk,
    confidence: 'Medium',
    url,
    param,
    attack,
    evidence,
    description: texts[category].description,
    solution: texts[category].solution,
    reference: `https://cwe.mitre.org/data/definitions/${cwe}.html`,
    cweId: cwe,
    wascId: null,
    messageId: null,
    requestHeader: `${method} ${url} HTTP/1.1\r\nHost: ${host}\r\n`,
    requestBody: null,
    responseHeader: null,
    responseBody: null,
    rawAlertJson: JSON.stringify({ source, pluginId: rule, alert: name, url, param, risk, evidence }),
    createdAt: scan.finishedAt ?? scan.createdAt,
    // Same issue across scans: category, rule, page (no query) and parameter.
    fingerprint: [category, source, rule ?? name.toLowerCase(), url.split('?')[0].replace(/\/$/, ''), param ?? ''].join('|'),
    status: 'Open',
    note: null,
    statusUpdatedAt: null,
    verification,
    verificationDetail: detail,
    verifiedAt: scan.finishedAt,
  }
}

function numbered(findings: RawFinding[], firstId: number): RawFinding[] {
  return findings.map((finding, index) => ({ ...finding, id: firstId + index }))
}

function triage(findings: RawFinding[], name: string, status: FindingStatus, note: string): void {
  for (const finding of findings.filter((item) => item.alertName === name)) {
    finding.status = status
    finding.note = note
    finding.statusUpdatedAt = finding.createdAt
  }
}

function website(id: number, url: string, daysAgo: number, verifiedVia: TargetVerificationMethod | null): DemoWebsite {
  const created = Date.now() - daysAgo * DAY - 60 * MINUTE
  const verifiedAt = verifiedVia ? new Date(created + 10 * MINUTE).toISOString() : null
  return {
    id,
    url,
    host: new URL(url).host,
    verificationToken: newVerificationToken(),
    verifiedAt,
    verifiedVia,
    lastCheckedAt: verifiedAt,
    createdAt: new Date(created).toISOString(),
  }
}

function scan(id: number, site: DemoWebsite, status: ScanStatus, daysAgo: number): ScanJobDto {
  const created = Date.now() - daysAgo * DAY - 7 * MINUTE
  const started = status !== 'Pending'
  return {
    id,
    targetId: site.id,
    targetUrl: site.url,
    status,
    progress: status === 'Completed' ? 100 : 0,
    createdAt: new Date(created).toISOString(),
    startedAt: started ? new Date(created + 1000).toISOString() : null,
    finishedAt: started ? new Date(created + (status === 'Failed' ? 1 : 6) * MINUTE).toISOString() : null,
    error: null,
    notes: [],
    summary: null,
    zapSpiderScanId: null,
    zapActiveScanId: null,
  }
}

function summarise(job: ScanJobDto, findings: RawFinding[]): void {
  const count = (result: FindingVerification) => findings.filter((finding) => finding.verification === result).length
  const counted = findings.filter((finding) => !isLikelyFalsePositive(finding))
  const perCategory: Record<string, number> = {}
  for (const finding of counted) perCategory[finding.category] = (perCategory[finding.category] ?? 0) + 1

  job.notes = [
    'Demo data: this scan is an example and the website does not exist',
    `Findings stored: ${findings.length}`,
    `Re-tested every finding: ${count('Verified')} verified, ${count('LikelyFalsePositive')} likely false positive(s), ${count('NeedsReview')} need manual review`,
  ]
  job.summary = { total: counted.length, perCategory }
}
