import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { ClipboardList, ExternalLink, Heart, Home, LogOut, Megaphone, MessageCircle, Plus, Search, Shield, User, Wallet, type LucideIcon } from 'lucide-react'
import { useAuth } from '../lib/auth'
import { supabase } from '../lib/supabase'
import Logo from './Logo'
import { AnnonceBar } from './Annonce'
import { NotifBell, PushBanner } from './Notifications'
import { Avatar } from './ui'

/**
 * iPhone (iOS 26, appli installée) : après un clavier ou un menu déroulant, Safari garde parfois
 * une zone d'affichage décalée et la barre du bas « remonte » au milieu de l'écran.
 * On recale l'en-tête et la barre sur la zone réellement visible, et on la cache pendant la saisie.
 */
function useRecalageIOS(nav: React.RefObject<HTMLElement | null>, head: React.RefObject<HTMLElement | null>) {
  useEffect(() => {
    const vv = window.visualViewport
    if (!vv) return
    const saisie = () => { const a = document.activeElement as HTMLElement | null; return !!a && (/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) || a.isContentEditable) }
    const fit = () => {
      const n = nav.current, h = head.current
      if (window.innerWidth >= 768) { if (n) { n.style.transform = ''; n.style.visibility = '' } if (h) h.style.transform = ''; return }
      const clavier = saisie() && vv.height < window.innerHeight - 120
      const dy = Math.round(vv.height + vv.offsetTop - window.innerHeight)
      if (n) { n.style.visibility = clavier ? 'hidden' : ''; n.style.transform = !clavier && Math.abs(dy) > 1 ? `translateY(${dy}px)` : '' }
      if (h) h.style.transform = vv.offsetTop > 1 && vv.scale <= 1.01 ? `translateY(${Math.round(vv.offsetTop)}px)` : ''
    }
    const sortie = () => setTimeout(() => { window.scrollTo(window.scrollX, window.scrollY); fit() }, 80)
    fit()
    vv.addEventListener('resize', fit); vv.addEventListener('scroll', fit); window.addEventListener('scroll', fit, { passive: true })
    document.addEventListener('focusin', fit); document.addEventListener('focusout', sortie)
    return () => {
      vv.removeEventListener('resize', fit); vv.removeEventListener('scroll', fit); window.removeEventListener('scroll', fit)
      document.removeEventListener('focusin', fit); document.removeEventListener('focusout', sortie)
    }
  }, [nav, head])
}

type Item = { to: string; icon: LucideIcon; label: string; badge?: number }

const TITRES: [RegExp, string, string?][] = [
  [/^\/accueil/, 'Tableau de bord'],
  [/^\/recherche/, 'Trouver des créateurs', 'Filtrez par réseau, niche, pays et budget'],
  [/^\/favoris/, 'Favoris', 'Les créateurs que vous suivez'],
  [/^\/campagnes\/.+/, 'Campagne'],
  [/^\/campagnes/, 'Campagnes'],
  [/^\/messages/, 'Messages'],
  [/^\/commandes\/.+/, 'Détail de la commande'],
  [/^\/commandes/, 'Commandes', 'Suivez vos collaborations et paiements'],
  [/^\/profil/, 'Mon profil'],
  [/^\/gains/, 'Mes gains', 'Solde, séquestre et retraits Mobile Money'],
  [/^\/admin/, 'Administration'],
]

