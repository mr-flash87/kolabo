import { useEffect, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { BadgeCheck, Loader2, Star, X } from 'lucide-react'
import { ORDER_STATUTS, plateformeColor, plateformeLabel } from '../lib/constants'

export const Spinner = ({ className = '' }: { className?: string }) => <Loader2 className={`h-5 w-5 animate-spin ${className}`} />

export const PageLoader = () => (
  <div className="flex min-h-[50vh] items-center justify-center text-brand-700"><Spinner className="h-8 w-8" /></div>
)

export function Empty({ icon, title, text, action }: { icon?: ReactNode; title: string; text?: string; action?: ReactNode }) {
  return (
    <div className="card flex flex-col items-center py-10 text-center">
      {icon && <div className="mb-3 text-brand-600">{icon}</div>}
      <p className="font-semibold">{title}</p>
      {text && <p className="muted mt-1 max-w-sm">{text}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}

export function Avatar({ url, name, size = 40 }: { url?: string | null; name?: string | null; size?: number }) {
  const initials = (name || '?').split(' ').map((p) => p[0]).slice(0, 2).join('').toUpperCase()
  return url ? (
    <img src={url} alt={name || ''} style={{ width: size, height: size }} className="shrink-0 rounded-full object-cover ring-2 ring-white dark:ring-slate-900" />
  ) : (
    <div style={{ width: size, height: size, fontSize: size / 2.6 }} className="flex shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-brand-400 to-brand-800 font-bold text-white">{initials}</div>
  )
}

export const Verified = () => <BadgeCheck className="inline h-5 w-5 fill-brand-700 text-white" aria-label="Vérifié" />

export function Stars({ value, count }: { value: number; count?: number }) {
  return (
    <span className="inline-flex items-center gap-1 text-sm">
      <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
      <span className="font-semibold">{Number(value || 0).toFixed(1).replace('.', ',')}</span>
      {count !== undefined && <span className="text-ink-muted">({count})</span>}
    </span>
  )
}

export function StatusBadge({ statut }: { statut: string }) {
  const s = ORDER_STATUTS[statut] ?? { label: statut, cls: 'bg-slate-100' }
  return <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${s.cls}`}>{s.label}</span>
}

export function PlatformPill({ id }: { id: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-line px-2.5 py-1 text-xs font-medium dark:border-slate-700">
      <span className="h-2 w-2 rounded-full" style={{ background: plateformeColor(id) }} />
      {plateformeLabel(id)}
    </span>
  )
}

export function Modal({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title: string; children: ReactNode; wide?: boolean }) {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])
  if (!open) return null
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/40 backdrop-blur-sm sm:items-center" onClick={onClose}>
      <div className={`max-h-[90vh] w-full overflow-y-auto rounded-t-4xl bg-white p-5 shadow-float dark:bg-slate-900 sm:p-6 ${wide ? 'sm:max-w-3xl' : 'sm:max-w-lg'} sm:rounded-4xl` } onClick={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-bold">{title}</h2>
          <button onClick={onClose} className="rounded-full p-1 hover:bg-panel dark:hover:bg-slate-800" aria-label="Fermer"><X className="h-5 w-5" /></button>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  )
}

// ---------- Toasts ----------
type T = { id: number; text: string; kind: 'ok' | 'err' }
let push: (t: Omit<T, 'id'>) => void = () => {}
export const toast = { ok: (text: string) => push({ text, kind: 'ok' }), err: (text: string) => push({ text, kind: 'err' }) }
export function Toaster() {
  const [items, setItems] = useState<T[]>([])
  useEffect(() => {
    push = (t) => {
      const id = Date.now() + Math.random()
      setItems((s) => [...s, { ...t, id }])
      setTimeout(() => setItems((s) => s.filter((x) => x.id !== id)), 4000)
    }
  }, [])
  return (
    <div className="pointer-events-none fixed inset-x-0 top-3 z-[60] flex flex-col items-center gap-2 px-4">
      {items.map((t) => (
        <div key={t.id} className={`pointer-events-auto max-w-md rounded-xl px-4 py-3 text-sm font-medium text-white shadow-lg ${t.kind === 'ok' ? 'bg-emerald-600' : 'bg-red-600'}`}>{t.text}</div>
      ))}
    </div>
  )
}

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="block">
      <span className="label">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-ink-muted">{hint}</span>}
    </label>
  )
}

export function Tabs<T extends string>({ value, onChange, tabs }: { value: T; onChange: (v: T) => void; tabs: { id: T; label: string; count?: number }[] }) {
  return (
    <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
      {tabs.map((t) => (
        <button key={t.id} onClick={() => onChange(t.id)}
          className={`whitespace-nowrap rounded-full px-4 py-2 text-sm font-bold transition ${value === t.id ? 'bg-ink text-white dark:bg-white dark:text-ink' : 'bg-white text-ink-soft ring-1 ring-line hover:bg-panel dark:bg-slate-900 dark:text-slate-300 dark:ring-slate-700'}`}>
          {t.label}{t.count ? <span className="ml-1.5 rounded-full bg-accent-500 px-1.5 text-xs text-white">{t.count}</span> : null}
        </button>
      ))}
    </div>
  )
}
