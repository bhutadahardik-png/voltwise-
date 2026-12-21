// Tiny canvas confetti burst (no library). Respects the "reduce motion" setting.
export function confetti({ count = 140, duration = 2600 } = {}) {
  if (typeof window === 'undefined' || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
  const c = document.createElement('canvas')
  c.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:200'
  c.width = window.innerWidth; c.height = window.innerHeight
  document.body.appendChild(c)
  const x = c.getContext('2d')
  const colors = ['#fbbf24', '#2dd4bf', '#2a78d6', '#eb6834', '#e87ba4', '#6250d6']
  const parts = Array.from({ length: count }, (_, i) => {
    const a = (-Math.PI / 2) + (Math.sin(i * 12.9898) * 0.9)
    const sp = 9 + Math.abs(Math.sin(i * 78.233)) * 9
    return { x: c.width / 2, y: c.height * 0.62, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, w: 6 + (i % 5) * 2, h: 4 + (i % 3) * 3, rot: i, vr: (i % 2 ? 1 : -1) * (0.1 + (i % 7) * 0.03), color: colors[i % colors.length] }
  })
  const start = performance.now()
  const tick = (t) => {
    const k = (t - start) / duration
    x.clearRect(0, 0, c.width, c.height)
    parts.forEach((p) => {
      p.vy += 0.32; p.vx *= 0.99; p.x += p.vx; p.y += p.vy; p.rot += p.vr
      x.save(); x.translate(p.x, p.y); x.rotate(p.rot); x.globalAlpha = Math.max(0, 1 - k * k); x.fillStyle = p.color; x.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); x.restore()
    })
    if (k < 1) requestAnimationFrame(tick); else c.remove()
  }
  requestAnimationFrame(tick)
}
