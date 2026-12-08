import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Activity, BarChart3, BellRing, ClipboardList, CreditCard, History, Image as ImageIcon, Megaphone, MessagesSquare, Scale, Settings, ShieldCheck, Star, Users as UsersIcon, Wallet } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import Dashboard from './Dashboard'
import Users from './Users'
import Orders from './Orders'
import Conversations from './Conversations'
import { Paiements, Retraits } from './Money'
import { Avis, Campagnes, Verifications } from './Moderation'
import { Journal, Reglages } from './Settings'
import Affiches from './Affiches'
import Notifs from './Notifs'
import Trafic from './Trafic'

export type Section = 'stats' | 'trafic' | 'users' | 'commandes' | 'litiges' | 'paiements' | 'retraits' | 'verif' | 'campagnes' | 'affiches' | 'notifs' | 'messages' | 'avis' | 'reglages' | 'journal'

export default function Admin() {
  const [params, setParams] = useSearchParams()
  const tab = (params.get('s') as Section) || 'stats'
  const go = (s: Section) => { setParams(s === 'stats' ? {} : { s }); window.scrollTo({ top: 0 }) }
  const [stats, setStats] = useState<any>(null)
  const loadStats = () => supabase.rpc('admin_stats').then(({ data }) => setStats(data))
  useEffect(() => { loadStats() }, [tab])

  const sections: { id: Section; label: string; icon: typeof BarChart3; count?: number }[] = [
    { id: 'stats', label: 'Tableau de bord', icon: BarChart3 },
    { id: 'trafic', label: 'Trafic', icon: Activity },
    { id: 'users', label: 'Utilisateurs', icon: UsersIcon },
    { id: 'commandes', label: 'Commandes', icon: ClipboardList, count: stats?.retards },
    { id: 'litiges', label: 'Litiges', icon: Scale, count: stats?.litiges },
    { id: 'paiements', label: 'Paiements', icon: CreditCard, count: stats?.paiements_a_rembourser },
    { id: 'retraits', label: 'Retraits', icon: Wallet, count: stats?.retraits_en_attente },
    { id: 'verif', label: 'Vérifications', icon: ShieldCheck, count: stats?.captures_a_verifier },
    { id: 'campagnes', label: 'Campagnes', icon: Megaphone },
    { id: 'affiches', label: 'Affiches', icon: ImageIcon },
    { id: 'notifs', label: 'Notifications', icon: BellRing },
    { id: 'messages', label: 'Messagerie', icon: MessagesSquare },
    { id: 'avis', label: 'Avis', icon: Star },
    { id: 'reglages', label: 'Réglages', icon: Settings },
    { id: 'journal', label: 'Journal', icon: History },
  ]
  const current = sections.find((s) => s.id === tab) ?? sections[0]

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h1 className="h1 md:hidden">Administration</h1>
      </div>

      {/* Mobile : sélecteur */}
      <label className="relative block md:hidden">
        <span className="pointer-events-none absolute left-4 top-1/2 flex -translate-y-1/2 items-center gap-2 font-bold"><current.icon className="h-4 w-4 text-brand-700" /></span>
        <select className="input pl-11 font-bold" value={tab} onChange={(e) => go(e.target.value as Section)}>
          {sections.map((s) => <option key={s.id} value={s.id}>{s.label}{s.count ? ` (${s.count})` : ''}</option>)}
        </select>
      </label>

      {/* Ordinateur : toutes les sections visibles */}
      <div className="hidden flex-wrap gap-2 md:flex">
        {sections.map((s) => (
          <button key={s.id} onClick={() => go(s.id)}
            className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-bold transition ${tab === s.id ? 'bg-ink text-white' : 'bg-white text-ink-soft ring-1 ring-line hover:bg-panel'}`}>
            <s.icon className="h-4 w-4" />{s.label}
            {s.count ? <span className="rounded-full bg-brand-700 px-1.5 text-xs text-white">{s.count}</span> : null}
          </button>
        ))}
      </div>

      {tab === 'stats' && <Dashboard s={stats} go={go} reload={loadStats} />}
      {tab === 'trafic' && <Trafic />}
      {tab === 'users' && <Users />}
      {tab === 'commandes' && <Orders />}
      {tab === 'litiges' && <Orders litiges />}
      {tab === 'paiements' && <Paiements />}
      {tab === 'retraits' && <Retraits />}
      {tab === 'verif' && <Verifications />}
      {tab === 'campagnes' && <Campagnes />}
      {tab === 'affiches' && <Affiches />}
      {tab === 'notifs' && <Notifs />}
      {tab === 'messages' && <Conversations />}
      {tab === 'avis' && <Avis />}
      {tab === 'reglages' && <Reglages />}
      {tab === 'journal' && <Journal />}
    </div>
  )
}
