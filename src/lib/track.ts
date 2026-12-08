import { supabase } from './supabase'

/** Suivi des visites : provenance, pages vues et actions (tableau admin « Trafic »). */

const TZ_PAYS: Record<string, string> = {
  'Africa/Abidjan': 'CI', 'Africa/Dakar': 'SN', 'Africa/Ouagadougou': 'BF', 'Africa/Bamako': 'ML', 'Africa/Porto-Novo': 'BJ',
  'Africa/Lome': 'TG', 'Africa/Conakry': 'GN', 'Africa/Niamey': 'NE', 'Africa/Lagos': 'NG', 'Africa/Accra': 'GH',
  'Africa/Douala': 'CM', 'Africa/Libreville': 'GA', 'Africa/Kinshasa': 'CD', 'Africa/Brazzaville': 'CG', 'Africa/Nouakchott': 'MR',
  'Africa/Banjul': 'GM', 'Africa/Bissau': 'GW', 'Africa/Freetown': 'SL', 'Africa/Monrovia': 'LR', 'Africa/Casablanca': 'MA',
  'Africa/Tunis': 'TN', 'Africa/Algiers': 'DZ', 'Africa/Ndjamena': 'TD', 'Africa/Bangui': 'CF', 'Europe/Paris': 'FR',
  'Europe/Brussels': 'BE', 'America/Montreal': 'CA', 'America/Toronto': 'CA', 'America/New_York': 'US', 'Europe/London': 'GB',
}

const SESSION_MS = 30 * 60 * 1000
const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
  const r = (Math.random() * 16) | 0
  return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16)
}))

function store(get: () => string | null, set: (v: string) => void, make: () => string) {
  try { const v = get(); if (v) return v; const n = make(); set(n); return n } catch { return make() }
}

function sourceOf(ref: string, q: URLSearchParams, ua: string): string {
  const us = (q.get('utm_source') || '').toLowerCase()
  const um = (q.get('utm_medium') || '').toLowerCase()
  const paid = /paid|cpc|ads?|pub|sponsor/.test(um)
  const host = (() => { try { return new URL(ref).hostname } catch { return '' } })()
  const fb = /facebook|fb|meta/.test(us) || /facebook\.com|fb\.me|fb\.com/.test(host) || /FBAN|FBAV|FB_IAB/.test(ua)
  const ig = /instagram|ig/.test(us) || /instagram\.com/.test(host) || /Instagram/.test(ua)
  if (paid && (fb || ig || q.has('fbclid'))) return 'Pub Facebook / Instagram'
  if (ig) return 'Instagram'
  if (fb || q.has('fbclid')) return 'Facebook'
  if (/whatsapp|wa/.test(us) || /whatsapp|wa\.me/.test(host)) return 'WhatsApp'
  if (/tiktok/.test(us) || /tiktok/.test(host) || /musical_ly|BytedanceWebview|TikTok/i.test(ua)) return 'TikTok'
  if (/google/.test(us) || /google\./.test(host)) return 'Google'
  if (/linkedin|lnkd/.test(us + host)) return 'LinkedIn'
  if (/(twitter|t\.co|x\.com)/.test(us + host)) return 'X / Twitter'
  if (/bing|yahoo|duckduckgo|ecosia|qwant/.test(host)) return 'Moteur de recherche'
  if (us) return us.charAt(0).toUpperCase() + us.slice(1)
  if (host && !host.endsWith(location.hostname)) return host.replace(/^www\./, '')
  return 'Direct'
}

function device(ua: string) {
  if (/iPad|Tablet|PlayBook|Silk|(Android(?!.*Mobile))/i.test(ua)) return 'Tablette'
  if (/Mobi|Android|iPhone|iPod/i.test(ua)) return 'Mobile'
  return 'Ordinateur'
}

