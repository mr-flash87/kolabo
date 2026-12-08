import { useEffect, useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Calendar, Megaphone, Plus, Users } from 'lucide-react'
import { useAuth } from '../lib/auth'
import { supabase } from '../lib/supabase'
import { NICHES, PAYS, PLATEFORMES } from '../lib/constants'
import { dateFr, fcfa } from '../lib/format'
import type { Campaign } from '../lib/types'
import { Empty, Field, Modal, PageLoader, PlatformPill, Spinner, toast } from '../components/ui'
import { track } from '../lib/track'

type Row = Campaign & { company_profiles?: { nom_entreprise: string } | null; applications?: { count: number }[] }

export default function Campagnes() {
  const { profile } = useAuth()
  const isCompany = profile?.role === 'entreprise'
  const [rows, setRows] = useState<Row[] | null>(null)
  const [qs, setQs] = useSearchParams()
  const [open, setOpen] = useState(qs.get('nouvelle') === '1')
  useEffect(() => { if (qs.get('nouvelle') === '1') { setOpen(true); setQs({}, { replace: true }) } }, [qs])
  const [filter, setFilter] = useState('')

  const load = async () => {
    let q = supabase.from('campaigns').select('*, applications(count)').order('created_at', { ascending: false })
    if (isCompany) q = q.eq('company_id', profile!.id)
    else q = q.eq('statut', 'ouverte')
    const { data } = await q
    let list = (data as Row[]) ?? []
    if (!isCompany && list.length) {
      const ids = [...new Set(list.map((c) => c.company_id))]
      const { data: cp } = await supabase.from('company_profiles').select('user_id, nom_entreprise').in('user_id', ids)
      list = list.map((c) => ({ ...c, company_profiles: cp?.find((x) => x.user_id === c.company_id) ?? null }))
    }
    setRows(list)
  }
  useEffect(() => { load() }, [])

  if (!rows) return <PageLoader />
  const shown = filter ? rows.filter((r) => r.plateformes.includes(filter)) : rows
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h1 className="h1 md:hidden">{isCompany ? 'Mes campagnes' : 'Campagnes ouvertes'}</h1>
        {isCompany && <button className="btn-accent" onClick={() => setOpen(true)}><Plus className="h-4 w-4" /> Nouvelle</button>}
      </div>
      {!isCompany && (
        <select className="input sm:w-60" value={filter} onChange={(e) => setFilter(e.target.value)}><option value="">Tous les réseaux</option>{PLATEFORMES.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}</select>
      )}
      {shown.length === 0 ? (
        <Empty icon={<Megaphone className="h-10 w-10" />} title={isCompany ? 'Aucune campagne' : 'Aucune campagne ouverte'}
          text={isCompany ? 'Publiez une campagne et laissez les influenceurs postuler.' : 'Revenez bientôt, de nouvelles campagnes arrivent régulièrement.'} />
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {shown.map((c) => (
            <Link key={c.id} to={`/campagnes/${c.id}`} className="card block hover:shadow-md">
              <div className="flex items-start justify-between gap-2">
                <p className="font-semibold">{c.titre}</p>
                <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${c.statut === 'ouverte' ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-ink-soft'}`}>{c.statut === 'ouverte' ? 'Ouverte' : 'Fermée'}</span>
              </div>
              {c.company_profiles && <p className="muted">{c.company_profiles.nom_entreprise}</p>}
              <p className="mt-2 line-clamp-2 text-sm text-ink-soft dark:text-slate-300">{c.description}</p>
              <div className="mt-3 flex flex-wrap gap-1.5">{c.plateformes.map((p) => <PlatformPill key={p} id={p} />)}</div>
              <div className="mt-3 flex flex-wrap items-center gap-4 border-t border-line pt-3 text-sm dark:border-slate-800">
                {c.budget_par_influenceur && <span className="font-semibold text-brand-700 dark:text-brand-300">{fcfa(c.budget_par_influenceur)}</span>}
                {c.date_limite && <span className="inline-flex items-center gap-1 text-ink-muted"><Calendar className="h-4 w-4" /> {dateFr(c.date_limite)}</span>}
                {isCompany && <span className="inline-flex items-center gap-1 text-ink-muted"><Users className="h-4 w-4" /> {c.applications?.[0]?.count ?? 0} candidature(s)</span>}
              </div>
            </Link>
          ))}
        </div>
      )}
      {isCompany && <NewCampaign open={open} onClose={() => setOpen(false)} onDone={() => { setOpen(false); load() }} />}
    </div>
  )
}

