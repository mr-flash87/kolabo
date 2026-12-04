import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertTriangle, Ban, CalendarPlus, CheckCircle2, CreditCard, ExternalLink, MessageSquare, Scale, Search } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { ORDER_STATUTS } from '../../lib/constants'
import { dateFr, dateHeure, fcfa, safeHref } from '../../lib/format'
import type { Order } from '../../lib/types'
import { Empty, Field, Modal, PageLoader, StatusBadge } from '../../components/ui'
import { CsvButton, Pager, Row, Toolbar, ask, rpc } from './shared'
import { UserDetail } from './Users'
import { ConversationViewer } from './Conversations'

type O = Order & { company: { nom_complet: string } | null; influencer: { nom_complet: string } | null }
const SEL = '*, company:profiles!orders_company_id_fkey(nom_complet), influencer:profiles!orders_influencer_id_fkey(nom_complet)'
const SIZE = 30

export default function Orders({ litiges = false }: { litiges?: boolean }) {
  const [statut, setStatut] = useState(litiges ? 'en_litige' : '')
  const [q, setQ] = useState('')
  const [retard, setRetard] = useState(false)
  const [page, setPage] = useState(0)
  const [rows, setRows] = useState<O[] | null>(null)
  const [total, setTotal] = useState(0)
  const [sel, setSel] = useState<string | null>(null)

  const load = async () => {
    let r = supabase.from('orders').select(SEL, { count: 'exact' }).order('updated_at', { ascending: false }).range(page * SIZE, page * SIZE + SIZE - 1)
    if (statut) r = r.eq('statut', statut)
    if (retard) r = r.eq('statut', 'payee').lt('date_limite_livraison', new Date().toISOString())
    if (q.trim()) r = r.or(`reference.ilike.%${q.trim()}%,titre.ilike.%${q.trim()}%`)
    const { data, count } = await r
    setRows((data as O[]) ?? []); setTotal(count ?? 0)
  }
  useEffect(() => { load() }, [statut, retard, page])

  return (
    <div className="space-y-3">
      {!litiges && (
        <Toolbar>
          <form onSubmit={(e) => { e.preventDefault(); setPage(0); load() }} className="flex flex-1 gap-2">
            <div className="relative flex-1"><Search className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
              <input className="input pl-10" placeholder="Référence ou titre…" value={q} onChange={(e) => setQ(e.target.value)} /></div>
            <button className="btn-primary">Chercher</button>
          </form>
          <select className="input sm:w-52" value={statut} onChange={(e) => { setPage(0); setStatut(e.target.value) }}>
            <option value="">Tous les statuts</option>
            {Object.entries(ORDER_STATUTS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
          </select>
          <label className="flex items-center gap-2 text-sm font-semibold"><input type="checkbox" checked={retard} onChange={(e) => { setPage(0); setRetard(e.target.checked) }} /> En retard</label>
          <CsvButton name="commandes" rows={rows?.map((o) => ({ reference: o.reference, titre: o.titre, statut: o.statut, entreprise: o.company?.nom_complet, influenceur: o.influencer?.nom_complet, prix: o.prix_base, paye: o.montant_paye, net_influenceur: o.montant_net_influenceur, commission: o.frais_entreprise + o.commission_influenceur, cree: o.created_at, paye_le: o.paid_at })) ?? null} />
        </Toolbar>
      )}
      {!rows ? <PageLoader /> : rows.length === 0 ? <Empty title={litiges ? 'Aucun litige en cours 🎉' : 'Aucune commande'} /> : (
        <>
          {!litiges && <p className="text-sm font-semibold text-ink-muted">{total} commande(s)</p>}
          <div className="space-y-2">
            {rows.map((o) => {
              const late = o.statut === 'payee' && o.date_limite_livraison && new Date(o.date_limite_livraison) < new Date()
              return (
                <button key={o.id} onClick={() => setSel(o.id)} className="card block w-full text-left hover:shadow-float">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate font-bold">{o.titre}</p>
                      <p className="truncate text-xs text-ink-muted">{o.reference} · {o.company?.nom_complet} → {o.influencer?.nom_complet} · {dateFr(o.created_at)}</p>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1"><StatusBadge statut={o.statut} /><b className="text-sm">{fcfa(o.montant_paye)}</b></div>
                  </div>
                  {late && <p className="mt-2 inline-flex items-center gap-1 text-xs font-bold text-red-600"><AlertTriangle className="h-3.5 w-3.5" /> Délai de livraison dépassé</p>}
                  {o.litige_motif && o.statut === 'en_litige' && <p className="mt-2 rounded-2xl bg-red-50 p-3 text-sm">{o.litige_motif}</p>}
                </button>
              )
            })}
          </div>
          <Pager page={page} setPage={setPage} total={total} size={SIZE} />
        </>
      )}
      <OrderAdmin id={sel} onClose={() => setSel(null)} onChange={load} />
    </div>
  )
}

export function OrderAdmin({ id, onClose, onChange }: { id: string | null; onClose: () => void; onChange?: () => void }) {
  const [o, setO] = useState<O | null>(null)
  const [pays, setPays] = useState<any[]>([])
  const [user, setUser] = useState<string | null>(null)
  const [conv, setConv] = useState<string | null>(null)
  const [split, setSplit] = useState<{ part: string; decision: string } | null>(null)

  const load = async () => {
    if (!id) return
    const [{ data }, { data: p }] = await Promise.all([
      supabase.from('orders').select(SEL).eq('id', id).single(),
      supabase.from('payments').select('*').eq('order_id', id).order('created_at', { ascending: false }),
    ])
    setO(data as O); setPays(p ?? [])
  }
  useEffect(() => { setO(null); setSplit(null); load() }, [id])
  const done = () => { load(); onChange?.() }
  if (!id) return null

  const paid = o && ['payee', 'livree', 'en_litige'].includes(o.statut)
  const open = o && !['validee', 'remboursee', 'annulee', 'refusee'].includes(o.statut)

  const markPaid = async () => {
    const ref = prompt('Référence du paiement vérifié (AfriPay ou autre). Laissez vide pour une référence automatique :')
    if (ref === null) return
    if ((await rpc('admin_mark_paid', { p_order_id: id, p_reference: ref }, 'Paiement confirmé, fonds en séquestre')).ok) done()
  }
  const validate = async () => {
    if (!confirm(`Valider la commande et libérer ${fcfa(o!.montant_net_influenceur)} à l'influenceur ?`)) return
    if ((await rpc('admin_force_validate', { p_order_id: id, p_motif: null }, 'Commande validée, fonds libérés')).ok) done()
  }
  const cancel = async () => {
    const motif = ask(paid ? `Annuler et rembourser ${fcfa(o!.montant_paye)} à l'entreprise ? Motif (visible dans la discussion) :` : 'Motif de l\'annulation (visible dans la discussion) :')
    if (!motif) return
    if ((await rpc('admin_cancel_order', { p_order_id: id, p_motif: motif }, paid ? 'Commande annulée : remboursement à effectuer' : 'Commande annulée')).ok) done()
  }
  const extend = async () => {
    const j = prompt('Prolonger le délai de livraison de combien de jours ?', '3'); if (!j) return
    if ((await rpc('admin_extend_deadline', { p_order_id: id, p_jours: Number(j) }, 'Délai prolongé')).ok) done()
  }
  const resolve = async () => {
    if (!split) return
    if ((await rpc('admin_resolve_dispute', { p_order_id: id, p_part_influenceur: Number(split.part), p_decision: split.decision }, 'Décision appliquée')).ok) { setSplit(null); done() }
  }

  return (
    <>
      <Modal open={!!id && !user && !conv} onClose={onClose} title={o ? `Commande ${o.reference}` : 'Commande'} wide>
        {!o ? <PageLoader /> : (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2"><StatusBadge statut={o.statut} /><p className="font-bold">{o.titre}</p></div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-3xl bg-panel p-4">
                <Row k="Entreprise" v={<button className="text-brand-700" onClick={() => setUser(o.company_id)}>{o.company?.nom_complet}</button>} />
                <Row k="Influenceur" v={<button className="text-brand-700" onClick={() => setUser(o.influencer_id)}>{o.influencer?.nom_complet}</button>} />
                <Row k="Créée le" v={dateHeure(o.created_at)} />
                <Row k="Payée le" v={dateHeure(o.paid_at)} />
                <Row k="Livraison avant" v={dateHeure(o.date_limite_livraison)} />
                <Row k="Livrée le" v={dateHeure(o.delivered_at)} />
                <Row k="Clôturée le" v={dateHeure(o.validated_at)} />
              </div>
              <div className="rounded-3xl bg-panel p-4">
                <Row k="Prix de base" v={fcfa(o.prix_base)} />
                <Row k="Frais entreprise" v={fcfa(o.frais_entreprise)} />
                <Row k="Total payé" v={fcfa(o.montant_paye)} />
                <Row k="Commission influenceur" v={fcfa(o.commission_influenceur)} />
                <Row k="Net influenceur" v={fcfa(o.montant_net_influenceur)} />
                <Row k="Gain KOLABO" v={<span className="text-brand-700">{fcfa(o.frais_entreprise + o.commission_influenceur)}</span>} />
              </div>
            </div>
            {o.description && <p className="whitespace-pre-line rounded-3xl bg-panel p-4 text-sm">{o.description}</p>}
            {o.litige_motif && <div className="rounded-3xl bg-red-50 p-4 text-sm"><p className="font-bold text-red-700">Motif du litige</p><p className="whitespace-pre-line">{o.litige_motif}</p></div>}
            {o.litige_decision && <div className="rounded-3xl bg-panel p-4 text-sm"><p className="font-bold">Décision KOLABO</p><p className="whitespace-pre-line">{o.litige_decision}</p></div>}
            {(o.preuve_lien || o.preuve_images.length > 0) && (
              <div className="rounded-3xl bg-panel p-4 text-sm">
                <p className="font-bold">Preuves de livraison</p>
                {o.preuve_lien && <a href={safeHref(o.preuve_lien)} target="_blank" className="break-all text-brand-700">{o.preuve_lien}</a>}
                {o.commentaire_livraison && <p className="mt-1">{o.commentaire_livraison}</p>}
                <div className="mt-2 flex gap-2 overflow-x-auto">{o.preuve_images.map((u) => <a key={u} href={safeHref(u)} target="_blank"><img src={u} className="h-28 w-20 shrink-0 rounded-xl object-cover" /></a>)}</div>
              </div>
            )}
            {pays.length > 0 && (
              <div className="rounded-3xl bg-panel p-4 text-sm">
                <p className="mb-1 font-bold">Paiements</p>
                {pays.map((p) => <Row key={p.id} k={`${p.provider} · ${p.provider_reference ?? '—'}`} v={`${fcfa(p.montant)} · ${p.statut}`} />)}
              </div>
            )}

            <div className="flex flex-wrap gap-2 border-t border-line pt-4">
              {o.conversation_id && <button className="btn-ghost" onClick={() => setConv(o.conversation_id)}><MessageSquare className="h-4 w-4" /> Discussion</button>}
              <Link to={`/commandes/${o.id}`} target="_blank" className="btn-ghost"><ExternalLink className="h-4 w-4" /> Page commande</Link>
              {['proposee', 'en_attente_paiement'].includes(o.statut) && <button className="btn-ghost" onClick={markPaid}><CreditCard className="h-4 w-4" /> Confirmer le paiement</button>}
              {paid && <button className="btn-primary" onClick={validate}><CheckCircle2 className="h-4 w-4" /> Valider & libérer</button>}
              {paid && <button className="btn-ghost" onClick={() => setSplit({ part: String(Math.round(o.montant_net_influenceur / 2)), decision: '' })}><Scale className="h-4 w-4" /> Trancher (partage)</button>}
              {['payee', 'en_litige'].includes(o.statut) && <button className="btn-ghost" onClick={extend}><CalendarPlus className="h-4 w-4" /> Prolonger le délai</button>}
              {open && <button className="btn-ghost text-red-600" onClick={cancel}><Ban className="h-4 w-4" /> {paid ? 'Annuler & rembourser' : 'Annuler'}</button>}
            </div>

            {split && (
              <div className="space-y-3 rounded-3xl border border-line p-4">
                <p className="font-bold">Trancher : répartition des fonds</p>
                <div className="grid grid-cols-3 gap-2">
                  <button className="btn-ghost py-2 text-xs" onClick={() => setSplit({ ...split, part: String(o.montant_net_influenceur) })}>100 % influenceur</button>
                  <button className="btn-ghost py-2 text-xs" onClick={() => setSplit({ ...split, part: String(Math.round(o.montant_net_influenceur / 2)) })}>50 / 50</button>
                  <button className="btn-ghost py-2 text-xs" onClick={() => setSplit({ ...split, part: '0' })}>Tout rembourser</button>
                </div>
                <Field label="Montant libéré à l'influenceur (FCFA)" hint={`Max ${fcfa(o.montant_net_influenceur)}. Le reste est à rembourser à l'entreprise.`}>
                  <input className="input" type="number" min={0} max={o.montant_net_influenceur} value={split.part} onChange={(e) => setSplit({ ...split, part: e.target.value })} />
                </Field>
                <Field label="Décision (visible par les deux parties)"><textarea className="input" value={split.decision} onChange={(e) => setSplit({ ...split, decision: e.target.value })} /></Field>
                <div className="flex gap-2"><button className="btn-primary" disabled={!split.decision.trim()} onClick={resolve}>Appliquer</button><button className="btn-ghost" onClick={() => setSplit(null)}>Annuler</button></div>
              </div>
            )}
          </div>
        )}
      </Modal>
      <UserDetail id={user} onClose={() => setUser(null)} />
      <ConversationViewer id={conv} onClose={() => setConv(null)} />
    </>
  )
}
