import { formatDate } from './format'

// The incident's history, oldest first
export default function Timeline({ entries }) {
  if (entries.length === 0) return <p className="muted">No events yet.</p>

  return (
    <ul>
      {entries.map((entry) => (
        <li key={entry._id}>
          <span className="muted">{formatDate(entry.at)}</span> {entry.message}
        </li>
      ))}
    </ul>
  )
}
