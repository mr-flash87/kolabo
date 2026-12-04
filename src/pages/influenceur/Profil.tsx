import { useEffect, useState, type FormEvent } from 'react'
import { Camera, ExternalLink, ImagePlus, Pencil, Plus, Trash2 } from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import { useAuth } from '../../lib/auth'
import { COULEURS, THEMES, type ThemeId } from '../mediakit/parts'
import { errMsg, supabase, uploadImage } from '../../lib/supabase'
import { calcOffre, NICHES, PAYS, PLATEFORMES, SERVICE_TYPES, plateformeLabel, serviceTypeLabel } from '../../lib/constants'
import { compact, dateFr, fcfa, slugify, safeHref, normUrl } from '../../lib/format'
import type { InfluencerProfile, Screenshot, Service, SocialAccount } from '../../lib/types'
import { SETTINGS, pct } from '../../lib/settings'
import { Avatar, Empty, Field, Modal, PageLoader, PlatformPill, Spinner, Tabs, toast } from '../../components/ui'

type Tab = 'infos' | 'reseaux' | 'stats' | 'tarifs' | 'apparence'
const TABS: Tab[] = ['infos', 'reseaux', 'stats', 'tarifs', 'apparence']

export default function ProfilInfluenceur() {
  const [qs] = useSearchParams()
  const [tab, setTab] = useState<Tab>(TABS.includes(qs.get('tab') as Tab) ? (qs.get('tab') as Tab) : 'infos')
  return (
    <div className="space-y-5">
      <h1 className="h1 md:hidden">Mon profil</h1>
      <Tabs value={tab} onChange={setTab} tabs={[
        { id: 'infos', label: 'Informations' }, { id: 'reseaux', label: 'Réseaux' },
        { id: 'stats', label: 'Statistiques' }, { id: 'tarifs', label: 'Tarifs' }, { id: 'apparence', label: 'Media kit' },
      ]} />
      {tab === 'infos' && <Infos />}
      {tab === 'reseaux' && <Reseaux />}
      {tab === 'stats' && <Stats />}
      {tab === 'tarifs' && <Tarifs />}
      {tab === 'apparence' && <Apparence />}
    </div>
  )
}

