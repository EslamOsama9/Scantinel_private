import { useQuery } from '@tanstack/react-query'
import { BookOpenText, CheckCircle2, Cpu, ListChecks, ShieldCheck } from 'lucide-react'
import { Alert, PageHeader, Spinner } from '../components/ui'
import { api, errorMessage } from '../lib/api'
import { categoryLabel } from '../lib/format'
import type { CategoryInfo } from '../types'

export default function Categories() {
  const categories = useQuery({
    queryKey: ['categories'],
    queryFn: async () => (await api.get<CategoryInfo[]>('/api/categories')).data,
    staleTime: 5 * 60 * 1000,
  })

  return (
    <>
      <PageHeader
        title="Categories & rules"
        description="The exact detection rules and custom checks mapped to each in-scope category."
      />

      <div className="mb-6 flex items-start gap-3 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
        <span>
          Every scanner is disabled by default. Only the rule IDs listed below are enabled, and alerts from any
          other rule are dropped before they reach storage.
        </span>
      </div>

      {categories.isPending ? (
        <Spinner />
      ) : categories.isError ? (
        <Alert variant="error">{errorMessage(categories.error)}</Alert>
      ) : (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {categories.data?.map((category) => (
            <div key={category.category} className="card flex flex-col p-5">
              <div className="mb-4 flex items-start gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
                  <BookOpenText className="h-[18px] w-[18px]" />
                </span>
                <div>
                  <h2 className="font-semibold leading-tight text-slate-900">{categoryLabel(category.category)}</h2>
                  <p className="mt-0.5 font-mono text-[11px] text-slate-400">{category.category}</p>
                </div>
              </div>

              <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <ListChecks className="h-3.5 w-3.5" /> Rules ({category.rules.length})
              </div>
              <ul className="space-y-2">
                {category.rules.length === 0 && <li className="text-xs text-slate-400">No rules mapped.</li>}
                {category.rules.map((rule) => (
                  <li key={`${rule.kind}-${rule.pluginId}`} className="flex items-start gap-2 rounded-lg border border-slate-100 bg-slate-50 px-3 py-2">
                    <span className={`badge mt-0.5 shrink-0 ${rule.kind === 'active' ? 'bg-sky-50 text-sky-700' : 'bg-violet-50 text-violet-700'}`}>
                      {rule.kind}
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-xs font-medium text-slate-800" title={rule.name}>
                        {rule.name}
                      </span>
                      <span className="block text-[11px] text-slate-400">
                        ID {rule.pluginId} · {rule.addonStatus}
                      </span>
                    </span>
                  </li>
                ))}
              </ul>

              {category.customChecks.length > 0 && (
                <div className="mt-4 border-t border-slate-100 pt-4">
                  <p className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                    <Cpu className="h-3.5 w-3.5" /> Custom checks
                  </p>
                  <ul className="space-y-1.5">
                    {category.customChecks.map((check) => (
                      <li key={check} className="flex items-start gap-2 text-xs text-slate-600">
                        <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" /> {check}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </>
  )
}
