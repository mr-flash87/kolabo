import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, ClipboardList, Copy, Eye, Megaphone, MessageCircle, Search, Share2, Wallet } from 'lucide-react'
import { useAuth } from '../lib/auth'
import { supabase } from '../lib/supabase'
import { fcfa } from '../lib/format'
import type { InfluencerProfile, Order, Wallet as W } from '../lib/types'
import { PageLoader, StatusBadge, toast } from '../components/ui'

export default function Dashboard() {
  const { profile } = useAuth()
  const [orders, setOrders] = useState<Order[]>([])
  const [wallet, setWallet] = useState<W | null>(null)
  const [inf, setInf] = useState<InfluencerProfile | null>(null)
  const [checks, setChecks] = useState({ reseaux: 0, stats: 0, services: 0 })
  const [loading, setLoading] = useState(true)
  const isInf = profile?.role === 'influenceur'

  useEffect(() => {
    if (!profile) return
    ;(async () => {
      const col = isInf ? 'influencer_id' : 'company_id'
      const { data: o } = await supabase.from('orders').select('*').eq(col, profile.id).order('updated_at', { ascending: false }).limit(5)
      setOrders((o as Order[]) ?? [])
      if (isInf) {
        const [w, i, r, s, sv] = await Promise.all([
          supabase.from('wallets').select('*').eq('user_id', profile.id).maybeSingle(),
          supabase.from('influencer_profiles').select('*').eq('user_id', profile.id).single(),
          supabase.from('social_accounts').select('id', { count: 'exact', head: true }).eq('influencer_id', profile.id),
          supabase.from('stats_screenshots').select('id', { count: 'exact', head: true }).eq('influencer_id', profile.id),
          supabase.from('services').select('id', { count: 'exact', head: true }).eq('influencer_id', profile.id),
        ])
        setWallet(w.data as W); setInf(i.data as InfluencerProfile)
        setChecks({ reseaux: r.count ?? 0, stats: s.count ?? 0, services: sv.count ?? 0 })
      }
      setLoading(false)
    })()
  }, [profile, isInf])

  if (loading || !profile) return <PageLoader />
  const prenom = profile.nom_complet.split(' ')[0]

  if (isInf) {
    const steps = [
      { ok: !!profile.avatar_url, label: 'Photo de profil' },
      { ok: !!inf?.username, label: "Nom d'utilisateur (lien public)" },
      { ok: !!inf?.bio && inf.niches.length > 0, label: 'Bio et niches' },
      { ok: checks.reseaux > 0, label: 'Au moins un réseau social' },
      { ok: checks.stats > 0, label: 'Captures de statistiques (30 jours)' },
      { ok: checks.services > 0, label: 'Au moins une prestation avec tarif' },
    ]
    const pct = Math.round((steps.filter((s) => s.ok).length / steps.length) * 100)
    const link = inf?.username ? `${location.origin}/@${inf.username}` : null
    return (
      <div className="space-y-5">
        <h1 className="h1">Salut {prenom} 👋</h1>
        <div className="grid gap-3 sm:grid-cols-3">
          <Link to="/gains" className="card bg-gradient-to-br from-brand-700 to-brand-900 text-white sm:col-span-2">
            <div className="flex items-center gap-2 text-sm text-brand-100"><Wallet className="h-4 w-4" /> Solde disponible</div>
            <p className="mt-1 text-3xl font-extrabold">{fcfa(wallet?.solde_disponible)}</p>
            <p className="mt-2 text-sm text-brand-100">En attente (séquestre) : {fcfa(wallet?.solde_en_attente)}</p>
          </Link>
          <div className="card">
            <p className="muted">Total gagné</p>
            <p className="mt-1 text-2xl font-bold">{fcfa(wallet?.total_gagne)}</p>
            <p className="muted mt-2">{inf?.nb_avis ?? 0} avis · note {Number(inf?.note_moyenne ?? 0).toFixed(1)}</p>
          </div>
        </div>

        {pct < 100 && (
          <div className="card">
            <div className="flex items-center justify-between"><p className="font-semibold">Profil complété à {pct} %</p><Link to="/profil" className="text-sm font-semibold text-brand-700">Compléter</Link></div>
            <div className="mt-2 h-2 rounded-full bg-panel dark:bg-slate-800"><div className="h-2 rounded-full bg-gradient-to-r from-brand-600 to-accent-500" style={{ width: `${pct}%` }} /></div>
            <ul className="mt-3 grid gap-1 text-sm sm:grid-cols-2">{steps.map((s) => <li key={s.label} className={s.ok ? 'text-emerald-600' : 'text-slate-500'}>{s.ok ? '✓' : '○'} {s.label}</li>)}</ul>
          </div>
        )}

        {link && (
          <div className="card flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="min-w-0 flex-1"><p className="font-semibold">Votre media kit</p><p className="muted truncate">{link}</p></div>
            <div className="flex gap-2">
              <a href={link} target="_blank" className="btn-ghost"><Eye className="h-4 w-4" /> Voir</a>
              <button className="btn-ghost" onClick={() => { navigator.clipboard.writeText(link); toast.ok('Lien copié') }}><Copy className="h-4 w-4" /> Copier</button>
              {typeof navigator.share === 'function' && <button className="btn-primary" onClick={() => navigator.share({ title: 'Mon media kit KOLABO', url: link })}><Share2 className="h-4 w-4" /> Partager</button>}
            </div>
          </div>
        )}

        <div className="grid grid-cols-2 gap-3">
          <Link to="/campagnes" className="card flex items-center gap-3 hover:border-brand-300"><Megaphone className="h-6 w-6 text-accent-500" /><span className="font-semibold">Campagnes ouvertes</span></Link>
          <Link to="/messages" className="card flex items-center gap-3 hover:border-brand-300"><MessageCircle className="h-6 w-6 text-brand-700" /><span className="font-semibold">Messages</span></Link>
        </div>
        <RecentOrders orders={orders} />
      </div>
    )
  }

  return (
    <div className="space-y-5">
      <h1 className="h1">Bonjour {prenom} 👋</h1>
      <Link to="/recherche" className="card flex items-center gap-4 bg-gradient-to-br from-brand-700 to-accent-500 text-white">
        <Search className="h-10 w-10" />
        <div className="flex-1"><p className="text-lg font-bold">Trouver des influenceurs</p><p className="text-sm text-white/80">Filtrez par réseau, niche, pays, audience et budget</p></div>
        <ArrowRight />
      </Link>
      <div className="grid grid-cols-2 gap-3">
        <Link to="/campagnes" className="card flex items-center gap-3"><Megaphone className="h-6 w-6 text-accent-500" /><span className="font-semibold">Publier une campagne</span></Link>
        <Link to="/messages" className="card flex items-center gap-3"><MessageCircle className="h-6 w-6 text-brand-700" /><span className="font-semibold">Messages</span></Link>
      </div>
      <RecentOrders orders={orders} />
    </div>
  )
}

function RecentOrders({ orders }: { orders: Order[] }) {
  return (
    <div>
      <div className="mb-2 flex items-center justify-between"><h2 className="font-bold">Commandes récentes</h2><Link to="/commandes" className="text-sm font-semibold text-brand-700">Tout voir</Link></div>
      {orders.length === 0 ? (
        <div className="card flex items-center gap-3 text-ink-muted"><ClipboardList className="h-5 w-5" /> Aucune commande pour le moment.</div>
      ) : (
        <div className="space-y-2">
          {orders.map((o) => (
            <Link key={o.id} to={`/commandes/${o.id}`} className="card flex items-center justify-between gap-3 py-3">
              <div className="min-w-0"><p className="truncate font-semibold">{o.titre}</p><p className="muted">{o.reference} · {fcfa(o.prix_base)}</p></div>
              <StatusBadge statut={o.statut} />
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
