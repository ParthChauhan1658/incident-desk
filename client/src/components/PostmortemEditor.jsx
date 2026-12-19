import { useState } from 'react'
import { api } from '../api'
import { useAction } from '../useAction'
import ErrorMessage from './ErrorMessage.jsx'

const TEXT_FIELDS = [
  ['summary', 'Summary'],
  ['impact', 'Impact'],
  ['rootCause', 'Root cause'],
]

// Form for the write-up of a resolved incident
export default function PostmortemEditor({ incident, onSaved }) {
  const { busy, error, run } = useAction()
  const [saved, setSaved] = useState(false)
  const [form, setForm] = useState(() => {
    const pm = incident.postmortem ?? {}
    return {
      summary: pm.summary ?? '',
      impact: pm.impact ?? '',
      rootCause: pm.rootCause ?? '',
      actionItems: (pm.actionItems ?? []).join('\n'),
      status: pm.status ?? 'draft',
    }
  })

  function change(field, value) {
    setForm({ ...form, [field]: value })
    setSaved(false)
  }

  function handleSubmit(event) {
    event.preventDefault()
    setSaved(false)
    // One action item per line; the server rejects empty ones
    const actionItems = form.actionItems.split('\n').map((line) => line.trim()).filter(Boolean)
    run(async () => {
      await api(`/incidents/${incident._id}/postmortem`, { method: 'PUT', body: { ...form, actionItems } })
      setSaved(true)
      await onSaved()
    })
  }

  return (
    <form className="stack" onSubmit={handleSubmit}>
      <h2>Post-mortem</h2>
      {/* Locked while saving, so "Saved" never covers newer edits */}
      <fieldset className="stack" disabled={busy}>
      {TEXT_FIELDS.map(([field, label]) => (
        <label key={field}>
          {label}
          <textarea rows={3} value={form[field]} onChange={(e) => change(field, e.target.value)} />
        </label>
      ))}
      <label>
        Action items (one per line)
        <textarea rows={4} value={form.actionItems} onChange={(e) => change('actionItems', e.target.value)} />
      </label>
      <label>
        Status
        <select value={form.status} onChange={(e) => change('status', e.target.value)}>
          <option value="draft">draft</option>
          <option value="final">final</option>
        </select>
      </label>
      </fieldset>
      <ErrorMessage error={error} />
      <div className="row">
        <button type="submit" disabled={busy}>{busy ? 'Saving...' : 'Save'}</button>
        {saved && <span className="muted">Saved</span>}
      </div>
    </form>
  )
}
