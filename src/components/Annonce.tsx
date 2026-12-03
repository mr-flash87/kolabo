import { AlertTriangle, CheckCircle2, Info, Wrench } from 'lucide-react'
import { useSettings } from '../lib/settings'
import { useAuth } from '../lib/auth'
import Logo from './Logo'

const STYLES = {
  info: 'border-brand-200 bg-brand-50 text-brand-800',
  alerte: 'border-amber-200 bg-amber-50 text-amber-800',
  succes: 'border-emerald-200 bg-emerald-50 text-emerald-800',
}

/** Bandeau d'annonce défini par l'admin (Réglages). */
export function AnnonceBar({ className = '' }: { className?: string }) {
  const s = useSettings()
  if (!s.annonce) return null
  const Icon = s.annonce_type === 'alerte' ? AlertTriangle : s.annonce_type === 'succes' ? CheckCircle2 : Info
  return (
    <div className={`flex items-start gap-2 rounded-2xl border px-4 py-3 text-sm font-semibold ${STYLES[s.annonce_type] ?? STYLES.info} ${className}`}>
      <Icon className="mt-0.5 h-4 w-4 shrink-0" /><p className="whitespace-pre-line">{s.annonce}</p>
    </div>
  )
}

/** Écran de maintenance : bloque tout le monde sauf l'admin. */
export function MaintenanceGate({ children }: { children: React.ReactNode }) {
  const s = useSettings()
  const { profile } = useAuth()
  const path = typeof location !== 'undefined' ? location.pathname : ''
  if (!s.maintenance || profile?.role === 'admin' || path === '/connexion') return <>{children}</>
  return (
    <div className="flex min-h-screen items-center justify-center bg-canvas p-4">
      <div className="card max-w-md space-y-4 p-8 text-center">
        <div className="flex justify-center"><Logo /></div>
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-100 text-amber-700"><Wrench className="h-7 w-7" /></div>
        <h1 className="text-2xl font-extrabold">Maintenance en cours</h1>
        <p className="muted">{s.annonce || 'KOLABO revient très vite. Merci de votre patience.'}</p>
        <a href="/connexion" className="text-xs font-semibold text-ink-muted underline">Accès administrateur</a>
      </div>
    </div>
  )
}
