import type { CategoryInfo } from '../types'

/** The 8 in-scope categories and the OWASP ZAP rules / custom checks planned for each. */
export const demoCategories: CategoryInfo[] = [
  {
    category: 'SqlInjection',
    rules: [
      { pluginId: 40018, name: 'SQL Injection', kind: 'active', addonStatus: 'release' },
      { pluginId: 40019, name: 'SQL Injection - MySQL (Time Based)', kind: 'active', addonStatus: 'release' },
      { pluginId: 40020, name: 'SQL Injection - Hypersonic (Time Based)', kind: 'active', addonStatus: 'release' },
      { pluginId: 40021, name: 'SQL Injection - Oracle (Time Based)', kind: 'active', addonStatus: 'release' },
      { pluginId: 40022, name: 'SQL Injection - PostgreSQL (Time Based)', kind: 'active', addonStatus: 'release' },
      { pluginId: 40027, name: 'SQL Injection - MsSQL (Time Based)', kind: 'active', addonStatus: 'release' },
    ],
    customChecks: [],
  },
  {
    category: 'CrossSiteScripting',
    rules: [
      { pluginId: 40012, name: 'Cross Site Scripting (Reflected)', kind: 'active', addonStatus: 'release' },
      { pluginId: 40014, name: 'Cross Site Scripting (Persistent)', kind: 'active', addonStatus: 'release' },
      { pluginId: 40016, name: 'Cross Site Scripting (Persistent) - Prime', kind: 'active', addonStatus: 'release' },
      { pluginId: 40017, name: 'Cross Site Scripting (Persistent) - Spider', kind: 'active', addonStatus: 'release' },
    ],
    customChecks: [],
  },
  {
    category: 'PathTraversal',
    rules: [
      { pluginId: 6, name: 'Path Traversal', kind: 'active', addonStatus: 'release' },
    ],
    customChecks: [],
  },
  {
    category: 'SecurityHeadersMisconfiguration',
    rules: [
      { pluginId: 10020, name: 'Anti-clickjacking Header', kind: 'passive', addonStatus: 'release' },
      { pluginId: 10021, name: 'X-Content-Type-Options Header Missing', kind: 'passive', addonStatus: 'release' },
      { pluginId: 10035, name: 'Strict-Transport-Security Header', kind: 'passive', addonStatus: 'release' },
      { pluginId: 10038, name: 'Content Security Policy (CSP) Header Not Set', kind: 'passive', addonStatus: 'release' },
      { pluginId: 10055, name: 'CSP (Content Security Policy)', kind: 'passive', addonStatus: 'release' },
      { pluginId: 10098, name: 'Cross Domain Misconfiguration (CORS)', kind: 'passive', addonStatus: 'release' },
      { pluginId: 10063, name: 'Permissions Policy Header Not Set', kind: 'passive', addonStatus: 'beta' },
    ],
    customChecks: [],
  },
  {
    category: 'InsecureCookieConfiguration',
    rules: [
      { pluginId: 10010, name: 'Cookie No HttpOnly Flag', kind: 'passive', addonStatus: 'release' },
      { pluginId: 10011, name: 'Cookie Without Secure Flag', kind: 'passive', addonStatus: 'release' },
      { pluginId: 10054, name: 'Cookie Without SameSite Attribute', kind: 'passive', addonStatus: 'release' },
      { pluginId: 90033, name: 'Cookie Loosely Scoped', kind: 'passive', addonStatus: 'release' },
    ],
    customChecks: [],
  },
  {
    category: 'DirectoryListing',
    rules: [
      { pluginId: 0, name: 'Directory Browsing', kind: 'active', addonStatus: 'release' },
      { pluginId: 10033, name: 'Directory Browsing (passive)', kind: 'passive', addonStatus: 'release' },
    ],
    customChecks: [],
  },
  {
    category: 'SensitiveFileExposure',
    rules: [
      { pluginId: 40035, name: 'Hidden File Finder', kind: 'active', addonStatus: 'release' },
      { pluginId: 40034, name: '.env Information Leak', kind: 'active', addonStatus: 'release' },
      { pluginId: 40032, name: '.htaccess Information Leak', kind: 'active', addonStatus: 'release' },
      { pluginId: 40028, name: 'ELMAH Information Leak', kind: 'active', addonStatus: 'release' },
      { pluginId: 40029, name: 'Trace.axd Information Leak', kind: 'active', addonStatus: 'release' },
      { pluginId: 10045, name: 'Source Code Disclosure - /WEB-INF Folder', kind: 'active', addonStatus: 'release' },
      { pluginId: 10095, name: 'Backup File Disclosure', kind: 'active', addonStatus: 'beta' },
      { pluginId: 41, name: 'Source Code Disclosure - Git', kind: 'active', addonStatus: 'beta' },
      { pluginId: 42, name: 'Source Code Disclosure - SVN', kind: 'active', addonStatus: 'beta' },
      { pluginId: 43, name: 'Source Code Disclosure - File Inclusion', kind: 'active', addonStatus: 'beta' },
      { pluginId: 10099, name: 'Source Code Disclosure', kind: 'passive', addonStatus: 'beta' },
    ],
    customChecks: ['Project-specific sensitive paths (via rule 40035)'],
  },
  {
    category: 'AuthenticationMisconfiguration',
    rules: [
      { pluginId: 10105, name: 'Insecure Authentication (Basic/Digest over HTTP)', kind: 'passive', addonStatus: 'release' },
      { pluginId: 3, name: 'Session ID in URL Rewrite', kind: 'passive', addonStatus: 'release' },
      { pluginId: 40013, name: 'Session Fixation', kind: 'active', addonStatus: 'beta' },
      { pluginId: 40023, name: 'Username Enumeration', kind: 'active', addonStatus: 'beta' },
    ],
    customChecks: ['CUSTOM-AUTH-LOGIN-OVER-HTTP', 'CUSTOM-AUTH-FORM-POSTS-OVER-HTTP'],
  },
]
