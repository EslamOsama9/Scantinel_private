import { useQueryClient } from '@tanstack/react-query'
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { api, sessionStore } from './api'
import type { AuthResponse, UserDto } from '../types'

interface AuthContextValue {
  user: UserDto | null
  isAuthenticated: boolean
  login: (email: string, password: string) => Promise<void>
  confirmEmail: (email: string, token: string) => Promise<void>
  changePassword: (currentPassword: string, newPassword: string) => Promise<string>
  logout: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient()
  const [user, setUser] = useState<UserDto | null>(() => sessionStore.getUser())

  useEffect(() => {
    const onExpired = () => {
      queryClient.clear()
      setUser(null)
    }
    window.addEventListener('auth:session-expired', onExpired)
    return () => window.removeEventListener('auth:session-expired', onExpired)
  }, [queryClient])

  const persist = useCallback((auth: AuthResponse) => {
    // Query keys are not user-scoped: never let a new account see cached data
    // fetched with the previous account's token.
    sessionStore.save(auth)
    queryClient.clear()
    setUser(auth.user)
  }, [queryClient])

  const login = useCallback(
    async (email: string, password: string) => {
      const { data } = await api.post<AuthResponse>('/api/auth/login', { email, password })
      persist(data)
    },
    [persist],
  )

  const confirmEmail = useCallback(
    async (email: string, token: string) => {
      const { data } = await api.post<AuthResponse>('/api/auth/confirm-email', { email, token })
      persist(data)
    },
    [persist],
  )

  const changePassword = useCallback(async (currentPassword: string, newPassword: string) => {
    const { data } = await api.post<{ message: string }>('/api/me/change-password', {
      currentPassword,
      newPassword,
    })
    return data.message
  }, [])

  const logout = useCallback(async () => {
    const refreshToken = sessionStore.refreshToken
    try {
      if (refreshToken) await api.post('/api/auth/logout', { refreshToken })
    } catch {
      // Local logout must succeed even if the API call fails.
    } finally {
      sessionStore.clear()
      queryClient.clear()
      setUser(null)
    }
  }, [queryClient])

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isAuthenticated: user !== null && sessionStore.accessToken !== null,
      login,
      confirmEmail,
      changePassword,
      logout,
    }),
    [user, login, confirmEmail, changePassword, logout],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth must be used inside <AuthProvider>')
  return context
}
