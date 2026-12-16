import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from './api'
import type { TargetDto, TargetStatus } from '../types'

export const targetsKey = ['targets'] as const

export function useTargets() {
  return useQuery({
    queryKey: targetsKey,
    queryFn: async () => (await api.get<TargetDto[]>('/api/targets')).data,
  })
}

export function useAddTarget() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (url: string) => (await api.post<TargetDto>('/api/targets', { url })).data,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: targetsKey }),
  })
}

/** Removes a website. Its past scans stay in the history. */
export function useRemoveTarget() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (target: TargetDto) => api.delete(`/api/targets/${target.id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: targetsKey }),
  })
}

export function confirmRemoveTarget(target: TargetDto): boolean {
  return window.confirm(
    `Remove ${target.host}? Its past scans stay in your history. To scan it again you'll need to add it and verify it again.`,
  )
}

export const targetStatusMeta: Record<TargetStatus, { label: string; className: string; hint: string }> = {
  Verified: {
    label: 'Verified',
    className: 'bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-200',
    hint: 'Ownership proven. You can scan it.',
  },
  Trusted: {
    label: 'Trusted host',
    className: 'bg-sky-50 text-sky-700 ring-1 ring-inset ring-sky-200',
    hint: 'Your own machine or a public practice site. No verification needed.',
  },
  NotRequired: {
    label: 'Verification off',
    className: 'bg-slate-100 text-slate-600 ring-1 ring-inset ring-slate-200',
    hint: 'Verification is turned off in this environment (Development).',
  },
  Pending: {
    label: 'Not verified',
    className: 'bg-amber-50 text-amber-700 ring-1 ring-inset ring-amber-200',
    hint: 'Publish the code on the website, then verify.',
  },
}

/** Client-side check matching the API: absolute http(s) URL with a host. */
export function parseWebsiteUrl(value: string): { url: URL } | { error: string } {
  const trimmed = value.trim()
  if (!trimmed) return { error: 'Enter the website URL.' }
  try {
    const url = new URL(trimmed)
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return { error: 'Only http:// and https:// URLs are supported.' }
    if (!url.hostname) return { error: 'Enter a URL with a host name.' }
    return { url }
  } catch {
    return { error: 'Enter a full URL, e.g. https://myshop.com' }
  }
}

/** Host the API tracks ownership by: lower-case, no port, no trailing dot. */
export function hostKey(url: URL): string {
  return url.hostname.replace(/\.$/, '').toLowerCase()
}
