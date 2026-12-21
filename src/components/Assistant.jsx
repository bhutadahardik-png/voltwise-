import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowUp, Mic, MicOff, Sparkles, Volume2, VolumeX, X } from 'lucide-react'
import { useStore } from '../state/StoreContext'
import { useDerived } from '../state/useDerived'
import { SUGGESTIONS, answerQuestion } from '../utils/assistant'
import { cx } from './ui'
import { useLang } from '../i18n'
import { SpeakText, dictationSupported, speechSupported, useDictation, useSpeech } from '../i18n/Listen'

const WELCOME = { from: 'bot', text: 'Hi, I’m Ask VoltWise ⚡ Ask me about your bills, appliances, savings or next month’s estimate. I answer from your own data – nothing is sent anywhere.' }

export default function Assistant() {
  const { t: t0, lang } = useLang()
  const state = useStore()
  const d = useDerived()
  const nav = useNavigate()
  const [open, setOpen] = useState(false)
  const [msgs, setMsgs] = useState([WELCOME])
  const [text, setText] = useState('')
  const [typing, setTyping] = useState(false)
  const end = useRef(null)
  const [autoRead, setAutoRead] = useState(() => { try { return localStorage.getItem('voltwise.autoread') === '1' } catch { return false } })
  const speech = useSpeech()
  const dict = useDictation((spoken) => ask(spoken))
  const toggleAuto = () => setAutoRead((a) => { const n = !a; try { localStorage.setItem('voltwise.autoread', n ? '1' : '0') } catch { /* ignore */ } if (!n) speech.stop(); return n })

  useEffect(() => {
    const h = () => setOpen(true)
    window.addEventListener('voltwise:assistant', h)
    return () => window.removeEventListener('voltwise:assistant', h)
  }, [])
  useEffect(() => { end.current?.scrollIntoView({ behavior: 'smooth' }) }, [msgs, typing, open])

  const ask = (q, shown) => {
    const t = q.trim()
    if (!t || typing) return
    setMsgs((m) => [...m, { from: 'me', text: shown || t }])
    setText(''); setTyping(true)
    setTimeout(() => {
      const ans = answerQuestion(t, state, d, lang)
      setMsgs((m) => [...m, { from: 'bot', ...ans }])
      if (autoRead) speech.speak(ans.text)
      setTyping(false)
    }, 550)
  }

  return (
    <>
      {!open && (
        <button onClick={() => setOpen(true)} aria-label={t0('Ask VoltWise')} className="assistant-fab fixed bottom-5 right-5 z-40 flex items-center gap-2 rounded-full bg-brand-600 px-4 py-3 text-sm font-semibold text-white shadow-lg transition hover:bg-brand-700">
          <Sparkles size={18} /><span className="hidden sm:inline">{t0('Ask VoltWise')}</span>
        </button>
      )}
      {open && (
        <div className="page-enter fixed bottom-5 right-5 z-40 flex h-[min(560px,calc(100vh-40px))] w-[min(380px,calc(100vw-24px))] flex-col overflow-hidden rounded-2xl border border-line bg-white shadow-2xl">
          <div className="flex items-center justify-between bg-brand-700 px-4 py-3 text-white">
            <div className="flex items-center gap-2"><span className="flex h-8 w-8 items-center justify-center rounded-full bg-amber-volt text-brand-900"><Sparkles size={16} /></span><div><div className="text-sm font-semibold leading-tight">{t0('Ask VoltWise')}</div><div className="text-[11px] text-brand-100">{t0('Answers from your data')}</div></div></div>
            <div className="flex items-center gap-1">
              {speechSupported() && <button onClick={toggleAuto} aria-pressed={autoRead} title={t0('Read answers aloud')} aria-label={t0('Read answers aloud')} className={cx('rounded-md p-1.5 hover:bg-white/15', autoRead && 'bg-white/20')}>{autoRead ? <Volume2 size={17} /> : <VolumeX size={17} />}</button>}
            <button onClick={() => { dict.stop(); speech.stop(); setOpen(false) }} aria-label={t0('Close assistant')} className="rounded-md p-1 hover:bg-white/15"><X size={18} /></button>
            </div>
          </div>
          <div className="flex-1 space-y-3 overflow-y-auto bg-canvas p-3.5">
            {msgs.map((m, i) => (
              <div key={i} className={cx('flex', m.from === 'me' && 'justify-end')}>
                <div className={cx('max-w-[88%] rounded-2xl px-3.5 py-2.5 text-[13.5px] leading-relaxed', m.from === 'me' ? 'rounded-br-sm bg-brand-600 text-white' : 'rounded-bl-sm border border-line bg-white')}>
                  {m.text === WELCOME.text ? t0(m.text) : m.text}
                  {m.from === 'bot' && <SpeakText className="ml-1 align-middle" text={m.text === WELCOME.text ? t0(m.text) : m.text} />}
                  {m.link && <button onClick={() => { nav(m.link.to); setOpen(false) }} className="mt-2 block text-xs font-semibold text-brand-600 underline">{m.link.label} →</button>}
                </div>
              </div>
            ))}
            {typing && <div className="flex"><div className="flex gap-1 rounded-2xl rounded-bl-sm border border-line bg-white px-4 py-3">{[0, 1, 2].map((i) => <span key={i} className="typing-dot h-1.5 w-1.5 rounded-full bg-brand-500" style={{ animationDelay: `${i * 0.15}s` }} />)}</div></div>}
            <div ref={end} />
          </div>
          <div className="border-t border-line bg-white p-3">
            <div className="mb-2 flex gap-1.5 overflow-x-auto pb-1">{SUGGESTIONS.map((s) => <button key={s} onClick={() => ask(s, t0(s))} className="shrink-0 rounded-full border border-[#cfdad9] px-2.5 py-1 text-[11.5px] text-muted hover:border-brand-500 hover:text-brand-700">{t0(s)}</button>)}</div>
            {dict.listening && <div className="mb-2 flex items-center gap-2 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700"><span className="h-2 w-2 animate-pulse rounded-full bg-red-500" />{dict.interim || t0('Listening… speak your question')}</div>}
            {dict.error && !dict.listening && <div className="mb-2 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">{dict.error === 'mic-blocked' ? t0('Microphone is blocked. Allow microphone access in the browser address bar and try again.') : dict.error === 'no-speech' ? t0('I did not hear anything. Tap the microphone and try again.') : t0('Voice input did not work. You can type your question instead.')}</div>}
            <form onSubmit={(e) => { e.preventDefault(); ask(text) }} className="flex gap-2">
              {dictationSupported() && <button type="button" onClick={dict.listening ? dict.stop : dict.start} disabled={typing} aria-label={dict.listening ? t0('Stop listening') : t0('Speak your question')} title={dict.listening ? t0('Stop listening') : t0('Speak your question')} className={cx('flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-lg border transition', dict.listening ? 'border-red-300 bg-red-500 text-white' : 'border-[#cfdad9] bg-white text-brand-700 hover:bg-brand-50')}>{dict.listening ? <MicOff size={18} /> : <Mic size={18} />}</button>}
              <input value={text} onChange={(e) => setText(e.target.value)} className="input" placeholder={t0('Ask about your electricity…')} aria-label={t0('Your question')} />
              <button disabled={!text.trim() || typing} className="flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-lg bg-brand-600 text-white disabled:opacity-40" aria-label={t0('Send')}><ArrowUp size={18} /></button>
            </form>
          </div>
        </div>
      )}
    </>
  )
}
