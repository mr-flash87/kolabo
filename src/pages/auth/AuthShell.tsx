import { useState, type InputHTMLAttributes, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ArrowUpRight, BadgeCheck, Eye, EyeOff, Lock, ShieldCheck, Smartphone, Star, Wallet, type LucideIcon } from 'lucide-react'
import Logo from '../../components/Logo'

export type Aside = 'login' | 'influenceur' | 'entreprise'

const COPY: Record<Aside, { titre: string; texte: string; points: string[] }> = {
  login: {
    titre: 'Les marques et les créateurs d\'Afrique de l\'Ouest travaillent ici.',
    texte: 'Retrouvez vos conversations, vos commandes et vos paiements au même endroit.',
    points: ['Paiement sécurisé jusqu\'à la livraison', 'Mobile Money : Orange, MTN, Moov, Wave', 'Statistiques vérifiées par KOLABO'],
  },
  influenceur: {
    titre: 'Monétisez votre audience, simplement.',
    texte: 'Un media kit pro, des marques qui vous contactent, et vos gains versés sur votre Mobile Money.',
    points: ['Media kit professionnel en 2 minutes', 'Argent bloqué avant de commencer : zéro impayé', 'Retraits Orange, MTN, Moov, Wave'],
  },
  entreprise: {
    titre: 'Trouvez les bons créateurs, payez en toute sécurité.',
    texte: 'Comparez audiences et tarifs, échangez, commandez. Vous ne payez que si la prestation est livrée.',
    points: ['Statistiques vérifiées, pas de faux abonnés', 'Paiement libéré seulement après validation', 'Facturation claire, frais affichés'],
  },
}

