import { useCallback, useEffect, useRef, useState } from 'react'
import { api } from './api'

// Loads a GET request and keeps its data, error and loading state
export function useApi(path) {
  const [state, setState] = useState({ path: null, data: null, error: null })
  // Number of the newest request, so a late older response is ignored
  const latest = useRef(0)

  // Returns a promise, so callers can stay busy until the new data is in
  const reload = useCallback(() => {
    const id = ++latest.current
    return api(path).then(
      (data) => {
        if (id === latest.current) setState({ path, data, error: null })
      },
      (error) => {
        if (id !== latest.current) return
        // A failed reload keeps the data already on screen
        setState((old) => ({ path, data: old.path === path ? old.data : null, error }))
      },
    )
  }, [path])

  useEffect(() => {
    reload()
  }, [reload])

  // Drop another path's result, so going back to that path shows loading again
  if (state.path !== null && state.path !== path) {
    setState({ path: null, data: null, error: null })
  }

  // The stored result belongs to another path until the new one arrives
  const current = state.path === path
  return {
    data: current ? state.data : null,
    error: current ? state.error : null,
    loading: !current,
    reload,
  }
}
