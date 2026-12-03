import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { operateurLabel } from '../../lib/constants'
import { dateHeure, fcfa } from '../../lib/format'
import type { Withdrawal } from '../../lib/types'
import { Empty, PageLoader, Tabs, toast } from '../../components/ui'
import { CsvButton, Pager, Toolbar, rpc } from './shared'
import { OrderAdmin } from './Orders'
import { UserDetail } from './Users'

const SIZE = 40

export function Paiements() {
  const [tab, setTab] = useState<'paiements' | 'registre'>('paiements')
  return (
    <div className="space-y-3">
      <Tabs value={tab} onChange={setTab} tabs={[{ id: 'paiements', label: 'Paiements entreprises' }, { id: 'registre', label: 'Registre des mouvements' }]} />
      {tab === 'paiements' ? <PaymentsList /> : <Ledger />}
    </div>
  )
}

function PaymentsList() {
  const [statut, setStatut] = useState('')
  const [page, setPage] = useState(0)
  const [rows, setRows] = useState<any[] | null>(null)
  const [total, setTotal] = useState(0)
  const [sel, setSel] = useState<string | null>(null)
  useEffect(() => {
    let r = supabase.from('payments').select('*, orders(reference, titre)', { count: 'exact' }).order('created_at', { ascending: false }).range(page * SIZE, page * SIZE + SIZE - 1)
    if (statut) r = r.eq('statut', statut)
    r.then(({ data, count }) => { setRows(data ?? []); setTotal(count ?? 0) })
  }, [statut, page])
  return (
    <>
      <Toolbar>
        <select className="input sm:w-56" value={statut} onChange={(e) => { setPage(0); setStatut(e.target.value) }}>
          <option value="">Tous les paiements</option><option value="reussi">Réussis</option><option value="initie">Initiés (non payés)</option>
          <option value="echoue">Échoués</option><option value="a_rembourser">À rembourser</option>
        </select>
        <CsvButton name="paiements" rows={rows?.map((p) => ({ date: p.created_at, commande: p.orders?.reference, fournisseur: p.provider, reference: p.provider_reference, montant: p.montant, statut: p.statut })) ?? null} />
      </Toolbar>
      {!rows ? <PageLoader /> : rows.length === 0 ? <Empty title="Aucun paiement" /> : (
        <>
          <div className="card divide-y divide-line p-0">
            {rows.map((p) => (
              <button key={p.id} onClick={() => setSel(p.order_id)} className="flex w-full items-center justify-between gap-3 p-3 text-left hover:bg-panel">
                <div className="min-w-0"><p className="truncate font-semibold">{p.orders?.titre ?? '—'}</p><p className="truncate text-xs text-ink-muted">{p.orders?.reference} · {p.provider} · {p.provider_reference ?? '—'} · {dateHeure(p.created_at)}</p></div>
                <div className="text-right"><p className="font-bold">{fcfa(p.montant)}</p><p className={`text-xs font-bold ${p.statut === 'reussi' ? 'text-emerald-700' : p.statut === 'a_rembourser' ? 'text-red-600' : 'text-ink-muted'}`}>{p.statut}</p></div>
              </button>
            ))}
          </div>
          <Pager page={page} setPage={setPage} total={total} size={SIZE} />
        </>
      )}
      <OrderAdmin id={sel} onClose={() => setSel(null)} />
    </>
  )
}

const TYPES: Record<string, string> = {
  credit_sequestre: 'Séquestre', liberation: 'Libération', retrait: 'Retrait', retrait_annule: 'Retrait annulé', remboursement: 'Remboursement',
  commission: 'Commission', ajustement_admin: 'Ajustement admin', sequestre_annule: 'Séquestre annulé',
}

