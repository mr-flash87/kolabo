import { type ReactNode } from 'react'
import { Download } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { toast } from '../../components/ui'

/** Appelle une fonction admin, affiche l'erreur ou le message de succès. */
export async function rpc(fn: string, args: Record<string, unknown>, ok?: string) {
  const { data, error } = await supabase.rpc(fn, args)
  if (error) { toast.err(error.message); return { ok: false as const, data: null } }
  if (ok) toast.ok(ok)
  return { ok: true as const, data }
}

/** Demande un texte obligatoire (motif). Renvoie null si annulé. */
export function ask(question: string, def = ''): string | null {
  const r = prompt(question, def)
  if (r === null) return null
  if (!r.trim()) { toast.err('Ce champ est obligatoire'); return null }
  return r.trim()
}

/** Export CSV (séparateur ; pour Excel FR). */
export function exportCsv(name: string, rows: Record<string, unknown>[]) {
  if (!rows.length) return toast.err('Rien à exporter')
  const cols = Object.keys(rows[0])
  const esc = (v: unknown) => {
    const s = v === null || v === undefined ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v)
    return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }
  const csv = '﻿' + [cols.join(';'), ...rows.map((r) => cols.map((c) => esc(r[c])).join(';'))].join('\n')
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
  a.download = `kolabo-${name}-${new Date().toISOString().slice(0, 10)}.csv`
  a.click()
  URL.revokeObjectURL(a.href)
}

export function CsvButton({ name, rows }: { name: string; rows: Record<string, unknown>[] | null }) {
  return <button className="btn-ghost" onClick={() => exportCsv(name, rows ?? [])}><Download className="h-4 w-4" /> CSV</button>
}

export function Stat({ label, value, sub, tone }: { label: string; value: ReactNode; sub?: ReactNode; tone?: 'brand' | 'ink' | 'warn' }) {
  const cls = tone === 'brand' ? 'bg-brand-700 text-white border-transparent' : tone === 'ink' ? 'bg-ink text-white border-transparent' : tone === 'warn' ? 'border-amber-300 bg-amber-50' : ''
  return (
    <div className={`card ${cls}`}>
      <p className={`text-sm font-medium ${tone === 'brand' || tone === 'ink' ? 'text-white/70' : 'text-ink-muted'}`}>{label}</p>
      <p className="mt-1 text-xl font-extrabold">{value}</p>
      {sub && <p className={`mt-0.5 text-xs ${tone === 'brand' || tone === 'ink' ? 'text-white/70' : 'text-ink-muted'}`}>{sub}</p>}
    </div>
  )
}

export function Row({ k, v }: { k: string; v: ReactNode }) {
  return <div className="flex justify-between gap-3 py-1.5 text-sm"><span className="text-ink-muted">{k}</span><span className="text-right font-semibold">{v ?? '—'}</span></div>
}

export function Toolbar({ children }: { children: ReactNode }) {
  return <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">{children}</div>
}

export function Pager({ page, setPage, total, size }: { page: number; setPage: (n: number) => void; total: number; size: number }) {
  const pages = Math.max(1, Math.ceil(total / size))
  if (pages <= 1) return null
  return (
    <div className="flex items-center justify-center gap-2 pt-2">
      <button className="btn-ghost py-1.5" disabled={page === 0} onClick={() => setPage(page - 1)}>Précédent</button>
      <span className="text-sm font-semibold text-ink-muted">{page + 1} / {pages}</span>
      <button className="btn-ghost py-1.5" disabled={page >= pages - 1} onClick={() => setPage(page + 1)}>Suivant</button>
    </div>
  )
}

export const ACTION_LABELS: Record<string, string> = {
  utilisateur_suspendu: 'Utilisateur suspendu', utilisateur_reactive: 'Utilisateur réactivé', role_modifie: 'Rôle modifié',
  badge_attribue: 'Badge vérifié attribué', badge_retire: 'Badge vérifié retiré', profil_modifie: 'Profil modifié',
  wallet_ajuste: 'Wallet ajusté', commande_annulee: 'Commande annulée', commande_validee: 'Commande validée',
  paiement_confirme_manuellement: 'Paiement confirmé manuellement', delai_prolonge: 'Délai prolongé', litige_tranche: 'Litige tranché',
  retrait_paye: 'Retrait payé', retrait_echoue: 'Retrait échoué', retrait_en_cours: 'Retrait en cours',
  capture_validee: 'Capture validée', capture_refusee: 'Capture refusée', avis_supprime: 'Avis supprimé',
  campagne_ouverte: 'Campagne rouverte', campagne_fermee: 'Campagne fermée', campagne_supprimee: 'Campagne supprimée',
  prestation_activee: 'Prestation activée', prestation_desactivee: 'Prestation désactivée',
  message_envoye: 'Message KOLABO envoyé', notification_envoyee: 'Notification envoyée', reglages_modifies: 'Réglages modifiés',
}
