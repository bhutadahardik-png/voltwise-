import { useCallback, useEffect, useRef, useState } from 'react'
import { Pause, Play, Square, Volume2 } from 'lucide-react'
import { useLang, useT } from './index'

const LOCALE = { en: 'en-IN', hi: 'hi-IN', mr: 'mr-IN' }
export const speechSupported = () => typeof window !== 'undefined' && 'speechSynthesis' in window

const DEVANAGARI = /[\u0900-\u097F]/

// Prefer natural-sounding voices (Google / Microsoft) over robotic defaults.
function best(list) {
  return list.find((v) => /google|natural|online/i.test(v.name)) || list.find((v) => /microsoft/i.test(v.name)) || list[0] || null
}

function pickVoice(lang) {
  const voices = window.speechSynthesis.getVoices()
  const norm = (v) => v.lang.replace('_', '-').toLowerCase()
  const exact = best(voices.filter((v) => norm(v) === LOCALE[lang].toLowerCase()))
  if (exact) return exact
  const same = best(voices.filter((v) => norm(v).startsWith(lang)))
  if (same) return same
  // Marathi voices are often missing; Hindi shares the Devanagari script and reads it well.
  if (lang === 'mr') return best(voices.filter((v) => norm(v).startsWith('hi')))
  return null
}

const hasExact = (lang) => window.speechSynthesis.getVoices().some((v) => v.lang.replace('_', '-').toLowerCase().startsWith(lang))

// Online fallback when the device has no voice for the language (e.g. Marathi on Chrome/Windows).
const ttsUrl = (text, lang) => `https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=${lang}&q=${encodeURIComponent(text)}`

// getVoices() is empty until the browser has loaded them; wait for it (max ~1.5s).
function voicesReady() {
  return new Promise((resolve) => {
    const synth = window.speechSynthesis
    if (synth.getVoices().length) return resolve()
    const done = () => { synth.removeEventListener('voiceschanged', done); resolve() }
    synth.addEventListener('voiceschanged', done)
    setTimeout(done, 1500)
  })
}

function split(text) {
  const parts = text.replace(/\s+/g, ' ').match(/[^.!?।\n]+[.!?।]?/g) || []
  const out = []
  let cur = ''
  for (const p of parts) {
    if ((cur + p).length > 180 && cur) { out.push(cur.trim()); cur = p } else cur += p
  }
  if (cur.trim()) out.push(cur.trim())
  return out
}

/** Reads text aloud in the chosen language. status: idle | playing | paused */
export function useSpeech() {
  const { lang } = useLang()
  const [status, setStatus] = useState('idle')
  const [error, setError] = useState('')
  const run = useRef(0)
  const audio = useRef(null)

  const stop = useCallback(() => {
    run.current++
    if (audio.current) { audio.current.pause(); audio.current = null }
    if (speechSupported()) window.speechSynthesis.cancel()
    setStatus('idle')
    setError('')
  }, [])

  const speak = useCallback(async (text, forceLang) => {
    if (!speechSupported() || !text?.trim()) return
    window.speechSynthesis.cancel()
    const id = ++run.current
    setError('')
    setStatus('playing')
    await voicesReady()
    if (id !== run.current) return
    const chunks = split(text)
    const sl = forceLang || lang
    const native = pickVoice(sl)
    const english = pickVoice('en')
    // Use a real voice only if the device has one for this exact language; otherwise stream online audio.
    const online = sl !== 'en' && !hasExact(sl)
    if (online && !native) setError('')
    let i = 0
    const next = () => {
      if (id !== run.current) return
      if (i >= chunks.length) { setStatus('idle'); return }
      const chunk = chunks[i++]
      // Devanagari text -> Hindi/Marathi voice; plain English text -> English voice.
      const useNative = sl !== 'en' && DEVANAGARI.test(chunk)
      if (useNative && online) {
        const a = new Audio(ttsUrl(chunk, sl))
        audio.current = a
        a.onended = next
        a.onerror = () => {
          audio.current = null
          if (id !== run.current) return
          if (!native) { setError('no-voice'); setStatus('idle'); return }
          const u = new SpeechSynthesisUtterance(chunk)
          u.voice = native; u.lang = native.lang; u.rate = 0.92; u.onend = next
          window.speechSynthesis.speak(u)
        }
        a.play().catch(a.onerror)
        return
      }
      const voice = useNative ? native : (sl === 'en' ? english : english || native)
      const u = new SpeechSynthesisUtterance(chunk)
      u.lang = voice?.lang || (useNative ? LOCALE[sl] : 'en-IN')
      if (voice) u.voice = voice
      u.rate = 0.92
      u.onend = next
      u.onerror = () => { if (id === run.current) setStatus('idle') }
      window.speechSynthesis.speak(u)
    }
    next()
  }, [lang])

  const pause = useCallback(() => { audio.current ? audio.current.pause() : window.speechSynthesis.pause(); setStatus('paused') }, [])
  const resume = useCallback(() => { audio.current ? audio.current.play() : window.speechSynthesis.resume(); setStatus('playing') }, [])

  useEffect(() => () => { if (speechSupported()) window.speechSynthesis.cancel() }, [])
  // warm up the async voice list
  useEffect(() => { if (speechSupported()) window.speechSynthesis.getVoices() }, [])
  // changing language mid-playback stops the old voice
  useEffect(() => { stop() }, [lang, stop])

  return { status, error, speak, stop, pause, resume }
}

