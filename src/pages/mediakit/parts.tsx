import type { CSSProperties, ReactNode } from 'react'
import { BadgeCheck } from 'lucide-react'
import type { InfluencerProfile, Profile, Screenshot, Service, SocialAccount } from '../../lib/types'
import { MarqueLogo } from '../../components/ui'
import { calcOffre, plateformeColor, plateformeLabel, serviceTypeLabel } from '../../lib/constants'
import { compact, dateFr, fcfa, safeHref } from '../../lib/format'
import { SETTINGS, pct } from '../../lib/settings'

export type Review = { id: string; note: number; commentaire: string | null; created_at: string; auteur_id: string }
export type KitData = { p: Profile; i: InfluencerProfile; s: SocialAccount[]; sh: Screenshot[]; sv: Service[]; r: Review[] }
export type KitProps = KitData & {
  accent: string
  isCompany: boolean
  fav: boolean
  onFav: () => void
  onShare: () => void
}

export const THEMES = [
  { id: 'classique', label: 'Classique', desc: 'Bannière colorée et cartes, clair et pro.' },
  { id: 'minimal', label: 'Minimal', desc: 'Blanc, grandes typos, très épuré.' },
  { id: 'nuit', label: 'Nuit', desc: 'Fond sombre et lueurs néon.' },
  { id: 'magazine', label: 'Magazine', desc: 'Style éditorial, typo élégante.' },
  { id: 'soleil', label: 'Soleil', desc: 'Couleurs chaudes et motif wax.' },
  { id: 'lien', label: 'Lien en bio', desc: 'Boutons empilés, parfait sur mobile.' },
] as const
export type ThemeId = (typeof THEMES)[number]['id']

export const COULEURS = ['#235BF7', '#7C3AED', '#E11D74', '#F97316', '#059669', '#0EA5E9', '#111827', '#B45309']

/** Variables CSS dérivées de la couleur d'accent. */
export const accentVars = (accent: string) => ({ '--a': accent, '--a10': `${accent}1A`, '--a20': `${accent}33`, '--a40': `${accent}66` }) as CSSProperties

export const lieu = (p: Profile) => [p.ville, p.pays].filter(Boolean).join(', ')
export const engagement = (a: SocialAccount) => `${String(a.taux_engagement).replace('.', ',')} %`
export const prixEntreprise = (prix: number) => `Vous paierez ${fcfa(calcOffre(prix).total)} (frais ${pct(SETTINGS.frais_entreprise_pct)} inclus)`
export { compact, dateFr, fcfa, plateformeColor, plateformeLabel, serviceTypeLabel }

export function Photo({ p, size, className = '', rounded = 'rounded-full' }: { p: Profile; size: number; className?: string; rounded?: string }) {
  const initials = (p.nom_complet || '?').split(' ').map((x) => x[0]).slice(0, 2).join('').toUpperCase()
  return p.avatar_url
    ? <img src={p.avatar_url} alt={p.nom_complet} className={`${rounded} object-cover ${className}`} style={{ width: size, height: size }} />
    : <div className={`${rounded} flex items-center justify-center font-extrabold text-white ${className}`} style={{ width: size, height: size, background: 'var(--a)', fontSize: size / 2.8 }}>{initials}</div>
}

export function Badge({ className = '' }: { className?: string }) {
  return <BadgeCheck className={`inline h-5 w-5 shrink-0 ${className}`} style={{ color: 'var(--a)' }} aria-label="Vérifié" />
}

export function Dot({ id }: { id: string }) {
  return <MarqueLogo nom={id} size={18} couleur={plateformeColor(id)} />
}

export function StarsRow({ n, className = '' }: { n: number; className?: string }) {
  return <span className={`tracking-tight ${className}`} aria-label={`${n} sur 5`}>{'★'.repeat(Math.round(n))}<span className="opacity-25">{'★'.repeat(5 - Math.round(n))}</span></span>
}

export function Section({ title, children, className = '' }: { title: ReactNode; children: ReactNode; className?: string }) {
  return <section className={`mt-8 ${className}`}><h2 className="mb-3 text-lg font-extrabold">{title}</h2>{children}</section>
}

/** Bande de captures de stats vérifiées (défilement horizontal). */
export function Captures({ sh, className = '', caption = 'text-xs opacity-60' }: { sh: Screenshot[]; className?: string; caption?: string }) {
  return (
    <div className="-mx-4 flex gap-3 overflow-x-auto px-4 pb-2">
      {sh.map((x) => (
        <a key={x.id} href={safeHref(x.image_url)} target="_blank" className="w-32 shrink-0 sm:w-36">
          <img src={x.image_url} loading="lazy" className={`aspect-[3/4] w-full object-cover ${className}`} />
          <p className={`mt-1 ${caption}`}>{plateformeLabel(x.plateforme)} · {dateFr(x.created_at)}</p>
        </a>
      ))}
    </div>
  )
}

export function KolaboMark({ className = '' }: { className?: string }) {
  return <p className={`mt-12 text-center text-xs ${className}`}>Media kit propulsé par <a href="/" className="font-bold">KOLABO</a> · paiement sécurisé</p>
}
