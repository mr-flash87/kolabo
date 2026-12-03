import { useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { Home, Search, MessageCircle, ClipboardList, User, Megaphone, Shield, LogOut, Wallet, Heart } from 'lucide-react'
import { useAuth } from '../lib/auth'
import { supabase } from '../lib/supabase'
import Logo from './Logo'
import { AnnonceBar } from './Annonce'
import { NotifBell, PushBanner } from './Notifications'
import { Avatar } from './ui'

export default function Layout() {
  const { profile, signOut } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [unread, setUnread] = useState(0)

  useEffect(() => {
    if (!profile) return
    const load = async () => {
      const { count } = await supabase.from('messages').select('id', { count: 'exact', head: true })
        .eq('lu', false).neq('sender_id', profile.id).not('sender_id', 'is', null)
      setUnread(count ?? 0)
    }
    load()
    const ch = supabase.channel('unread-' + profile.id)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'messages' }, load).subscribe()
    return () => { supabase.removeChannel(ch) }
  }, [profile, location.pathname])

  if (!profile) return null
  const r = profile.role
  const items = r === 'admin'
    ? [{ to: '/admin', icon: Shield, label: 'Admin' }, { to: '/messages', icon: MessageCircle, label: 'Messages' }, { to: '/commandes', icon: ClipboardList, label: 'Commandes' }]
    : [
        { to: '/accueil', icon: Home, label: 'Accueil' },
        r === 'entreprise' ? { to: '/recherche', icon: Search, label: 'Recherche' } : { to: '/campagnes', icon: Megaphone, label: 'Campagnes' },
        { to: '/messages', icon: MessageCircle, label: 'Messages', badge: unread },
        { to: '/commandes', icon: ClipboardList, label: 'Commandes' },
        { to: '/profil', icon: User, label: 'Profil' },
      ]
  const extra = r === 'influenceur'
    ? [{ to: '/gains', icon: Wallet, label: 'Mes gains' }]
    : r === 'entreprise' ? [{ to: '/campagnes', icon: Megaphone, label: 'Mes campagnes' }, { to: '/favoris', icon: Heart, label: 'Favoris' }] : []

  const linkCls = ({ isActive }: { isActive: boolean }) =>
    `flex items-center gap-3 rounded-2xl px-3.5 py-3 text-sm font-bold transition ${isActive ? 'bg-brand-700 text-white shadow-glow' : 'text-ink-soft hover:bg-panel dark:text-slate-300 dark:hover:bg-slate-800'}`

  return (
    <div className="min-h-screen md:flex md:gap-3 md:p-3">
      {/* Menu latéral flottant (ordinateur) */}
      <aside className="sticky top-3 hidden h-[calc(100vh-1.5rem)] w-64 shrink-0 flex-col rounded-4xl border border-line bg-white p-4 shadow-soft dark:border-slate-800 dark:bg-slate-900 md:flex">
        <div className="mb-8 flex items-center justify-between pl-2 pt-1"><Logo /><NotifBell /></div>
        <nav className="flex flex-1 flex-col gap-1">
          {[...items, ...extra].map((i) => (
            <NavLink key={i.to + i.label} to={i.to} className={linkCls}>
              <i.icon className="h-5 w-5" /> {i.label}
              {'badge' in i && (i as { badge?: number }).badge ? <span className="ml-auto rounded-full bg-accent-500 px-2 text-xs text-white">{(i as { badge?: number }).badge}</span> : null}
            </NavLink>
          ))}
        </nav>
        <div className="flex items-center gap-3 rounded-2xl bg-panel p-3 dark:bg-slate-800">
          <Avatar url={profile.avatar_url} name={profile.nom_complet} size={36} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-bold">{profile.nom_complet || 'Mon compte'}</p>
            <p className="text-xs font-semibold capitalize text-ink-muted">{profile.role}</p>
          </div>
          <button onClick={async () => { await signOut(); navigate('/') }} title="Déconnexion" className="rounded-full p-2 text-ink-muted hover:bg-white dark:hover:bg-slate-700"><LogOut className="h-4 w-4" /></button>
        </div>
      </aside>

      {/* En-tête flottant (mobile) */}
      <header className="sticky top-2 z-30 mx-2 mt-2 flex items-center justify-between rounded-full border border-line bg-white/90 py-2 pl-4 pr-2 shadow-float backdrop-blur dark:border-slate-800 dark:bg-slate-900/90 md:hidden">
        <Logo size={26} />
        <div className="flex items-center gap-1">
          <NotifBell />
          {extra.map((i) => (
            <NavLink key={i.to} to={i.to} className={({ isActive }) => `rounded-full p-2.5 ${isActive ? 'bg-brand-50 text-brand-700' : 'text-ink-soft dark:text-slate-300'}`} title={i.label}><i.icon className="h-5 w-5" /></NavLink>
          ))}
          <button onClick={async () => { await signOut(); navigate('/') }} className="rounded-full p-2.5 text-ink-soft dark:text-slate-300" title="Déconnexion"><LogOut className="h-5 w-5" /></button>
        </div>
      </header>

      <main className="pb-safe mx-auto w-full max-w-5xl flex-1 px-4 py-5 md:rounded-4xl md:bg-panel/60 md:px-8 md:py-8 md:pb-8 dark:md:bg-transparent">
        {profile.suspendu && (
          <div className="mb-4 rounded-2xl bg-red-50 p-3 text-sm font-semibold text-red-700 dark:bg-red-950 dark:text-red-200">Votre compte est suspendu. Contactez le support KOLABO.</div>
        )}
        <AnnonceBar className="mb-4" />
          <PushBanner />
        <Outlet />
      </main>

      {/* Barre du bas collée en bas de l'écran (mobile) */}
      <nav className="fixed inset-x-0 bottom-0 z-40 flex border-t border-line bg-white/95 px-1 pb-[max(env(safe-area-inset-bottom),6px)] pt-1.5 backdrop-blur dark:border-slate-800 dark:bg-slate-900/95 md:hidden">
        {items.map((i) => (
          <NavLink key={i.to} to={i.to} className={({ isActive }) => `relative flex flex-1 flex-col items-center gap-0.5 py-1 text-[10px] font-bold transition ${isActive ? 'text-brand-700' : 'text-ink-muted'}`}>
            {({ isActive }) => <>
            <span className={`flex h-8 w-14 items-center justify-center rounded-full transition ${isActive ? 'bg-brand-50 dark:bg-brand-900/40' : ''}`}><i.icon className="h-5 w-5" /></span>
            {i.label}
            {'badge' in i && (i as { badge?: number }).badge ? <span className="absolute right-[22%] top-0 h-4 min-w-4 rounded-full bg-accent-500 px-1 text-[10px] leading-4 text-white ring-2 ring-white">{(i as { badge?: number }).badge}</span> : null}
            </>}
          </NavLink>
        ))}
      </nav>
    </div>
  )
}