function browser(ua: string) {
  if (/FBAN|FBAV|FB_IAB/.test(ua)) return 'Facebook (in-app)'
  if (/Instagram/.test(ua)) return 'Instagram (in-app)'
  if (/TikTok|musical_ly|Bytedance/i.test(ua)) return 'TikTok (in-app)'
  if (/Edg\//.test(ua)) return 'Edge'
  if (/OPR\/|Opera/.test(ua)) return 'Opera'
  if (/SamsungBrowser/.test(ua)) return 'Samsung'
  if (/Chrome\//.test(ua)) return 'Chrome'
  if (/Safari\//.test(ua)) return 'Safari'
  if (/Firefox\//.test(ua)) return 'Firefox'
  return 'Autre'
}

type Visit = Record<string, string | boolean | null>
let visit: Visit | null = null
const disabled = typeof navigator === 'undefined' || navigator.webdriver || /bot|crawl|spider|lighthouse|headless|preview/i.test(navigator.userAgent)

function current(): Visit {
  const now = Date.now()
  let isNewVisitor = false
  const visitor = store(() => localStorage.getItem('kb_vid'), (v) => localStorage.setItem('kb_vid', v), () => { isNewVisitor = true; return uuid() })
  let last = 0
  try { last = Number(localStorage.getItem('kb_last') || 0) } catch { /* ignore */ }
  try { localStorage.setItem('kb_last', String(now)) } catch { /* ignore */ }

  const q = new URLSearchParams(location.search)
  const landing = location.pathname + location.search.slice(0, 200)
  const expired = !last || now - last > SESSION_MS
  let saved: Visit | null = visit
  if (!saved) { try { saved = JSON.parse(sessionStorage.getItem('kb_visit') || 'null') } catch { /* ignore */ } }
  // Nouvelle visite si inactivité > 30 min, ou arrivée par un nouveau lien de campagne
  const newCampaign = (q.has('utm_source') || q.has('fbclid')) && saved?.landing !== landing
  if (saved && !expired && !newCampaign) { visit = saved; return visit }

  const ua = navigator.userAgent
  const tz = (() => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone } catch { return '' } })()
  visit = {
    id: uuid(), visitor, new: isNewVisitor,
    landing,
    referrer: document.referrer || null,
    source: sourceOf(document.referrer, q, ua),
    utm_source: q.get('utm_source'), utm_medium: q.get('utm_medium'), utm_campaign: q.get('utm_campaign'), utm_content: q.get('utm_content'),
    tz, pays: TZ_PAYS[tz] ?? null, device: device(ua), browser: browser(ua), lang: navigator.language?.slice(0, 5) ?? null,
  }
  try { sessionStorage.setItem('kb_visit', JSON.stringify(visit)) } catch { /* ignore */ }
  return visit
}

/** Enregistre un évènement. type : page, clic_inscription, inscription, connexion, campagne_creee… */
export function track(type: string, label?: string, path = location.pathname) {
  if (disabled || path.startsWith('/admin')) return
  const v = current()
  supabase.rpc('track_event', { p_visit: v, p_type: type, p_path: path, p_label: label ?? null }).then(() => {}, () => {})
}

let lastPage = ''
export function trackPage(path: string) {
  if (path === lastPage) return
  lastPage = path
  track('page', document.title, path)
}

/** Clics sur les boutons d'inscription / connexion / liens externes, partout sur le site. */
export function initClickTracking() {
  if (disabled) return
  document.addEventListener('click', (e) => {
    const a = (e.target as HTMLElement | null)?.closest?.('a') as HTMLAnchorElement | null
    if (!a) return
    const href = a.getAttribute('href') || ''
    const label = (a.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 80)
    if (href.startsWith('/inscription')) track('clic_inscription', `${label}${href.includes('role=') ? ` (${href.split('role=')[1]})` : ''}`)
    else if (href.startsWith('/connexion')) track('clic_connexion', label)
    else if (/^https?:/.test(href) && !href.includes(location.hostname)) track('clic_externe', href.slice(0, 150))
  }, { capture: true })
}
