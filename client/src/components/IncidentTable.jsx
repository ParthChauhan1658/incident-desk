import { Link, useNavigate } from 'react-router-dom'
import Badge from './Badge.jsx'
import { formatDate } from './format'

export default function IncidentTable({ incidents, services }) {
  const navigate = useNavigate()
  // The list gives only the service id, so look up the name
  const names = new Map(services.map((service) => [service._id, service.name]))

  if (incidents.length === 0) return <p className="muted">No incidents found.</p>

  // The whole row is clickable; the title link handles its own click
  function openRow(event, id) {
    if (!event.target.closest('a')) navigate(`/incidents/${id}`)
  }

  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Title</th>
            <th>Service</th>
            <th>Severity</th>
            <th>Status</th>
            <th>Alerts</th>
            <th>Last seen</th>
          </tr>
        </thead>
        <tbody>
          {incidents.map((incident) => (
            <tr key={incident._id} className="clickable" onClick={(e) => openRow(e, incident._id)}>
              <td><Link to={`/incidents/${incident._id}`}>{incident.title}</Link></td>
              <td>{names.get(incident.service) ?? '-'}</td>
              <td><Badge value={incident.severity} /></td>
              <td><Badge value={incident.status} /></td>
              <td>{incident.alertCount}</td>
              <td>{formatDate(incident.lastSeenAt)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
