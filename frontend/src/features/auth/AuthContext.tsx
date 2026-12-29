import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { api, clearSession, devGuest, getErrorMessage, openDevVault, setSession } from '@/lib/api'
import type { AuthPayload } from '@/lib/api'
import type { User } from '@/types'

type AuthContextValue = {
  user: User | null
  isLoading: boolean
  login: (email: string, password: string) => Promise<void>
  register: (name: string, email: string, password: string) => Promise<void>
  logout: () => Promise<void>
  refreshUser: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    const load = devGuest ? openDevVault() : api.get<User>('/auth/me').then(({ data }) => data)
    load
      .then((current) => {
        if (active) setUser(current)
      })
      .catch((cause) => {
        if (active && devGuest) setError(getErrorMessage(cause))
      })
      .finally(() => {
        if (active) setIsLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  async function login(email: string, password: string) {
    const { data } = await api.post<AuthPayload>('/auth/login', { email, password })
    setSession(data)
    setUser(data.user)
  }

  async function register(name: string, email: string, password: string) {
    const { data } = await api.post<AuthPayload>('/auth/register', { name, email, password })
    setSession(data)
    setUser(data.user)
  }

  async function logout() {
    try {
      await api.post('/auth/logout')
    } catch {
      // local logout even if the server call fails
    }
    clearSession()
    setUser(null)
  }

  async function refreshUser() {
    const { data } = await api.get<User>('/auth/me')
    setUser(data)
  }

  const value = useMemo(
    () => ({ user, isLoading, login, register, logout, refreshUser }),
    [user, isLoading],
  )

  if (error) return (
    <main className="mx-auto max-w-md space-y-4 p-8">
      <p role="alert">Could not open your development workspace. {error}</p>
      <button className="btn-primary" onClick={() => window.location.reload()}>Retry</button>
    </main>
  )
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}