/** Mise en page des pages de connexion / inscription */
export function AuthShell({ title, subtitle, aside = 'login', top, children, footer }: {
  title: string; subtitle?: string; aside?: Aside; top?: ReactNode; children: ReactNode; footer?: ReactNode
}) {
  const c = COPY[aside]
  return (
    <div className="min-h-[100dvh] bg-white dark:bg-slate-950 lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:bg-canvas lg:p-3">
      {/* En-tête mobile */}
      <div className="relative overflow-hidden bg-gradient-to-br from-brand-700 via-brand-600 to-[#5B3BF7] px-5 pb-14 pt-[calc(env(safe-area-inset-top)+18px)] text-white lg:hidden">
        <div className="absolute inset-0 opacity-25 [background-image:radial-gradient(rgba(255,255,255,.5)_1px,transparent_1px)] [background-size:18px_18px]" />
        <div className="absolute -right-16 -top-16 h-56 w-56 rounded-full bg-white/10 blur-2xl" />
        <div className="relative flex items-center justify-between">
          <Link to="/"><Logo light size={30} /></Link>
          <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold backdrop-blur"><ShieldCheck className="h-3.5 w-3.5" /> Paiement sécurisé</span>
        </div>
        <p className="relative mt-6 max-w-xs text-sm text-white/85">{c.texte}</p>
      </div>

      {/* Colonne formulaire */}
      <div className="relative -mt-8 flex flex-col rounded-t-[2rem] bg-white px-5 pb-[calc(env(safe-area-inset-bottom)+24px)] pt-7 dark:bg-slate-950 lg:mt-0 lg:rounded-4xl lg:px-10 lg:py-8 xl:px-16">
        <div className="hidden items-center justify-between lg:flex">
          <Link to="/"><Logo size={34} /></Link>
          <Link to="/" className="text-sm font-semibold text-ink-muted hover:text-ink">← Retour au site</Link>
        </div>
        <div className="mx-auto flex w-full max-w-[420px] flex-1 flex-col justify-center lg:py-10">
          {top}
          <h1 className="text-[1.75rem] font-extrabold leading-tight tracking-tight lg:text-4xl">{title}</h1>
          {subtitle && <p className="mt-1.5 text-[15px] text-ink-muted">{subtitle}</p>}
          <div className="mt-7">{children}</div>
          {footer && <div className="mt-8 text-center text-sm text-ink-muted">{footer}</div>}
        </div>
        <p className="mx-auto mt-6 max-w-[420px] text-center text-xs text-ink-muted lg:mt-0">
          © {new Date().getFullYear()} KOLABO · <Link to="/cgu" className="hover:underline">Conditions</Link> · Données protégées
        </p>
      </div>

      {/* Panneau visuel (ordinateur) */}
      <aside className="relative hidden overflow-hidden rounded-4xl bg-gradient-to-br from-brand-700 via-brand-800 to-[#0E1B4D] p-12 text-white lg:flex lg:flex-col">
        <div className="absolute inset-0 opacity-20 [background-image:radial-gradient(rgba(255,255,255,.55)_1px,transparent_1px)] [background-size:22px_22px]" />
        <div className="absolute -right-24 -top-24 h-96 w-96 rounded-full bg-[#7C5CFF] opacity-40 blur-3xl" />
        <div className="absolute -bottom-32 -left-20 h-96 w-96 rounded-full bg-brand-400 opacity-30 blur-3xl" />

        <div className="relative max-w-lg">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-semibold backdrop-blur"><span className="h-1.5 w-1.5 rounded-full bg-emerald-400" /> Marketplace d'influence · Afrique de l'Ouest</span>
          <h2 className="mt-6 text-4xl font-extrabold leading-[1.1] tracking-tight xl:text-[2.75rem]">{c.titre}</h2>
          <p className="mt-4 text-lg text-white/75">{c.texte}</p>
        </div>

        {/* Mise en scène produit */}
        <div className="relative mt-10 flex-1">
          <div className="absolute left-0 top-0 w-[300px] rotate-[-3deg] rounded-3xl bg-white p-5 text-ink shadow-2xl">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-br from-pink-500 to-orange-400 text-lg font-extrabold text-white">AK</div>
              <div><p className="flex items-center gap-1 font-bold">Aïcha Koné <BadgeCheck className="h-4 w-4 text-brand-700" /></p><p className="text-xs text-ink-muted">Beauté · Abidjan</p></div>
            </div>
            <div className="mt-4 grid grid-cols-3 gap-2 text-center">
              {[['184K', 'Abonnés'], ['6,2 %', 'Engag.'], ['4,9', 'Note']].map(([a, b]) => <div key={b} className="rounded-2xl bg-panel py-2"><p className="font-extrabold">{a}</p><p className="text-[10px] text-ink-muted">{b}</p></div>)}
            </div>
            <div className="mt-3 flex items-center justify-between rounded-2xl bg-brand-50 px-3 py-2 text-sm"><span className="font-semibold text-brand-700">Vidéo TikTok</span><span className="font-extrabold">50 000 F</span></div>
          </div>

          <div className="absolute right-0 top-16 w-[250px] rotate-[2deg] rounded-3xl border border-white/15 bg-white/10 p-4 shadow-2xl backdrop-blur-md">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-emerald-400/90"><Wallet className="h-5 w-5 text-white" /></div>
              <div><p className="text-xs text-white/70">Paiement reçu</p><p className="text-lg font-extrabold">+45 000 FCFA</p></div>
            </div>
            <p className="mt-2 text-xs text-white/60">Orange Money · il y a 2 min</p>
          </div>

          <div className="absolute bottom-6 left-10 flex w-[280px] items-center gap-3 rounded-3xl bg-white p-4 text-ink shadow-2xl xl:left-24">
            <div className="flex -space-x-2">{['bg-amber-400', 'bg-sky-500', 'bg-fuchsia-500'].map((b) => <span key={b} className={`h-8 w-8 rounded-full border-2 border-white ${b}`} />)}</div>
            <div className="min-w-0"><p className="flex items-center gap-0.5 text-amber-500">{[0, 1, 2, 3, 4].map((i) => <Star key={i} className="h-3.5 w-3.5 fill-current" />)}</p><p className="text-xs font-semibold">« Livré en 48 h, top résultat ! »</p></div>
          </div>
        </div>

        <ul className="relative mt-8 grid gap-3 xl:grid-cols-3">
          {c.points.map((p, i) => {
            const I = [ShieldCheck, Smartphone, BadgeCheck][i]
            return <li key={p} className="flex items-start gap-2.5 rounded-2xl border border-white/10 bg-white/5 p-3 text-sm backdrop-blur"><I className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" /><span className="text-white/85">{p}</span></li>
          })}
        </ul>
      </aside>
    </div>
  )
}

