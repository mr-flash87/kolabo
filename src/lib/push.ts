import { supabase } from './supabase'

const FN = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/push`

export const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
export const isStandalone = () => window.matchMedia('(display-mode: standalone)').matches || (navigator as unknown as { standalone?: boolean }).standalone === true
export const pushSupported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window

/** État des notifications sur cet appareil */
export type PushState = 'actif' | 'inactif' | 'bloque' | 'installer' | 'non_supporte'
export async function pushState(): Promise<PushState> {
  if (!pushSupported()) return isIOS() && !isStandalone() ? 'installer' : 'non_supporte'
  if (Notification.permission === 'denied') return 'bloque'
  const reg = await navigator.serviceWorker.getRegistration().catch(() => undefined)
  const sub = await reg?.pushManager.getSubscription()
  return sub && Notification.permission === 'granted' ? 'actif' : 'inactif'
}

function b64ToUint8(b64: string) {
  const pad = '='.repeat((4 - (b64.length % 4)) % 4)
  const raw = atob((b64 + pad).replace(/-/g, '+').replace(/_/g, '/'))
  return Uint8Array.from(raw, (c) => c.charCodeAt(0))
}

/** Limite de temps sur une étape, avec un message clair au lieu d'un chargement sans fin */
function delai<T>(p: Promise<T>, ms: number, msg: string): Promise<T> {
  return Promise.race([p, new Promise<T>((_, rej) => setTimeout(() => rej(new Error(msg)), ms))])
}

/** Service worker actif (l'enregistre si besoin et attend qu'il soit prêt) */
async function swActif(): Promise<ServiceWorkerRegistration> {
  let reg = await navigator.serviceWorker.getRegistration()
  if (!reg) reg = await navigator.serviceWorker.register('/sw.js', { scope: '/' })
  else reg.update().catch(() => {})
  if (reg.active) return reg
  const sw = reg.installing ?? reg.waiting
  if (sw) await new Promise<void>((ok) => { sw.addEventListener('statechange', () => { if (sw.state === 'activated') ok() }); if (sw.state === 'activated') ok() })
  return reg
}

/** Demande la permission et abonne l'appareil. Doit être appelé après un clic. */
export async function enablePush(): Promise<PushState> {
  if (!pushSupported()) return pushState()
  // la demande d'autorisation doit partir immédiatement après le clic (iPhone)
  const perm = await delai(Notification.requestPermission(), 60000, "Pas de réponse à la demande d'autorisation. Réessayez.")
  if (perm !== 'granted') return perm === 'denied' ? 'bloque' : 'inactif'
  const reg = await delai(swActif(), 15000, "L'application n'est pas encore prête. Fermez-la complètement, rouvrez-la puis réessayez.")
  let sub = await reg.pushManager.getSubscription()
  if (!sub) {
    const { publicKey } = await delai(fetch(FN).then((r) => r.json()), 15000, 'Connexion lente. Réessayez.')
    if (!publicKey) throw new Error('Service de notifications indisponible')
    sub = await delai(reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToUint8(publicKey) }), 20000,
      "Le téléphone n'a pas répondu. Vérifiez votre connexion puis réessayez.")
  }
  const j = sub.toJSON() as { endpoint: string; keys: { p256dh: string; auth: string } }
  const { error } = await supabase.rpc('save_push_subscription', { p_endpoint: j.endpoint, p_p256dh: j.keys.p256dh, p_auth: j.keys.auth, p_user_agent: navigator.userAgent })
  if (error) throw error
  return 'actif'
}

export async function disablePush() {
  const reg = await navigator.serviceWorker.getRegistration()
  const sub = await reg?.pushManager.getSubscription()
  if (sub) { await supabase.from('push_subscriptions').delete().eq('endpoint', sub.endpoint); await sub.unsubscribe() }
}

/** Rattache l'appareil au compte connecté (ex. après changement de compte) */
export async function refreshPush() {
  try { if ((await pushState()) === 'actif') await enablePush() } catch { /* silencieux */ }
}

export function clearBadge() {
  const n = navigator as unknown as { clearAppBadge?: () => Promise<void> }
  n.clearAppBadge?.().catch(() => {})
}
