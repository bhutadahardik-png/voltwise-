import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router-dom'
import { ArrowLeft, Brain, Check, ChevronRight, Lock, RotateCcw, Star, X } from 'lucide-react'
import { useDerived } from '../state/useDerived'
import { LanguageSwitcher, useRich, useT } from '../i18n'
import { inr } from '../utils/format'
import { confetti, setSound, sfx, soundOn } from '../utils/fx'

/* ----------------------------------------------------------------- storage */
const KEY = 'voltwise.game.v2'
const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {} } catch { return {} } }
const save = (p) => { try { localStorage.setItem(KEY, JSON.stringify({ ...load(), ...p })) } catch { /* ignore */ } }

const Stars = ({ n, size = 16 }) => (
  <span className="inline-flex gap-0.5">{[1, 2, 3].map((i) => <Star key={i} size={size} className={i <= n ? 'fill-amber-400 text-amber-400' : 'text-white/25'} />)}</span>
)

/* ------------------------------------------------------------ memory match */
const POOL = [
  { id: 'led', emoji: '💡', name: 'LED bulb', w: 9 },
  { id: 'laptop', emoji: '💻', name: 'Laptop', w: 60 },
  { id: 'fan', emoji: '🌀', name: 'Ceiling fan', w: 75 },
  { id: 'tv', emoji: '📺', name: 'TV', w: 120 },
  { id: 'fridge', emoji: '🧊', name: 'Fridge', w: 150 },
  { id: 'cooler', emoji: '🌬️', name: 'Air cooler', w: 200 },
  { id: 'mixer', emoji: '🥤', name: 'Mixer grinder', w: 400 },
  { id: 'wash', emoji: '🧺', name: 'Washing machine', w: 500 },
  { id: 'pump', emoji: '💧', name: 'Water pump', w: 750 },
  { id: 'iron', emoji: '👔', name: 'Iron', w: 1000 },
  { id: 'micro', emoji: '🍲', name: 'Microwave', w: 1200 },
  { id: 'ac', emoji: '❄️', name: 'Air conditioner', w: 1500 },
  { id: 'kettle', emoji: '☕', name: 'Electric kettle', w: 1800 },
  { id: 'geyser', emoji: '🚿', name: 'Geyser', w: 2000 },
]
const PAIR_COUNT = 8
const PAIRS = { length: PAIR_COUNT }
const shuffle = (a) => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]] } return b }
const pickPairs = () => shuffle(POOL).slice(0, PAIR_COUNT)
const deal = (pairs) => shuffle(pairs.flatMap((p) => [{ key: p.id + 'd', id: p.id, kind: 'device', p }, { key: p.id + 'w', id: p.id, kind: 'watt', p }]))

