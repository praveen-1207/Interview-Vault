import { useState, type FormEvent } from 'react'
import { useQuery } from '@tanstack/react-query'
import { api, getErrorMessage } from '@/lib/api'
import { useAuth } from '@/features/auth/AuthContext'

type Scan = {
  ats: number
  role_match: number
  required: object
  preferred: object
  findings: object
  breakdown: object
  profile: object
  criteria: object
  sources: string[]
}
type Entry = { id: string; role: string; data: Scan }
type Summary = { id: string; role: string; created_at: string; status?: string }
const panel = 'space-y-4 rounded-xl border border-zinc-200 bg-white p-5 shadow-sm'

function Details({ value }: { value: unknown }) {
  if (Array.isArray(value))
    return (
      <ul className="list-disc pl-5">
        {value.length ? value.map((v, i) => <li key={i}>{String(v)}</li>) : 'None'}
      </ul>
    )
  if (value && typeof value === 'object')
    return (
      <dl className="grid gap-3">
        {Object.entries(value).map(([k, v]) => (
          <div key={k}>
            <dt className="font-semibold capitalize">{k.replace(/_/g, ' ')}</dt>
            <dd className="border-l-2 border-indigo-100 pl-3">
              <Details value={v} />
            </dd>
          </div>
        ))}
      </dl>
    )
  return <span>{String(value ?? 'Unscored') || '—'}</span>
}

function Meter({ label, score }: { label: string; score: number }) {
  return (
    <label className="block font-semibold">
      {label} · {score}/100
      <progress className="block w-full accent-indigo-600" max={100} value={score} />
    </label>
  )
}

function ScanReport({ scan }: { scan: Scan }) {
  return (
    <>
      <Meter label="Estimated ATS compatibility" score={scan.ats} />
      <Meter label="Role match" score={scan.role_match} />
      <p>Based on inferred interview topics. This estimate cannot guarantee an employer’s ATS result.</p>
      {(['required', 'preferred'] as const).map((key) => {
        const group = scan[key] as { matched: string[]; missing: string[]; partial: string[] }
        const count = group.matched.length + group.missing.length + group.partial.length
        return (
          <div key={key}>
            {count > 0 && (
              <Meter
                label={key === 'required' ? 'Core skills' : 'Preferred skills'}
                score={Math.round((100 * (group.matched.length + group.partial.length / 2)) / count)}
              />
            )}
            <Details value={group} />
          </div>
        )
      })}
      <Details value={scan.findings} />
      <details>
        <summary>Scoring, criteria and evidence</summary>
        <p>
          Full credit for a match, half for partial, zero for missing. Role match excludes structure.
          Applicable weights are normalized.
        </p>
        <Details
          value={{
            breakdown: scan.breakdown,
            criteria: scan.criteria,
            profile: scan.profile,
            sources: scan.sources,
          }}
        />
      </details>
    </>
  )
}

export default function Coaching({ kind }: { kind: 'resumes' }) {
  const { user } = useAuth()
  const [entry, setEntry] = useState<Entry>()
  const [offset, setOffset] = useState(0)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const path = '/coach/' + kind
  const roles = useQuery({
    queryKey: ['coachRoles', user?.id],
    queryFn: async () => (await api.get<string[]>('/coach/roles')).data,
  })
  const history = useQuery({
    queryKey: [path, user?.id, offset],
    queryFn: async () => (await api.get<Summary[]>(path, { params: { offset } })).data,
  })
  async function run(work: () => Promise<Entry | undefined>) {
    setBusy(true)
    setError('')
    try {
      setEntry(await work())
      void history.refetch()
    } catch (e) {
      setError(getErrorMessage(e))
    } finally {
      setBusy(false)
    }
  }
  function start(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = new FormData(e.currentTarget)
    const payload = form
    void run(async () => (await api.post<Entry>(path, payload)).data)
  }
  return (
    <div className="space-y-5 text-sm text-zinc-800">
      <h1 className="text-xl font-semibold">Resume Analyzer</h1>
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_16rem]">
        <section className={panel + ' break-words'}>
          {entry ? (
            <>
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-lg font-semibold">{entry.role}</h2>
                <button
                  className="btn-secondary"
                  disabled={busy}
                  onClick={() => {
                    setEntry(undefined)
                    setError('')
                  }}
                >
                  New scan
                </button>
              </div>
              {'ats' in entry.data && (
                <>
                  <ScanReport scan={entry.data} />
                  <button
                    className="btn-secondary"
                    disabled={busy}
                    onClick={() => {
                      if (window.confirm('Delete this resume report?'))
                        void run(async () => {
                          await api.delete(path + '/' + entry.id)
                          return undefined
                        })
                    }}
                  >
                    Delete report
                  </button>
                </>
              )}
              <button className="btn-ghost" onClick={() => window.print()}>
                Print / save PDF
              </button>
            </>
          ) : (
            <form onSubmit={start} className="space-y-4">
              <p>Upload a text PDF up to 3 MB and 8 pages. Only the structured report is saved.</p>
              <p className="text-xs text-zinc-500">
                Question context and extracted resume content are sent to Groq.
                Remove sensitive information first.
              </p>
              <label className="block">
                Target role
                <select required className="input w-full" name="role" defaultValue="">
                  <option disabled value="">
                    Choose a role
                  </option>
                  {roles.data?.map((r) => (
                    <option key={r}>{r}</option>
                  ))}
                </select>
              </label>
              {roles.isLoading && <p>Loading roles…</p>}
              {roles.error && <p role="alert">{getErrorMessage(roles.error)}</p>}
              {roles.data?.length === 0 && <p>Add an interview with questions to unlock a role.</p>}
                <label className="block">
                  Resume
                  <input
                    className="input w-full"
                    required
                    type="file"
                    accept=".pdf,application/pdf"
                    name="file"
                  />
                </label>
              <button className="btn-primary" disabled={busy || !roles.data?.length}>
                Analyze resume
              </button>
            </form>
          )}
          {busy && (
            <p role="status" className="animate-pulse">
              Processing resume…
            </p>
          )}
          {error && (
            <p role="alert" className="text-red-700">
              {error}
            </p>
          )}
        </section>
        <aside className={panel + ' print:hidden'}>
          <h2 className="font-semibold">History</h2>
          {history.isLoading && <p>Loading…</p>}
          {history.error && <p role="alert">{getErrorMessage(history.error)}</p>}
          {history.data?.length === 0 && <p>No saved results here.</p>}
          {history.data?.map((row) => (
            <button
              key={row.id}
              disabled={busy}
              className="block w-full break-words text-left hover:text-indigo-600"
              onClick={() => void run(async () => (await api.get<Entry>(path + '/' + row.id)).data)}
            >
              {row.role}
              <span className="block text-xs text-zinc-500">
                {new Date(row.created_at).toLocaleString()} ·{' '}
                {row.status === 'active' ? 'Resume' : 'Report'}
              </span>
            </button>
          ))}
          {offset > 0 && (
            <button className="btn-ghost" onClick={() => setOffset(offset - 20)}>
              Newer
            </button>
          )}
          {history.data?.length === 20 && (
            <button className="btn-ghost" onClick={() => setOffset(offset + 20)}>
              Older
            </button>
          )}
        </aside>
      </div>
    </div>
  )
}
