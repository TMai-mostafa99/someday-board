import { useReducer } from 'react'

// Temporary home for the board until Supabase is connected: this browser's own storage.
const open = () =>
  new Promise((ok, no) => {
    const r = indexedDB.open('someday-board', 1)
    r.onupgradeneeded = () => r.result.createObjectStore('kv')
    r.onsuccess = () => ok(r.result)
    r.onerror = () => no(r.error)
  })

async function run(mode, action) {
  const db = await open()
  try {
    return await new Promise((ok, no) => {
      const tx = db.transaction('kv', mode)
      const req = action(tx.objectStore('kv'))
      tx.oncomplete = () => ok(req.result)
      tx.onabort = tx.onerror = () => no(tx.error)
    })
  } finally {
    db.close()
  }
}

export const loadBoard = () => run('readonly', (s) => s.get('board'))
export const saveBoard = (board) => run('readwrite', (s) => s.put(board, 'board'))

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
