import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Konva from 'konva'
import { Layer, Rect, Stage, Transformer } from 'react-konva'
import { ImageItem, TextItem } from './Items.jsx'
import GoalDialog, { Swatches } from './GoalDialog.jsx'
import Panel from './Panel.jsx'
import { confetti } from './confetti.js'
import { cutSubject, loadImage, readUpload } from './images.js'
import { ask, saveBoard, uploadPicture, wholePicture } from './api.js'
import { useAutosave, useItems } from './store.js'

Konva.dragDistance = 5 // a small wobble still counts as a click

const W = 1600
const H = 900
const touch = matchMedia('(pointer: coarse)').matches
const uid = () => crypto.randomUUID()
const textColors = [['Plum', '#4b1528'], ['Berry', '#993556'], ['Orange', '#d85a30'], ['Green', '#0f6e56'], ['Blue', '#185fa5'], ['Black', '#2c2c2c']]

// Phones zoom the whole page into any box with letters under 16px, so small text is typed at 16 and shrunk.
const typing = (size) => (size < 16 ? { fontSize: 16, scale: `${size / 16}` } : { fontSize: size })

export const starterItems = (name) => {
  const now = new Date()
  const year = now.getFullYear() + (now.getMonth() > 5 ? 1 : 0)
  return [{ id: uid(), type: 'text', text: `${name}’s ${year}`, x: 70, y: 50, rotation: 0, size: 76, color: '#4b1528' }]
}

