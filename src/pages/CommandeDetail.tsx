import { useEffect, useState, type FormEvent } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { AlertTriangle, ArrowLeft, Check, ExternalLink, ImagePlus, MessageCircle, Star, X } from 'lucide-react'
import { useAuth } from '../lib/auth'
import { errMsg, supabase, uploadImage } from '../lib/supabase'
import { dateHeure, fcfa, safeHref, normUrl } from '../lib/format'
import { payOrder } from '../lib/pay'
import type { Order } from '../lib/types'
import { SETTINGS } from '../lib/settings'
import { Empty, Field, Modal, PageLoader, Spinner, StatusBadge, toast } from '../components/ui'

const ETAPES = [
  { k: 'created_at', label: 'Offre créée' }, { k: 'paid_at', label: 'Paiement sécurisé' },
  { k: 'delivered_at', label: 'Prestation livrée' }, { k: 'validated_at', label: 'Validée · fonds libérés' },
] as const

export default function CommandeDetail() {
  const { id } = useParams()
  const [params] = useSearchParams()
  const { profile } = useAuth()
  const [o, setO] = useState<Order | null | undefined>(undefined)
  const [names, setNames] = useState({ company: '', influencer: '' })
  const [reviewed, setReviewed] = useState(true)
  const [modal, setModal] = useState<'livrer' | 'litige' | 'avis' | null>(null)
  const [busy, setBusy] = useState(false)
  const retourPaiement = params.get('paiement') === 'retour'

  const load = async () => {
    const { data } = await supabase.from('orders').select('*').eq('id', id).maybeSingle()
    setO(data as Order | null)
    if (!data) return
    const [{ data: c }, { data: i }, { data: r }] = await Promise.all([
      supabase.from('company_profiles').select('nom_entreprise').eq('user_id', data.company_id).maybeSingle(),
      supabase.from('profiles').select('nom_complet').eq('id', data.influencer_id).maybeSingle(),
      supabase.from('reviews').select('id').eq('order_id', id).eq('auteur_id', profile!.id).maybeSingle(),
    ])
    setNames({ company: c?.nom_entreprise ?? '', influencer: i?.nom_complet ?? '' })
    setReviewed(!!r)
  }
  useEffect(() => {
    if (!retourPaiement) return
    let n = 0
    const tick = async () => {
      await supabase.functions.invoke('payments', { body: { action: 'check_payment', order_id: id } })
      load()
    }
    tick()
    const t = setInterval(() => { if (++n > 12) clearInterval(t); else tick() }, 5000)
    return () => clearInterval(t)
  }, [retourPaiement, id])
  useEffect(() => {
    load()
    const ch = supabase.channel('order-' + id).on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'orders', filter: `id=eq.${id}` }, (p) => setO(p.new as Order)).subscribe()
    return () => { supabase.removeChannel(ch) }
  }, [id])

  if (o === undefined) return <PageLoader />
  if (o === null) return <Empty title="Commande introuvable" />
  const isCompany = profile?.id === o.company_id
  const isInf = profile?.id === o.influencer_id
  const rpc = async (fn: string, args: Record<string, unknown>, ok: string) => {
    setBusy(true)
    const { error } = await supabase.rpc(fn, args)
    setBusy(false)
    if (error) return toast.err(error.message)
    toast.ok(ok); setModal(null); load()
  }
  const late = o.statut === 'payee' && o.date_limite_livraison && new Date(o.date_limite_livraison) < new Date()
  const autoValidation = o.delivered_at ? new Date(new Date(o.delivered_at).getTime() + SETTINGS.delai_validation_h * 3600 * 1000) : null

  return (
    <div className="space-y-4">
      <Link to="/commandes" className="inline-flex items-center gap-1 text-sm text-ink-muted"><ArrowLeft className="h-4 w-4" /> Commandes</Link>

      {retourPaiement && o.statut === 'en_attente_paiement' && (
        <div className="card flex items-center gap-3 bg-amber-50 dark:bg-amber-950"><Spinner className="text-amber-600" /><p className="text-sm">Paiement en cours de vérification… Cette page se met à jour automatiquement.</p></div>
      )}

      <div className="card space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div><p className="muted">{o.reference}</p><h1 className="text-xl font-bold">{o.titre}</h1></div>
          <StatusBadge statut={o.statut} />
        </div>
        <p className="text-sm text-ink-soft dark:text-slate-300">{names.company} ⇄ {names.influencer}</p>
        {o.description && <p className="whitespace-pre-line text-sm">{o.description}</p>}
        <div className="grid grid-cols-2 gap-2 rounded-xl bg-panel p-3 text-sm dark:bg-slate-800">
          <span>Prix de la prestation</span><span className="text-right">{fcfa(o.prix_base)}</span>
          {!isInf && <><span>Frais de service</span><span className="text-right">{fcfa(o.frais_entreprise)}</span><span className="font-bold">Total payé</span><span className="text-right font-bold">{fcfa(o.montant_paye)}</span></>}
          {!isCompany && <><span>Commission KOLABO</span><span className="text-right">−{fcfa(o.commission_influenceur)}</span><span className="font-bold">Net influenceur</span><span className="text-right font-bold">{fcfa(o.montant_net_influenceur)}</span></>}
        </div>
        {o.date_limite_livraison && <p className="text-sm">📅 Livraison attendue avant le <b>{dateHeure(o.date_limite_livraison)}</b></p>}
        {o.conversation_id && <Link to={`/messages/${o.conversation_id}`} className="btn-ghost w-full sm:w-auto"><MessageCircle className="h-4 w-4" /> Discussion</Link>}
      </div>

      <div className="card">
        <p className="mb-3 font-semibold">Suivi</p>
        <ol className="space-y-3">
          {ETAPES.map((e) => {
            const d = o[e.k as keyof Order] as string | null
            return (
              <li key={e.k} className="flex items-center gap-3">
                <span className={`flex h-7 w-7 items-center justify-center rounded-full text-xs ${d ? 'bg-emerald-500 text-white' : 'bg-slate-200 text-ink-muted dark:bg-slate-700'}`}>{d ? <Check className="h-4 w-4" /> : '•'}</span>
                <div><p className={`text-sm font-medium ${d ? '' : 'text-slate-400'}`}>{e.label}</p>{d && <p className="text-xs text-ink-muted">{dateHeure(d)}</p>}</div>
              </li>
            )
          })}
        </ol>
      </div>

      {(o.preuve_lien || o.preuve_images.length > 0) && (
        <div className="card space-y-3">
          <p className="font-semibold">Preuves de livraison</p>
          {o.preuve_lien && <a href={safeHref(o.preuve_lien)} target="_blank" className="flex items-center gap-2 break-all text-sm text-brand-700 underline"><ExternalLink className="h-4 w-4 shrink-0" />{o.preuve_lien}</a>}
          {o.commentaire_livraison && <p className="text-sm">{o.commentaire_livraison}</p>}
          <div className="grid grid-cols-3 gap-2">{o.preuve_images.map((u) => <a key={u} href={safeHref(u)} target="_blank"><img src={u} className="aspect-square w-full rounded-xl object-cover" /></a>)}</div>
        </div>
      )}

      {o.litige_motif && <div className="card border-red-200 bg-red-50 dark:border-red-900 dark:bg-red-950"><p className="font-semibold text-red-700 dark:text-red-300">Litige</p><p className="text-sm">{o.litige_motif}</p>{o.litige_decision && <p className="mt-2 text-sm"><b>Décision :</b> {o.litige_decision}</p>}</div>}

      {/* Actions */}
      <div className="space-y-2">
        {isCompany && o.statut === 'proposee' && (
          <div className="flex gap-2">
            <button className="btn-primary flex-1" disabled={busy} onClick={async () => { setBusy(true); const { error } = await supabase.rpc('respond_offer', { p_order_id: o.id, p_accept: true }); if (error) { setBusy(false); return toast.err(error.message) } await payOrder(o.id); setBusy(false); load() }}>Accepter et payer {fcfa(o.montant_paye)}</button>
            <button className="btn-ghost" onClick={() => rpc('respond_offer', { p_order_id: o.id, p_accept: false }, 'Offre refusée')}><X className="h-4 w-4" /></button>
          </div>
        )}
        {isCompany && o.statut === 'en_attente_paiement' && <button className="btn-primary w-full py-3" disabled={busy} onClick={async () => { setBusy(true); await payOrder(o.id); setBusy(false) }}>{busy && <Spinner />} Payer {fcfa(o.montant_paye)} par Mobile Money</button>}
        {isInf && o.statut === 'payee' && <button className="btn-accent w-full py-3" onClick={() => setModal('livrer')}>📦 Marquer comme livrée</button>}
        {isCompany && o.statut === 'livree' && (
          <>
            <p className="text-center text-sm text-ink-muted">Sans action de votre part, la prestation sera validée automatiquement le {dateHeure(autoValidation?.toISOString())}.</p>
            <button className="btn-primary w-full py-3" disabled={busy} onClick={() => confirm('Confirmer que la prestation a bien été réalisée ? Les fonds seront libérés.') && rpc('validate_order', { p_order_id: o.id }, 'Prestation validée !')}>✅ Valider la prestation</button>
            <button className="btn-ghost w-full text-red-600" onClick={() => setModal('litige')}><AlertTriangle className="h-4 w-4" /> Signaler un problème</button>
          </>
        )}
        {isCompany && late && <button className="btn-ghost w-full text-red-600" onClick={() => setModal('litige')}><AlertTriangle className="h-4 w-4" /> Retard de livraison : ouvrir un litige</button>}
        {(isCompany || isInf) && ['proposee', 'en_attente_paiement'].includes(o.statut) && <button className="btn-ghost w-full" onClick={() => confirm('Annuler cette commande ?') && rpc('cancel_order', { p_order_id: o.id }, 'Commande annulée')}>Annuler</button>}
        {(isCompany || isInf) && o.statut === 'validee' && !reviewed && <button className="btn-ghost w-full" onClick={() => setModal('avis')}><Star className="h-4 w-4" /> Laisser un avis</button>}
      </div>

      <DeliverModal open={modal === 'livrer'} onClose={() => setModal(null)} order={o} onDone={() => { setModal(null); load() }} />
      <Modal open={modal === 'litige'} onClose={() => setModal(null)} title="Signaler un problème">
        <DisputeForm busy={busy} onSubmit={(motif) => rpc('open_dispute', { p_order_id: o.id, p_motif: motif }, 'Litige ouvert, notre équipe va examiner la commande')} />
      </Modal>
      <Modal open={modal === 'avis'} onClose={() => setModal(null)} title="Laisser un avis">
        <ReviewForm busy={busy} onSubmit={(note, commentaire) => rpc('leave_review', { p_order_id: o.id, p_note: note, p_commentaire: commentaire }, 'Merci pour votre avis !')} />
      </Modal>
    </div>
  )
}

