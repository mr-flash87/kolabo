import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertTriangle, BadgeCheck, Ban, Check, Eye, X } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { operateurLabel, plateformeLabel } from '../../lib/constants'
import { dateHeure, fcfa } from '../../lib/format'
import type { Order, Profile, Screenshot, Withdrawal } from '../../lib/types'
import { Avatar, Empty, Field, Modal, PageLoader, StatusBadge, Tabs, Verified, toast } from '../../components/ui'

type Tab = 'stats' | 'verif' | 'litiges' | 'retraits' | 'users' | 'masques'

export default function Admin() {
  const [tab, setTab] = useState<Tab>('stats')
  const [stats, setStats] = useState<any>(null)
  const loadStats = () => supabase.rpc('admin_stats').then(({ data }) => setStats(data))
  useEffect(() => { loadStats() }, [tab])
  return (
    <div className="space-y-4">
      <h1 className="h1">Administration</h1>
      <Tabs value={tab} onChange={setTab} tabs={[
        { id: 'stats', label: 'Tableau de bord' },
        { id: 'verif', label: 'Vérifications', count: stats?.captures_a_verifier },
        { id: 'litiges', label: 'Litiges', count: stats?.litiges },
        { id: 'retraits', label: 'Retraits', count: stats?.retraits_en_attente },
        { id: 'users', label: 'Utilisateurs' },
        { id: 'masques', label: 'Contournements' },
      ]} />
      {tab === 'stats' && <Stats s={stats} />}
      {tab === 'verif' && <Verifs />}
      {tab === 'litiges' && <Litiges />}
      {tab === 'retraits' && <Retraits />}
      {tab === 'users' && <Users />}
      {tab === 'masques' && <Masques />}
    </div>
  )
}

function Stats({ s }: { s: any }) {
  const [mode, setMode] = useState<string | null>(null)
  useEffect(() => { if (s) setMode(s.payment_mode) }, [s])
  if (!s) return <PageLoader />
  const switchMode = async () => {
    const next = mode === 'afripay' ? 'simulation' : 'afripay'
    const txt = next === 'afripay'
      ? 'Activer les paiements AfriPay ? Les entreprises paieront via le checkout AfriPay (test ou réel selon la clé configurée).'
      : 'Repasser en SIMULATION ? Les commandes seront marquées payées SANS argent réel. À utiliser uniquement pour tester.'
    if (!confirm(txt)) return
    const { error } = await supabase.from('app_settings').update({ payment_mode: next, updated_at: new Date().toISOString() }).eq('id', 1)
    if (error) return toast.err(error.message)
    setMode(next); toast.ok('Mode de paiement mis à jour')
  }
  const max = Math.max(1, ...s.volume_30j.map((d: any) => d.montant))
  return (
    <div className="space-y-4">
      <div className={`card flex flex-col gap-3 sm:flex-row sm:items-center ${mode === 'simulation' ? 'border-amber-300 bg-amber-50 dark:bg-amber-950' : ''}`}>
        <div className="flex-1">
          <p className="font-semibold">Mode de paiement : {mode === 'afripay' ? '🟢 AfriPay' : '🟠 Simulation'}</p>
          <p className="muted">{mode === 'afripay' ? 'Les paiements et retraits passent par AfriPay.' : 'Paiements simulés : aucun argent réel. Ne pas laisser ce mode une fois le site ouvert au public.'}</p>
          {s.paiements_a_rembourser > 0 && <p className="mt-1 text-sm font-semibold text-red-600">{s.paiements_a_rembourser} paiement(s) reçu(s) sur une commande annulée : à rembourser.</p>}
        </div>
        <button className="btn-ghost" onClick={switchMode}>{mode === 'afripay' ? 'Passer en simulation' : 'Activer AfriPay'}</button>
      </div>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {[['Volume payé', fcfa(s.volume_paye)], ['Commissions KOLABO', fcfa(s.commissions)], ['Influenceurs', s.nb_influenceurs], ['Entreprises', s.nb_entreprises]].map(([a, b]) => (
          <div key={a} className="card"><p className="muted">{a}</p><p className="mt-1 text-xl font-bold">{b}</p></div>
        ))}
      </div>
      <div className="card">
        <p className="mb-3 font-semibold">Volume payé · 30 derniers jours</p>
        {s.volume_30j.length === 0 ? <p className="muted">Aucun paiement sur la période.</p> : (
          <div className="flex h-40 items-end gap-1">
            {s.volume_30j.map((d: any) => (
              <div key={d.jour} className="group relative flex-1">
                <div className="rounded-t bg-brand-600" style={{ height: `${(d.montant / max) * 150}px` }} />
                <span className="absolute -top-6 left-1/2 hidden -translate-x-1/2 whitespace-nowrap rounded bg-slate-900 px-1.5 text-[10px] text-white group-hover:block">{d.jour} · {fcfa(d.montant)}</span>
              </div>
            ))}
          </div>
        )}
      </div>
      <div className="card">
        <p className="mb-3 font-semibold">Commandes par statut</p>
        <div className="flex flex-wrap gap-2">{Object.entries(s.commandes_par_statut).map(([k, v]) => <span key={k} className="flex items-center gap-1"><StatusBadge statut={k} /><b>{String(v)}</b></span>)}</div>
      </div>
    </div>
  )
}

