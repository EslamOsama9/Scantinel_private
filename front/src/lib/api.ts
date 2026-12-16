import axios, { type AxiosError, type InternalAxiosRequestConfig } from 'axios'
import type { ApiErrorResponse, AuthResponse, UserDto } from '../types'

const baseURL = import.meta.env.VITE_API_BASE_URL?.trim() || ''

export const api = axios.create({
  baseURL,
  headers: { 'Content-Type': 'application/json' },
})

const ACCESS_KEY = 'gradproject.accessToken'
const REFRESH_KEY = 'gradproject.refreshToken'
const USER_KEY = 'gradproject.user'

export const sessionStore = {
  get accessToken(): string | null {
    return localStorage.getItem(ACCESS_KEY)
  },
  get refreshToken(): string | null {
    return localStorage.getItem(REFRESH_KEY)
  },
  getUser(): UserDto | null {
    const raw = localStorage.getItem(USER_KEY)
    if (!raw) return null
    try {
      return JSON.parse(raw) as UserDto
    } catch {
      return null
    }
  },
  save(auth: AuthResponse): void {
    localStorage.setItem(ACCESS_KEY, auth.token)
    localStorage.setItem(REFRESH_KEY, auth.refreshToken)
    localStorage.setItem(USER_KEY, JSON.stringify(auth.user))
  },
  clear(): void {
    localStorage.removeItem(ACCESS_KEY)
    localStorage.removeItem(REFRESH_KEY)
    localStorage.removeItem(USER_KEY)
  },
}

let inFlightRefresh: Promise<string | null> | null = null

function refreshAccessToken(): Promise<string | null> {
  if (!inFlightRefresh) {
    inFlightRefresh = (async () => {
      const refreshToken = sessionStore.refreshToken
      if (!refreshToken) return null
      try {
        const { data } = await axios.post<AuthResponse>(
          `${baseURL}/api/auth/refresh`,
          { refreshToken },
          { headers: { 'Content-Type': 'application/json' } },
        )
        sessionStore.save(data)
        return data.token
      } catch {
        sessionStore.clear()
        window.dispatchEvent(new Event('auth:session-expired'))
        return null
      }
    })().finally(() => {
      inFlightRefresh = null
    })
  }
  return inFlightRefresh
}

api.interceptors.request.use((config) => {
  const token = sessionStore.accessToken
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError<ApiErrorResponse>) => {
    type RetryConfig = InternalAxiosRequestConfig & { _retried?: boolean }
    const config = error.config as RetryConfig | undefined

    const isAuthEndpoint = config?.url?.includes('/api/auth/') ?? false
    if (
      error.response?.status === 401 &&
      config &&
      !isAuthEndpoint &&
      !config._retried &&
      sessionStore.refreshToken
    ) {
      config._retried = true
      const token = await refreshAccessToken()
      if (token) {
        config.headers.Authorization = `Bearer ${token}`
        return api.request(config)
      }
    }
    return Promise.reject(error)
  },
)

/** Reads the message from a ProblemDetails body: `[code, description]` or `{ field: [messages] }`. */
function problemMessage(data: ApiErrorResponse | undefined): string | null {
  const errors = data?.errors
  if (!errors) return null
  if (Array.isArray(errors)) return errors[1] ?? errors[0] ?? null
  const first = Object.values(errors).flat()[0]
  return first ?? data?.title ?? null
}

export function errorMessage(error: unknown, fallback = 'Something went wrong. Please try again.'): string {
  if (axios.isAxiosError<ApiErrorResponse>(error)) {
    const data = error.response?.data
    const problem = problemMessage(data)
    if (problem) return problem
    if (data?.error) return data.error
    if (data?.message) return data.message
    if (error.response?.status === 401) return 'Your session has expired. Please login again.'
    if (error.response?.status === 403) return 'You do not have access to this resource.'
    if (error.response?.status === 404) return 'Not found.'
    if (!error.response) return 'Cannot reach the API. Is the backend running?'
  }
  return error instanceof Error ? error.message : fallback
}
