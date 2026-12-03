import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Clock, ExternalLink, Heart, MapPin, MessageCircle, Share2 } from 'lucide-react'
import { useAuth } from '../lib/auth'
import { supabase } from '../lib/supabase'
import { calcOffre, plateformeColor, plateformeLabel, serviceTypeLabel } from '../lib/constants'
import { compact, dateFr, fcfa } from '../lib/format'
import type { InfluencerProfile, Profile, Screenshot, Service, SocialAccount } from '../lib/types'
import Logo from '../components/Logo'
import { Avatar, PageLoader, Stars, Verified, toast } from '../components/ui'

type Review = { id: string; note: number; commentaire: string | null; created_at: string; auteur_id: string }

export default function MediaKit({ username }: { username: string }) {
  const { profile: me } = useAuth()
  const nav = useNavigate()
  const [data, setData] = useState<{ p: Profile; i: InfluencerProfile; s: SocialAccount[]; sh: Screenshot[]; sv: Service[]; r: Review[] } | null | undefined>(undefined)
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
  const { p, i, s, sh, sv, r } = data
  const isOwner = me?.id === p.id

  const contact = async () => {
    if (!me) return nav('/inscription?role=entreprise')
    if (me.role !== 'entreprise') return toast.err('Seules les entreprises peuvent contacter un influenceur')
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
    const url = location.href
    if (typeof navigator.share === 'function') navigator.share({ title: `${p.nom_complet} sur KOLABO`, url })
    else { navigator.clipboard.writeText(url); toast.ok('Lien copié') }
  }

  return (
    <div className="min-h-screen bg-panel pb-28 dark:bg-slate-950">
      <div className="h-36 bg-gradient-to-br from-brand-700 via-brand-600 to-accent-500 md:h-48" />
      <div className="mx-auto -mt-16 max-w-3xl px-4">
        <div className="card p-5">
          <div className="flex items-end justify-between">
            <Avatar url={p.avatar_url} name={p.nom_complet} size={104} />
            <div className="flex gap-2">
              {me?.role === 'entreprise' && <button onClick={toggleFav} className="btn-ghost"><Heart className={`h-4 w-4 ${fav ? 'fill-red-500 text-red-500' : ''}`} /></button>}
              <button onClick={share} className="btn-ghost"><Share2 className="h-4 w-4" /></button>
            </div>
          </div>
          <h1 className="mt-3 flex items-center gap-1.5 text-2xl font-extrabold">{p.nom_complet} {i.verifie && <Verified />}</h1>
          <p className="muted">@{i.username}</p>
          <div className="mt-2 flex flex-wrap items-center gap-3 text-sm text-ink-soft dark:text-slate-300">
            {(p.ville || p.pays) && <span className="inline-flex items-center gap-1"><MapPin className="h-4 w-4" />{[p.ville, p.pays].filter(Boolean).join(', ')}</span>}
            {i.nb_avis > 0 && <Stars value={i.note_moyenne} count={i.nb_avis} />}
          </div>
          {i.bio && <p className="mt-3 whitespace-pre-line">{i.bio}</p>}
          <div className="mt-3 flex flex-wrap gap-2">{i.niches.map((n) => <span key={n} className="chip">{n}</span>)}{i.langues.map((l) => <span key={l} className="chip !bg-slate-100 !text-slate-600 dark:!bg-slate-800 dark:!text-slate-300">🗣 {l}</span>)}</div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
          <div className="card bg-brand-700 text-white"><p className="text-sm text-brand-100">Audience totale</p><p className="text-3xl font-extrabold">{compact(i.total_abonnes)}</p></div>
          {s.map((a) => (
            <a key={a.id} href={a.lien_profil ?? undefined} target="_blank" className="card block">
              <div className="flex items-center justify-between"><span className="flex items-center gap-1.5 text-sm font-semibold"><span className="h-2.5 w-2.5 rounded-full" style={{ background: plateformeColor(a.plateforme) }} />{plateformeLabel(a.plateforme)}</span>{a.lien_profil && <ExternalLink className="h-3.5 w-3.5 text-ink-muted" />}</div>
              <p className="mt-1 text-2xl font-bold">{compact(a.abonnes)}</p>
              <p className="text-xs text-ink-muted">{compact(a.vues_moyennes)} vues moy. · {String(a.taux_engagement).replace('.', ',')} % eng.</p>
            </a>
          ))}
        </div>

        {sh.length > 0 && (
          <section className="mt-6">
            <h2 className="mb-2 font-bold">Statistiques vérifiées (30 derniers jours)</h2>
            <div className="-mx-4 flex gap-3 overflow-x-auto px-4 pb-2">
              {sh.map((x) => (
                <a key={x.id} href={x.image_url} target="_blank" className="w-36 shrink-0">
                  <img src={x.image_url} className="aspect-[3/4] w-full rounded-xl object-cover" loading="lazy" />
                  <p className="mt-1 text-xs text-ink-muted">{plateformeLabel(x.plateforme)} · {dateFr(x.created_at)}</p>
                </a>
              ))}
            </div>
          </section>
        )}

        <section className="mt-6">
          <h2 className="mb-2 font-bold">Prestations & tarifs</h2>
          {sv.length === 0 ? <p className="muted">Tarifs sur demande.</p> : (
            <div className="space-y-2">
              {sv.map((x) => (
                <div key={x.id} className="card">
                  <div className="flex items-start justify-between gap-3">
                    <div><p className="font-semibold">{x.titre}</p><p className="text-xs text-ink-muted">{plateformeLabel(x.plateforme)} · {serviceTypeLabel(x.type)} · <Clock className="inline h-3 w-3" /> {x.delai_jours} j</p></div>
                    <p className="whitespace-nowrap text-lg font-bold text-brand-700 dark:text-brand-300">{fcfa(x.prix)}</p>
                  </div>
                  {x.description && <p className="muted mt-2">{x.description}</p>}
                  {me?.role === 'entreprise' && <p className="mt-2 text-xs text-ink-muted">Vous paierez {fcfa(calcOffre(x.prix).total)} (frais de service 5 % inclus)</p>}
                </div>
              ))}
            </div>
          )}
        </section>

        {r.length > 0 && (
          <section className="mt-6">
            <h2 className="mb-2 font-bold">Avis des marques</h2>
            <div className="space-y-2">{r.map((x) => (
              <div key={x.id} className="card"><div className="flex justify-between"><Stars value={x.note} /><span className="text-xs text-ink-muted">{dateFr(x.created_at)}</span></div>{x.commentaire && <p className="mt-1 text-sm">{x.commentaire}</p>}</div>
            ))}</div>
          </section>
        )}

        <p className="mt-10 text-center text-xs text-ink-muted">Propulsé par <Link to="/" className="font-semibold">KOLABO</Link></p>
      </div>

      {!isOwner && (
        <div className="fixed inset-x-0 bottom-0 border-t border-line bg-white/95 p-3 pb-[calc(env(safe-area-inset-bottom)+12px)] backdrop-blur dark:border-slate-800 dark:bg-slate-950/95">
          <div className="mx-auto flex max-w-3xl items-center gap-3">
            <div className="hidden min-w-0 flex-1 sm:block"><p className="truncate font-semibold">{p.nom_complet}</p><p className="muted">{i.prix_min ? `À partir de ${fcfa(i.prix_min)}` : 'Tarifs sur demande'}</p></div>
            <button onClick={contact} className="btn-primary flex-1 py-3 sm:flex-none"><MessageCircle className="h-5 w-5" /> Contacter / Commander</button>
          </div>
        </div>
      )}
      {isOwner && <div className="fixed bottom-4 left-1/2 -translate-x-1/2"><Link to="/profil" className="btn-primary shadow-lg">Modifier mon profil</Link></div>}
    </div>
  )
}
