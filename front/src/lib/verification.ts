import type { FindingStatus, FindingVerification } from '../types'

export const verificationOrder: FindingVerification[] = ['Verified', 'NeedsReview', 'LikelyFalsePositive', 'NotChecked']

export const verificationMeta: Record<FindingVerification, { label: string; className: string; hint: string }> = {
  Verified: {
    label: 'Verified',
    className: 'bg-red-50 text-red-700 ring-1 ring-inset ring-red-200',
    hint: 'Tested again after the scan, and the problem showed up again.',
  },
  NeedsReview: {
    label: 'Needs review',
    className: 'bg-amber-50 text-amber-700 ring-1 ring-inset ring-amber-200',
    hint: 'The automatic re-test could not decide. Check it yourself.',
  },
  LikelyFalsePositive: {
    label: 'Likely false positive',
    className: 'bg-violet-50 text-violet-700 ring-1 ring-inset ring-violet-200',
    hint: 'Tested again twice, and the problem did not show up.',
  },
  NotChecked: {
    label: 'Not re-tested',
    className: 'bg-slate-100 text-slate-600 ring-1 ring-inset ring-slate-200',
    hint: 'Found by a scan that ran before automatic re-testing. Rescan the website to check it.',
  },
}

/**
 * Kept apart from the findings and left out of every count, unless the user decided the issue is
 * real. Same rule as FindingCounting in the API.
 */
export function isLikelyFalsePositive(finding: { verification: FindingVerification; status: FindingStatus }): boolean {
  return finding.verification === 'LikelyFalsePositive' && (finding.status === 'Open' || finding.status === 'FalsePositive')
}
