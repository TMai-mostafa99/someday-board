import { useState } from 'react'
import Opening from './Opening.jsx'

export default function App() {
  const [name, setName] = useState(null)
  if (!name) return <Opening onEnter={setName} />
  return <main className="opening"><h1>{name}’s board goes here</h1></main>
}
