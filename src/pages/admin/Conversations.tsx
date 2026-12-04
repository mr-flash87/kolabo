import { useEffect, useRef, useState } from 'react'
import { EyeOff, Search, Send, ShieldAlert } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { dateHeure, safeHref } from '../../lib/format'
import { Empty, Modal, PageLoader, Tabs } from '../../components/ui'
import { Pager, rpc } from './shared'

type C = { id: string; company_id: string; influencer_id: string; last_message_at: string; last_message: string | null; company: { nom_complet: string } | null; influencer: { nom_complet: string } | null }
const SIZE = 30

export default function Conversations() {
  const [tab, setTab] = useState<'toutes' | 'masques'>('toutes')
  return (
    <div className="space-y-3">
      <Tabs value={tab} onChange={setTab} tabs={[{ id: 'toutes', label: 'Toutes les discussions' }, { id: 'masques', label: 'Contournements détectés' }]} />
      {tab === 'toutes' ? <Liste /> : <Masques />}
    </div>
  )
}

function Liste() {
  const [rows, setRows] = useState<C[] | null>(null)
  const [q, setQ] = useState('')
  const [page, setPage] = useState(0)
  const [total, setTotal] = useState(0)
  const [sel, setSel] = useState<string | null>(null)
  const load = async () => {
    let ids: string[] | null = null
    if (q.trim()) {
      const { data } = await supabase.from('profiles').select('id').ilike('nom_complet', `%${q.trim()}%`).limit(50)
      ids = (data ?? []).map((x) => x.id)
      if (!ids.length) { setRows([]); setTotal(0); return }
    }
    let r = supabase.from('conversations').select('*, company:profiles!conversations_company_id_fkey(nom_complet), influencer:profiles!conversations_influencer_id_fkey(nom_complet)', { count: 'exact' })
      .order('last_message_at', { ascending: false }).range(page * SIZE, page * SIZE + SIZE - 1)
    if (ids) r = r.or(`company_id.in.(${ids.join(',')}),influencer_id.in.(${ids.join(',')})`)
    const { data, count } = await r
    setRows((data as C[]) ?? []); setTotal(count ?? 0)
  }
  useEffect(() => { load() }, [page])
  return (
    <>
      <form onSubmit={(e) => { e.preventDefault(); setPage(0); load() }} className="flex gap-2">
        <div className="relative flex-1"><Search className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
          <input className="input pl-10" placeholder="Nom d'un participant…" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <button className="btn-primary">Chercher</button>
      </form>
      {!rows ? <PageLoader /> : rows.length === 0 ? <Empty title="Aucune discussion" /> : (
        <>
          <div className="card divide-y divide-line p-0">
            {rows.map((c) => (
              <button key={c.id} onClick={() => setSel(c.id)} className="block w-full p-3 text-left hover:bg-panel">
                <p className="truncate text-sm font-bold">{c.company?.nom_complet} ↔ {c.influencer?.nom_complet}</p>
                <p className="truncate text-sm text-ink-muted">{c.last_message ?? '—'}</p>
                <p className="text-xs text-ink-muted">{dateHeure(c.last_message_at)}</p>
              </button>
            ))}
          </div>
          <Pager page={page} setPage={setPage} total={total} size={SIZE} />
        </>
      )}
      <ConversationViewer id={sel} onClose={() => setSel(null)} />
    </>
  )
}

