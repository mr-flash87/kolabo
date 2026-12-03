import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import Logo from '../../components/Logo'
import { Field, Spinner, toast } from '../../components/ui'

export default function Login() {
  const nav = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [mode, setMode] = useState<'login' | 'reset'>('login')

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    if (mode === 'reset') {
      const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${location.origin}/connexion` })
      setBusy(false)
      return error ? toast.err(error.message) : toast.ok('E-mail de réinitialisation envoyé')
    }
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    setBusy(false)
    if (error) return toast.err(error.message === 'Invalid login credentials' ? 'E-mail ou mot de passe incorrect' : error.message)
    nav('/')
  }

  return (
    <AuthShell title={mode === 'login' ? 'Bon retour 👋' : 'Mot de passe oublié'} subtitle={mode === 'login' ? 'Connectez-vous à votre compte KOLABO' : 'Recevez un lien par e-mail'}>
      <form onSubmit={submit} className="space-y-4">
        <Field label="E-mail"><input className="input" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" /></Field>
        {mode === 'login' && <Field label="Mot de passe"><input className="input" type="password" required value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" /></Field>}
        <button className="btn-primary w-full py-3" disabled={busy}>{busy && <Spinner />} {mode === 'login' ? 'Se connecter' : 'Envoyer le lien'}</button>
      </form>
      <button onClick={() => setMode(mode === 'login' ? 'reset' : 'login')} className="mt-4 text-sm text-brand-700 underline">
        {mode === 'login' ? 'Mot de passe oublié ?' : 'Retour à la connexion'}
      </button>
      <p className="muted mt-6 text-center">Pas encore de compte ? <Link to="/inscription" className="font-semibold text-brand-700">Créer un compte</Link></p>
    </AuthShell>
  )
}

export function AuthShell({ title, subtitle, children }: { title: string; subtitle: string; children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-canvas p-2 md:p-3">
      <div className="panel dot-grid flex min-h-[calc(100vh-1rem)] items-center justify-center px-4 py-10 md:min-h-[calc(100vh-1.5rem)]">
        <div className="w-full max-w-md">
          <Link to="/" className="mb-8 flex justify-center"><Logo size={36} /></Link>
          <div className="rounded-4xl border border-line bg-white p-6 shadow-float dark:border-slate-800 dark:bg-slate-900 md:p-8">
            <h1 className="h1">{title}</h1>
            <p className="muted mb-6 mt-1">{subtitle}</p>
            {children}
          </div>
        </div>
      </div>
    </div>
  )
}
