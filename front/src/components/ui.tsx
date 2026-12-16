import { AlertCircle, CheckCircle2, Info, LoaderCircle, type LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { severityBadgeClass, statusBadgeClass, statusLabel } from '../lib/format'

export function Spinner({ label = 'Loading…' }: { label?: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-16 text-slate-500">
      <LoaderCircle className="h-7 w-7 animate-spin text-emerald-600" />
      <span className="text-sm">{label}</span>
    </div>
  )
}

type AlertVariant = 'error' | 'success' | 'info'

const alertStyles: Record<AlertVariant, string> = {
  error: 'border-red-200 bg-red-50 text-red-800',
  success: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  info: 'border-sky-200 bg-sky-50 text-sky-800',
}

const alertIcons: Record<AlertVariant, typeof AlertCircle> = {
  error: AlertCircle,
  success: CheckCircle2,
  info: Info,
}

export function Alert({
  variant = 'info',
  children,
}: {
  variant?: AlertVariant
  children: ReactNode
}) {
  const Icon = alertIcons[variant]
  return (
    <div className={`flex gap-3 rounded-lg border px-4 py-3 text-sm ${alertStyles[variant]}`} role="alert">
      <Icon className="mt-0.5 h-4 w-4 shrink-0" />
      <div className="space-y-1">{children}</div>
    </div>
  )
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string
  description: string
  action?: ReactNode
}) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
      <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-400">
        <Info className="h-6 w-6" />
      </div>
      <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
      <p className="mt-1 max-w-sm text-sm text-slate-500">{description}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string
  description?: string
  actions?: ReactNode
}) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">{title}</h1>
        {description && <p className="mt-1 break-words text-sm text-slate-500">{description}</p>}
      </div>
      {/* Wraps onto more lines instead of overflowing when a page has many actions. */}
      {actions && <div className="flex flex-wrap items-center gap-2 sm:justify-end">{actions}</div>}
    </div>
  )
}

export function StatusBadge({ status }: { status: string }) {
  return <span className={`badge ${statusBadgeClass(status)}`}>{statusLabel(status)}</span>
}

export function SeverityBadge({ severity }: { severity: string | null | undefined }) {
  return <span className={`badge capitalize ${severityBadgeClass(severity)}`}>{severity ?? 'Unknown'}</span>
}

/** Placeholder block shown while data loads. */
export function Skeleton({ className = '' }: { className?: string }) {
  return <div className={`animate-pulse rounded-md bg-slate-200/80 ${className}`} aria-hidden="true" />
}

/** Skeleton rows for a table/list card. */
export function SkeletonRows({ rows = 5 }: { rows?: number }) {
  return (
    <div className="space-y-3 p-5" role="status" aria-label="Loading">
      {Array.from({ length: rows }, (_, index) => (
        <div key={index} className="flex items-center gap-4">
          <Skeleton className="h-6 w-16 rounded-full" />
          <Skeleton className="h-4 flex-1" />
          <Skeleton className="hidden h-4 w-28 sm:block" />
          <Skeleton className="hidden h-4 w-20 md:block" />
        </div>
      ))}
    </div>
  )
}

export function StatCard({
  label,
  value,
  icon: Icon,
  tone,
  hint,
  loading,
}: {
  label: string
  value: ReactNode
  icon: LucideIcon
  tone: string
  hint?: ReactNode
  loading?: boolean
}) {
  return (
    <div className="card p-5">
      <div className="flex items-start justify-between gap-3">
        <span className="text-sm font-medium text-slate-500">{label}</span>
        <span className={`flex h-9 w-9 items-center justify-center rounded-lg ${tone}`}>
          <Icon className="h-[18px] w-[18px]" />
        </span>
      </div>
      {loading ? (
        <>
          <Skeleton className="mt-2 h-8 w-16" />
          <Skeleton className="mt-2 h-3 w-24" />
        </>
      ) : (
        <>
          <div className="mt-1 text-3xl font-bold tracking-tight text-slate-900 tabular-nums">{value}</div>
          {hint && <div className="mt-1 text-xs text-slate-500">{hint}</div>}
        </>
      )}
    </div>
  )
}

export function ProgressBar({ value }: { value: number }) {
  const clamped = Math.max(0, Math.min(100, value))
  return (
    <div className="flex items-center gap-2">
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
        <div
          className={`h-full rounded-full transition-all duration-500 ${clamped === 100 ? 'bg-emerald-500' : 'bg-sky-500'}`}
          style={{ width: `${clamped}%` }}
        />
      </div>
      <span className="w-9 shrink-0 text-right text-xs font-medium text-slate-500">{clamped}%</span>
    </div>
  )
}
