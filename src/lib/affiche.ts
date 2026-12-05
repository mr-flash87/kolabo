// Dessin des affiches « Nouvelle campagne » (canvas), formats post 4:5 et story 9:16.

export type FormatAffiche = 'post' | 'story'
export type DonneesAffiche = {
  marque: string; titre: string; budget: number; places: number
  plats: string[]; niche: string; pays: string; date: string; accroche: string
}
export type ImagesAffiche = { photo: HTMLImageElement | null; mark: HTMLImageElement | null; logos: Record<string, HTMLImageElement | null> }

export const TAILLES: Record<FormatAffiche, { w: number; h: number }> = { post: { w: 1080, h: 1350 }, story: { w: 1080, h: 1920 } }

const PL: Record<string, string> = { tiktok: 'TikTok', instagram: 'Instagram', facebook: 'Facebook', youtube: 'YouTube', snapchat: 'Snapchat', x: 'X' }
const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre']

export const fmtNombre = (n: number) => String(Math.round(+n || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ')
export const fmtDate = (v: string) => { if (!v) return ''; const [, m, j] = v.slice(0, 10).split('-').map(Number); return `${j} ${MOIS[m - 1]}` }
export const nomsPlateformes = (p: string[]) => { const n = p.map((k) => PL[k] ?? k); return n.length < 2 ? (n[0] || '') : n.slice(0, -1).join(', ') + ' ou ' + n[n.length - 1] }
export const accrocheAuto = (d: Pick<DonneesAffiche, 'marque' | 'places' | 'plats'>) =>
  `${d.marque || 'Une marque'} cherche ${d.places} créateur${d.places > 1 ? 's' : ''}${d.plats.length === 1 ? ' ' + nomsPlateformes(d.plats) : ''} !`

export function legende(d: DonneesAffiche) {
  const p = d.plats.length ? nomsPlateformes(d.plats) : 'tous réseaux'
  const tags = d.plats.map((k) => ' #' + (PL[k] ?? k).replace(/\s/g, '')).join('')
  return `🔥 NOUVELLE CAMPAGNE DISPO SUR KOLABO 🔥

${d.marque || 'Une marque'} cherche ${d.places} créateur${d.places > 1 ? 's' : ''} ${p} pour : ${d.titre || 'sa nouvelle campagne'}

💰 Budget : ${fmtNombre(d.budget)} FCFA par créateur${d.niche ? `\n🎯 Niche : ${d.niche}` : ''}${d.pays ? `\n📍 Pays : ${d.pays}` : ''}${d.date ? `\n⏳ Date limite : ${fmtDate(d.date)}` : ''}

👉 Postule maintenant sur kolabo.pixelpub.online
Inscription gratuite · Argent sécurisé avant de commencer · Paiement en Mobile Money 📲

#KOLABO #Influenceur #CréateurDeContenu #Campagne${tags} #AfriqueDeLOuest`
}

type Ctx = CanvasRenderingContext2D
function rr(x: Ctx, X: number, Y: number, w: number, h: number, r: number) {
  x.beginPath(); x.moveTo(X + r, Y); x.arcTo(X + w, Y, X + w, Y + h, r); x.arcTo(X + w, Y + h, X, Y + h, r); x.arcTo(X, Y + h, X, Y, r); x.arcTo(X, Y, X + w, Y, r); x.closePath()
}
function wrap(x: Ctx, t: string, maxW: number) {
  const L: string[] = []; let l = ''
  for (const m of t.split(/\s+/)) { const tt = l ? l + ' ' + m : m; if (x.measureText(tt).width > maxW && l) { L.push(l); l = m } else l = tt }
  if (l) L.push(l); return L
}
function fit(x: Ctx, t: string, maxW: number, size: number, weight: number) {
  let s = size; do { x.font = `${weight} ${s}px Urbanist`; if (x.measureText(t).width <= maxW) break; s -= 2 } while (s > 14); return s
}
function ell(x: Ctx, t: string, maxW: number) {
  if (x.measureText(t).width <= maxW) return t
  while (t && x.measureText(t + '…').width > maxW) t = t.slice(0, -1); return t + '…'
}
function insta(x: Ctx, X: number, Y: number, s: number) {
  const g = x.createLinearGradient(X, Y + s, X + s, Y)
  g.addColorStop(0, '#FEDA75'); g.addColorStop(.35, '#FA7E1E'); g.addColorStop(.65, '#D62976'); g.addColorStop(1, '#4F5BD5')
  x.fillStyle = g; rr(x, X, Y, s, s, s * .28); x.fill()
  x.strokeStyle = '#fff'; x.lineWidth = s * .08; rr(x, X + s * .2, Y + s * .2, s * .6, s * .6, s * .18); x.stroke()
  x.beginPath(); x.arc(X + s / 2, Y + s / 2, s * .15, 0, 7); x.stroke()
  x.fillStyle = '#fff'; x.beginPath(); x.arc(X + s * .69, Y + s * .31, s * .045, 0, 7); x.fill()
}
function tuile(x: Ctx, img: ImagesAffiche, k: string, cx: number, cy: number, s: number, rot: number) {
  x.save(); x.translate(cx, cy); x.rotate(rot * Math.PI / 180)
  x.shadowColor = 'rgba(19,40,110,.35)'; x.shadowBlur = 34; x.shadowOffsetY = 14
  x.fillStyle = '#fff'; rr(x, -s / 2, -s / 2, s, s, s * .27); x.fill(); x.shadowColor = 'transparent'
  const i = s * .66, l = img.logos[k]
  if (k === 'instagram') insta(x, -i / 2, -i / 2, i); else if (l) x.drawImage(l, -i / 2, -i / 2, i, i)
  x.restore()
}

// Placement des éléments pour chaque format
const MISE = {
  post: { headY: 95, chipY: 200, titre: { top: 292, maxW: 610, size: 70, max: 4 }, budget: { x: 720, y: 236, w: 300, h: 206, apres: false }, photoW: 820, minTop: 560,
    tuiles: [[110, 610, 104, -10], [990, 560, 88, 10], [1000, 960, 94, 8], [160, 800, 80, 7]], carteBas: 1196, carteW: 490, cta: { y: 1220, w: 600, h: 84, size: 30 } },
  story: { headY: 175, chipY: 290, titre: { top: 380, maxW: 960, size: 96, max: 4 }, budget: { x: 60, y: 0, w: 400, h: 206, apres: true }, photoW: 1000, minTop: 900,
    tuiles: [[960, 900, 120, 10], [110, 1130, 104, -10], [1000, 1380, 110, 8], [600, 990, 86, -6]], carteBas: 1600, carteW: 540, cta: { y: 1640, w: 1000, h: 104, size: 40 } },
} as const

export function dessiner(cv: HTMLCanvasElement, fmt: FormatAffiche, d: DonneesAffiche, img: ImagesAffiche) {
  const { w: W, h: H } = TAILLES[fmt], M = MISE[fmt]
  cv.width = W; cv.height = H
  const x = cv.getContext('2d')!
  const acc = d.accroche.trim() || accrocheAuto(d)

  const bg = x.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#F2F6FF'); bg.addColorStop(1, '#D6E3FF'); x.fillStyle = bg; x.fillRect(0, 0, W, H)
  const rg = x.createRadialGradient(760, H * .66, 50, 760, H * .66, 700); rg.addColorStop(0, 'rgba(77,125,255,.22)'); rg.addColorStop(1, 'rgba(77,125,255,0)'); x.fillStyle = rg; x.fillRect(0, 0, W, H)
  let s = 7; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647
  x.fillStyle = 'rgba(14,26,107,.035)'; for (let i = 0; i < 6000; i++) x.fillRect(rnd() * W, rnd() * H, 1.6, 1.6)

  // En-tête
  x.fillStyle = 'rgba(255,255,255,.7)'; rr(x, 48, M.headY - 43, 268, 84, 42); x.fill()
  if (img.mark) x.drawImage(img.mark, 62, M.headY - 33, 64, 64)
  x.textBaseline = 'middle'; x.fillStyle = '#141A33'; x.font = '800 42px Urbanist'; x.fillText('kolabo', 140, M.headY)
  x.textAlign = 'right'; x.font = '700 26px Urbanist'; x.fillStyle = '#0E1A6B'; x.fillText('kolabo.pixelpub.online', 1032, M.headY); x.textAlign = 'left'

  // Badge
  x.font = '800 26px Urbanist'; const cw = x.measureText('Nouvelle campagne').width + 56
  x.fillStyle = '#235BF7'; rr(x, 60, M.chipY, cw, 52, 26); x.fill()
  x.fillStyle = '#fff'; x.beginPath(); x.arc(84, M.chipY + 26, 6, 0, 7); x.fill(); x.fillText('Nouvelle campagne', 100, M.chipY + 27)

  // Accroche
  let fs = M.titre.size, L: string[]
  do { x.font = `800 ${fs}px Urbanist`; L = wrap(x, acc, M.titre.maxW); fs -= 4 } while (L.length > M.titre.max && fs > 36)
  fs += 4; const lh = fs * 1.06, top = M.titre.top
  const hg = x.createLinearGradient(0, top, 0, top + lh * L.length); hg.addColorStop(0, '#0E1A6B'); hg.addColorStop(1, '#235BF7')
  x.fillStyle = hg; x.textBaseline = 'top'; L.forEach((l, i) => x.fillText(l, 60, top + i * lh))
  const finTitre = top + lh * L.length

  // Cadre budget
  const B = M.budget, by = B.apres ? finTitre + 40 : B.y, bc = B.x + B.w / 2
  x.fillStyle = 'rgba(255,255,255,.62)'; rr(x, B.x, by, B.w, B.h, 40); x.fill(); x.strokeStyle = '#0E1A6B'; x.lineWidth = 2.5; x.stroke()
  x.textAlign = 'center'; x.fillStyle = '#5A6485'; x.font = '700 26px Urbanist'; x.fillText('Budget', bc, by + 30)
  const amt = fmtNombre(d.budget) + ' F', af = fit(x, amt, B.w - 40, 64, 800)
  x.fillStyle = '#235BF7'; x.fillText(amt, bc, by + 68 + (64 - af) / 2)
  x.fillStyle = '#141A33'; x.font = '600 26px Urbanist'; x.fillText('par créateur', bc, by + 148)
  if (fmt === 'story' && d.date) { // 2e cadre : date limite
    const dx = B.x + B.w + 40, dw = 1020 - dx, dc = dx + dw / 2
    x.fillStyle = '#0E1A6B'; rr(x, dx, by, dw, B.h, 40); x.fill()
    x.fillStyle = 'rgba(255,255,255,.75)'; x.font = '700 26px Urbanist'; x.fillText('Date limite', dc, by + 30)
    const dt = fmtDate(d.date), df = fit(x, dt, dw - 40, 56, 800); x.fillStyle = '#FFC21A'; x.fillText(dt, dc, by + 72 + (56 - df) / 2)
    x.fillStyle = '#fff'; x.font = '600 26px Urbanist'; x.fillText('pour postuler', dc, by + 148)
  }
  x.textAlign = 'left'

  // Photo + anneau (derrière puis devant)
  const P = img.photo
  let pw = M.photoW, ph = P ? pw * P.height / P.width : pw
  const minTop = Math.max(M.minTop, B.apres ? by + B.h + 20 : 0)
  const sc = Math.min(1, (H - minTop) / ph); pw *= sc; ph *= sc
  const px = 1060 - pw, py = H - ph
  const ring = (a0: number, a1: number) => {
    const g = x.createLinearGradient(px, 0, px + pw * 1.1, 0); g.addColorStop(0, '#FF6A00'); g.addColorStop(1, '#FFC21A')
    x.strokeStyle = g; x.lineWidth = 15; x.lineCap = 'round'; x.beginPath()
    x.ellipse(px + pw * .55, py + ph * .6, pw * .54, pw * .16, -.22, a0, a1); x.stroke()
  }
  ring(Math.PI, 2 * Math.PI)
  if (P) x.drawImage(P, px, py, pw, ph)
  ring(0, Math.PI)

  d.plats.slice(0, 4).forEach((k, i) => { const [tx, ty, ts, tr] = M.tuiles[i]; tuile(x, img, k, tx, ty, ts, tr) })

  // Carte détails
  const rows = ([['Campagne', d.titre], ['Niche', d.niche], ['Pays', d.pays], ['Date limite', fmtDate(d.date)], ['Places', d.places + ' créateur' + (d.places > 1 ? 's' : '')]] as [string, string][]).filter((r) => r[1])
  const ch = 36 + rows.length * 52, cy = M.carteBas - ch, cW = M.carteW
  x.shadowColor = 'rgba(19,40,110,.35)'; x.shadowBlur = 40; x.shadowOffsetY = 16
  x.fillStyle = 'rgba(255,255,255,.95)'; rr(x, 40, cy, cW, ch, 28); x.fill(); x.shadowColor = 'transparent'
  x.textBaseline = 'middle'
  rows.forEach(([k, t], i) => {
    const yy = cy + 44 + i * 52
    x.font = '600 22px Urbanist'; x.fillStyle = '#5A6485'; x.fillText(k, 68, yy)
    const vf = Math.max(19, fit(x, t, cW - 190, 24, 800)); x.font = `800 ${vf}px Urbanist`; x.fillStyle = '#141A33'; x.fillText(ell(x, t, cW - 190), 196, yy)
    if (i < rows.length - 1) { x.fillStyle = '#E3E8F5'; x.fillRect(68, yy + 26, cW - 56, 1.5) }
  })

  // Appel à l'action
  const C = M.cta
  x.fillStyle = '#0E1A6B'; rr(x, 40, C.y, C.w, C.h, C.h / 2); x.fill()
  x.fillStyle = '#fff'; x.font = `800 ${C.size}px Urbanist`
  if (fmt === 'story') { x.textAlign = 'center'; x.fillText('Postule sur kolabo.pixelpub.online', 40 + C.w / 2, C.y + C.h / 2 + 2); x.textAlign = 'left' }
  else x.fillText('Postule sur kolabo.pixelpub.online', 72, C.y + C.h / 2 + 1)
  x.textBaseline = 'alphabetic'
}

export const chargerImage = (src: string) => new Promise<HTMLImageElement | null>((r) => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = src })
