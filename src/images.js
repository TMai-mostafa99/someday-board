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
