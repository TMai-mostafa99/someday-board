import { useEffect, useRef } from 'react'
import { photographer, unsplashHome } from './api.js'

export const borderColors = [['White', '#ffffff'], ['Pink', '#ed93b1'], ['Berry', '#993556'], ['Gold', '#fac775'], ['Mint', '#5dcaa5'], ['Sky', '#85b7eb'], ['Lilac', '#afa9ec'], ['Black', '#2c2c2c']]

export function Swatches({ colors, value, onPick, label }) {
  return (
    <div className="swatches" role="group" aria-label={label}>
      {colors.map(([name, c]) => (
        <button key={c} type="button" className="swatch" aria-label={name} title={name} aria-pressed={c === value} style={{ background: c }} onClick={() => onPick(c)} />
      ))}
      <label className="swatch custom" title="Any color">
        <input type="color" aria-label="Any color" value={value} onChange={(e) => onPick(e.target.value)} />
      </label>
    </div>
  )
}

export default function GoalDialog({ item, onChange, onDone, onDelete, onMove, onClose, onCut, cutting, busy }) {
  const ref = useRef(null)
  useEffect(() => {
    const d = ref.current
    d.showModal()
    // On a phone this would throw the keyboard over the whole pop-up.
    if (!matchMedia('(pointer: coarse)').matches) d.querySelector('.field input').focus()
    return () => d.close()
  }, [])
  const photo = item.shape === 'photo'
  return (
    <dialog ref={ref} className="goal" aria-labelledby="goal-title"
      onCancel={(e) => { e.preventDefault(); onClose() }}
      onMouseDown={(e) => e.target === ref.current && onClose()}>
      <form onSubmit={(e) => { e.preventDefault(); onClose() }}>
        <header>
          <h2 id="goal-title">{item.done ? 'You did it!' : 'Your goal'}</h2>
          <button type="button" className="link" onClick={onClose}>Close</button>
        </header>
        <div className="shot">
          <img src={item.src} alt={item.name} className={photo ? '' : 'cut'}
            style={photo ? { border: `${item.border * 0.6}px solid ${item.color}` } : { '--c': item.border ? item.color : 'transparent' }} />
        </div>
        {(photo || item.whole) && (
          <div className="scissors">
            <button type="button" disabled={busy} onClick={onCut}>{item.whole ? 'Put the background back' : 'Cut out'}</button>
            <span role="status">{cutting?.text}</span>
          </div>
        )}
        {item.photo && <p className="credit">Photo by <a href={photographer(item.photo)} target="_blank" rel="noreferrer">{item.photo.by}</a> on <a href={unsplashHome} target="_blank" rel="noreferrer">Unsplash</a></p>}
        <label className="field"><span>Goal</span>
          <input value={item.title} maxLength={80} placeholder="Buy our first home" onChange={(e) => onChange({ title: e.target.value }, 'title')} />
        </label>
        <label className="field"><span>Note</span>
          <textarea rows={2} maxLength={600} value={item.note} placeholder="Why it matters, or the first small step" onChange={(e) => onChange({ note: e.target.value }, 'note')} />
        </label>
        <div className="edge">
          <span>Border</span>
          <Swatches label="Border color" colors={borderColors} value={item.color} onPick={(color) => onChange({ color, ...(item.border ? {} : { border: 10 }) }, 'color')} />
          <label>Thickness
            <input type="range" min="0" max="30" value={item.border} onChange={(e) => onChange({ border: +e.target.value }, 'border')} />
          </label>
        </div>
        <button type="button" className={item.done ? 'wide' : 'primary wide'} onClick={onDone}>{item.done ? 'Not done after all' : 'Mark as done'}</button>
        <footer>
          <button type="button" className="link" onClick={() => onMove('front')}>Bring to front</button>
          <button type="button" className="link" onClick={() => onMove('back')}>Send to back</button>
          <button type="button" className="link" onClick={onDelete}>Delete</button>
        </footer>
      </form>
    </dialog>
  )
}
