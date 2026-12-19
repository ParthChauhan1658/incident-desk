// Shows the message of a failed request, or nothing
export default function ErrorMessage({ error }) {
  if (!error) return null
  return <p className="error" role="alert">{error.message}</p>
}
