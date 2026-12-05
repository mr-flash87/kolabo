import { useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Copy, Download, ImagePlus, RotateCcw, Share2 } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { PLATEFORMES } from '../../lib/constants'
import { Field, Tabs, toast } from '../../components/ui'
import { accrocheAuto, chargerImage, dessiner, legende, type DonneesAffiche, type FormatAffiche, type ImagesAffiche } from '../../lib/affiche'

type Camp = { id: string; titre: string; plateformes: string[]; niches: string[]; pays: string[]; budget_par_influenceur: number | null; nb_influenceurs: number | null; date_limite: string | null; statut: string; company_id: string; profiles: { nom_complet: string } | null }

const VIDE: DonneesAffiche = { marque: '', titre: '', budget: 0, places: 1, plats: [], niche: '', pays: '', date: '', accroche: '' }

/** Générateur d'affiches « Nouvelle campagne » à partager sur les réseaux (post 4:5 et story 9:16). */
export default function Affiches() {
  const [params, setParams] = useSearchParams()
  const [camps, setCamps] = useState<(Camp & { marque: string })[]>([])
  const [campId, setCampId] = useState(params.get('c') ?? '')
  const [d, setD] = useState<DonneesAffiche>(VIDE)
  const [accManuelle, setAccManuelle] = useState(false)
  const [fmt, setFmt] = useState<FormatAffiche>('post')
  const [imgs, setImgs] = useState<ImagesAffiche | null>(null)
  const [photo, setPhoto] = useState<HTMLImageElement | null>(null)
  const cv = useRef<HTMLCanvasElement>(null)
  const fichier = useRef<HTMLInputElement>(null)

  // Campagnes + nom des entreprises
  useEffect(() => {
    supabase.from('campaigns').select('id, titre, plateformes, niches, pays, budget_par_influenceur, nb_influenceurs, date_limite, statut, company_id, profiles(nom_complet)')
      .order('created_at', { ascending: false }).limit(100)
      .then(async ({ data }) => {
        const rows = (data ?? []) as unknown as Camp[]
        const ids = [...new Set(rows.map((c) => c.company_id))]
        const { data: ent } = ids.length ? await supabase.from('company_profiles').select('user_id, nom_entreprise').in('user_id', ids) : { data: [] }
        const noms = new Map((ent ?? []).map((e: any) => [e.user_id, e.nom_entreprise]))
        setCamps(rows.map((c) => ({ ...c, marque: noms.get(c.company_id) || c.profiles?.nom_complet || '' })))
      })
  }, [])

  // Images de base
  useEffect(() => {
    const ks = ['tiktok', 'facebook', 'youtube', 'snapchat', 'x']
    Promise.all([chargerImage('/affiche/duo.webp'), chargerImage('/favicon.svg'), ...ks.map((k) => chargerImage(`/logos/${k}.webp`))]).then(([duo, mark, ...l]) => {
      document.fonts.load('800 40px Urbanist').catch(() => null).then(() =>
        setImgs({ photo: duo, mark, logos: Object.fromEntries(ks.map((k, i) => [k, l[i]])) }))
    })
  }, [])

  // Remplir le formulaire depuis la campagne choisie
  useEffect(() => {
    const c = camps.find((x) => x.id === campId); if (!c) return
    setD({
      marque: c.marque, titre: c.titre, budget: c.budget_par_influenceur ?? 0, places: Math.max(1, c.nb_influenceurs ?? 1),
      plats: c.plateformes ?? [], niche: (c.niches ?? []).join(', '), pays: (c.pays ?? []).join(', '), date: c.date_limite ?? '', accroche: '',
    })
    setAccManuelle(false)
  }, [campId, camps])

  const donnees = useMemo(() => ({ ...d, accroche: accManuelle ? d.accroche : accrocheAuto(d) }), [d, accManuelle])
  const texte = useMemo(() => legende(donnees), [donnees])

  useEffect(() => {
    if (cv.current && imgs) dessiner(cv.current, fmt, donnees, { ...imgs, photo: photo ?? imgs.photo })
  }, [donnees, fmt, imgs, photo])

  const set = <K extends keyof DonneesAffiche>(k: K, v: DonneesAffiche[K]) => setD((o) => ({ ...o, [k]: v }))
  const choisir = (id: string) => { setCampId(id); const p = new URLSearchParams(params); if (id) p.set('c', id); else p.delete('c'); setParams(p, { replace: true }) }
  const nomFichier = () => `KOLABO-${fmt === 'story' ? 'story' : 'campagne'}-${(d.marque || 'affiche').normalize('NFD').replace(/[^\w-]+/g, '-')}.png`
  const blob = () => new Promise<Blob | null>((r) => cv.current ? cv.current.toBlob(r, 'image/png') : r(null))

  const telecharger = async () => {
    const b = await blob(); if (!b) return toast.err("Impossible de créer l'image")
    const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = nomFichier(); a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 2000)
  }
  const partager = async () => {
    const b = await blob(); if (!b) return
    const f = new File([b], nomFichier(), { type: 'image/png' })
    if (navigator.canShare?.({ files: [f] })) {
      try { await navigator.share({ files: [f], text: texte }) } catch { /* annulé */ }
    } else { toast.err('Partage direct indisponible sur cet appareil : télécharge l’image.'); telecharger() }
  }
  const copier = async () => { try { await navigator.clipboard.writeText(texte); toast.ok('Texte copié') } catch { toast.err('Copie impossible') } }
  const changerPhoto = (f?: File) => { if (!f) return; chargerImage(URL.createObjectURL(f)).then((i) => i ? setPhoto(i) : toast.err('Image illisible')) }

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <div className="space-y-4 lg:order-2">
        <div className="card space-y-3 lg:sticky lg:top-4">
          <Tabs value={fmt} onChange={setFmt} tabs={[{ id: 'post', label: 'Post 4:5' }, { id: 'story', label: 'Story / Statut 9:16' }]} />
          <canvas ref={cv} className={`mx-auto block h-auto w-full rounded-2xl shadow-soft ${fmt === 'story' ? 'max-w-[360px]' : 'max-w-[520px]'}`} />
          <div className="flex flex-wrap gap-2">
            <button className="btn-primary" onClick={telecharger}><Download className="h-4 w-4" /> Télécharger</button>
            <button className="btn-ghost" onClick={partager}><Share2 className="h-4 w-4" /> Partager</button>
          </div>
          <p className="text-xs text-ink-muted">Sur téléphone, « Partager » envoie l'image et le texte directement vers WhatsApp, Facebook ou Instagram.</p>
        </div>
      </div>

      <div className="space-y-4">
        <div className="card space-y-3">
          <Field label="Campagne publiée" hint="Choisis une campagne : les infos se remplissent toutes seules. Tu peux tout modifier.">
            <select className="input" value={campId} onChange={(e) => choisir(e.target.value)}>
              <option value="">— Remplir à la main —</option>
              {camps.map((c) => <option key={c.id} value={c.id}>{c.statut === 'ouverte' ? '' : '[fermée] '}{c.marque ? c.marque + ' · ' : ''}{c.titre}</option>)}
            </select>
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Marque"><input className="input" value={d.marque} onChange={(e) => set('marque', e.target.value)} /></Field>
            <Field label="Titre de la campagne"><input className="input" value={d.titre} onChange={(e) => set('titre', e.target.value)} /></Field>
            <Field label="Budget par créateur (FCFA)"><input className="input" type="number" min={0} step={1000} value={d.budget || ''} onChange={(e) => set('budget', +e.target.value)} /></Field>
            <Field label="Nombre de créateurs"><input className="input" type="number" min={1} value={d.places} onChange={(e) => set('places', Math.max(1, +e.target.value || 1))} /></Field>
            <Field label="Niche"><input className="input" value={d.niche} onChange={(e) => set('niche', e.target.value)} /></Field>
            <Field label="Pays"><input className="input" value={d.pays} onChange={(e) => set('pays', e.target.value)} /></Field>
            <Field label="Date limite"><input className="input" type="date" value={d.date.slice(0, 10)} onChange={(e) => set('date', e.target.value)} /></Field>
          </div>
          <div>
            <span className="label">Plateformes</span>
            <div className="flex flex-wrap gap-2">
              {PLATEFORMES.map((p) => {
                const on = d.plats.includes(p.id)
                return <button key={p.id} type="button" onClick={() => set('plats', on ? d.plats.filter((x) => x !== p.id) : [...d.plats, p.id])}
                  className={`rounded-full px-3.5 py-2 text-sm font-bold ring-1 transition ${on ? 'bg-brand-700 text-white ring-brand-700' : 'bg-white text-ink-soft ring-line hover:bg-panel dark:bg-slate-900'}`}>{p.label}</button>
              })}
            </div>
          </div>
          <Field label="Accroche de l'affiche" hint={accManuelle ? 'Accroche personnalisée.' : 'Remplie toute seule. Tu peux la réécrire.'}>
            <div className="flex gap-2">
              <input className="input" value={donnees.accroche} onChange={(e) => { setAccManuelle(!!e.target.value.trim()); set('accroche', e.target.value) }} />
              {accManuelle && <button type="button" className="btn-ghost shrink-0 px-3" title="Revenir à l'accroche automatique" onClick={() => { setAccManuelle(false); set('accroche', '') }}><RotateCcw className="h-4 w-4" /></button>}
            </div>
          </Field>
        </div>

        <div className="card space-y-3">
          <span className="label">Photo</span>
          <p className="text-sm text-ink-muted">PNG détouré (fond transparent) pour un rendu propre.</p>
          <input ref={fichier} type="file" accept="image/png,image/webp,image/jpeg" className="hidden" onChange={(e) => changerPhoto(e.target.files?.[0])} />
          <div className="flex flex-wrap gap-2">
            <button className="btn-ghost" onClick={() => fichier.current?.click()}><ImagePlus className="h-4 w-4" /> Changer la photo</button>
            {photo && <button className="btn-ghost" onClick={() => { setPhoto(null); if (fichier.current) fichier.current.value = '' }}><RotateCcw className="h-4 w-4" /> Photo de base</button>}
          </div>
        </div>

        <div className="card space-y-3">
          <span className="label">Texte du post</span>
          <textarea className="input min-h-[260px] leading-relaxed" readOnly value={texte} />
          <button className="btn-primary" onClick={copier}><Copy className="h-4 w-4" /> Copier le texte</button>
        </div>
      </div>
    </div>
  )
}
