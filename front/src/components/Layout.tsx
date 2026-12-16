import { useQuery } from '@tanstack/react-query'
import {
  BookOpenText,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Globe,
  LayoutDashboard,
  ListChecks,
  LogOut,
  Menu,
  Moon,
  Plus,
  Radar,
  Sun,
  UserRound,
  X,
  type LucideIcon,
} from 'lucide-react'
import { Suspense, useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import { hostOf, isActiveStatus } from '../lib/format'
import { currentStageLabel } from '../lib/scanStages'
import { useTheme } from '../lib/theme'
import type { ScanHistoryDto } from '../types'
import { LogoMark, Wordmark } from './Logo'
import { Spinner } from './ui'

type NavItem = { to: string; label: string; icon: LucideIcon; end?: boolean; badge?: 'findings' }

const navigation: Array<{ section: string; items: NavItem[] }> = [
  { section: 'Overview', items: [{ to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true }] },
  {
    section: 'Security',
    items: [
      { to: '/targets', label: 'Websites', icon: Globe },
      { to: '/findings', label: 'Findings', icon: ListChecks, badge: 'findings' },
      { to: '/categories', label: 'Categories', icon: BookOpenText },
    ],
  },
  { section: 'Account', items: [{ to: '/profile', label: 'Profile', icon: UserRound }] },
]

const pageTitles: Array<[RegExp, string, string]> = [
  [/^\/scans\/new$/, 'Scans', 'New scan'],
  [/^\/scans\/\d+$/, 'Scans', 'Scan report'],
  [/^\/targets$/, 'Security', 'Websites'],
  [/^\/findings$/, 'Security', 'Findings'],
  [/^\/categories$/, 'Security', 'Categories'],
  [/^\/profile$/, 'Account', 'Profile'],
]

const COLLAPSED_KEY = 'gradproject.sidebarCollapsed'

function ThemeToggle({ className = '' }: { className?: string }) {
  const [theme, setTheme] = useTheme()
  const dark = theme === 'dark'
  return (
    <button
      type="button"
      onClick={() => setTheme(dark ? 'light' : 'dark')}
      className={className}
      aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
      title={dark ? 'Light mode' : 'Dark mode'}
    >
      {dark ? <Sun className="h-[18px] w-[18px]" /> : <Moon className="h-[18px] w-[18px]" />}
    </button>
  )
}

export default function Layout() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [mobileOpen, setMobileOpen] = useState(false)
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem(COLLAPSED_KEY) === '1')

  useEffect(() => setMobileOpen(false), [location.pathname])
  useEffect(() => localStorage.setItem(COLLAPSED_KEY, collapsed ? '1' : '0'), [collapsed])

  // Shared with the dashboard (same query key): powers the live-scan card and the findings badge.
  const history = useQuery({
    queryKey: ['history'],
    queryFn: async () => (await api.get<ScanHistoryDto[]>('/api/me/history')).data,
    refetchInterval: (query) =>
      (query.state.data as ScanHistoryDto[] | undefined)?.some((scan) => isActiveStatus(scan.status)) ? 5000 : 30000,
  })

  const scans = history.data ?? []
  const running = scans.find((scan) => isActiveStatus(scan.status))
  const findingTotal = scans.reduce((sum, scan) => sum + scan.findingCount, 0)

  const match = pageTitles.find(([pattern]) => pattern.test(location.pathname))
  const section = match?.[1] ?? 'Overview'
  const title = match?.[2] ?? 'Dashboard'
  const initials = (user?.displayName || user?.email || '?')
    .split(/\s+/)
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()

  const handleLogout = async () => {
    await logout()
    navigate('/login', { replace: true })
  }

  // On mobile the drawer is always full width; "collapsed" only applies from lg up.
  const mini = collapsed

  return (
    <div className="min-h-screen bg-slate-50">
      {mobileOpen && (
        <button
          type="button"
          aria-label="Close navigation"
          className="fixed inset-0 z-30 bg-black/50 backdrop-blur-[2px] lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-72 flex-col border-r border-ink-line bg-ink text-gray-300 transition-[transform,width] duration-200 lg:translate-x-0 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        } ${mini ? 'lg:w-[76px]' : 'lg:w-64'}`}
      >
        {/* Brand */}
        <div className={`flex h-16 shrink-0 items-center gap-3 px-4 ${mini ? 'lg:justify-center lg:px-0' : ''}`}>
          <Link to="/" className="flex min-w-0 items-center gap-3">
            <LogoMark tone="dark" className="h-9 w-9 shrink-0" />
            <span className={`min-w-0 ${mini ? 'lg:hidden' : ''}`}>
              <Wordmark tone="dark" className="block truncate text-[16px]" />
              <span className="block truncate text-[11px] text-gray-500">Vulnerability scanner</span>
            </span>
          </Link>
          <button
            type="button"
            className="ml-auto rounded-md p-1.5 text-gray-400 hover:bg-white/5 hover:text-white lg:hidden"
            onClick={() => setMobileOpen(false)}
            aria-label="Close menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Primary action */}
        <div className={`px-3 pb-2 pt-1 ${mini ? 'lg:px-3.5' : ''}`}>
          <Link
            to="/scans/new"
            title="New scan"
            className={`flex h-10 items-center justify-center gap-2 rounded-lg bg-emerald-500 text-sm font-semibold text-ink shadow-sm shadow-emerald-500/20 transition hover:bg-emerald-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300 ${
              mini ? 'lg:px-0' : ''
            }`}
          >
            <Plus className="h-4 w-4" strokeWidth={2.5} />
            <span className={mini ? 'lg:hidden' : ''}>New scan</span>
          </Link>
        </div>

        {/* Navigation */}
        <nav className="flex-1 overflow-y-auto px-3 py-3">
          {navigation.map(({ section: name, items }) => (
            <div key={name} className="mb-5">
              <p
                className={`px-3 pb-2 text-[11px] font-semibold uppercase tracking-wider text-gray-500 ${
                  mini ? 'lg:invisible lg:h-0 lg:pb-0' : ''
                }`}
              >
                {name}
              </p>
              <div className="space-y-0.5">
                {items.map(({ to, label, icon: Icon, end, badge }) => (
                  <NavLink
                    key={to}
                    to={to}
                    end={end}
                    title={label}
                    className={({ isActive }) =>
                      `group relative flex h-10 items-center gap-3 rounded-lg px-3 text-sm font-medium transition ${
                        mini ? 'lg:justify-center lg:px-0' : ''
                      } ${isActive ? 'bg-white/[0.07] text-white' : 'text-gray-400 hover:bg-white/[0.04] hover:text-gray-100'}`
                    }
                  >
                    {({ isActive }) => (
                      <>
                        {isActive && (
                          <span className="absolute inset-y-2 left-0 w-[3px] rounded-r-full bg-emerald-400" aria-hidden="true" />
                        )}
                        <Icon className={`h-[18px] w-[18px] shrink-0 ${isActive ? 'text-emerald-400' : 'text-gray-500 group-hover:text-gray-300'}`} />
                        <span className={`flex-1 truncate ${mini ? 'lg:hidden' : ''}`}>{label}</span>
                        {badge === 'findings' && findingTotal > 0 && (
                          <span
                            className={`rounded-full bg-white/10 px-2 py-0.5 text-[11px] font-semibold tabular-nums text-gray-300 ${
                              mini ? 'lg:hidden' : ''
                            }`}
                          >
                            {findingTotal}
                          </span>
                        )}
                      </>
                    )}
                  </NavLink>
                ))}
              </div>
            </div>
          ))}
        </nav>

        {/* Live scan */}
        {running && (
          <Link
            to={`/scans/${running.scanId}`}
            title={`Scan running: ${running.targetUrl}`}
            className={`mx-3 mb-3 block rounded-xl border border-sky-400/20 bg-sky-400/[0.06] p-3 transition hover:border-sky-400/40 ${
              mini ? 'lg:mx-3.5 lg:flex lg:justify-center lg:p-2.5' : ''
            }`}
          >
            <div className={`flex items-center gap-2 ${mini ? 'lg:hidden' : ''}`}>
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-sky-400 opacity-75" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-sky-400" />
              </span>
              <span className="text-xs font-semibold text-sky-300">{running.status === 'Pending' ? 'Scan queued' : 'Scan running'}</span>
              <span className="ml-auto text-[11px] tabular-nums text-gray-400">{running.progress}%</span>
            </div>
            <p className={`mt-1.5 truncate text-xs text-gray-300 ${mini ? 'lg:hidden' : ''}`}>{hostOf(running.targetUrl)}</p>
            <p className={`text-[11px] text-gray-500 ${mini ? 'lg:hidden' : ''}`}>{currentStageLabel(running.status)}</p>
            <div className={`mt-2 h-1 overflow-hidden rounded-full bg-white/10 ${mini ? 'lg:hidden' : ''}`}>
              <div className="h-full rounded-full bg-sky-400 transition-all duration-500" style={{ width: `${running.progress}%` }} />
            </div>
            <Radar className={`hidden h-5 w-5 animate-pulse text-sky-400 ${mini ? 'lg:block' : ''}`} />
          </Link>
        )}

        {/* User */}
        <div className={`border-t border-ink-line p-3 ${mini ? 'lg:px-2' : ''}`}>
          <div className={`flex items-center gap-3 rounded-lg p-1.5 ${mini ? 'lg:flex-col lg:gap-2' : ''}`}>
            <Link to="/profile" title="Profile" className="flex min-w-0 flex-1 items-center gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-linear-to-br from-emerald-400 to-teal-600 text-xs font-bold text-white">
                {initials}
              </span>
              <span className={`min-w-0 ${mini ? 'lg:hidden' : ''}`}>
                <span className="block truncate text-sm font-medium text-white">{user?.displayName || 'Account'}</span>
                <span className="block truncate text-[11px] text-gray-500">{user?.email}</span>
              </span>
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="rounded-md p-2 text-gray-500 transition hover:bg-red-500/10 hover:text-red-400"
              title="Log out"
              aria-label="Log out"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
          <button
            type="button"
            onClick={() => setCollapsed((value) => !value)}
            className="mt-1 hidden w-full items-center justify-center gap-2 rounded-lg py-2 text-xs font-medium text-gray-500 transition hover:bg-white/[0.04] hover:text-gray-300 lg:flex"
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? <ChevronsRight className="h-4 w-4" /> : <><ChevronsLeft className="h-4 w-4" /> Collapse</>}
          </button>
        </div>
      </aside>

      <div className={`transition-[padding] duration-200 ${mini ? 'lg:pl-[76px]' : 'lg:pl-64'}`}>
        <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-slate-200 bg-surface/85 px-4 backdrop-blur-md sm:px-6 lg:px-8">
          <button
            type="button"
            className="btn-ghost lg:hidden"
            onClick={() => setMobileOpen(true)}
            aria-label="Open menu"
          >
            <Menu className="h-5 w-5" />
          </button>
          <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-1.5 text-sm">
            <span className="hidden text-slate-400 sm:inline">{section}</span>
            <ChevronRight className="hidden h-3.5 w-3.5 text-slate-300 sm:inline" />
            <span className="truncate font-semibold text-slate-900">{title}</span>
          </nav>
          <div className="ml-auto flex items-center gap-1">
            <ThemeToggle className="btn-ghost" />
          </div>
        </header>

        <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <Suspense fallback={<Spinner />}>
            <Outlet />
          </Suspense>
        </main>
      </div>
    </div>
  )
}
