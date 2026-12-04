// =====================================================================
// KOLABO – Edge function "payments"
//  create_payment : l'entreprise paie une commande acceptée
//  check_payment  : revérifie le statut auprès d'AfriPay (retour du checkout)
//  create_payout  : l'admin envoie un retrait vers le Mobile Money
// Le mode (simulation / afripay) se règle dans l'admin KOLABO.
// =====================================================================
import { createClient } from 'npm:@supabase/supabase-js@2.45.4'
import { corsHeaders, json } from '../_shared/cors.ts'
import { AfriPayError, afripayConfigured, createPayment, createPayout, getPayment, listPayoutOperators } from '../_shared/afrishopp.ts'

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

// Opérateurs de retrait proposés par KOLABO, par pays (codes AfriPay)
const OPERATEURS: Record<string, string[]> = {
  CIV: ['CIV_ORANGE', 'CIV_MTN', 'CIV_MOOV', 'CIV_WAVE'], SEN: ['SEN_ORANGE', 'SEN_WAVE', 'SEN_FREE'],
  BFA: ['BFA_ORANGE', 'BFA_MOOV'], MLI: ['MLI_ORANGE', 'MLI_MOOV'], BEN: ['BEN_MTN', 'BEN_MOOV'], TGO: ['TGO_MOOV', 'TGO_T'],
}

/** Disponibilité des opérateurs de retrait d'un pays (cache 5 min en base, table payout_operator_status). */
async function payoutOperators(country: string) {
  const codes = OPERATEURS[country]
  if (!codes) return { error: 'Pays inconnu' }
  if ((await paymentMode()) === 'simulation' || !afripayConfigured()) {
    return { pays: country, source: 'simulation', operateurs: Object.fromEntries(codes.map((c) => [c, { disponible: true, min: null, max: null }])) }
  }
  const { data: cache } = await admin.from('payout_operator_status').select('code, disponible, montant_min, montant_max, updated_at').eq('pays', country)
  const frais = (cache ?? []).length === codes.length && (cache ?? []).every((r) => Date.now() - new Date(r.updated_at).getTime() < 5 * 60_000)
  const depuisCache = () => ({ pays: country, operateurs: Object.fromEntries((cache ?? []).map((r) => [r.code, { disponible: r.disponible, min: r.montant_min, max: r.montant_max }])) })
  if (frais) return { ...depuisCache(), source: 'cache' }
  try {
    const { list, raw } = await listPayoutOperators(country)
    const parCode = new Map(list.map((o) => [o.code.toUpperCase(), o]))
    const now = new Date().toISOString()
    // Réponse vide ou codes dans un format inattendu : on ne bloque personne, on garde la réponse pour analyse
    if (!codes.some((c) => parCode.has(c))) {
      console.error('payout_operators: aucun code reconnu', JSON.stringify(raw).slice(0, 2000))
      await admin.from('payout_operator_status').upsert(codes.map((code, i) => ({ code, pays: country, disponible: true, montant_min: null, montant_max: null, raw: i === 0 ? { reponse_afripay_non_reconnue: raw } : null, updated_at: now })), { onConflict: 'code' })
      return { pays: country, source: 'inconnu', operateurs: null }
    }
    const rows = codes.map((code) => {
      const o = parCode.get(code)
      return { code, pays: country, disponible: !!o && o.disponible, montant_min: o?.min ?? null, montant_max: o?.max ?? null, raw: o ? null : { absent_de_la_liste_afripay: true }, updated_at: now }
    })
    rows[0] = { ...rows[0], raw: { reponse_afripay: raw } as any }
    await admin.from('payout_operator_status').upsert(rows, { onConflict: 'code' })
    return { pays: country, source: 'afripay', operateurs: Object.fromEntries(rows.map((r) => [r.code, { disponible: r.disponible, min: r.montant_min, max: r.montant_max }])) }
  } catch (e) {
    console.error('payout_operators', (e as Error).message)
    // AfriPay injoignable : on renvoie le dernier état connu, sinon « inconnu » (le client laisse choisir)
    return (cache ?? []).length ? { ...depuisCache(), source: 'cache_ancien' } : { pays: country, source: 'inconnu', operateurs: null }
  }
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
  let lastPayoutOperator: string | null = null // opérateur de l'envoi en cours (pour le marquer indisponible si refusé)
  try {
    const body = await req.json().catch(() => ({}))
    const { action, order_id, withdrawal_id, country } = body ?? {}
    // Liste publique (aucune donnée personnelle) : disponibilité des opérateurs de retrait
    if (action === 'payout_operators') return json(await payoutOperators(String(country ?? '').toUpperCase()))
    const userClient = createClient(SUPABASE_URL, ANON_KEY, { global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } } })
    const { data: { user } } = await userClient.auth.getUser()
    if (!user) return json({ error: 'Non connecté' }, 401)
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

      lastPayoutOperator = w.operateur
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
      if (e.code === 'OPERATOR_NOT_AVAILABLE' && lastPayoutOperator) {
        await admin.from('payout_operator_status').update({ disponible: false, updated_at: new Date().toISOString() }).eq('code', lastPayoutOperator)
      }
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
