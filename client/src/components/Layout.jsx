import { NavLink, Outlet } from 'react-router-dom'
import { useAuth } from '../authContext'

// Top bar with the navigation, and the current page below it
export default function Layout() {
  const { user, logout } = useAuth()

  return (
    <>
      <header className="topbar">
        <nav>
          <NavLink to="/" end>Dashboard</NavLink>
          <NavLink to="/services">Services</NavLink>
          <NavLink to="/incidents">Incidents</NavLink>
        </nav>
        <div className="row">
          <span>{user.name}</span>
          <button type="button" onClick={logout}>Logout</button>
        </div>
      </header>
      <main>
        <Outlet />
      </main>
    </>
  )
}
