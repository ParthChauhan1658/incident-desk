import Badge from './Badge.jsx'
import { formatDate } from './format'

export default function AlertList({ alerts }) {
  if (alerts.length === 0) return <p className="muted">No alerts.</p>

  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Received</th>
            <th>Title</th>
            <th>Severity</th>
            <th>Source</th>
            <th>Message</th>
          </tr>
        </thead>
        <tbody>
          {alerts.map((alert) => (
            <tr key={alert._id}>
              <td>{formatDate(alert.receivedAt)}</td>
              <td>{alert.title}</td>
              <td><Badge value={alert.severity} /></td>
              <td>{alert.source || '-'}</td>
              <td>{alert.message || '-'}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {/* The API returns at most the 50 newest alerts */}
      {alerts.length === 50 && <p className="muted">Showing the 50 newest alerts.</p>}
    </div>
  )
}
