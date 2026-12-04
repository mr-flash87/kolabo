import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, Briefcase, ImagePlus, Send, ShieldAlert } from 'lucide-react'
import { SETTINGS } from '../lib/settings'
import { useAuth } from '../lib/auth'
import { errMsg, supabase, uploadImage } from '../lib/supabase'
import { calcOffre } from '../lib/constants'
import { fcfa, heure, safeHref } from '../lib/format'
import { payOrder } from '../lib/pay'
import type { Conversation, Message, Order, Service } from '../lib/types'
import { Avatar, Field, Modal, PageLoader, Spinner, StatusBadge, toast } from '../components/ui'

export default function Chat() {
  const { id } = useParams()
  const { profile } = useAuth()
  const [conv, setConv] = useState<Conversation | null>(null)
  const [other, setOther] = useState<{ nom: string; avatar: string | null; username?: string | null } | null>(null)
  const [msgs, setMsgs] = useState<Message[]>([])
  const [orders, setOrders] = useState<Record<string, Order>>({})
  const [text, setText] = useState('')
  const [sending, setSending] = useState(false)
  const [offerOpen, setOfferOpen] = useState(false)
  const bottom = useRef<HTMLDivElement>(null)
  const boxRef = useRef<HTMLDivElement>(null)

  // Mobile : la conversation suit la zone visible (clavier iPhone/Android ouvert)
  useEffect(() => {
    const vv = window.visualViewport
    if (!vv) return
    const fit = () => {
      const el = boxRef.current
      if (!el) return
      if (window.innerWidth >= 768) { el.style.height = ''; el.style.transform = ''; return }
      el.style.height = `${vv.height}px`
      el.style.transform = `translateY(${vv.offsetTop}px)`
      bottom.current?.scrollIntoView({ block: 'end' })
    }
    fit()
    vv.addEventListener('resize', fit); vv.addEventListener('scroll', fit)
    return () => { vv.removeEventListener('resize', fit); vv.removeEventListener('scroll', fit) }
  }, [conv])
  const me = profile!.id
  const isInf = profile?.role === 'influenceur'

  const loadOrders = async (list: Message[]) => {
    const ids = [...new Set(list.filter((m) => m.order_id).map((m) => m.order_id!))]
    if (!ids.length) return
    const { data } = await supabase.from('orders').select('*').in('id', ids)
    setOrders((o) => ({ ...o, ...Object.fromEntries((data as Order[]).map((x) => [x.id, x])) }))
  }

  useEffect(() => {
    ;(async () => {
      const { data: c } = await supabase.from('conversations').select('*').eq('id', id).maybeSingle()
      if (!c) return
      setConv(c)
      const otherId = c.company_id === me ? c.influencer_id : c.company_id
      const [{ data: p }, { data: cp }, { data: ip }] = await Promise.all([
        supabase.from('profiles').select('nom_complet, avatar_url').eq('id', otherId).single(),
        supabase.from('company_profiles').select('nom_entreprise').eq('user_id', otherId).maybeSingle(),
        supabase.from('influencer_profiles').select('username').eq('user_id', otherId).maybeSingle(),
      ])
      setOther({ nom: cp?.nom_entreprise || p?.nom_complet || '', avatar: p?.avatar_url ?? null, username: ip?.username })
      const { data: m } = await supabase.from('messages').select('*').eq('conversation_id', id).order('created_at').limit(500)
      setMsgs((m as Message[]) ?? [])
      loadOrders((m as Message[]) ?? [])
      await supabase.from('messages').update({ lu: true }).eq('conversation_id', id).neq('sender_id', me).eq('lu', false)
    })()

    const ch = supabase.channel('chat-' + id)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages', filter: `conversation_id=eq.${id}` }, (payload) => {
        const m = payload.new as Message
        setMsgs((s) => (s.some((x) => x.id === m.id) ? s : [...s, m]))
        if (m.order_id) loadOrders([m])
        if (m.sender_id && m.sender_id !== me) supabase.from('messages').update({ lu: true }).eq('id', m.id).then()
      })
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'orders', filter: `conversation_id=eq.${id}` }, (payload) => {
        const o = payload.new as Order
        setOrders((s) => ({ ...s, [o.id]: o }))
      })
      .subscribe()
    return () => { supabase.removeChannel(ch) }
  }, [id, me])

  useEffect(() => { bottom.current?.scrollIntoView({ behavior: 'smooth' }) }, [msgs.length])

  const send = async (e?: FormEvent) => {
    e?.preventDefault()
    const t = text.trim()
    if (!t) return
    setSending(true)
    const { data, error } = await supabase.from('messages').insert({ conversation_id: id, sender_id: me, type: 'texte', contenu: t }).select().single()
    setSending(false)
    if (error) return toast.err(error.message)
    setText('')
    setMsgs((s) => (s.some((x) => x.id === data.id) ? s : [...s, data as Message]))
    if ((data as Message).masque) toast.err('Des coordonnées ont été masquées : les échanges se font uniquement sur KOLABO.')
  }

  const sendImage = async (file?: File) => {
    if (!file) return
    try {
      setSending(true)
      const url = await uploadImage('chat', me, file)
      await supabase.from('messages').insert({ conversation_id: id, sender_id: me, type: 'image', contenu: '', image_url: url })
    } catch (e) { toast.err(errMsg(e)) }
    setSending(false)
  }

  if (!conv || !other) return <PageLoader />
  return (
    <div ref={boxRef} className="fixed inset-x-0 top-0 z-50 flex h-[100dvh] flex-col bg-panel dark:bg-slate-950 md:static md:z-auto md:h-[calc(100dvh-8rem)] md:bg-transparent">
      <div className="flex items-center gap-3 border-b border-line bg-white px-3 pb-2.5 pt-[calc(env(safe-area-inset-top)+10px)] md:px-4 md:py-3 dark:border-slate-800 dark:bg-slate-900 md:rounded-t-3xl md:border">
        <Link to="/messages" className="rounded-full p-1 hover:bg-panel dark:hover:bg-slate-800"><ArrowLeft className="h-5 w-5" /></Link>
        <Avatar url={other.avatar} name={other.nom} size={40} />
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold">{other.nom}</p>
          {other.username && <Link to={`/@${other.username}`} className="text-xs text-brand-700">Voir le media kit</Link>}
        </div>
        {isInf && <button onClick={() => setOfferOpen(true)} className="btn-accent py-2"><Briefcase className="h-4 w-4" /> <span className="hidden sm:inline">Créer une offre</span><span className="sm:hidden">Offre</span></button>}
      </div>

      <div className="flex-1 space-y-2 overflow-y-auto overscroll-contain bg-panel px-3 py-4 dark:bg-slate-950 md:border-x md:border-line md:dark:border-slate-800">
        <div className="mx-auto mb-3 flex max-w-md items-start gap-2 rounded-xl bg-amber-50 p-3 text-xs text-amber-800 dark:bg-amber-950 dark:text-amber-200">
          <ShieldAlert className="h-4 w-4 shrink-0" />
          Pour votre sécurité, les paiements et l'échange de coordonnées se font uniquement sur KOLABO. Les numéros et liens sont masqués automatiquement.
        </div>
        {msgs.map((m) => {
          if (m.type === 'systeme') return <p key={m.id} className="mx-auto max-w-md rounded-full bg-white px-3 py-1.5 text-center text-xs text-ink-soft shadow-sm dark:bg-slate-800 dark:text-slate-300">{m.contenu}</p>
          const mine = m.sender_id === me
          if (m.type === 'offre' && m.order_id) return <OfferCard key={m.id} order={orders[m.order_id]} mine={mine} isInf={isInf} />
          return (
            <div key={m.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
              <div className={`max-w-[80%] rounded-2xl px-3.5 py-2 text-sm shadow-sm ${mine ? 'rounded-br-md bg-brand-700 text-white shadow-glow' : 'rounded-bl-md bg-white dark:bg-slate-800'}`}>
                {m.type === 'image' && m.image_url ? <a href={safeHref(m.image_url)} target="_blank"><img src={m.image_url} className="max-h-64 rounded-xl" /></a> : <p className="whitespace-pre-wrap break-words">{m.contenu}</p>}
                <p className={`mt-0.5 text-right text-[10px] ${mine ? 'text-brand-200' : 'text-slate-400'}`}>{heure(m.created_at)}{mine && (m.lu ? ' ✓✓' : ' ✓')}</p>
              </div>
            </div>
          )
        })}
        <div ref={bottom} />
      </div>

      <form onSubmit={send} className="flex items-end gap-2 border-t border-line bg-white px-2 pt-2 pb-[max(env(safe-area-inset-bottom),8px)] md:p-3 dark:border-slate-800 dark:bg-slate-900 md:rounded-b-3xl md:border">
        <label className="cursor-pointer rounded-full p-2.5 text-ink-muted hover:bg-panel dark:hover:bg-slate-800">
          <ImagePlus className="h-5 w-5" />
          <input type="file" accept="image/*" className="hidden" onChange={(e) => sendImage(e.target.files?.[0])} />
        </label>
        <textarea rows={1} value={text} onChange={(e) => setText(e.target.value)} placeholder="Écrire un message…"
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && window.innerWidth > 768) { e.preventDefault(); send() } }}
          className="input max-h-32 min-h-[44px] flex-1 resize-none rounded-2xl" />
        <button className="btn-primary h-11 w-11 rounded-full p-0" disabled={sending || !text.trim()}>{sending ? <Spinner /> : <Send className="h-5 w-5" />}</button>
      </form>

      {isInf && <OfferModal open={offerOpen} onClose={() => setOfferOpen(false)} conversationId={conv.id} />}
    </div>
  )
}

