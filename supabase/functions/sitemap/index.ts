// Sitemap des kits média publics des créateurs (référencé dans robots.txt du site)
import { createClient } from 'npm:@supabase/supabase-js@2.45.4'

const SITE = 'https://kolabo.pixelpub.online'
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

Deno.serve(async () => {
  const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
  const [k, s] = await Promise.all([
    sb.from('influencer_profiles').select('user_id, username, updated_at').not('username', 'is', null).limit(45000),
    sb.from('profiles').select('id').eq('suspendu', true),
  ])
  if (k.error || s.error) { console.error(k.error ?? s.error); return new Response('error', { status: 500 }) }
  const suspendus = new Set((s.data ?? []).map((p: any) => p.id))
  const urls = (k.data ?? [])
    .filter((r: any) => !suspendus.has(r.user_id) && /^[a-z0-9._-]+$/i.test(r.username))
    .map((r: any) => `  <url><loc>${SITE}/@${esc(r.username.toLowerCase())}</loc>${r.updated_at ? `<lastmod>${new Date(r.updated_at).toISOString().slice(0, 10)}</lastmod>` : ''}<changefreq>weekly</changefreq><priority>0.7</priority></url>`)
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`
  return new Response(xml, { headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=3600' } })
})