function Infos() {
  const { profile, refreshProfile } = useAuth()
  const [inf, setInf] = useState<InfluencerProfile | null>(null)
  const [f, setF] = useState({ nom_complet: '', pays: '', ville: '', username: '', bio: '', niches: [] as string[], langues: '' })
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!profile) return
    supabase.from('influencer_profiles').select('*').eq('user_id', profile.id).single().then(({ data }) => {
      const d = data as InfluencerProfile
      setInf(d)
      setF({
        nom_complet: profile.nom_complet, pays: profile.pays ?? PAYS[0].id, ville: profile.ville ?? '',
        username: d?.username ?? slugify(profile.nom_complet), bio: d?.bio ?? '', niches: d?.niches ?? [], langues: (d?.langues ?? []).join(', '),
      })
    })
  }, [profile])

  if (!profile || !inf) return <PageLoader />

  const onAvatar = async (file?: File) => {
    if (!file) return
    try {
      const url = await uploadImage('avatars', profile.id, file)
      await supabase.from('profiles').update({ avatar_url: url }).eq('id', profile.id)
      await refreshProfile(); toast.ok('Photo mise à jour')
    } catch (e) { toast.err(errMsg(e)) }
  }

  const save = async (e: FormEvent) => {
    e.preventDefault()
    const username = slugify(f.username)
    if (username.length < 3) return toast.err("Nom d'utilisateur : 3 caractères minimum (lettres, chiffres, _ ou .)")
    if (f.niches.length === 0) return toast.err('Choisissez au moins une niche')
    setBusy(true)
    const p1 = await supabase.from('profiles').update({ nom_complet: f.nom_complet, pays: f.pays, ville: f.ville }).eq('id', profile.id)
    const p2 = await supabase.from('influencer_profiles').update({
      username, bio: f.bio, niches: f.niches, langues: f.langues.split(',').map((s) => s.trim()).filter(Boolean),
    }).eq('user_id', profile.id)
    setBusy(false)
    const err = p1.error || p2.error
    if (err) return toast.err(err.code === '23505' ? "Ce nom d'utilisateur est déjà pris" : err.message)
    setF({ ...f, username })
    await refreshProfile(); toast.ok('Profil enregistré')
  }

  const toggleNiche = (n: string) => setF({ ...f, niches: f.niches.includes(n) ? f.niches.filter((x) => x !== n) : f.niches.length < 5 ? [...f.niches, n] : f.niches })

  return (
    <form onSubmit={save} className="card space-y-4">
      <div className="flex items-center gap-4">
        <label className="relative cursor-pointer">
          <Avatar url={profile.avatar_url} name={profile.nom_complet} size={80} />
          <span className="absolute bottom-0 right-0 rounded-full bg-brand-700 p-1.5 text-white"><Camera className="h-4 w-4" /></span>
          <input type="file" accept="image/*" className="hidden" onChange={(e) => onAvatar(e.target.files?.[0])} />
        </label>
        <div><p className="font-semibold">Photo de profil</p><p className="muted">Une photo nette de vous, visage visible.</p></div>
      </div>
      <Field label="Nom complet"><input className="input" required value={f.nom_complet} onChange={(e) => setF({ ...f, nom_complet: e.target.value })} /></Field>
      <Field label="Nom d'utilisateur (votre lien public)" hint={`${location.origin}/@${slugify(f.username) || '...'}`}>
        <div className="flex items-center gap-1"><span className="text-ink-muted">@</span><input className="input" required value={f.username} onChange={(e) => setF({ ...f, username: e.target.value })} /></div>
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Pays"><select className="input" value={f.pays} onChange={(e) => setF({ ...f, pays: e.target.value })}>{PAYS.map((p) => <option key={p.id}>{p.id}</option>)}</select></Field>
        <Field label="Ville"><input className="input" value={f.ville} onChange={(e) => setF({ ...f, ville: e.target.value })} /></Field>
      </div>
      <Field label="Bio" hint={`${f.bio.length}/400`}><textarea className="input min-h-28" maxLength={400} value={f.bio} onChange={(e) => setF({ ...f, bio: e.target.value })} placeholder="Présentez-vous, votre audience, le type de contenu que vous créez…" /></Field>
      <div>
        <span className="label">Niches (5 max)</span>
        <div className="flex flex-wrap gap-2">{NICHES.map((n) => (
          <button type="button" key={n} onClick={() => toggleNiche(n)} className={`rounded-full px-3 py-1.5 text-sm ${f.niches.includes(n) ? 'bg-brand-700 text-white' : 'bg-slate-100 dark:bg-slate-800'}`}>{n}</button>
        ))}</div>
      </div>
      <Field label="Langues" hint="Séparées par des virgules (ex : Français, Dioula, Wolof)"><input className="input" value={f.langues} onChange={(e) => setF({ ...f, langues: e.target.value })} /></Field>
      <button className="btn-primary w-full sm:w-auto" disabled={busy}>{busy && <Spinner />} Enregistrer</button>
    </form>
  )
}

