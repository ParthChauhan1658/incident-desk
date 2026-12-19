import { useState } from 'react'
import { api } from '../api'
import { useAction } from '../useAction'
import ErrorMessage from './ErrorMessage.jsx'
import Loading from './Loading.jsx'

const SAMPLE_ALERT = {
  title: 'High CPU usage',
  severity: 'high',
  source: 'curl',
  message: 'CPU is above 90 percent',
}

// One service with its ingest URL and actions
export default function ServiceItem({ service, onChanged }) {
  // All three buttons share this, so only one action runs at a time
  const { busy, error, run } = useAction()
  const [copied, setCopied] = useState(false)
  const ingestUrl = `${window.location.origin}/api/ingest/${service.ingestToken}`

  function copyCurl() {
    const command = `curl -X POST '${ingestUrl}' -H 'Content-Type: application/json' -d '${JSON.stringify(SAMPLE_ALERT)}'`
    setCopied(false)
    run(async () => {
      await navigator.clipboard.writeText(command)
      setCopied(true)
    })
  }

  function rotateToken() {
    if (!window.confirm(`Rotate the token of ${service.name}? The old URL will stop working.`)) return
    setCopied(false)
    run(async () => {
      await api(`/services/${service._id}/rotate-token`, { method: 'POST' })
      await onChanged()
    })
  }

  function remove() {
    if (!window.confirm(`Delete ${service.name}? Its incidents and alerts are deleted too.`)) return
    run(async () => {
      await api(`/services/${service._id}`, { method: 'DELETE' })
      await onChanged()
    })
  }

  return (
    <div className="card stack">
      <div>
        <h3>{service.name}</h3>
        <span className="muted">
          {service.environment}
          {service.ownerName && ` · ${service.ownerName}`}
        </span>
      </div>
      <code>{ingestUrl}</code>
      <div className="row">
        <button type="button" onClick={copyCurl} disabled={busy}>Copy curl</button>
        <button type="button" onClick={rotateToken} disabled={busy}>Rotate token</button>
        <button type="button" className="danger" onClick={remove} disabled={busy}>Delete</button>
        {copied && <span className="muted">Copied</span>}
      </div>
      {busy && <Loading />}
      <ErrorMessage error={error} />
    </div>
  )
}
