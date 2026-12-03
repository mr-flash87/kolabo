import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Building2, Sparkles } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { PAYS } from '../../lib/constants'
import { Field, Spinner, toast } from '../../components/ui'
import { AuthShell } from './Login'
import { useSettings } from '../../lib/settings'

export default function Register() {
  const [params] = useSearchParams()
  const nav = useNavigate()
  const [role, setRole] = useState<'influenceur' | 'entreprise'>(params.get('role') === 'entreprise' ? 'entreprise' : 'influenceur')
  const [f, setF] = useState({ nom_complet: '', nom_entreprise: '', email: '', telephone: '', pays: PAYS[0].id, ville: '', password: '' })
  const [cgu, setCgu] = useState(false)
  const [busy, setBusy] = useState(false)
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value })
  const indicatif = PAYS.find((p) => p.id === f.pays)?.code
  const st = useSettings()

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!cgu) return toast.err('Veuillez accepter les conditions générales')
    if (f.password.length < 8) return toast.err('Le mot de passe doit contenir au moins 8 caractères')
    setBusy(true)
    const { data, error } = await supabase.auth.signUp({
      email: f.email, password: f.password,
      options: {
        emailRedirectTo: `${location.origin}/`,
        data: { role, nom_complet: f.nom_complet, nom_entreprise: f.nom_entreprise, telephone: `${indicatif} ${f.telephone}`, pays: f.pays, ville: f.ville },
      },
    })
    setBusy(false)
    if (error) return toast.err(error.message.includes('registered') ? 'Cet e-mail est déjà utilisé' : error.message)
    if (!data.session) { toast.ok('Compte créé ! Confirmez votre e-mail pour vous connecter.'); nav('/connexion') }
    else nav('/accueil')
  }

  if (!st.inscriptions_ouvertes) return (
    <AuthShell title="Inscriptions fermées" subtitle="Les nouvelles inscriptions sont temporairement suspendues.">
      <p className="muted">Revenez bientôt. Vous avez déjà un compte ? <Link to="/connexion" className="font-bold text-brand-700">Se connecter</Link></p>
    </AuthShell>
  )
  return (
    <AuthShell title="Créer un compte" subtitle="Gratuit, en moins d'une minute">
      <div className="mb-5 grid grid-cols-2 gap-2">
        {([['influenceur', 'Influenceur', Sparkles], ['entreprise', 'Entreprise', Building2]] as const).map(([id, label, I]) => (
          <button key={id} type="button" onClick={() => setRole(id)}
            className={`flex flex-col items-center gap-1 rounded-3xl border-2 p-4 text-sm font-bold transition ${role === id ? 'border-brand-700 bg-brand-50 text-brand-700 shadow-glow dark:bg-brand-900/30 dark:text-brand-200' : 'border-line bg-panel text-ink-soft dark:border-slate-700'}`}>
            <I className="h-6 w-6" />{label}
          </button>
        ))}
      </div>
      <form onSubmit={submit} className="space-y-4">
        <Field label={role === 'entreprise' ? 'Votre nom (contact)' : 'Nom complet'}><input className="input" required value={f.nom_complet} onChange={set('nom_complet')} /></Field>
        {role === 'entreprise' && <Field label="Nom de l'entreprise"><input className="input" required value={f.nom_entreprise} onChange={set('nom_entreprise')} /></Field>}
        <Field label="E-mail"><input className="input" type="email" required value={f.email} onChange={set('email')} autoComplete="email" /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Pays"><select className="input" value={f.pays} onChange={set('pays')}>{PAYS.map((p) => <option key={p.id}>{p.id}</option>)}</select></Field>
          <Field label="Ville"><input className="input" required value={f.ville} onChange={set('ville')} /></Field>
        </div>
        <Field label="Téléphone (privé)" hint="Jamais affiché publiquement">
          <div className="flex gap-2"><span className="input w-20 shrink-0 text-center">{indicatif}</span><input className="input" type="tel" required value={f.telephone} onChange={set('telephone')} /></div>
        </Field>
        <Field label="Mot de passe"><input className="input" type="password" required minLength={8} value={f.password} onChange={set('password')} autoComplete="new-password" /></Field>
        <label className="flex items-start gap-2 text-sm">
          <input type="checkbox" className="mt-1" checked={cgu} onChange={(e) => setCgu(e.target.checked)} />
          <span>J'accepte les <Link to="/cgu" target="_blank" className="text-brand-700 underline">conditions générales</Link>, y compris l'interdiction de payer en dehors de KOLABO.</span>
        </label>
        <button className="btn-primary w-full py-3" disabled={busy}>{busy && <Spinner />} Créer mon compte</button>
      </form>
      <p className="muted mt-6 text-center">Déjà inscrit ? <Link to="/connexion" className="font-semibold text-brand-700">Se connecter</Link></p>
    </AuthShell>
  )
}
