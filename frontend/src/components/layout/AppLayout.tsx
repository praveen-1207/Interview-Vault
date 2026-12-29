import { lazy, Suspense, useRef, useState } from 'react'
import { Menu, Plus } from 'lucide-react'
import { Link, Outlet, useLocation } from 'react-router-dom'
import { demo } from '@/lib/api'
import { Sidebar } from './Sidebar'

const Coaching = lazy(() => import('@/pages/Coaching'))

function InterviewLauncher() {
  const dialog = useRef<HTMLDialogElement>(null)
  const [loaded, setLoaded] = useState(false)
  return (
    <>
      <button
        type="button"
        aria-label="Open AI interview"
        aria-haspopup="dialog"
        title="Practice an AI interview"
        className="interview-launcher fixed bottom-5 right-5 z-30 grid h-12 w-12 place-items-center rounded-full bg-indigo-600 text-white shadow-lg hover:bg-indigo-700 print:hidden"
        onClick={() => {
          setLoaded(true)
          dialog.current?.showModal()
        }}
      >
        <svg width="25" height="25" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M12 6V3m-2 0h4M5 6h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H9l-5 3v-3a2 2 0 0 1-1-2V8a2 2 0 0 1 2-2Z" />
          <path d="M8 11v1m8-1v1m-6 3h4" />
        </svg>
      </button>
      <dialog
        ref={dialog}
        aria-label="AI interview"
        className="m-auto max-h-[90dvh] w-[94vw] max-w-4xl overflow-y-auto overscroll-contain rounded-2xl bg-zinc-50 shadow-2xl backdrop:bg-black/40 backdrop:backdrop-blur-md"
        onClick={(event) => {
          if (event.target === event.currentTarget) event.currentTarget.close()
        }}
      >
        <div className="p-4 sm:p-6">
          <button
            type="button"
            aria-label="Close AI interview"
            className="float-right grid h-8 w-8 place-items-center rounded-full text-xl text-zinc-700 hover:bg-zinc-200"
            onClick={() => dialog.current?.close()}
          >
            ×
          </button>
          <Suspense fallback={<p>Loading interview…</p>}>
            {loaded && <Coaching kind="sessions" />}
          </Suspense>
        </div>
      </dialog>
    </>
  )
}

export function AppLayout() {
  const { pathname } = useLocation()
  const [open, setOpen] = useState(false)

  return (
    <div className="app-shell">
      <Sidebar open={open} onClose={() => setOpen(false)} />
      <div className="lg:pl-64">
        {demo && (
          <div className="flex items-center justify-between gap-3 bg-indigo-950 px-4 py-3 text-xs text-white lg:px-8">
            <span><strong>Tamil Nadu demo</strong> - Fictional interviews and scores. Refresh to reset.</span>
            <a className="shrink-0 font-semibold underline" href="/">Exit demo</a>
          </div>
        )}
        <header className="app-header sticky top-0 z-20 flex h-14 items-center gap-3 border-b px-4 lg:px-8">
          <button
            className="btn-ghost -ml-2 lg:hidden"
            onClick={() => setOpen(true)}
            aria-label="Open menu"
          >
            <Menu size={20} />
          </button>
          <span className="text-sm font-semibold text-slate-700 lg:hidden">HirePilot</span>
          <span className="hidden text-sm font-medium text-slate-500 lg:block">
            {new Intl.DateTimeFormat('en-IN', { dateStyle: 'full' }).format(new Date())}
          </span>
          <Link className="btn-primary ml-auto" to="/interviews/new">
            <Plus size={16} aria-hidden /> Log interview
          </Link>
        </header>
        <main className="mx-auto max-w-6xl px-4 pt-7 pb-24 lg:px-8">
          <Outlet />
        </main>
        {pathname !== '/ai-interview' && <InterviewLauncher />}
      </div>
    </div>
  )
}
