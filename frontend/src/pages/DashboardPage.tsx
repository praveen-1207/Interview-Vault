import { ExampleCards } from '@/features/interviews/Examples'
import { useAuth } from '@/features/auth/AuthContext'
import { ArrowUpRight, BriefcaseBusiness, FileSearch, Library, Users } from 'lucide-react'
import { Link } from 'react-router-dom'
import {
  Chart as ChartJS,
  ArcElement,
  BarElement,
  CategoryScale,
  LinearScale,
  Tooltip,
  Legend,
} from 'chart.js'
import { Bar, Doughnut } from 'react-chartjs-2'
import { Skeleton, Spinner, StatCard } from '@/components/ui/Card'
import { StatusBadge } from '@/components/ui/Badge'
import { formatDate } from '@/lib/utils'
import {
  useAnalyticsSummary,
  useCompanyDistribution,
  useMonthlyActivity,
} from '@/features/dashboard/hooks'

ChartJS.register(ArcElement, BarElement, CategoryScale, LinearScale, Tooltip, Legend)

export function DashboardPage() {
  const { user } = useAuth()
  const summary = useAnalyticsSummary()
  const monthly = useMonthlyActivity()
  const companies = useCompanyDistribution()

  if (summary.isLoading || monthly.isLoading || companies.isLoading) {
    return (
      <div className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <Skeleton key={i} className="h-24" />
          ))}
        </div>
        <Spinner />
      </div>
    )
  }

  if (!summary.data) {
    return <div role="alert" className="card p-6">Could not load your dashboard.
      <button className="btn-secondary ml-3" onClick={() => void summary.refetch()}>Retry</button>
    </div>
  }

  const heading = (
    <section className="welcome rounded-3xl p-6 text-white sm:p-9">
      <p className="text-xs font-semibold uppercase tracking-[.18em] text-indigo-100">Your workspace</p>
      <h1 className="mt-2 break-words text-3xl font-semibold tracking-tight">
        Welcome{summary.data.total ? ' back' : ''}, {user?.name.trim().split(/\s+/)[0] || 'there'}
      </h1>
      <p className="mt-2 max-w-md text-sm text-indigo-100">
        {summary.data.total ? 'Review your progress and prepare for the next round.' : 'Start with a resume check or explore questions from the community.'}
      </p>
      <div className="mt-6 flex flex-wrap gap-3">
        <Link className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2 text-sm font-semibold text-indigo-800 hover:bg-indigo-50" to="/resume-analyzer">
          <FileSearch size={17} /> Scan resume
        </Link>
        <Link className="inline-flex items-center gap-2 rounded-xl border border-white/40 px-4 py-2 text-sm font-semibold hover:bg-white/10" to="/community">
          Explore community <ArrowUpRight size={17} />
        </Link>
      </div>
    </section>
  )

  if (!summary.data.total) {
    const actions = [
      { icon: BriefcaseBusiness, label: 'Log an interview', path: '/interviews/new', hint: 'Save the company, rounds and questions while they are fresh.' },
      { icon: Library, label: 'Browse questions', path: '/questions', hint: 'Find questions by role and topic for your next practice session.' },
      { icon: Users, label: 'Read experiences', path: '/community', hint: 'See how other candidates approached their interviews.' },
    ]
    return <div className="space-y-6">{heading}
      <ExampleCards />
      <h2 className="text-lg font-semibold">Get started</h2>
      <div className="grid gap-4 md:grid-cols-3">
        {actions.map(({icon: Icon, label, path, hint}) => (
          <Link key={path} to={path} className="card group p-6">
            <Icon className="mb-6 text-indigo-600" />
            <h3 className="font-semibold group-hover:text-indigo-700">{label}</h3>
            <p className="mt-2 text-sm leading-6 text-slate-600">{hint}</p>
          </Link>
        ))}
      </div>
    </div>
  }

  const s = summary.data
  const monthlyData = monthly.data ?? []
  const companyData = companies.data ?? []

  return (
    <div className="space-y-6">
      {heading}
      <ExampleCards />
      <h2 className="text-lg font-semibold">Interview outcomes</h2>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Total interviews" value={s.total} />
        <StatCard label="Selected" value={s.selected} tone="success" />
        <StatCard label="Awaiting / in progress" value={s.waiting} tone="warning" />
        <StatCard label="Rejected" value={s.rejected} tone="danger" />
      </div>

      <h2 className="text-lg font-semibold">Community activity</h2>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Published experiences" value={s.approved} tone="success" />
        <StatCard label="Pending review" value={s.pending} tone="warning" />
        <StatCard label="Total AI evaluations" value={s.evaluations_used} />
        <StatCard label="Saved experiences" value={s.saved_count} />
      </div>

      <p className="text-sm text-slate-600">You can evaluate up to {s.evaluation_limit} answers per interview.</p>
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="card p-5">
          <h2 className="mb-4 text-sm font-semibold text-zinc-900">Monthly interview activity</h2>
          <Bar
            data={{
              labels: monthlyData.map((m) => m.month),
              datasets: [
                {
                  label: 'Interviews',
                  data: monthlyData.map((m) => m.total),
                  backgroundColor: '#4f46e5',
                  borderRadius: 4,
                },
              ],
            }}
            options={{ plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true } } }}
          />
        </div>

        <div className="card p-5">
          <h2 className="mb-4 text-sm font-semibold text-zinc-900">Company distribution</h2>
          {companyData.length === 0 ? (
            <p className="py-8 text-center text-sm text-zinc-400">No company data yet</p>
          ) : (
            <Doughnut
              data={{
                labels: companyData.map((c) => c.company),
                datasets: [
                  {
                    data: companyData.map((c) => c.count),
                    backgroundColor: ['#4f46e5', '#0ea5e9', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6'],
                  },
                ],
              }}
              options={{ plugins: { legend: { position: 'bottom' } } }}
            />
          )}
        </div>
      </div>

      <div className="card p-5">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-zinc-900">Recent activity</h2>
          <Link to="/interviews" className="text-sm font-medium text-indigo-600 hover:underline">
            View all
          </Link>
        </div>
        <ul className="divide-y divide-zinc-100">
          {(s.recent ?? []).map((interview) => (
            <li key={interview.id} className="flex items-center justify-between gap-3 py-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-zinc-900">
                  {interview.company.name}
                  <span className="font-normal text-zinc-500"> · {interview.role}</span>
                </p>
                <p className="text-xs text-zinc-400">
                  {formatDate(interview.date)} · {interview.interview_type.replace('_', ' ')}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <StatusBadge status={interview.status} />
              </div>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
