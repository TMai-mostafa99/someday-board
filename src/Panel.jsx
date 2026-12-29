import { useEffect, useRef, useState } from 'react'
import { cutOut } from './images.js'
import { ask, fromUnsplash, photographer, unsplashHome } from './api.js'
import { stickerById, stickers } from './stickers.js'

const tabs = ['Stickers', 'Uploads', 'Photos', 'Create']
const themes = ['all', ...new Set(stickers.map((s) => s.theme))]

function Thumb({ source, pic, shape, onAdd }) {
  return (
    <button className="thumb" title={pic.name} aria-label={`Add ${pic.name}`} draggable
      onDragStart={(e) => {
        e.dataTransfer.setData('application/x-someday', JSON.stringify({ source, id: pic.id, photo: pic.photo, name: pic.name }))
        const img = e.currentTarget.querySelector('img')
        e.dataTransfer.setDragImage(img, img.width / 2, img.height / 2)
      }}
      onClick={() => onAdd({ ...pic, shape })}>
      <img src={pic.thumb ?? pic.src} alt="" draggable={false} loading="lazy" />
    </button>
  )
}

const ideas = ['Travel', 'Dream home', 'Career', 'Fitness', 'Love', 'Study', 'Money', 'Nature']
const photoTroubles = {
  nokey: 'Photo search isn’t set up yet. Mai needs to add the Unsplash key.',
  badkey: 'Unsplash didn’t accept the key. Mai needs to check it.',
  busy: 'Everyone’s been searching a lot. Try again in a little while.',
}

// Lives above the tabs so results are still there when you come back to them.
function usePhotos() {
  const [state, setState] = useState({ query: '', photos: [], page: 0, more: false, busy: false, trouble: '' })
  const latest = useRef(0)
  const search = async (query, page = 1) => {
    query = query.trim()
    if (!query) return
    const turn = ++latest.current // an older, slower search must not replace a newer one
    setState((s) => ({ ...s, query, busy: true, trouble: '', photos: page === 1 ? [] : s.photos }))
    try {
      const r = await ask('photos', { query, page })
      if (turn !== latest.current) return
      setState((s) => {
        const seen = new Set(s.photos.map((p) => p.id))
        return { ...s, page, more: r.more, busy: false, photos: [...s.photos, ...r.photos.filter((p) => !seen.has(p.id))] }
      })
    } catch (e) {
      if (turn === latest.current) setState((s) => ({ ...s, busy: false, trouble: photoTroubles[e.code] ?? 'The search didn’t work. Check your internet and try again.' }))
    }
  }
  return { ...state, search }
}

function Photos({ found, onAdd }) {
  const { query, photos, page, more, busy, trouble, search } = found
  const [text, setText] = useState(query)
  useEffect(() => { if (!query) search(ideas[0]) }, [])
  const pick = (q) => { setText(q); search(q) }
  return (
    <>
      <form className="find" role="search" onSubmit={(e) => { e.preventDefault(); search(text) }}>
        <input type="search" aria-label="Search photos" placeholder="beach house" maxLength={80} value={text} onChange={(e) => setText(e.target.value)} />
        <button className="primary">Search</button>
      </form>
      <div className="themes">
        {ideas.map((i) => <button key={i} aria-pressed={i === query} onClick={() => pick(i)}>{i}</button>)}
      </div>
      <p className="credit">Photos provided by <a href={unsplashHome} target="_blank" rel="noreferrer">Unsplash</a></p>
      <div className="grid photos">
        {photos.map(({ thumb, alt, ...photo }) => (
          <div key={photo.id} className="mine">
            <Thumb source="photo" shape="photo" onAdd={onAdd} pic={{ id: photo.id, name: alt.slice(0, 60), src: photo.src, thumb, photo }} />
            <a className="by" href={photographer(photo)} target="_blank" rel="noreferrer">{photo.by}</a>
          </div>
        ))}
      </div>
      <p role="status">{trouble || (busy ? 'Looking…' : query && !photos.length ? `Nothing found for “${query}”. Try simpler words.` : '')}</p>
      {more && !busy && <button onClick={() => search(query, page + 1)}>Show more</button>}
    </>
  )
}

const wishes = ['a cozy beach house', 'a golden retriever puppy', 'a stack of books and a coffee', 'a red vintage car', 'a tiny plane over a globe', 'a yoga mat and a plant', 'a graduation cap', 'a strawberry cake']
const makerTroubles = {
  nokey: 'Sticker making isn’t set up yet. Mai needs to add the Cloudflare key.',
  badkey: 'Cloudflare didn’t accept the key. Mai needs to check it.',
  empty: 'We’re out of glitter for today. Try again tomorrow.',
  busy: 'The sticker maker is busy right now. Try again in a minute.',
  refused: 'That one can’t be drawn. Try a different idea.',
  again: 'That drawing didn’t work out. Try again.',
  save: 'Your stickers were drawn but couldn’t be saved. Check your internet.',
}

