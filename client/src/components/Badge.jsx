// Colored label for a severity or a status
export default function Badge({ value }) {
  return <span className={`badge badge-${value}`}>{value}</span>
}
