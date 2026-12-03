import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string

export const supabaseConfigured = Boolean(url && key && !url.includes('xxxx'))
export const supabase = createClient(url || 'https://placeholder.supabase.co', key || 'placeholder')

/** Upload d'une image dans <bucket>/<userId>/<uuid>.<ext> et renvoie l'URL publique */
export async function uploadImage(bucket: string, userId: string, file: File) {
  if (file.size > 5 * 1024 * 1024) throw new Error('Image trop lourde (5 Mo max)')
  const ext = (file.name.split('.').pop() || 'jpg').toLowerCase()
  const path = `${userId}/${crypto.randomUUID()}.${ext}`
  const { error } = await supabase.storage.from(bucket).upload(path, file, { contentType: file.type, upsert: false })
  if (error) throw error
  return supabase.storage.from(bucket).getPublicUrl(path).data.publicUrl
}

export function errMsg(e: unknown): string {
  if (!e) return 'Erreur inconnue'
  if (typeof e === 'string') return e
  const m = (e as { message?: string }).message
  if (!m) return 'Une erreur est survenue'
  const l = m.toLowerCase()
  if (l.includes('rate limit') || l.includes('too many') || l.includes('for security purposes')) return 'Trop de tentatives en peu de temps. Patientez quelques minutes puis réessayez.'
  if (l.includes('already registered') || l.includes('already been registered')) return 'Cet e-mail est déjà utilisé'
  if (l.includes('invalid login credentials')) return 'E-mail ou mot de passe incorrect'
  if (l.includes('email not confirmed')) return 'Confirmez d\'abord votre e-mail (vérifiez vos spams), puis reconnectez-vous.'
  if (l.includes('invalid') && l.includes('email')) return 'Adresse e-mail invalide'
  if (l.includes('password should be') || l.includes('weak password')) return 'Mot de passe trop faible (8 caractères minimum)'
  if (l.includes('error sending') && l.includes('email')) return 'Impossible d\'envoyer l\'e-mail pour le moment. Réessayez plus tard.'
  if (l.includes('failed to fetch') || l.includes('network')) return 'Connexion internet instable. Réessayez.'
  return m
}
