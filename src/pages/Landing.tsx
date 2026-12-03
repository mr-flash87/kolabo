import { useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight, BadgeCheck, BarChart3, CheckCircle2, ChevronDown, Copy, Globe, Link2, Megaphone, MessageCircle,
  Search, ShieldAlert, ShieldCheck, Sparkles, Star, Wallet, Zap,
} from 'lucide-react'
import Logo from '../components/Logo'
import { AnnonceBar } from '../components/Annonce'
import { SETTINGS, pct, useSettings } from '../lib/settings'
import { calcOffre } from '../lib/constants'
import { fcfa } from '../lib/format'

/* ---------- Petits éléments réutilisables ---------- */
function SectionTitle({ icon, children, sub }: { icon: ReactNode; children: ReactNode; sub?: string }) {
  return (
    <div className="mx-auto max-w-2xl text-center">
      <span className="icon-badge mb-5">{icon}</span>
      <h2 className="text-4xl font-extrabold leading-[1.05] tracking-tight md:text-5xl">{children}</h2>
      {sub && <p className="mt-4 text-lg font-medium text-ink-muted">{sub}</p>}
    </div>
  )
}
const Blue = ({ children }: { children: ReactNode }) => <span className="text-brand-700">{children}</span>

function Tile({ label, color, className = '' }: { label: string; color: string; className?: string }) {
  return (
    <div className={`flex h-14 w-14 flex-col items-center justify-center rounded-2xl border border-line bg-white shadow-float md:h-16 md:w-16 ${className}`}>
      <span className="h-6 w-6 rounded-lg md:h-7 md:w-7" style={{ background: color }} />
      <span className="mt-1 text-[9px] font-bold text-ink-soft">{label}</span>
    </div>
  )
}

