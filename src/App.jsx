import { useCallback, useEffect, useState } from 'react'
import Board from './Board.jsx'
import Friends from './Friends.jsx'
import Opening, { NewPassword } from './Opening.jsx'
import { loadBoard, signOut, whoAmI } from './api.js'

export default function App() {
  const [state, setState] = useState({ view: 'loading' })

  // Works out where a visitor belongs. A board that fails to load never opens blank,
  // because saving a blank board would replace the real one.
  const enter = useCallback(async () => {
    try {
      const me = await whoAmI()
      if (!me) return setState({ view: 'opening' })
      if (me.must_change_password) return setState({ view: 'password', me })
      // The board draws text on a canvas, so its font has to be ready first.
      const [saved] = await Promise.all([loadBoard(me.id), document.fonts.load('40px "Young Serif"').catch(() => {})])
      setState({ view: 'board', me, saved })
    } catch {
      setState({ view: 'offline' })
    }
  }, [])
  useEffect(() => { enter() }, [enter])

  const reopen = () => { setState({ view: 'loading' }); enter() }
  const leave = async () => { await signOut(); setState({ view: 'opening' }) }
  const { view, me, saved } = state

  if (view === 'opening') return <Opening onEnter={enter} />
  if (view === 'password') return <NewPassword me={me} onDone={enter} onLeave={leave} />
  if (view === 'board') return <Board me={me} saved={saved} onLeave={leave} onAdmin={() => setState({ view: 'friends', me })} />
  if (view === 'friends') return <Friends onBack={reopen} />
  if (view === 'offline')
    return (
      <main className="opening">
        <section className="ask">
          <h1>We can’t reach your board.</h1>
          <p>Nothing is lost. Check your internet, then try again.</p>
          <button className="primary" onClick={reopen}>Try again</button>
        </section>
      </main>
    )
  return <main className="opening" aria-busy="true" />
}
