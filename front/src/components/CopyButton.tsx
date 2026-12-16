import { Check, Copy } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'

export default function CopyButton({ value, label = 'Copy', className = 'btn-ghost' }: { value: string; label?: string; className?: string }) {
  const [copied, setCopied] = useState(false)

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value)
      setCopied(true)
      toast.success('Copied to clipboard')
      setTimeout(() => setCopied(false), 1500)
    } catch {
      toast.error('Could not copy to clipboard')
    }
  }

  return (
    <button type="button" className={className} onClick={copy} title={label} aria-label={label}>
      {copied ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
    </button>
  )
}
