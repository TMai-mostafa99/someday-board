import { useCallback, useEffect, useReducer, useRef, useState } from 'react'

// Saves a moment after each change, one request at a time, and keeps retrying if the internet drops.
export function useAutosave(value, save, uploading) {
  const [status, setStatus] = useState('saved') // saved, saving or stuck
  const latest = useRef(value)
  const stored = useRef(null)
  const running = useRef(null)
  latest.current = value

  const flush = useCallback(() => {
    running.current ??= (async () => {
      await null // lets running.current be set before this can finish
      try {
        while (stored.current !== latest.current) {
          const now = latest.current
          await save(now)
          stored.current = now
        }
        setStatus('saved')
        return true
      } catch {
        setStatus('stuck')
        return false
      } finally {
        running.current = null
      }
    })()
    return running.current
  }, [save])

  useEffect(() => {
    if (stored.current === value) return
    setStatus((s) => (s === 'stuck' ? s : 'saving'))
    const t = setTimeout(flush, 700)
    return () => clearTimeout(t)
  }, [value, flush])

  useEffect(() => {
    if (status !== 'stuck') return
    const t = setInterval(flush, 5000)
    return () => clearInterval(t)
  }, [status, flush])

  useEffect(() => {
    if (status === 'saved' && !uploading) return
    const warn = (e) => e.preventDefault()
    addEventListener('beforeunload', warn)
    return () => removeEventListener('beforeunload', warn)
  }, [status, uploading])

  // The Save button writes even when nothing changed, so pressing it always does something.
  const saveNow = () => {
    stored.current = null
    setStatus((s) => (s === 'stuck' ? s : 'saving'))
    return flush()
  }

  return { status, flush, saveNow }
}

// Items with undo. Edits that share a key (typing, sliding) collapse into one undo step.
function reducer(state, a) {
  const { past, items, future } = state
  if (a.type === 'undo')
    return past.length ? { past: past.slice(0, -1), items: past.at(-1), future: [items, ...future] } : state
  if (a.type === 'redo')
    return future.length ? { past: [...past, items], items: future[0], future: future.slice(1) } : state
  const next = a.change(items)
  if (next === items) return state
  const merge = a.key && a.key === state.key
  return { past: merge ? past : [...past, items].slice(-80), items: next, future: [], key: a.key }
}

export function useItems(initial) {
  const [state, dispatch] = useReducer(reducer, { past: [], items: initial, future: [] })
  const change = (fn, key) => dispatch({ type: 'change', change: fn, key })
  return {
    items: state.items,
    canUndo: state.past.length > 0,
    canRedo: state.future.length > 0,
    change,
    patch: (id, p, key) => change((all) => all.map((i) => (i.id === id ? { ...i, ...p } : i)), key),
    undo: () => dispatch({ type: 'undo' }),
    redo: () => dispatch({ type: 'redo' }),
  }
}
