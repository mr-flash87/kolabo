import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { BadgeCheck, Check, ExternalLink, Image as ImageIcon, Lock, Trash2, Unlock, X } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { plateformeLabel } from '../../lib/constants'
import { dateFr, dateHeure, fcfa, safeHref } from '../../lib/format'
import type { Campaign, Screenshot } from '../../lib/types'
import { Empty, PageLoader, Stars, Verified } from '../../components/ui'
import { Toolbar, ask, rpc } from './shared'
import { UserDetail } from './Users'

type Sh = Screenshot & { influencer_profiles: { username: string; verifie: boolean; user_id: string; profiles: { nom_complet: string } } }

export function Verifications() {
  const [statut, setStatut] = useState<'en_attente' | 'validee' | 'refusee'>('en_attente')
  const [rows, setRows] = useState<Sh[] | null>(null)
  const [user, setUser] = useState<string | null>(null)
  const load = () => supabase.from('stats_screenshots').select('*, influencer_profiles(username, verifie, user_id, profiles!influencer_profiles_user_id_fkey(nom_complet))')
    .eq('statut', statut).order('created_at', { ascending: statut === 'en_attente' }).limit(100).then(({ data }) => setRows(data as any))
  useEffect(() => { load() }, [statut])
  const decide = async (id: string, s: 'validee' | 'refusee') => {
    const note = s === 'refusee' ? ask('Motif du refus (visible par l\'influenceur) :') : null
    if (s === 'refusee' && !note) return
    if ((await rpc('admin_review_screenshot', { p_id: id, p_statut: s, p_note: note }, s === 'validee' ? 'Capture validée' : 'Capture refusée')).ok) load()
  }
  const badge = async (uid: string, v: boolean) => { if ((await rpc('admin_set_verified', { p_user: uid, p_verifie: v }, v ? 'Badge Vérifié attribué' : 'Badge retiré')).ok) load() }
  return (
    <div className="space-y-3">
      <Toolbar>
        <select className="input sm:w-48" value={statut} onChange={(e) => setStatut(e.target.value as any)}>
          <option value="en_attente">À vérifier</option><option value="validee">Validées</option><option value="refusee">Refusées</option>
        </select>
      </Toolbar>
      {!rows ? <PageLoader /> : rows.length === 0 ? <Empty title={statut === 'en_attente' ? 'Rien à vérifier 🎉' : 'Aucune capture'} /> : (
        <div className="grid gap-3 md:grid-cols-2">
          {rows.map((s) => (
            <div key={s.id} className="card space-y-3">
              <div className="flex items-center justify-between gap-2">
                <button onClick={() => setUser(s.influencer_profiles.user_id)} className="flex items-center gap-1 truncate font-bold hover:underline">{s.influencer_profiles.profiles.nom_complet} {s.influencer_profiles.verifie && <Verified />}</button>
                <span className="chip">{plateformeLabel(s.plateforme)}</span>
              </div>
              <a href={safeHref(s.image_url)} target="_blank"><img src={s.image_url} className="max-h-96 w-full rounded-2xl bg-panel object-contain" /></a>
              <p className="text-xs text-ink-muted">Envoyée le {dateHeure(s.created_at)}{s.note_admin ? ` · ${s.note_admin}` : ''}</p>
              <div className="flex flex-wrap gap-2">
                {s.statut !== 'validee' && <button className="btn-primary" onClick={() => decide(s.id, 'validee')}><Check className="h-4 w-4" /> Valider</button>}
                {s.statut !== 'refusee' && <button className="btn-ghost text-red-600" onClick={() => decide(s.id, 'refusee')}><X className="h-4 w-4" /> Refuser</button>}
                <button className="btn-ghost" onClick={() => badge(s.influencer_profiles.user_id, !s.influencer_profiles.verifie)}><BadgeCheck className="h-4 w-4" /> {s.influencer_profiles.verifie ? 'Retirer badge' : 'Badge Vérifié'}</button>
                {s.influencer_profiles.username && <Link to={`/@${s.influencer_profiles.username}`} target="_blank" className="btn-ghost"><ExternalLink className="h-4 w-4" /></Link>}
              </div>
            </div>
          ))}
        </div>
      )}
      <UserDetail id={user} onClose={() => setUser(null)} />
    </div>
  )
}

