import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { MessageCircle } from 'lucide-react'
import { useAuth } from '../lib/auth'
import { supabase } from '../lib/supabase'
import { dateHeure } from '../lib/format'
import type { Conversation } from '../lib/types'
import { Avatar, Empty, PageLoader } from '../components/ui'

type Row = Conversation & { other?: { nom_complet: string; avatar_url: string | null; entreprise?: string }; unread?: number }

export default function Messages() {
  const { profile } = useAuth()
  const [rows, setRows] = useState<Row[] | null>(null)

  const load = async () => {
    const { data } = await supabase.from('conversations').select('*').order('last_message_at', { ascending: false })
    const convs = (data as Conversation[]) ?? []
    const otherIds = convs.map((c) => (c.company_id === profile!.id ? c.influencer_id : c.company_id))
    const [{ data: ps }, { data: cps }, { data: un }] = await Promise.all([
      supabase.from('profiles').select('id, nom_complet, avatar_url').in('id', otherIds.length ? otherIds : ['00000000-0000-0000-0000-000000000000']),
      supabase.from('company_profiles').select('user_id, nom_entreprise').in('user_id', otherIds.length ? otherIds : ['00000000-0000-0000-0000-000000000000']),
      supabase.from('messages').select('conversation_id').eq('lu', false).neq('sender_id', profile!.id).not('sender_id', 'is', null),
    ])
    setRows(convs.map((c, i) => {
      const p = ps?.find((x) => x.id === otherIds[i])
      const cp = cps?.find((x) => x.user_id === otherIds[i])
      return { ...c, other: p ? { ...p, entreprise: cp?.nom_entreprise } : undefined, unread: un?.filter((m) => m.conversation_id === c.id).length ?? 0 }
    }))
  }
  useEffect(() => {
    load()
    const ch = supabase.channel('convs').on('postgres_changes', { event: '*', schema: 'public', table: 'conversations' }, load).subscribe()
    return () => { supabase.removeChannel(ch) }
  }, [])

  if (!rows) return <PageLoader />
  return (
    <div className="space-y-4">
      <h1 className="h1 md:hidden">Messages</h1>
      {rows.length === 0 ? (
        <Empty icon={<MessageCircle className="h-10 w-10" />} title="Aucune conversation"
          text={profile?.role === 'entreprise' ? 'Contactez un influenceur depuis son profil pour démarrer.' : 'Les marques vous contacteront ici. Partagez votre lien media kit !'}
          action={profile?.role === 'entreprise' ? <Link to="/recherche" className="btn-primary">Rechercher</Link> : undefined} />
      ) : (
        <div className="card divide-y divide-line p-0 dark:divide-slate-800">
          {rows.map((c) => (
            <Link key={c.id} to={`/messages/${c.id}`} className="flex items-center gap-3 p-4 hover:bg-panel dark:hover:bg-slate-800/50">
              <Avatar url={c.other?.avatar_url} name={c.other?.entreprise || c.other?.nom_complet} size={48} />
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <p className="truncate font-semibold">{c.other?.entreprise || c.other?.nom_complet || '—'}</p>
                  <span className="shrink-0 text-xs text-ink-muted">{dateHeure(c.last_message_at)}</span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <p className={`truncate text-sm ${c.unread ? 'font-semibold text-slate-900 dark:text-white' : 'text-slate-500'}`}>{c.last_message || 'Nouvelle conversation'}</p>
                  {c.unread ? <span className="rounded-full bg-accent-500 px-2 text-xs text-white">{c.unread}</span> : null}
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
