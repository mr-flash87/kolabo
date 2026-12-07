// =====================================================================
// KOLABO – Edge function "push"
// Appelée par la base (trigger sur public.notifications) avec { id }.
//  1. envoie la notification push sur les appareils abonnés
//  2. envoie un e-mail pour les événements importants (commandes, paiements,
//     campagnes, retraits, profil, avis, admin) via le SMTP Hostinger
// Sans secret partagé : elle n'envoie qu'une notification qui existe déjà
// et n'a pas encore été envoyée (impossible d'en fabriquer une).
// =====================================================================
import { createClient } from 'npm:@supabase/supabase-js@2.45.4'
import webpush from 'npm:web-push@3.6.7'
import nodemailer from 'npm:nodemailer@6.9.16'

declare const EdgeRuntime: { waitUntil(p: Promise<unknown>): void }

const SITE = 'https://kolabo.pixelpub.online'
const SMTP_USER = 'kolabo@zeyopay.com'
const SMTP_PASS = Deno.env.get('SMTP_PASSWORD') ?? ''
// Types de notification qui partent aussi par e-mail (pas les messages du chat)
// 'annonce_email' = annonce de l'admin avec l'option « aussi par e-mail » ; 'annonce' = push + cloche seulement
const EMAIL_TYPES = new Set(['commande', 'campagne', 'argent', 'profil', 'avis', 'admin', 'annonce_email'])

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
  webpush.setVapidDetails(SITE, data!.public_key, data!.private_key)
  PUB = data!.public_key
  return PUB
}

type Notif = { id: string; user_id: string; type: string; titre: string; corps: string | null; lien: string | null }

// ---------- Push ----------
async function envoyerPush(n: Notif) {
  const { data: subs } = await admin.from('push_subscriptions').select('id, endpoint, p256dh, auth').eq('user_id', n.user_id)
  if (!subs?.length) return 0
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
  return envoye
}

// ---------- E-mail ----------
let transport: ReturnType<typeof nodemailer.createTransport> | null = null
const smtp = () => transport ??= nodemailer.createTransport({
  host: 'smtp.hostinger.com', port: 465, secure: true, auth: { user: SMTP_USER, pass: SMTP_PASS },
})
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!))

export function emailHtml(o: { prenom: string; titre: string; corps: string; url: string; bouton: string }) {
  return `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(o.titre)}</title></head>
<body style="margin:0;padding:0;background:#ECEFF4;font-family:Urbanist,'Segoe UI',Helvetica,Arial,sans-serif;color:#201D1D">
<div style="display:none;max-height:0;overflow:hidden">${esc(o.corps)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#ECEFF4;padding:32px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px">
<tr><td style="padding:0 8px 20px"><a href="${SITE}" style="text-decoration:none;color:#201D1D;font-size:22px;font-weight:800"><img src="${SITE}/icon-192.png" width="32" height="32" alt="" style="vertical-align:middle;border-radius:8px;margin-right:8px">kolabo</a></td></tr>
<tr><td style="background:#ffffff;border-radius:24px;overflow:hidden">
  <div style="height:6px;background:linear-gradient(90deg,#4D7DFF,#235BF7,#1A3CAB);background-color:#235BF7"></div>
  <div style="padding:32px 28px">
    <p style="margin:0 0 8px;font-size:15px;color:#7A808C">Bonjour ${esc(o.prenom)},</p>
    <h1 style="margin:0 0 14px;font-size:24px;line-height:1.25;font-weight:800">${esc(o.titre)}</h1>
    ${o.corps ? `<p style="margin:0 0 26px;font-size:16px;line-height:1.6;color:#3F4654">${esc(o.corps)}</p>` : ''}
    <a href="${o.url}" style="display:inline-block;background:#235BF7;color:#ffffff;text-decoration:none;font-weight:700;font-size:15px;padding:14px 26px;border-radius:999px">${esc(o.bouton)} →</a>
  </div>
</td></tr>
<tr><td style="padding:20px 12px;text-align:center;font-size:12px;line-height:1.6;color:#7A808C">
  🔒 Ne payez jamais en dehors de KOLABO : seuls les paiements sur la plateforme sont protégés.<br>
  Vous recevez cet e-mail car vous avez un compte KOLABO. <a href="${SITE}/accueil?notifs=1" style="color:#235BF7">Gérer mes e-mails</a>
</td></tr></table></td></tr></table></body></html>`
}

async function envoyerEmail(n: Notif) {
  if (!SMTP_PASS || !EMAIL_TYPES.has(n.type)) return false
  // Marque comme envoyé de façon atomique : un même e-mail ne part qu'une fois
  const { data: ok } = await admin.from('notifications').update({ email_envoye: true }).eq('id', n.id).eq('email_envoye', false).select('id').maybeSingle()
  if (!ok) return false
  const { data: p } = await admin.from('profiles').select('nom_complet, emails_actifs, suspendu').eq('id', n.user_id).maybeSingle()
  if (!p || !p.emails_actifs || p.suspendu) return false
  const { data: u } = await admin.auth.admin.getUserById(n.user_id)
  const to = u?.user?.email
  if (!to) return false
  const prenom = (p.nom_complet ?? '').trim().split(/\s+/)[0] || 'à vous'
  const url = SITE + (n.lien?.startsWith('/') ? n.lien : '/accueil')
  const bouton = n.type === 'campagne' ? 'Voir la campagne' : n.type === 'argent' ? 'Voir mes gains' : n.type === 'commande' ? 'Voir la commande' : n.type === 'annonce_email' ? 'Voir sur KOLABO' : 'Ouvrir KOLABO'
  try {
    const info = await smtp().sendMail({
      from: { name: 'KOLABO', address: SMTP_USER }, replyTo: SMTP_USER, to, subject: n.titre,
      headers: { 'List-Unsubscribe': `<${SITE}/accueil?notifs=1>` },
      text: `Bonjour ${prenom},\n\n${n.titre}\n${n.corps ?? ''}\n\n${bouton} : ${url}\n\n— L'équipe KOLABO`,
      html: emailHtml({ prenom, titre: n.titre, corps: n.corps ?? '', url, bouton }),
    })
    const refuse = (info.rejected ?? []).length > 0
    await admin.from('email_log').insert({ notification_id: n.id, user_id: n.user_id, sujet: n.titre, statut: refuse ? 'refuse' : 'accepte',
      reponse: `${info.response ?? ''} | id ${info.messageId ?? ''}`.slice(0, 500) })
    return !refuse
  } catch (e) {
    console.error('email', (e as Error).message)
    await admin.from('email_log').insert({ notification_id: n.id, user_id: n.user_id, sujet: n.titre, statut: 'erreur', reponse: (e as Error).message.slice(0, 500) })
    await admin.from('notifications').update({ email_envoye: false }).eq('id', n.id) // pourra être retenté
    return false
  }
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

  // Marque comme traitée de façon atomique : un même id ne part qu'une fois
  const { data: n } = await admin.from('notifications').update({ push_envoye: true })
    .eq('id', id).eq('push_envoye', false).select('id, user_id, type, titre, corps, lien').maybeSingle()
  if (!n) return res({ ok: true, envoye: 0 })

  // On répond tout de suite à la base ; l'envoi continue en arrière-plan
  EdgeRuntime.waitUntil(Promise.all([envoyerPush(n), envoyerEmail(n)]).catch((e) => console.error(e)))
  return res({ ok: true })
})
