import { normUrl } from '../../lib/format'
import { useEffect, useState, type FormEvent } from 'react'
import { Camera } from 'lucide-react'
import { useAuth } from '../../lib/auth'
import { errMsg, supabase, uploadImage } from '../../lib/supabase'
import { PAYS } from '../../lib/constants'
import type { CompanyProfile } from '../../lib/types'
import { Avatar, Field, PageLoader, Spinner, Stars, toast } from '../../components/ui'

export default function ProfilEntreprise() {
  const { profile, refreshProfile } = useAuth()
  const [c, setC] = useState<CompanyProfile | null>(null)
  const [p, setP] = useState({ nom_complet: '', pays: '', ville: '' })
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!profile) return
    setP({ nom_complet: profile.nom_complet, pays: profile.pays ?? PAYS[0].id, ville: profile.ville ?? '' })
    supabase.from('company_profiles').select('*').eq('user_id', profile.id).single().then(({ data }) => setC(data as CompanyProfile))
  }, [profile])
  if (!c || !profile) return <PageLoader />

  const onLogo = async (file?: File) => {
    if (!file) return
    try {
      const url = await uploadImage('avatars', profile.id, file)
      await Promise.all([supabase.from('profiles').update({ avatar_url: url }).eq('id', profile.id), supabase.from('company_profiles').update({ logo_url: url }).eq('user_id', profile.id)])
      await refreshProfile(); toast.ok('Logo mis à jour')
    } catch (e) { toast.err(errMsg(e)) }
  }
  const save = async (e: FormEvent) => {
    e.preventDefault(); setBusy(true)
    const a = await supabase.from('profiles').update(p).eq('id', profile.id)
    const b = await supabase.from('company_profiles').update({ nom_entreprise: c.nom_entreprise, secteur: c.secteur, site_web: normUrl(c.site_web) ?? "", description: c.description }).eq('user_id', profile.id)
    setBusy(false)
    if (a.error || b.error) return toast.err((a.error || b.error)!.message)
    await refreshProfile(); toast.ok('Profil enregistré')
  }

  return (
    <div className="space-y-5">
      <h1 className="h1 md:hidden">Profil de l'entreprise</h1>
      <form onSubmit={save} className="card space-y-4">
        <div className="flex items-center gap-4">
          <label className="relative cursor-pointer">
            <Avatar url={profile.avatar_url} name={c.nom_entreprise} size={80} />
            <span className="absolute bottom-0 right-0 rounded-full bg-brand-700 p-1.5 text-white"><Camera className="h-4 w-4" /></span>
            <input type="file" accept="image/*" className="hidden" onChange={(e) => onLogo(e.target.files?.[0])} />
          </label>
          <div><p className="font-semibold">{c.nom_entreprise || 'Votre entreprise'}</p>{c.nb_avis > 0 && <Stars value={c.note_moyenne} count={c.nb_avis} />}</div>
        </div>
        <Field label="Nom de l'entreprise"><input className="input" required value={c.nom_entreprise} onChange={(e) => setC({ ...c, nom_entreprise: e.target.value })} /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Secteur"><input className="input" placeholder="Cosmétique, restauration…" value={c.secteur ?? ''} onChange={(e) => setC({ ...c, secteur: e.target.value })} /></Field>
          <Field label="Site web / page"><input className="input" value={c.site_web ?? ''} onChange={(e) => setC({ ...c, site_web: e.target.value })} /></Field>
        </div>
        <Field label="Description"><textarea className="input min-h-24" value={c.description ?? ''} onChange={(e) => setC({ ...c, description: e.target.value })} /></Field>
        <Field label="Nom du contact"><input className="input" required value={p.nom_complet} onChange={(e) => setP({ ...p, nom_complet: e.target.value })} /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Pays"><select className="input" value={p.pays} onChange={(e) => setP({ ...p, pays: e.target.value })}>{PAYS.map((x) => <option key={x.id}>{x.id}</option>)}</select></Field>
          <Field label="Ville"><input className="input" value={p.ville} onChange={(e) => setP({ ...p, ville: e.target.value })} /></Field>
        </div>
        <button className="btn-primary" disabled={busy}>{busy && <Spinner />} Enregistrer</button>
      </form>
    </div>
  )
}
