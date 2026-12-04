// =====================================================================
// KOLABO – Adaptateur AfriPay (Afrishopp) – API v1
// Doc : https://afrishopp.online/developers/docs
// Secrets Supabase requis :
//   AFRIPAY_SECRET_KEY      afri_test_sk_… (test) ou afri_live_sk_… (production)
//   AFRIPAY_WEBHOOK_SECRET  secret de signature des webhooks
// =====================================================================

const BASE_URL = 'https://afrishopp.online/api/public/v1'
const SECRET_KEY = Deno.env.get('AFRIPAY_SECRET_KEY') ?? ''
const WEBHOOK_SECRET = Deno.env.get('AFRIPAY_WEBHOOK_SECRET') ?? ''

export const afripayConfigured = () => SECRET_KEY.startsWith('afri_')

export class AfriPayError extends Error {
  constructor(public code: string, message: string, public status: number) { super(message) }
}

async function call(path: string, method: 'GET' | 'POST', body?: unknown, idempotencyKey?: string) {
  const headers: Record<string, string> = { Authorization: `Bearer ${SECRET_KEY}`, Accept: 'application/json' }
  if (body) headers['Content-Type'] = 'application/json'
  if (idempotencyKey) headers['Idempotency-Key'] = idempotencyKey
  const res = await fetch(`${BASE_URL}${path}`, { method, headers, body: body ? JSON.stringify(body) : undefined })
  const json = await res.json().catch(() => ({}))
  if (!res.ok || json?.success === false) {
    throw new AfriPayError(json?.error?.code ?? 'HTTP_' + res.status, json?.error?.message ?? `Erreur AfriPay ${res.status}`, res.status)
  }
  return json
}

/** Crée un paiement et renvoie l'URL du checkout hébergé (valable 60 min). */
export async function createPayment(input: {
  merchantReference: string; amount: number; description: string; customerEmail?: string; returnUrl: string; metadata?: Record<string, string>
}) {
  const json = await call('/payments', 'POST', {
    amount: input.amount,
    currency: 'XOF',
    merchant_reference: input.merchantReference,
    description: input.description,
    customer_email: input.customerEmail,
    return_url: input.returnUrl,
    metadata: input.metadata,
  }, input.merchantReference)
  return { id: json.id as string, checkoutUrl: json.checkout_url as string, expiresAt: json.checkout_expires_at as string, raw: json }
}

/** Statut d'un paiement, vérifié directement auprès d'AfriPay. */
export async function getPayment(id: string) {
  const json = await call(`/payments/${encodeURIComponent(id)}`, 'GET')
  return { status: String(json.status) as 'PENDING' | 'PROCESSING' | 'SUCCESS' | 'FAILED' | 'CANCELLED', amount: Number(json.amount), raw: json }
}

/** Opérateurs de retrait (payout) proposés par AfriPay pour un pays, avec leur disponibilité.
 *  La doc ne fixe pas la forme exacte de la réponse : on lit les noms de champs les plus courants. */
export type OperateurPayout = { code: string; disponible: boolean; min: number | null; max: number | null }
export async function listPayoutOperators(country: string) {
  const json = await call(`/operators?type=payout&country=${encodeURIComponent(country)}`, 'GET')
  const arr: any[] = Array.isArray(json) ? json : (json.data ?? json.operators ?? json.items ?? json.results ?? [])
  const num = (...v: unknown[]) => { for (const x of v) { const n = Number(x); if (x != null && x !== '' && Number.isFinite(n)) return n } return null }
  const list: OperateurPayout[] = (Array.isArray(arr) ? arr : []).map((o) => {
    if (typeof o === 'string') return { code: o, disponible: true, min: null, max: null }
    const bools = [o.available, o.is_available, o.enabled, o.is_enabled, o.active, o.is_active, o.payout_enabled, o.payout_available].filter((b) => typeof b === 'boolean')
    const statut = typeof o.status === 'string' ? o.status : typeof o.availability === 'string' ? o.availability : null
    const disponible = bools.length ? bools.every(Boolean) : statut ? /^(active|available|up|enabled|operational|online|ok|open)$/i.test(statut) : true
    return {
      code: String(o.code ?? o.operator ?? o.operator_code ?? o.id ?? ''),
      disponible,
      min: num(o.min_amount, o.minimum_amount, o.amount_min, o.min, o.limits?.min, o.payout?.min_amount),
      max: num(o.max_amount, o.maximum_amount, o.amount_max, o.max, o.limits?.max, o.payout?.max_amount),
    }
  }).filter((o) => o.code)
  return { list, raw: json }
}

/** Envoie de l'argent vers un compte Mobile Money. */
export async function createPayout(input: {
  merchantReference: string; amount: number; country: string; operator: string; phone: string; name?: string
}) {
  const json = await call('/payouts', 'POST', {
    amount: input.amount,
    currency: 'XOF',
    country: input.country,
    operator: input.operator,
    recipient_phone: input.phone,
    recipient_name: input.name,
    merchant_reference: input.merchantReference,
  }, input.merchantReference)
  return { id: json.id as string, status: String(json.status), raw: json }
}

/** Vérifie l'en-tête "AfriPay-Signature: t=…,v1=…" (HMAC-SHA256 de `${t}.${corps brut}`, 5 min max). */
export async function verifyWebhookSignature(rawBody: string, header: string | null): Promise<boolean> {
  if (!WEBHOOK_SECRET || !header) return false
  const parts = Object.fromEntries(header.split(',').map((p) => {
    const i = p.indexOf('=')
    return [p.slice(0, i).trim(), p.slice(i + 1).trim()]
  }))
  const t = Number(parts.t)
  if (!t || Math.abs(Date.now() / 1000 - t) > 300) return false
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(WEBHOOK_SECRET), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  const mac = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`${t}.${rawBody}`))
  const expected = Array.from(new Uint8Array(mac)).map((b) => b.toString(16).padStart(2, '0')).join('')
  const got = String(parts.v1 ?? '').toLowerCase()
  if (expected.length !== got.length) return false
  let r = 0
  for (let i = 0; i < expected.length; i++) r |= expected.charCodeAt(i) ^ got.charCodeAt(i)
  return r === 0
}
