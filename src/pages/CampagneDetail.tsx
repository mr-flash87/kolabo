import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Calendar, Check, X } from 'lucide-react'
import { SETTINGS } from '../lib/settings'
import { useAuth } from '../lib/auth'
import { supabase } from '../lib/supabase'
import { compact, dateFr, fcfa } from '../lib/format'
import type { Campaign } from '../lib/types'
import { Avatar, Empty, Field, PageLoader, PlatformPill, Spinner, Verified, toast } from '../components/ui'
import { track } from '../lib/track'

type App = { id: string; influencer_id: string; message: string | null; prix_propose: number | null; statut: string; created_at: string
  influencer_profiles: { username: string; verifie: boolean; total_abonnes: number; profiles: { nom_complet: string; avatar_url: string | null } } }

export default function CampagneDetail() {
  const { id } = useParams()
  const { profile } = useAuth()
  const nav = useNavigate()
  const [c, setC] = useState<Campaign | null>(null)
  const [company, setCompany] = useState<{ nom_entreprise: string } | null>(null)
  const [apps, setApps] = useState<App[]>([])
  const [mine, setMine] = useState<{ statut: string } | null>(null)
  const [f, setF] = useState({ message: '', prix: '' })
  const [busy, setBusy] = useState(false)
  const isOwner = c?.company_id === profile?.id

  const load = async () => {
    const { data } = await supabase.from('campaigns').select('*').eq('id', id).maybeSingle()
    if (!data) return setC(null)
    setC(data as Campaign)
    const { data: cp } = await supabase.from('company_profiles').select('nom_entreprise').eq('user_id', data.company_id).maybeSingle()
    setCompany(cp)
    if (data.company_id === profile?.id) {
      const { data: a } = await supabase.from('applications').select('*, influencer_profiles(username, verifie, total_abonnes, profiles!influencer_profiles_user_id_fkey(nom_complet, avatar_url))').eq('campaign_id', id).order('created_at', { ascending: false })
      setApps((a as App[]) ?? [])
    } else if (profile?.role === 'influenceur') {
      const { data: m } = await supabase.from('applications').select('statut').eq('campaign_id', id).eq('influencer_id', profile.id).maybeSingle()
      setMine(m)
    }
  }
  useEffect(() => { load() }, [id])

  const apply = async (e: FormEvent) => {
    e.preventDefault(); setBusy(true)
    const { error } = await supabase.from('applications').insert({ campaign_id: id, influencer_id: profile!.id, message: f.message, prix_propose: f.prix ? Number(f.prix) : null })
    setBusy(false)
    if (error) return toast.err(error.code === '23505' ? 'Vous avez déjà postulé' : error.message)
    track('candidature', id); toast.ok('Candidature envoyée !'); load()
  }
  const respond = async (appId: string, accept: boolean) => {
    const { data, error } = await supabase.rpc('respond_application', { p_application_id: appId, p_accept: accept })
    if (error) return toast.err(error.message)
    if (accept && data) nav(`/messages/${data}`)
    else load()
  }
  const toggleStatut = async () => {
    await supabase.from('campaigns').update({ statut: c!.statut === 'ouverte' ? 'fermee' : 'ouverte' }).eq('id', id)
    load()
  }

  if (c === null) return <Empty title="Campagne introuvable" />
  if (!c) return <PageLoader />
  return (
    <div className="space-y-4">
      <Link to="/campagnes" className="inline-flex items-center gap-1 text-sm text-ink-muted"><ArrowLeft className="h-4 w-4" /> Campagnes</Link>
      <div className="card space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div><h1 className="text-xl font-bold">{c.titre}</h1>{company && <p className="muted">{company.nom_entreprise}</p>}</div>
          {isOwner && <button className="btn-ghost" onClick={toggleStatut}>{c.statut === 'ouverte' ? 'Fermer' : 'Rouvrir'}</button>}
        </div>
        <p className="whitespace-pre-line text-sm">{c.description}</p>
        {c.objectif && <p className="text-sm"><b>Objectif :</b> {c.objectif}</p>}
        <div className="flex flex-wrap gap-1.5">{c.plateformes.map((p) => <PlatformPill key={p} id={p} />)}{c.niches.map((n) => <span key={n} className="chip">{n}</span>)}</div>
        <div className="flex flex-wrap gap-4 text-sm">
          {c.budget_par_influenceur && <span><b>Budget :</b> {fcfa(c.budget_par_influenceur)} / influenceur</span>}
          {c.nb_influenceurs && <span><b>Places :</b> {c.nb_influenceurs}</span>}
          {c.pays.length > 0 && <span><b>Pays :</b> {c.pays.join(', ')}</span>}
          {c.date_limite && <span className="inline-flex items-center gap-1"><Calendar className="h-4 w-4" /> {dateFr(c.date_limite)}</span>}
        </div>
      </div>

      {profile?.role === 'influenceur' && (
        mine ? (
          <div className="card text-center"><p className="font-semibold">Candidature {mine.statut === 'en_attente' ? 'envoyée ⏳' : mine.statut === 'acceptee' ? 'acceptée 🎉' : 'non retenue'}</p>
            {mine.statut === 'acceptee' && <Link to="/messages" className="btn-primary mt-3">Ouvrir la discussion</Link>}</div>
        ) : c.statut === 'ouverte' ? (
          <form onSubmit={apply} className="card space-y-3">
            <p className="font-semibold">Postuler</p>
            <Field label="Message à la marque"><textarea className="input min-h-24" required value={f.message} onChange={(e) => setF({ ...f, message: e.target.value })} placeholder="Pourquoi vous êtes le bon profil, votre idée de contenu…" /></Field>
            <Field label="Votre prix (FCFA)"><input className="input" type="number" min={SETTINGS.prix_min} step="any" value={f.prix} onChange={(e) => setF({ ...f, prix: e.target.value })} /></Field>
            <button className="btn-primary w-full" disabled={busy}>{busy && <Spinner />} Envoyer ma candidature</button>
          </form>
        ) : <div className="card muted text-center">Cette campagne est fermée.</div>
      )}

      {isOwner && (
        <div className="space-y-2">
          <h2 className="font-bold">Candidatures ({apps.length})</h2>
          {apps.length === 0 && <p className="muted">Aucune candidature pour le moment.</p>}
          {apps.map((a) => (
            <div key={a.id} className="card">
              <div className="flex items-center gap-3">
                <Avatar url={a.influencer_profiles.profiles.avatar_url} name={a.influencer_profiles.profiles.nom_complet} size={44} />
                <div className="min-w-0 flex-1">
                  <Link to={`/@${a.influencer_profiles.username}`} className="flex items-center gap-1 font-semibold hover:underline">{a.influencer_profiles.profiles.nom_complet} {a.influencer_profiles.verifie && <Verified />}</Link>
                  <p className="text-xs text-ink-muted">{compact(a.influencer_profiles.total_abonnes)} abonnés{a.prix_propose ? ` · propose ${fcfa(a.prix_propose)}` : ''}</p>
                </div>
              </div>
              {a.message && <p className="mt-2 text-sm">{a.message}</p>}
              {a.statut === 'en_attente' ? (
                <div className="mt-3 flex gap-2">
                  <button className="btn-primary flex-1" onClick={() => respond(a.id, true)}><Check className="h-4 w-4" /> Accepter & discuter</button>
                  <button className="btn-ghost" onClick={() => respond(a.id, false)}><X className="h-4 w-4" /></button>
                </div>
              ) : <p className="mt-2 text-sm font-semibold">{a.statut === 'acceptee' ? '✓ Acceptée' : 'Refusée'}</p>}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
