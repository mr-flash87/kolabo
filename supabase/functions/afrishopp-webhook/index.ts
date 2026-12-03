// =====================================================================
// KOLABO – Webhook AfriPay
// URL à déclarer dans AfriPay : https://<ref>.supabase.co/functions/v1/afrishopp-webhook
// Déployé sans vérification JWT (la signature AfriPay fait foi).
// =====================================================================
import { createClient } from 'npm:@supabase/supabase-js@2.45.4'
import { getPayment, verifyWebhookSignature } from '../_shared/afrishopp.ts'

const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
const ok = (t = 'ok') => new Response(t, { status: 200 })

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('Method not allowed', { status: 405 })
  const raw = await req.text()
  if (!(await verifyWebhookSignature(raw, req.headers.get('AfriPay-Signature')))) {
    console.warn('Signature AfriPay invalide')
    return new Response('invalid signature', { status: 401 })
  }
  let ev: any
  try { ev = JSON.parse(raw) } catch { return new Response('bad json', { status: 400 }) }

  // Anti-rejeu : chaque event_id n'est traité qu'une fois
  const { error: dup } = await admin.from('webhook_events').insert({ event_id: ev.event_id, event_type: ev.event_type })
  if (dup) return ok('already processed')

  try {
    if (ev.object === 'payment') {
      const { data: pay } = await admin.from('payments').select('*').eq('provider_reference', ev.transaction_id).maybeSingle()
      if (!pay) return ok('unknown payment')
      if (ev.event_type === 'payment.success') {
        const s = await getPayment(ev.transaction_id)  // double vérification côté AfriPay
        if (s.status !== 'SUCCESS' || s.amount < pay.montant) return ok('not confirmed')
        const { error } = await admin.rpc('mark_order_paid', { p_order_id: pay.order_id, p_provider_reference: pay.provider_reference, p_montant: pay.montant })
        if (error) {
          console.error('mark_order_paid', error.message)
          await admin.from('payments').update({ statut: 'a_rembourser', raw: s.raw }).eq('id', pay.id)
        }
      } else if (['payment.failed', 'payment.cancelled'].includes(ev.event_type)) {
        await admin.from('payments').update({ statut: 'echoue', raw: ev }).eq('id', pay.id).eq('statut', 'initie')
      }
    }

    if (ev.object === 'payout') {
      const { data: w } = await admin.from('withdrawals').select('*').eq('reference_provider', ev.transaction_id).maybeSingle()
      if (!w) return ok('unknown payout')
      if (ev.event_type === 'payout.success' && !['paye', 'echoue'].includes(w.statut)) {
        await admin.rpc('set_withdrawal_status', { p_id: w.id, p_statut: 'paye', p_reference: ev.transaction_id, p_note: null })
      } else if (['payout.failed', 'payout.reversed'].includes(ev.event_type)) {
        if (w.statut === 'paye') console.error('Payout annulé après succès, à régulariser :', w.id)
        else await admin.rpc('set_withdrawal_status', { p_id: w.id, p_statut: 'echoue', p_reference: ev.transaction_id, p_note: ev.failure_reason ?? 'Envoi refusé par l’opérateur' })
      }
    }
  } catch (e) {
    console.error(e)
    await admin.from('webhook_events').delete().eq('event_id', ev.event_id)  // permettra la relance AfriPay
    return new Response('error', { status: 500 })
  }
  return ok()
})
