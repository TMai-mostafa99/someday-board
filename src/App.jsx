import { useEffect, useState } from 'react'
import Board from './Board.jsx'
import Opening from './Opening.jsx'
import { loadBoard } from './store.js'

export default function App() {
  const [name, setName] = useState(null)
  const [saved, setSaved] = useState(undefined) // undefined: still loading

  // The board draws text on a canvas, so its font has to be ready first.
  useEffect(() => {
    if (!name) return setSaved(undefined)
    let live = true
    const font = document.fonts.load('40px "Young Serif"').catch(() => {})
    Promise.all([loadBoard().catch(() => null), font]).then(([board]) => live && setSaved(board ?? null))
    return () => { live = false }
  }, [name])

  if (!name) return <Opening onEnter={setName} />
  if (saved === undefined) return <main className="opening" aria-busy="true" />
  return <Board name={name} saved={saved} onLeave={() => setName(null)} />
}
