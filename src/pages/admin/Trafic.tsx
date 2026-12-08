import { useEffect, useState } from 'react'
import { ChevronDown, ChevronUp, MousePointerClick, RefreshCw } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { dateHeure, heure } from '../../lib/format'
import { Empty, PageLoader, Tabs } from '../../components/ui'
import { Pager, Stat } from './shared'

type Periode = '1' | '7' | '30' | '0'
type T = {
  visites: number; visiteurs: number; nouveaux: number; pages: number; rebond: number | null; duree_moy: number | null
  clic_inscription: number; page_inscription: number; inscriptions: number; connexions: number
  par_jour: { jour: string; visites: number; visiteurs: number }[]
  sources: { source: string; visites: number; inscriptions: number }[]
  campagnes: { campagne: string; source: string; visites: number }[]
  pays: { pays: string; visites: number }[]
  appareils: { appareil: string; visites: number }[]
  top_pages: { path: string; vues: number }[]
  actions: { type: string; nb: number; visites: number }[]
}
type Ev = { at: string; type: string; path: string | null; label: string | null }
type Visite = {
  id: string; started_at: string; last_seen: string; source: string; referrer: string | null; landing: string | null; utm_campaign: string | null
  pays: string | null; appareil: string | null; navigateur: string | null; pages: number; nouveau: boolean
  nom_complet: string | null; role: string | null; parcours: Ev[]
}

const PAYS_NOM: Record<string, string> = {
  CI: "🇨🇮 Côte d'Ivoire", SN: '🇸🇳 Sénégal', BF: '🇧🇫 Burkina Faso', ML: '🇲🇱 Mali', BJ: '🇧🇯 Bénin', TG: '🇹🇬 Togo', GN: '🇬🇳 Guinée',
  NE: '🇳🇪 Niger', NG: '🇳🇬 Nigeria', GH: '🇬🇭 Ghana', CM: '🇨🇲 Cameroun', GA: '🇬🇦 Gabon', CD: '🇨🇩 RD Congo', CG: '🇨🇬 Congo',
  MR: '🇲🇷 Mauritanie', MA: '🇲🇦 Maroc', TN: '🇹🇳 Tunisie', DZ: '🇩🇿 Algérie', TD: '🇹🇩 Tchad', FR: '🇫🇷 France', BE: '🇧🇪 Belgique',
  CA: '🇨🇦 Canada', US: '🇺🇸 États-Unis', GB: '🇬🇧 Royaume-Uni', '??': 'Inconnu',
}
const paysNom = (c: string | null) => PAYS_NOM[c ?? '??'] ?? c ?? 'Inconnu'

const ACTION: Record<string, string> = {
  page: 'Page vue', clic_inscription: "Clic sur « S'inscrire »", inscription_etape2: 'Inscription : étape 2', inscription: 'Inscription terminée ✅',
  inscription_erreur: 'Erreur à l’inscription', clic_connexion: 'Clic sur « Se connecter »', connexion: 'Connexion', campagne_creee: 'Campagne créée',
  candidature: 'Candidature envoyée', clic_externe: 'Lien externe cliqué',
}
const PAGE: Record<string, string> = {
  '/': 'Accueil (landing)', '/inscription': 'Inscription', '/connexion': 'Connexion', '/accueil': 'Tableau de bord', '/profil': 'Profil',
  '/campagnes': 'Campagnes', '/recherche': 'Recherche créateurs', '/messages': 'Messagerie', '/commandes': 'Commandes', '/gains': 'Gains',
  '/favoris': 'Favoris', '/cgu': 'CGU',
}
const pageNom = (p: string | null) => !p ? '—' : PAGE[p] ?? (p.startsWith('/@') ? `Media kit ${p.slice(1)}` : p.startsWith('/campagnes/') ? 'Détail campagne' : p.startsWith('/messages/') ? 'Conversation' : p.startsWith('/commandes/') ? 'Détail commande' : p)
const duree = (s: number | null) => !s ? '—' : s < 60 ? `${s} s` : `${Math.floor(s / 60)} min ${s % 60 ? `${s % 60} s` : ''}`
const pct = (a: number, b: number) => (b ? `${Math.round((100 * a) / b)} %` : '—')

