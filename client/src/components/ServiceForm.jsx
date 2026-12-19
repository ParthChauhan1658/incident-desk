import { useState } from 'react'
import { api } from '../api'
import { useAction } from '../useAction'
import ErrorMessage from './ErrorMessage.jsx'

// Creates a service, then asks the page to reload the list
export default function ServiceForm({ onCreated }) {
  const { busy, error, run } = useAction()
  const [name, setName] = useState('')
  const [environment, setEnvironment] = useState('prod')
  const [ownerName, setOwnerName] = useState('')

  function handleSubmit(event) {
    event.preventDefault()
    run(async () => {
      await api('/services', { method: 'POST', body: { name, environment, ownerName } })
      setName('')
      setOwnerName('')
      await onCreated()
    })
  }

  return (
    <form className="card stack" onSubmit={handleSubmit}>
      <div className="row">
        <label>
          Name
          <input value={name} onChange={(e) => setName(e.target.value)} required />
        </label>
        <label>
          Environment
          <select value={environment} onChange={(e) => setEnvironment(e.target.value)}>
            <option value="prod">prod</option>
            <option value="staging">staging</option>
            <option value="dev">dev</option>
          </select>
        </label>
        <label>
          Owner name
          <input value={ownerName} onChange={(e) => setOwnerName(e.target.value)} />
        </label>
        <button type="submit" disabled={busy}>{busy ? 'Creating...' : 'Create service'}</button>
      </div>
      <ErrorMessage error={error} />
    </form>
  )
}