// Collect only the text a person can actually see (skips hidden panels, charts, inputs, icons).
function pageText() {
  const root = document.querySelector('[data-listen]') || document.querySelector('main')
  if (!root) return ''
  const out = []
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const txt = n.nodeValue.trim()
    const p = n.parentElement
    if (!txt || !p) continue
    if (p.closest('svg, canvas, script, style, kbd, input, textarea, select, [aria-hidden="true"], .recharts-wrapper, [data-nolisten]')) continue
    if (!p.getClientRects().length) continue // display:none / hidden
    out.push(/[.!?।:]$/.test(txt) ? txt : txt + '.')
  }
  return out.join(' ')
}

/** Header control: listen to the current page; pause / stop while playing. */
export function ListenButton({ text }) {
  const t = useT()
  const { status, error, speak, stop, pause, resume } = useSpeech()
  if (!speechSupported()) return null
  const base = 'flex items-center gap-1.5 rounded-lg border px-2.5 py-2 text-xs font-semibold transition'
  if (status === 'idle') {
    return (
      <button onClick={() => speak(text || pageText())} className={`${base} border-line bg-white text-muted hover:text-ink`} title={t('Read this page aloud in your language')} aria-label={t('Listen to this page')}>
        <Volume2 size={16} /><span className="hidden sm:inline">{t('Listen')}</span>
      </button>
    )
  }
  return (
    <div className="flex items-center gap-1 rounded-lg border border-brand-300 bg-brand-50 p-0.5" role="group" aria-label={t('Audio controls')}>
      {error === 'no-voice' && <span className="px-1.5 text-[11px] text-amber-700">{t('No voice installed for this language - install it in your device settings')}</span>}
      <button onClick={status === 'playing' ? pause : resume} className="rounded-md p-1.5 text-brand-700 hover:bg-white" aria-label={status === 'playing' ? t('Pause') : t('Play')} title={status === 'playing' ? t('Pause') : t('Play')}>
        {status === 'playing' ? <Pause size={16} /> : <Play size={16} />}
      </button>
      <button onClick={stop} className="rounded-md p-1.5 text-brand-700 hover:bg-white" aria-label={t('Stop')} title={t('Stop')}><Square size={15} /></button>
    </div>
  )
}

/** Small speaker for a single block of text (page intro, assistant reply, ...). */
export function SpeakText({ text, className = '', forceLang }) {
  const t = useT()
  const { status, speak, stop } = useSpeech()
  if (!speechSupported() || !text) return null
  const on = status !== 'idle'
  return (
    <button type="button" onClick={() => (on ? stop() : speak(typeof text === 'function' ? text() : text, forceLang))} aria-label={on ? t('Stop') : t('Listen')} title={on ? t('Stop') : t('Listen')}
      className={`inline-flex shrink-0 items-center justify-center rounded-full p-1.5 transition ${on ? 'bg-brand-600 text-white' : 'text-brand-600 hover:bg-brand-50'} ${className}`}>
      {on ? <Square size={13} /> : <Volume2 size={14} />}
    </button>
  )
}

export const dictationSupported = () => typeof window !== 'undefined' && !!(window.SpeechRecognition || window.webkitSpeechRecognition)

/** Speech-to-text in the selected language. onText(finalText) fires when the person stops talking. */
export function useDictation(onText) {
  const { lang } = useLang()
  const [listening, setListening] = useState(false)
  const [interim, setInterim] = useState('')
  const [error, setError] = useState('')
  const rec = useRef(null)
  const cb = useRef(onText)
  cb.current = onText

  const stop = useCallback(() => { try { rec.current?.stop() } catch { /* ignore */ } }, [])
  const start = useCallback(() => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition
    if (!SR) return
    if (speechSupported()) window.speechSynthesis.cancel()
    setError(''); setInterim('')
    const r = new SR()
    r.lang = LOCALE[lang]
    r.interimResults = true
    r.maxAlternatives = 1
    let finalText = ''
    r.onresult = (e) => {
      let tmp = ''
      for (let i = e.resultIndex; i < e.results.length; i++) {
        if (e.results[i].isFinal) finalText += e.results[i][0].transcript
        else tmp += e.results[i][0].transcript
      }
      setInterim(finalText + tmp)
    }
    r.onerror = (e) => setError(e.error === 'not-allowed' || e.error === 'service-not-allowed' ? 'mic-blocked' : e.error === 'no-speech' ? 'no-speech' : 'failed')
    r.onend = () => { setListening(false); setInterim(''); if (finalText.trim()) cb.current?.(finalText.trim()) }
    rec.current = r
    try { r.start(); setListening(true) } catch { setListening(false) }
  }, [lang])

  useEffect(() => () => { try { rec.current?.abort() } catch { /* ignore */ } }, [])
  return { listening, interim, error, start, stop }
}