export default function Trafic() {
  const [p, setP] = useState<Periode>('7')
  const [t, setT] = useState<T | null>(null)
  const [vis, setVis] = useState<Visite[] | null>(null)
  const [src, setSrc] = useState<string | null>(null)
  const [page, setPage] = useState(0)
  const size = 20

  const load = () => {
    setT(null)
    supabase.rpc('admin_trafic', { p_days: Number(p) }).then(({ data }) => setT(data as T))
  }
  const loadVis = () => {
    setVis(null)
    supabase.rpc('admin_visites', { p_limit: size + 1, p_offset: page * size, p_source: src }).then(({ data }) => setVis((data as Visite[]) ?? []))
  }
  useEffect(load, [p])
  useEffect(loadVis, [page, src])

  if (!t) return <PageLoader />
  const maxJ = Math.max(1, ...t.par_jour.map((d) => d.visites))
  const hasMore = (vis?.length ?? 0) > size

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <Tabs value={p} onChange={(v) => setP(v)} tabs={[{ id: '1', label: "Aujourd'hui" }, { id: '7', label: '7 jours' }, { id: '30', label: '30 jours' }, { id: '0', label: 'Tout' }]} />
        <button className="btn-ghost ml-auto" onClick={() => { load(); loadVis() }}><RefreshCw className="h-4 w-4" /> Actualiser</button>
      </div>

      {t.visites === 0 ? (
        <Empty title="Pas encore de visites" text="Le suivi vient d'être activé : les visites apparaîtront ici dès les prochaines minutes." />
      ) : <>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Stat tone="brand" label="Visites" value={t.visites} sub={`${t.visiteurs} visiteurs uniques`} />
          <Stat tone="ink" label="Inscriptions" value={t.inscriptions} sub={`Conversion : ${pct(t.inscriptions, t.visites)}`} />
          <Stat label="Pages vues" value={t.pages} sub={`${(t.pages / t.visites).toFixed(1)} par visite`} />
          <Stat label="Nouveaux visiteurs" value={t.nouveaux} sub={`Rebond ${t.rebond ?? 0} % · ${duree(t.duree_moy)}`} />
        </div>

        <div className="card">
          <p className="mb-3 font-bold">Entonnoir</p>
          {[
            { l: 'Visites', n: t.visites },
            { l: "Ont cliqué sur « S'inscrire »", n: t.clic_inscription },
            { l: "Ont ouvert la page d'inscription", n: t.page_inscription },
            { l: 'Se sont inscrits', n: t.inscriptions },
          ].map((s) => (
            <div key={s.l} className="py-1.5">
              <div className="flex justify-between text-sm"><span className="font-semibold">{s.l}</span><span><b>{s.n}</b> <span className="text-ink-muted">· {pct(s.n, t.visites)}</span></span></div>
              <div className="mt-1 h-2 rounded-full bg-panel"><div className="h-2 rounded-full bg-brand-700" style={{ width: `${t.visites ? Math.max(2, (100 * s.n) / t.visites) : 0}%` }} /></div>
            </div>
          ))}
        </div>

        {t.par_jour.length > 1 && (
          <div className="card">
            <p className="mb-3 font-bold">Visites par jour</p>
            <div className="flex h-36 items-end gap-1">
              {t.par_jour.map((d) => (
                <div key={d.jour} title={`${d.jour} · ${d.visites} visites`} className="flex-1 rounded-t bg-brand-700" style={{ height: `${Math.max(4, (d.visites / maxJ) * 140)}px` }} />
              ))}
            </div>
            <div className="mt-1 flex justify-between text-xs text-ink-muted"><span>{t.par_jour[0].jour.slice(5)}</span><span>{t.par_jour[t.par_jour.length - 1].jour.slice(5)}</span></div>
          </div>
        )}

        <div className="grid gap-3 lg:grid-cols-2">
          <Bars title="D'où ils viennent" rows={t.sources.map((s) => ({ k: s.source, n: s.visites, sub: s.inscriptions ? `${s.inscriptions} inscrit(s)` : undefined, onClick: () => { setSrc(s.source); setPage(0) } }))} total={t.visites} />
          <Bars title="Pays" rows={t.pays.map((x) => ({ k: paysNom(x.pays), n: x.visites }))} total={t.visites} />
          <Bars title="Pages les plus vues" rows={t.top_pages.map((x) => ({ k: pageNom(x.path), n: x.vues }))} total={t.pages} />
          <Bars title="Actions" rows={t.actions.map((x) => ({ k: ACTION[x.type] ?? x.type, n: x.nb, sub: `${x.visites} visite(s)` }))} total={0} />
          <Bars title="Appareils" rows={t.appareils.map((x) => ({ k: x.appareil, n: x.visites }))} total={t.visites} />
          {t.campagnes.length > 0 && <Bars title="Campagnes (liens UTM)" rows={t.campagnes.map((x) => ({ k: `${x.campagne} · ${x.source}`, n: x.visites }))} total={t.visites} />}
        </div>
      </>}

      <div className="card space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <p className="font-bold">Dernières visites et leurs actions</p>
          {src && <button className="rounded-full bg-brand-50 px-3 py-1 text-xs font-bold text-brand-700" onClick={() => { setSrc(null); setPage(0) }}>{src} ✕</button>}
        </div>
        {!vis ? <PageLoader /> : vis.length === 0 ? <p className="muted">Aucune visite.</p> : vis.slice(0, size).map((v) => <VisiteRow key={v.id} v={v} />)}
        <Pager page={page} setPage={setPage} total={page * size + (vis?.length ?? 0) + (hasMore ? size : 0)} size={size} />
      </div>
    </div>
  )
}

