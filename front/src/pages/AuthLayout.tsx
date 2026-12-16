import type { ReactNode } from 'react'
import { Lock, RefreshCcw, ShieldCheck } from 'lucide-react'
import { Link } from 'react-router-dom'
import { LogoMark, Wordmark } from '../components/Logo'

const categories = [
  'SQL Injection',
  'Cross-Site Scripting',
  'Path Traversal',
  'Security Headers',
  'Insecure Cookies',
  'Directory Listing',
  'Sensitive Files',
  'Authentication',
]

// Illustration only: a sample result, not live data.
const preview = [
  { label: 'High', count: 3, width: 'w-[30%]', bar: 'bg-red-500', text: 'text-red-400' },
  { label: 'Medium', count: 7, width: 'w-[62%]', bar: 'bg-amber-400', text: 'text-amber-400' },
  { label: 'Low', count: 12, width: 'w-[88%]', bar: 'bg-sky-400', text: 'text-sky-400' },
]

const promises = [
  { icon: ShieldCheck, text: 'Verified domains only' },
  { icon: Lock, text: 'Private to your account' },
  { icon: RefreshCcw, text: 'Rescan and track every fix' },
]

function BrandPanel() {
  return (
    <div className="relative hidden w-[55%] overflow-hidden bg-ink text-white lg:flex">
      {/* Glows, grid and a sweeping scan line. */}
      <div aria-hidden className="pointer-events-none absolute inset-0">
        <div className="absolute -left-32 -top-32 h-[28rem] w-[28rem] rounded-full bg-emerald-500/25 blur-3xl motion-safe:animate-glow-drift" />
        <div className="absolute -bottom-40 right-[-6rem] h-[30rem] w-[30rem] rounded-full bg-cyan-500/20 blur-3xl motion-safe:animate-glow-drift [animation-delay:-7s]" />
        <div
          className="absolute inset-0 opacity-[0.07]"
          style={{
            backgroundImage:
              'linear-gradient(to right, white 1px, transparent 1px), linear-gradient(to bottom, white 1px, transparent 1px)',
            backgroundSize: '44px 44px',
            maskImage: 'radial-gradient(ellipse at 40% 45%, black 30%, transparent 75%)',
          }}
        />
        <div className="absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-transparent via-emerald-400/10 to-transparent motion-safe:animate-scan-sweep">
          <div className="absolute inset-x-0 bottom-1/2 h-px bg-gradient-to-r from-transparent via-emerald-300/70 to-transparent" />
        </div>
      </div>

      <div className="relative flex w-full flex-col justify-between p-12 xl:p-14">
        <Link to="/login" className="flex w-fit items-center gap-3">
          <LogoMark tone="dark" className="h-11 w-11" />
          <span>
            <Wordmark tone="dark" className="block text-xl" />
            <span className="block text-xs text-gray-400">Web vulnerability scanner</span>
          </span>
        </Link>

        <div className="max-w-xl">
          <span className="inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-400/10 px-3 py-1 text-xs font-semibold text-emerald-300">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75 motion-safe:animate-ping" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
            </span>
            8 critical vulnerability categories
          </span>

          <h2 className="mt-5 text-4xl font-extrabold leading-[1.1] tracking-tight xl:text-5xl">
            Find the flaws
            <br />
            <span className="bg-gradient-to-r from-emerald-400 via-teal-300 to-cyan-400 bg-clip-text text-transparent">
              before attackers do.
            </span>
          </h2>
          <p className="mt-5 max-w-md text-[15px] leading-relaxed text-gray-400">
            Scan your websites in minutes, see every issue ranked by severity with clear steps to fix it, and
            rescan to prove it is gone.
          </p>

          {/* Sample scan card */}
          <div className="mt-9 max-w-md rounded-2xl border border-white/10 bg-white/[0.04] p-5 shadow-2xl shadow-emerald-950/40 backdrop-blur">
            <div className="flex items-center justify-between text-xs">
              <span className="font-mono text-gray-300">shop.example.com</span>
              <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-400">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 motion-safe:animate-pulse" /> Scanning
              </span>
            </div>
            <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/10">
              <div className="h-full w-3/4 rounded-full bg-gradient-to-r from-emerald-500 to-cyan-400 motion-safe:animate-progress" />
            </div>
            <div className="mt-4 space-y-2.5">
              {preview.map((row) => (
                <div key={row.label} className="grid grid-cols-[4.5rem_1fr_1.5rem] items-center gap-3 text-xs">
                  <span className="text-gray-400">{row.label}</span>
                  <span className="h-2 overflow-hidden rounded-full bg-white/5">
                    <span className={`block h-full rounded-full ${row.bar} ${row.width}`} />
                  </span>
                  <span className={`text-right font-semibold tabular-nums ${row.text}`}>{row.count}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-6 flex max-w-lg flex-wrap gap-2">
            {categories.map((item) => (
              <span
                key={item}
                className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-xs text-gray-300 transition hover:border-emerald-400/40 hover:text-white"
              >
                {item}
              </span>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-gray-400">
          {promises.map(({ icon: Icon, text }) => (
            <span key={text} className="inline-flex items-center gap-1.5">
              <Icon className="h-3.5 w-3.5 text-emerald-400" /> {text}
            </span>
          ))}
        </div>
      </div>
    </div>
  )
}

export default function AuthLayout({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string
  subtitle: string
  children: ReactNode
  footer?: ReactNode
}) {
  return (
    <div className="flex min-h-screen bg-slate-50">
      <BrandPanel />

      <div className="relative flex w-full items-center justify-center overflow-hidden px-4 py-10 lg:w-[45%]">
        <div aria-hidden className="pointer-events-none absolute inset-0">
          <div className="absolute -right-24 -top-24 h-72 w-72 rounded-full bg-emerald-400/15 blur-3xl" />
          <div className="absolute -bottom-24 -left-24 h-72 w-72 rounded-full bg-cyan-400/10 blur-3xl" />
        </div>

        <div className="relative w-full max-w-md">
          <div className="mb-6 flex items-center gap-2 lg:hidden">
            <LogoMark tone="light" className="h-8 w-8 dark:hidden" />
            <LogoMark tone="dark" className="hidden h-8 w-8 dark:block" />
            <Wordmark tone="light" className="text-lg dark:hidden" />
            <Wordmark tone="dark" className="hidden text-lg dark:inline" />
          </div>
          <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-surface p-6 shadow-xl shadow-slate-900/5 sm:p-8">
            <div aria-hidden className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-emerald-500 via-teal-400 to-cyan-400" />
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">{title}</h1>
            <p className="mb-6 mt-1 text-sm text-slate-500">{subtitle}</p>
            {children}
          </div>
          {footer && <div className="mt-5 text-center text-sm text-slate-500">{footer}</div>}
        </div>
      </div>
    </div>
  )
}