function Verifs() {
  const [rows, setRows] = useState<(Screenshot & { influencer_profiles: { username: string; verifie: boolean; user_id: string; profiles: { nom_complet: string } } })[] | null>(null)
  const load = () => supabase.from('stats_screenshots').select('*, influencer_profiles(username, verifie, user_id, profiles(nom_complet))').eq('statut', 'en_attente').order('created_at').then(({ data }) => setRows(data as any))
  useEffect(() => { load() }, [])
  const decide = async (id: string, statut: 'validee' | 'refusee') => {
    const note = statut === 'refusee' ? prompt('Motif du refus (visible par l\'influenceur) :') ?? '' : null
    const { error } = await supabase.from('stats_screenshots').update({ statut, note_admin: note }).eq('id', id)
    if (error) return toast.err(error.message)
    load()
  }
  const setVerified = async (uid: string, v: boolean) => {
    const { error } = await supabase.from('influencer_profiles').update({ verifie: v }).eq('user_id', uid)
    if (error) return toast.err(error.message)
    toast.ok(v ? 'Badge Vérifié attribué' : 'Badge retiré'); load()
  }
  if (!rows) return <PageLoader />
  if (rows.length === 0) return <Empty title="Rien à vérifier 🎉" text="Toutes les captures ont été traitées." />
  return (
    <div className="grid gap-3 md:grid-cols-2">
      {rows.map((s) => (
        <div key={s.id} className="card space-y-3">
          <div className="flex items-center justify-between">
            <Link to={`/@${s.influencer_profiles.username}`} target="_blank" className="font-semibold hover:underline">{s.influencer_profiles.profiles.nom_complet} {s.influencer_profiles.verifie && <Verified />}</Link>
            <span className="chip">{plateformeLabel(s.plateforme)}</span>
          </div>
          <a href={s.image_url} target="_blank"><img src={s.image_url} className="max-h-96 w-full rounded-xl bg-panel object-contain" /></a>
          <p className="text-xs text-ink-muted">Envoyée le {dateHeure(s.created_at)}</p>
          <div className="flex flex-wrap gap-2">
            <button className="btn-primary" onClick={() => decide(s.id, 'validee')}><Check className="h-4 w-4" /> Valider</button>
            <button className="btn-ghost text-red-600" onClick={() => decide(s.id, 'refusee')}><X className="h-4 w-4" /> Refuser</button>
            <button className="btn-ghost" onClick={() => setVerified(s.influencer_profiles.user_id, !s.influencer_profiles.verifie)}><BadgeCheck className="h-4 w-4" /> {s.influencer_profiles.verifie ? 'Retirer badge' : 'Badge Vérifié'}</button>
          </div>
        </div>
      ))}
    </div>
  )
}