function Ledger() {
  const [type, setType] = useState('')
  const [page, setPage] = useState(0)
  const [rows, setRows] = useState<any[] | null>(null)
  const [total, setTotal] = useState(0)
  const [user, setUser] = useState<string | null>(null)
  useEffect(() => {
    let r = supabase.from('wallet_transactions').select('*, profiles(nom_complet)', { count: 'exact' }).order('created_at', { ascending: false }).range(page * SIZE, page * SIZE + SIZE - 1)
    if (type) r = r.eq('type', type)
    r.then(({ data, count }) => { setRows(data ?? []); setTotal(count ?? 0) })
  }, [type, page])
  return (
    <>
      <Toolbar>
        <select className="input sm:w-56" value={type} onChange={(e) => { setPage(0); setType(e.target.value) }}>
          <option value="">Tous les mouvements</option>{Object.entries(TYPES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <CsvButton name="registre" rows={rows?.map((t) => ({ date: t.created_at, type: t.type, utilisateur: t.profiles?.nom_complet ?? 'KOLABO', montant: t.montant, libelle: t.libelle })) ?? null} />
      </Toolbar>
      {!rows ? <PageLoader /> : rows.length === 0 ? <Empty title="Aucun mouvement" /> : (
        <>
          <div className="card divide-y divide-line p-0">
            {rows.map((t) => (
              <div key={t.id} className="flex items-center justify-between gap-3 p-3 text-sm">
                <div className="min-w-0">
                  <p className="truncate font-semibold">{t.libelle}</p>
                  <p className="text-xs text-ink-muted">{TYPES[t.type] ?? t.type} · {t.user_id ? <button className="text-brand-700" onClick={() => setUser(t.user_id)}>{t.profiles?.nom_complet}</button> : 'KOLABO'} · {dateHeure(t.created_at)}</p>
                </div>
                <b className={t.montant < 0 ? 'text-red-600' : 'text-emerald-700'}>{t.montant > 0 ? '+' : ''}{fcfa(t.montant)}</b>
              </div>
            ))}
          </div>
          <Pager page={page} setPage={setPage} total={total} size={SIZE} />
        </>
      )}
      <UserDetail id={user} onClose={() => setUser(null)} />
    </>
  )
}

export function Retraits() {
  const [rows, setRows] = useState<(Withdrawal & { profiles: { nom_complet: string } })[] | null>(null)
  const [filtre, setFiltre] = useState<'actifs' | 'paye' | 'echoue' | 'tous'>('actifs')
  const [user, setUser] = useState<string | null>(null)
  const load = () => {
    let q = supabase.from('withdrawals').select('*, profiles(nom_complet)').order('created_at', { ascending: false }).limit(300)
    if (filtre === 'actifs') q = q.in('statut', ['en_attente', 'en_cours'])
    else if (filtre !== 'tous') q = q.eq('statut', filtre)
    q.then(({ data }) => setRows(data as any))
  }
  useEffect(() => { load() }, [filtre])
  const payout = async (w: Withdrawal) => {
    if (!confirm(`Envoyer ${fcfa(w.montant)} vers ${operateurLabel(w.operateur)} ${w.numero} via AfriPay ?`)) return
    const { data, error } = await supabase.functions.invoke('payments', { body: { action: 'create_payout', withdrawal_id: w.id } })
    if (error || data?.error) return toast.err(data?.error ?? error?.message)
    toast.ok(`Statut : ${data.statut}`); load()
  }
  const manual = async (w: Withdrawal, statut: 'paye' | 'echoue' | 'en_cours') => {
    const ref = statut === 'paye' ? prompt('Référence de la transaction (optionnel) :') : null
    const note = statut === 'echoue' ? prompt('Motif (visible par l\'influenceur). Le montant sera recrédité :') : null
    if (statut === 'echoue' && note === null) return
    if ((await rpc('set_withdrawal_status', { p_id: w.id, p_statut: statut, p_reference: ref, p_note: note }, 'Retrait mis à jour')).ok) load()
  }
  const total = rows?.reduce((s, w) => s + (['en_attente', 'en_cours'].includes(w.statut) ? w.montant : 0), 0) ?? 0
  return (
    <div className="space-y-3">
      <Toolbar>
        <select className="input sm:w-48" value={filtre} onChange={(e) => setFiltre(e.target.value as any)}>
          <option value="actifs">À traiter</option><option value="paye">Payés</option><option value="echoue">Échoués</option><option value="tous">Tous</option>
        </select>
        <CsvButton name="retraits" rows={rows?.map((w) => ({ date: w.created_at, influenceur: w.profiles.nom_complet, montant: w.montant, operateur: w.operateur, numero: w.numero, pays: w.pays, statut: w.statut, reference: w.reference_provider })) ?? null} />
        {total > 0 && <p className="text-sm font-bold">À verser : {fcfa(total)}</p>}
      </Toolbar>
      {!rows ? <PageLoader /> : rows.length === 0 ? <Empty title="Aucun retrait" /> : rows.map((w) => (
        <div key={w.id} className="card flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="min-w-0 flex-1">
            <p className="font-bold">{fcfa(w.montant)} · <button className="text-brand-700" onClick={() => setUser(w.user_id)}>{w.profiles.nom_complet}</button></p>
            <p className="muted">{operateurLabel(w.operateur)} · {w.numero} · {w.pays} · {dateHeure(w.created_at)}</p>
            <p className="text-xs font-bold uppercase text-ink-muted">{w.statut.replace('_', ' ')}{w.reference_provider ? ` · ${w.reference_provider}` : ''}{w.note_admin ? ` · ${w.note_admin}` : ''}</p>
          </div>
          {['en_attente', 'en_cours'].includes(w.statut) && (
            <div className="flex flex-wrap gap-2">
              {w.statut === 'en_attente' && <button className="btn-primary" onClick={() => payout(w)}>Payer via AfriPay</button>}
              {w.statut === 'en_attente' && <button className="btn-ghost" onClick={() => manual(w, 'en_cours')}>En cours</button>}
              <button className="btn-ghost" onClick={() => manual(w, 'paye')}>Marquer payé</button>
              <button className="btn-ghost text-red-600" onClick={() => manual(w, 'echoue')}>Échec</button>
            </div>
          )}
        </div>
      ))}
      <UserDetail id={user} onClose={() => setUser(null)} />
    </div>
  )
}
