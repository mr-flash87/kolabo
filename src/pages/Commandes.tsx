import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ClipboardList } from 'lucide-react'
import { useAuth } from '../lib/auth'
import { supabase } from '../lib/supabase'
import { dateFr, fcfa } from '../lib/format'
import type { Order } from '../lib/types'
import { Empty, PageLoader, StatusBadge, Tabs } from '../components/ui'

const GROUPES = {
  actives: ['proposee', 'en_attente_paiement', 'payee', 'livree', 'en_litige'],
  terminees: ['validee'],
  autres: ['refusee', 'annulee', 'remboursee'],
}
type G = keyof typeof GROUPES

export default function Commandes() {
  const { profile } = useAuth()
  const [rows, setRows] = useState<Order[] | null>(null)
  const [tab, setTab] = useState<G>('actives')
  useEffect(() => {
    let q = supabase.from('orders').select('*').order('updated_at', { ascending: false })
    if (profile?.role !== 'admin') q = q.or(`company_id.eq.${profile!.id},influencer_id.eq.${profile!.id}`)
    q.then(({ data }) => setRows((data as Order[]) ?? []))
  }, [profile])
  if (!rows) return <PageLoader />
  const shown = rows.filter((o) => GROUPES[tab].includes(o.statut))
  const isInf = profile?.role === 'influenceur'
  return (
    <div className="space-y-4">
      <h1 className="h1 md:hidden">Commandes</h1>
      <Tabs value={tab} onChange={setTab} tabs={[
        { id: 'actives', label: 'En cours', count: rows.filter((o) => GROUPES.actives.includes(o.statut)).length },
        { id: 'terminees', label: 'Terminées' }, { id: 'autres', label: 'Annulées' },
      ]} />
      {shown.length === 0 ? <Empty icon={<ClipboardList className="h-10 w-10" />} title="Aucune commande ici" text="Les offres acceptées dans la messagerie apparaissent ici." /> : (
        <div className="space-y-2">
          {shown.map((o) => (
            <Link key={o.id} to={`/commandes/${o.id}`} className="card flex items-center justify-between gap-3 hover:shadow-md">
              <div className="min-w-0">
                <p className="truncate font-semibold">{o.titre}</p>
                <p className="muted">{o.reference} · {dateFr(o.created_at)}</p>
                {o.statut === 'payee' && o.date_limite_livraison && <p className="text-xs text-accent-600">À livrer avant le {dateFr(o.date_limite_livraison)}</p>}
              </div>
              <div className="flex shrink-0 flex-col items-end gap-1">
                <StatusBadge statut={o.statut} />
                <span className="text-sm font-semibold">{fcfa(isInf ? o.montant_net_influenceur : o.montant_paye)}</span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
