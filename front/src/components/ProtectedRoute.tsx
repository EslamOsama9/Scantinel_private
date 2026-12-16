import { Navigate, Outlet } from 'react-router-dom'
import { useAuth } from '../lib/auth'

export default function ProtectedRoute() {
  const { isAuthenticated } = useAuth()

  // No return-path state: a new login always lands on the dashboard.
  return isAuthenticated ? <Outlet /> : <Navigate to="/login" replace />
}
