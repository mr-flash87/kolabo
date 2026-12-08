import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowLeft, Building2, Check, Mail, MapPin, Phone, Sparkles, User } from 'lucide-react'
import { errMsg, supabase } from '../../lib/supabase'
import { PAYS } from '../../lib/constants'
import { toast } from '../../components/ui'
import { useSettings } from '../../lib/settings'
import { AuthInput, AuthShell, PasswordInput, SubmitButton, retourSur } from './AuthShell'
import { track } from '../../lib/track'

type Role = 'influenceur' | 'entreprise'
const ROLES: { id: Role; label: string; desc: string; I: typeof Sparkles }[] = [
  { id: 'influenceur', label: 'Créateur', desc: 'Je vends des prestations', I: Sparkles },
  { id: 'entreprise', label: 'Marque', desc: 'Je cherche des créateurs', I: Building2 },
]

export default function Register() {
  const [params] = useSearchParams()
  const nav = useNavigate()
  const st = useSettings()
  const retour = retourSur(params.get('retour'))
  const [role, setRole] = useState<Role>(params.get('role') === 'entreprise' ? 'entreprise' : 'influenceur')
  const [etape, setEtape] = useState<1 | 2>(1)
  const [f, setF] = useState({ nom_complet: '', nom_entreprise: '', email: '', telephone: '', pays: PAYS[0].id, ville: '', password: '' })
  const [cgu, setCgu] = useState(false)
  const [busy, setBusy] = useState(false)
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value })
  const indicatif = PAYS.find((p) => p.id === f.pays)?.code

  const suivant = (e: FormEvent) => {
    e.preventDefault()
    if (f.password.length < 8) return toast.err('Le mot de passe doit contenir au moins 8 caractères')
    setEtape(2)
    track('inscription_etape2', role)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!cgu) return toast.err('Veuillez accepter les conditions générales')
    setBusy(true)
    const { data, error } = await supabase.auth.signUp({
      email: f.email.trim(), password: f.password,
      options: {
        emailRedirectTo: `${location.origin}${retour ?? '/'}`,
        data: { role, nom_complet: f.nom_complet.trim(), nom_entreprise: f.nom_entreprise.trim(), telephone: `${indicatif} ${f.telephone.trim()}`, pays: f.pays, ville: f.ville.trim() },
      },
    })
    setBusy(false)
    if (error) { track('inscription_erreur', error.message); return toast.err(errMsg(error)) }
    track('inscription', role)
    if (!data.session) { toast.ok('Compte créé ! Confirmez votre e-mail pour vous connecter.'); nav(retour ? `/connexion?retour=${encodeURIComponent(retour)}` : '/connexion') }
    else { toast.ok('Bienvenue sur KOLABO 🎉'); nav(retour ?? '/accueil') }
  }

  if (!st.inscriptions_ouvertes) return (
    <AuthShell title="Inscriptions fermées" subtitle="Les nouvelles inscriptions sont temporairement suspendues. Revenez bientôt."
      footer={<>Déjà un compte ? <Link to={retour ? `/connexion?retour=${encodeURIComponent(retour)}` : '/connexion'} className="font-bold text-brand-700">Se connecter</Link></>}>
      <div className="rounded-2xl bg-panel p-4 text-sm text-ink-soft">Nous préparons quelque chose. Suivez-nous pour être prévenu de la réouverture.</div>
    </AuthShell>
  )

  const progression = (
    <div className="mb-6 flex items-center gap-3">
      {[1, 2].map((n) => (
        <div key={n} className="flex flex-1 items-center gap-2">
          <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold transition ${etape > n ? 'bg-emerald-500 text-white' : etape === n ? 'bg-brand-700 text-white shadow-glow' : 'bg-panel text-ink-muted'}`}>{etape > n ? <Check className="h-4 w-4" /> : n}</span>
          <span className={`text-xs font-semibold ${etape >= n ? 'text-ink' : 'text-ink-muted'}`}>{n === 1 ? 'Votre compte' : 'Coordonnées'}</span>
          {n === 1 && <span className={`h-0.5 flex-1 rounded-full ${etape > 1 ? 'bg-emerald-500' : 'bg-line'}`} />}
        </div>
      ))}
    </div>
  )

  return (
    <AuthShell aside={role}
      title={etape === 1 ? 'Créer votre compte' : 'Presque terminé'}
      subtitle={etape === 1 ? 'Gratuit, sans engagement, en moins d\'une minute.' : 'Ces informations restent privées et servent aux paiements.'}
      top={progression}
      footer={<>Déjà inscrit ? <Link to={retour ? `/connexion?retour=${encodeURIComponent(retour)}` : '/connexion'} className="font-bold text-brand-700">Se connecter</Link></>}>
      {etape === 1 ? (
        <form onSubmit={suivant} className="space-y-5">
          <div>
            <p className="mb-2 text-sm font-semibold">Vous êtes</p>
            <div className="grid grid-cols-2 gap-3">
              {ROLES.map(({ id, label, desc, I }) => (
                <button key={id} type="button" onClick={() => setRole(id)} aria-pressed={role === id}
                  className={`relative rounded-2xl border-2 p-3.5 text-left transition ${role === id ? 'border-brand-700 bg-brand-50 dark:bg-brand-900/30' : 'border-line hover:border-ink/20 dark:border-slate-700'}`}>
                  <span className={`flex h-9 w-9 items-center justify-center rounded-xl ${role === id ? 'bg-brand-700 text-white' : 'bg-panel text-ink-soft dark:bg-slate-800'}`}><I className="h-5 w-5" /></span>
                  <span className="mt-2 block font-bold">{label}</span>
                  <span className="block text-xs text-ink-muted">{desc}</span>
                  {role === id && <span className="absolute right-3 top-3 flex h-5 w-5 items-center justify-center rounded-full bg-brand-700 text-white"><Check className="h-3 w-3" /></span>}
                </button>
              ))}
            </div>
          </div>
          {role === 'entreprise' && <AuthInput label="Nom de l'entreprise" icon={Building2} required value={f.nom_entreprise} onChange={set('nom_entreprise')} placeholder="Ex. Jus Bon SARL" autoComplete="organization" />}
          <AuthInput label={role === 'entreprise' ? 'Votre nom (contact)' : 'Nom complet'} icon={User} required value={f.nom_complet} onChange={set('nom_complet')} placeholder="Prénom et nom" autoComplete="name" />
          <AuthInput label="E-mail" icon={Mail} type="email" required value={f.email} onChange={set('email')} placeholder="vous@exemple.com" autoComplete="email" />
          <PasswordInput value={f.password} onChange={(v) => setF({ ...f, password: v })} jauge autoComplete="new-password" />
          <SubmitButton>Continuer</SubmitButton>
        </form>
      ) : (
        <form onSubmit={submit} className="space-y-5">
          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="mb-1.5 block text-sm font-semibold">Pays</span>
              <span className="flex items-center rounded-2xl border border-line bg-panel px-3 focus-within:border-brand-700 focus-within:bg-white focus-within:ring-4 focus-within:ring-brand-700/10 dark:border-slate-700 dark:bg-slate-900">
                <select className="h-12 w-full bg-transparent text-base outline-none md:text-[15px]" value={f.pays} onChange={set('pays')}>{PAYS.map((p) => <option key={p.id}>{p.id}</option>)}</select>
              </span>
            </label>
            <AuthInput label="Ville" icon={MapPin} required value={f.ville} onChange={set('ville')} placeholder="Abidjan" autoComplete="address-level2" />
          </div>
          <label className="block">
            <span className="mb-1.5 block text-sm font-semibold">Téléphone</span>
            <span className="flex items-center gap-2.5 rounded-2xl border border-line bg-panel px-3.5 focus-within:border-brand-700 focus-within:bg-white focus-within:ring-4 focus-within:ring-brand-700/10 dark:border-slate-700 dark:bg-slate-900">
              <Phone className="h-[18px] w-[18px] shrink-0 text-ink-muted" />
              <span className="border-r border-line pr-2.5 text-[15px] font-semibold">{indicatif}</span>
              <input className="h-12 w-full min-w-0 bg-transparent text-base outline-none md:text-[15px]" type="tel" inputMode="tel" required value={f.telephone} onChange={set('telephone')} placeholder="07 00 00 00 00" autoComplete="tel-national" />
            </span>
            <span className="mt-1 block text-xs text-ink-muted">🔒 Jamais affiché publiquement.</span>
          </label>
          <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-line p-3.5 text-sm transition has-[:checked]:border-brand-700 has-[:checked]:bg-brand-50 dark:border-slate-700">
            <input type="checkbox" className="mt-0.5 h-4 w-4 shrink-0 accent-brand-700" checked={cgu} onChange={(e) => setCgu(e.target.checked)} />
            <span>J'accepte les <Link to="/cgu" target="_blank" className="font-semibold text-brand-700 underline">conditions générales</Link>, y compris l'interdiction de payer en dehors de KOLABO.</span>
          </label>
          <SubmitButton busy={busy}>Créer mon compte</SubmitButton>
          <button type="button" onClick={() => setEtape(1)} className="mx-auto flex items-center gap-1 text-sm font-semibold text-ink-muted hover:text-ink"><ArrowLeft className="h-4 w-4" /> Modifier mes informations</button>
        </form>
      )}
    </AuthShell>
  )
}

