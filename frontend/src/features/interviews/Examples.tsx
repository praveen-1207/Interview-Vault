import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { demo } from '@/lib/api'
import { examples, interviews, names } from '@/lib/examples'
import { useAuth } from '@/features/auth/AuthContext'
import { StatusBadge } from '@/components/ui/Badge'
import { AIFeedbackPanel } from './AIFeedbackPanel'
import type { Company, InterviewStatus } from '@/types'
import type { QuestionFilters } from '@/features/questions/hooks'
import type { CommunityQuestionFilters } from '@/features/community/hooks'

const samples = demo
  ? []
  : interviews.map((item, index) => ({
      ...item,
      city: examples[index][1],
      candidate: names[index],
    }))
const matches = (value: string, filter?: string) =>
  !filter || value.toLowerCase().includes(filter.trim().toLowerCase())
const path = (id: string) => '/interviews/examples/' + id

export function withSampleCompanies(real: Company[] = []) {
  const all = new Map(real.map((c) => [c.name.toLowerCase(), c]))
  for (const { company } of samples)
    if (!all.has(company.name.toLowerCase())) all.set(company.name.toLowerCase(), company)
  return [...all.values()].sort((a, b) => a.name.localeCompare(b.name))
}

export function SampleBadge() {
  return (
    <span className="inline-block rounded-full bg-indigo-50 px-2 py-1 text-xs font-medium text-indigo-700">
      Sample
    </span>
  )
}

// Keep exact matches first. Backfill short lists only with distinct, clearly marked alternatives.
function rankSamples<T>(items: T[], checks: (item: T) => boolean[], liveCount: number) {
  const ranked = items.map((item) => ({ item, misses: checks(item).filter((ok) => !ok).length }))
  const exact = ranked.filter((row) => !row.misses).map((row) => row.item)
  const remaining = Math.max(0, 3 - liveCount - exact.length)
  const alternatives = ranked
    .filter((row) => row.misses)
    .sort((a, b) => a.misses - b.misses)
    .slice(0, remaining)
    .map((row) => row.item)
  return { exact, alternatives }
}

export function sampleInterviews(q: string, status: string, liveCount: number) {
  return rankSamples(
    samples,
    (i) => [
      !status || status === i.status,
      matches([i.company.name, i.city, i.role, i.candidate].join(' '), q),
    ],
    liveCount,
  )
}

function bookmark(userId: string | undefined, id: string) {
  return 'hp:example:' + userId + ':' + id
}

export function isBookmarked(userId: string | undefined, id: string) {
  const stored = localStorage.getItem(bookmark(userId, id))
  return stored === null ? ['sample-0', 'sample-3', 'sample-5'].includes(id) : stored === 'yes'
}

export function ExampleCards({ saved = false }: { saved?: boolean }) {
  const { user } = useAuth()
  const list = saved ? samples.filter((i) => isBookmarked(user?.id, i.id)) : samples.slice(0, 3)
  if (!list.length) return null
  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold">
          {saved ? 'Saved sample interviews' : 'Tamil Nadu interview examples'}
        </h2>
        <Link to="/interviews" className="text-sm font-semibold text-indigo-700">
          View all interviews →
        </Link>
      </div>
      {!saved && (
        <p className="text-sm text-slate-600">
          15 fictional interviews · 30 rounds · 45 questions with answers. These examples stay out
          of your personal statistics.
        </p>
      )}
      <div className="grid gap-3 md:grid-cols-3">
        {list.map((i) => (
          <Link key={i.id} to={path(i.id)} className="card space-y-2 p-5">
            <div className="flex items-center justify-between gap-2">
              <strong>{i.company.name}</strong>
              <SampleBadge />
            </div>
            <p className="text-sm font-medium text-indigo-700">{i.role}</p>
            <p className="text-xs text-slate-600">
              {i.candidate} · {i.city}
            </p>
            <p className="text-sm leading-6">{i.rounds[0].questions[0].question}</p>
          </Link>
        ))}
      </div>
    </section>
  )
}

