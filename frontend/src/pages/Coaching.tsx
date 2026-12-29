import { scan, session as exampleSession } from '@/lib/exampleReports'
import { examples } from '@/lib/examples'
import { useState, type FormEvent } from 'react'
import { useQuery } from '@tanstack/react-query'
import { api, demo, getErrorMessage } from '@/lib/api'
import { useAuth } from '@/features/auth/AuthContext'

type Question = { question: string; generated?: boolean; topic: string; source_id?: string }
type Session = {
  current?: Question
  history: { question: string; generated?: boolean; answer: string; score?: number; feedback?: object }[]
  limit: number
  report?: object | string
}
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
type Entry = { id: string; role: string; data: Session | Scan }
type Summary = { id: string; role: string; created_at: string; status?: string }
const panel = 'card space-y-4 p-5'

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
      <p>
        Based on inferred interview topics. This estimate cannot guarantee an employer’s ATS result.
      </p>
      {(['required', 'preferred'] as const).map((key) => {
        const group = scan[key] as { matched: string[]; missing: string[]; partial: string[] }
        const count = group.matched.length + group.missing.length + group.partial.length
        return (
          <div key={key}>
            {count > 0 && (
              <Meter
                label={key === 'required' ? 'Core skills' : 'Preferred skills'}
                score={Math.round(
                  (100 * (group.matched.length + group.partial.length / 2)) / count,
                )}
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
          Full credit for a match, half for partial, zero for missing. Role match excludes
          structure. Applicable weights are normalized.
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

export default function Coaching({ kind }: { kind: 'sessions' | 'resumes' }) {
  const chat = kind === 'sessions'
  const { user } = useAuth()
  const [entry, setEntry] = useState<Entry>()
  const [offset, setOffset] = useState(0)
  const [answer, setAnswer] = useState('')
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
      setAnswer('')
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
    const payload = chat ? { ...Object.fromEntries(form), limit: Number(form.get('limit')) } : form
    void run(async () => (await api.post<Entry>(path, payload)).data)
  }
  const session = entry && 'history' in entry.data ? entry.data : undefined
  function turn(action: string) {
    void run(
      async () =>
        (
          await api.post<Entry>(path + '/' + entry?.id + '/turn', {
            action,
            answer,
            revision: session?.history.length,
          })
        ).data,
    )
  }
  return (
    <div className="space-y-5 text-sm text-zinc-800">
      {demo && <strong className="text-indigo-700">Practice demo - Simulated results</strong>}
      <h1 className="text-xl font-semibold">{chat ? 'AI Interview' : 'Resume Analyzer'}</h1>
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_16rem]">
        <section className={panel + ' break-words'}>
          {entry ? (
            <>
              {entry.id === 'example' && (
                <p className="text-xs font-semibold text-indigo-700">
                  Sample report / Fictional scores
                </p>
              )}
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-lg font-semibold">{entry.role}</h2>
                <button
                  className="btn-secondary"
                  disabled={busy}
                  onClick={() => {
                    setEntry(undefined)
                    setError('')
                    setAnswer('')
                  }}
                >
                  New {chat ? 'interview' : 'scan'}
                </button>
              </div>
              {session && (
                <>
                  {session.history.map((item, i) => (
                    <div key={i} className="space-y-2">
                      <p className="mr-6 rounded-lg bg-zinc-100 p-3">
                        {item.generated ? 'Follow-up' : 'Interviewer'} · {item.question}
                      </p>
                      <p className="ml-6 whitespace-pre-wrap rounded-lg bg-indigo-50 p-3">
                        {item.answer || 'Skipped'}
                      </p>
                      {item.feedback && (
                        <details>
                          <summary>Feedback · {item.score}/100</summary>
                          <Details value={item.feedback} />
                        </details>
                      )}
                    </div>
                  ))}
                  {session.current && (
                    <>
                      <p className="font-medium text-indigo-700">
                        Question {session.history.length + 1} of {session.limit} ·{' '}
                        {session.current.generated ? 'AI follow-up' : 'Question bank'} ·{' '}
                        {session.current.topic}
                      </p>
                      <p className="rounded-lg bg-zinc-100 p-3">{session.current.question}</p>
                      <textarea
                        aria-label="Your answer"
                        className="input w-full"
                        rows={5}
                        maxLength={4000}
                        value={answer}
                        placeholder="Explain your approach…"
                        onChange={(e) => setAnswer(e.target.value)}
                        disabled={busy}
                      />
                      <div className="flex flex-wrap gap-2">
                        <button
                          className="btn-primary"
                          disabled={busy || !answer.trim()}
                          onClick={() => turn('answer')}
                        >
                          Send answer
                        </button>
                        <button
                          className="btn-secondary"
                          disabled={busy}
                          onClick={() => turn('skip')}
                        >
                          Skip
                        </button>
                        <button className="btn-ghost" disabled={busy} onClick={() => turn('end')}>
                          End interview
                        </button>
                      </div>
                    </>
                  )}
                  {session.report && (
                    <>
                      <h2 className="text-lg font-semibold">Performance report</h2>
                      <p>
                        Average of graded answers. Each rubric dimension has equal weight. Skips are
                        excluded.
                      </p>
                      <Details value={session.report} />
                    </>
                  )}
                </>
              )}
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
              {demo ? (
                <p className="rounded-xl bg-indigo-50 p-4 text-indigo-900">
                  {chat
                    ? 'Try up to three practice questions. Feedback is illustrative.'
                    : 'Select a role to see a fictional resume report. No PDF needed.'}{' '}
                  Choose a saved example in History to explore a completed report.
                </p>
              ) : (
                <>
                  <p>
                    {chat
                      ? 'Practice saved or starter questions with personalized follow-ups. Sessions save automatically.'
                      : 'Upload a text PDF up to 3 MB and 8 pages. Only the structured report is saved.'}
                  </p>
                  <p className="text-xs text-zinc-500">
                    Question context and {chat ? 'answers' : 'extracted resume content'} are sent to
                    Groq. Remove sensitive information first.
                  </p>
                </>
              )}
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
              {chat ? (
                <div className="grid gap-4 sm:grid-cols-2">
                  {!demo && (
                    <label>
                      Experience
                      <select className="input w-full" name="experience">
                        <option>junior</option>
                        <option>mid</option>
                        <option>senior</option>
                      </select>
                    </label>
                  )}
                  {!demo && (
                    <label>
                      Difficulty
                      <select className="input w-full" name="difficulty">
                        <option>easy</option>
                        <option>medium</option>
                        <option>hard</option>
                      </select>
                    </label>
                  )}
                  <label>
                    Question limit (includes follow-ups)
                    <input
                      className="input w-full"
                      type="number"
                      name="limit"
                      required
                      min={1}
                      max={demo ? 3 : 15}
                      defaultValue={demo ? 3 : 5}
                    />
                  </label>
                  {!demo && (
                    <label>
                      Topic (optional)
                      <input className="input w-full" name="topic" maxLength={60} />
                    </label>
                  )}
                </div>
              ) : (
                !demo && (
                  <label className="block">
                    Resume
                    <input
                      className="input resume-upload w-full"
                      required
                      type="file"
                      accept=".pdf,application/pdf"
                      name="file"
                    />
                  </label>
                )
              )}
              <button className="btn-primary" disabled={busy || !roles.data?.length}>
                {chat ? 'Start interview' : demo ? 'View sample report' : 'Analyze resume'}
              </button>
            </form>
          )}
          {busy && (
            <p role="status" className="animate-pulse">
              {chat ? 'Interviewer working…' : 'Processing resume…'}
            </p>
          )}
          {error && (
            <p role="alert" className="text-red-700">
              {error}
            </p>
          )}
        </section>
        <aside className={panel + ' print:hidden'}>
          {!demo && (
            <section className="space-y-3 border-b pb-4">
              <h2 className="font-semibold">Sample reports</h2>
              {[0, 1, 2].map((index) => (
                <button
                  type="button"
                  disabled={busy}
                  key={index}
                  className="block text-left text-indigo-700 hover:underline"
                  onClick={() => {
                    const report = chat ? exampleSession(index, 2, true) : scan(index)
                    setEntry({ ...report, id: 'example' })
                    setError('')
                    setAnswer('')
                  }}
                >
                  {examples[index][2]}
                  <span className="block text-xs text-slate-500">{examples[index][0]}</span>
                </button>
              ))}
            </section>
          )}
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
