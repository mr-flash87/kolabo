import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Heart } from 'lucide-react'
import { useAuth } from '../../lib/auth'
import { supabase } from '../../lib/supabase'
import { Empty, PageLoader } from '../../components/ui'
import { INF_SELECT, InfluencerCard } from './Recherche'

export default function Favoris() {
  const { profile } = useAuth()
  const [rows, setRows] = useState<any[] | null>(null)
  useEffect(() => {
    supabase.from('favorites').select(`influencer_profiles(${INF_SELECT})`).eq('company_id', profile!.id).order('created_at', { ascending: false })
      .then(({ data }) => setRows((data ?? []).map((d: any) => d.influencer_profiles).filter(Boolean)))
  }, [profile])
  if (!rows) return <PageLoader />
  return (
    <div className="space-y-4">
      <h1 className="h1 md:hidden">Mes favoris</h1>
      {rows.length === 0 ? <Empty icon={<Heart className="h-10 w-10" />} title="Aucun favori" text="Ajoutez des influenceurs en favoris depuis leur profil." action={<Link to="/recherche" className="btn-primary">Rechercher</Link>} />
        : <div className="grid gap-3 md:grid-cols-2">{rows.map((r) => <InfluencerCard key={r.user_id} r={r} />)}</div>}
    </div>
  )
}
