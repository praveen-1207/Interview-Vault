import axios, { AxiosError } from 'axios'
import type { User } from '@/types'

const configuredApiUrl = import.meta.env.VITE_API_URL?.trim()

export const API_BASE_URL = (configuredApiUrl || (import.meta.env.DEV ? '/api/v1' : 'http://localhost:8000/api/v1')).replace(/\/+$/, '')
const loopback = ['localhost', '127.0.0.1', '[::1]']
export const demo = /^\/demo(?:\/|$)/.test(window.location.pathname)
export const devGuest = !demo && import.meta.env.DEV && import.meta.env.VITE_DEV_GUEST === 'true'
  && loopback.includes(window.location.hostname)
  && loopback.includes(new URL(API_BASE_URL, window.location.origin).hostname)

// Never overwrite a developer's normal signed-in session with a guest token.
const TOKEN_KEY = devGuest ? 'iv_dev_access' : 'iv_access'
const REFRESH_KEY = devGuest ? 'iv_dev_refresh' : 'iv_refresh'

export const api = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: false,
  adapter: demo ? async config => (await import('./demo')).demoAdapter(config) : undefined,
})

api.interceptors.request.use((config) => {
  if (demo) return config
  const token = localStorage.getItem(TOKEN_KEY)
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  // Legacy modules include /api in their paths; keep the API v1 prefix from being duplicated.
  if (config.url?.startsWith('/api/')) {
    config.baseURL = new URL(API_BASE_URL, window.location.origin).origin
  }
  return config
})

let refreshPromise: Promise<string | null> | null = null

async function attemptRefresh(): Promise<string | null> {
  const refresh = localStorage.getItem(REFRESH_KEY)
  if (!refresh) return null
  try {
    const { data } = await api.post('/auth/refresh', { refresh_token: refresh })
    localStorage.setItem(TOKEN_KEY, data.access_token)
    localStorage.setItem(REFRESH_KEY, data.refresh_token)
    return data.access_token
  } catch (error) {
    if (axios.isAxiosError(error) && error.response?.status !== 401) throw error
    localStorage.removeItem(TOKEN_KEY)
    localStorage.removeItem(REFRESH_KEY)
    return null
  }
}

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const original = error.config as (typeof error.config & { _retried?: boolean }) | undefined
    if (
      error.response?.status === 401 &&
      original &&
      !original._retried &&
      !original.url?.endsWith('/auth/refresh')
    ) {
      original._retried = true
      refreshPromise ??= attemptRefresh().finally(() => { refreshPromise = null })
      const token = await refreshPromise
      if (token) {
        original.headers.Authorization = `Bearer ${token}`
        return api(original)
      }
    }
    return Promise.reject(error)
  },
)

export type AuthPayload = { access_token: string; refresh_token: string; user: User }

let pendingGuest: Promise<User> | undefined

export function openDevVault(): Promise<User> {
  if (!devGuest) throw new Error('Development access is disabled')
  // StrictMode can mount twice while the first request is still pending.
  pendingGuest ??= restoreOrCreateDevVault().finally(() => { pendingGuest = undefined })
  return pendingGuest
}

async function restoreOrCreateDevVault(): Promise<User> {
  if (localStorage.getItem(TOKEN_KEY) || localStorage.getItem(REFRESH_KEY)) {
    try {
      return (await api.get<User>('/auth/me')).data
    } catch (error) {
      if (!axios.isAxiosError(error) || error.response?.status !== 401) throw error
      clearSession()
    }
  }
  const { data } = await api.post<AuthPayload>('/auth/register', {
    name: 'Development Guest',
    email: `guest-${crypto.randomUUID()}@example.com`,
    password: crypto.randomUUID() + crypto.randomUUID(),
  })
  setSession(data)
  return data.user
}

export function setSession(payload: AuthPayload) {
  localStorage.setItem(TOKEN_KEY, payload.access_token)
  localStorage.setItem(REFRESH_KEY, payload.refresh_token)
}

export function clearSession() {
  localStorage.removeItem(TOKEN_KEY)
  localStorage.removeItem(REFRESH_KEY)
}

export function getErrorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const detail = error.response?.data?.detail
    if (typeof detail === 'string') return detail
    if (detail?.message) return detail.message
    if (error.response?.status === 401) return 'Session expired. Please sign in again.'
    if (!error.response) return 'Network error. Check your connection.'
  }
  return 'Something went wrong. Please try again.'
}
