import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { useTheme } from '../lib/theme'
import { severityMeta, severityOrder, type SeverityKey } from '../lib/severity'

/** Recharts draws SVG attributes, which cannot read CSS variables, so chart chrome is picked per theme. */
function useChartColors() {
  const [theme] = useTheme()
  return theme === 'dark'
    ? { grid: '#222c3c', tick: '#8b99ae', surface: '#101725', text: '#eef2f7', bar: '#34d399', cursor: 'rgba(255,255,255,0.04)' }
    : { grid: '#e2e8f0', tick: '#64748b', surface: '#ffffff', text: '#0f172a', bar: '#10b981', cursor: 'rgba(15,23,42,0.04)' }
}

function ChartTooltip({ active, payload, label, unit }: {
  active?: boolean
  payload?: Array<{ value: number; name?: string; payload?: { fullLabel?: string } }>
  label?: string
  unit: string
}) {
  if (!active || !payload?.length) return null
  const item = payload[0]
  return (
    <div className="rounded-lg border border-slate-200 bg-surface px-3 py-2 text-xs shadow-lg">
      <div className="font-medium text-slate-900">{item.payload?.fullLabel ?? label ?? item.name}</div>
      <div className="mt-0.5 text-slate-500">
        <span className="font-semibold tabular-nums text-slate-800">{item.value}</span> {unit}
      </div>
    </div>
  )
}

export function SeverityDonut({ counts }: { counts: Record<SeverityKey, number> }) {
  const colors = useChartColors()
  const total = severityOrder.reduce((sum, key) => sum + counts[key], 0)
  const data = severityOrder.map((key) => ({ key, name: severityMeta[key].label, value: counts[key] }))

  return (
    <div className="flex flex-col items-center gap-5 sm:flex-row lg:flex-col xl:flex-row">
      <div className="relative h-44 w-44 shrink-0">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={total ? data : [{ key: 'none', name: 'None', value: 1 }]}
              dataKey="value"
              innerRadius="68%"
              outerRadius="100%"
              paddingAngle={total ? 2 : 0}
              stroke={colors.surface}
              strokeWidth={2}
              isAnimationActive={false}
            >
              {(total ? data : [{ key: 'none' }]).map((entry) => (
                <Cell key={entry.key} fill={entry.key === 'none' ? colors.grid : severityMeta[entry.key as SeverityKey].color} />
              ))}
            </Pie>
            {total > 0 && <Tooltip content={<ChartTooltip unit="findings" />} />}
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-2xl font-bold tabular-nums text-slate-900">{total}</span>
          <span className="text-[11px] text-slate-500">findings</span>
        </div>
      </div>

      <ul className="grid w-full grid-cols-2 gap-2 sm:grid-cols-1 lg:grid-cols-2 xl:grid-cols-1">
        {severityOrder.map((key) => {
          const share = total ? Math.round((counts[key] / total) * 100) : 0
          return (
            <li key={key} className="flex items-center gap-2.5 text-sm">
              <span className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ background: severityMeta[key].color }} />
              <span className="text-slate-600">{severityMeta[key].label}</span>
              <span className="ml-auto font-semibold tabular-nums text-slate-900">{counts[key]}</span>
              <span className="w-9 text-right text-xs tabular-nums text-slate-400">{share}%</span>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

export function CategoryBars({ data }: { data: Array<{ label: string; fullLabel: string; value: number }> }) {
  const colors = useChartColors()
  return (
    <div className="h-72">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ top: 0, right: 16, bottom: 0, left: 0 }} barCategoryGap={6}>
          <CartesianGrid horizontal={false} stroke={colors.grid} />
          <XAxis type="number" allowDecimals={false} tick={{ fill: colors.tick, fontSize: 11 }} axisLine={false} tickLine={false} />
          <YAxis
            type="category"
            dataKey="label"
            width={140}
            tick={{ fill: colors.tick, fontSize: 12 }}
            axisLine={false}
            tickLine={false}
            interval={0}
          />
          <Tooltip cursor={{ fill: colors.cursor }} content={<ChartTooltip unit="findings" />} />
          <Bar dataKey="value" fill={colors.bar} radius={[0, 4, 4, 0]} maxBarSize={16} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}

export function FindingsTrend({ data }: { data: Array<{ label: string; value: number }> }) {
  const colors = useChartColors()
  return (
    <div className="h-72">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -20 }}>
          <defs>
            <linearGradient id="trendFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={colors.bar} stopOpacity={0.25} />
              <stop offset="100%" stopColor={colors.bar} stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} stroke={colors.grid} />
          <XAxis dataKey="label" tick={{ fill: colors.tick, fontSize: 11 }} axisLine={false} tickLine={false} />
          <YAxis allowDecimals={false} tick={{ fill: colors.tick, fontSize: 11 }} axisLine={false} tickLine={false} />
          <Tooltip content={<ChartTooltip unit="findings" />} />
          <Area
            type="monotone"
            dataKey="value"
            stroke={colors.bar}
            strokeWidth={2}
            fill="url(#trendFill)"
            dot={{ r: 3, fill: colors.bar, stroke: colors.surface, strokeWidth: 2 }}
            activeDot={{ r: 5 }}
            isAnimationActive={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  )
}
