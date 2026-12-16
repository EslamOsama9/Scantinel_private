import { useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from './api'

/** Deletes a finished scan and its findings, then refreshes everything that counts scans or findings. */
export function useDeleteScan() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (scanId: number) => api.delete(`/api/scans/${scanId}`),
    onSuccess: (_, scanId) => {
      for (const key of [['history'], ['scan-jobs'], ['findings'], ['targets']]) {
        void queryClient.invalidateQueries({ queryKey: key })
      }
      // Other scans may have used this one as their comparison baseline. The deleted scan's own
      // queries are left alone: refetching them would only return 404 while its page closes.
      void queryClient.invalidateQueries({
        queryKey: ['scan-compare'],
        predicate: (query) => query.queryKey[1] !== scanId,
      })
    },
  })
}

export function confirmDeleteScan(scanId: number, targetUrl: string): boolean {
  return window.confirm(
    `Delete scan #${scanId} of ${targetUrl}? Its findings, notes and triage on them are removed. This can't be undone.`,
  )
}
