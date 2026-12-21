import { useSyncExternalStore } from 'react'

// "Eco mode" = battery saver: pauses 3D scenes and decorative animation to use less device power.
const KEY = 'voltwise.eco'
let value = false
try { value = localStorage.getItem(KEY) === 'on' } catch { /* storage unavailable */ }
const subs = new Set()

const apply = () => { if (typeof document !== 'undefined') document.documentElement.dataset.eco = value ? 'on' : 'off' }
apply()

export const getEco = () => value

export function setEco(v) {
  value = !!v
  try { localStorage.setItem(KEY, value ? 'on' : 'off') } catch { /* ignore */ }
  apply()
  subs.forEach((f) => f())
}

export const useEcoMode = () => useSyncExternalStore((cb) => { subs.add(cb); return () => subs.delete(cb) }, () => value)

/** Switch eco mode on once when the device battery is low and not charging. */
export function watchBattery() {
  if (!navigator.getBattery) return () => {}
  let battery, stop = false
  const check = () => {
    if (!battery || battery.charging || battery.level > 0.2) return
    try { if (localStorage.getItem('voltwise.eco.auto') === 'done') return; localStorage.setItem('voltwise.eco.auto', 'done') } catch { /* ignore */ }
    setEco(true)
  }
  navigator.getBattery().then((b) => { if (stop) return; battery = b; check(); b.addEventListener('levelchange', check) }).catch(() => {})
  return () => { stop = true; battery?.removeEventListener('levelchange', check) }
}
