import { useMutation, useQueryClient } from '@tanstack/react-query'
import { FileText, Globe, KeyRound, LoaderCircle, RefreshCw, ShieldCheck, ShieldQuestion } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { api, errorMessage } from '../lib/api'
import { timeAgo } from '../lib/format'
import { targetStatusMeta, targetsKey } from '../lib/targets'
import type { TargetDto, TargetStatus, TargetVerificationMethod } from '../types'
import CopyButton from './CopyButton'
import { Alert } from './ui'

export function TargetStatusBadge({ status }: { status: TargetStatus }) {
  const meta = targetStatusMeta[status]
  return (
    <span className={`badge ${meta.className}`} title={meta.hint}>
      {status === 'Pending' ? <ShieldQuestion className="h-3.5 w-3.5" /> : <ShieldCheck className="h-3.5 w-3.5" />}
      {meta.label}
    </span>
  )
}

function CodeLine({ value, label }: { value: string; label: string }) {
  return (
    <div className="flex items-stretch gap-2">
      <code className="min-w-0 flex-1 break-all rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-[13px] text-slate-800">
        {value}
      </code>
      <CopyButton value={value} label={`Copy ${label}`} className="btn-secondary px-3" />
    </div>
  )
}

function Step({ n, children }: { n: number; children: React.ReactNode }) {
  return (
    <li className="flex gap-3">
      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-semibold text-slate-600">
        {n}
      </span>
      <div className="min-w-0 flex-1 space-y-2 pt-0.5 text-sm text-slate-700">{children}</div>
    </li>
  )
}

const fileExamples: Array<[string, string]> = [
  ['ASP.NET Core', 'wwwroot/.well-known/scantinel.txt  +  app.UseStaticFiles();'],
  ['React / Vite', 'public/.well-known/scantinel.txt'],
  ['Static HTML / PHP', '.well-known/scantinel.txt  (next to index.html)'],
]

/** Instructions, code and "Verify" button for a website that is not verified yet. */
export function TargetVerificationCard({ target, onVerified }: { target: TargetDto; onVerified?: (target: TargetDto) => void }) {
  const queryClient = useQueryClient()
  const isIp = /^[\d.]+$|:/.test(target.host)
  const [method, setMethod] = useState<TargetVerificationMethod>('File')

  const verify = useMutation({
    mutationFn: async (chosen: TargetVerificationMethod) =>
      (await api.post<TargetDto>(`/api/targets/${target.id}/verify`, { method: chosen })).data,
    onSuccess: (verified) => {
      toast.success(`${verified.host} verified`, { description: 'You can scan it now.' })
      onVerified?.(verified)
    },
    // The API stores the reason of a failed check, so refresh either way.
    onSettled: () => queryClient.invalidateQueries({ queryKey: targetsKey }),
  })

  const regenerate = useMutation({
    mutationFn: async () => (await api.post<TargetDto>(`/api/targets/${target.id}/regenerate-code`)).data,
    onSuccess: () => {
      verify.reset()
      toast.success('New code generated', { description: 'Put the new code on your site. The old one no longer works.' })
      return queryClient.invalidateQueries({ queryKey: targetsKey })
    },
    onError: (error) => toast.error('Could not generate a new code', { description: errorMessage(error) }),
  })

  const askRegenerate = () => {
    if (window.confirm('Generate a new code? The current code stops working, so you will need to update the file or DNS record.')) {
      regenerate.mutate()
    }
  }

  const failure = verify.isError ? errorMessage(verify.error) : target.lastCheckError

  const tabs: Array<{ key: TargetVerificationMethod; label: string; icon: typeof FileText }> = [
    { key: 'File', label: 'File', icon: FileText },
    { key: 'Dns', label: 'DNS record', icon: Globe },
  ]

  return (
    <div className="space-y-4">
      <div role="tablist" className="flex gap-1 border-b border-slate-200">
        {tabs.map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={method === key}
            onClick={() => {
              setMethod(key)
              verify.reset()
            }}
            className={`-mb-px flex items-center gap-1.5 border-b-2 px-3 py-2 text-sm font-medium transition ${
              method === key ? 'border-brand text-slate-900' : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Icon className="h-4 w-4" /> {label}
          </button>
        ))}
      </div>

      {method === 'File' ? (
        <ol className="space-y-4">
          <Step n={1}>
            <p>Create a text file on your website so it opens at this address:</p>
            <CodeLine value={target.fileUrl} label="file URL" />
          </Step>
          <Step n={2}>
            <p>Put this code inside it (one line, nothing else is needed):</p>
            <CodeLine value={target.verificationToken} label="code" />
          </Step>
          <Step n={3}>
            <p>Deploy your site, open the address above to check it shows the code, then verify.</p>
            <details className="group rounded-lg border border-slate-200 text-xs">
              <summary className="cursor-pointer select-none px-3 py-2 font-medium text-slate-600">Where does the file go?</summary>
              <ul className="space-y-1.5 border-t border-slate-200 px-3 py-2">
                {fileExamples.map(([stack, path]) => (
                  <li key={stack} className="flex flex-col gap-0.5 sm:flex-row sm:gap-3">
                    <span className="w-32 shrink-0 font-medium text-slate-700">{stack}</span>
                    <code className="font-mono text-slate-600">{path}</code>
                  </li>
                ))}
              </ul>
            </details>
          </Step>
        </ol>
      ) : isIp ? (
        <Alert variant="info">DNS verification needs a domain name. For an IP address, use the File method.</Alert>
      ) : (
        <ol className="space-y-4">
          <Step n={1}>
            <p>In your domain provider&apos;s DNS settings (GoDaddy, Namecheap, Cloudflare…), add a record:</p>
            <dl className="grid grid-cols-[5rem_1fr] items-center gap-x-3 gap-y-2 text-sm">
              <dt className="text-slate-500">Type</dt>
              <dd><code className="rounded bg-slate-100 px-2 py-1 font-mono text-[13px]">TXT</code></dd>
              <dt className="text-slate-500">Name</dt>
              <dd><CodeLine value={target.dnsRecordName} label="record name" /></dd>
              <dt className="text-slate-500">Value</dt>
              <dd><CodeLine value={target.verificationToken} label="code" /></dd>
            </dl>
            <p className="text-xs text-slate-500">Some providers want <code className="font-mono">@</code> as the name for the main domain.</p>
          </Step>
          <Step n={2}>
            <p>Save it and verify. New records can take a few minutes to appear.</p>
          </Step>
        </ol>
      )}

      <div className="flex flex-wrap items-center gap-2 rounded-lg border border-dashed border-slate-300 px-3 py-2 text-xs text-slate-500">
        <KeyRound className="h-3.5 w-3.5 shrink-0" />
        <span>Code shared by mistake, or want a fresh one?</span>
        <button
          type="button"
          className="font-semibold text-slate-700 underline-offset-2 hover:text-slate-900 hover:underline disabled:opacity-60"
          onClick={askRegenerate}
          disabled={regenerate.isPending}
        >
          {regenerate.isPending ? 'Generating…' : 'Generate new code'}
        </button>
      </div>

      {failure && (
        <Alert variant="error">
          <p>{failure}</p>
          {!verify.isError && target.lastCheckedAt && <p className="text-xs opacity-80">Last check {timeAgo(target.lastCheckedAt)}</p>}
        </Alert>
      )}

      <button
        type="button"
        className="btn-primary"
        disabled={verify.isPending || (method === 'Dns' && isIp)}
        onClick={() => verify.mutate(method)}
      >
        {verify.isPending ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
        {verify.isPending ? 'Checking…' : 'Verify'}
      </button>
    </div>
  )
}
