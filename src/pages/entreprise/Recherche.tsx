import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Search, SlidersHorizontal, Users } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { NICHES, PAYS, PLATEFORMES } from '../../lib/constants'
import { compact, fcfa } from '../../lib/format'
import { Avatar, Empty, PageLoader, PlatformPill, Spinner, Stars, Verified, toast } from '../../components/ui'

type Row = {
  user_id: string; username: string; niches: string[]; verifie: boolean; note_moyenne: number; nb_avis: number; total_abonnes: number; prix_min: number | null; bio: string
  profiles: { nom_complet: string; avatar_url: string | null; pays: string | null; ville: string | null }
  social_accounts: { plateforme: string; abonnes: number; taux_engagement: number }[]
}
const TRANCHES = [
  { id: '', label: 'Toutes audiences' }, { id: '1000-10000', label: '1K – 10K' }, { id: '10000-50000', label: '10K – 50K' },
  { id: '50000-100000', label: '50K – 100K' }, { id: '100000-500000', label: '100K – 500K' }, { id: '500000-', label: '500K +' },
]
const PAGE = 20

export function InfluencerCard({ r }: { r: Row }) {
  return (
    <Link to={`/@${r.username}`} className="card block transition hover:-translate-y-0.5 hover:shadow-md">
      <div className="flex items-center gap-3">
        <Avatar url={r.profiles.avatar_url} name={r.profiles.nom_complet} size={56} />
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-1 truncate font-semibold">{r.profiles.nom_complet} {r.verifie && <Verified />}</p>
          <p className="truncate text-xs text-ink-muted">@{r.username} · {[r.profiles.ville, r.profiles.pays].filter(Boolean).join(', ')}</p>
          {r.nb_avis > 0 && <Stars value={r.note_moyenne} count={r.nb_avis} />}
        </div>
        <div className="text-right"><p className="text-lg font-extrabold text-brand-700 dark:text-brand-300">{compact(r.total_abonnes)}</p><p className="text-[11px] text-ink-muted">abonnés</p></div>
      </div>
      <div className="mt-3 flex flex-wrap gap-1.5">{r.social_accounts.slice(0, 4).map((s) => <PlatformPill key={s.plateforme} id={s.plateforme} />)}</div>
      <div className="mt-3 flex items-center justify-between border-t border-line pt-3 text-sm dark:border-slate-800">
        <span className="truncate text-ink-muted">{r.niches.slice(0, 3).join(' · ')}</span>
        <span className="whitespace-nowrap font-semibold">{r.prix_min ? `dès ${fcfa(r.prix_min)}` : 'Sur devis'}</span>
      </div>
    </Link>
  )
}

export const INF_SELECT = 'user_id, username, niches, verifie, note_moyenne, nb_avis, total_abonnes, prix_min, bio, profiles!influencer_profiles_user_id_fkey!inner(nom_complet, avatar_url, pays, ville, suspendu), social_accounts(plateforme, abonnes, taux_engagement)'