function Litiges() {
  const [rows, setRows] = useState<Order[] | null>(null)
  const [sel, setSel] = useState<Order | null>(null)
  const [part, setPart] = useState('')
  const [decision, setDecision] = useState('')
  const load = () => supabase.from('orders').select('*').eq('statut', 'en_litige').order('updated_at').then(({ data }) => setRows(data as Order[]))
  useEffect(() => { load() }, [])
  const resolve = async () => {
    if (!sel) return
    const { error } = await supabase.rpc('admin_resolve_dispute', { p_order_id: sel.id, p_part_influenceur: Number(part), p_decision: decision })
    if (error) return toast.err(error.message)
    toast.ok('Litige résolu'); setSel(null); load()
  }
  if (!rows) return <PageLoader />
  if (rows.length === 0) return <Empty title="Aucun litige en cours" />
  return (
    <div className="space-y-2">
      {rows.map((o) => (
        <div key={o.id} className="card space-y-2">
          <div className="flex items-start justify-between gap-2"><div><p className="font-semibold">{o.titre}</p><p className="muted">{o.reference} · payé {fcfa(o.montant_paye)} · net influenceur {fcfa(o.montant_net_influenceur)}</p></div><AlertTriangle className="h-5 w-5 text-red-600" /></div>
          <p className="rounded-xl bg-red-50 p-3 text-sm dark:bg-red-950">{o.litige_motif}</p>
          <div className="flex flex-wrap gap-2">
            <Link to={`/commandes/${o.id}`} className="btn-ghost"><Eye className="h-4 w-4" /> Commande & preuves</Link>
            {o.conversation_id && <Link to={`/messages/${o.conversation_id}`} className="btn-ghost">Discussion</Link>}
            <button className="btn-primary" onClick={() => { setSel(o); setPart(String(o.montant_net_influenceur)); setDecision('') }}>Trancher</button>
          </div>
        </div>
      ))}
      <Modal open={!!sel} onClose={() => setSel(null)} title={`Litige ${sel?.reference ?? ''}`}>
        {sel && (
          <div className="space-y-3">
            <div className="grid grid-cols-3 gap-2">
              <button className="btn-ghost" onClick={() => setPart(String(sel.montant_net_influenceur))}>100 % influenceur</button>
              <button className="btn-ghost" onClick={() => setPart(String(Math.round(sel.montant_net_influenceur / 2)))}>50 / 50</button>
              <button className="btn-ghost" onClick={() => setPart('0')}>Rembourser</button>
            </div>
            <Field label="Montant libéré à l'influenceur (FCFA)" hint={`Max ${fcfa(sel.montant_net_influenceur)}. Le reste est à rembourser à l'entreprise (manuellement via AfriPay).`}>
              <input className="input" type="number" min={0} max={sel.montant_net_influenceur} value={part} onChange={(e) => setPart(e.target.value)} />
            </Field>
            <Field label="Décision (visible par les deux parties)"><textarea className="input" required value={decision} onChange={(e) => setDecision(e.target.value)} /></Field>
            <button className="btn-primary w-full" disabled={!decision.trim()} onClick={resolve}>Appliquer la décision</button>
          </div>
        )}
      </Modal>
    </div>
  )
}

function Retraits() {
  const [rows, setRows] = useState<(Withdrawal & { profiles: { nom_complet: string } })[] | null>(null)
  const [filtre, setFiltre] = useState<'actifs' | 'tous'>('actifs')
  const load = () => {
    let q = supabase.from('withdrawals').select('*, profiles(nom_complet)').order('created_at', { ascending: false }).limit(200)
    if (filtre === 'actifs') q = q.in('statut', ['en_attente', 'en_cours'])
    q.then(({ data }) => setRows(data as any))
  }
  useEffect(() => { load() }, [filtre])
  const payout = async (w: Withdrawal) => {
    if (!confirm(`Envoyer ${fcfa(w.montant)} vers ${operateurLabel(w.operateur)} ${w.numero} via AfriPay ?`)) return
    const { data, error } = await supabase.functions.invoke('payments', { body: { action: 'create_payout', withdrawal_id: w.id } })
    if (error || data?.error) return toast.err(data?.error ?? error?.message)
    toast.ok(`Statut : ${data.statut}`); load()
  }
  const manual = async (w: Withdrawal, statut: 'paye' | 'echoue') => {
    const ref = statut === 'paye' ? prompt('Référence de la transaction (optionnel) :') : null
    const note = statut === 'echoue' ? prompt('Motif (visible par l\'influenceur) :') : null
    const { error } = await supabase.rpc('set_withdrawal_status', { p_id: w.id, p_statut: statut, p_reference: ref, p_note: note })
    if (error) return toast.err(error.message)
    toast.ok('Retrait mis à jour'); load()
  }
  if (!rows) return <PageLoader />
  return (
    <div className="space-y-3">
      <select className="input w-48" value={filtre} onChange={(e) => setFiltre(e.target.value as any)}><option value="actifs">À traiter</option><option value="tous">Tous</option></select>
      {rows.length === 0 && <Empty title="Aucun retrait à traiter" />}
      {rows.map((w) => (
        <div key={w.id} className="card flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="flex-1">
            <p className="font-semibold">{fcfa(w.montant)} · {w.profiles.nom_complet}</p>
            <p className="muted">{operateurLabel(w.operateur)} · {w.numero} · {w.pays} · {dateHeure(w.created_at)}</p>
            <p className="text-xs font-semibold uppercase text-ink-muted">{w.statut.replace('_', ' ')}{w.reference_provider ? ` · ${w.reference_provider}` : ''}</p>
          </div>
          {['en_attente', 'en_cours'].includes(w.statut) && (
            <div className="flex flex-wrap gap-2">
              {w.statut === 'en_attente' && <button className="btn-primary" onClick={() => payout(w)}>Payer via AfriPay</button>}
              <button className="btn-ghost" onClick={() => manual(w, 'paye')}>Marquer payé</button>
              <button className="btn-ghost text-red-600" onClick={() => manual(w, 'echoue')}>Échec</button>
            </div>
          )}
        </div>
      ))}
    </div>
  )
}

