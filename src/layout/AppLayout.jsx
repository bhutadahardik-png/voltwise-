import { useEffect, useMemo, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import {
  LayoutDashboard, UploadCloud, FileText, GitCompareArrows, BarChart3, Plug, ShieldAlert, LineChart,
  Scale, Lightbulb, Users, Download, Settings, Zap, Menu, Search, Bell, X, CheckCheck, LogOut, ChevronDown, PanelLeftClose, PanelLeftOpen, Leaf, Gamepad2, Trophy,
} from 'lucide-react'
import { useStore } from '../state/StoreContext'
import { useAuth } from '../state/AuthContext'
import { buildNotifications } from '../utils/analytics'
import { Badge, cx } from '../components/ui'
import Assistant from '../components/Assistant'
import { ChampionshipPopup } from '../components/Championship'
import { applyTheme, getTheme } from '../utils/fx'
import CommandPalette from '../components/CommandPalette'
import { LanguageSwitcher, useT } from '../i18n'
import { ListenButton } from '../i18n/Listen'
import { setEco, useEcoMode, watchBattery } from '../utils/ecoMode'

const ITEM = {
  overview: { to: '/', label: 'Home', icon: LayoutDashboard },
  upload: { to: '/upload', label: 'Upload Bill', icon: UploadCloud },
  bills: { to: '/bills', label: 'My Bills', icon: FileText },
  compare: { to: '/compare', label: 'Compare Bills', icon: GitCompareArrows },
  analytics: { to: '/analytics', label: 'Consumption Analytics', icon: BarChart3 },
  anomalies: { to: '/anomalies', label: 'Anomaly Detection', icon: ShieldAlert },
  prediction: { to: '/prediction', label: 'Next Bill', icon: LineChart },
  appliances: { to: '/appliances', label: 'My Appliances', icon: Plug },
  tariffs: { to: '/tariffs', label: 'Tariff Comparison', icon: Scale },
  recs: { to: '/recommendations', label: 'Saving Tips', icon: Lightbulb },
  eco: { to: '/eco', label: 'Eco Impact', icon: Leaf },
  household: { to: '/household', label: 'Household Management', icon: Users },
  reports: { to: '/reports', label: 'Reports & Downloads', icon: Download },
  rank: { to: '/rank', label: 'Championship', icon: Trophy },
  game: { to: '/game', label: 'Play & Save', icon: Gamepad2 },
  settings: { to: '/settings', label: 'Settings', icon: Settings },
}

// Simple flat menu: only what people use every day. Other pages stay reachable from links inside the app.
export const SIDE_NAV = ['overview', 'upload', 'bills', 'compare', 'recs', 'rank', 'game', 'settings'].map((k) => ITEM[k])
export const NAV = Object.values(ITEM) // used for page titles, including pages not shown in the menu

const linkCls = ({ isActive }) => cx(
  'flex items-center gap-3 rounded-lg px-3 py-2 text-[13.5px] font-medium transition-all [&>svg]:transition-transform hover:[&>svg]:scale-110',
  isActive ? 'bg-white/15 text-white shadow-[inset_3px_0_0_#f5a524] backdrop-blur' : 'text-brand-100/80 hover:translate-x-0.5 hover:bg-white/8 hover:text-white',
)

function ThemeToggle() {
  const t = useT()
  const [m, setM] = useState(getTheme)
  const flip = () => { const n = m === 'dark' ? 'light' : 'dark'; applyTheme(n); setM(n) }
  return <button onClick={flip} aria-label={m === 'dark' ? t('Light mode') : t('Dark mode')} title={m === 'dark' ? t('Light mode') : t('Dark mode')} className="rounded-lg border border-line bg-white p-2 text-base leading-none hover:bg-[#f3f7f7]">{m === 'dark' ? '☀️' : '🌙'}</button>
}

function Sidebar({ onNavigate, collapsed = false, onToggle }) {
  const t = useT()
  const { user, logout } = useAuth()

  return (
    <aside className={cx('side flex h-full flex-col text-white transition-[width] duration-300', collapsed ? 'w-[68px]' : 'w-64')}>
      <div className={cx('flex items-center py-5', collapsed ? 'justify-center px-2' : 'px-5')}>
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-amber-volt text-brand-900"><Zap size={20} fill="currentColor" /></span>
          {!collapsed && <div><div className="text-lg font-bold leading-none tracking-tight">VoltWise</div><div className="mt-1 text-[10px] uppercase tracking-widest text-brand-200/80">{t('Energy intelligence')}</div></div>}
        </div>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 pb-4">
        {SIDE_NAV.map(({ to, label, icon: Icon }) => (
          <NavLink key={to} to={to} end={to === '/'} onClick={onNavigate} title={t(label)} className={linkCls}>
            <Icon size={18} className="shrink-0" />{!collapsed && <span className="truncate">{t(label)}</span>}
          </NavLink>
        ))}
      </nav>

      <div className={cx('border-t border-white/10 py-3', collapsed ? 'flex flex-col items-center gap-2 px-2' : 'flex items-center gap-2.5 px-4')}>
        <span title={user.name} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-amber-volt text-sm font-bold text-brand-900">{user.name[0]?.toUpperCase()}</span>
        {!collapsed && <div className="min-w-0 flex-1"><div className="truncate text-[13px] font-semibold">{user.name}</div><div className="truncate text-[11px] text-brand-200/70">{user.email}</div></div>}
        <button onClick={logout} title={t('Log out')} aria-label={t('Log out')} className="rounded-lg p-2 text-brand-100/80 hover:bg-white/10 hover:text-white"><LogOut size={17} /></button>
      </div>
    </aside>
  )
}

function Notifications() {
  const t = useT()
  const state = useStore()
  const nav = useNavigate()
  const [open, setOpen] = useState(false)
  const items = useMemo(() => buildNotifications(state), [state])
  const read = state.settings.readNotifications || []
  const unread = items.filter((n) => !read.includes(n.id))
  return (
    <div className="relative">
      <button onClick={() => setOpen((o) => !o)} className="relative rounded-lg border border-line bg-white p-2 text-muted hover:text-ink" aria-label={t('Notifications')}>
        <Bell size={18} />
        {unread.length > 0 && <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white">{unread.length}</span>}
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-30" onClick={() => setOpen(false)} />
          <div className="page-enter absolute right-0 z-40 mt-2 w-[min(92vw,380px)] rounded-xl border border-line bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-line px-4 py-3">
              <span className="text-sm font-semibold">{t('Alert centre')}</span>
              <button disabled={!unread.length} onClick={() => state.setSettings({ readNotifications: items.map((i) => i.id) })} className="flex items-center gap-1 text-xs font-medium text-brand-600 disabled:text-muted"><CheckCheck size={14} />{t('Mark all read')}</button>
            </div>
            <div className="max-h-96 overflow-y-auto">
              {items.length === 0 && <p className="px-4 py-8 text-center text-sm text-muted">{t('You’re all caught up. No alerts right now.')}</p>}
              {items.map((n) => (
                <button key={n.id} onClick={() => { state.setSettings({ readNotifications: [...new Set([...read, n.id])] }); setOpen(false); nav(n.link) }}
                  className={cx('block w-full border-b border-[#eef3f2] px-4 py-3 text-left hover:bg-[#f7fafa]', read.includes(n.id) && 'opacity-60')}>
                  <div className="flex items-center gap-2">
                    <span className={cx('h-2 w-2 rounded-full', n.level === 'high' ? 'bg-red-500' : 'bg-amber-400')} />
                    <span className="text-[13px] font-semibold">{t(n.title)}</span>
                  </div>
                  <p className="mt-0.5 line-clamp-2 pl-4 text-xs text-muted">{t(n.text)}</p>
                </button>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  )
}

export default function AppLayout() {
  const t = useT()
  const [mobile, setMobile] = useState(false)
  const [palette, setPalette] = useState(false)
  const eco = useEcoMode()
  useEffect(() => watchBattery(), [])
  useEffect(() => {
    const h = (e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setPalette((p) => !p) } }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [])
  const [collapsed, setCollapsed] = useState(() => { try { return localStorage.getItem('voltwise.sidebar') === 'collapsed' } catch { return false } })
  const toggleSidebar = () => setCollapsed((c) => { const n = !c; try { localStorage.setItem('voltwise.sidebar', n ? 'collapsed' : 'open') } catch { /* ignore */ } return n })
  const { pathname } = useLocation()
  const { usingSample, household } = useStore()
  const current = NAV.find((n) => (n.to === '/' ? pathname === '/' : pathname.startsWith(n.to)))
  return (
    <div className="dash-enter flex h-full">
      <div className="hidden lg:block"><Sidebar collapsed={collapsed} onToggle={toggleSidebar} /></div>
      {mobile && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-black/40" onClick={() => setMobile(false)} />
          <div className="relative h-full w-64"><Sidebar onNavigate={() => setMobile(false)} />
            <button onClick={() => setMobile(false)} className="absolute right-[-40px] top-3 rounded-full bg-white p-1.5 shadow" aria-label={t('Close menu')}><X size={16} /></button>
          </div>
        </div>
      )}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="top flex items-center gap-3 border-b border-line px-4 py-2.5 sm:px-6">
          <button onClick={() => setMobile(true)} className="rounded-lg border border-line p-2 lg:hidden" aria-label={t('Open menu')}><Menu size={18} /></button>
          <button onClick={toggleSidebar} className="hidden rounded-lg border border-line p-2 text-muted hover:text-ink lg:block" aria-label={collapsed ? t('Expand sidebar') : t('Collapse sidebar')} title={collapsed ? t('Expand sidebar') : t('Collapse sidebar')}>{collapsed ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}</button>
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm font-semibold">{current ? t(current.label) : 'VoltWise'}</div>
            <div className="truncate text-xs text-muted">{household.name}</div>
          </div>
          <ThemeToggle />
          <ListenButton />
          <LanguageSwitcher compact className="hidden sm:inline-flex" />
          <Notifications />
        </header>
        <main className="flex-1 overflow-y-auto">
          <div key={pathname} className="page-enter mx-auto max-w-[1280px] px-4 py-6 sm:px-6"><Outlet /></div>
        </main>
      </div>
      <CommandPalette open={palette} onClose={() => setPalette(false)} onToggleSidebar={toggleSidebar} />
      <Assistant />
      <ChampionshipPopup />
    </div>
  )
}
