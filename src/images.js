import { useEffect, useState } from 'react'

const cache = new Map()

export function loadImage(src) {
  if (!cache.has(src)) {
    const img = new Image()
    if (src?.startsWith('https:')) img.crossOrigin = 'anonymous' // keeps the board downloadable
    img.src = src
    cache.set(src, img.decode().then(() => img))
  }
  return cache.get(src)
}

export function useImage(src) {
  const [img, setImg] = useState(null)
  useEffect(() => {
    let live = true
    loadImage(src).then((i) => live && setImg(i), () => {})
    return () => { live = false }
  }, [src])
  return img
}

const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: Math.ceil(w), height: Math.ceil(h) })

// Stamps a solid copy of the picture in a circle, which leaves a border that follows its shape.
export function outline(img, w, h, color, border) {
  const res = 2
  const shape = canvas(w * res, h * res)
  const s = shape.getContext('2d')
  s.drawImage(img, 0, 0, shape.width, shape.height)
  s.globalCompositeOperation = 'source-in'
  s.fillStyle = color
  s.fillRect(0, 0, shape.width, shape.height)

  const out = canvas((w + border * 2) * res, (h + border * 2) * res)
  const o = out.getContext('2d')
  const steps = 40
  for (let i = 0; i < steps; i++) {
    const a = (i / steps) * Math.PI * 2
    o.drawImage(shape, (border + Math.cos(a) * border) * res, (border + Math.sin(a) * border) * res)
  }
  o.drawImage(shape, border * res, border * res)
  return out
}

// Shrinks uploads so boards stay light.
export async function readUpload(file) {
  const bitmap = await createImageBitmap(file)
  const k = Math.min(1, 1200 / Math.max(bitmap.width, bitmap.height))
  const c = canvas(bitmap.width * k, bitmap.height * k)
  c.getContext('2d').drawImage(bitmap, 0, 0, c.width, c.height)
  bitmap.close()
  const blob = await new Promise((ok) => c.toBlob(ok, 'image/webp', 0.86))
  return { blob, name: file.name.replace(/\.[^.]+$/, '').slice(0, 60) }
}

// Clears the plain background around a drawing, working inwards from the edges, and trims what is left.
// White parts inside the drawing stay, because the outline keeps them apart from the background.
export async function cutOut(src) {
  const img = new Image()
  img.src = src
  await img.decode()
  const k = Math.min(1, 700 / Math.max(img.width, img.height))
  const full = canvas(img.width * k, img.height * k)
  const { width: w, height: h } = full
  const f = full.getContext('2d', { willReadFrequently: true })
  f.drawImage(img, 0, 0, w, h)
  const pixels = f.getImageData(0, 0, w, h)
  const { data } = pixels

  const edge = []
  for (let x = 0; x < w; x++) edge.push(x, (h - 1) * w + x)
  for (let y = 0; y < h; y++) edge.push(y * w, y * w + w - 1)
  const back = [0, 1, 2].map((c) => edge.map((p) => data[p * 4 + c]).sort((a, b) => a - b)[edge.length >> 1])
  const away = (p) => Math.max(...back.map((v, c) => Math.abs(data[p * 4 + c] - v)))

  const seen = new Uint8Array(w * h)
  const queue = []
  const visit = (p) => {
    if (seen[p]) return
    seen[p] = 1
    const d = away(p)
    if (d < 30) queue.push(p)
    else data[p * 4 + 3] = Math.min(255, d * 3) // softens the rim
  }
  edge.forEach(visit)
  while (queue.length) {
    const p = queue.pop()
    data[p * 4 + 3] = 0
    if (p % w) visit(p - 1)
    if (p % w < w - 1) visit(p + 1)
    if (p >= w) visit(p - w)
    if (p < w * (h - 1)) visit(p + w)
  }
  f.putImageData(pixels, 0, 0)
  return (await trim(full, data)).blob
}