function Reseaux() {
  const { profile } = useAuth()
  const [items, setItems] = useState<SocialAccount[] | null>(null)
  const [edit, setEdit] = useState<Partial<SocialAccount> | null>(null)
  const load = () => supabase.from('social_accounts').select('*').eq('influencer_id', profile!.id).order('abonnes', { ascending: false }).then(({ data }) => setItems(data as SocialAccount[]))
  useEffect(() => { load() }, [])

  const save = async (e: FormEvent) => {
    e.preventDefault()
    if (!edit) return
    const row = {
      influencer_id: profile!.id, plateforme: edit.plateforme, lien_profil: normUrl(edit.lien_profil),
      abonnes: Number(edit.abonnes) || 0, vues_moyennes: Number(edit.vues_moyennes) || 0, taux_engagement: Number(edit.taux_engagement) || 0,
      updated_at: new Date().toISOString(),
    }
    const { error } = edit.id ? await supabase.from('social_accounts').update(row).eq('id', edit.id) : await supabase.from('social_accounts').insert(row)
    if (error) return toast.err(error.code === '23505' ? 'Ce réseau est déjà ajouté' : error.message)
    setEdit(null); load(); toast.ok('Réseau enregistré')
  }
  const del = async (id: string) => { if (!confirm('Supprimer ce réseau ?')) return; await supabase.from('social_accounts').delete().eq('id', id); load() }

  if (!items) return <PageLoader />
  const total = items.reduce((s, i) => s + i.abonnes, 0)
  return (
    <div className="space-y-3">
      <div className="card flex items-center justify-between bg-brand-50 dark:bg-brand-900/30">
        <div><p className="muted">Total abonnés</p><p className="text-2xl font-extrabold text-brand-700 dark:text-brand-200">{compact(total)}</p></div>
        <button className="btn-primary" onClick={() => setEdit({ plateforme: PLATEFORMES.find((p) => !items.some((i) => i.plateforme === p.id))?.id ?? 'tiktok' })}><Plus className="h-4 w-4" /> Ajouter</button>
      </div>
      {items.length === 0 && <Empty title="Aucun réseau" text="Ajoutez vos comptes TikTok, Instagram, Facebook…" />}
      {items.map((s) => (
        <div key={s.id} className="card">
          <div className="flex items-center justify-between">
            <PlatformPill id={s.plateforme} />
            <div className="flex gap-1">
              {s.lien_profil && <a href={safeHref(s.lien_profil)} target="_blank" className="rounded-lg p-2 hover:bg-panel dark:hover:bg-slate-800"><ExternalLink className="h-4 w-4" /></a>}
              <button onClick={() => setEdit(s)} className="rounded-lg p-2 hover:bg-panel dark:hover:bg-slate-800"><Pencil className="h-4 w-4" /></button>
              <button onClick={() => del(s.id)} className="rounded-lg p-2 text-red-600 hover:bg-red-50 dark:hover:bg-red-950"><Trash2 className="h-4 w-4" /></button>
            </div>
          </div>
          <div className="mt-3 grid grid-cols-3 gap-2 text-center">
            <div><p className="text-lg font-bold">{compact(s.abonnes)}</p><p className="text-xs text-ink-muted">Abonnés</p></div>
            <div><p className="text-lg font-bold">{compact(s.vues_moyennes)}</p><p className="text-xs text-ink-muted">Vues moy.</p></div>
            <div><p className="text-lg font-bold">{String(s.taux_engagement).replace('.', ',')} %</p><p className="text-xs text-ink-muted">Engagement</p></div>
          </div>
        </div>
      ))}
      <Modal open={!!edit} onClose={() => setEdit(null)} title={edit?.id ? 'Modifier le réseau' : 'Ajouter un réseau'}>
        {edit && (
          <form onSubmit={save} className="space-y-3">
            <Field label="Plateforme"><select className="input" value={edit.plateforme} disabled={!!edit.id} onChange={(e) => setEdit({ ...edit, plateforme: e.target.value })}>{PLATEFORMES.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}</select></Field>
            <Field label="Lien du profil"><input className="input" type="url" placeholder="https://www.tiktok.com/@..." value={edit.lien_profil ?? ''} onChange={(e) => setEdit({ ...edit, lien_profil: e.target.value })} /></Field>
            <Field label="Nombre d'abonnés"><input className="input" type="number" min={0} required value={edit.abonnes ?? ''} onChange={(e) => setEdit({ ...edit, abonnes: Number(e.target.value) })} /></Field>
            <Field label="Vues moyennes par publication"><input className="input" type="number" min={0} value={edit.vues_moyennes ?? ''} onChange={(e) => setEdit({ ...edit, vues_moyennes: Number(e.target.value) })} /></Field>
            <Field label="Taux d'engagement (%)" hint="(J'aime + commentaires + partages) ÷ vues × 100"><input className="input" type="number" min={0} max={100} step="0.1" value={edit.taux_engagement ?? ''} onChange={(e) => setEdit({ ...edit, taux_engagement: Number(e.target.value) })} /></Field>
            <button className="btn-primary w-full">Enregistrer</button>
          </form>
        )}
      </Modal>
    </div>
  )
}