function Masques() {
  const [rows, setRows] = useState<{ id: string; contenu: string; created_at: string; conversation_id: string; profiles: { nom_complet: string } | null }[] | null>(null)
  const [sel, setSel] = useState<string | null>(null)
  useEffect(() => {
    supabase.from('messages').select('id, contenu, created_at, conversation_id, profiles(nom_complet)').eq('masque', true).order('created_at', { ascending: false }).limit(200)
      .then(({ data }) => setRows(data as any))
  }, [])
  if (!rows) return <PageLoader />
  if (rows.length === 0) return <Empty title="Aucune tentative détectée" />
  return (
    <>
      <div className="card divide-y divide-line p-0">
        {rows.map((m) => (
          <button key={m.id} onClick={() => setSel(m.conversation_id)} className="block w-full p-3 text-left hover:bg-panel">
            <p className="flex items-center gap-1 text-sm font-bold"><ShieldAlert className="h-4 w-4 text-red-600" /> {m.profiles?.nom_complet ?? '—'} <span className="text-xs font-medium text-ink-muted">· {dateHeure(m.created_at)}</span></p>
            <p className="text-sm text-ink-soft">{m.contenu}</p>
          </button>
        ))}
      </div>
      <ConversationViewer id={sel} onClose={() => setSel(null)} />
    </>
  )
}

/** Lecture complète d'une discussion + envoi d'un message officiel KOLABO. */
export function ConversationViewer({ id, onClose }: { id: string | null; onClose: () => void }) {
  const [c, setC] = useState<C | null>(null)
  const [msgs, setMsgs] = useState<any[] | null>(null)
  const [text, setText] = useState('')
  const end = useRef<HTMLDivElement>(null)
  const load = async () => {
    if (!id) return
    const [{ data: conv }, { data }] = await Promise.all([
      supabase.from('conversations').select('*, company:profiles!conversations_company_id_fkey(nom_complet), influencer:profiles!conversations_influencer_id_fkey(nom_complet)').eq('id', id).single(),
      supabase.from('messages').select('*').eq('conversation_id', id).order('created_at').limit(500),
    ])
    setC(conv as C); setMsgs(data ?? [])
    setTimeout(() => end.current?.scrollIntoView(), 50)
  }
  useEffect(() => { setMsgs(null); load() }, [id])
  if (!id) return null
  const send = async () => {
    if ((await rpc('admin_send_message', { p_conversation_id: id, p_text: text }, 'Message envoyé')).ok) { setText(''); load() }
  }
  const who = (m: any) => m.sender_id === null ? 'KOLABO' : m.sender_id === c?.company_id ? c?.company?.nom_complet : c?.influencer?.nom_complet
  return (
    <Modal open={!!id} onClose={onClose} title={c ? `${c.company?.nom_complet} ↔ ${c.influencer?.nom_complet}` : 'Discussion'} wide>
      {!msgs ? <PageLoader /> : (
        <div className="space-y-3">
          <div className="max-h-[50vh] space-y-2 overflow-y-auto rounded-3xl bg-panel p-3">
            {msgs.length === 0 && <p className="muted">Aucun message.</p>}
            {msgs.map((m) => (
              <div key={m.id} className={`rounded-2xl p-2.5 text-sm ${m.sender_id === null ? 'bg-brand-50' : m.sender_id === c?.company_id ? 'bg-white' : 'bg-white ring-1 ring-brand-200'}`}>
                <p className="text-xs font-bold text-ink-muted">{who(m)} · {dateHeure(m.created_at)} {m.masque && <span className="inline-flex items-center gap-0.5 text-red-600"><EyeOff className="h-3 w-3" /> masqué</span>}</p>
                {m.type === 'image' && m.image_url ? <a href={safeHref(m.image_url)} target="_blank"><img src={m.image_url} className="mt-1 max-h-48 rounded-xl" /></a>
                  : <p className="whitespace-pre-line">{m.type === 'offre' ? `📄 Offre : ${m.contenu}` : m.contenu}</p>}
              </div>
            ))}
            <div ref={end} />
          </div>
          <div className="flex gap-2">
            <textarea className="input min-h-[44px] flex-1" rows={2} placeholder="Message officiel KOLABO (visible par les deux parties)…" value={text} onChange={(e) => setText(e.target.value)} />
            <button className="btn-primary h-11 w-11 self-end rounded-full p-0" disabled={!text.trim()} onClick={send}><Send className="h-5 w-5" /></button>
          </div>
        </div>
      )}
    </Modal>
  )
}
