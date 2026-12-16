import type { ScanStatus } from '../types'

/** Scan pipeline as run by the backend orchestrator, with the progress value each stage starts at. */
export const scanStages: Array<{ status: ScanStatus; label: string; startsAt: number }> = [
  { status: 'Configuring', label: 'Configure', startsAt: 2 },
  { status: 'Spidering', label: 'Spider', startsAt: 10 },
  { status: 'ActiveScanning', label: 'Active scan', startsAt: 40 },
  { status: 'WaitingPassive', label: 'Passive scan', startsAt: 90 },
  { status: 'CollectingFindings', label: 'Collect findings', startsAt: 93 },
  { status: 'CustomChecks', label: 'Custom checks', startsAt: 96 },
  { status: 'Verifying', label: 'Re-test', startsAt: 97 },
]

export type StageState = 'done' | 'current' | 'failed' | 'stopped' | 'pending'

/**
 * State of every stage for a scan. Failed/Cancelled scans do not record the stage they stopped in,
 * so it is inferred from the progress value (each stage starts at a known progress).
 */
export function stageStates(status: ScanStatus | string, progress: number): StageState[] {
  if (status === 'Completed') return scanStages.map(() => 'done')
  if (status === 'Pending') return scanStages.map(() => 'pending')

  let current = scanStages.findIndex((stage) => stage.status === status)
  const terminal = status === 'Failed' || status === 'Cancelled'
  if (terminal) {
    current = 0
    scanStages.forEach((stage, index) => {
      if (progress >= stage.startsAt) current = index
    })
  }

  return scanStages.map((_, index) => {
    if (index < current) return 'done'
    if (index > current) return 'pending'
    if (status === 'Failed') return 'failed'
    if (status === 'Cancelled') return 'stopped'
    return 'current'
  })
}

export function currentStageLabel(status: ScanStatus | string): string {
  if (status === 'Pending') return 'Queued'
  return scanStages.find((stage) => stage.status === status)?.label ?? status
}
