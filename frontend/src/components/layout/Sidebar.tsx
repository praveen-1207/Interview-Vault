import { LayoutDashboard, FileSearch, Users, Bookmark, BriefcaseBusiness, Library, UserRound, ShieldCheck } from 'lucide-react'
import { NavLink } from 'react-router-dom'
import { useAuth } from '@/features/auth/AuthContext'
import { cn } from '@/lib/utils'
import { demo, devGuest } from '@/lib/api'

const baseNav = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/resume-analyzer', label: 'Resume Analyzer', icon: FileSearch },
  { to: '/community', label: 'Community', icon: Users },
  { to: '/saved', label: 'Saved', icon: Bookmark },
  { to: '/interviews', label: 'My Interviews', icon: BriefcaseBusiness },
  { to: '/questions', label: 'Question Library', icon: Library },
  { to: '/profile', label: 'Profile', icon: UserRound },
]

export function Sidebar({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { user, logout } = useAuth()
  const nav = user?.is_admin
    ? [...baseNav, { to: '/admin', label: 'Admin review', icon: ShieldCheck }]
    : baseNav

  return (
    <>
      {open && (
        <div className="fixed inset-0 z-40 bg-zinc-900/40 lg:hidden" onClick={onClose} />
      )}
      <aside
        className={cn(
          'app-sidebar fixed inset-y-0 left-0 z-40 flex w-64 flex-col overflow-y-auto transition-transform lg:translate-x-0',
          open ? 'translate-x-0' : '-translate-x-full',
        )}
      >
        <div className="flex items-center gap-2 px-5 py-5">
          <img src="/hirepilot.svg" width="38" height="38" alt="" />
          <span className="sidebar-brand text-base font-semibold">HirePilot</span>
        </div>

        <nav className="flex-1 space-y-1 px-3 py-5">
          {nav.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={onClose}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium transition',
                  isActive
                    ? 'bg-indigo-50 text-indigo-700'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-indigo-700',
                )
              }
            >
              <item.icon aria-hidden size={18} strokeWidth={1.8} />
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-divider border-t p-4">
          <div className="flex items-center gap-3">
            <div className="sidebar-avatar flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-semibold">
              {user?.name?.charAt(0)?.toUpperCase() ?? 'U'}
            </div>
            <div className="min-w-0 flex-1">
              <p className="sidebar-user-name truncate text-sm font-medium">
                {user?.name}
                {user?.is_admin && (
                  <span className="ml-2 rounded-full bg-indigo-600 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white">
                    Admin
                  </span>
                )}
              </p>
              <p className="sidebar-user-email truncate text-xs">{devGuest ? 'Local development' : user?.email}</p>
            </div>
          </div>
          {!demo && <a href="/demo" className="btn-secondary mt-3 w-full">Explore sample data</a>}
          {!demo && !devGuest && <button onClick={logout} className="btn-ghost mt-3 w-full justify-center">
            Sign out
          </button>}
        </div>
      </aside>
    </>
  )
}
