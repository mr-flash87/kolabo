import { useEffect, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, ArrowUpRight, Check, ClipboardList, Copy, Eye, Heart, Lock, Megaphone, MessageCircle, Plus, Search, Share2, Star, TrendingUp, Wallet, type LucideIcon } from 'lucide-react'
import { useAuth } from '../lib/auth'
import { supabase } from '../lib/supabase'
import { fcfa } from '../lib/format'
import type { InfluencerProfile, Order, Wallet as W } from '../lib/types'
import { PageLoader, StatusBadge, toast } from '../components/ui'

type O = Pick<Order, 'id' | 'titre' | 'reference' | 'prix_base' | 'montant_paye' | 'montant_net_influenceur' | 'statut' | 'created_at'> & { updated_at?: string }
const EN_COURS = ['proposee', 'en_attente_paiement', 'payee', 'livree', 'en_litige']

export default function Dashboard() {
  const { profile } = useAuth()
  const [orders, setOrders] = useState<O[]>([])
  const [wallet, setWallet] = useState<W | null>(null)
  const [inf, setInf] = useState<InfluencerProfile | null>(null)
  const [checks, setChecks] = useState({ reseaux: 0, stats: 0, services: 0 })
  const [co, setCo] = useState({ campagnes: 0, favoris: 0 })
  const [loading, setLoading] = useState(true)
  const isInf = profile?.role === 'influenceur'

  useEffect(() => {
    if (!profile) return
    ;(async () => {
      const col = isInf ? 'influencer_id' : 'company_id'
      const { data: o } = await supabase.from('orders').select('id, titre, reference, prix_base, montant_paye, montant_net_influenceur, statut, created_at, updated_at')
        .eq(col, profile.id).order('updated_at', { ascending: false }).limit(300)
      setOrders((o as O[]) ?? [])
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
      } else {
        const [c, f] = await Promise.all([
          supabase.from('campaigns').select('id', { count: 'exact', head: true }).eq('company_id', profile.id).eq('statut', 'ouverte'),
          supabase.from('favorites').select('influencer_id', { count: 'exact', head: true }).eq('company_id', profile.id),
        ])
        setCo({ campagnes: c.count ?? 0, favoris: f.count ?? 0 })
      }
      setLoading(false)
    })()
  }, [profile, isInf])

  if (loading || !profile) return <PageLoader />
  const prenom = (profile.nom_complet || '').split(' ')[0] || 'à vous'
  const date = new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })
  const enCours = orders.filter((o) => EN_COURS.includes(o.statut))
  const terminees = orders.filter((o) => o.statut === 'validee')

  if (isInf) {
    const steps = [
      { ok: !!profile.avatar_url, label: 'Photo de profil' },
      { ok: !!inf?.username, label: "Nom d'utilisateur (lien public)" },
      { ok: !!inf?.bio && (inf?.niches.length ?? 0) > 0, label: 'Bio et niches' },
      { ok: checks.reseaux > 0, label: 'Au moins un réseau social' },
      { ok: checks.stats > 0, label: 'Captures de statistiques' },
      { ok: checks.services > 0, label: 'Une prestation avec tarif' },
    ]
    const pct = Math.round((steps.filter((s) => s.ok).length / steps.length) * 100)
    const link = inf?.username ? `${location.origin}/@${inf.username}` : null
    const aFaire = orders.filter((o) => o.statut === 'payee').length
    return (
      <div className="space-y-6">
        <Entete prenom={prenom} date={date} texte={aFaire ? `Vous avez ${aFaire} commande${aFaire > 1 ? 's' : ''} à livrer.` : 'Voici où en sont vos collaborations.'}>
          <Link to="/campagnes" className="btn-ghost h-11 bg-white"><Megaphone className="h-4 w-4" /> Campagnes</Link>
          <Link to="/gains" className="btn-primary h-11"><Wallet className="h-4 w-4" /> Retirer</Link>
        </Entete>

        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
          <Link to="/gains" className="col-span-2 relative overflow-hidden rounded-3xl bg-gradient-to-br from-brand-700 to-[#3B2BD9] p-5 text-white shadow-glow lg:col-span-1">
            <div className="absolute -right-8 -top-8 h-28 w-28 rounded-full bg-white/10" />
            <p className="relative flex items-center gap-2 text-sm font-medium text-white/80"><Wallet className="h-4 w-4" /> Solde disponible</p>
            <p className="relative mt-2 text-3xl font-extrabold tracking-tight">{fcfa(wallet?.solde_disponible)}</p>
            <p className="relative mt-3 inline-flex items-center gap-1 text-xs font-semibold text-white/80">Retirer vers Mobile Money <ArrowUpRight className="h-3.5 w-3.5" /></p>
          </Link>
          <Kpi icon={Lock} label="En séquestre" value={fcfa(wallet?.solde_en_attente)} hint="Libéré à la validation" />
          <Kpi icon={TrendingUp} label="Total gagné" value={fcfa(wallet?.total_gagne)} hint={`${terminees.length} commande${terminees.length > 1 ? 's' : ''} terminée${terminees.length > 1 ? 's' : ''}`} />
          <Kpi className="hidden lg:block" icon={Star} label="Note moyenne" value={inf?.nb_avis ? Number(inf.note_moyenne).toFixed(1).replace('.', ',') + ' / 5' : '—'} hint={`${inf?.nb_avis ?? 0} avis`} />
        </div>

        <div className="grid gap-6 lg:grid-cols-3">
          <div className="space-y-6 lg:col-span-2">
            <Commandes orders={orders} isInf />
          </div>
          <div className="order-first space-y-4 lg:order-none">
            {pct < 100 && (
              <Carte titre="Complétez votre profil" action={<Link to="/profil" className="text-sm font-bold text-brand-700">Compléter</Link>}>
                <div className="flex items-center gap-3">
                  <div className="relative h-14 w-14 shrink-0">
                    <svg viewBox="0 0 36 36" className="h-14 w-14 -rotate-90"><circle cx="18" cy="18" r="15.5" fill="none" strokeWidth="4" className="stroke-panel dark:stroke-slate-800" /><circle cx="18" cy="18" r="15.5" fill="none" strokeWidth="4" strokeLinecap="round" className="stroke-brand-700" strokeDasharray={`${pct * 0.974} 100`} /></svg>
                    <span className="absolute inset-0 flex items-center justify-center text-sm font-extrabold">{pct}%</span>
                  </div>
                  <p className="text-sm text-ink-muted">Un profil complet reçoit jusqu'à <b className="text-ink">3× plus</b> de demandes.</p>
                </div>
                <ul className="mt-4 space-y-2">{steps.map((s) => (
                  <li key={s.label} className="flex items-center gap-2.5 text-sm">
                    <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${s.ok ? 'bg-emerald-500 text-white' : 'border-2 border-line'}`}>{s.ok && <Check className="h-3 w-3" />}</span>
                    <span className={s.ok ? 'text-ink-muted line-through' : 'font-medium'}>{s.label}</span>
                  </li>
                ))}</ul>
              </Carte>
            )}
            {link ? (
              <Carte titre="Votre media kit">
                <p className="truncate rounded-xl bg-panel px-3 py-2.5 font-mono text-xs text-ink-soft dark:bg-slate-800">{link.replace(/^https?:\/\//, '')}</p>
                <div className="mt-3 grid grid-cols-3 gap-2">
                  <a href={link} target="_blank" className="btn-ghost h-10 px-2 text-sm"><Eye className="h-4 w-4" /> Voir</a>
                  <button className="btn-ghost h-10 px-2 text-sm" onClick={() => { navigator.clipboard.writeText(link); toast.ok('Lien copié') }}><Copy className="h-4 w-4" /> Copier</button>
                  <button className="btn-primary h-10 px-2 text-sm" onClick={() => typeof navigator.share === 'function' ? navigator.share({ title: 'Mon media kit KOLABO', url: link }) : (navigator.clipboard.writeText(link), toast.ok('Lien copié'))}><Share2 className="h-4 w-4" /> Partager</button>
                </div>
                <Link to="/profil?tab=apparence" className="mt-3 block text-center text-xs font-semibold text-ink-muted hover:text-brand-700">Changer le modèle du media kit →</Link>
              </Carte>
            ) : null}
            <Raccourcis items={[
              { to: '/campagnes', icon: Megaphone, label: 'Campagnes ouvertes', desc: 'Postulez aux offres des marques' },
              { to: '/messages', icon: MessageCircle, label: 'Messages', desc: 'Échangez avec les marques' },
            ]} />
          </div>
        </div>
      </div>
    )
  }

  const investi = orders.filter((o) => ['payee', 'livree', 'validee', 'en_litige'].includes(o.statut)).reduce((s, o) => s + (o.montant_paye ?? 0), 0)
  const aValider = orders.filter((o) => o.statut === 'livree').length
  return (
    <div className="space-y-6">
      <Entete prenom={prenom} date={date} texte={aValider ? `${aValider} prestation${aValider > 1 ? 's' : ''} livrée${aValider > 1 ? 's' : ''} à valider.` : 'Trouvez les bons créateurs pour votre prochaine campagne.'}>
        <Link to="/campagnes?nouvelle=1" className="btn-ghost h-11 bg-white"><Plus className="h-4 w-4" /> Campagne</Link>
        <Link to="/recherche" className="btn-primary h-11"><Search className="h-4 w-4" /> Trouver des créateurs</Link>
      </Entete>

      <Link to="/recherche" className="group relative flex items-center gap-4 overflow-hidden rounded-3xl bg-gradient-to-br from-brand-700 to-[#3B2BD9] p-5 text-white shadow-glow md:hidden">
        <div className="absolute -right-8 -top-8 h-28 w-28 rounded-full bg-white/10" />
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/15"><Search className="h-6 w-6" /></span>
        <div className="relative flex-1"><p className="text-lg font-bold">Trouver des créateurs</p><p className="text-sm text-white/80">Réseau, niche, pays, audience, budget</p></div>
        <ArrowRight className="relative" />
      </Link>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        <Kpi icon={ClipboardList} label="Commandes en cours" value={String(enCours.length)} hint={aValider ? `${aValider} à valider` : 'Tout est à jour'} />
        <Kpi icon={Wallet} label="Total investi" value={fcfa(investi)} hint={`${terminees.length} terminée${terminees.length > 1 ? 's' : ''}`} />
        <Kpi icon={Megaphone} label="Campagnes ouvertes" value={String(co.campagnes)} hint={<Link to="/campagnes" className="font-semibold text-brand-700">Gérer</Link>} />
        <Kpi icon={Heart} label="Créateurs favoris" value={String(co.favoris)} hint={<Link to="/favoris" className="font-semibold text-brand-700">Voir</Link>} />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2"><Commandes orders={orders} /></div>
        <div className="space-y-4">
          <Carte titre="Comment ça marche">
            <ol className="space-y-3 text-sm">
              {[['Trouvez', 'Comparez audiences, stats vérifiées et tarifs.'], ['Discutez', 'Le créateur vous envoie une offre claire.'], ['Payez en sécurité', 'L\'argent est bloqué jusqu\'à la livraison.'], ['Validez', 'Le créateur est payé une fois que vous validez.']].map(([t, d], n) => (
                <li key={t} className="flex gap-3"><span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-50 text-xs font-extrabold text-brand-700">{n + 1}</span><span><b>{t}</b><span className="block text-ink-muted">{d}</span></span></li>
              ))}
            </ol>
          </Carte>
          <Raccourcis items={[
            { to: '/campagnes?nouvelle=1', icon: Megaphone, label: 'Publier une campagne', desc: 'Recevez des candidatures' },
            { to: '/messages', icon: MessageCircle, label: 'Messages', desc: 'Vos échanges avec les créateurs' },
          ]} />
        </div>
      </div>
    </div>
  )
}

function Entete({ prenom, date, texte, children }: { prenom: string; date: string; texte: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-ink-muted first-letter:uppercase">{date}</p>
        <h2 className="mt-1 text-2xl font-extrabold tracking-tight md:text-3xl">Bonjour {prenom} 👋</h2>
        <p className="mt-1 text-ink-muted">{texte}</p>
      </div>
      <div className="hidden gap-2 sm:flex">{children}</div>
    </div>
  )
}

function Kpi({ icon: I, label, value, hint, className = '' }: { icon: LucideIcon; label: string; value: string; hint?: ReactNode; className?: string }) {
  return (
    <div className={`${className} rounded-3xl border border-line bg-white p-4 dark:border-slate-800 dark:bg-slate-900 lg:p-5`}>
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-ink-muted">{label}</p>
        <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-panel text-ink-soft dark:bg-slate-800"><I className="h-4 w-4" /></span>
      </div>
      <p className="mt-2 truncate text-xl font-extrabold tracking-tight lg:text-2xl">{value}</p>
      {hint && <p className="mt-1 truncate text-xs text-ink-muted">{hint}</p>}
    </div>
  )
}

function Carte({ titre, action, children }: { titre: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="rounded-3xl border border-line bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
      <div className="mb-4 flex items-center justify-between"><h3 className="font-extrabold">{titre}</h3>{action}</div>
      {children}
    </section>
  )
}

function Raccourcis({ items }: { items: { to: string; icon: LucideIcon; label: string; desc: string }[] }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
      {items.map(({ to, icon: I, label, desc }) => (
        <Link key={to} to={to} className="group flex items-center gap-3 rounded-3xl border border-line bg-white p-4 transition hover:border-brand-200 hover:shadow-soft dark:border-slate-800 dark:bg-slate-900">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-brand-50 text-brand-700 dark:bg-brand-900/30"><I className="h-5 w-5" /></span>
          <span className="min-w-0 flex-1"><span className="block truncate font-bold">{label}</span><span className="block truncate text-xs text-ink-muted">{desc}</span></span>
          <ArrowRight className="h-4 w-4 text-ink-muted transition group-hover:translate-x-0.5 group-hover:text-brand-700" />
        </Link>
      ))}
    </div>
  )
}

function Commandes({ orders, isInf }: { orders: O[]; isInf?: boolean }) {
  const recentes = orders.slice(0, 6)
  return (
    <section className="rounded-3xl border border-line bg-white dark:border-slate-800 dark:bg-slate-900">
      <div className="flex items-center justify-between px-5 pb-3 pt-5"><h3 className="font-extrabold">Commandes récentes</h3><Link to="/commandes" className="text-sm font-bold text-brand-700">Tout voir</Link></div>
      {recentes.length === 0 ? (
        <div className="flex flex-col items-center px-5 pb-10 pt-6 text-center">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-panel text-ink-muted dark:bg-slate-800"><ClipboardList className="h-6 w-6" /></span>
          <p className="mt-3 font-bold">Aucune commande pour le moment</p>
          <p className="mt-1 max-w-xs text-sm text-ink-muted">{isInf ? 'Partagez votre media kit et postulez aux campagnes pour recevoir vos premières commandes.' : 'Trouvez un créateur et discutez avec lui : il vous enverra une offre.'}</p>
          <Link to={isInf ? '/campagnes' : '/recherche'} className="btn-primary mt-4 h-10 text-sm">{isInf ? 'Voir les campagnes' : 'Trouver des créateurs'}</Link>
        </div>
      ) : (
        <>
          <div className="hidden grid-cols-[1fr_auto_auto] gap-4 border-y border-line bg-panel/60 px-5 py-2 text-[11px] font-bold uppercase tracking-wider text-ink-muted dark:border-slate-800 dark:bg-slate-800/40 sm:grid">
            <span>Prestation</span><span className="w-28 text-right">Montant</span><span className="w-40 text-right">Statut</span>
          </div>
          <div className="divide-y divide-line dark:divide-slate-800">
            {recentes.map((o) => (
              <Link key={o.id} to={`/commandes/${o.id}`} className="flex flex-col gap-1.5 px-5 py-3.5 transition hover:bg-panel/70 dark:hover:bg-slate-800/50 sm:grid sm:grid-cols-[1fr_auto_auto] sm:items-center sm:gap-4">
                <div className="min-w-0"><p className="truncate font-semibold">{o.titre}</p><p className="text-xs text-ink-muted">{o.reference}</p></div>
                <p className="font-bold sm:w-28 sm:text-right">{fcfa(isInf ? o.montant_net_influenceur : o.montant_paye)}</p>
                <div className="sm:flex sm:w-40 sm:justify-end"><StatusBadge statut={o.statut} /></div>
              </Link>
            ))}
          </div>
        </>
      )}
    </section>
  )
}
