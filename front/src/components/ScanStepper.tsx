import { Check, CircleSlash, LoaderCircle, X } from 'lucide-react'
import { scanStages, stageStates, type StageState } from '../lib/scanStages'
import type { ScanStatus } from '../types'

const circle: Record<StageState, string> = {
  done: 'bg-emerald-500 text-white ring-emerald-500',
  current: 'bg-sky-50 text-sky-600 ring-sky-500',
  failed: 'bg-red-50 text-red-600 ring-red-500',
  stopped: 'bg-slate-100 text-slate-500 ring-slate-400',
  pending: 'bg-surface text-slate-400 ring-slate-300',
}

const label: Record<StageState, string> = {
  done: 'text-slate-700',
  current: 'font-semibold text-sky-700',
  failed: 'font-semibold text-red-700',
  stopped: 'font-semibold text-slate-600',
  pending: 'text-slate-400',
}

function StageIcon({ state, index }: { state: StageState; index: number }) {
  switch (state) {
    case 'done':
      return <Check className="h-3.5 w-3.5" strokeWidth={3} />
    case 'current':
      return <LoaderCircle className="h-3.5 w-3.5 animate-spin" strokeWidth={2.5} />
    case 'failed':
      return <X className="h-3.5 w-3.5" strokeWidth={3} />
    case 'stopped':
      return <CircleSlash className="h-3.5 w-3.5" strokeWidth={2.5} />
    default:
      return <span className="text-[11px] font-semibold">{index + 1}</span>
  }
}

/** Horizontal pipeline of the scan stages run by the backend (Configure → … → Custom checks). */
export default function ScanStepper({
  status,
  progress,
  compact = false,
}: {
  status: ScanStatus | string
  progress: number
  compact?: boolean
}) {
  const states = stageStates(status, progress)

  return (
    <ol className="flex w-full items-start" aria-label="Scan progress">
      {scanStages.map((stage, index) => {
        const state = states[index]
        const last = index === scanStages.length - 1
        return (
          <li key={stage.status} className="relative flex flex-1 flex-col items-center text-center">
            {!last && (
              <span
                className={`absolute left-1/2 top-3.5 h-0.5 w-full ${state === 'done' ? 'bg-emerald-500' : 'bg-slate-200'}`}
                aria-hidden="true"
              />
            )}
            <span
              className={`relative z-10 flex h-7 w-7 items-center justify-center rounded-full ring-2 ${circle[state]} ${state === 'current' ? 'shadow-[0_0_0_4px_rgb(14_165_233/0.15)]' : ''}`}
            >
              <StageIcon state={state} index={index} />
            </span>
            <span
              className={`mt-2 px-1 text-[11px] leading-tight ${label[state]} ${compact && state !== 'current' ? 'hidden sm:block' : ''}`}
            >
              {stage.label}
            </span>
            <span className="sr-only">{state}</span>
          </li>
        )
      })}
    </ol>
  )
}
