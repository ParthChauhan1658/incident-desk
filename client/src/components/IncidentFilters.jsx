// One dropdown with an "All" choice
function Filter({ label, value, options, onChange }) {
  return (
    <label>
      {label}
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">All</option>
        {options.map((option) => (
          <option key={option.value} value={option.value}>{option.label}</option>
        ))}
      </select>
    </label>
  )
}

const toOptions = (values) => values.map((value) => ({ value, label: value }))

export default function IncidentFilters({ filters, services, onChange }) {
  const set = (key) => (value) => onChange({ ...filters, [key]: value })

  return (
    <div className="row">
      <Filter
        label="Status"
        value={filters.status}
        options={toOptions(['triggered', 'acknowledged', 'resolved'])}
        onChange={set('status')}
      />
      <Filter
        label="Severity"
        value={filters.severity}
        options={toOptions(['low', 'medium', 'high', 'critical'])}
        onChange={set('severity')}
      />
      <Filter
        label="Service"
        value={filters.service}
        options={services.map((service) => ({ value: service._id, label: `${service.name} (${service.environment})` }))}
        onChange={set('service')}
      />
    </div>
  )
}
