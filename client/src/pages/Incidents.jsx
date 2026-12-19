import { useState } from 'react'
import ErrorMessage from '../components/ErrorMessage.jsx'
import IncidentFilters from '../components/IncidentFilters.jsx'
import IncidentTable from '../components/IncidentTable.jsx'
import Loading from '../components/Loading.jsx'
import { useApi } from '../useApi'

const LIMIT = 20

export default function Incidents() {
  const [filters, setFilters] = useState({ status: '', severity: '', service: '' })
  const [page, setPage] = useState(1)

  // Only the filters that are set go in the query
  const query = new URLSearchParams({ page, limit: LIMIT })
  for (const [key, value] of Object.entries(filters)) {
    if (value) query.set(key, value)
  }

  const incidents = useApi(`/incidents?${query}`)
  const services = useApi('/services')
  const serviceList = services.data?.services ?? []
  const data = incidents.data
  const pages = data ? Math.max(1, Math.ceil(data.total / data.limit)) : 1

  function changeFilters(next) {
    setFilters(next)
    setPage(1)
  }

  return (
    <>
      <h1>Incidents</h1>
      <IncidentFilters filters={filters} services={serviceList} onChange={changeFilters} />
      {services.loading && <Loading />}
      <ErrorMessage error={services.error} />
      {incidents.loading && <Loading />}
      <ErrorMessage error={incidents.error} />
      {data && <IncidentTable incidents={data.incidents} services={serviceList} />}
      <div className="row">
        <button type="button" onClick={() => setPage(page - 1)} disabled={incidents.loading || page <= 1}>
          Prev
        </button>
        <span>
          Page {page}
          {data && ` of ${pages} (${data.total} total)`}
        </span>
        <button type="button" onClick={() => setPage(page + 1)} disabled={!data || page >= pages}>
          Next
        </button>
      </div>
    </>
  )
}