function Bars({ title, rows, total }: { title: string; rows: { k: string; n: number; sub?: string; onClick?: () => void }[]; total: number }) {
  const max = Math.max(1, ...rows.map((r) => r.n))
  return (
    <div className="card">
      <p className="mb-2 font-bold">{title}</p>
      {rows.length === 0 ? <p className="muted">Pas encore de données.</p> : rows.map((r) => (
        <button key={r.k} onClick={r.onClick} disabled={!r.onClick} className="block w-full py-1.5 text-left disabled:cursor-default">
          <div className="flex justify-between gap-2 text-sm">
            <span className="min-w-0 truncate font-semibold">{r.k}</span>
            <span className="shrink-0"><b>{r.n}</b>{total > 0 && <span className="text-ink-muted"> · {pct(r.n, total)}</span>}{r.sub && <span className="text-xs text-emerald-600"> · {r.sub}</span>}</span>
          </div>
          <div className="mt-1 h-1.5 rounded-full bg-panel"><div className="h-1.5 rounded-full bg-brand-500" style={{ width: `${(100 * r.n) / max}%` }} /></div>
        </button>
      ))}
    </div>
  )
}

function VisiteRow({ v }: { v: Visite }) {
  const [open, setOpen] = useState(false)
  const actions = v.parcours.filter((e) => e.type !== 'page')
  const inscrit = v.parcours.some((e) => e.type === 'inscription')
  const qui = v.nom_complet ? `${v.nom_complet}${v.role ? ` (${v.role})` : ''}` : v.nouveau ? 'Nouveau visiteur' : 'Visiteur connu'
  return (
    <div className="rounded-2xl border border-line">
      <button onClick={() => setOpen(!open)} className="flex w-full items-center gap-3 p-3 text-left">
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-bold">{qui} {inscrit && <span className="ml-1 rounded-full bg-emerald-50 px-2 py-0.5 text-xs text-emerald-700">inscrit</span>}</p>
          <p className="truncate text-xs text-ink-muted">{dateHeure(v.started_at)} · {v.source} · {paysNom(v.pays)} · {v.appareil}{v.navigateur ? ` (${v.navigateur})` : ''}</p>
        </div>
        <span className="shrink-0 text-right text-xs text-ink-muted"><b className="text-ink">{v.pages}</b> page(s){actions.length > 0 && <><br /><MousePointerClick className="inline h-3 w-3" /> {actions.length}</>}</span>
        {open ? <ChevronUp className="h-4 w-4 shrink-0" /> : <ChevronDown className="h-4 w-4 shrink-0" />}
      </button>
      {open && (
        <div className="space-y-1 border-t border-line p-3 text-sm">
          {v.referrer && <p className="truncate text-xs text-ink-muted">Venu de : {v.referrer}</p>}
          {v.utm_campaign && <p className="text-xs text-ink-muted">Campagne : {v.utm_campaign}</p>}
          {v.parcours.map((e, i) => (
            <div key={i} className="flex gap-3">
              <span className="w-12 shrink-0 text-xs text-ink-muted">{heure(e.at)}</span>
              <span className={e.type === 'page' ? 'text-ink-soft' : 'font-semibold text-brand-700'}>
                {e.type === 'page' ? pageNom(e.path) : `${ACTION[e.type] ?? e.type}${e.label ? ` — ${e.label}` : ''}`}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
