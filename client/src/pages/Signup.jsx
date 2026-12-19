import { useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { useAuth } from '../authContext'
import ErrorMessage from '../components/ErrorMessage.jsx'
import Loading from '../components/Loading.jsx'
import { useAction } from '../useAction'

export default function Signup() {
  const { user, loading, signup } = useAuth()
  const { busy, error, run } = useAction()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')

  if (loading) return <Loading />
  // Also handles the redirect after a successful signup
  if (user) return <Navigate to="/" replace />

  function handleSubmit(event) {
    event.preventDefault()
    run(() => signup(name, email, password))
  }

  return (
    <main className="auth">
      <h1>Sign up</h1>
      <form className="stack" onSubmit={handleSubmit}>
        <label>
          Name
          <input value={name} onChange={(e) => setName(e.target.value)} required />
        </label>
        <label>
          Email
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </label>
        <label>
          Password (at least 8 characters)
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} minLength={8} required />
        </label>
        <ErrorMessage error={error} />
        <button type="submit" disabled={busy}>{busy ? 'Signing up...' : 'Sign up'}</button>
      </form>
      <p>Have an account? <Link to="/login">Log in</Link></p>
    </main>
  )
}
