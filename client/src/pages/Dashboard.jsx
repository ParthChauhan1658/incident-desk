import ErrorMessage from '../components/ErrorMessage.jsx'
import Loading from '../components/Loading.jsx'
import { useApi } from '../useApi'

function Card({ label, value }) {
  return (
    <div className="card">
      {label}
      <strong>{value}</strong>
    </div>
  )
}

export default function Dashboard() {
  const { data, error, loading } = useApi('/dashboard/summary')
  const minutes = (value) => (value === null ? '-' : `${value} min`)

  return (
    <>
      <h1>Dashboard</h1>
      {loading && <Loading />}
      <ErrorMessage error={error} />
      {data && (
        <>
          <div className="cards">
            <Card label="Open incidents" value={data.openIncidents} />
            <Card label="Total incidents" value={data.totalIncidents} />
            <Card label="Total alerts" value={data.totalAlerts} />
            <Card label="Average MTTA" value={minutes(data.avgMttaMinutes)} />
            <Card label="Average MTTR" value={minutes(data.avgMttrMinutes)} />
            <Card label="Noise reduction" value={`${data.noiseReductionPercent}%`} />
          </div>
          <h2>Open by severity</h2>
          <div className="cards">
            <Card label="Low" value={data.bySeverity.low} />
            <Card label="Medium" value={data.bySeverity.medium} />
            <Card label="High" value={data.bySeverity.high} />
            <Card label="Critical" value={data.bySeverity.critical} />
          </div>
        </>
      )}
    </>
  )
}
