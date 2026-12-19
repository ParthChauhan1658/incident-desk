import { useParams } from 'react-router-dom'
import { api } from '../api'
import AlertList from '../components/AlertList.jsx'
import Badge from '../components/Badge.jsx'
import ErrorMessage from '../components/ErrorMessage.jsx'
import Loading from '../components/Loading.jsx'
import PostmortemEditor from '../components/PostmortemEditor.jsx'
import Timeline from '../components/Timeline.jsx'
import { formatDate } from '../components/format'
import { useAction } from '../useAction'
import { useApi } from '../useApi'

export default function IncidentDetail() {
  const { id } = useParams()
  const detail = useApi(`/incidents/${id}`)
  const alerts = useApi(`/incidents/${id}/alerts`)
  const { busy, error, run } = useAction()
  const incident = detail.data?.incident

  // action is "acknowledge" or "resolve"
  function changeStatus(action) {
    run(async () => {
      try {
        await api(`/incidents/${id}/${action}`, { method: 'POST' })
      } finally {
        // Reload even on failure: someone else may have changed the status
        await Promise.all([detail.reload(), alerts.reload()])
      }
    })
  }

  return (
    <>
      {detail.loading && <Loading />}
      <ErrorMessage error={detail.error} />
      {incident && (
        <>
          <h1>{incident.title}</h1>
          <p className="row">
            <Badge value={incident.severity} />
            <Badge value={incident.status} />
          </p>
          <dl>
            <dt>Service</dt>
            <dd>{incident.service ? `${incident.service.name} (${incident.service.environment})` : '-'}</dd>
            <dt>Alerts</dt>
            <dd>{incident.alertCount}</dd>
            <dt>First seen</dt>
            <dd>{formatDate(incident.firstSeenAt)}</dd>
            <dt>Last seen</dt>
            <dd>{formatDate(incident.lastSeenAt)}</dd>
            <dt>Acknowledged</dt>
            <dd>{formatDate(incident.acknowledgedAt)}</dd>
            <dt>Resolved</dt>
            <dd>{formatDate(incident.resolvedAt)}</dd>
            <dt>Fingerprint</dt>
            <dd>{incident.fingerprint}</dd>
          </dl>

          <div className="row">
            {incident.status === 'triggered' && (
              <button type="button" onClick={() => changeStatus('acknowledge')} disabled={busy}>Acknowledge</button>
            )}
            {incident.status !== 'resolved' && (
              <button type="button" onClick={() => changeStatus('resolve')} disabled={busy}>Resolve</button>
            )}
          </div>
          {busy && <Loading />}
          <ErrorMessage error={error} />

          <h2>Timeline</h2>
          <Timeline entries={incident.timeline} />

          <h2>Alerts</h2>
          {alerts.loading && <Loading />}
          <ErrorMessage error={alerts.error} />
          {alerts.data && <AlertList alerts={alerts.data.alerts} />}

          {incident.status === 'resolved' && (
            <PostmortemEditor key={incident._id} incident={incident} onSaved={detail.reload} />
          )}
        </>
      )}
    </>
  )
}