export default function Recherche() {
  const [f, setF] = useState({ q: '', plateforme: '', niche: '', pays: '', ville: '', tranche: '', budget: '', engagement: '', verifie: false, note: '', tri: 'abonnes' })
  const [rows, setRows] = useState<Row[] | null>(null)
  const [page, setPage] = useState(0)
  const [more, setMore] = useState(false)
  const [busy, setBusy] = useState(false)
  const [showFilters, setShowFilters] = useState(false)

  const run = async (p = 0) => {
    setBusy(true)
    const sel = f.plateforme || f.engagement
      ? INF_SELECT.replace('social_accounts(', 'social_accounts!inner(')
      : INF_SELECT
    let q = supabase.from('influencer_profiles').select(sel).not('username', 'is', null).eq('profiles.suspendu', false)
    if (f.q) q = q.or(`username.ilike.%${f.q.replace(/[,()%]/g, '')}%,bio.ilike.%${f.q.replace(/[,()%]/g, '')}%`)
    if (f.plateforme) q = q.eq('social_accounts.plateforme', f.plateforme)
    if (f.engagement) q = q.gte('social_accounts.taux_engagement', Number(f.engagement))
    if (f.niche) q = q.contains('niches', [f.niche])
    if (f.pays) q = q.eq('profiles.pays', f.pays)
    if (f.ville) q = q.ilike('profiles.ville', `%${f.ville}%`)
    if (f.tranche) {
      const [a, b] = f.tranche.split('-')
      q = q.gte('total_abonnes', Number(a))
      if (b) q = q.lte('total_abonnes', Number(b))
    }
    if (f.budget) q = q.lte('prix_min', Number(f.budget))
    if (f.verifie) q = q.eq('verifie', true)
    if (f.note) q = q.gte('note_moyenne', Number(f.note))
    const order = { abonnes: ['total_abonnes', false], note: ['note_moyenne', false], prix: ['prix_min', true], recent: ['updated_at', false] }[f.tri] as [string, boolean]
    q = q.order(order[0], { ascending: order[1], nullsFirst: false }).range(p * PAGE, p * PAGE + PAGE - 1)
    const { data, error } = await q
    if (error) { setBusy(false); setRows(rows ?? []); return toast.err('Impossible de charger les influenceurs. Réessayez.') }
    const list = (data as unknown as Row[]) ?? []
    setRows(p === 0 ? list : [...(rows ?? []), ...list])
    setMore(list.length === PAGE); setPage(p); setBusy(false)
  }

  useEffect(() => { run(0) }, [f.plateforme, f.niche, f.pays, f.tranche, f.verifie, f.note, f.tri])

  const sel = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLSelectElement | HTMLInputElement>) => setF({ ...f, [k]: e.target.value })

  return (
    <div className="space-y-4">
      <h1 className="h1 md:hidden">Trouver des influenceurs</h1>
      <form onSubmit={(e) => { e.preventDefault(); run(0) }} className="flex gap-2">
        <div className="relative flex-1"><Search className="absolute left-3 top-3 h-4 w-4 text-ink-muted" /><input className="input pl-9" placeholder="Nom d'utilisateur, mot-clé…" value={f.q} onChange={sel('q')} /></div>
        <button type="button" onClick={() => setShowFilters(!showFilters)} className="btn-ghost md:hidden"><SlidersHorizontal className="h-4 w-4" /></button>
        <button className="btn-primary">Chercher</button>
      </form>

      <div className={`card grid gap-3 sm:grid-cols-2 lg:grid-cols-4 ${showFilters ? '' : 'hidden md:grid'}`}>
        <select className="input" value={f.plateforme} onChange={sel('plateforme')}><option value="">Tous les réseaux</option>{PLATEFORMES.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}</select>
        <select className="input" value={f.niche} onChange={sel('niche')}><option value="">Toutes les niches</option>{NICHES.map((n) => <option key={n}>{n}</option>)}</select>
        <select className="input" value={f.pays} onChange={sel('pays')}><option value="">Tous les pays</option>{PAYS.map((p) => <option key={p.id}>{p.id}</option>)}</select>
        <input className="input" placeholder="Ville" value={f.ville} onChange={sel('ville')} onBlur={() => run(0)} />
        <select className="input" value={f.tranche} onChange={sel('tranche')}>{TRANCHES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}</select>
        <input className="input" type="number" placeholder="Budget max (FCFA)" value={f.budget} onChange={sel('budget')} onBlur={() => run(0)} />
        <input className="input" type="number" step="0.5" placeholder="Engagement min (%)" value={f.engagement} onChange={sel('engagement')} onBlur={() => run(0)} />
        <select className="input" value={f.note} onChange={sel('note')}><option value="">Toutes les notes</option><option value="4">4★ et plus</option><option value="4.5">4,5★ et plus</option></select>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.verifie} onChange={(e) => setF({ ...f, verifie: e.target.checked })} /> Vérifiés uniquement</label>
        <select className="input" value={f.tri} onChange={sel('tri')}>
          <option value="abonnes">Trier : plus d'abonnés</option><option value="note">Trier : meilleures notes</option><option value="prix">Trier : prix croissant</option><option value="recent">Trier : récemment actifs</option>
        </select>
      </div>

      {rows === null ? <PageLoader /> : rows.length === 0 ? (
        <Empty icon={<Users className="h-10 w-10" />} title="Aucun influenceur trouvé" text="Essayez d'élargir vos filtres." />
      ) : (
        <>
          <div className="grid gap-3 md:grid-cols-2">{rows.map((r) => <InfluencerCard key={r.user_id} r={r} />)}</div>
          {more && <button onClick={() => run(page + 1)} className="btn-ghost w-full" disabled={busy}>{busy && <Spinner />} Voir plus</button>}
        </>
      )}
    </div>
  )
}
