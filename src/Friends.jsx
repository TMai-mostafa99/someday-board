import { useEffect, useState } from 'react'
import { ask } from './api.js'

export default function Friends({ onBack }) {
  const [friends, setFriends] = useState(null)
  const [reset, setReset] = useState(null) // { id, password }
  const [sure, setSure] = useState(null) // { id, what }
  const [busy, setBusy] = useState(false)
  const [trouble, setTrouble] = useState('')

  const run = async (work) => {
    setBusy(true)
    setTrouble('')
    try {
      await work()
    } catch {
      setTrouble('That didn’t work. Check your internet and try again.')
    }
    setBusy(false)
  }
  const refresh = async () => setFriends((await ask('friends')).friends)
  useEffect(() => { run(refresh) }, [])

  const confirmed = (f) =>
    run(async () => {
      if (sure.what === 'reset') setReset({ id: f.id, password: (await ask('reset', { id: f.id })).password })
      else await ask('remove', { id: f.id })
      setSure(null)
      await refresh()
    })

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
                {f.must_change_password && ' · waiting for a new password'}
              </span>
            </div>
            {!f.is_admin && sure?.id !== f.id && (
              <div className="does">
                <button disabled={busy} onClick={() => { setReset(null); setSure({ id: f.id, what: 'reset' }) }}>Reset password</button>
                <button className="link" disabled={busy} onClick={() => { setReset(null); setSure({ id: f.id, what: 'remove' }) }}>Remove</button>
              </div>
            )}
            {sure?.id === f.id && (
              <div className="sure">
                <p>{sure.what === 'reset' ? `${f.name}’s current password will stop working.` : `This deletes ${f.name}’s account, board and pictures for good.`}</p>
                <button className="primary" disabled={busy} onClick={() => confirmed(f)}>{busy ? 'Working…' : sure.what === 'reset' ? 'Reset password' : `Remove ${f.name}`}</button>
                <button disabled={busy} onClick={() => setSure(null)}>Cancel</button>
              </div>
            )}
            {reset?.id === f.id && (
              <div className="temporary" role="status">
                <p>Send {f.name} this temporary password. It’s only shown once.</p>
                <code>{reset.password}</code>
                <button onClick={() => navigator.clipboard.writeText(reset.password).catch(() => {})}>Copy</button>
              </div>
            )}
          </li>
        ))}
      </ul>
    </main>
  )
}
