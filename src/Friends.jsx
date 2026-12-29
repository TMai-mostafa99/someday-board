import { useEffect, useState } from 'react'
import { ask } from './api.js'

export default function Friends({ onBack }) {
  const [friends, setFriends] = useState(null)
  const [done, setDone] = useState(null) // whose password was just changed
  const [sure, setSure] = useState(null) // { id, what }
  const [busy, setBusy] = useState(false)
  const [trouble, setTrouble] = useState('')

  const run = async (work) => {
    setBusy(true)
    setTrouble('')
    try {
      await work()
    } catch (e) {
      setTrouble(e.code === 'password' ? 'Use 8 to 72 characters, and nothing too easy to guess.' : 'That didn’t work. Check your internet and try again.')
    }
    setBusy(false)
  }
  const refresh = async () => setFriends((await ask('friends')).friends)
  useEffect(() => { run(refresh) }, [])

  const choose = (id, what) => { setTrouble(''); setDone(null); setSure({ id, what }) }
  const confirmed = (e, f) => {
    e.preventDefault()
    const password = new FormData(e.currentTarget).get('password')
    run(async () => {
      await ask(sure.what, { id: f.id, password })
      if (sure.what === 'reset') setDone(f.id)
      setSure(null)
      await refresh()
    })
  }

  return (
    <main className="friends">
      <header>
        <h1>Mai’s friends</h1>
        <button onClick={onBack}>Back to my board</button>
      </header>
      <p className="trouble" role="alert">{trouble}</p>
      {!friends && !trouble && <p>Loading…</p>}
      <ul>
        {friends?.map((f) => (
          <li key={f.id}>
            <div className="who">
              <strong>{f.name}</strong>
              <span>
                {f.is_admin ? 'That’s you' : `Joined ${new Date(f.created_at).toLocaleDateString()}`}
                {` · ${f.stickers_made} ${f.stickers_made === 1 ? 'sticker' : 'stickers'} made with Claude`}
              </span>
            </div>
            {!f.is_admin && sure?.id !== f.id && (
              <div className="does">
                <button disabled={busy} onClick={() => choose(f.id, 'reset')}>Set new password</button>
                <button className="link" disabled={busy} onClick={() => choose(f.id, 'remove')}>Remove</button>
              </div>
            )}
            {sure?.id === f.id && (
              <form className="sure" onSubmit={(e) => confirmed(e, f)}>
                {sure.what === 'reset' ? (
                  <label className="field">
                    <span>New password for {f.name}</span>
                    <input name="password" type="text" required minLength={8} maxLength={72} autoComplete="off" autoFocus />
                  </label>
                ) : (
                  <p>This deletes {f.name}’s account, board and pictures for good.</p>
                )}
                <button className="primary" disabled={busy}>{busy ? 'Working…' : sure.what === 'reset' ? 'Save password' : `Remove ${f.name}`}</button>
                <button type="button" disabled={busy} onClick={() => setSure(null)}>Cancel</button>
              </form>
            )}
            {done === f.id && <p className="changed" role="status">Done. {f.name} can sign in with the new password now.</p>}
          </li>
        ))}
      </ul>
    </main>
  )
}
