import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import Layout from './components/Layout'
import ProtectedRoute from './components/ProtectedRoute'
import { Spinner } from './components/ui'
import Categories from './pages/Categories'
import ConfirmEmail from './pages/ConfirmEmail'
import Findings from './pages/Findings'
import ForgotPassword from './pages/ForgotPassword'
import Login from './pages/Login'
import NewScan from './pages/NewScan'
import Profile from './pages/Profile'
import Register from './pages/Register'
import ResetPassword from './pages/ResetPassword'
import ScanDetail from './pages/ScanDetail'
import Targets from './pages/Targets'

// Chart-heavy pages are split out so the charting library only loads when needed.
const Dashboard = lazy(() => import('./pages/Dashboard'))
const ScanReport = lazy(() => import('./pages/ScanReport'))

export default function App() {
  return (
    <Suspense fallback={<Spinner />}>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/confirm-email" element={<ConfirmEmail />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/reset-password" element={<ResetPassword />} />

        <Route element={<ProtectedRoute />}>
          <Route path="scans/:id/report" element={<ScanReport />} />
          <Route element={<Layout />}>
            <Route index element={<Dashboard />} />
            <Route path="scans/new" element={<NewScan />} />
            <Route path="scans/:id" element={<ScanDetail />} />
            <Route path="targets" element={<Targets />} />
            <Route path="findings" element={<Findings />} />
            <Route path="categories" element={<Categories />} />
            <Route path="profile" element={<Profile />} />
          </Route>
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  )
}