function MemoryGame({ onDone }) {
  const t = useT()
  const [pairs, setPairs] = useState(pickPairs)
  const [cards, setCards] = useState(() => deal(pairs))
  const [open, setOpen] = useState([])
  const [done, setDone] = useState([])
  const [moves, setMoves] = useState(0)
  const [fact, setFact] = useState(null)
  const lock = useRef(false)
  const won = done.length === PAIRS.length
  const stars = moves <= 11 ? 3 : moves <= 16 ? 2 : 1

  useEffect(() => { if (won) { const prev = load().memory || 0; save({ memory: Math.max(prev, stars) }) } }, [won, stars])

  const flip = (c) => {
    if (lock.current || open.includes(c.key) || done.includes(c.id)) return
    sfx('flip')
    const next = [...open, c.key]
    setOpen(next)
    if (next.length === 2) {
      setMoves((m) => m + 1)
      const [a, b] = next.map((k) => cards.find((x) => x.key === k))
      lock.current = true
      if (a.id === b.id && a.kind !== b.kind) {
        setTimeout(() => { sfx('match'); setDone((d) => [...d, a.id]); setOpen([]); lock.current = false; setFact(a.p) }, 450)
      } else setTimeout(() => { sfx('miss'); setOpen([]); lock.current = false }, 850)
    }
  }
  const restart = () => { const np = pickPairs(); setPairs(np); setCards(deal(np)); setOpen([]); setDone([]); setMoves(0); setFact(null); lock.current = false }

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col px-4 pb-6">
      <div className="mb-3 flex items-center justify-between text-white">
        <div className="text-sm"><span className="text-white/60">{t('Moves')}</span> <b className="text-lg tabular-nums">{moves}</b></div>
        <div className="text-sm"><span className="text-white/60">{t('Matched')}</span> <b className="text-lg tabular-nums">{done.length}/{PAIRS.length}</b></div>
        <button onClick={restart} className="flex items-center gap-1 rounded-lg bg-white/10 px-3 py-1.5 text-xs font-semibold hover:bg-white/20"><RotateCcw size={14} />{t('Restart')}</button>
      </div>
      <p className="mb-3 text-center text-sm text-white/75">{t('Match each device with the power it uses.')}</p>
      <div className="grid flex-1 grid-cols-4 content-center gap-2.5 sm:gap-3">
        {cards.map((c) => {
          const shown = open.includes(c.key) || done.includes(c.id)
          return (
            <button key={c.key} onClick={() => flip(c)} aria-label={shown ? (c.kind === 'device' ? t(c.p.name) : `${c.p.w} W`) : t('Hidden card')} className="aspect-[3/4] w-full [perspective:700px]">
              <div className="relative h-full w-full transition-transform duration-500 [transform-style:preserve-3d]" style={{ transform: shown ? 'rotateY(180deg)' : 'none' }}>
                <div className="absolute inset-0 flex items-center justify-center rounded-2xl border border-white/20 bg-gradient-to-br from-brand-500 to-brand-700 text-3xl text-white/80 shadow-lg [backface-visibility:hidden]">⚡</div>
                <div className={`absolute inset-0 flex flex-col items-center justify-center rounded-2xl border-2 p-1 text-center shadow-lg [backface-visibility:hidden] [transform:rotateY(180deg)] ${done.includes(c.id) ? 'border-emerald-400 bg-emerald-50' : 'border-amber-300 bg-white'}`}>
                  {c.kind === 'device'
                    ? <><span className="text-3xl sm:text-4xl">{c.p.emoji}</span><span className="mt-1 text-[11px] font-bold leading-tight text-ink sm:text-xs">{t(c.p.name)}</span></>
                    : <><span className="text-xl font-extrabold text-brand-700 sm:text-2xl">{c.p.w}</span><span className="text-xs font-semibold text-muted">W</span></>}
                </div>
              </div>
            </button>
          )
        })}
      </div>
      <div className="mt-4 min-h-[56px] text-center text-sm text-white">
        {fact && !won && <div className="mx-auto inline-block rounded-xl bg-white/10 px-4 py-2">{fact.emoji} {t('{name} uses {w} W — about {u} units in 1 hour.', { name: t(fact.name), w: fact.w, u: fact.w / 1000 })}</div>}
      </div>
      {won && (
        <Result title={t('Brilliant memory!')} stars={stars} onAgain={restart} onBack={onDone}>
          <p>{t('You matched all pairs in {n} moves.', { n: moves })}</p>
          <p className="mt-2 rounded-xl bg-amber-50 p-3 text-left text-[13px] text-amber-900">💡 {t('Heating devices (geyser, iron, AC) use the most power. Use them for less time to save the most.')}</p>
        </Result>
      )}
    </div>
  )
}