function DeliverModal({ open, onClose, order, onDone }: { open: boolean; onClose: () => void; order: Order; onDone: () => void }) {
  const { profile } = useAuth()
  const [lien, setLien] = useState('')
  const [com, setCom] = useState('')
  const [files, setFiles] = useState<File[]>([])
  const [busy, setBusy] = useState(false)
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!files.length) return toast.err("Ajoutez au moins une capture d'écran")
    setBusy(true)
    try {
      const urls = []
      for (const f of files.slice(0, 6)) urls.push(await uploadImage('preuves', profile!.id, f))
      const { error } = await supabase.rpc('mark_delivered', { p_order_id: order.id, p_lien: normUrl(lien) ?? '', p_images: urls, p_commentaire: com })
      if (error) throw error
      toast.ok('Livraison envoyée !'); onDone()
    } catch (e) { toast.err(errMsg(e)) }
    setBusy(false)
  }
  return (
    <Modal open={open} onClose={onClose} title="Livrer la prestation">
      <form onSubmit={submit} className="space-y-3">
        <Field label="Lien de la publication"><input className="input" type="url" required placeholder="https://www.tiktok.com/@.../video/..." value={lien} onChange={(e) => setLien(e.target.value)} /></Field>
        <div>
          <span className="label">Captures d'écran (publication, statistiques…)</span>
          <label className="btn-ghost w-full cursor-pointer"><ImagePlus className="h-4 w-4" /> {files.length ? `${files.length} image(s) sélectionnée(s)` : 'Choisir des images'}
            <input type="file" accept="image/*" multiple className="hidden" onChange={(e) => setFiles(Array.from(e.target.files ?? []))} />
          </label>
        </div>
        <Field label="Commentaire (optionnel)"><textarea className="input" value={com} onChange={(e) => setCom(e.target.value)} /></Field>
        <p className="text-xs text-ink-muted">L'entreprise aura {SETTINGS.delai_validation_h} h pour valider. Sans réponse, les fonds seront libérés automatiquement.</p>
        <button className="btn-accent w-full" disabled={busy}>{busy && <Spinner />} Envoyer la livraison</button>
      </form>
    </Modal>
  )
}

