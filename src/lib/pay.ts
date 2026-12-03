import { supabase } from './supabase'
import { toast } from '../components/ui'

/** Lance le paiement d'une commande via l'edge function "payments" (Afrishopp ou mode sandbox) */
export async function payOrder(orderId: string) {
  const { data, error } = await supabase.functions.invoke('payments', { body: { action: 'create_payment', order_id: orderId } })
  if (error || data?.error) {
    let msg = data?.error ?? error?.message
    try { msg = (await (error as any)?.context?.json())?.error ?? msg } catch { /* ignore */ }
    toast.err(msg || 'Paiement impossible')
    return false
  }
  if (data?.simulation) toast.ok('Paiement simulé (mode test)')
  if (data?.redirect) window.location.href = data.redirect
  return true
}