/* ------------------------------------------------------------ budget puzzle */
const NEEDS = [
  { id: 'cool', emoji: '🥵', name: 'Stay cool', opts: [
    { name: 'Nothing', e: '🚫', u: 0, c: 0 }, { name: 'Fan 8 hours', e: '🌀', u: 0.6, c: 2 }, { name: 'AC 2 hours + fan 6 hours', e: '❄️', u: 3.45, c: 4 }, { name: 'AC 8 hours', e: '🧊', u: 12, c: 5 }] },
  { id: 'water', emoji: '🛁', name: 'Hot water', opts: [
    { name: 'Nothing', e: '🚫', u: 0, c: 0 }, { name: 'Geyser 30 minutes', e: '🚿', u: 1, c: 2 }, { name: 'Geyser 1 hour', e: '🚿', u: 2, c: 3 }, { name: 'Geyser 2 hours', e: '♨️', u: 4, c: 3 }] },
  { id: 'light', emoji: '🏠', name: 'Lights', opts: [
    { name: 'Old bulbs 6 hours', e: '🕯️', u: 1.44, c: 2 }, { name: 'LED bulbs 6 hours', e: '💡', u: 0.22, c: 2 }, { name: 'LED bulbs + extra lamps', e: '✨', u: 0.5, c: 3 }] },
  { id: 'fun', emoji: '🎬', name: 'Entertainment', opts: [
    { name: 'Nothing', e: '🚫', u: 0, c: 0 }, { name: 'TV 2 hours', e: '📺', u: 0.24, c: 1 }, { name: 'TV 4 hours', e: '📺', u: 0.48, c: 2 }, { name: 'TV 8 hours', e: '📺', u: 0.96, c: 2 }] },
  { id: 'wash', emoji: '👕', name: 'Clean clothes', opts: [
    { name: 'Nothing', e: '🚫', u: 0, c: 0 }, { name: 'Half-load wash', e: '🧺', u: 0.5, c: 1 }, { name: 'Full-load wash', e: '🧺', u: 0.5, c: 2 }, { name: 'Wash + iron 1 hour', e: '👔', u: 1.5, c: 3 }] },
  { id: 'cook', emoji: '🍛', name: 'Cooking', opts: [
    { name: 'Nothing', e: '🚫', u: 0, c: 0 }, { name: 'Microwave 20 minutes', e: '🍲', u: 0.4, c: 2 }, { name: 'Induction 1 hour', e: '🍳', u: 1.2, c: 3 }, { name: 'Kettle + induction 2 hours', e: '☕', u: 3.9, c: 4 }] },
  { id: 'work', emoji: '🧑‍💻', name: 'Work or study', opts: [
    { name: 'Nothing', e: '🚫', u: 0, c: 0 }, { name: 'Laptop 4 hours', e: '💻', u: 0.24, c: 2 }, { name: 'Laptop 8 hours', e: '💻', u: 0.48, c: 3 }, { name: 'Desktop + monitor 8 hours', e: '🖥️', u: 2.4, c: 3 }] },
]
const HINTS = [
  'Fans and LEDs give a lot of comfort for very little power.',
  'A full load costs the same as a half load but cleans twice as much.',
  'Heating things (geyser, iron, AC) are the expensive choices.',
  'Every unit counts now. Compare comfort per unit!',
  'Small things add up: ask which choice gives the most comfort for each unit.',
  'You do not have to say no to everything. Pick the cheap comfortable choices.',
]
const FRIDGE = 1.2 // always-on, units per day
const randInt = (a, b) => a + Math.floor(Math.random() * (b - a + 1))

// Builds 4 brand-new levels every time. Each one is checked by brute force, so it is always solvable.
function genLevels() {
  const slack = [2.6, 1.6, 0.9, 0.35]
  return slack.map((sl, i) => {
    const count = Math.min(NEEDS.length, 4 + (i > 0 ? 1 : 0) + (i > 2 ? 1 : 0))
    const chosen = shuffle(NEEDS).slice(0, count - 1)
    if (!chosen.find((n) => n.id === 'light')) chosen.push(NEEDS.find((n) => n.id === 'light'))
    else chosen.push(shuffle(NEEDS.filter((n) => !chosen.includes(n)))[0])
    const needs = chosen.map((n) => ({ ...n, opts: shuffle(n.opts) }))
    // best (lowest) units for every reachable comfort total
    let best = new Map([[0, 0]])
    for (const n of needs) {
      const nb = new Map()
      for (const [c, u] of best) for (const o of n.opts) {
        const k = c + o.c, v = u + o.u
        if (!nb.has(k) || nb.get(k) > v) nb.set(k, v)
      }
      best = nb
    }
    const maxC = Math.max(...best.keys())
    const target = randInt(Math.ceil(maxC * 0.5), Math.floor(maxC * 0.72))
    const minU = Math.min(...[...best].filter(([c]) => c >= target).map(([, u]) => u))
    const budget = Math.round((FRIDGE + minU + sl + Math.random() * 0.3) * 10) / 10
    return { budget, target, needs, hint: HINTS[randInt(0, HINTS.length - 1)] }
  })
}

