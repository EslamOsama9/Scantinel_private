import { X } from 'lucide-react'
import { useEffect, useRef, type ReactNode } from 'react'

/** Right-side slide-over panel. Closes on Escape or backdrop click. */
export default function Drawer({
  open,
  onClose,
  title,
  subtitle,
  actions,
  children,
}: {
  open: boolean
  onClose: () => void
  title: ReactNode
  subtitle?: ReactNode
  actions?: ReactNode
  children: ReactNode
}) {
  const panel = useRef<HTMLDivElement>(null)
  // Keep the latest callback without re-running the open/close effect on every render.
  const closeRef = useRef(onClose)
  closeRef.current = onClose

  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && closeRef.current()
    document.addEventListener('keydown', onKey)
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    panel.current?.focus()
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = previousOverflow
    }
  }, [open])

  if (!open) return null

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true">
      <button type="button" className="absolute inset-0 bg-black/40 backdrop-blur-[2px]" onClick={onClose} aria-label="Close panel" />
      <div
        ref={panel}
        tabIndex={-1}
        className="relative flex h-full w-full max-w-3xl flex-col bg-slate-50 shadow-2xl outline-none animate-drawer-in"
      >
        <header className="flex items-start gap-3 border-b border-slate-200 bg-surface px-5 py-4">
          <div className="min-w-0 flex-1">
            <div className="truncate text-base font-semibold text-slate-900">{title}</div>
            {subtitle && <div className="mt-0.5 text-xs text-slate-500">{subtitle}</div>}
          </div>
          {actions}
          <button type="button" className="btn-ghost" onClick={onClose} aria-label="Close">
            <X className="h-5 w-5" />
          </button>
        </header>
        <div className="flex-1 overflow-y-auto p-5">{children}</div>
      </div>
    </div>
  )
}
