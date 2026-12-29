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
  return new Promise((ok) => out.toBlob(ok, 'image/webp', 0.92))
}
