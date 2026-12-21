import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { CornerDownLeft, LogOut, MessageCircle, PanelLeft, PlusCircle, Search } from 'lucide-react'
import { SIDE_NAV as NAV } from '../layout/AppLayout'
import { useAuth } from '../state/AuthContext'
import { cx } from './ui'
import { useT } from '../i18n'

/** Ctrl/⌘ + K quick launcher for pages and actions. */
export default function CommandPalette({ open, onClose, onToggleSidebar }) {
  const t = useT()
  const nav = useNavigate()
  const { logout } = useAuth()
  const [q, setQ] = useState('')
  const [idx, setIdx] = useState(0)
  const inputRef = useRef(null)

  const all = useMemo(() => [
    ...NAV.map((n) => ({ id: n.to, label: n.label, hint: 'Go to page', icon: n.icon, run: () => nav(n.to) })),
    { id: 'a-ask', label: 'Ask VoltWise assistant', hint: 'Action', icon: MessageCircle, run: () => window.dispatchEvent(new Event('voltwise:assistant')) },
    { id: 'a-side', label: 'Toggle sidebar', hint: 'Action', icon: PanelLeft, run: onToggleSidebar },
    { id: 'a-out', label: 'Log out', hint: 'Action', icon: LogOut, run: logout },
  ], [nav, logout, onToggleSidebar])

  const list = useMemo(() => {
    const ql = q.trim().toLowerCase()
    return ql ? all.filter((i) => i.label.toLowerCase().includes(ql) || t(i.label).toLowerCase().includes(ql)) : all
  }, [q, all, t])

  useEffect(() => { if (open) { setQ(''); setIdx(0); setTimeout(() => inputRef.current?.focus(), 30) } }, [open])
  useEffect(() => setIdx(0), [q])
  if (!open) return null

  const go = (item) => { onClose(); item?.run() }
  const key = (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setIdx((i) => Math.min(i + 1, list.length - 1)) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setIdx((i) => Math.max(i - 1, 0)) }
    else if (e.key === 'Enter') go(list[idx])
    else if (e.key === 'Escape') onClose()
  }

  return (
    <div className="fixed inset-0 z-[60] flex items-start justify-center bg-black/40 p-4 pt-[14vh] backdrop-blur-[2px]" onMouseDown={onClose}>
      <div className="page-enter w-full max-w-lg overflow-hidden rounded-2xl bg-white shadow-2xl" onMouseDown={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-2.5 border-b border-line px-4">
          <Search size={18} className="text-muted" />
          <input ref={inputRef} value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={key} placeholder={t('Search pages and actions…')} className="w-full bg-transparent py-3.5 text-[15px] outline-none" aria-label={t('Command search')} />
          <kbd className="rounded border border-line px-1.5 py-0.5 text-[10px] text-muted">Esc</kbd>
        </div>
        <ul className="max-h-[50vh] overflow-y-auto p-2">
          {list.length === 0 && <li className="px-3 py-6 text-center text-sm text-muted">Nothing matches “{q}”.</li>}
          {list.map((it, i) => {
            const Icon = it.icon
            return (
              <li key={it.id}>
                <button onMouseEnter={() => setIdx(i)} onClick={() => go(it)} className={cx('flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm', i === idx ? 'bg-brand-50 text-brand-800' : 'text-ink')}>
                  <Icon size={17} className="shrink-0 text-brand-600" /><span className="flex-1">{t(it.label)}</span>
                  <span className="text-[11px] text-muted">{t(it.hint)}</span>{i === idx && <CornerDownLeft size={14} className="text-muted" />}
                </button>
              </li>
            )
          })}
        </ul>
        <div className="flex gap-4 border-t border-line bg-[#f7fafa] px-4 py-2 text-[11px] text-muted"><span>↑↓ navigate</span><span>↵ open</span><span>Ctrl K toggle</span></div>
      </div>
    </div>
  )
}