function Users() {
  const [q, setQ] = useState('')
  const [rows, setRows] = useState<Profile[] | null>(null)
  const load = () => {
    let r = supabase.from('profiles').select('*').order('created_at', { ascending: false }).limit(100)
    if (q) r = r.ilike('nom_complet', `%${q}%`)
    r.then(({ data }) => setRows(data as Profile[]))
  }
  useEffect(() => { load() }, [])
  const suspend = async (p: Profile) => {
    if (!confirm(`${p.suspendu ? 'Réactiver' : 'Suspendre'} ${p.nom_complet} ?`)) return
    const { error } = await supabase.from('profiles').update({ suspendu: !p.suspendu }).eq('id', p.id)
    if (error) return toast.err(error.message)
    load()
  }
  if (!rows) return <PageLoader />
  return (
    <div className="space-y-3">
      <form onSubmit={(e) => { e.preventDefault(); load() }} className="flex gap-2"><input className="input" placeholder="Rechercher un nom…" value={q} onChange={(e) => setQ(e.target.value)} /><button className="btn-primary">OK</button></form>
      <div className="card divide-y divide-line p-0 dark:divide-slate-800">
        {rows.map((p) => (
          <div key={p.id} className="flex items-center gap-3 p-3">
            <Avatar url={p.avatar_url} name={p.nom_complet} size={36} />
            <div className="min-w-0 flex-1"><p className="truncate font-medium">{p.nom_complet || '—'} {p.suspendu && <span className="text-xs text-red-600">(suspendu)</span>}</p><p className="text-xs capitalize text-ink-muted">{p.role} · {p.pays ?? ''} · {dateHeure(p.created_at)}</p></div>
            {p.role !== 'admin' && <button onClick={() => suspend(p)} className={`btn-ghost py-1.5 ${p.suspendu ? '' : 'text-red-600'}`}><Ban className="h-4 w-4" /> {p.suspendu ? 'Réactiver' : 'Suspendre'}</button>}
          </div>
        ))}
      </div>
    </div>
  )
}

function Masques() {
  const [rows, setRows] = useState<{ id: string; contenu: string; created_at: string; sender_id: string; conversation_id: string; profiles: { nom_complet: string } | null }[] | null>(null)
  useEffect(() => {
    supabase.from('messages').select('id, contenu, created_at, sender_id, conversation_id, profiles(nom_complet)').eq('masque', true).order('created_at', { ascending: false }).limit(100)
      .then(({ data }) => setRows(data as any))
  }, [])
  if (!rows) return <PageLoader />
  if (rows.length === 0) return <Empty title="Aucune tentative détectée" />
  return (
    <div className="card divide-y divide-line p-0 dark:divide-slate-800">
      {rows.map((m) => (
        <Link key={m.id} to={`/messages/${m.conversation_id}`} className="block p-3 hover:bg-panel dark:hover:bg-slate-800/50">
          <p className="text-sm font-medium">{m.profiles?.nom_complet ?? '—'} <span className="text-xs text-ink-muted">· {dateHeure(m.created_at)}</span></p>
          <p className="text-sm text-ink-soft dark:text-slate-300">{m.contenu}</p>
        </Link>
      ))}
    </div>
  )
}