/** Champ avec icône, libellé et message d'aide */
export function AuthInput({ label, icon: I, hint, right, error, ...p }: InputHTMLAttributes<HTMLInputElement> & { label: string; icon: LucideIcon; hint?: ReactNode; right?: ReactNode; error?: string | null }) {
  return (
    <label className="block">
      <span className="mb-1.5 flex items-center justify-between text-sm font-semibold text-ink dark:text-slate-200">{label}{right}</span>
      <span className={`group flex items-center gap-2.5 rounded-2xl border bg-panel px-3.5 transition focus-within:border-brand-700 focus-within:bg-white focus-within:ring-4 focus-within:ring-brand-700/10 dark:bg-slate-900 ${error ? 'border-red-400' : 'border-line dark:border-slate-700'}`}>
        <I className="h-[18px] w-[18px] shrink-0 text-ink-muted transition group-focus-within:text-brand-700" />
        <input {...p} className="h-12 w-full min-w-0 bg-transparent text-base outline-none placeholder:text-ink-muted/70 md:text-[15px]" />
      </span>
      {error ? <span className="mt-1 block text-xs font-medium text-red-600">{error}</span> : hint ? <span className="mt-1 block text-xs text-ink-muted">{hint}</span> : null}
    </label>
  )
}

/** Mot de passe avec bouton afficher/masquer et jauge de robustesse */
export function PasswordInput({ label = 'Mot de passe', value, onChange, jauge, right, autoComplete }: {
  label?: string; value: string; onChange: (v: string) => void; jauge?: boolean; right?: ReactNode; autoComplete?: string
}) {
  const [show, setShow] = useState(false)
  const score = [value.length >= 8, /[A-Z]/.test(value) && /[a-z]/.test(value), /\d/.test(value), /[^A-Za-z0-9]/.test(value) || value.length >= 12].filter(Boolean).length
  const niv = value ? ['Trop court', 'Faible', 'Correct', 'Bon', 'Excellent'][value.length < 8 ? 0 : score] : ''
  const couleur = ['bg-red-500', 'bg-orange-500', 'bg-amber-400', 'bg-emerald-500', 'bg-emerald-600'][value.length < 8 ? 0 : score]
  return (
    <div>
      <span className="mb-1.5 flex items-center justify-between text-sm font-semibold text-ink dark:text-slate-200">{label}{right}</span>
      <span className="group flex items-center gap-2.5 rounded-2xl border border-line bg-panel px-3.5 transition focus-within:border-brand-700 focus-within:bg-white focus-within:ring-4 focus-within:ring-brand-700/10 dark:border-slate-700 dark:bg-slate-900">
        <Lock className="h-[18px] w-[18px] shrink-0 text-ink-muted transition group-focus-within:text-brand-700" />
        <input type={show ? 'text' : 'password'} required minLength={8} value={value} onChange={(e) => onChange(e.target.value)} autoComplete={autoComplete}
          className="h-12 w-full min-w-0 bg-transparent text-base outline-none placeholder:text-ink-muted/70 md:text-[15px]" placeholder="8 caractères minimum" />
        <button type="button" onClick={() => setShow(!show)} className="rounded-full p-1.5 text-ink-muted hover:bg-white hover:text-ink" aria-label={show ? 'Masquer' : 'Afficher'}>{show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button>
      </span>
      {jauge && value && (
        <div className="mt-2 flex items-center gap-2">
          <div className="flex flex-1 gap-1">{[0, 1, 2, 3].map((i) => <span key={i} className={`h-1 flex-1 rounded-full ${i < Math.max(1, value.length < 8 ? 1 : score) ? couleur : 'bg-line'}`} />)}</div>
          <span className="w-16 text-right text-xs font-semibold text-ink-muted">{niv}</span>
        </div>
      )}
    </div>
  )
}

export function SubmitButton({ busy, children }: { busy?: boolean; children: ReactNode }) {
  return (
    <button disabled={busy} className="group inline-flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-brand-700 font-bold text-white shadow-glow transition hover:bg-brand-800 active:scale-[.99] disabled:opacity-60">
      {busy ? <span className="h-5 w-5 animate-spin rounded-full border-2 border-white/40 border-t-white" /> : <>{children}<ArrowUpRight className="h-4 w-4 transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5" /></>}
    </button>
  )
}

/** Chemin de retour interne sûr (ex. /@pseudo), sinon null. */
export function retourSur(v: string | null) {
  return v && /^\/@[a-z0-9._-]+$/i.test(v) ? v : null
}