function PuzzleGame({ onDone }) {
  const t = useT(), R = useRich()
  const d = useDerived()
  const rate = d.rate || 8
  const [lvl, setLvl] = useState(0)
  const [levels, setLevels] = useState(genLevels)
  const [pick, setPick] = useState({})
  const [checked, setChecked] = useState(false)
  const L = levels[lvl]
  const needs = L.needs
  const sel = (n) => n.opts[pick[n.id] ?? (n.opts[0].name === 'Nothing' ? 0 : 0)]
  const units = FRIDGE + needs.reduce((s, n) => s + sel(n).u, 0)
  const comfort = needs.reduce((s, n) => s + sel(n).c, 0)
  const okBudget = units <= L.budget + 1e-9
  const okComfort = comfort >= L.target
  const win = okBudget && okComfort
  const stars = !win ? 0 : units <= L.budget * 0.7 ? 3 : units <= L.budget * 0.88 ? 2 : 1
  const progress = load().puzzle || []

  const choose = (n, i) => { sfx('pick'); setPick((p) => ({ ...p, [n.id]: i })); setChecked(false) }
  const reset = () => { setPick({}); setChecked(false) }
  const go = (i) => { setLvl(i); setPick({}); setChecked(false) }
  const submit = () => {
    setChecked(true)
    if (win) { const arr = [...(load().puzzle || [])]; arr[lvl] = Math.max(arr[lvl] || 0, stars); save({ puzzle: arr }) }
  }
  const fresh = () => { setLevels(genLevels()); setPick({}); setChecked(false) }
  const unlocked = (i) => i === 0 || (progress[i - 1] || 0) > 0

  return (
    <div className="mx-auto w-full max-w-3xl px-4 pb-8 text-white">
      <div className="mb-3 flex flex-wrap gap-2">
        {levels.map((_, i) => (
          <button key={i} disabled={!unlocked(i)} onClick={() => go(i)} className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold transition ${lvl === i ? 'bg-amber-400 text-brand-900' : 'bg-white/10 hover:bg-white/20 disabled:opacity-40'}`}>
            {!unlocked(i) && <Lock size={12} />}{t('Level {n}', { n: i + 1 })} <Stars n={progress[i] || 0} size={11} />
          </button>
        ))}
      </div>

      <p className="mb-3 rounded-xl bg-white/10 p-3 text-sm leading-relaxed">{R('Plan **one day** at home. Stay under **{b} units** and reach **{c} comfort points**. The fridge always runs ({f} units).', { b: L.budget, c: L.target, f: FRIDGE })}</p>

      <div className="mb-4 grid grid-cols-2 gap-3">
        <Meter label={t('Power used')} value={units} max={L.budget} unit={t('units')} bad={!okBudget} format={(v) => v.toFixed(2)} />
        <Meter label={t('Comfort')} value={comfort} max={L.target} unit="" bad={false} good={okComfort} format={(v) => v} />
      </div>

      <div className="space-y-3">
        {needs.map((n) => (
          <div key={n.id} className="rounded-2xl bg-white/[0.07] p-3">
            <div className="mb-2 flex items-center gap-2 text-sm font-bold"><span className="text-xl">{n.emoji}</span>{t(n.name)}</div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {n.opts.map((o, i) => {
                const on = (pick[n.id] ?? 0) === i
                return (
                  <button key={o.name} onClick={() => choose(n, i)} className={`rounded-xl border-2 px-2 py-2 text-center text-[12px] leading-tight transition active:scale-95 ${on ? 'border-amber-400 bg-amber-400/20 shadow-[0_0_14px_rgba(251,191,36,.35)]' : 'border-white/10 bg-white/5 hover:border-white/30'}`}>
                    <div className="text-xl">{o.e}</div>
                    <div className="mt-0.5 font-semibold">{t(o.name)}</div>
                    <div className="mt-1 text-[10.5px] text-white/60">{o.u} {t('units')} · {'😊'.repeat(o.c) || '–'}</div>
                  </button>
                )
              })}
            </div>
          </div>
        ))}
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button onClick={submit} className="flex items-center gap-1.5 rounded-xl bg-amber-400 px-5 py-2.5 text-sm font-bold text-brand-900 shadow hover:brightness-105"><Check size={16} />{t('Check my plan')}</button>
        <button onClick={reset} className="flex items-center gap-1.5 rounded-xl bg-white/10 px-4 py-2.5 text-sm font-semibold hover:bg-white/20"><RotateCcw size={15} />{t('Reset')}</button>
        <button onClick={fresh} className="flex items-center gap-1.5 rounded-xl bg-white/10 px-4 py-2.5 text-sm font-semibold hover:bg-white/20">🎲 {t('New puzzle')}</button>
        <span className="ml-auto text-xs text-white/70">💡 {t(L.hint)}</span>
      </div>

      {checked && !win && (
        <div className="mt-4 rounded-xl border border-red-300/40 bg-red-500/15 p-3 text-sm">
          {!okBudget ? t('Too much power! You are {n} units over the limit. Swap a heavy device for a lighter one.', { n: (units - L.budget).toFixed(2) }) : t('You are saving power, but not comfortable enough. You need {n} more comfort points.', { n: target(L, comfort) })}
        </div>
      )}
      {checked && win && (
        <Result title={t('Level cleared!')} stars={stars} onAgain={fresh} onBack={onDone}
          next={lvl < levels.length - 1 ? () => go(lvl + 1) : null}>
          <p>{t('Your day uses {u} units — about {m} a day, or {mm} a month at your rate.', { u: units.toFixed(2), m: inr(units * rate, 0), mm: inr(units * rate * 30, 0) })}</p>
          <p className="mt-2 rounded-xl bg-amber-50 p-3 text-left text-[13px] text-amber-900">💡 {t(L.hint)}</p>
        </Result>
      )}
    </div>
  )
}
const target = (L, comfort) => Math.max(0, L.target - comfort)

function Meter({ label, value, max, unit, bad, good, format }) {
  const p = Math.min(100, (value / max) * 100)
  return (
    <div className="rounded-2xl bg-white/[0.07] p-3">
      <div className="mb-1 flex items-baseline justify-between text-xs text-white/70"><span>{label}</span><span className="text-sm font-bold text-white tabular-nums">{format(value)} / {max} {unit}</span></div>
      <div className="h-3 overflow-hidden rounded-full bg-black/30"><div className={`h-full rounded-full transition-all duration-500 ${bad ? 'bg-red-500' : good ? 'bg-emerald-400' : 'bg-amber-400'}`} style={{ width: `${p}%` }} /></div>
    </div>
  )
}

function Result({ title, stars, children, onAgain, onBack, next }) {
  const t = useT()
  useEffect(() => { sfx('win'); confetti() }, [])
  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
      <div className="w-full max-w-sm rounded-3xl bg-white p-6 text-center text-ink shadow-2xl">
        <div className="text-5xl">{stars === 3 ? '🏆' : stars === 2 ? '🌟' : '🎉'}</div>
        <h2 className="mt-1 text-xl font-bold">{title}</h2>
        <div className="my-2 flex justify-center"><span className="inline-flex gap-1">{[1, 2, 3].map((i) => <Star key={i} size={26} className={i <= stars ? 'fill-amber-400 text-amber-400' : 'text-slate-300'} />)}</span></div>
        <div className="text-sm">{children}</div>
        <div className="mt-4 flex flex-wrap justify-center gap-2">
          {next && <button onClick={next} className="flex items-center gap-1 rounded-xl bg-brand-600 px-4 py-2 text-sm font-bold text-white hover:bg-brand-700">{t('Next level')}<ChevronRight size={16} /></button>}
          <button onClick={onAgain} className="rounded-xl border border-line px-4 py-2 text-sm font-semibold hover:bg-[#f3f7f7]">{t('Play again')}</button>
          <button onClick={onBack} className="rounded-xl border border-line px-4 py-2 text-sm font-semibold hover:bg-[#f3f7f7]">{t('Game menu')}</button>
        </div>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------- shell */
export default function PowerGame() {
  const nav = useNavigate()
  const t = useT()
  const [mode, setMode] = useState('menu')
  const exit = useCallback(() => nav('/'), [nav])
  const saved = load()
  const puzzleStars = (saved.puzzle || []).reduce((s, x) => s + (x || 0), 0)

  useEffect(() => {
    const h = (e) => { if (e.key === 'Escape') (mode === 'menu' ? exit() : setMode('menu')) }
    window.addEventListener('keydown', h)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { window.removeEventListener('keydown', h); document.body.style.overflow = prev }
  }, [mode, exit])

  const title = mode === 'memory' ? t('Memory Match') : mode === 'puzzle' ? t('Power Budget Puzzle') : t('Power Brain')

  return createPortal(
    <div className="fixed inset-0 z-[70] flex flex-col overflow-y-auto bg-gradient-to-br from-[#052f2c] via-[#0b4a44] to-[#16324f] text-white" role="dialog" aria-modal="true" aria-label={title}>
      <header className="sticky top-0 z-10 flex items-center gap-3 bg-black/20 px-4 py-3 backdrop-blur">
        {mode !== 'menu' ? (
          <button onClick={() => setMode('menu')} className="flex items-center gap-1 rounded-lg bg-white/10 px-3 py-1.5 text-sm font-semibold hover:bg-white/20"><ArrowLeft size={16} />{t('Menu')}</button>
        ) : <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-400 text-brand-900"><Brain size={20} /></span>}
        <h1 className="flex-1 truncate text-lg font-bold tracking-tight">{title}</h1>
        <SoundBtn />
        <LanguageSwitcher compact className="!bg-white/10 !border-white/20" />
        <button onClick={exit} aria-label={t('Close game')} className="flex items-center gap-1 rounded-lg bg-white/10 px-3 py-1.5 text-sm font-semibold hover:bg-red-500/70"><X size={16} />{t('Exit')}</button>
      </header>

      {mode === 'menu' && (
        <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center px-4 py-8">
          <div className="mb-8 text-center">
            <div className="text-6xl">🧠⚡</div>
            <h2 className="mt-3 text-3xl font-extrabold tracking-tight">{t('Power Brain')}</h2>
            <p className="mt-2 text-white/75">{t('Train your brain and learn how to cut your electricity bill.')}</p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <MenuCard onClick={() => setMode('memory')} emoji="🃏" title={t('Memory Match')} text={t('Flip the cards and match each device with its power. Learn what really uses electricity.')} badge={<Stars n={saved.memory || 0} size={16} />} time={t('2 min')} />
            <MenuCard onClick={() => setMode('puzzle')} emoji="🧩" title={t('Power Budget Puzzle')} text={t('Plan a whole day at home within a power budget. 4 levels, from easy to tricky.')} badge={<span className="flex items-center gap-1 text-xs text-amber-300"><Star size={13} className="fill-amber-400 text-amber-400" />{puzzleStars}/12</span>} time={t('3 min')} />
          </div>
          <p className="mt-6 text-center text-xs text-white/50">{t('Wattages in the games are typical values, not your own devices.')}</p>
        </div>
      )}
      {mode === 'memory' && <MemoryGame onDone={() => setMode('menu')} />}
      {mode === 'puzzle' && <PuzzleGame onDone={() => setMode('menu')} />}
    </div>,
    document.body,
  )
}

function SoundBtn() {
  const [on, setOn] = useState(soundOn)
  return <button onClick={() => { setSound(!on); setOn(!on); if (!on) sfx('pick') }} aria-label="Sound" className="rounded-lg bg-white/10 px-2.5 py-1.5 text-base leading-none hover:bg-white/20">{on ? '🔊' : '🔇'}</button>
}

function MenuCard({ onClick, emoji, title, text, badge, time }) {
  const t = useT()
  return (
    <button onClick={onClick} className="group rounded-3xl border border-white/15 bg-white/[0.08] p-5 text-left shadow-xl transition hover:-translate-y-1 hover:bg-white/[0.14] active:scale-[.98]">
      <div className="flex items-start justify-between"><span className="text-5xl transition group-hover:scale-110">{emoji}</span>{badge}</div>
      <h3 className="mt-3 text-lg font-bold">{title}</h3>
      <p className="mt-1 text-sm leading-relaxed text-white/70">{text}</p>
      <div className="mt-4 flex items-center justify-between text-xs"><span className="rounded-full bg-white/10 px-2.5 py-1">⏱ {time}</span><span className="flex items-center gap-1 font-bold text-amber-300">{t('Play')} <ChevronRight size={15} /></span></div>
    </button>
  )
}