/* ---------- Héro : logo central relié à des cartes flottantes ---------- */
function HeroVisual() {
  return (
    <div className="relative mx-auto h-[260px] w-full max-w-3xl md:h-[300px]">
      <svg className="absolute inset-0 h-full w-full" viewBox="0 0 800 300" preserveAspectRatio="none" fill="none">
        {[[400, 150, 250, 70], [400, 150, 250, 230], [400, 150, 560, 70], [400, 150, 560, 230], [250, 70, 110, 110], [560, 150, 700, 150]].map(([a, b, c, d], i) => (
          <path key={i} d={`M${a} ${b} C ${(a + c) / 2} ${b}, ${(a + c) / 2} ${d}, ${c} ${d}`} stroke="#C9D6F7" strokeWidth="1.5" />
        ))}
        {[[325, 110], [325, 190], [480, 110], [480, 190], [180, 90], [630, 150]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="4" fill="#235BF7" />)}
      </svg>
      <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
        <div className="pulse-ring flex h-24 w-24 items-center justify-center rounded-[1.75rem] bg-gradient-to-br from-brand-500 to-brand-800 shadow-glow md:h-28 md:w-28">
          <img src="/favicon.svg" alt="" className="h-16 w-16 md:h-20 md:w-20" />
        </div>
      </div>
      <Tile label="TikTok" color="#111827" className="floaty absolute left-[17%] top-[4%] md:left-[27%] md:top-[8%] -translate-x-1/2" />
      <Tile label="Instagram" color="linear-gradient(135deg,#F58529,#DD2A7B,#8134AF)" className="floaty absolute left-[17%] top-[68%] md:left-[27%] md:top-[66%] -translate-x-1/2 [animation-delay:1s]" />
      <Tile label="Wave" color="#1DC4FF" className="floaty absolute left-[83%] top-[4%] md:left-[70%] md:top-[8%] -translate-x-1/2 [animation-delay:.5s]" />
      <Tile label="Orange" color="#FF7900" className="floaty absolute left-[83%] top-[68%] md:left-[70%] md:top-[66%] -translate-x-1/2 [animation-delay:1.5s]" />
      <div className="floaty absolute left-0 top-[22%] hidden w-48 rounded-2xl border border-line bg-white p-3 shadow-float md:block">
        <div className="flex items-center gap-2"><CheckCircle2 className="h-5 w-5 text-emerald-600" /><p className="text-xs font-bold">Nouvelle collaboration</p></div>
        <p className="mt-1 pl-7 text-[11px] font-medium text-ink-muted">75 000 F · payée par Wave</p>
      </div>
      <div className="floaty absolute right-0 top-[36%] hidden w-44 rounded-2xl bg-ink p-3 text-white shadow-float [animation-delay:.8s] md:block">
        <div className="flex items-center gap-2"><div className="h-8 w-8 rounded-full bg-gradient-to-br from-brand-400 to-brand-700" /><div><p className="text-xs font-bold">Aïcha K. <BadgeCheck className="inline h-3.5 w-3.5 fill-brand-500 text-white" /></p><p className="text-[10px] text-white/60">245 K abonnés</p></div></div>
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
  ['Comment retirer mes gains ?', 'Depuis « Mes gains », vers Orange Money, MTN MoMo, Moov Money, Wave ou Free Money selon votre pays, à partir de 1 000 FCFA.'],
  ['Que se passe-t-il en cas de problème ?', "L'entreprise peut ouvrir un litige. L'équipe KOLABO examine la discussion, le brief et les preuves, puis décide de libérer, partager ou rembourser les fonds."],
  ['Puis-je payer ou être payé en dehors de KOLABO ?', "Non. Les paiements hors plateforme ne sont couverts par aucune garantie et les coordonnées sont masquées automatiquement dans la messagerie."],
]
function Faq() {
  const [open, setOpen] = useState<number | null>(0)
  return (
    <div className="mx-auto mt-10 max-w-2xl space-y-3">
      {faq().map(([q, a], i) => (
        <div key={q} className="rounded-2xl border border-line bg-white shadow-soft dark:border-slate-800 dark:bg-slate-900">
          <button onClick={() => setOpen(open === i ? null : i)} className="flex w-full items-center justify-between gap-4 p-5 text-left font-bold">
            {q}<ChevronDown className={`h-5 w-5 shrink-0 text-ink-muted transition ${open === i ? 'rotate-180' : ''}`} />
          </button>
          {open === i && <p className="-mt-1 px-5 pb-5 font-medium text-ink-muted">{a}</p>}
        </div>
      ))}
    </div>
  )
}

/* ---------- Page ---------- */
export default function Landing() {
  const st = useSettings()
  return (
    <div className="min-h-screen bg-canvas p-2 md:p-3 dark:bg-[#0B0F1A]">
      {/* Barre de navigation flottante */}
      <header className="sticky top-2 z-40 mx-auto mb-2 flex max-w-4xl items-center justify-between rounded-full border border-line bg-white/90 py-2 pl-5 pr-2 shadow-float backdrop-blur md:top-3">
        <Link to="/"><Logo size={28} /></Link>
        <nav className="hidden items-center gap-7 text-sm font-semibold text-ink-soft md:flex">
          <a href="#fonctionnalites" className="hover:text-brand-700">Fonctionnalités</a>
          <a href="#comment" className="hover:text-brand-700">Comment ça marche</a>
          <a href="#tarifs" className="hover:text-brand-700">Tarifs</a>
          <a href="#faq" className="hover:text-brand-700">FAQ</a>
        </nav>
        <div className="flex items-center gap-1.5">
          <Link to="/connexion" className="btn-ghost !px-4 !py-2">Se connecter</Link>
          <Link to="/inscription" className="btn-accent hidden !px-4 !py-2 sm:inline-flex">Créer mon compte</Link>
        </div>
      </header>
      <AnnonceBar className="mx-auto mb-2 max-w-4xl" />

      {/* Héro */}
      <section className="panel dot-grid relative overflow-hidden px-4 pb-16 pt-14 md:pt-20">
        <HeroVisual />
        <div className="relative mx-auto mt-6 max-w-3xl text-center">
          <h1 className="text-[2.6rem] font-extrabold leading-[1.02] tracking-tight md:text-7xl">
            Vos collaborations d'influence, en un seul <Blue>lien.</Blue>
          </h1>
          <p className="mx-auto mt-6 max-w-xl text-lg font-medium text-ink-muted">
            Un media kit qui inspire confiance. Les marques vous trouvent, discutent et paient par Wave, Orange Money ou MTN, avec un paiement sécurisé jusqu'à la livraison.
          </p>
          <div className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link to="/inscription?role=influenceur" className="btn-primary px-7 py-4 text-base">Créer mon media kit gratuitement <ArrowRight className="h-5 w-5" /></Link>
            <Link to="/inscription?role=entreprise" className="btn-ghost px-7 py-4 text-base">Je suis une entreprise</Link>
          </div>
        </div>
      </section>

      {/* Créez. Partagez. Encaissez. */}
      <section className="mt-2 rounded-4xl bg-white px-4 py-20 dark:bg-slate-900">
        <SectionTitle icon={<Link2 className="h-5 w-5" />} sub="Votre profil professionnel, prêt à partager dans votre bio TikTok, Instagram ou WhatsApp.">
          Créez. Partagez. <Blue>Encaissez.</Blue>
        </SectionTitle>
        <div className="mx-auto mt-14 grid max-w-5xl items-center gap-12 md:grid-cols-2">
          <MediaKitPreview />
          <ol className="space-y-6">
            {[
              ['1', 'Créez votre media kit', 'Réseaux, abonnés, statistiques des 30 derniers jours et tarifs de vos prestations.'],
              ['2', 'Partagez votre lien', 'kolabo.com/@vous : un seul lien, toutes vos infos pour les marques.'],
              ['3', 'Discutez et envoyez votre offre', "Les marques vous écrivent, vous envoyez l'offre directement dans le chat."],
              ['4', 'Livrez et encaissez', 'Une fois la vidéo validée, retirez vos gains vers votre Mobile Money.'],
            ].map(([n, t, d]) => (
              <li key={n} className="flex gap-4">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-brand-700 text-lg font-extrabold text-white shadow-glow">{n}</span>
                <div><p className="text-lg font-extrabold">{t}</p><p className="font-medium text-ink-muted">{d}</p></div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Bento fonctionnalités */}
      <section id="fonctionnalites" className="panel mt-2 px-4 py-20">
        <SectionTitle icon={<Sparkles className="h-5 w-5" />} sub="Tout ce qu'il faut pour collaborer en Afrique de l'Ouest, rien de compliqué.">
          Pensé pour <Blue>collaborer</Blue>
        </SectionTitle>
        <div className="mx-auto mt-14 grid max-w-6xl gap-4 md:grid-cols-3">
          <div className="card flex flex-col p-6">
            <div className="mb-6 flex h-40 items-end justify-center rounded-2xl bg-panel pt-6">
              <div className="h-36 w-28 rounded-t-2xl border-[6px] border-b-0 border-ink bg-white p-2">
                <div className="h-8 rounded-lg bg-brand-500" /><div className="mt-2 h-2 w-3/4 rounded bg-slate-200" /><div className="mt-1.5 h-2 w-1/2 rounded bg-slate-200" /><div className="mt-3 h-5 rounded-full bg-ink" />
              </div>
            </div>
            <p className="text-lg font-extrabold">Un media kit pro</p>
            <p className="mt-1 font-medium text-ink-muted">Réseaux, stats, tarifs et avis. Prêt à partager en 2 minutes.</p>
          </div>
          <div className="card flex flex-col p-6">
            <div className="mb-6 h-40 space-y-2 rounded-2xl bg-panel p-4">
              {[['Wave', '#1DC4FF', true], ['Orange Money', '#FF7900', false], ['MTN MoMo', '#FFCC00', false]].map(([n, c, on]) => (
                <div key={n as string} className={`flex items-center justify-between rounded-xl px-3 py-2 text-sm font-bold ${on ? 'bg-white shadow-soft ring-2 ring-brand-700/20' : 'bg-white/60'}`}>
                  <span className="flex items-center gap-2"><span className="h-5 w-5 rounded-md" style={{ background: c as string }} />{n}</span>
                  {on && <CheckCircle2 className="h-5 w-5 fill-brand-700 text-white" />}
                </div>
              ))}
            </div>
            <p className="text-lg font-extrabold">Paiement en un clic</p>
            <p className="mt-1 font-medium text-ink-muted">Wave, Orange Money, MTN, Moov. L'argent reste bloqué jusqu'à la validation.</p>
          </div>
          <div className="card flex flex-col p-6">
            <div className="mb-6 flex h-40 items-center justify-center gap-3 rounded-2xl bg-panel">
              <div className="rotate-[-6deg] rounded-2xl bg-white p-3 shadow-float"><BarChart3 className="h-8 w-8 text-brand-700" /><p className="mt-1 text-[10px] font-bold">30 jours</p></div>
              <div className="rotate-[5deg] rounded-2xl bg-white p-3 shadow-float"><BadgeCheck className="h-8 w-8 fill-brand-700 text-white" /><p className="mt-1 text-[10px] font-bold text-emerald-600">Vérifié</p></div>
            </div>
            <p className="text-lg font-extrabold">Statistiques vérifiées</p>
            <p className="mt-1 font-medium text-ink-muted">Captures contrôlées par notre équipe. Les marques savent qui elles paient.</p>
          </div>
          <div className="card flex flex-col p-6 md:col-span-2">
            <div className="relative mb-6 flex h-40 items-end gap-3 rounded-2xl bg-panel px-6 pb-4">
              {[30, 52, 44, 66, 48, 78, 70].map((h, i) => <div key={i} className="flex-1 rounded-t-lg bg-[#DCE3F2]" style={{ height: `${h}%` }} />)}
              <div className="flex-1 rounded-t-lg bg-gradient-to-t from-brand-700 to-brand-400 shadow-glow" style={{ height: '92%' }} />
              <span className="absolute right-4 top-3 rounded-full bg-ink px-2.5 py-1 text-[10px] font-bold text-white">+12 collaborations</span>
            </div>
            <div className="flex items-start gap-3">
              <span className="icon-badge !h-9 !w-9"><Wallet className="h-4 w-4" /></span>
              <div><p className="text-lg font-extrabold">Vos gains en temps réel</p><p className="mt-1 font-medium text-ink-muted">Suivez chaque commande, votre solde en séquestre et disponible. Retraits vers Wave, Orange Money, MTN ou Moov.</p></div>
            </div>
          </div>
          <div className="card flex flex-col p-6">
            <div className="mb-6 flex h-40 items-center justify-center rounded-2xl bg-panel">
              <div className="w-56 rounded-2xl bg-white p-3 shadow-float">
                <div className="flex items-center gap-2 rounded-xl bg-panel px-3 py-2 text-xs font-bold"><Globe className="h-4 w-4 text-ink-muted" />kolabo.com/<span className="text-brand-700">@aicha</span></div>
                <div className="mt-2 flex items-center justify-center gap-2 rounded-xl bg-ink py-2 text-xs font-bold text-white"><Copy className="h-3.5 w-3.5" />Lien copié</div>
              </div>
            </div>
            <p className="text-lg font-extrabold">Votre lien à vous</p>
            <p className="mt-1 font-medium text-ink-muted">Une adresse à votre nom, à mettre dans votre bio.</p>
          </div>
        </div>
      </section>

      {/* Comment ça marche */}
      <section id="comment" className="mt-2 rounded-4xl bg-white px-4 py-20 dark:bg-slate-900">
        <SectionTitle icon={<Zap className="h-5 w-5" />}>Simple des <Blue>deux côtés</Blue></SectionTitle>
        <div className="mx-auto mt-14 grid max-w-5xl gap-4 md:grid-cols-2">
          {[
            { t: 'Pour les influenceurs', cta: ['Créer mon media kit', '/inscription?role=influenceur'], dark: false, items: [
              [Link2, 'Votre media kit en ligne', 'Un lien pro à partager partout.'],
              [MessageCircle, 'Des demandes de marques', 'Discutez et envoyez votre offre dans le chat.'],
              [Megaphone, 'Des campagnes ouvertes', 'Postulez aux campagnes qui vous correspondent.'],
              [Wallet, 'Payé en Mobile Money', 'Retirez dès 1 000 FCFA.'],
            ] },
            { t: 'Pour les entreprises', cta: ['Trouver des influenceurs', '/inscription?role=entreprise'], dark: true, items: [
              [Search, 'Recherche précise', 'Réseau, niche, pays, ville, audience, engagement, budget.'],
              [BadgeCheck, 'Profils vérifiés', 'Statistiques contrôlées et avis des marques.'],
              [ShieldCheck, 'Zéro risque', "Payez, l'argent est libéré seulement après validation."],
              [Star, 'Campagnes publiques', 'Publiez un brief, recevez des candidatures.'],
            ] },
          ].map((b) => (
            <div key={b.t} className={`rounded-4xl p-7 ${b.dark ? 'bg-ink text-white' : 'bg-panel'}`}>
              <p className={`mb-6 inline-flex rounded-full px-3 py-1 text-xs font-bold ${b.dark ? 'bg-white/10 text-white' : 'bg-white text-brand-700 shadow-soft'}`}>{b.t}</p>
              <ul className="space-y-5">
                {b.items.map(([I, t, d]: any) => (
                  <li key={t} className="flex gap-3">
                    <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${b.dark ? 'bg-brand-700' : 'bg-white text-brand-700 shadow-soft'}`}><I className="h-5 w-5" /></span>
                    <div><p className="font-extrabold">{t}</p><p className={`text-sm font-medium ${b.dark ? 'text-white/60' : 'text-ink-muted'}`}>{d}</p></div>
                  </li>
                ))}
              </ul>
              <Link to={b.cta[1]} className={`${b.dark ? 'btn-primary' : 'btn-accent'} mt-8 w-full py-3.5`}>{b.cta[0]} <ArrowRight className="h-4 w-4" /></Link>
            </div>
          ))}
        </div>
      </section>

      {/* Tarifs */}
      <section id="tarifs" className="panel mt-2 px-4 py-20">
        <SectionTitle icon={<Wallet className="h-5 w-5" />} sub="Inscription gratuite. Nous gagnons seulement quand vous gagnez.">
          Des frais <Blue>transparents</Blue>
        </SectionTitle>
        <div className="mx-auto mt-12 grid max-w-3xl gap-4 sm:grid-cols-2">
          <div className="card p-8 text-center"><p className="text-6xl font-extrabold text-brand-700">{pct(st.commission_influenceur_pct)}</p><p className="mt-2 font-bold">Commission influenceur</p><p className="muted mt-1">Prélevée sur chaque collaboration payée</p></div>
          <div className="card p-8 text-center"><p className="text-6xl font-extrabold">{pct(st.frais_entreprise_pct)}</p><p className="mt-2 font-bold">Frais de service entreprise</p><p className="muted mt-1">Ajoutés au prix de la prestation</p></div>
        </div>
        <p className="mx-auto mt-6 max-w-md text-center text-sm font-medium text-ink-muted">Exemple : prestation à 50 000 F → l'entreprise paie {fcfa(calcOffre(50000).total)}, l'influenceur reçoit {fcfa(calcOffre(50000).net)}.</p>
      </section>

      {/* FAQ */}
      <section id="faq" className="mt-2 rounded-4xl bg-white px-4 py-20 dark:bg-slate-900">
        <SectionTitle icon={<MessageCircle className="h-5 w-5" />}>Questions <Blue>fréquentes</Blue></SectionTitle>
        <Faq />
      </section>

      {/* Pied de page */}
      <footer className="panel mt-2 p-3 md:p-6">
        <div className="rounded-3xl bg-white p-8 shadow-soft dark:bg-slate-900 md:flex md:justify-between">
          <div className="max-w-xs">
            <Logo />
            <p className="mt-4 text-lg font-bold leading-snug">KOLABO connecte influenceurs et marques, paiements sécurisés inclus.</p>
            <Link to="/inscription" className="btn-primary mt-6">Créer mon compte <ArrowRight className="h-4 w-4" /></Link>
          </div>
          <div className="mt-10 grid grid-cols-2 gap-12 text-sm md:mt-0">
            <div className="space-y-3"><p className="font-extrabold">Produit</p>
              {[['Fonctionnalités', '#fonctionnalites'], ['Tarifs', '#tarifs'], ['FAQ', '#faq']].map(([a, h]) => <a key={a} href={h} className="block font-medium text-ink-muted hover:text-brand-700">{a}</a>)}
              <Link to="/connexion" className="block font-medium text-ink-muted hover:text-brand-700">Se connecter</Link>
            </div>
            <div className="space-y-3"><p className="font-extrabold">Légal</p>
              <Link to="/cgu" className="block font-medium text-ink-muted hover:text-brand-700">Conditions d'utilisation</Link>
            </div>
          </div>
        </div>
        <div className="mt-3 flex items-center justify-center gap-2 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-center text-sm font-semibold text-amber-800">
          <ShieldAlert className="h-4 w-4 shrink-0" /> Les paiements effectués en dehors de KOLABO ne sont couverts par aucune garantie. <Link to="/cgu" className="whitespace-nowrap underline">En savoir plus</Link>
        </div>
        <p className="mt-4 text-center text-xs font-medium text-ink-muted">© {new Date().getFullYear()} KOLABO</p>
      </footer>
    </div>
  )
}