function Stats() {
  const { profile } = useAuth()
  const [items, setItems] = useState<Screenshot[] | null>(null)
  const [plateforme, setPlateforme] = useState('tiktok')
  const [busy, setBusy] = useState(false)
  const load = () => supabase.from('stats_screenshots').select('*').eq('influencer_id', profile!.id).order('created_at', { ascending: false }).then(({ data }) => setItems(data as Screenshot[]))
  useEffect(() => { load() }, [])

  const upload = async (files: FileList | null) => {
    if (!files?.length) return
    setBusy(true)
    try {
      for (const file of Array.from(files).slice(0, 6)) {
        const url = await uploadImage('stats', profile!.id, file)
        const { error } = await supabase.from('stats_screenshots').insert({ influencer_id: profile!.id, plateforme, image_url: url })
        if (error) throw error
      }
      toast.ok('Captures envoyées pour vérification'); load()
    } catch (e) { toast.err(errMsg(e)) }
    setBusy(false)
  }
  const del = async (id: string) => { if (!confirm('Supprimer cette capture ?')) return; await supabase.from('stats_screenshots').delete().eq('id', id); load() }

  if (!items) return <PageLoader />
  const last = items[0]?.created_at
  const old = last && Date.now() - new Date(last).getTime() > 30 * 86400000
  const badge = { en_attente: ['En vérification', 'bg-amber-100 text-amber-800'], validee: ['Validée ✓', 'bg-emerald-100 text-emerald-800'], refusee: ['Refusée', 'bg-red-100 text-red-800'] }
  return (
    <div className="space-y-3">
      {old && <div className="rounded-xl bg-amber-50 p-3 text-sm text-amber-800 dark:bg-amber-950 dark:text-amber-200">⏰ Vos statistiques datent de plus de 30 jours. Ajoutez de nouvelles captures pour rester crédible auprès des marques.</div>}
      <div className="card space-y-3">
        <p className="font-semibold">Ajouter des captures des 30 derniers jours</p>
        <p className="muted">Allez dans les statistiques de votre compte (TikTok Studio, Meta Business Suite, YouTube Studio…) et faites une capture de la vue « 30 derniers jours ». L'équipe KOLABO les vérifie avant de les afficher.</p>
        <div className="flex flex-col gap-2 sm:flex-row">
          <select className="input sm:w-48" value={plateforme} onChange={(e) => setPlateforme(e.target.value)}>{PLATEFORMES.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}</select>
          <label className="btn-primary cursor-pointer">{busy ? <Spinner /> : <ImagePlus className="h-4 w-4" />} Choisir des images
            <input type="file" accept="image/*" multiple className="hidden" disabled={busy} onChange={(e) => upload(e.target.files)} />
          </label>
        </div>
      </div>
      {items.length === 0 ? <Empty title="Aucune capture" text="Les captures de stats rassurent les entreprises et permettent d'obtenir le badge Vérifié." /> : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {items.map((s) => (
            <div key={s.id} className="card overflow-hidden p-0">
              <a href={safeHref(s.image_url)} target="_blank"><img src={s.image_url} className="aspect-[3/4] w-full object-cover" /></a>
              <div className="space-y-1 p-2">
                <div className="flex items-center justify-between"><span className="text-xs font-semibold">{plateformeLabel(s.plateforme)}</span>
                  <button onClick={() => del(s.id)} className="text-red-600"><Trash2 className="h-4 w-4" /></button></div>
                <span className={`inline-block rounded-full px-2 py-0.5 text-[11px] font-semibold ${badge[s.statut][1]}`}>{badge[s.statut][0]}</span>
                {s.note_admin && <p className="text-xs text-red-600">{s.note_admin}</p>}
                <p className="text-[11px] text-ink-muted">{dateFr(s.created_at)}</p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

function Tarifs() {
  const { profile } = useAuth()
  const [items, setItems] = useState<Service[] | null>(null)
  const [edit, setEdit] = useState<Partial<Service> | null>(null)
  const load = () => supabase.from('services').select('*').eq('influencer_id', profile!.id).order('prix').then(({ data }) => setItems(data as Service[]))
  useEffect(() => { load() }, [])

  const save = async (e: FormEvent) => {
    e.preventDefault()
    if (!edit) return
    const row = { influencer_id: profile!.id, titre: edit.titre, plateforme: edit.plateforme, type: edit.type, description: edit.description ?? '', prix: Number(edit.prix), delai_jours: Number(edit.delai_jours), actif: edit.actif ?? true }
    if (row.prix < SETTINGS.prix_min) return toast.err(`Prix minimum : ${fcfa(SETTINGS.prix_min)}`)
    const { error } = edit.id ? await supabase.from('services').update(row).eq('id', edit.id) : await supabase.from('services').insert(row)
    if (error) return toast.err(error.message)
    setEdit(null); load(); toast.ok('Prestation enregistrée')
  }
  const del = async (id: string) => { if (!confirm('Supprimer cette prestation ?')) return; await supabase.from('services').delete().eq('id', id); load() }
  const toggle = async (s: Service) => { await supabase.from('services').update({ actif: !s.actif }).eq('id', s.id); load() }

  if (!items) return <PageLoader />
  const net = calcOffre(Number(edit?.prix) || 0).net
  return (
    <div className="space-y-3">
      <button className="btn-primary" onClick={() => setEdit({ plateforme: 'tiktok', type: 'video_tiktok', delai_jours: 3, actif: true })}><Plus className="h-4 w-4" /> Nouvelle prestation</button>
      {items.length === 0 && <Empty title="Aucune prestation" text="Ajoutez vos services et vos prix : vidéo TikTok, story, post, live…" />}
      {items.map((s) => (
        <div key={s.id} className={`card ${s.actif ? '' : 'opacity-60'}`}>
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="font-semibold">{s.titre}</p>
              <div className="mt-1 flex flex-wrap gap-2"><PlatformPill id={s.plateforme} /><span className="chip">{serviceTypeLabel(s.type)}</span><span className="chip">{s.delai_jours} j</span></div>
              {s.description && <p className="muted mt-2">{s.description}</p>}
            </div>
            <div className="text-right"><p className="text-lg font-bold">{fcfa(s.prix)}</p><p className="text-xs text-ink-muted">vous recevez {fcfa(calcOffre(s.prix).net)}</p></div>
          </div>
          <div className="mt-3 flex gap-2 border-t border-line pt-3 dark:border-slate-800">
            <button className="btn-ghost py-1.5" onClick={() => setEdit(s)}><Pencil className="h-4 w-4" /> Modifier</button>
            <button className="btn-ghost py-1.5" onClick={() => toggle(s)}>{s.actif ? 'Masquer' : 'Activer'}</button>
            <button className="btn-ghost py-1.5 text-red-600" onClick={() => del(s.id)}><Trash2 className="h-4 w-4" /></button>
          </div>
        </div>
      ))}
      <Modal open={!!edit} onClose={() => setEdit(null)} title={edit?.id ? 'Modifier la prestation' : 'Nouvelle prestation'}>
        {edit && (
          <form onSubmit={save} className="space-y-3">
            <Field label="Titre"><input className="input" required placeholder="Ex : Vidéo TikTok de présentation produit" value={edit.titre ?? ''} onChange={(e) => setEdit({ ...edit, titre: e.target.value })} /></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Plateforme"><select className="input" value={edit.plateforme} onChange={(e) => setEdit({ ...edit, plateforme: e.target.value })}>{PLATEFORMES.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}</select></Field>
              <Field label="Type"><select className="input" value={edit.type} onChange={(e) => setEdit({ ...edit, type: e.target.value })}>{SERVICE_TYPES.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}</select></Field>
            </div>
            <Field label="Description"><textarea className="input min-h-20" value={edit.description ?? ''} onChange={(e) => setEdit({ ...edit, description: e.target.value })} placeholder="Ce qui est inclus : durée, nombre de publications, mention, lien en bio…" /></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Prix (FCFA)"><input className="input" type="number" min={SETTINGS.prix_min} step="any" required value={edit.prix ?? ''} onChange={(e) => setEdit({ ...edit, prix: Number(e.target.value) })} /></Field>
              <Field label="Délai (jours)"><input className="input" type="number" min={1} max={90} required value={edit.delai_jours ?? 3} onChange={(e) => setEdit({ ...edit, delai_jours: Number(e.target.value) })} /></Field>
            </div>
            {Number(edit.prix) > 0 && <p className="rounded-xl bg-brand-50 p-3 text-sm dark:bg-brand-900/30">Vous recevrez <b>{fcfa(net)}</b> (commission KOLABO {pct(SETTINGS.commission_influenceur_pct)}).</p>}
            <button className="btn-primary w-full">Enregistrer</button>
          </form>
        )}
      </Modal>
    </div>
  )
}

/* Mini-aperçu schématique de chaque modèle */
function Mini({ id, c }: { id: ThemeId; c: string }) {
  const bar = (w: string, cls = 'bg-current opacity-20') => <div className={`h-1.5 rounded-full ${cls}`} style={{ width: w }} />
  const box = 'relative h-36 overflow-hidden rounded-2xl'
  if (id === 'classique') return <div className={`${box} bg-panel`}><div className="h-10" style={{ background: c }} /><div className="mx-3 -mt-4 space-y-1.5 rounded-xl bg-white p-2 shadow-sm"><div className="h-6 w-6 rounded-full" style={{ background: c }} />{bar('70%')}{bar('45%')}</div><div className="mx-3 mt-2 grid grid-cols-3 gap-1"><div className="h-6 rounded-md" style={{ background: c }} /><div className="h-6 rounded-md bg-white" /><div className="h-6 rounded-md bg-white" /></div></div>
  if (id === 'minimal') return <div className={`${box} space-y-2 border border-line bg-white p-3 text-black`}><div className="h-5 w-5 rounded-full bg-neutral-300" /><div className="h-3 w-3/4 rounded bg-black" />{bar('50%')}<div className="flex gap-3 border-y border-neutral-200 py-1.5"><div className="h-3 w-6 rounded bg-black" /><div className="h-3 w-6 rounded bg-black" /><div className="h-3 w-6 rounded bg-black" /></div><div className="h-1.5 w-1/3 rounded" style={{ background: c }} /></div>
  if (id === 'nuit') return <div className={`${box} flex flex-col items-center gap-1.5 bg-[#07070D] p-3 text-white`}><div className="absolute -left-6 -top-6 h-20 w-20 rounded-full opacity-60 blur-2xl" style={{ background: c }} /><div className="relative h-8 w-8 rounded-full border-2" style={{ borderColor: c }} />{bar('55%', 'bg-white/60')}<div className="relative mt-1 w-full rounded-xl border border-white/10 bg-white/5 py-1.5 text-center text-sm font-black" style={{ color: c }}>12K</div><div className="grid w-full grid-cols-2 gap-1"><div className="h-5 rounded-lg bg-white/10" /><div className="h-5 rounded-lg bg-white/10" /></div></div>
  if (id === 'magazine') return <div className={`${box} bg-[#F4EFE6] p-3 text-[#1D1A16]`}><div className="mb-2 border-b border-[#1D1A16] pb-1 font-serif text-[9px] italic">Media kit</div><div className="flex gap-2"><div className="h-20 w-14 bg-[#1D1A16]/20" /><div className="flex-1 space-y-1.5"><div className="h-1 w-8" style={{ background: c }} /><div className="font-serif text-sm font-extrabold leading-none">Aïcha<br />Koné</div>{bar('90%')}{bar('70%')}</div></div></div>
  if (id === 'soleil') return <div className={`${box} bg-[#FFF6EC]`}><div className="flex h-16 justify-center rounded-b-3xl pt-2" style={{ background: `linear-gradient(135deg,#FF8A00,#FF2E63 60%,${c})` }}><div className="h-9 w-9 rounded-full border-2 border-white bg-white/40" /></div><div className="mx-2 -mt-3 grid grid-cols-3 gap-1"><div className="h-9 rounded-2xl bg-[#2B1B12]" /><div className="h-9 rounded-2xl bg-white shadow" /><div className="h-9 rounded-2xl bg-white shadow" /></div><div className="mx-2 mt-1.5 h-5 rounded-2xl bg-white" /></div>
  return <div className={`${box} flex flex-col items-center gap-1.5 p-3`} style={{ background: `linear-gradient(180deg,${c},${c} 30%,#0F0F14)` }}><div className="h-8 w-8 rounded-full border-2 border-white/80 bg-white/30" /><div className="h-1.5 w-1/2 rounded-full bg-white/70" /><div className="h-4 w-full rounded-full bg-white" /><div className="h-4 w-full rounded-full bg-white" /><div className="h-4 w-full rounded-full bg-white/20" /></div>
}

function Apparence() {
  const { profile } = useAuth()
  const [inf, setInf] = useState<InfluencerProfile | null>(null)
  const [theme, setTheme] = useState<ThemeId>('classique')
  const [couleur, setCouleur] = useState('#235BF7')
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    if (!profile) return
    supabase.from('influencer_profiles').select('*').eq('user_id', profile.id).single().then(({ data }) => {
      const d = data as InfluencerProfile
      setInf(d)
      if (THEMES.some((t) => t.id === d?.mediakit_theme)) setTheme(d.mediakit_theme as ThemeId)
      if (d?.mediakit_couleur) setCouleur(d.mediakit_couleur)
    })
  }, [profile])
  if (!profile || !inf) return <PageLoader />
  const valide = /^#[0-9a-fA-F]{6}$/.test(couleur)
  const save = async () => {
    if (!valide) return toast.err('Couleur invalide (format #RRGGBB)')
    setBusy(true)
    const { error } = await supabase.from('influencer_profiles').update({ mediakit_theme: theme, mediakit_couleur: couleur }).eq('user_id', profile.id)
    setBusy(false)
    if (error) return toast.err(errMsg(error))
    setInf({ ...inf, mediakit_theme: theme, mediakit_couleur: couleur })
    toast.ok('Modèle enregistré')
  }
  const apercu = inf.username ? `/@${inf.username}?theme=${theme}&couleur=${couleur.replace('#', '')}` : null
  const change = inf.mediakit_theme !== theme || (inf.mediakit_couleur ?? '#235BF7') !== couleur

  return (
    <div className="space-y-4">
      <section className="card space-y-3">
        <div><h2 className="font-extrabold">Choisissez le modèle de votre media kit</h2><p className="muted">C'est la page que voient les marques quand vous partagez votre lien{inf.username ? ` kolabo…/@${inf.username}` : ''}.</p></div>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
          {THEMES.map((t) => (
            <button key={t.id} type="button" onClick={() => setTheme(t.id)} className={`rounded-3xl border-2 p-2 text-left transition ${theme === t.id ? 'border-brand-700 bg-brand-50' : 'border-line hover:border-ink/30'}`}>
              <Mini id={t.id} c={valide ? couleur : '#235BF7'} />
              <p className="mt-2 px-1 font-bold">{t.label}{inf.mediakit_theme === t.id && <span className="ml-1 text-xs font-semibold text-brand-700">· actuel</span>}</p>
              <p className="px-1 pb-1 text-xs text-ink-muted">{t.desc}</p>
            </button>
          ))}
        </div>
      </section>

      <section className="card space-y-3">
        <h2 className="font-extrabold">Couleur principale</h2>
        <div className="flex flex-wrap items-center gap-2">
          {COULEURS.map((c) => (
            <button key={c} type="button" onClick={() => setCouleur(c)} aria-label={c} className={`h-10 w-10 rounded-full ring-offset-2 transition ${couleur.toLowerCase() === c.toLowerCase() ? 'ring-2 ring-ink' : ''}`} style={{ background: c }} />
          ))}
          <label className="flex items-center gap-2 rounded-full border border-line py-1 pl-1 pr-3 text-sm">
            <input type="color" value={valide ? couleur : '#235BF7'} onChange={(e) => setCouleur(e.target.value.toUpperCase())} className="h-8 w-8 cursor-pointer rounded-full border-0 bg-transparent p-0" />
            <input className="w-20 bg-transparent font-mono uppercase outline-none" value={couleur} maxLength={7} onChange={(e) => setCouleur(e.target.value.startsWith('#') ? e.target.value : `#${e.target.value}`)} />
          </label>
        </div>
      </section>

      <div className="sticky bottom-safe-bar z-10 flex flex-wrap justify-end gap-2 md:bottom-4">
        {apercu ? <Link to={apercu} target="_blank" className="btn-ghost bg-white shadow"><ExternalLink className="h-4 w-4" /> Aperçu</Link> : <p className="muted self-center">Choisissez un nom d'utilisateur dans « Informations » pour avoir un lien.</p>}
        <button className="btn-primary px-8 py-3" disabled={busy || !change} onClick={save}>{busy ? <Spinner /> : 'Enregistrer'}</button>
      </div>
    </div>
  )
}
