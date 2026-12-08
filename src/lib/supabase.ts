import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string

export const supabaseConfigured = Boolean(url && key && !url.includes('xxxx'))
export const supabase = createClient(url || 'https://placeholder.supabase.co', key || 'placeholder')

/** Réduit et compresse une image dans le navigateur (WebP, sinon JPEG). */
export async function compressImage(file: File, maxSide: number, quality = 0.8): Promise<Blob> {
  if (!file.type.startsWith('image/') || file.type === 'image/gif') return file
  try {
    const bmp = await createImageBitmap(file).catch(async () => {
      const img = new Image(); img.src = URL.createObjectURL(file); await img.decode(); return img
    })
    const w = 'naturalWidth' in bmp ? bmp.naturalWidth : bmp.width
    const h = 'naturalHeight' in bmp ? bmp.naturalHeight : bmp.height
    const r = Math.min(1, maxSide / Math.max(w, h))
    const c = document.createElement('canvas')
    c.width = Math.round(w * r); c.height = Math.round(h * r)
    const ctx = c.getContext('2d')!
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(bmp, 0, 0, c.width, c.height)
    const toBlob = (type: string) => new Promise<Blob | null>((res) => c.toBlob(res, type, quality))
    let out = await toBlob('image/webp')
    if (!out || out.type !== 'image/webp') out = await toBlob('image/jpeg')
    return out && out.size < file.size ? out : file
  } catch { return file }
}

const MAX_SIDE: Record<string, number> = { avatars: 600, stats: 1600, preuves: 1600, chat: 1600 }

/** Compresse puis envoie l'image sur le stockage Hostinger ; renvoie son URL publique. */
export async function uploadImage(bucket: string, userId: string, file: File) {
  if (file.size > 15 * 1024 * 1024) throw new Error('Image trop lourde (15 Mo max)')
  const blob = await compressImage(file, MAX_SIDE[bucket] ?? 1600)
  if (blob.size > 4 * 1024 * 1024) throw new Error('Image trop lourde, choisissez-en une plus petite')
  const { data: { session } } = await supabase.auth.getSession()
  if (!session) throw new Error('Session expirée, reconnectez-vous')

  const fd = new FormData()
  fd.append('token', session.access_token)
  fd.append('bucket', bucket)
  fd.append('file', blob, blob.type === 'image/webp' ? 'image.webp' : blob.type === 'image/jpeg' ? 'image.jpg' : file.name)
  let res: Response | null = null
  try { res = await fetch('/m/upload.php', { method: 'POST', body: fd }) } catch { res = null }
  if (res) {
    const j = await res.json().catch(() => null) as { url?: string; error?: string } | null
    if (res.ok && j?.url) return j.url
    if (res.status >= 400 && res.status < 500 && j?.error) throw new Error(j.error)
  }
  // Secours : stockage Supabase si le serveur d'images ne répond pas
  const ext = blob.type === 'image/webp' ? 'webp' : blob.type === 'image/jpeg' ? 'jpg' : (file.name.split('.').pop() || 'jpg').toLowerCase()
  const path = `${userId}/${crypto.randomUUID()}.${ext}`
  const { error } = await supabase.storage.from(bucket).upload(path, blob, { contentType: blob.type || file.type, upsert: false })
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
