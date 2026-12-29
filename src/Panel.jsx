import { useEffect, useRef, useState } from 'react'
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

export default function Panel({ uploads, onUpload, onAdd, onForget }) {
  const [tab, setTab] = useState('Stickers')
  const [theme, setTheme] = useState('all')
  const file = useRef(null)
  const found = usePhotos()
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
          {uploads.length === 0 && <p>Your pictures will wait here. You can also drop them straight onto the board.</p>}
          <div className="grid">
            {uploads.map((u) => (
              <div key={u.id} className="mine">
                <Thumb source="upload" pic={u} shape="photo" onAdd={onAdd} />
                <button className="link" onClick={() => onForget(u.id)} aria-label={`Remove ${u.name} from uploads`}>Remove</button>
              </div>
            ))}
          </div>
        </>
      )}
      {tab === 'Photos' && <Photos found={found} onAdd={onAdd} />}
      {tab === 'Create' && <p><strong>Sticker making is coming.</strong> You’ll describe a sticker here and Claude will draw it.</p>}
    </aside>
  )
}

// Turns what was dragged back into a picture the board can place.
Panel.find = ({ source, id, photo, name }, uploads) => {
  if (source === 'sticker') return { ...stickerById[id], shape: 'sticker' }
  if (source === 'photo') return { photo, name, src: fromUnsplash(photo), shape: 'photo' }
  return { ...uploads.find((u) => u.id === id), shape: 'photo' }
}