export default function Layout() {
  const { profile, signOut } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [unread, setUnread] = useState(0)
  const [username, setUsername] = useState<string | null>(null)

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

  useEffect(() => {
    if (profile?.role === 'influenceur') supabase.from('influencer_profiles').select('username').eq('user_id', profile.id).maybeSingle().then(({ data }) => setUsername(data?.username ?? null))
  }, [profile])

  const navRef = useRef<HTMLElement>(null)
  const headRef = useRef<HTMLElement>(null)
  useRecalageIOS(navRef, headRef)
  if (!profile) return null
  const r = profile.role
  const principal: Item[] = r === 'admin'
    ? [{ to: '/admin', icon: Shield, label: 'Administration' }, { to: '/messages', icon: MessageCircle, label: 'Messages' }, { to: '/commandes', icon: ClipboardList, label: 'Commandes' }]
    : [
        { to: '/accueil', icon: Home, label: 'Accueil' },
        r === 'entreprise' ? { to: '/recherche', icon: Search, label: 'Recherche' } : { to: '/campagnes', icon: Megaphone, label: 'Campagnes' },
        { to: '/messages', icon: MessageCircle, label: 'Messages', badge: unread },
        { to: '/commandes', icon: ClipboardList, label: 'Commandes' },
        { to: '/profil', icon: User, label: 'Profil' },
      ]
  const extra: Item[] = r === 'influenceur'
    ? [{ to: '/gains', icon: Wallet, label: 'Mes gains' }]
    : r === 'entreprise' ? [{ to: '/campagnes', icon: Megaphone, label: 'Mes campagnes' }, { to: '/favoris', icon: Heart, label: 'Favoris' }] : []

  const [titre, sousTitre] = (TITRES.find(([re]) => re.test(location.pathname)) ?? [null, 'KOLABO']).slice(1) as [string, string?]
  const nomRole = r === 'influenceur' ? 'Créateur' : r === 'entreprise' ? 'Marque' : 'Administrateur'
  const deco = async () => { await signOut(); navigate('/') }
  const enChat = /^\/messages\/.+/.test(location.pathname)

  const navCls = ({ isActive }: { isActive: boolean }) =>
    `group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-[14px] font-semibold transition ${isActive ? 'bg-brand-50 text-brand-700 dark:bg-brand-900/30 dark:text-brand-200' : 'text-ink-soft hover:bg-panel hover:text-ink dark:text-slate-300 dark:hover:bg-slate-800'}`
  const lien = (i: Item) => (
    <NavLink key={i.to + i.label} to={i.to} className={navCls}>
      {({ isActive }) => <>
        {isActive && <span className="absolute -left-4 top-1/2 h-6 w-1 -translate-y-1/2 rounded-r-full bg-brand-700" />}
        <i.icon className={`h-[18px] w-[18px] ${isActive ? '' : 'text-ink-muted group-hover:text-ink'}`} /> {i.label}
        {i.badge ? <span className="ml-auto rounded-full bg-brand-700 px-2 py-0.5 text-[11px] font-bold leading-none text-white">{i.badge}</span> : null}
      </>}
    </NavLink>
  )

  // action rapide de la barre du haut
  const action = r === 'influenceur'
    ? (username ? <a href={`/@${username}`} target="_blank" className="btn-ghost hidden h-10 px-4 text-sm lg:inline-flex"><ExternalLink className="h-4 w-4" /> Mon media kit</a> : null)
    : r === 'entreprise' ? <Link to="/campagnes?nouvelle=1" className="btn-primary hidden h-10 px-4 text-sm lg:inline-flex"><Plus className="h-4 w-4" /> Nouvelle campagne</Link> : null

  return (
    <div className="min-h-[100dvh] bg-canvas dark:bg-slate-950 md:flex">
      {/* ===== Menu latéral (ordinateur) ===== */}
      <aside className="sticky top-0 hidden h-[100dvh] w-[260px] shrink-0 flex-col border-r border-line bg-white px-4 py-5 dark:border-slate-800 dark:bg-slate-900 md:flex">
        <Link to="/accueil" className="mb-7 px-2"><Logo size={30} /></Link>
        <p className="mb-2 px-3 text-[11px] font-bold uppercase tracking-wider text-ink-muted">Menu</p>
        <nav className="flex flex-col gap-0.5">{principal.map(lien)}</nav>
        {extra.length > 0 && <>
          <p className="mb-2 mt-6 px-3 text-[11px] font-bold uppercase tracking-wider text-ink-muted">{r === 'influenceur' ? 'Argent' : 'Marketing'}</p>
          <nav className="flex flex-col gap-0.5">{extra.map(lien)}</nav>
        </>}

        <div className="mt-auto space-y-3">
          {r === 'influenceur' && (
            <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-brand-700 to-[#5B3BF7] p-4 text-white">
              <div className="absolute -right-6 -top-6 h-20 w-20 rounded-full bg-white/15" />
              <p className="relative text-sm font-bold">Votre media kit</p>
              <p className="relative mt-0.5 text-xs text-white/80">Partagez-le dans votre bio pour recevoir des offres.</p>
              <Link to={username ? `/@${username}` : '/profil'} target={username ? '_blank' : undefined} className="relative mt-3 inline-flex items-center gap-1 rounded-full bg-white px-3 py-1.5 text-xs font-bold text-brand-700">{username ? 'Voir ma page' : 'Le créer'} <ExternalLink className="h-3 w-3" /></Link>
            </div>
          )}
          {r === 'entreprise' && (
            <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-brand-700 to-[#5B3BF7] p-4 text-white">
              <div className="absolute -right-6 -top-6 h-20 w-20 rounded-full bg-white/15" />
              <p className="relative text-sm font-bold">Lancez une campagne</p>
              <p className="relative mt-0.5 text-xs text-white/80">Les créateurs concernés sont prévenus tout de suite.</p>
              <Link to="/campagnes?nouvelle=1" className="relative mt-3 inline-flex items-center gap-1 rounded-full bg-white px-3 py-1.5 text-xs font-bold text-brand-700"><Plus className="h-3 w-3" /> Publier</Link>
            </div>
          )}
          <div className="flex items-center gap-3 rounded-2xl border border-line p-2.5 dark:border-slate-800">
            <Avatar url={profile.avatar_url} name={profile.nom_complet} size={36} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-bold">{profile.nom_complet || 'Mon compte'}</p>
              <p className="text-xs font-medium text-ink-muted">{nomRole}</p>
            </div>
            <button onClick={deco} title="Déconnexion" className="rounded-lg p-2 text-ink-muted hover:bg-panel hover:text-red-600 dark:hover:bg-slate-800"><LogOut className="h-4 w-4" /></button>
          </div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* ===== Barre du haut (ordinateur) ===== */}
        <header className="sticky top-0 z-30 hidden h-16 items-center gap-4 border-b border-line bg-white/85 px-8 backdrop-blur dark:border-slate-800 dark:bg-slate-900/85 md:flex">
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-lg font-extrabold leading-tight">{titre}</h1>
            {sousTitre && <p className="truncate text-xs text-ink-muted">{sousTitre}</p>}
          </div>
          {action}
          <NotifBell />
          <Link to={r === 'admin' ? '/admin' : '/profil'} className="rounded-full ring-2 ring-transparent transition hover:ring-brand-100"><Avatar url={profile.avatar_url} name={profile.nom_complet} size={36} /></Link>
        </header>

        {/* ===== En-tête (mobile) ===== */}
        <header ref={headRef} className={`sticky top-0 z-30 flex items-center justify-between border-b border-line bg-white/90 px-4 pb-2 pt-[calc(env(safe-area-inset-top)+8px)] backdrop-blur dark:border-slate-800 dark:bg-slate-900/90 md:hidden ${enChat ? 'hidden' : ''}`}>
          <Link to="/accueil"><Logo size={26} /></Link>
          <div className="flex items-center">
            <NotifBell />
            {extra.map((i) => (
              <NavLink key={i.to} to={i.to} className={({ isActive }) => `rounded-full p-2.5 ${isActive ? 'bg-brand-50 text-brand-700' : 'text-ink-soft dark:text-slate-300'}`} title={i.label}><i.icon className="h-5 w-5" /></NavLink>
            ))}
            <button onClick={deco} className="rounded-full p-2.5 text-ink-soft dark:text-slate-300" title="Déconnexion"><LogOut className="h-5 w-5" /></button>
          </div>
        </header>

        <main className="pb-safe mx-auto w-full max-w-6xl flex-1 px-4 py-5 md:px-8 md:py-8 md:pb-10">
          {profile.suspendu && (
            <div className="mb-4 rounded-2xl bg-red-50 p-3 text-sm font-semibold text-red-700 dark:bg-red-950 dark:text-red-200">Votre compte est suspendu. Contactez le support KOLABO.</div>
          )}
          <AnnonceBar className="mb-4" />
          <PushBanner />
          <Outlet />
        </main>
      </div>

      {/* ===== Barre du bas (mobile) ===== */}
      <nav ref={navRef} className="fixed inset-x-0 bottom-0 z-40 flex border-t border-line bg-white px-1 pb-[max(env(safe-area-inset-bottom),6px)] pt-1.5 [transform:translateZ(0)] dark:border-slate-800 dark:bg-slate-900 md:hidden">
        {principal.map((i) => (
          <NavLink key={i.to} to={i.to} className={({ isActive }) => `relative flex flex-1 flex-col items-center gap-0.5 py-1 text-[10px] font-bold transition ${isActive ? 'text-brand-700' : 'text-ink-muted'}`}>
            {({ isActive }) => <>
              <span className={`flex h-8 w-14 items-center justify-center rounded-full transition ${isActive ? 'bg-brand-50 dark:bg-brand-900/40' : ''}`}><i.icon className="h-5 w-5" /></span>
              {i.label}
              {i.badge ? <span className="absolute right-[22%] top-0 h-4 min-w-4 rounded-full bg-accent-500 px-1 text-[10px] leading-4 text-white ring-2 ring-white">{i.badge}</span> : null}
            </>}
          </NavLink>
        ))}
      </nav>
    </div>
  )
}
