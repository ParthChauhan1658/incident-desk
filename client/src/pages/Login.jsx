import { useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { useAuth } from '../authContext'
import ErrorMessage from '../components/ErrorMessage.jsx'
import Loading from '../components/Loading.jsx'
import { useAction } from '../useAction'

export default function Login() {
  const { user, loading, login } = useAuth()
  const { busy, error, run } = useAction()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')

  if (loading) return <Loading />
  // Also handles the redirect after a successful login
  if (user) return <Navigate to="/" replace />

  function handleSubmit(event) {
    event.preventDefault()
    run(() => login(email, password))
  }

  return (
    <main className="auth">
      <h1>Log in</h1>
      <form className="stack" onSubmit={handleSubmit}>
        <label>
          Email
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </label>
        <label>
          Password
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        </label>
        <ErrorMessage error={error} />
        <button type="submit" disabled={busy}>{busy ? 'Logging in...' : 'Log in'}</button>
      </form>
      <p>No account? <Link to="/signup">Sign up</Link></p>
    </main>
  )
}