// Crops away the empty space around a cut-out and says which part was kept.
async function trim(full, data) {
  const { width: w, height: h } = full
  let [left, top, right, bottom] = [w, h, -1, -1]
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (data[(y * w + x) * 4 + 3] < 8) continue
      left = Math.min(left, x); right = Math.max(right, x)
      top = Math.min(top, y); bottom = Math.max(bottom, y)
    }
  }
  if (right - left < 40 || bottom - top < 40) throw new Error('empty drawing')
  const out = canvas(right - left + 1, bottom - top + 1)
  out.getContext('2d').drawImage(full, -left, -top)
  const blob = await new Promise((ok) => out.toBlob(ok, 'image/webp', 0.92))
  return { blob, left: left / w, top: top / h, width: out.width / w, height: out.height / h }
}

// Fills see-through gaps inside the subject and drops stray specks around it.
function mend(data, w, h) {
  const alpha = (p) => data[p * 4 + 3]
  const seen = new Uint8Array(w * h)
  const spread = (start, joins) => {
    const area = []
    const visit = (p) => { if (!seen[p] && joins(p)) { seen[p] = 1; area.push(p) } }
    start.forEach(visit)
    for (let i = 0; i < area.length; i++) {
      const p = area[i]
      if (p % w) visit(p - 1)
      if (p % w < w - 1) visit(p + 1)
      if (p >= w) visit(p - w)
      if (p < w * (h - 1)) visit(p + w)
    }
    return area
  }
  const edge = []
  for (let x = 0; x < w; x++) edge.push(x, (h - 1) * w + x)
  for (let y = 0; y < h; y++) edge.push(y * w, y * w + w - 1)
  spread(edge, (p) => alpha(p) < 128)
  for (let p = 0; p < w * h; p++) if (!seen[p]) data[p * 4 + 3] = 255

  seen.fill(0)
  const parts = []
  for (let p = 0; p < w * h; p++) if (!seen[p] && alpha(p) > 20) parts.push(spread([p], (q) => alpha(q) > 20))
  const biggest = Math.max(0, ...parts.map((a) => a.length))
  for (const part of parts) if (part.length < biggest * 0.03) for (const p of part) data[p * 4 + 3] = 0
  return biggest
}

let scissors
const waiting = new Map()
let onLoading = () => {}
function startScissors() {
  scissors = new Worker(new URL('./scissors.js', import.meta.url), { type: 'module' })
  scissors.onmessage = ({ data }) => {
    if ('loading' in data) return onLoading(data.loading)
    const { ok, no } = waiting.get(data.id)
    waiting.delete(data.id)
    data.failed ? no(new Error('scissors')) : ok(data)
  }
  scissors.onerror = () => {
    waiting.forEach(({ no }) => no(new Error('scissors')))
    waiting.clear()
    scissors.terminate()
    scissors = null
  }
}

// Keeps only the subject of a photo. progress gets 0 to 1 while the scissors download, then null.
export async function cutSubject(src, progress) {
  const img = await loadImage(src)
  const k = Math.min(1, 1200 / Math.max(img.naturalWidth, img.naturalHeight))
  const full = canvas(img.naturalWidth * k, img.naturalHeight * k)
  const f = full.getContext('2d', { willReadFrequently: true })
  f.drawImage(img, 0, 0, full.width, full.height)
  const pixels = f.getImageData(0, 0, full.width, full.height)
  if (!scissors) startScissors()
  onLoading = progress
  const id = crypto.randomUUID()
  const cut = await new Promise((ok, no) => {
    waiting.set(id, { ok, no })
    scissors.postMessage({ id, pixels: pixels.data, width: full.width, height: full.height })
  })
  // Drops the faint haze around the subject, which the border would otherwise follow.
  for (let i = 3; i < cut.pixels.length; i += 4) pixels.data[i] = (cut.pixels[i] - 50) * (255 / 155)
  if (mend(pixels.data, full.width, full.height) < full.width * full.height * 0.01) throw new Error('nothing found')
  f.putImageData(pixels, 0, 0)
  return trim(full, pixels.data)
}