function OfferCard({ order, mine, isInf }: { order?: Order; mine: boolean; isInf: boolean }) {
  const [busy, setBusy] = useState(false)
  if (!order) return null
  const respond = async (accept: boolean) => {
    setBusy(true)
    const { error } = await supabase.rpc('respond_offer', { p_order_id: order.id, p_accept: accept })
    if (error) { setBusy(false); return toast.err(error.message) }
    if (accept) await payOrder(order.id)
    setBusy(false)
  }
  const pay = async () => { setBusy(true); await payOrder(order.id); setBusy(false) }
  const cancel = async () => {
    if (!confirm("Annuler l'offre ?")) return
    const { error } = await supabase.rpc('cancel_order', { p_order_id: order.id })
    if (error) toast.err(error.message)
  }
  return (
    <div className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
      <div className="w-full max-w-sm overflow-hidden rounded-3xl border border-line bg-white shadow-float dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between bg-brand-50 px-4 py-2 dark:bg-brand-900/40">
          <span className="flex items-center gap-1.5 text-sm font-semibold text-brand-700 dark:text-brand-200"><Briefcase className="h-4 w-4" /> Offre {order.reference}</span>
          <StatusBadge statut={order.statut} />
        </div>
        <div className="space-y-2 p-4">
          <p className="font-semibold">{order.titre}</p>
          {order.description && <p className="whitespace-pre-line text-sm text-ink-soft dark:text-slate-300">{order.description}</p>}
          <p className="text-xs text-ink-muted">Délai de réalisation : {order.delai_jours} jour(s) après paiement</p>
          <div className="space-y-1 rounded-xl bg-panel p-3 text-sm dark:bg-slate-800">
            <div className="flex justify-between"><span>Prix</span><span>{fcfa(order.prix_base)}</span></div>
            {isInf ? (
              <>
                <div className="flex justify-between text-ink-muted"><span>Commission KOLABO</span><span>−{fcfa(order.commission_influenceur)}</span></div>
                <div className="flex justify-between border-t border-line pt-1 font-bold dark:border-slate-700"><span>Vous recevrez</span><span>{fcfa(order.montant_net_influenceur)}</span></div>
              </>
            ) : (
              <>
                <div className="flex justify-between text-ink-muted"><span>Frais de service</span><span>+{fcfa(order.frais_entreprise)}</span></div>
                <div className="flex justify-between border-t border-line pt-1 font-bold dark:border-slate-700"><span>Total à payer</span><span>{fcfa(order.montant_paye)}</span></div>
              </>
            )}
          </div>
          {!isInf && order.statut === 'proposee' && (
            <div className="flex gap-2 pt-1">
              <button className="btn-primary flex-1" disabled={busy} onClick={() => respond(true)}>{busy && <Spinner />} Accepter et payer</button>
              <button className="btn-ghost" disabled={busy} onClick={() => respond(false)}>Refuser</button>
            </div>
          )}
          {!isInf && order.statut === 'en_attente_paiement' && <button className="btn-primary w-full" disabled={busy} onClick={pay}>{busy && <Spinner />} Payer {fcfa(order.montant_paye)}</button>}
          {isInf && ['proposee', 'en_attente_paiement'].includes(order.statut) && <button className="btn-ghost w-full" onClick={cancel}>Annuler l'offre</button>}
          {!['proposee', 'refusee', 'annulee'].includes(order.statut) && <Link to={`/commandes/${order.id}`} className="btn-ghost w-full">Suivre la commande</Link>}
        </div>
      </div>
    </div>
  )
}

function OfferModal({ open, onClose, conversationId }: { open: boolean; onClose: () => void; conversationId: string }) {
  const { profile } = useAuth()
  const [services, setServices] = useState<Service[]>([])
  const [f, setF] = useState({ service_id: '', titre: '', description: '', prix: '', delai: '3' })
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    if (open) supabase.from('services').select('*').eq('influencer_id', profile!.id).eq('actif', true).order('prix').then(({ data }) => setServices((data as Service[]) ?? []))
  }, [open])
  const pick = (sid: string) => {
    const s = services.find((x) => x.id === sid)
    setF(s ? { service_id: s.id, titre: s.titre, description: s.description ?? '', prix: String(s.prix), delai: String(s.delai_jours) } : { ...f, service_id: '' })
  }
  const submit = async (e: FormEvent) => {
    e.preventDefault(); setBusy(true)
    const { error } = await supabase.rpc('create_offer', {
      p_conversation_id: conversationId, p_titre: f.titre, p_description: f.description, p_prix: Number(f.prix), p_delai_jours: Number(f.delai), p_service_id: f.service_id || null,
    })
    setBusy(false)
    if (error) return toast.err(error.message)
    toast.ok('Offre envoyée'); onClose(); setF({ service_id: '', titre: '', description: '', prix: '', delai: '3' })
  }
  const c = calcOffre(Number(f.prix) || 0)
  return (
    <Modal open={open} onClose={onClose} title="Créer une offre">
      <form onSubmit={submit} className="space-y-3">
        {services.length > 0 && (
          <Field label="À partir d'une prestation"><select className="input" value={f.service_id} onChange={(e) => pick(e.target.value)}><option value="">Offre personnalisée</option>{services.map((s) => <option key={s.id} value={s.id}>{s.titre} · {fcfa(s.prix)}</option>)}</select></Field>
        )}
        <Field label="Titre"><input className="input" required value={f.titre} onChange={(e) => setF({ ...f, titre: e.target.value })} placeholder="Ex : 1 vidéo TikTok + 2 stories" /></Field>
        <Field label="Détails de la prestation"><textarea className="input min-h-24" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} placeholder="Contenu, date de publication, mentions, hashtags, nombre de révisions…" /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Prix (FCFA)"><input className="input" type="number" min={SETTINGS.prix_min} step="any" required value={f.prix} onChange={(e) => setF({ ...f, prix: e.target.value })} /></Field>
          <Field label="Délai (jours)"><input className="input" type="number" min={1} max={90} required value={f.delai} onChange={(e) => setF({ ...f, delai: e.target.value })} /></Field>
        </div>
        {Number(f.prix) > 0 && (
          <div className="space-y-1 rounded-xl bg-brand-50 p-3 text-sm dark:bg-brand-900/30">
            <div className="flex justify-between"><span>L'entreprise paiera</span><b>{fcfa(c.total)}</b></div>
            <div className="flex justify-between"><span>Vous recevrez</span><b className="text-emerald-700 dark:text-emerald-300">{fcfa(c.net)}</b></div>
          </div>
        )}
        <button className="btn-accent w-full" disabled={busy}>{busy && <Spinner />} Envoyer l'offre</button>
      </form>
    </Modal>
  )
}
