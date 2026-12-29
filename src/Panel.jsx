import { useRef, useState } from 'react'
import { stickerById, stickers } from './stickers.js'

const tabs = ['Stickers', 'Uploads', 'Photos', 'Create']
const themes = ['all', ...new Set(stickers.map((s) => s.theme))]

function Thumb({ source, pic, shape, onAdd }) {
  return (
    <button className="thumb" title={pic.name} aria-label={`Add ${pic.name}`} draggable
      onDragStart={(e) => {
        e.dataTransfer.setData('application/x-someday', JSON.stringify({ source, id: pic.id }))
        const img = e.currentTarget.querySelector('img')
        e.dataTransfer.setDragImage(img, img.width / 2, img.height / 2)
      }}
      onClick={() => onAdd({ ...pic, shape })}>
      <img src={pic.src} alt="" draggable={false} />
    </button>
  )
}

export default function Panel({ uploads, onUpload, onAdd, onForget }) {
  const [tab, setTab] = useState('Stickers')
  const [theme, setTheme] = useState('all')
  const file = useRef(null)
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
      {tab === 'Photos' && <p><strong>Photo search is coming.</strong> You’ll be able to search Pexels here for things like “beach house”.</p>}
      {tab === 'Create' && <p><strong>Sticker making is coming.</strong> You’ll describe a sticker here and Claude will draw it.</p>}
    </aside>
  )
}

Panel.find = (source, id, uploads) =>
  source === 'sticker' ? { ...stickerById[id], shape: 'sticker' } : { ...uploads.find((u) => u.id === id), shape: 'photo' }
