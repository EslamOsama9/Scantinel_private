export type SeverityKey = 'high' | 'medium' | 'low' | 'info'

/** Highest first. Used for sorting, charts and legends. */
export const severityOrder: SeverityKey[] = ['high', 'medium', 'low', 'info']

/** Chart colors; they match the badge colors in format.ts (red / amber / sky / slate). */
export const severityMeta: Record<SeverityKey, { label: string; color: string; rank: number }> = {
  high: { label: 'High', color: '#ef4444', rank: 0 },
  medium: { label: 'Medium', color: '#f59e0b', rank: 1 },
  low: { label: 'Low', color: '#0ea5e9', rank: 2 },
  info: { label: 'Info', color: '#94a3b8', rank: 3 },
}

/** ZAP reports High / Medium / Low / Informational; demo data also uses "Info". */
export function severityKey(severity: string | null | undefined): SeverityKey {
  switch (severity?.toLowerCase()) {
    case 'critical':
    case 'high':
      return 'high'
    case 'medium':
      return 'medium'
    case 'low':
      return 'low'
    default:
      return 'info'
  }
}
