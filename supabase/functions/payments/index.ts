// =====================================================================
// KOLABO – Edge function "payments"
//  create_payment : l'entreprise paie une commande acceptée
//  check_payment  : revérifie le statut auprès d'AfriPay (retour du checkout)
//  create_payout  : l'admin envoie un retrait vers le Mobile Money
// Le mode (simulation / afripay) se règle dans l'admin KOLABO.
// =====================================================================
import { createClient } from 'npm:@supabase/supabase-js@2.45.4'
import { corsHeaders, json } from '../_shared/cors.ts'
import { AfriPayError, afripayConfigured, createPayment, createPayout, getPayment } from '../_shared/afrishopp.ts'

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!
const SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
const ANON_KEY = Deno.env.get('SUPABASE_ANON_KEY')!
const admin = createClient(SUPABASE_URL, SERVICE_KEY)

async function paymentMode(): Promise<'simulation' | 'afripay'> {
  const { data } = await admin.from('app_settings').select('payment_mode').eq('id', 1).single()
  return (data?.payment_mode ?? 'simulation') as 'simulation' | 'afripay'
}

function appOrigin(req: Request) {
  const o = req.headers.get('origin') ?? Deno.env.get('APP_URL') ?? ''
  return /^https?:\/\/[^/]+$/.test(o) ? o : (Deno.env.get('APP_URL') ?? '')
}