function NewCampaign({ open, onClose, onDone }: { open: boolean; onClose: () => void; onDone: () => void }) {
  const { profile } = useAuth()
  const [f, setF] = useState({ titre: '', description: '', objectif: '', plateformes: [] as string[], niches: [] as string[], pays: [] as string[], budget: '', nb: '1', date: '' })
  const [busy, setBusy] = useState(false)
  const toggle = (k: 'plateformes' | 'niches' | 'pays', v: string) => setF({ ...f, [k]: f[k].includes(v) ? f[k].filter((x) => x !== v) : [...f[k], v] })
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!f.plateformes.length) return toast.err('Choisissez au moins un réseau')
    setBusy(true)
    const { error } = await supabase.from('campaigns').insert({
      company_id: profile!.id, titre: f.titre, description: f.description, objectif: f.objectif, plateformes: f.plateformes, niches: f.niches, pays: f.pays,
      budget_par_influenceur: f.budget ? Number(f.budget) : null, nb_influenceurs: Number(f.nb) || 1, date_limite: f.date || null,
    })
    setBusy(false)
    if (error) return toast.err(error.message)
    track('campagne_creee', f.titre); toast.ok('Campagne publiée'); onDone()
  }
  const chips = (k: 'plateformes' | 'niches' | 'pays', list: { id: string; label: string }[]) => (
    <div className="flex flex-wrap gap-2">{list.map((x) => (
      <button type="button" key={x.id} onClick={() => toggle(k, x.id)} className={`rounded-full px-3 py-1.5 text-sm ${f[k].includes(x.id) ? 'bg-brand-700 text-white' : 'bg-slate-100 dark:bg-slate-800'}`}>{x.label}</button>
    ))}</div>
  )
  return (
    <Modal open={open} onClose={onClose} title="Nouvelle campagne">
      <form onSubmit={submit} className="space-y-3">
        <Field label="Titre"><input className="input" required placeholder="Ex : Lancement de notre nouveau jus" value={f.titre} onChange={(e) => setF({ ...f, titre: e.target.value })} /></Field>
        <Field label="Description / brief"><textarea className="input min-h-24" required value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} placeholder="Produit, message clé, ton, contraintes…" /></Field>
        <Field label="Objectif"><input className="input" placeholder="Notoriété, ventes, téléchargements…" value={f.objectif} onChange={(e) => setF({ ...f, objectif: e.target.value })} /></Field>
        <div><span className="label">Réseaux</span>{chips('plateformes', PLATEFORMES.map((p) => ({ id: p.id, label: p.label })))}</div>
        <div><span className="label">Niches</span>{chips('niches', NICHES.map((n) => ({ id: n, label: n })))}</div>
        <div><span className="label">Pays</span>{chips('pays', PAYS.map((p) => ({ id: p.id, label: p.id })))}</div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Budget / influenceur"><input className="input" type="number" min={0} value={f.budget} onChange={(e) => setF({ ...f, budget: e.target.value })} /></Field>
          <Field label="Nb d'influenceurs"><input className="input" type="number" min={1} value={f.nb} onChange={(e) => setF({ ...f, nb: e.target.value })} /></Field>
        </div>
        <Field label="Date limite de candidature"><input className="input" type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></Field>
        <button className="btn-accent w-full" disabled={busy}>{busy && <Spinner />} Publier la campagne</button>
      </form>
    </Modal>
  )
}
