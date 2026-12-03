import { useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight, BadgeCheck, BarChart3, Building2, CheckCircle2, ChevronDown, Copy, Globe, Link2, Lock, Megaphone, Menu,
  MessageCircle, Search, ShieldAlert, ShieldCheck, Sparkles, Star, Wallet, X, Zap,
} from 'lucide-react'
import Logo from '../components/Logo'
import { AnnonceBar } from '../components/Annonce'
import { SETTINGS, pct, useSettings } from '../lib/settings'
import { calcOffre } from '../lib/constants'
import { fcfa } from '../lib/format'

/* ---------- Petits éléments ---------- */
const Blue = ({ children }: { children: ReactNode }) => <span className="text-brand-700">{children}</span>
const Wrap = ({ children, className = '' }: { children: ReactNode; className?: string }) => <div className={`mx-auto w-full max-w-6xl px-4 md:px-6 ${className}`}>{children}</div>

function Eyebrow({ children, dark = false }: { children: ReactNode; dark?: boolean }) {
  return <span className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-bold uppercase tracking-wider ${dark ? 'bg-white/10 text-brand-200' : 'bg-brand-50 text-brand-700 dark:bg-brand-900/30'}`}>{children}</span>
}
function Titre({ eyebrow, children, sub, left = false, dark = false }: { eyebrow: ReactNode; children: ReactNode; sub?: string; left?: boolean; dark?: boolean }) {
  return (
    <div className={left ? 'max-w-xl' : 'mx-auto max-w-2xl text-center'}>
      <Eyebrow dark={dark}>{eyebrow}</Eyebrow>
      <h2 className="mt-4 text-[2.1rem] font-extrabold leading-[1.08] tracking-tight md:text-5xl">{children}</h2>
      {sub && <p className={`mt-4 text-base font-medium md:text-lg ${dark ? 'text-white/60' : 'text-ink-muted'}`}>{sub}</p>}
    </div>
  )
}

const LIENS = [['Fonctionnalités', '#fonctionnalites'], ['Comment ça marche', '#comment'], ['Sécurité', '#securite'], ['Tarifs', '#tarifs'], ['FAQ', '#faq']]
const PAIEMENTS: [string, string][] = [['Wave', '#1DC4FF'], ['Orange Money', '#FF7900'], ['MTN MoMo', '#FFCC00'], ['Moov Money', '#0066B3'], ['Free Money', '#E3001B']]
const RESEAUX: [string, string][] = [['TikTok', '#111827'], ['Instagram', 'linear-gradient(135deg,#F58529,#DD2A7B,#8134AF)'], ['YouTube', '#FF0000'], ['Snapchat', '#FFFC00'], ['Facebook', '#1877F2']]

/* ---------- Navigation ---------- */
function Nav() {
  const [open, setOpen] = useState(false)
  return (
    <header className="sticky top-0 z-40 border-b border-line/70 bg-white/85 backdrop-blur-xl dark:border-slate-800 dark:bg-[#0B0F1A]/85">
      <Wrap className="flex h-16 items-center justify-between gap-4">
        <Link to="/" aria-label="KOLABO"><Logo size={30} /></Link>
        <nav className="hidden items-center gap-1 text-sm font-semibold text-ink-soft lg:flex">
          {LIENS.map(([a, h]) => <a key={h} href={h} className="rounded-full px-3.5 py-2 transition hover:bg-panel hover:text-ink dark:hover:bg-slate-800">{a}</a>)}
        </nav>
        <div className="flex items-center gap-2">
          <Link to="/connexion" className="hidden rounded-full px-4 py-2 text-sm font-bold text-ink hover:bg-panel sm:inline-flex dark:text-white dark:hover:bg-slate-800">Se connecter</Link>
          <Link to="/inscription" className="btn-primary !px-4 !py-2.5 text-sm">Commencer <ArrowRight className="h-4 w-4" /></Link>
          <button onClick={() => setOpen(!open)} aria-label="Menu" className="flex h-10 w-10 items-center justify-center rounded-full border border-line lg:hidden dark:border-slate-700">
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </Wrap>
      {open && (
        <div className="border-t border-line bg-white px-4 pb-5 pt-2 lg:hidden dark:border-slate-800 dark:bg-[#0B0F1A]">
          {LIENS.map(([a, h]) => <a key={h} href={h} onClick={() => setOpen(false)} className="flex items-center justify-between border-b border-line/60 py-3.5 font-semibold dark:border-slate-800">{a}<ArrowRight className="h-4 w-4 text-ink-muted" /></a>)}
          <Link to="/connexion" className="btn-ghost mt-4 w-full py-3">Se connecter</Link>
        </div>
      )}
    </header>
  )
}

/* ---------- Visuel du héro ---------- */
function HeroVisual() {
  return (
    <div className="relative mx-auto w-full max-w-[520px] pb-20 pt-6">
      <div className="absolute inset-6 -z-0 rounded-[3rem] bg-gradient-to-br from-brand-400/30 via-brand-700/20 to-transparent blur-3xl" />
      {/* Carte media kit */}
      <div className="relative mx-auto w-[86%] overflow-hidden rounded-[2rem] border border-line bg-white shadow-float dark:border-slate-700 dark:bg-slate-900">
        <div className="h-24 bg-gradient-to-br from-brand-500 via-brand-700 to-brand-900 md:h-28">
          <div className="dot-grid h-full w-full opacity-30" />
        </div>
        <div className="px-5 pb-5">
          <div className="-mt-10 flex items-end justify-between">
            <div className="h-20 w-20 rounded-full border-4 border-white bg-gradient-to-br from-orange-300 to-rose-400 dark:border-slate-900" />
            <span className="mb-1 inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-700"><span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />Disponible</span>
          </div>
          <p className="mt-2 text-lg font-extrabold">Aïcha Koné <BadgeCheck className="inline h-5 w-5 fill-brand-700 text-white" /></p>
          <p className="text-xs font-medium text-ink-muted">Lifestyle · Food · Abidjan 🇨🇮</p>
          <div className="mt-4 grid grid-cols-3 gap-2 text-center">
            {[['245 K', 'TikTok'], ['82 K', 'Instagram'], ['6,4 %', 'Engagement']].map(([a, b]) => (
              <div key={b} className="rounded-2xl bg-panel py-2.5 dark:bg-slate-800"><p className="font-extrabold">{a}</p><p className="text-[10px] font-semibold text-ink-muted">{b}</p></div>
            ))}
          </div>
          <div className="mt-3 flex items-center justify-between rounded-2xl border border-line px-4 py-3 text-sm dark:border-slate-700">
            <span className="font-semibold">Vidéo TikTok sponsorisée</span><span className="font-extrabold text-brand-700">75 000 F</span>
          </div>
        </div>
      </div>
      {/* Paiement sécurisé */}
      <div className="floaty absolute bottom-0 left-0 w-[200px] rounded-2xl border border-line bg-white p-3.5 shadow-float md:w-[215px] dark:border-slate-700 dark:bg-slate-900">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600"><Lock className="h-4 w-4" /></span>
          <div><p className="text-[11px] font-semibold text-ink-muted">Paiement sécurisé</p><p className="text-sm font-extrabold">78 750 F</p></div>
        </div>
        <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-panel"><div className="h-full w-2/3 rounded-full bg-gradient-to-r from-emerald-400 to-emerald-600" /></div>
        <p className="mt-1.5 text-[10px] font-semibold text-ink-muted">En séquestre · libéré à la validation</p>
      </div>
      {/* Notification */}
      <div className="floaty absolute -right-1 top-0 w-[200px] rounded-2xl bg-ink p-3 text-white shadow-float [animation-delay:.8s] sm:right-0 md:w-[220px]">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-700"><Sparkles className="h-4 w-4" /></span>
          <div className="min-w-0"><p className="truncate text-xs font-bold">Nouvelle commande</p><p className="truncate text-[11px] text-white/60">Jus Bon SARL · 75 000 F</p></div>
        </div>
      </div>
      {/* Avis */}
      <div className="floaty absolute bottom-3 right-0 hidden w-[200px] rounded-2xl border border-line bg-white p-3 shadow-float [animation-delay:1.4s] sm:block dark:border-slate-700 dark:bg-slate-900">
        <div className="flex gap-0.5">{Array.from({ length: 5 }).map((_, i) => <Star key={i} className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />)}</div>
        <p className="mt-1.5 text-[11px] font-semibold leading-snug">« Vidéo livrée en 48 h, +30 % de ventes. »</p>
        <p className="mt-1 text-[10px] text-ink-muted">Marque · Dakar 🇸🇳</p>
      </div>
    </div>
  )
}

/* ---------- Simulateur de tarifs ---------- */
function Simulateur() {
  const [prix, setPrix] = useState(50000)
  const o = calcOffre(prix)
  return (
    <div className="rounded-4xl border border-line bg-white p-6 shadow-soft md:p-8 dark:border-slate-800 dark:bg-slate-900">
      <div className="flex items-center justify-between gap-4">
        <p className="font-extrabold">Simulez une collaboration</p>
        <span className="rounded-full bg-panel px-3 py-1 text-xs font-bold text-ink-muted dark:bg-slate-800">Exemple</span>
      </div>
      <p className="mt-6 text-sm font-semibold text-ink-muted">Prix de la prestation</p>
      <p className="text-4xl font-extrabold tracking-tight">{fcfa(prix)}</p>
      <input type="range" min={5000} max={500000} step={5000} value={prix} onChange={(e) => setPrix(Number(e.target.value))}
        className="mt-4 w-full accent-brand-700" aria-label="Prix de la prestation" />
      <div className="mt-1 flex justify-between text-[11px] font-semibold text-ink-muted"><span>5 000 F</span><span>500 000 F</span></div>
      <div className="mt-6 grid gap-3 sm:grid-cols-2">
        <div className="rounded-2xl bg-panel p-4 dark:bg-slate-800">
          <p className="flex items-center gap-1.5 text-xs font-bold text-ink-muted"><Building2 className="h-3.5 w-3.5" />L'entreprise paie</p>
          <p className="mt-1 text-xl font-extrabold">{fcfa(o.total)}</p>
          <p className="text-[11px] font-medium text-ink-muted">dont {fcfa(o.frais)} de frais</p>
        </div>
        <div className="rounded-2xl bg-gradient-to-br from-brand-600 to-brand-800 p-4 text-white shadow-glow">
          <p className="flex items-center gap-1.5 text-xs font-bold text-white/70"><Sparkles className="h-3.5 w-3.5" />Le créateur reçoit</p>
          <p className="mt-1 text-xl font-extrabold">{fcfa(o.net)}</p>
          <p className="text-[11px] font-medium text-white/70">sur son Mobile Money</p>
        </div>
      </div>
    </div>
  )
}

/* ---------- Aperçu media kit ---------- */
function MediaKitPreview() {
  return (
    <div className="relative mx-auto w-full max-w-[320px] rounded-[2.5rem] border-[10px] border-ink bg-white p-4 shadow-float">
      <div className="mx-auto mb-3 h-1.5 w-16 rounded-full bg-slate-200" />
      <div className="h-20 rounded-2xl bg-gradient-to-br from-brand-500 to-brand-800" />
      <div className="-mt-8 ml-3 h-16 w-16 rounded-full border-4 border-white bg-gradient-to-br from-orange-300 to-rose-400" />
      <p className="mt-2 font-extrabold">Aïcha Koné <BadgeCheck className="inline h-4 w-4 fill-brand-700 text-white" /></p>
      <p className="text-xs font-medium text-ink-muted">kolabo.com/@aicha · Abidjan</p>
      <div className="mt-3 flex gap-1.5">{['Food', 'Lifestyle', 'Beauté'].map((n) => <span key={n} className="chip !px-2 !py-0.5 !text-[10px]">{n}</span>)}</div>
      <div className="mt-3 grid grid-cols-3 gap-2 text-center">
        {[['245 K', 'TikTok'], ['82 K', 'Insta'], ['6,4 %', 'Engag.']].map(([a, b]) => (
          <div key={b} className="rounded-xl bg-panel py-2"><p className="text-sm font-extrabold">{a}</p><p className="text-[10px] font-semibold text-ink-muted">{b}</p></div>
        ))}
      </div>
      <div className="mt-3 space-y-1.5">
        {[['Vidéo TikTok', '75 000'], ['3 stories Instagram', '35 000']].map(([a, b]) => (
          <div key={a} className="flex justify-between rounded-xl border border-line px-3 py-2 text-xs"><span className="font-semibold">{a}</span><span className="font-extrabold text-brand-700">{b} F</span></div>
        ))}
      </div>
      <div className="mt-3 rounded-full bg-brand-700 py-2.5 text-center text-xs font-bold text-white shadow-glow">Contacter / Commander</div>
    </div>
  )
}


/* ---------- FAQ ---------- */
const faq = () => [
  ['Combien coûte KOLABO ?', `L'inscription est gratuite. Nous prélevons ${pct(SETTINGS.commission_influenceur_pct)} sur les gains de l'influenceur et ${pct(SETTINGS.frais_entreprise_pct)} de frais de service à l'entreprise, uniquement quand une collaboration est payée.`],
  ['Comment mon argent est-il protégé ?', `Le paiement de l'entreprise est bloqué par KOLABO. Il n'est libéré à l'influenceur qu'une fois la prestation livrée et validée, ou automatiquement ${SETTINGS.delai_validation_h} h après la livraison sans réclamation.`],
  ['Comment sont vérifiées les statistiques ?', "Les influenceurs envoient des captures de leurs statistiques des 30 derniers jours. Notre équipe les contrôle avant de les afficher et attribue le badge Vérifié."],
  ['Comment retirer mes gains ?', `Depuis « Mes gains », vers Orange Money, MTN MoMo, Moov Money, Wave ou Free Money selon votre pays, à partir de ${fcfa(SETTINGS.retrait_min)}.`],
  ['Que se passe-t-il en cas de problème ?', "L'entreprise peut ouvrir un litige. L'équipe KOLABO examine la discussion, le brief et les preuves, puis décide de libérer, partager ou rembourser les fonds."],
  ['Puis-je payer ou être payé en dehors de KOLABO ?', "Non. Les paiements hors plateforme ne sont couverts par aucune garantie et les coordonnées sont masquées automatiquement dans la messagerie."],
]
function Faq() {
  const [open, setOpen] = useState<number | null>(0)
  return (
    <div className="divide-y divide-line overflow-hidden rounded-4xl border border-line bg-white shadow-soft dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
      {faq().map(([q, a], i) => (
        <div key={q}>
          <button onClick={() => setOpen(open === i ? null : i)} aria-expanded={open === i} className="flex w-full items-center justify-between gap-4 px-5 py-5 text-left font-bold md:px-7">
            {q}
            <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition ${open === i ? 'bg-brand-700 text-white' : 'bg-panel text-ink-muted dark:bg-slate-800'}`}><ChevronDown className={`h-4 w-4 transition ${open === i ? 'rotate-180' : ''}`} /></span>
          </button>
          {open === i && <p className="-mt-1 px-5 pb-6 pr-14 font-medium leading-relaxed text-ink-muted md:px-7">{a}</p>}
        </div>
      ))}
    </div>
  )
}

/* ---------- Page ---------- */
export default function Landing() {
  const st = useSettings()
  return (
    <div className="min-h-screen overflow-x-hidden bg-white text-ink dark:bg-[#0B0F1A] dark:text-white">
      <Nav />
      <AnnonceBar className="mx-auto mt-3 max-w-4xl px-4" />

      {/* Héro */}
      <section className="relative overflow-hidden">
        <div className="dot-grid absolute inset-0 opacity-40 [mask-image:radial-gradient(ellipse_at_top,black,transparent_70%)]" />
        <div className="absolute -top-40 left-1/2 h-[480px] w-[900px] -translate-x-1/2 rounded-full bg-brand-500/10 blur-3xl" />
        <Wrap className="relative grid items-center gap-12 pb-16 pt-10 md:pt-16 lg:grid-cols-[1.05fr_1fr] lg:gap-8 lg:pb-24 lg:pt-20">
          <div className="text-center lg:text-left">
            <span className="inline-flex items-center gap-2 rounded-full border border-line bg-white py-1 pl-1 pr-3 text-xs font-semibold shadow-soft dark:border-slate-700 dark:bg-slate-900">
              <span className="rounded-full bg-brand-700 px-2 py-0.5 text-[10px] font-bold uppercase text-white">Nouveau</span>
              La plateforme d'influence de l'Afrique de l'Ouest
            </span>
            <h1 className="mt-6 text-[2.6rem] font-extrabold leading-[1.02] tracking-tight sm:text-6xl lg:text-[3.9rem]">
              Créateurs et marques, <span className="relative whitespace-nowrap text-brand-700">enfin réunis<svg className="absolute -bottom-2 left-0 w-full" viewBox="0 0 300 12" fill="none" preserveAspectRatio="none"><path d="M2 9C80 3 220 2 298 7" stroke="#93B1FF" strokeWidth="4" strokeLinecap="round" /></svg></span>.
            </h1>
            <p className="mx-auto mt-6 max-w-xl text-lg font-medium leading-relaxed text-ink-muted lg:mx-0">
              Trouvez les bons influenceurs, discutez, commandez et payez par Mobile Money. L'argent reste bloqué jusqu'à la livraison : <b className="text-ink dark:text-white">zéro arnaque, des deux côtés.</b>
            </p>
            <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row lg:justify-start">
              <Link to="/inscription?role=influenceur" className="btn-primary px-7 py-4 text-base"><Sparkles className="h-5 w-5" />Je suis créateur</Link>
              <Link to="/inscription?role=entreprise" className="btn-accent px-7 py-4 text-base"><Building2 className="h-5 w-5" />Je suis une marque</Link>
            </div>
            <ul className="mt-8 flex flex-wrap justify-center gap-x-6 gap-y-2 text-sm font-semibold text-ink-soft lg:justify-start dark:text-slate-300">
              {['Inscription gratuite', 'Paiement Mobile Money', 'Profils vérifiés'].map((t) => <li key={t} className="flex items-center gap-1.5"><CheckCircle2 className="h-4 w-4 text-emerald-500" />{t}</li>)}
            </ul>
          </div>
          <HeroVisual />
        </Wrap>
      </section>

      {/* Bande logos */}
      <section className="border-y border-line bg-panel/60 py-8 dark:border-slate-800 dark:bg-slate-900/40">
        <Wrap className="grid gap-6 md:grid-cols-2 md:gap-10">
          {[['Payez et encaissez avec', PAIEMENTS], ['Pour les créateurs sur', RESEAUX]].map(([t, l]) => (
            <div key={t as string}>
              <p className="mb-3 text-center text-xs font-bold uppercase tracking-wider text-ink-muted md:text-left">{t as string}</p>
              <div className="flex flex-wrap justify-center gap-2 md:justify-start">
                {(l as [string, string][]).map(([n, c]) => (
                  <span key={n} className="inline-flex items-center gap-2 rounded-full border border-line bg-white px-3 py-1.5 text-sm font-bold dark:border-slate-700 dark:bg-slate-900"><span className="h-3.5 w-3.5 rounded-[5px]" style={{ background: c }} />{n}</span>
                ))}
              </div>
            </div>
          ))}
        </Wrap>
      </section>

      {/* Chiffres clés */}
      <section className="py-16 md:py-20">
        <Wrap><div className="grid grid-cols-2 gap-px overflow-hidden rounded-4xl border border-line bg-line md:grid-cols-4 dark:border-slate-800 dark:bg-slate-800">
          {[
            ['0 F', "pour s'inscrire", 'Créateurs et marques'],
            [pct(st.commission_influenceur_pct), 'de commission', 'Seulement si vous êtes payé'],
            [`${st.delai_validation_h} h`, 'validation auto', 'Après livraison sans litige'],
            ['5', 'Mobile Money', 'Wave, Orange, MTN, Moov, Free'],
          ].map(([v, l, d]) => (
            <div key={l} className="bg-white p-5 md:p-8 dark:bg-[#0B0F1A]">
              <p className="text-3xl font-extrabold tracking-tight text-brand-700 md:text-5xl">{v}</p>
              <p className="mt-1 font-bold">{l}</p>
              <p className="mt-0.5 text-xs font-medium text-ink-muted md:text-sm">{d}</p>
            </div>
          ))}
        </div></Wrap>
      </section>

      {/* Media kit */}
      <section className="bg-canvas/60 py-20 md:py-28 dark:bg-slate-900/40">
        <Wrap className="grid items-center gap-14 lg:grid-cols-2">
          <div className="order-2 lg:order-1"><MediaKitPreview /></div>
          <div className="order-1 lg:order-2">
            <Titre left eyebrow={<><Link2 className="h-3.5 w-3.5" />Pour les créateurs</>} sub="Votre profil pro, prêt à partager dans votre bio TikTok, Instagram ou WhatsApp.">
              Créez. Partagez. <Blue>Encaissez.</Blue>
            </Titre>
            <ol className="mt-10 space-y-2">
              {[
                ['Créez votre media kit', 'Réseaux, abonnés, statistiques des 30 derniers jours et tarifs.'],
                ['Partagez votre lien', 'Un seul lien, toutes vos infos pour les marques.'],
                ['Recevez des demandes', "Les marques vous écrivent, vous envoyez l'offre dans le chat."],
                ['Livrez et encaissez', 'Une fois la vidéo validée, retirez vers votre Mobile Money.'],
              ].map(([t, d], i) => (
                <li key={t} className="flex gap-4 rounded-2xl p-3 transition hover:bg-white hover:shadow-soft dark:hover:bg-slate-900">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-700 font-extrabold text-white shadow-glow">{i + 1}</span>
                  <div><p className="font-extrabold">{t}</p><p className="text-sm font-medium text-ink-muted">{d}</p></div>
                </li>
              ))}
            </ol>
            <Link to="/inscription?role=influenceur" className="btn-primary mt-8 px-6 py-3.5">Créer mon media kit gratuitement <ArrowRight className="h-4 w-4" /></Link>
          </div>
        </Wrap>
      </section>

      {/* Fonctionnalités (bento) */}
      <section id="fonctionnalites" className="scroll-mt-20 py-20 md:py-28">
        <Wrap>
          <Titre eyebrow={<><Sparkles className="h-3.5 w-3.5" />Fonctionnalités</>} sub="Tout ce qu'il faut pour collaborer en Afrique de l'Ouest, sans rien de compliqué.">
            Pensé pour <Blue>collaborer</Blue>
          </Titre>
          <div className="mt-14 grid gap-4 md:grid-cols-3">
            <div className="card flex flex-col p-6">
              <div className="mb-6 flex h-40 items-end justify-center rounded-2xl bg-panel pt-6 dark:bg-slate-800">
                <div className="h-36 w-28 rounded-t-2xl border-[6px] border-b-0 border-ink bg-white p-2">
                  <div className="h-8 rounded-lg bg-brand-500" /><div className="mt-2 h-2 w-3/4 rounded bg-slate-200" /><div className="mt-1.5 h-2 w-1/2 rounded bg-slate-200" /><div className="mt-3 h-5 rounded-full bg-ink" />
                </div>
              </div>
              <p className="text-lg font-extrabold">Un media kit pro</p>
              <p className="mt-1 font-medium text-ink-muted">6 modèles, vos réseaux, stats, tarifs et avis. Prêt en 2 minutes.</p>
            </div>
            <div className="card flex flex-col p-6">
              <div className="mb-6 h-40 space-y-2 rounded-2xl bg-panel p-4 dark:bg-slate-800">
                {[['Wave', '#1DC4FF', true], ['Orange Money', '#FF7900', false], ['MTN MoMo', '#FFCC00', false]].map(([n, c, on]) => (
                  <div key={n as string} className={`flex items-center justify-between rounded-xl px-3 py-2 text-sm font-bold text-ink ${on ? 'bg-white shadow-soft ring-2 ring-brand-700/20' : 'bg-white/60'}`}>
                    <span className="flex items-center gap-2"><span className="h-5 w-5 rounded-md" style={{ background: c as string }} />{n}</span>
                    {on && <CheckCircle2 className="h-5 w-5 fill-brand-700 text-white" />}
                  </div>
                ))}
              </div>
              <p className="text-lg font-extrabold">Paiement en un clic</p>
              <p className="mt-1 font-medium text-ink-muted">Wave, Orange Money, MTN, Moov. L'argent reste bloqué jusqu'à la validation.</p>
            </div>
            <div className="card flex flex-col p-6">
              <div className="mb-6 flex h-40 items-center justify-center gap-3 rounded-2xl bg-panel dark:bg-slate-800">
                <div className="rotate-[-6deg] rounded-2xl bg-white p-3 text-ink shadow-float"><BarChart3 className="h-8 w-8 text-brand-700" /><p className="mt-1 text-[10px] font-bold">30 jours</p></div>
                <div className="rotate-[5deg] rounded-2xl bg-white p-3 shadow-float"><BadgeCheck className="h-8 w-8 fill-brand-700 text-white" /><p className="mt-1 text-[10px] font-bold text-emerald-600">Vérifié</p></div>
              </div>
              <p className="text-lg font-extrabold">Statistiques vérifiées</p>
              <p className="mt-1 font-medium text-ink-muted">Captures contrôlées par notre équipe. Les marques savent qui elles paient.</p>
            </div>
            <div className="card flex flex-col p-6 md:col-span-2">
              <div className="relative mb-6 flex h-40 items-end gap-3 rounded-2xl bg-panel px-6 pb-4 dark:bg-slate-800">
                {[30, 52, 44, 66, 48, 78, 70].map((h, i) => <div key={i} className="flex-1 rounded-t-lg bg-[#DCE3F2] dark:bg-slate-700" style={{ height: `${h}%` }} />)}
                <div className="flex-1 rounded-t-lg bg-gradient-to-t from-brand-700 to-brand-400 shadow-glow" style={{ height: '92%' }} />
                <span className="absolute right-4 top-3 rounded-full bg-ink px-2.5 py-1 text-[10px] font-bold text-white">+12 collaborations</span>
              </div>
              <div className="flex items-start gap-3">
                <span className="icon-badge !h-9 !w-9 shrink-0"><Wallet className="h-4 w-4" /></span>
                <div><p className="text-lg font-extrabold">Vos gains en temps réel</p><p className="mt-1 font-medium text-ink-muted">Suivez chaque commande, votre solde en séquestre et disponible. Retraits vers Wave, Orange Money, MTN ou Moov.</p></div>
              </div>
            </div>
            <div className="card flex flex-col p-6">
              <div className="mb-6 flex h-40 items-center justify-center rounded-2xl bg-panel dark:bg-slate-800">
                <div className="w-56 rounded-2xl bg-white p-3 text-ink shadow-float">
                  <div className="flex items-center gap-2 rounded-xl bg-panel px-3 py-2 text-xs font-bold"><Globe className="h-4 w-4 text-ink-muted" />kolabo/<span className="text-brand-700">@aicha</span></div>
                  <div className="mt-2 flex items-center justify-center gap-2 rounded-xl bg-ink py-2 text-xs font-bold text-white"><Copy className="h-3.5 w-3.5" />Lien copié</div>
                </div>
              </div>
              <p className="text-lg font-extrabold">Votre lien à vous</p>
              <p className="mt-1 font-medium text-ink-muted">Une adresse à votre nom, à mettre dans votre bio.</p>
            </div>
          </div>
        </Wrap>
      </section>

      {/* Deux côtés */}
      <section id="comment" className="scroll-mt-20 bg-canvas/60 py-20 md:py-28 dark:bg-slate-900/40">
        <Wrap>
          <Titre eyebrow={<><Zap className="h-3.5 w-3.5" />Comment ça marche</>} sub="Que vous vendiez votre audience ou que vous cherchiez de la visibilité.">
            Simple des <Blue>deux côtés</Blue>
          </Titre>
          <div className="mt-14 grid gap-4 lg:grid-cols-2">
            {[
              { t: 'Pour les créateurs', I: Sparkles, cta: ['Créer mon media kit', '/inscription?role=influenceur'], dark: false, items: [
                [Link2, 'Votre media kit en ligne', 'Un lien pro à partager partout.'],
                [MessageCircle, 'Des demandes de marques', 'Discutez et envoyez votre offre dans le chat.'],
                [Megaphone, 'Des campagnes ouvertes', 'Postulez aux campagnes qui vous correspondent.'],
                [Wallet, 'Payé en Mobile Money', `Retirez dès ${fcfa(st.retrait_min ?? 1000)}.`],
              ] },
              { t: 'Pour les marques', I: Building2, cta: ['Trouver des influenceurs', '/inscription?role=entreprise'], dark: true, items: [
                [Search, 'Recherche précise', 'Réseau, niche, pays, ville, audience, engagement, budget.'],
                [BadgeCheck, 'Profils vérifiés', 'Statistiques contrôlées et avis des marques.'],
                [ShieldCheck, 'Zéro risque', "L'argent n'est libéré qu'après validation."],
                [Star, 'Campagnes publiques', 'Publiez un brief, recevez des candidatures.'],
              ] },
            ].map((b) => (
              <div key={b.t} className={`relative overflow-hidden rounded-4xl p-7 md:p-9 ${b.dark ? 'bg-ink text-white' : 'border border-line bg-white shadow-soft dark:border-slate-800 dark:bg-slate-900'}`}>
                {b.dark && <div className="absolute -right-20 -top-20 h-64 w-64 rounded-full bg-brand-700/40 blur-3xl" />}
                <div className="relative">
                  <div className="flex items-center gap-3">
                    <span className={`flex h-12 w-12 items-center justify-center rounded-2xl ${b.dark ? 'bg-brand-700' : 'bg-brand-50 text-brand-700'}`}><b.I className="h-6 w-6" /></span>
                    <p className="text-2xl font-extrabold">{b.t}</p>
                  </div>
                  <ul className="mt-8 grid gap-5 sm:grid-cols-2">
                    {b.items.map(([I, t, d]: any) => (
                      <li key={t}>
                        <I className={`h-5 w-5 ${b.dark ? 'text-brand-300' : 'text-brand-700'}`} />
                        <p className="mt-2 font-extrabold">{t}</p><p className={`text-sm font-medium ${b.dark ? 'text-white/60' : 'text-ink-muted'}`}>{d}</p>
                      </li>
                    ))}
                  </ul>
                  <Link to={b.cta[1]} className={`${b.dark ? 'btn-primary' : 'btn-accent'} mt-9 w-full py-3.5 sm:w-auto sm:px-6`}>{b.cta[0]} <ArrowRight className="h-4 w-4" /></Link>
                </div>
              </div>
            ))}
          </div>
        </Wrap>
      </section>

      {/* Sécurité / séquestre */}
      <section id="securite" className="scroll-mt-20 py-20 md:py-28">
        <Wrap>
          <div className="relative overflow-hidden rounded-[2.5rem] bg-ink px-6 py-14 text-white md:px-12 md:py-16">
            <div className="dot-grid absolute inset-0 opacity-20" />
            <div className="absolute -bottom-32 -left-20 h-80 w-80 rounded-full bg-brand-700/40 blur-3xl" />
            <div className="relative">
              <Titre dark eyebrow={<><ShieldCheck className="h-3.5 w-3.5" />Paiement sous séquestre</>} sub="KOLABO garde l'argent entre les deux. Personne ne perd : la marque reçoit sa vidéo, le créateur reçoit son argent.">
                Votre argent est <span className="text-brand-300">protégé</span>
              </Titre>
              <ol className="mt-12 grid gap-3 md:grid-cols-4">
                {[
                  [Wallet, 'La marque paie', 'Par Mobile Money, en un clic.'],
                  [Lock, 'Fonds bloqués', 'KOLABO garde l\'argent en sécurité.'],
                  [CheckCircle2, 'Livraison validée', `Par la marque, ou automatiquement après ${st.delai_validation_h} h.`],
                  [Sparkles, 'Le créateur est payé', 'Retrait immédiat vers son Mobile Money.'],
                ].map(([I, t, d]: any, i) => (
                  <li key={t} className="relative rounded-3xl border border-white/10 bg-white/5 p-5 backdrop-blur">
                    <div className="flex items-center justify-between">
                      <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-brand-700 shadow-glow"><I className="h-5 w-5" /></span>
                      <span className="text-sm font-extrabold text-white/30">0{i + 1}</span>
                    </div>
                    <p className="mt-4 font-extrabold">{t}</p>
                    <p className="mt-1 text-sm font-medium text-white/60">{d}</p>
                  </li>
                ))}
              </ol>
              <p className="mt-8 flex items-start justify-center gap-2 text-center text-sm font-medium text-white/60"><ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />Un souci ? Ouvrez un litige : notre équipe examine le brief, la discussion et les preuves.</p>
            </div>
          </div>
        </Wrap>
      </section>

      {/* Tarifs */}
      <section id="tarifs" className="scroll-mt-20 bg-canvas/60 py-20 md:py-28 dark:bg-slate-900/40">
        <Wrap className="grid items-center gap-12 lg:grid-cols-2">
          <div>
            <Titre left eyebrow={<><Wallet className="h-3.5 w-3.5" />Tarifs</>} sub="Inscription gratuite, aucun abonnement. Nous gagnons seulement quand vous gagnez.">
              Des frais <Blue>transparents</Blue>
            </Titre>
            <div className="mt-10 grid gap-3 sm:grid-cols-2">
              <div className="rounded-3xl border border-line bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
                <p className="text-5xl font-extrabold tracking-tight text-brand-700">{pct(st.commission_influenceur_pct)}</p>
                <p className="mt-2 font-bold">Commission créateur</p><p className="text-sm font-medium text-ink-muted">Sur chaque collaboration payée</p>
              </div>
              <div className="rounded-3xl border border-line bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
                <p className="text-5xl font-extrabold tracking-tight">{pct(st.frais_entreprise_pct)}</p>
                <p className="mt-2 font-bold">Frais de service marque</p><p className="text-sm font-medium text-ink-muted">Ajoutés au prix de la prestation</p>
              </div>
            </div>
          </div>
          <Simulateur />
        </Wrap>
      </section>

      {/* FAQ */}
      <section id="faq" className="scroll-mt-20 py-20 md:py-28">
        <Wrap className="grid gap-10 lg:grid-cols-[1fr_1.6fr] lg:gap-16">
          <div className="text-center lg:text-left">
            <Titre left eyebrow={<><MessageCircle className="h-3.5 w-3.5" />FAQ</>} sub="Tout ce que vous devez savoir avant de vous lancer.">
              Questions <Blue>fréquentes</Blue>
            </Titre>
            <div className="mt-8 hidden rounded-3xl bg-panel p-6 lg:block dark:bg-slate-900">
              <p className="font-extrabold">Une autre question ?</p>
              <p className="mt-1 text-sm font-medium text-ink-muted">Créez votre compte et écrivez-nous depuis l'application, on répond vite.</p>
            </div>
          </div>
          <Faq />
        </Wrap>
      </section>

      {/* Appel final */}
      <section className="pb-20 md:pb-28">
        <Wrap>
          <div className="relative overflow-hidden rounded-[2.5rem] bg-gradient-to-br from-brand-600 via-brand-700 to-brand-950 px-6 py-14 text-center text-white shadow-glow md:py-20">
            <div className="dot-grid absolute inset-0 opacity-20" />
            <div className="relative mx-auto max-w-2xl">
              <h2 className="text-[2.1rem] font-extrabold leading-[1.08] tracking-tight md:text-5xl">Prêt à lancer votre prochaine collaboration ?</h2>
              <p className="mx-auto mt-4 max-w-lg text-base font-medium text-white/70 md:text-lg">Créez votre compte gratuitement en moins d'une minute.</p>
              <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
                <Link to="/inscription?role=influenceur" className="btn bg-white px-7 py-4 text-base text-brand-700 hover:bg-brand-50">Je suis créateur <ArrowRight className="h-5 w-5" /></Link>
                <Link to="/inscription?role=entreprise" className="btn border border-white/30 bg-white/10 px-7 py-4 text-base text-white hover:bg-white/20">Je suis une marque</Link>
              </div>
            </div>
          </div>
        </Wrap>
      </section>

      {/* Pied de page */}
      <footer className="border-t border-line bg-panel/60 dark:border-slate-800 dark:bg-slate-900/40">
        <Wrap className="grid gap-10 py-14 md:grid-cols-[1.5fr_1fr_1fr_1fr]">
          <div className="max-w-xs">
            <Logo />
            <p className="mt-4 font-medium text-ink-muted">La plateforme qui connecte créateurs et marques en Afrique de l'Ouest, paiements sécurisés inclus.</p>
          </div>
          <div className="space-y-3 text-sm"><p className="font-extrabold">Produit</p>
            {LIENS.slice(0, 4).map(([a, h]) => <a key={h} href={h} className="block font-medium text-ink-muted hover:text-brand-700">{a}</a>)}
          </div>
          <div className="space-y-3 text-sm"><p className="font-extrabold">Compte</p>
            <Link to="/connexion" className="block font-medium text-ink-muted hover:text-brand-700">Se connecter</Link>
            <Link to="/inscription?role=influenceur" className="block font-medium text-ink-muted hover:text-brand-700">Inscription créateur</Link>
            <Link to="/inscription?role=entreprise" className="block font-medium text-ink-muted hover:text-brand-700">Inscription marque</Link>
          </div>
          <div className="space-y-3 text-sm"><p className="font-extrabold">Légal</p>
            <Link to="/cgu" className="block font-medium text-ink-muted hover:text-brand-700">Conditions d'utilisation</Link>
            <a href="#faq" className="block font-medium text-ink-muted hover:text-brand-700">Aide</a>
          </div>
        </Wrap>
        <Wrap className="pb-8">
          <div className="flex items-start gap-2 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-800">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" /><span>Les paiements effectués en dehors de KOLABO ne sont couverts par aucune garantie. <Link to="/cgu" className="whitespace-nowrap underline">En savoir plus</Link></span>
          </div>
          <div className="mt-6 flex flex-col items-center justify-between gap-2 border-t border-line pt-6 text-xs font-medium text-ink-muted sm:flex-row dark:border-slate-800">
            <p>© {new Date().getFullYear()} KOLABO. Tous droits réservés.</p>
            <p>Fait avec ❤️ pour les créateurs africains</p>
          </div>
        </Wrap>
      </footer>
    </div>
  )
}
