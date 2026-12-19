import ErrorMessage from '../components/ErrorMessage.jsx'
import Loading from '../components/Loading.jsx'
import ServiceForm from '../components/ServiceForm.jsx'
import ServiceItem from '../components/ServiceItem.jsx'
import { useApi } from '../useApi'

export default function Services() {
  const { data, error, loading, reload } = useApi('/services')

  return (
    <>
      <h1>Services</h1>
      <ServiceForm onCreated={reload} />
      <h2>Your services</h2>
      {loading && <Loading />}
      <ErrorMessage error={error} />
      {data && data.services.length === 0 && <p className="muted">No services yet.</p>}
      <div className="stack">
        {data?.services.map((service) => (
          <ServiceItem key={service._id} service={service} onChanged={reload} />
        ))}
      </div>
    </>
  )
}
