import { Navigate, Outlet } from 'react-router-dom'
import { useAuth } from '../authContext'
import Loading from './Loading.jsx'

// Shows the child routes only to a signed-in user
export default function ProtectedRoute() {
  const { user, loading } = useAuth()
  if (loading) return <Loading />
  if (!user) return <Navigate to="/login" replace />
  return <Outlet />
}
