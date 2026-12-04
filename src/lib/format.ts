const nf = new Intl.NumberFormat('fr-FR')
export const fcfa = (n: number | null | undefined) => `${nf.format(Math.round(n ?? 0))} FCFA`
export const compact = (n: number | null | undefined) => {
  const v = n ?? 0
  if (v >= 1_000_000) return `${(v / 1_000_000).toFixed(v >= 10_000_000 ? 0 : 1).replace('.', ',')} M`
  if (v >= 1_000) return `${(v / 1_000).toFixed(v >= 10_000 ? 0 : 1).replace('.', ',')} K`
  return String(v)
}
export const dateFr = (d: string | null | undefined) =>
  d ? new Date(d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' }) : '—'
export const dateHeure = (d: string | null | undefined) =>
  d ? new Date(d).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—'
export const heure = (d: string) => new Date(d).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
export const slugify = (s: string) =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9_.]+/g, '').slice(0, 30)

/** Normalise un lien saisi : ajoute https:// si absent, refuse tout ce qui n'est pas http(s). */
export function normUrl(v: string | null | undefined): string | null {
  const s = (v ?? '').trim()
  if (!s) return null
  return /^https?:\/\//i.test(s) ? s : /^[a-z][a-z0-9+.-]*:/i.test(s) ? null : `https://${s}`
}
/** Lien sûr pour un href : uniquement http(s), sinon undefined (bloque javascript:, data:…). */
export const safeHref = (v: string | null | undefined) => (v && /^https?:\/\//i.test(v.trim()) ? v.trim() : undefined)
