import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { MessageCircle } from 'lucide-react'
import { useAuth } from '../lib/auth'
import { supabase } from '../lib/supabase'
import { fcfa } from '../lib/format'
import type { InfluencerProfile, Profile, Screenshot, Service, SocialAccount } from '../lib/types'
import Logo from '../components/Logo'
import { PageLoader, toast } from '../components/ui'
import { THEMES, accentVars, type KitData, type KitProps, type Review, type ThemeId } from './mediakit/parts'
import { Classique, Lien, Magazine, Minimal, Nuit, Soleil } from './mediakit/themes'

const RENDU: Record<ThemeId, (k: KitProps) => JSX.Element> = { classique: Classique, minimal: Minimal, nuit: Nuit, magazine: Magazine, soleil: Soleil, lien: Lien }
const HEX = /^#[0-9a-fA-F]{6}$/

export default function MediaKit({ username }: { username: string }) {
  const { profile: me } = useAuth()
  const nav = useNavigate()
  const [qs] = useSearchParams()
  const [data, setData] = useState<KitData | null | undefined>(undefined)
  const [fav, setFav] = useState(false)

  useEffect(() => {
    ;(async () => {
      const { data: i } = await supabase.from('influencer_profiles').select('*').eq('username', username).maybeSingle()
      if (!i) return setData(null)
      const id = (i as InfluencerProfile).user_id
      const [p, s, sh, sv, r] = await Promise.all([
        supabase.from('profiles').select('*').eq('id', id).single(),
        supabase.from('social_accounts').select('*').eq('influencer_id', id).order('abonnes', { ascending: false }),
        supabase.from('stats_screenshots').select('*').eq('influencer_id', id).eq('statut', 'validee').order('created_at', { ascending: false }).limit(12),
        supabase.from('services').select('*').eq('influencer_id', id).eq('actif', true).order('prix'),
        supabase.from('reviews').select('*').eq('cible_id', id).order('created_at', { ascending: false }).limit(10),
      ])
      if ((p.data as Profile)?.suspendu) return setData(null)
      setData({ p: p.data as Profile, i: i as InfluencerProfile, s: (s.data as SocialAccount[]) ?? [], sh: (sh.data as Screenshot[]) ?? [], sv: (sv.data as Service[]) ?? [], r: (r.data as Review[]) ?? [] })
      document.title = `${(p.data as Profile).nom_complet} (@${username}) · KOLABO`
    })()
  }, [username])

  useEffect(() => {
    if (me?.role === 'entreprise' && data) supabase.from('favorites').select('influencer_id').eq('company_id', me.id).eq('influencer_id', data.i.user_id).maybeSingle().then(({ data: f }) => setFav(!!f))
  }, [me, data])

  if (data === undefined) return <PageLoader />
  if (data === null) return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 p-6 text-center"><Logo /><p className="text-lg font-semibold">Ce profil n'existe pas.</p><Link to="/" className="btn-primary">Découvrir KOLABO</Link></div>
  )
  const { p, i } = data
  const isOwner = me?.id === p.id

  // Aperçu : ?theme=nuit&couleur=E11D74 (sans enregistrer)
  const qTheme = qs.get('theme')
  const qCouleur = qs.get('couleur') ? `#${qs.get('couleur')!.replace('#', '')}` : null
  const theme = (THEMES.some((t) => t.id === qTheme) ? qTheme : THEMES.some((t) => t.id === i.mediakit_theme) ? i.mediakit_theme : 'classique') as ThemeId
  const accent = qCouleur && HEX.test(qCouleur) ? qCouleur : i.mediakit_couleur && HEX.test(i.mediakit_couleur) ? i.mediakit_couleur : '#235BF7'
  const apercu = !!(qTheme || qCouleur)

  const contact = async () => {
    if (!me) return nav(`/inscription?role=entreprise&retour=${encodeURIComponent(`/@${username}`)}`)
    if (me.role !== 'entreprise') return toast.err('Connecte-toi avec un compte marque pour contacter ce créateur')
    const { data: conv, error } = await supabase.rpc('start_conversation', { p_influencer_id: p.id })
    if (error) return toast.err(error.message)
    nav(`/messages/${conv}`)
  }
  const toggleFav = async () => {
    if (!me || me.role !== 'entreprise') return
    if (fav) await supabase.from('favorites').delete().eq('company_id', me.id).eq('influencer_id', p.id)
    else await supabase.from('favorites').insert({ company_id: me.id, influencer_id: p.id })
    setFav(!fav)
  }
  const share = () => {
    const url = `${location.origin}${location.pathname}`
    if (typeof navigator.share === 'function') navigator.share({ title: `${p.nom_complet} sur KOLABO`, url })
    else { navigator.clipboard.writeText(url); toast.ok('Lien copié') }
  }

  const Rendu = RENDU[theme]
  const dark = theme === 'nuit' || theme === 'lien'

  return (
    <div style={accentVars(accent)}>
      {apercu && isOwner && (
        <div className="sticky top-0 z-30 flex items-center justify-center gap-3 bg-ink px-3 py-2 text-sm text-white">
          Aperçu du modèle « {THEMES.find((t) => t.id === theme)?.label} »<Link to="/profil?tab=apparence" className="font-bold underline">Choisir</Link>
        </div>
      )}
      <Rendu {...data} accent={accent} isCompany={me?.role === 'entreprise'} fav={fav} onFav={toggleFav} onShare={share} />

      {!isOwner && (
        <div className={`fixed inset-x-0 bottom-0 z-20 border-t p-3 pb-[calc(env(safe-area-inset-bottom)+12px)] backdrop-blur ${dark ? 'border-white/10 bg-black/70 text-white' : 'border-line bg-white/95'}`}>
          <div className="mx-auto flex max-w-3xl items-center gap-3">
            <div className="hidden min-w-0 flex-1 sm:block"><p className="truncate font-semibold">{p.nom_complet}</p><p className="text-sm opacity-60">{i.prix_min ? `À partir de ${fcfa(i.prix_min)}` : 'Tarifs sur demande'}</p></div>
            <button onClick={contact} className="inline-flex flex-1 items-center justify-center gap-2 rounded-full px-6 py-3 font-bold text-white shadow-lg transition hover:opacity-90 sm:flex-none" style={{ background: 'var(--a)' }}><MessageCircle className="h-5 w-5" /> Contacter / Commander</button>
          </div>
        </div>
      )}
      {isOwner && (
        <div className="fixed inset-x-0 bottom-4 z-20 flex justify-center gap-2 px-4">
          <Link to="/profil?tab=apparence" className="btn-ghost bg-white shadow-lg">Changer de modèle</Link>
          <Link to="/profil" className="btn-primary shadow-lg">Modifier mon profil</Link>
        </div>
      )}
    </div>
  )
}
