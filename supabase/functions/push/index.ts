// =====================================================================
// KOLABO – Edge function "push"
// Appelée par la base (trigger sur public.notifications) avec { id }.
// Envoie la notification sur tous les appareils abonnés de l'utilisateur.
// Sans secret partagé : elle ne fait qu'envoyer une notification qui existe
// déjà et n'a pas encore été envoyée (impossible d'en fabriquer une).
// =====================================================================
import { createClient } from 'npm:@supabase/supabase-js@2.45.4'
import webpush from 'npm:web-push@3.6.7'

const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type' }
const res = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } })

// Clés VAPID : générées au premier lancement puis conservées en base (table protégée)
let PUB: string | null = null
async function keys(): Promise<string> {
  if (PUB) return PUB
  let { data } = await admin.from('vapid_keys').select('public_key, private_key').eq('id', 1).maybeSingle()
  if (!data) {
    const k = webpush.generateVAPIDKeys()
    await admin.from('vapid_keys').upsert({ id: 1, public_key: k.publicKey, private_key: k.privateKey }, { onConflict: 'id', ignoreDuplicates: true })
    ;({ data } = await admin.from('vapid_keys').select('public_key, private_key').eq('id', 1).single())
  }
  webpush.setVapidDetails('https://kolabo.pixelpub.online', data!.public_key, data!.private_key)
  PUB = data!.public_key
  return PUB
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })
  // GET : clé publique pour abonner un appareil
  if (req.method === 'GET') return res({ publicKey: await keys() })
  if (req.method !== 'POST') return res({ error: 'Méthode non autorisée' }, 405)
  await keys()
  let id: string | undefined
  try { id = (await req.json())?.id } catch { /* corps invalide */ }
  if (!id || !/^[0-9a-f-]{36}$/i.test(id)) return res({ error: 'id invalide' }, 400)

  // Marque comme envoyée de façon atomique : un même id ne part qu'une fois
  const { data: n } = await admin.from('notifications').update({ push_envoye: true })
    .eq('id', id).eq('push_envoye', false).select('id, user_id, type, titre, corps, lien').maybeSingle()
  if (!n) return res({ ok: true, envoye: 0 })

  const { data: subs } = await admin.from('push_subscriptions').select('id, endpoint, p256dh, auth').eq('user_id', n.user_id)
  if (!subs?.length) return res({ ok: true, envoye: 0 })

  const { count } = await admin.from('notifications').select('id', { count: 'exact', head: true }).eq('user_id', n.user_id).eq('lu', false)
  const payload = JSON.stringify({ id: n.id, title: n.titre, body: n.corps ?? '', url: n.lien ?? '/accueil', tag: `${n.type}:${n.lien ?? n.id}`, badge: count ?? 0 })

  let envoye = 0
  await Promise.all(subs.map(async (s) => {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, { TTL: 60 * 60 * 24, urgency: 'high' })
      envoye++
    } catch (e) {
      const code = (e as { statusCode?: number }).statusCode
      if (code === 404 || code === 410) await admin.from('push_subscriptions').delete().eq('id', s.id) // appareil désabonné
      else console.error('push', code, (e as Error).message)
    }
  }))
  return res({ ok: true, envoye })
})
