import { useState } from 'react'

// Tracks a button's request: busy while it runs, error if it fails
export function useAction() {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)

  async function run(action) {
    setBusy(true)
    setError(null)
    try {
      await action()
    } catch (err) {
      setError(err)
    } finally {
      setBusy(false)
    }
  }

  return { busy, error, run }
}
