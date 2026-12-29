const colors = ['#fac775', '#d4537e', '#5dcaa5', '#7f77dd', '#85b7eb', '#f0997b']

export function confetti(x, y) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const c = Object.assign(document.createElement('canvas'), { width: innerWidth, height: innerHeight, className: 'confetti' })
  document.body.append(c)
  const g = c.getContext('2d')
  const bits = Array.from({ length: 110 }, () => {
    const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.4
    const v = 300 + Math.random() * 620
    return { x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: Math.random() * 6, vr: (Math.random() - 0.5) * 14, s: 6 + Math.random() * 7, c: colors[Math.floor(Math.random() * colors.length)] }
  })
  let last = performance.now()
  const end = last + 2400
  const frame = (now) => {
    const dt = Math.min(0.04, (now - last) / 1000)
    last = now
    g.clearRect(0, 0, c.width, c.height)
    g.globalAlpha = Math.max(0, Math.min(1, (end - now) / 500))
    for (const b of bits) {
      b.vy += 1100 * dt
      b.vx *= 0.985
      b.x += b.vx * dt
      b.y += b.vy * dt
      b.r += b.vr * dt
      g.save()
      g.translate(b.x, b.y)
      g.rotate(b.r)
      g.fillStyle = b.c
      g.fillRect(-b.s / 2, -b.s / 4, b.s, b.s / 2)
      g.restore()
    }
    now < end ? requestAnimationFrame(frame) : c.remove()
  }
  requestAnimationFrame(frame)
}
