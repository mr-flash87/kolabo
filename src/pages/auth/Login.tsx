import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowLeft, CheckCircle2, Mail } from 'lucide-react'
import { errMsg, supabase } from '../../lib/supabase'
import { toast } from '../../components/ui'
import { AuthInput, AuthShell, PasswordInput, SubmitButton, retourSur } from './AuthShell'
import { track } from '../../lib/track'

export { AuthShell } from './AuthShell'

type Mode = 'login' | 'reset' | 'envoye' | 'nouveau'

export default function Login() {
  const nav = useNavigate()
  const [params] = useSearchParams()
  const retour = retourSur(params.get('retour'))
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [mode, setMode] = useState<Mode>(() => (location.hash.includes('type=recovery') ? 'nouveau' : 'login'))

  // Arrivée depuis le lien « mot de passe oublié » reçu par e-mail
  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((ev) => { if (ev === 'PASSWORD_RECOVERY') setMode('nouveau') })
    return () => data.subscription.unsubscribe()
  }, [])

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    try {
      if (mode === 'reset') {
        const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${location.origin}/connexion` })
        if (error) throw error
        setMode('envoye')
      } else if (mode === 'nouveau') {
        if (password.length < 8) throw new Error('8 caractères minimum')
        const { error } = await supabase.auth.updateUser({ password })
        if (error) throw error
        toast.ok('Mot de passe modifié ✅')
        nav('/accueil')
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
        if (error) throw error
        track('connexion')
        nav(retour ?? '/')
      }
    } catch (err) { toast.err(errMsg(err)) }
    setBusy(false)
  }

  if (mode === 'envoye') return (
    <AuthShell title="Vérifiez vos e-mails" subtitle={`Un lien pour choisir un nouveau mot de passe a été envoyé à ${email}.`}
      top={<div className="mb-6 flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600"><CheckCircle2 className="h-7 w-7" /></div>}
      footer={<button onClick={() => setMode('login')} className="inline-flex items-center gap-1 font-bold text-brand-700"><ArrowLeft className="h-4 w-4" /> Retour à la connexion</button>}>
      <div className="rounded-2xl bg-panel p-4 text-sm text-ink-soft">Rien reçu après quelques minutes ? Regardez dans les <b>spams</b> ou <button onClick={() => setMode('reset')} className="font-bold text-brand-700">renvoyez le lien</button>.</div>
    </AuthShell>
  )

  if (mode === 'nouveau') return (
    <AuthShell title="Nouveau mot de passe" subtitle="Choisissez un mot de passe que vous n'utilisez pas ailleurs.">
      <form onSubmit={submit} className="space-y-5">
        <PasswordInput label="Nouveau mot de passe" value={password} onChange={setPassword} jauge autoComplete="new-password" />
        <SubmitButton busy={busy}>Enregistrer et continuer</SubmitButton>
      </form>
    </AuthShell>
  )

  if (mode === 'reset') return (
    <AuthShell title="Mot de passe oublié ?" subtitle="Entrez votre e-mail, on vous envoie un lien pour le réinitialiser."
      footer={<button onClick={() => setMode('login')} className="inline-flex items-center gap-1 font-bold text-brand-700"><ArrowLeft className="h-4 w-4" /> Retour à la connexion</button>}>
      <form onSubmit={submit} className="space-y-5">
        <AuthInput label="E-mail" icon={Mail} type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" placeholder="vous@exemple.com" />
        <SubmitButton busy={busy}>Envoyer le lien</SubmitButton>
      </form>
    </AuthShell>
  )

  return (
    <AuthShell title="Bon retour 👋" subtitle="Connectez-vous pour retrouver vos collaborations."
>
      <form onSubmit={submit} className="space-y-5">
        <AuthInput label="E-mail" icon={Mail} type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" placeholder="vous@exemple.com" />
        <PasswordInput value={password} onChange={setPassword} autoComplete="current-password"
          right={<button type="button" onClick={() => setMode('reset')} className="text-sm font-semibold text-brand-700">Oublié ?</button>} />
        <SubmitButton busy={busy}>Se connecter</SubmitButton>
      </form>
      <div className="mt-7 flex items-center gap-3 text-xs font-semibold uppercase tracking-wider text-ink-muted"><span className="h-px flex-1 bg-line" />Nouveau sur KOLABO ?<span className="h-px flex-1 bg-line" /></div>
      <div className="mt-4 grid grid-cols-2 gap-3">
        <Link to="/inscription?role=influenceur" className="rounded-2xl border border-line p-3 text-center text-sm transition hover:border-brand-700 hover:bg-brand-50"><span className="block text-lg">✨</span><span className="font-bold">Je suis créateur</span></Link>
        <Link to={`/inscription?role=entreprise${retour ? `&retour=${encodeURIComponent(retour)}` : ''}`} className="rounded-2xl border border-line p-3 text-center text-sm transition hover:border-brand-700 hover:bg-brand-50"><span className="block text-lg">🏢</span><span className="font-bold">Je suis une marque</span></Link>
      </div>
    </AuthShell>
  )
}
