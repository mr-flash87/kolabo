import { useEffect, useState, type FormEvent } from 'react'
import { ArrowDownToLine, Clock, Wallet } from 'lucide-react'
import { useAuth } from '../../lib/auth'
import { supabase } from '../../lib/supabase'
import { PAYS, operateurLabel } from '../../lib/constants'
import { dateHeure, fcfa } from '../../lib/format'
import type { Wallet as W, Withdrawal } from '../../lib/types'
import { SETTINGS } from '../../lib/settings'
import { Field, MarqueLogo, Modal, PageLoader, Spinner, Tabs, toast } from '../../components/ui'

type Dispo = Record<string, { disponible: boolean; min: number | null; max: number | null }>
type Tx = { id: string; type: string; montant: number; libelle: string; created_at: string }
const WSTAT: Record<string, [string, string]> = {
  en_attente: ['En attente', 'bg-amber-100 text-amber-800'], en_cours: ['En cours', 'bg-sky-100 text-sky-800'],
  paye: ['Payé ✓', 'bg-emerald-100 text-emerald-800'], echoue: ['Échoué', 'bg-red-100 text-red-800'],
}

export default function Gains() {
  const { profile } = useAuth()
  const [w, setW] = useState<W | null>(null)
  const [tx, setTx] = useState<Tx[]>([])
  const [wd, setWd] = useState<Withdrawal[]>([])
  const [tab, setTab] = useState<'tx' | 'wd'>('tx')
  const [open, setOpen] = useState(false)
  const pays = PAYS.find((p) => p.id === profile?.pays) ?? PAYS[0]
  const [f, setF] = useState({ montant: '', operateur: pays.operateurs[0].code, numero: '' })
  const [busy, setBusy] = useState(false)
  // Disponibilité des opérateurs : undefined = vérification en cours, null = inconnue (on laisse choisir)
  const [dispo, setDispo] = useState<Dispo | null | undefined>(undefined)
  const estDispo = (code: string) => !dispo || dispo[code]?.disponible !== false
  const verifierOperateurs = async () => {
    setDispo(undefined)
    const { data, error } = await supabase.functions.invoke('payments', { body: { action: 'payout_operators', country: pays.iso } })
    const ops: Dispo | null = !error && data?.operateurs ? data.operateurs : null
    setDispo(ops)
    // Sélectionne automatiquement un opérateur disponible
    setF((cur) => {
      const ok = (c: string) => !ops || ops[c]?.disponible !== false
      if (ok(cur.operateur)) return cur
      const premier = pays.operateurs.find((o) => ok(o.code))
      return premier ? { ...cur, operateur: premier.code } : cur
    })
  }
  useEffect(() => { if (open) verifierOperateurs() }, [open])
  const choix = dispo?.[f.operateur]
  const aucunDispo = !!dispo && pays.operateurs.every((o) => !estDispo(o.code))
  const montantN = Number(f.montant)
  const horsLimites = !!f.montant && ((choix?.min != null && montantN < choix.min) || (choix?.max != null && montantN > choix.max))

  const load = async () => {
    const [a, b, c] = await Promise.all([
      supabase.from('wallets').select('*').eq('user_id', profile!.id).single(),
      supabase.from('wallet_transactions').select('*').eq('user_id', profile!.id).order('created_at', { ascending: false }).limit(100),
      supabase.from('withdrawals').select('*').eq('user_id', profile!.id).order('created_at', { ascending: false }),
    ])
    setW(a.data as W); setTx((b.data as Tx[]) ?? []); setWd((c.data as Withdrawal[]) ?? [])
  }
  useEffect(() => { load() }, [])

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!estDispo(f.operateur)) return toast.err('Cet opérateur est indisponible pour le moment. Choisis-en un autre.')
    setBusy(true)
    const { error } = await supabase.rpc('request_withdrawal', { p_montant: Number(f.montant), p_operateur: f.operateur, p_numero: `${pays.code}${f.numero.replace(/\D/g, '')}`, p_pays: pays.iso })
    setBusy(false)
    if (error) { if (/indisponible/i.test(error.message)) verifierOperateurs(); return toast.err(error.message) }
    toast.ok('Demande de retrait envoyée'); setOpen(false); setF({ ...f, montant: '' }); setTab('wd'); load()
  }

  if (!w) return <PageLoader />
  return (
    <div className="space-y-5">
      <h1 className="h1 md:hidden">Mes gains</h1>
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="card bg-gradient-to-br from-emerald-600 to-emerald-800 text-white sm:col-span-2">
          <div className="flex items-center gap-2 text-sm text-emerald-100"><Wallet className="h-4 w-4" /> Disponible au retrait</div>
          <p className="mt-1 text-3xl font-extrabold">{fcfa(w.solde_disponible)}</p>
          <button className="btn mt-4 bg-white text-emerald-800 hover:bg-emerald-50" disabled={w.solde_disponible < SETTINGS.retrait_min} onClick={() => setOpen(true)}><ArrowDownToLine className="h-4 w-4" /> Retirer vers Mobile Money</button>
        </div>
        <div className="card">
          <div className="flex items-center gap-2 text-sm text-ink-muted"><Clock className="h-4 w-4" /> En séquestre</div>
          <p className="mt-1 text-2xl font-bold">{fcfa(w.solde_en_attente)}</p>
          <p className="muted mt-2">Libéré après validation de vos prestations.</p>
          <p className="mt-3 text-sm">Total gagné : <b>{fcfa(w.total_gagne)}</b></p>
        </div>
      </div>
      <Tabs value={tab} onChange={setTab} tabs={[{ id: 'tx', label: 'Historique' }, { id: 'wd', label: 'Retraits' }]} />
      {tab === 'tx' ? (
        <div className="card divide-y divide-line p-0 dark:divide-slate-800">
          {tx.length === 0 && <p className="muted p-4">Aucune transaction.</p>}
          {tx.map((t) => (
            <div key={t.id} className="flex items-center justify-between gap-3 p-4">
              <div className="min-w-0"><p className="truncate text-sm font-medium">{t.libelle}</p><p className="text-xs text-ink-muted">{dateHeure(t.created_at)}</p></div>
              <span className={`whitespace-nowrap font-semibold ${t.montant < 0 ? 'text-red-600' : t.type === 'credit_sequestre' ? 'text-slate-500' : 'text-emerald-600'}`}>{t.montant > 0 ? '+' : ''}{fcfa(t.montant)}</span>
            </div>
          ))}
        </div>
      ) : (
        <div className="card divide-y divide-line p-0 dark:divide-slate-800">
          {wd.length === 0 && <p className="muted p-4">Aucun retrait.</p>}
          {wd.map((r) => (
            <div key={r.id} className="flex items-center justify-between gap-3 p-4">
              <div><p className="font-semibold">{fcfa(r.montant)}</p><p className="flex items-center gap-1.5 text-xs text-ink-muted"><MarqueLogo nom={r.operateur} size={16} />{operateurLabel(r.operateur)} · {r.numero} · {dateHeure(r.created_at)}</p>{r.note_admin && <p className="text-xs text-red-600">{r.note_admin}</p>}</div>
              <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${WSTAT[r.statut]?.[1]}`}>{WSTAT[r.statut]?.[0]}</span>
            </div>
          ))}
        </div>
      )}
      <Modal open={open} onClose={() => setOpen(false)} title="Retirer mes gains">
        <form onSubmit={submit} className="space-y-3">
          <Field label="Montant (FCFA)" hint={`Minimum ${fcfa(SETTINGS.retrait_min)} · Disponible ${fcfa(w.solde_disponible)}`}>
            <input className="input" type="number" min={SETTINGS.retrait_min} max={w.solde_disponible} required value={f.montant} onChange={(e) => setF({ ...f, montant: e.target.value })} />
          </Field>
          <button type="button" className="text-sm text-brand-700 underline" onClick={() => setF({ ...f, montant: String(w.solde_disponible) })}>Tout retirer</button>
          <Field label="Opérateur" hint={dispo === undefined ? 'Vérification des opérateurs disponibles…' : choix && (choix.min != null || choix.max != null) ? `Limites ${operateurLabel(f.operateur)} : ${choix.min != null ? `min ${fcfa(choix.min)}` : ''}${choix.min != null && choix.max != null ? ' · ' : ''}${choix.max != null ? `max ${fcfa(choix.max)}` : ''}` : undefined}>
            <div className="grid grid-cols-2 gap-2">
              {pays.operateurs.map((o) => {
                const ok = estDispo(o.code)
                const sel = f.operateur === o.code && ok
                return (
                  <button type="button" key={o.code} disabled={!ok || dispo === undefined} onClick={() => setF({ ...f, operateur: o.code })} aria-pressed={sel}
                    className={`relative flex items-center gap-2.5 rounded-2xl border p-2.5 text-left text-sm font-semibold transition disabled:cursor-not-allowed ${!ok ? 'border-line bg-slate-50 opacity-60 grayscale dark:border-slate-700 dark:bg-slate-800/40' : sel ? 'border-brand-600 bg-brand-50 ring-2 ring-brand-600/20 dark:bg-brand-900/30' : 'border-line hover:border-brand-300 dark:border-slate-700'}`}>
                    <MarqueLogo nom={o.code} size={32} />
                    <span className="min-w-0">
                      <span className="block truncate">{o.label}</span>
                      {dispo === undefined ? <span className="block text-[11px] font-normal text-ink-muted">Vérification…</span>
                        : !ok ? <span className="block text-[11px] font-medium text-red-600">Indisponible pour le moment</span>
                        : dispo ? <span className="block text-[11px] font-medium text-emerald-600">Disponible</span> : null}
                    </span>
                  </button>
                )
              })}
            </div>
            {aucunDispo && <p className="mt-2 rounded-xl bg-amber-50 p-2.5 text-sm text-amber-800 dark:bg-amber-900/30 dark:text-amber-200">Aucun opérateur n’est disponible pour le moment. Réessaie un peu plus tard. <button type="button" className="font-semibold underline" onClick={verifierOperateurs}>Revérifier</button></p>}
            {horsLimites && <p className="mt-2 text-sm text-red-600">Montant hors des limites de {operateurLabel(f.operateur)}.</p>}
          </Field>
          <Field label="Numéro Mobile Money" hint="Le compte doit être à votre nom">
            <div className="flex gap-2"><span className="input w-20 shrink-0 text-center">{pays.code}</span><input className="input" type="tel" required value={f.numero} onChange={(e) => setF({ ...f, numero: e.target.value })} /></div>
          </Field>
          <button className="btn-primary w-full" disabled={busy || dispo === undefined || aucunDispo || !estDispo(f.operateur) || horsLimites}>{busy && <Spinner />} Confirmer le retrait</button>
        </form>
      </Modal>
    </div>
  )
}
