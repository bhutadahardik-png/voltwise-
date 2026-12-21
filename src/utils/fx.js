// Small feel-good effects: confetti, soft sounds, dark mode. No libraries.
const MUTE = 'voltwise.sound.mute'
export const soundOn = () => { try { return localStorage.getItem(MUTE) !== '1' } catch { return true } }
export const setSound = (on) => { try { localStorage.setItem(MUTE, on ? '0' : '1') } catch { /* ignore */ } window.dispatchEvent(new Event('voltwise:sound')) }

let ac
function tone(freq, start, dur, type = 'sine', vol = 0.12) {
  try {
    ac = ac || new (window.AudioContext || window.webkitAudioContext)()
    const o = ac.createOscillator(), g = ac.createGain(), t0 = ac.currentTime + start
    o.type = type; o.frequency.value = freq
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur)
    o.connect(g); g.connect(ac.destination); o.start(t0); o.stop(t0 + dur + 0.05)
  } catch { /* audio not available */ }
}
const SOUNDS = {
  flip: () => tone(520, 0, 0.08, 'triangle'),
  match: () => { tone(660, 0, 0.12); tone(880, 0.1, 0.18) },
  miss: () => tone(200, 0, 0.18, 'sawtooth', 0.06),
  pick: () => tone(440, 0, 0.07, 'triangle'),
  win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.12, 0.25)),
  join: () => { tone(587, 0, 0.14); tone(784, 0.12, 0.28) },
}
export const sfx = (name) => { if (soundOn()) SOUNDS[name]?.() }

export function confetti(ms = 2200) {
  if (typeof document === 'undefined' || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
  const cv = document.createElement('canvas')
  cv.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:9999'
  cv.width = innerWidth; cv.height = innerHeight
  document.body.appendChild(cv)
  const ctx = cv.getContext('2d')
  const cols = ['#14a094', '#f5a524', '#0f766e', '#fbbf24', '#34d399', '#ffffff', '#60a5fa']
  const ps = Array.from({ length: 140 }, () => ({ x: cv.width / 2 + (Math.random() - 0.5) * 120, y: cv.height * 0.35, vx: (Math.random() - 0.5) * 14, vy: -Math.random() * 14 - 4, s: 5 + Math.random() * 6, r: Math.random() * 6, vr: (Math.random() - 0.5) * 0.4, c: cols[(Math.random() * cols.length) | 0] }))
  const t0 = performance.now()
  const frame = (t) => {
    const k = t - t0
    ctx.clearRect(0, 0, cv.width, cv.height)
    ps.forEach((p) => { p.vy += 0.38; p.x += p.vx; p.y += p.vy; p.r += p.vr; ctx.save(); ctx.globalAlpha = Math.max(0, 1 - k / ms); ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.fillStyle = p.c; ctx.fillRect(-p.s / 2, -p.s / 3, p.s, p.s * 0.6); ctx.restore() })
    if (k < ms) requestAnimationFrame(frame); else cv.remove()
  }
  requestAnimationFrame(frame)
}

/* ---- dark mode ---- */
const TK = 'voltwise.theme'
export const getTheme = () => { try { return localStorage.getItem(TK) || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light') } catch { return 'light' } }
export function applyTheme(m) { document.documentElement.classList.toggle('dark', m === 'dark'); try { localStorage.setItem(TK, m) } catch { /* ignore */ } window.dispatchEvent(new Event('voltwise:theme')) }
if (typeof document !== 'undefined') document.documentElement.classList.toggle('dark', getTheme() === 'dark')