export function ExampleDetail() {
  const { id = '' } = useParams()
  const { user } = useAuth()
  const [saved, setSaved] = useState(() => isBookmarked(user?.id, id))
  const item = samples.find((i) => i.id === id)
  if (!item) return <Link to="/interviews">Back to interviews</Link>
  return (
    <div className="space-y-5">
      <Link className="text-sm text-indigo-700" to="/interviews">
        ← All interviews
      </Link>
      <section className="card space-y-3 p-6">
        <div className="flex flex-wrap items-center gap-3">
          <SampleBadge />
          <StatusBadge status={item.status as InterviewStatus} />
          <button
            className="btn-secondary ml-auto"
            aria-pressed={saved}
            onClick={() => {
              localStorage.setItem(bookmark(user?.id, id), saved ? 'no' : 'yes')
              setSaved(!saved)
            }}
          >
            {saved ? 'Remove from saved' : 'Save example'}
          </button>
        </div>
        <h1 className="text-xl">
          {item.company.name} · {item.role}
        </h1>
        <p className="text-sm text-slate-600">
          {item.candidate} · {item.city} · {item.date} · {item.interview_mode} · {item.difficulty}
        </p>
        <p>{item.experience_description}</p>
        <p className="text-xs text-slate-500">
          Fictional practice scenario. Questions and scores are illustrative.
        </p>
      </section>
      {item.rounds.map((round, n) => (
        <section key={round.id} className="card divide-y p-5">
          <h2 className="pb-3 font-semibold">
            Round {n + 1} · {round.name}
          </h2>
          {round.questions.map((q) => (
            <div className="space-y-2 py-4" key={q.id}>
              <h3 className="font-medium">{q.question}</h3>
              <p className="text-sm leading-6 text-slate-600">{q.user_answer}</p>
              {q.ai_answer && (
                <details>
                  <summary className="cursor-pointer text-sm text-indigo-700">
                    Sample feedback
                  </summary>
                  <AIFeedbackPanel markdown={q.ai_answer} />
                </details>
              )}
            </div>
          ))}
        </section>
      ))}
    </div>
  )
}

const questions = samples.flatMap((i) =>
  i.rounds.flatMap((r) => r.questions.map((q) => ({ i, r, q }))),
)

export function matchingQuestions(
  f: QuestionFilters & CommunityQuestionFilters,
  liveCount: number,
) {
  return rankSamples(
    f.sort === 'oldest' ? [...questions].reverse() : questions,
    ({ i, r, q }) => [
      !f.status || i.status === f.status,
      matches(i.role, f.role),
      !f.company || i.company.name.toLowerCase() === f.company.toLowerCase(),
      !f.interview_type || i.interview_type === f.interview_type,
      matches(r.name, f.round || f.round_name),
      matches([q.question, i.role, i.company.name, i.city, i.candidate].join(' '), f.q),
      !f.category || f.category === q.category,
      !f.difficulty || f.difficulty === q.difficulty,
    ],
    liveCount,
  )
}

export function ExampleQuestions({ rows }: { rows: ReturnType<typeof matchingQuestions> }) {
  return (
    <>
      <QuestionGroup rows={rows.exact} />
      <QuestionGroup rows={rows.alternatives} alternative />
    </>
  )
}

function QuestionGroup({
  rows,
  alternative = false,
}: {
  rows: typeof questions
  alternative?: boolean
}) {
  const [all, setAll] = useState(false)
  if (!rows.length) return null
  return (
    <section className="space-y-3">
      <h2 className="font-semibold">
        {alternative ? 'Other examples outside your filters' : 'Sample questions'} · {rows.length}
      </h2>
      <div className="grid gap-4 lg:grid-cols-2">
        {rows.slice(0, all ? undefined : 6).map(({ i, r, q }) => (
          <article key={q.id} className="card space-y-3 p-5">
            <Link className="text-sm font-semibold text-indigo-700" to={path(i.id)}>
              {i.company.name} · {i.role} →
            </Link>
            <p className="text-xs text-slate-500">
              {i.city} · {r.name} · {i.interview_type} · {q.category.replace('_', ' ')} ·{' '}
              {q.difficulty} · {i.status.replace('_', ' ')}
            </p>
            <p className="text-sm font-medium">{q.question}</p>
            <details className="text-sm">
              <summary className="cursor-pointer text-indigo-700">Sample answer</summary>
              <p className="mt-2 leading-6">{q.user_answer}</p>
            </details>
          </article>
        ))}
      </div>
      {rows.length > 6 && (
        <button className="btn-secondary" onClick={() => setAll(!all)}>
          {all ? 'Show fewer' : 'Show all ' + rows.length + ' samples'}
        </button>
      )}
    </section>
  )
}