function DisputeForm({ busy, onSubmit }: { busy: boolean; onSubmit: (m: string) => void }) {
  const [m, setM] = useState('')
  return (
    <form onSubmit={(e) => { e.preventDefault(); onSubmit(m) }} className="space-y-3">
      <Field label="Décrivez le problème"><textarea className="input min-h-28" required value={m} onChange={(e) => setM(e.target.value)} placeholder="Ce qui ne correspond pas au brief, ce qui manque…" /></Field>
      <p className="text-xs text-ink-muted">Les fonds restent bloqués pendant l'examen. L'équipe KOLABO tranchera sur la base du chat, du brief et des preuves.</p>
      <button className="btn-danger w-full" disabled={busy}>Ouvrir un litige</button>
    </form>
  )
}

function ReviewForm({ busy, onSubmit }: { busy: boolean; onSubmit: (n: number, c: string) => void }) {
  const [n, setN] = useState(5)
  const [c, setC] = useState('')
  return (
    <form onSubmit={(e) => { e.preventDefault(); onSubmit(n, c) }} className="space-y-3">
      <div className="flex justify-center gap-2">{[1, 2, 3, 4, 5].map((i) => (
        <button type="button" key={i} onClick={() => setN(i)}><Star className={`h-9 w-9 ${i <= n ? 'fill-amber-400 text-amber-400' : 'text-slate-300'}`} /></button>
      ))}</div>
      <Field label="Commentaire"><textarea className="input" value={c} onChange={(e) => setC(e.target.value)} /></Field>
      <button className="btn-primary w-full" disabled={busy}>Publier l'avis</button>
    </form>
  )
}
