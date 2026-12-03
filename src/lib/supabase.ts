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
  return m || 'Une erreur est survenue'
}
