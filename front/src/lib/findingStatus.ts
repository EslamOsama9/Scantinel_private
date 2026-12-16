import type { FindingStatus } from '../types'

export const findingStatusOrder: FindingStatus[] = ['Open', 'Confirmed', 'FalsePositive', 'AcceptedRisk', 'Fixed']

export const findingStatusMeta: Record<FindingStatus, { label: string; className: string; hint: string }> = {
  Open: {
    label: 'Open',
    className: 'bg-slate-100 text-slate-700 ring-1 ring-inset ring-slate-200',
    hint: 'Not reviewed yet.',
  },
  Confirmed: {
    label: 'Confirmed',
    className: 'bg-red-50 text-red-700 ring-1 ring-inset ring-red-200',
    hint: 'Real issue that needs a fix.',
  },
  FalsePositive: {
    label: 'False positive',
    className: 'bg-violet-50 text-violet-700 ring-1 ring-inset ring-violet-200',
    hint: 'Not a real issue. Ignored in open counts.',
  },
  AcceptedRisk: {
    label: 'Accepted risk',
    className: 'bg-amber-50 text-amber-700 ring-1 ring-inset ring-amber-200',
    hint: 'Known and accepted for now. Ignored in open counts.',
  },
  Fixed: {
    label: 'Fixed',
    className: 'bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-200',
    hint: 'Fixed. A later scan confirms it if the finding is gone.',
  },
}

/** Open and Confirmed findings still need work. */
export function isOpenIssue(status: FindingStatus): boolean {
  return status === 'Open' || status === 'Confirmed'
}

/** Groups scans of the same website the way the API does: verified website id, else the exact URL. */
export function websiteKey(scan: { targetId: number | null; targetUrl: string }): string {
  return scan.targetId != null ? `t:${scan.targetId}` : `u:${scan.targetUrl}`
}