export function Campagnes() {
  const [statut, setStatut] = useState('')
  const [rows, setRows] = useState<(Campaign & { profiles: { nom_complet: string } | null; applications: { count: number }[] })[] | null>(null)
  const [user, setUser] = useState<string | null>(null)
  const load = () => {
    let q = supabase.from('campaigns').select('*, profiles(nom_complet), applications(count)').order('created_at', { ascending: false }).limit(200)
    if (statut) q = q.eq('statut', statut)
    q.then(({ data }) => setRows(data as any))
  }
  useEffect(() => { load() }, [statut])
  const toggle = async (c: Campaign) => { if ((await rpc('admin_set_campaign_status', { p_id: c.id, p_statut: c.statut === 'ouverte' ? 'fermee' : 'ouverte' }, 'Campagne mise à jour')).ok) load() }
  const del = async (c: Campaign) => {
    const motif = ask(`Supprimer définitivement « ${c.titre} » et ses candidatures ? Motif :`); if (!motif) return
    if ((await rpc('admin_delete_campaign', { p_id: c.id, p_motif: motif }, 'Campagne supprimée')).ok) load()
  }
  return (
    <div className="space-y-3">
      <Toolbar>
        <select className="input sm:w-48" value={statut} onChange={(e) => setStatut(e.target.value)}>
          <option value="">Toutes</option><option value="ouverte">Ouvertes</option><option value="fermee">Fermées</option>
        </select>
      </Toolbar>
      {!rows ? <PageLoader /> : rows.length === 0 ? <Empty title="Aucune campagne" /> : rows.map((c) => (
        <div key={c.id} className="card space-y-2">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <Link to={`/campagnes/${c.id}`} target="_blank" className="font-bold hover:underline">{c.titre}</Link>
              <p className="text-xs text-ink-muted">par <button className="text-brand-700" onClick={() => setUser(c.company_id)}>{c.profiles?.nom_complet}</button> · {dateFr(c.created_at)} · {c.applications?.[0]?.count ?? 0} candidature(s){c.budget_par_influenceur ? ` · ${fcfa(c.budget_par_influenceur)}/influenceur` : ''}</p>
            </div>
            <span className={`chip ${c.statut === 'ouverte' ? '' : '!bg-panel !text-ink-muted'}`}>{c.statut}</span>
          </div>
          <p className="line-clamp-2 text-sm text-ink-soft">{c.description}</p>
          <div className="flex flex-wrap gap-2">
            <button className="btn-ghost py-2" onClick={() => toggle(c)}>{c.statut === 'ouverte' ? <><Lock className="h-4 w-4" /> Fermer</> : <><Unlock className="h-4 w-4" /> Rouvrir</>}</button>
            <Link className="btn-ghost py-2" to={`/admin?s=affiches&c=${c.id}`}><ImageIcon className="h-4 w-4" /> Créer l'affiche</Link>
            <button className="btn-ghost py-2 text-red-600" onClick={() => del(c)}><Trash2 className="h-4 w-4" /> Supprimer</button>
          </div>
        </div>
      ))}
      <UserDetail id={user} onClose={() => setUser(null)} />
    </div>
  )
}

export function Avis() {
  const [note, setNote] = useState('')
  const [rows, setRows] = useState<any[] | null>(null)
  const [user, setUser] = useState<string | null>(null)
  const load = () => {
    let q = supabase.from('reviews').select('*, auteur:profiles!reviews_auteur_id_fkey(nom_complet), cible:profiles!reviews_cible_id_fkey(nom_complet)').order('created_at', { ascending: false }).limit(200)
    if (note) q = q.eq('note', Number(note))
    q.then(({ data }) => setRows(data ?? []))
  }
  useEffect(() => { load() }, [note])
  const del = async (r: any) => {
    const motif = ask('Motif de la suppression :'); if (!motif) return
    if ((await rpc('admin_delete_review', { p_id: r.id, p_motif: motif }, 'Avis supprimé')).ok) load()
  }
  return (
    <div className="space-y-3">
      <Toolbar>
        <select className="input sm:w-48" value={note} onChange={(e) => setNote(e.target.value)}>
          <option value="">Toutes les notes</option>{[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n} étoile{n > 1 ? 's' : ''}</option>)}
        </select>
      </Toolbar>
      {!rows ? <PageLoader /> : rows.length === 0 ? <Empty title="Aucun avis" /> : rows.map((r) => (
        <div key={r.id} className="card flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2"><Stars value={r.note} /><span className="text-xs text-ink-muted">{dateFr(r.created_at)}</span></div>
            <p className="mt-1 text-sm"><button className="font-bold text-brand-700" onClick={() => setUser(r.auteur_id)}>{r.auteur?.nom_complet}</button> → <button className="font-bold text-brand-700" onClick={() => setUser(r.cible_id)}>{r.cible?.nom_complet}</button></p>
            {r.commentaire && <p className="mt-1 text-sm text-ink-soft">{r.commentaire}</p>}
          </div>
          <button className="btn-ghost py-2 text-red-600" onClick={() => del(r)} title="Supprimer"><Trash2 className="h-4 w-4" /></button>
        </div>
      ))}
      <UserDetail id={user} onClose={() => setUser(null)} />
    </div>
  )
}