// Lives above the tabs so drawing carries on while you look at something else.
function useMaker(onMade) {
  const [state, setState] = useState({ turns: [], wish: '', busy: false, trouble: '' })
  const set = (more) => setState((s) => ({ ...s, ...more }))
  const make = async () => {
    const wish = state.wish.trim()
    if (!wish || state.busy) return
    set({ busy: true, trouble: '' })
    try {
      const { images } = await ask('create', { wish })
      const made = await Promise.all(images.map(async (image) => {
        const blob = await cutOut('data:image/jpeg;base64,' + image).catch(() => null)
        return blob && onMade({ name: wish.slice(0, 60), blob }).catch(() => 'unsaved')
      }))
      const ids = made.filter((p) => p?.id).map((p) => p.id)
      const trouble = made.includes('unsaved') ? makerTroubles.save : ids.length ? '' : makerTroubles.again
      setState((s) => ({ ...s, busy: false, trouble, turns: ids.length ? [...s.turns, { wish, ids }] : s.turns }))
    } catch (e) {
      set({ busy: false, trouble: makerTroubles[e.code] ?? 'That didn’t work. Check your internet and try again.' })
    }
  }
  return { ...state, setWish: (wish) => set({ wish }), make }
}

function Mine({ pics, onAdd, onForget }) {
  return (
    <div className="grid">
      {pics.map((p) => (
        <div key={p.id} className="mine">
          <Thumb source="upload" pic={p} shape={p.shape ?? 'photo'} onAdd={onAdd} />
          <button className="link" onClick={() => onForget(p.id)} aria-label={`Remove ${p.name} from ${p.shape === 'sticker' ? 'your stickers' : 'uploads'}`}>Remove</button>
        </div>
      ))}
    </div>
  )
}

function Create({ maker, stickers: mine, onAdd, onForget }) {
  const { turns, wish, busy, trouble, setWish, make } = maker
  const box = useRef(null)
  const recent = new Set(turns.flatMap((t) => t.ids))
  const older = mine.filter((s) => !recent.has(s.id))
  const surprise = () => {
    const others = wishes.filter((w) => w !== wish)
    setWish(others[Math.floor(Math.random() * others.length)])
    box.current.focus()
  }
  return (
    <>
      <p>Describe one thing and get two stickers to choose from.</p>
      <form className="make" onSubmit={(e) => { e.preventDefault(); make() }}>
        <textarea ref={box} aria-label="What should your sticker show?" placeholder="a cozy beach house" rows={3} maxLength={300} disabled={busy} value={wish}
          onChange={(e) => setWish(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); make() } }} />
        <button className="primary wide" disabled={busy || !wish.trim()}>{busy ? 'Drawing…' : 'Create stickers'}</button>
        <button type="button" className="link" disabled={busy} onClick={surprise}>Give me an idea</button>
      </form>
      <p role="status">{trouble || (busy ? 'Drawing your stickers…' : '')}</p>
      {turns.toReversed().map((t) => (
        <div key={t.ids[0]} className="turn">
          <p className="wish">{t.wish}</p>
          <Mine pics={mine.filter((s) => t.ids.includes(s.id))} onAdd={onAdd} onForget={onForget} />
        </div>
      ))}
      {older.length > 0 && <><h3>Your stickers</h3><Mine pics={older} onAdd={onAdd} onForget={onForget} /></>}
    </>
  )
}

export default function Panel({ uploads, onUpload, onAdd, onForget, onMade }) {
  const [tab, setTab] = useState('Stickers')
  const [theme, setTheme] = useState('all')
  const file = useRef(null)
  const found = usePhotos()
  const maker = useMaker(onMade)
  const pictures = uploads.filter((u) => u.shape !== 'sticker')
  return (
    <aside className="panel" aria-label="Pictures">
      <nav>
        {tabs.map((t) => <button key={t} aria-pressed={t === tab} onClick={() => setTab(t)}>{t}</button>)}
      </nav>
      {tab === 'Stickers' && (
        <>
          <div className="themes">
            {themes.map((t) => <button key={t} aria-pressed={t === theme} onClick={() => setTheme(t)}>{t[0].toUpperCase() + t.slice(1)}</button>)}
          </div>
          <div className="grid">
            {stickers.filter((s) => theme === 'all' || s.theme === theme).map((s) => <Thumb key={s.id} source="sticker" pic={s} shape="sticker" onAdd={onAdd} />)}
          </div>
        </>
      )}
      {tab === 'Uploads' && (
        <>
          <button className="primary wide" onClick={() => file.current.click()}>Upload pictures</button>
          <input ref={file} type="file" accept="image/*" multiple hidden onChange={(e) => { onUpload([...e.target.files]); e.target.value = '' }} />
          {pictures.length === 0 && <p>Your pictures will wait here. You can also drop them straight onto the board.</p>}
          <Mine pics={pictures} onAdd={onAdd} onForget={onForget} />
        </>
      )}
      {tab === 'Photos' && <Photos found={found} onAdd={onAdd} />}
      {tab === 'Create' && <Create maker={maker} stickers={uploads.filter((u) => u.shape === 'sticker')} onAdd={onAdd} onForget={onForget} />}
    </aside>
  )
}

// Turns what was dragged back into a picture the board can place.
Panel.find = ({ source, id, photo, name }, uploads) => {
  if (source === 'sticker') return { ...stickerById[id], shape: 'sticker' }
  if (source === 'photo') return { photo, name, src: fromUnsplash(photo), shape: 'photo' }
  return { shape: 'photo', ...uploads.find((u) => u.id === id) }
}
