/**
 * Scantinel brand: a shield with a watchful eye crossed by a scan line.
 * `tone` is the background the mark sits on, so the eye stays readable.
 */
type Tone = 'dark' | 'light'

const palette: Record<Tone, { shield: string; eye: string; glint: string }> = {
  dark: { shield: '#10b981', eye: '#eef2f7', glint: '#eef2f7' },
  light: { shield: '#059669', eye: '#0f172a', glint: '#ffffff' },
}

export function LogoMark({ tone = 'dark', className = 'h-9 w-9', title = 'Scantinel' }: { tone?: Tone; className?: string; title?: string }) {
  const { shield, eye, glint } = palette[tone]
  return (
    <svg viewBox="0 0 64 64" className={className} role="img" aria-label={title}>
      <path
        d="M32 4 54 12v18c0 14-10 24-22 30C20 54 10 44 10 30V12Z"
        fill={shield}
        fillOpacity={tone === 'dark' ? 0.14 : 0.1}
        stroke={shield}
        strokeWidth={3.5}
        strokeLinejoin="round"
      />
      <path d="M17 32q15-14 30 0-15 14-30 0Z" fill="none" stroke={eye} strokeWidth={3} strokeLinejoin="round" />
      <circle cx={32} cy={32} r={5.5} fill={shield} />
      <circle cx={34} cy={30} r={1.6} fill={glint} />
      <path d="M6 32h7M51 32h7" stroke={shield} strokeWidth={3} strokeLinecap="round" />
    </svg>
  )
}

/** "Scan" in the text color, "tinel" in the brand green. */
export function Wordmark({ tone = 'dark', className = '' }: { tone?: Tone; className?: string }) {
  return (
    <span className={`font-semibold tracking-tight ${tone === 'dark' ? 'text-white' : 'text-slate-900'} ${className}`}>
      Scan<span className={tone === 'dark' ? 'text-emerald-400' : 'text-emerald-600'}>tinel</span>
    </span>
  )
}