export default function Board({ me, saved, onLeave, onAdmin }) {
  const { items, change, patch, undo, redo, canUndo, canRedo } = useItems(saved?.items ?? starterItems(me.name))
  const [uploads, setUploads] = useState(saved?.uploads ?? [])
  const [selected, setSelected] = useState(null)
  const [open, setOpen] = useState(null)
  const [editing, setEditing] = useState(null)
  const [fresh, setFresh] = useState(null)
  const [message, setMessage] = useState('')
  const [uploading, setUploading] = useState(0)
  const [cutting, setCutting] = useState(null) // { id, busy, text }
  const [scale, setScale] = useState(0)
  const area = useRef(null)
  const paper = useRef(null)
  const layer = useRef(null)
  const handles = useRef(null)

  const active = items.find((i) => i.id === selected)
  const opened = items.find((i) => i.id === open)
  const written = items.find((i) => i.id === editing)
  const goals = items.filter((i) => i.title || i.done)
  const achieved = goals.filter((i) => i.done).length

  useEffect(() => {
    const ro = new ResizeObserver(([e]) => setScale(Math.max(0.1, Math.min(e.contentRect.width / W, e.contentRect.height / H))))
    ro.observe(area.current)
    return () => ro.disconnect()
  }, [])

  const board = useMemo(() => ({ items, uploads }), [items, uploads])
  const { status, flush, saveNow } = useAutosave(board, useCallback((b) => saveBoard(me.id, b), [me.id]), uploading > 0)
  const leave = async (go) => {
    if (((await flush()) && !uploading) || confirm('Your last changes aren’t saved yet. Leave anyway?')) go()
  }

  // Images appear a moment after they load, so keep looking for the node until it exists.
  useEffect(() => {
    let frame
    const attach = () => {
      const node = selected && !editing ? layer.current?.findOne('#' + selected) : null
      handles.current?.nodes(node ? [node] : [])
      if (!node && active && !editing) frame = requestAnimationFrame(attach)
    }
    attach()
    return () => cancelAnimationFrame(frame)
  }, [selected, editing, items, scale > 0])

  const remove = (id) => {
    change((all) => all.filter((i) => i.id !== id))
    setSelected(null)
    setOpen(null)
  }

  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); saveNow(); return }
      if (open || editing || e.target.closest('input, textarea')) return
      const mod = e.ctrlKey || e.metaKey
      const key = e.key.toLowerCase()
      if (mod && (key === 'y' || (key === 'z' && e.shiftKey))) { e.preventDefault(); redo() }
      else if (mod && key === 'z') { e.preventDefault(); undo() }
      else if (active && (key === 'delete' || key === 'backspace')) { e.preventDefault(); remove(active.id) }
      else if (key === 'escape') setSelected(null)
    }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  })

  const place = async (pic, at) => {
    const img = await loadImage(pic.src).catch(() => null)
    if (!img) return setMessage('That picture didn’t load. Check your internet and try again.')
    setMessage('')
    const { use, ...photo } = pic.photo ?? {}
    if (use) ask('photo-used', { use }).catch(() => {}) // only a courtesy count for the photographer
    const ratio = img.naturalWidth / img.naturalHeight || 1
    const big = pic.shape === 'photo' ? 380 : 240
    const w = ratio >= 1 ? big : big * ratio
    const jitter = () => (Math.random() - 0.5) * 160
    const item = {
      id: uid(), type: 'image', src: pic.src, name: pic.name, shape: pic.shape,
      ...(pic.path ? { path: pic.path } : pic.photo ? { photo } : { sticker: pic.id }),
      x: at?.x ?? W / 2 + jitter(), y: at?.y ?? H / 2 + jitter(), w, h: w / ratio,
      rotation: Math.round((Math.random() - 0.5) * 10), color: '#ffffff', border: 10, title: '', note: '', done: false,
    }
    change((all) => [...all, item])
    setSelected(item.id)
  }

  const upload = async (files, at) => {
    setMessage('')
    files = [...files]
    setUploading((n) => n + files.length)
    for (const file of files) {
      let read
      try {
        read = await readUpload(file)
      } catch {
        setMessage(`“${file.name}” couldn’t be opened. Try a JPG, PNG or WebP picture.`)
        setUploading((n) => n - 1)
        continue
      }
      try {
        const pic = { ...(await uploadPicture(me.id, read.blob)), id: uid(), name: read.name, shape: 'photo' }
        setUploads((u) => [pic, ...u])
        if (at) await place(pic, at)
      } catch {
        setMessage(`“${file.name}” couldn’t be uploaded. Check your internet and try again.`)
      }
      setUploading((n) => n - 1)
    }
  }

  // Stickers cost credit, so each one is kept straight away.
  const keepSticker = async ({ name, blob }) => {
    setUploading((n) => n + 1)
    try {
      const pic = { ...(await uploadPicture(me.id, blob)), id: uid(), name, shape: 'sticker' }
      setUploads((u) => [pic, ...u])
      return pic
    } finally {
      setUploading((n) => n - 1)
    }
  }

  const onDrop = (e) => {
    e.preventDefault()
    const box = paper.current.getBoundingClientRect()
    const at = { x: Math.min(W, Math.max(0, (e.clientX - box.left) / scale)), y: Math.min(H, Math.max(0, (e.clientY - box.top) / scale)) }
    if (e.dataTransfer.files.length) return upload(e.dataTransfer.files, at)
    try {
      const dragged = JSON.parse(e.dataTransfer.getData('application/x-someday'))
      place(Panel.find(dragged, uploads), at)
    } catch { /* something else was dropped */ }
  }

  const addText = () => {
    const item = { id: uid(), type: 'text', text: '', x: W / 2 - 160, y: H / 2 - 40, rotation: 0, size: 56, color: '#4b1528' }
    change((all) => [...all, item], 'text' + item.id)
    setSelected(item.id)
    setEditing(item.id)
  }

  const finishText = () => {
    if (!written.text.trim()) remove(written.id)
    setEditing(null)
  }

  const toggleDone = () => {
    const done = !opened.done
    patch(opened.id, { done })
    setFresh(done ? opened.id : null)
    setOpen(null)
    if (done) {
      const box = paper.current.getBoundingClientRect()
      confetti(box.left + opened.x * scale, box.top + opened.y * scale)
    }
  }

  // Swaps a picture for its cut-out, or back, without the subject moving on the board.
  const swap = (id, next) => change((all) => all.map((i) => (i.id === id ? next(i) : i)))
  const shifted = (i, dx, dy) => {
    const a = (i.rotation * Math.PI) / 180
    return { x: i.x + dx * Math.cos(a) - dy * Math.sin(a), y: i.y + dx * Math.sin(a) + dy * Math.cos(a) }
  }

  const cutOut = async ({ id, src }) => {
    const say = (text) => setCutting({ id, busy: true, text })
    say('Cutting out…')
    let cut
    try {
      cut = await cutSubject(src, (p) => say(p === null ? 'Cutting out…' : `Getting the scissors, just this once… ${Math.round(p * 100)}%`))
    } catch (e) {
      return setCutting({ id, text: e.message === 'nothing found' ? 'I couldn’t find one clear thing to cut out. Try another picture.' : 'The cut-out didn’t work. Check your internet and try again.' })
    }
    setUploading((n) => n + 1)
    try {
      const pic = await uploadPicture(me.id, cut.blob)
      await loadImage(pic.src)
      swap(id, (i) => {
        if (i.shape !== 'photo') return i
        const dx = (cut.left + cut.width / 2 - 0.5) * i.w
        const dy = (cut.top + cut.height / 2 - 0.5) * i.h
        const whole = { w: i.w, h: i.h, dx, dy, ...(i.path && { path: i.path }) }
        return { ...i, ...pic, ...shifted(i, dx, dy), w: i.w * cut.width, h: i.h * cut.height, shape: 'sticker', whole, cutWidth: i.w * cut.width }
      })
      setCutting(null)
    } catch {
      setCutting({ id, text: 'The cut-out couldn’t be saved. Check your internet and try again.' })
    } finally {
      setUploading((n) => n - 1)
    }
  }

  const putBack = async (item) => {
    const src = await wholePicture(item).catch(() => null)
    if (!src) return setCutting({ id: item.id, text: 'The full picture didn’t load. Check your internet and try again.' })
    setCutting(null)
    swap(item.id, ({ whole, cutWidth, path, ...i }) => {
      if (!whole) return i
      const k = i.w / cutWidth // it may have been resized since
      return { ...i, src, ...(whole.path && { path: whole.path }), ...shifted(i, -whole.dx * k, -whole.dy * k), w: whole.w * k, h: whole.h * k, shape: 'photo' }
    })
  }

  const move = (where) =>
    change((all) => {
      const rest = all.filter((i) => i.id !== opened.id)
      return where === 'front' ? [...rest, opened] : [opened, ...rest]
    })

  const download = () => {
    const url = layer.current.toDataURL({ x: 0, y: 0, width: W * scale, height: H * scale + 0.01, pixelRatio: 1920 / (W * scale) })
    Object.assign(document.createElement('a'), { href: url, download: 'someday-board.png' }).click()
  }

  // Touching the canvas doesn’t move focus the way a mouse click does, so finish any typing first.
  const touched = (e) => { document.activeElement?.blur(); clear(e) }
  const clear = (e) => (e.target === e.target.getStage() || e.target.name() === 'paper') && setSelected(null)

  return (
    <div className="app">
      <header className="bar">
        <h1>Someday Board</h1>
        <span className="count" role="status">{goals.length > 0 && `${achieved} of ${goals.length} achieved`}</span>
        <span className={`save ${status}`} role="status">{uploading > 0 ? 'Uploading…' : { saved: 'Saved', saving: 'Saving…', stuck: 'Not saved, retrying…' }[status]}</span>
        <button onClick={saveNow} disabled={status === 'saving'}>Save</button>
        <button onClick={undo} disabled={!canUndo}>Undo</button>
        <button onClick={redo} disabled={!canRedo}>Redo</button>
        <button onClick={addText}>Add text</button>
        <button className="primary" onClick={download}>Download</button>
        {me.is_admin && <button className="admin" onClick={() => leave(onAdmin)}>Friends</button>}
        <button className="link" onClick={() => leave(onLeave)}>Sign out</button>
      </header>
      <Panel onMade={keepSticker} uploads={uploads} onUpload={upload} onAdd={place} onForget={(id) => setUploads((u) => u.filter((p) => p.id !== id))} />
      <main className="area" onDragOver={(e) => e.preventDefault()} onDrop={onDrop}>
        <div className="fit" ref={area}>
          {scale > 0 && (
            <div className="paper" ref={paper} style={{ width: W * scale, height: H * scale }}>
              <Stage width={W * scale} height={H * scale} scale={{ x: scale, y: scale }} onMouseDown={clear} onTouchStart={touched}>
                <Layer ref={layer}>
                  <Rect name="paper" width={W} height={H} fill="#f7f5f1" />
                  {items.map((item) => {
                    const shared = { key: item.id, item, onSelect: () => setSelected(item.id), onChange: (p) => patch(item.id, p) }
                    const { key, ...props } = shared
                    return item.type === 'text'
                      ? <TextItem key={key} {...props} hidden={editing === item.id} onEdit={() => setEditing(item.id)} />
                      : <ImageItem key={key} {...props} fresh={fresh === item.id} onOpen={() => setOpen(item.id)} />
                  })}
                </Layer>
                <Layer>
                  <Transformer ref={handles} keepRatio flipEnabled={false} enabledAnchors={['top-left', 'top-right', 'bottom-left', 'bottom-right']}
                    rotationSnaps={[0, 90, 180, 270]} rotateAnchorOffset={26} anchorSize={13} anchorCornerRadius={7} padding={touch ? 9 : 4}
                    borderStroke="#993556" borderDash={[5, 4]} anchorStroke="#993556" anchorFill="#fff"
                    boundBoxFunc={(old, next) => (next.width < 24 || next.height < 16 ? old : next)} />
                </Layer>
              </Stage>
              {items.length === 0 && <p className="empty">{touch ? 'Tap' : 'Drag'} something {touch ? '' : 'here '}that you want to come true.</p>}
              {written && (
                <textarea className="write" autoFocus aria-label="Text on your board" placeholder="Type here" value={written.text}
                  rows={written.text.split('\n').length} cols={Math.max(10, ...written.text.split('\n').map((l) => l.length + 1))}
                  style={{ left: written.x * scale, top: written.y * scale, ...typing(written.size * scale), color: written.color, rotate: `${written.rotation}deg` }}
                  onChange={(e) => patch(written.id, { text: e.target.value }, 'text' + written.id)}
                  onKeyDown={(e) => e.key === 'Escape' && e.currentTarget.blur()}
                  onBlur={finishText} />
              )}
            </div>
          )}
        </div>
        {active?.type === 'text' && !editing && (
          <div className="textbar">
            <button onClick={() => setEditing(active.id)}>Edit text</button>
            <Swatches label="Text color" colors={textColors} value={active.color} onPick={(color) => patch(active.id, { color }, 'color' + active.id)} />
            <button onClick={() => remove(active.id)}>Delete</button>
          </div>
        )}
        {active?.type === 'image' && (
          <div className="textbar fingers">
            <button onClick={() => setOpen(active.id)}>{active.title ? 'Open goal' : 'Add goal'}</button>
            <button onClick={() => remove(active.id)}>Delete</button>
          </div>
        )}
        <p className="message" role="alert">{message}</p>
      </main>
      {opened && (
        <GoalDialog item={opened} onClose={() => setOpen(null)} onDone={toggleDone} onDelete={() => remove(opened.id)} onMove={move}
          onCut={() => (opened.whole ? putBack(opened) : cutOut(opened))} cutting={cutting?.id === opened.id ? cutting : null} busy={!!cutting?.busy}
          onChange={(p, field) => patch(opened.id, p, field + opened.id)} />
      )}
    </div>
  )
}