async function confirmPaid(payment: any, order: any) {
  const { error } = await admin.rpc('mark_order_paid', { p_order_id: order.id, p_provider_reference: payment.provider_reference, p_montant: payment.montant })
  if (error) {
    console.error('mark_order_paid', error.message)
    await admin.from('payments').update({ statut: 'a_rembourser' }).eq('id', payment.id)
    return false
  }
  return true
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  try {
    const userClient = createClient(SUPABASE_URL, ANON_KEY, { global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } } })
    const { data: { user } } = await userClient.auth.getUser()
    if (!user) return json({ error: 'Non connecté' }, 401)
    const { action, order_id, withdrawal_id } = await req.json()
    const mode = await paymentMode()

    // ---------- Paiement d'une commande ----------
    if (action === 'create_payment') {
      const { data: order } = await admin.from('orders').select('*').eq('id', order_id).single()
      if (!order || order.company_id !== user.id) return json({ error: 'Commande introuvable' }, 404)
      if (order.statut !== 'en_attente_paiement') return json({ error: 'Cette commande ne peut pas être payée' }, 400)
      const returnUrl = `${appOrigin(req)}/commandes/${order.id}?paiement=retour`

      if (mode === 'simulation') {
        const ref = `SIMU-${order.reference}-${Date.now()}`
        const { data: p } = await admin.from('payments').insert({ order_id: order.id, provider: 'simulation', provider_reference: ref, montant: order.montant_paye }).select().single()
        await confirmPaid(p, order)
        return json({ redirect: returnUrl, simulation: true })
      }

      if (!afripayConfigured()) return json({ error: 'Le paiement en ligne n’est pas encore configuré. Contactez KOLABO.' }, 503)

      // Réutilise un checkout encore valide (évite les doublons en cas de double clic)
      const { data: existing } = await admin.from('payments').select('*').eq('order_id', order.id).eq('statut', 'initie')
        .gt('expires_at', new Date(Date.now() + 3 * 60_000).toISOString()).order('created_at', { ascending: false }).limit(1).maybeSingle()
      if (existing?.checkout_url) return json({ redirect: existing.checkout_url })

      const { count } = await admin.from('payments').select('id', { count: 'exact', head: true }).eq('order_id', order.id)
      const merchantReference = `${order.reference}-${(count ?? 0) + 1}`
      const p = await createPayment({
        merchantReference, amount: order.montant_paye, customerEmail: user.email, returnUrl,
        description: `KOLABO ${order.reference} – ${order.titre}`.slice(0, 120),
        metadata: { order_id: order.id, reference: order.reference },
      })
      await admin.from('payments').insert({
        order_id: order.id, provider: 'afripay', provider_reference: p.id, merchant_reference: merchantReference,
        montant: order.montant_paye, checkout_url: p.checkoutUrl, expires_at: p.expiresAt, raw: p.raw,
      })
      return json({ redirect: p.checkoutUrl })
    }

    // ---------- Vérification au retour du checkout ----------
    if (action === 'check_payment') {
      const { data: order } = await admin.from('orders').select('*').eq('id', order_id).single()
      if (!order || ![order.company_id, order.influencer_id].includes(user.id)) return json({ error: 'Commande introuvable' }, 404)
      if (order.statut !== 'en_attente_paiement' || !afripayConfigured()) return json({ statut: order.statut })
      const { data: pays } = await admin.from('payments').select('*').eq('order_id', order.id).eq('statut', 'initie').eq('provider', 'afripay')
      for (const pay of pays ?? []) {
        const s = await getPayment(pay.provider_reference)
        if (s.status === 'SUCCESS' && s.amount >= pay.montant) { await confirmPaid(pay, order); return json({ statut: 'payee' }) }
        if (['FAILED', 'CANCELLED'].includes(s.status)) await admin.from('payments').update({ statut: 'echoue', raw: s.raw }).eq('id', pay.id)
      }
      return json({ statut: order.statut })
    }

    // ---------- Retrait vers Mobile Money (admin) ----------
    if (action === 'create_payout') {
      const { data: me } = await admin.from('profiles').select('role').eq('id', user.id).single()
      if (me?.role !== 'admin') return json({ error: 'Accès refusé' }, 403)
      const { data: w } = await admin.from('withdrawals').select('*, profiles(nom_complet)').eq('id', withdrawal_id).single()
      if (!w || w.statut !== 'en_attente') return json({ error: 'Retrait non éligible' }, 400)

      if (mode === 'simulation') {
        await admin.rpc('set_withdrawal_status', { p_id: w.id, p_statut: 'paye', p_reference: `SIMU-${w.id.slice(0, 8)}`, p_note: 'Retrait simulé' })
        return json({ statut: 'paye', simulation: true })
      }
      if (!afripayConfigured()) return json({ error: 'AfriPay n’est pas configuré' }, 503)

      const r = await createPayout({
        merchantReference: `RET-${w.id}`, amount: w.montant, country: w.pays, operator: w.operateur,
        phone: String(w.numero).replace(/[^\d+]/g, ''), name: w.profiles?.nom_complet,
      })
      const statut = r.status === 'SUCCESS' ? 'paye' : ['FAILED', 'REVERSED', 'CANCELLED'].includes(r.status) ? 'echoue' : 'en_cours'
      await admin.rpc('set_withdrawal_status', { p_id: w.id, p_statut: statut, p_reference: r.id, p_note: statut === 'echoue' ? 'Refusé par l’opérateur' : null })
      return json({ statut })
    }

    return json({ error: 'Action inconnue' }, 400)
  } catch (e) {
    console.error(e)
    if (e instanceof AfriPayError) {
      const msg: Record<string, string> = {
        INSUFFICIENT_BALANCE: 'Solde AfriPay insuffisant pour ce retrait (montant + frais).',
        PAYOUT_NOT_ALLOWED: 'Les envois ne sont pas encore autorisés sur votre application AfriPay.',
        KYC_REQUIRED: 'Vérification d’identité AfriPay requise pour envoyer de l’argent.',
        OPERATOR_NOT_AVAILABLE: 'Opérateur indisponible pour le moment.',
        AMOUNT_TOO_LOW: 'Montant sous le minimum de l’opérateur.',
        AMOUNT_TOO_HIGH: 'Montant au-dessus du maximum de l’opérateur.',
        PRODUCTION_NOT_APPROVED: 'Clé de production AfriPay pas encore approuvée.',
      }
      return json({ error: msg[e.code] ?? `AfriPay : ${e.message}`, code: e.code }, 400)
    }
    return json({ error: 'Erreur serveur' }, 500)
  }
})
