import { safeHref } from '../../lib/format'
import { Clock, ExternalLink, Heart, MapPin, Share2 } from 'lucide-react'
import {
  Badge, Captures, Dot, KolaboMark, Photo, Section, StarsRow, compact, dateFr, engagement, fcfa, lieu, plateformeLabel, prixEntreprise,
  serviceTypeLabel, type KitProps,
} from './parts'

function Actions({ k, cls }: { k: KitProps; cls: string }) {
  return (
    <div className="flex gap-2">
      {k.isCompany && <button onClick={k.onFav} className={cls} aria-label="Favori"><Heart className={`h-4 w-4 ${k.fav ? 'fill-red-500 text-red-500' : ''}`} /></button>}
      <button onClick={k.onShare} className={cls} aria-label="Partager"><Share2 className="h-4 w-4" /></button>
    </div>
  )
}

/* ============================== 1. CLASSIQUE ============================== */
export function Classique(k: KitProps) {
  const { p, i, s, sh, sv, r } = k
  return (
    <div className="min-h-screen bg-panel pb-32">
      <div className="h-36 md:h-48" style={{ background: 'linear-gradient(135deg, var(--a), var(--a40))' }} />
      <div className="mx-auto -mt-16 max-w-3xl px-4">
        <div className="card p-5">
          <div className="flex items-end justify-between"><Photo p={p} size={104} className="ring-4 ring-white" /><Actions k={k} cls="btn-ghost" /></div>
          <h1 className="mt-3 flex items-center gap-1.5 text-2xl font-extrabold">{p.nom_complet} {i.verifie && <Badge />}</h1>
          <p className="muted">@{i.username}</p>
          <div className="mt-2 flex flex-wrap items-center gap-3 text-sm text-ink-soft">
            {lieu(p) && <span className="inline-flex items-center gap-1"><MapPin className="h-4 w-4" />{lieu(p)}</span>}
            {i.nb_avis > 0 && <span><StarsRow n={i.note_moyenne} className="text-amber-500" /> {Number(i.note_moyenne).toFixed(1)} ({i.nb_avis})</span>}
          </div>
          {i.bio && <p className="mt-3 whitespace-pre-line">{i.bio}</p>}
          <div className="mt-3 flex flex-wrap gap-2">{i.niches.map((n) => <span key={n} className="rounded-full px-3 py-1 text-xs font-bold" style={{ background: 'var(--a10)', color: 'var(--a)' }}>{n}</span>)}</div>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
          <div className="card border-0 text-white" style={{ background: 'var(--a)' }}><p className="text-sm opacity-80">Audience totale</p><p className="text-3xl font-extrabold">{compact(i.total_abonnes)}</p></div>
          {s.map((a) => (
            <a key={a.id} href={safeHref(a.lien_profil)} target="_blank" className="card block">
              <div className="flex items-center justify-between"><span className="flex items-center gap-1.5 text-sm font-semibold"><Dot id={a.plateforme} />{plateformeLabel(a.plateforme)}</span>{a.lien_profil && <ExternalLink className="h-3.5 w-3.5 text-ink-muted" />}</div>
              <p className="mt-1 text-2xl font-bold">{compact(a.abonnes)}</p>
              <p className="text-xs text-ink-muted">{compact(a.vues_moyennes)} vues moy. · {engagement(a)} eng.</p>
            </a>
          ))}
        </div>
        {sh.length > 0 && <Section title="Statistiques vérifiées (30 jours)"><Captures sh={sh} className="rounded-2xl" /></Section>}
        <Section title="Prestations & tarifs">
          {sv.length === 0 ? <p className="muted">Tarifs sur demande.</p> : <div className="space-y-2">{sv.map((x) => (
            <div key={x.id} className="card">
              <div className="flex items-start justify-between gap-3">
                <div><p className="font-bold">{x.titre}</p><p className="text-xs text-ink-muted">{plateformeLabel(x.plateforme)} · {serviceTypeLabel(x.type)} · <Clock className="inline h-3 w-3" /> {x.delai_jours} j</p></div>
                <p className="whitespace-nowrap text-lg font-extrabold" style={{ color: 'var(--a)' }}>{fcfa(x.prix)}</p>
              </div>
              {x.description && <p className="muted mt-2">{x.description}</p>}
              {k.isCompany && <p className="mt-2 text-xs text-ink-muted">{prixEntreprise(x.prix)}</p>}
            </div>
          ))}</div>}
        </Section>
        {r.length > 0 && <Section title="Avis des marques"><div className="space-y-2">{r.map((x) => (
          <div key={x.id} className="card"><div className="flex justify-between"><StarsRow n={x.note} className="text-amber-500" /><span className="text-xs text-ink-muted">{dateFr(x.created_at)}</span></div>{x.commentaire && <p className="mt-1 text-sm">{x.commentaire}</p>}</div>
        ))}</div></Section>}
        <KolaboMark className="text-ink-muted" />
      </div>
    </div>
  )
}

/* ============================== 2. MINIMAL ============================== */
export function Minimal(k: KitProps) {
  const { p, i, s, sh, sv, r } = k
  return (
    <div className="min-h-screen bg-white pb-32 text-neutral-900">
      <div className="mx-auto max-w-2xl px-5 pt-10">
        <div className="flex items-start justify-between gap-4">
          <Photo p={p} size={72} />
          <Actions k={k} cls="rounded-full border border-neutral-200 p-2.5 hover:bg-neutral-50" />
        </div>
        <h1 className="mt-6 text-4xl font-extrabold leading-none tracking-tight sm:text-5xl">{p.nom_complet}{i.verifie && <> <Badge className="h-7 w-7 align-middle" /></>}</h1>
        <p className="mt-2 text-neutral-500">@{i.username}{lieu(p) ? ` — ${lieu(p)}` : ''}</p>
        {i.bio && <p className="mt-6 whitespace-pre-line text-lg leading-relaxed text-neutral-700">{i.bio}</p>}
        {i.niches.length > 0 && <p className="mt-4 text-sm font-semibold uppercase tracking-widest" style={{ color: 'var(--a)' }}>{i.niches.join(' · ')}</p>}

        <div className="mt-10 grid grid-cols-2 border-y border-neutral-200 sm:grid-cols-4">
          <div className="py-5 pr-4"><p className="text-3xl font-extrabold">{compact(i.total_abonnes)}</p><p className="text-xs uppercase tracking-widest text-neutral-500">Audience</p></div>
          {s.slice(0, 3).map((a) => (
            <div key={a.id} className="py-5 pr-4"><p className="text-3xl font-extrabold">{compact(a.abonnes)}</p><p className="text-xs uppercase tracking-widest text-neutral-500">{plateformeLabel(a.plateforme)}</p></div>
          ))}
        </div>
        {s.length > 0 && (
          <div className="mt-2 divide-y divide-neutral-100">
            {s.map((a) => (
              <a key={a.id} href={safeHref(a.lien_profil)} target="_blank" className="flex items-center justify-between py-3 text-sm">
                <span className="font-semibold">{plateformeLabel(a.plateforme)}</span>
                <span className="text-neutral-500">{compact(a.vues_moyennes)} vues · {engagement(a)} eng.</span>
              </a>
            ))}
          </div>
        )}

        {sh.length > 0 && <Section title={<span className="text-xs uppercase tracking-widest text-neutral-500">Statistiques vérifiées</span>}><Captures sh={sh} className="rounded-md grayscale hover:grayscale-0" /></Section>}

        <Section title={<span className="text-xs uppercase tracking-widest text-neutral-500">Tarifs</span>}>
          {sv.length === 0 ? <p className="text-neutral-500">Sur demande.</p> : (
            <div className="divide-y divide-neutral-200 border-y border-neutral-200">{sv.map((x) => (
              <div key={x.id} className="py-4">
                <div className="flex items-baseline justify-between gap-4"><p className="text-lg font-bold">{x.titre}</p><p className="whitespace-nowrap text-lg font-extrabold">{fcfa(x.prix)}</p></div>
                <p className="text-sm text-neutral-500">{plateformeLabel(x.plateforme)} · livré en {x.delai_jours} j{x.description ? ` — ${x.description}` : ''}</p>
                {k.isCompany && <p className="mt-1 text-xs text-neutral-400">{prixEntreprise(x.prix)}</p>}
              </div>
            ))}</div>
          )}
        </Section>
        {r.length > 0 && <Section title={<span className="text-xs uppercase tracking-widest text-neutral-500">Ils ont collaboré</span>}>{r.map((x) => (
          <blockquote key={x.id} className="border-l-2 py-1 pl-4 text-neutral-700" style={{ borderColor: 'var(--a)' }}><StarsRow n={x.note} className="text-sm" />{x.commentaire && <p className="mt-1 italic">« {x.commentaire} »</p>}</blockquote>
        ))}</Section>}
        <KolaboMark className="text-neutral-400" />
      </div>
    </div>
  )
}

/* ============================== 3. NUIT ============================== */
export function Nuit(k: KitProps) {
  const { p, i, s, sh, sv, r } = k
  return (
    <div className="relative min-h-screen overflow-hidden bg-[#07070D] pb-32 text-white">
      <div className="pointer-events-none absolute -left-32 -top-32 h-96 w-96 rounded-full opacity-50 blur-3xl" style={{ background: 'var(--a)' }} />
      <div className="pointer-events-none absolute -right-40 top-80 h-96 w-96 rounded-full bg-fuchsia-600 opacity-25 blur-3xl" />
      <div className="relative mx-auto max-w-3xl px-4 pt-8">
        <div className="flex justify-end"><Actions k={k} cls="rounded-full border border-white/15 bg-white/5 p-2.5 backdrop-blur hover:bg-white/10" /></div>
        <div className="flex flex-col items-center text-center">
          <div className="rounded-full p-1" style={{ background: 'linear-gradient(135deg, var(--a), #d946ef)' }}><Photo p={p} size={112} className="border-4 border-[#07070D]" /></div>
          <h1 className="mt-4 flex items-center gap-2 text-3xl font-extrabold">{p.nom_complet} {i.verifie && <Badge />}</h1>
          <p className="text-white/50">@{i.username}{lieu(p) ? ` · ${lieu(p)}` : ''}</p>
          {i.bio && <p className="mt-4 max-w-xl whitespace-pre-line text-white/80">{i.bio}</p>}
          <div className="mt-4 flex flex-wrap justify-center gap-2">{i.niches.map((n) => <span key={n} className="rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs font-semibold">{n}</span>)}</div>
        </div>
        <div className="mt-8 rounded-4xl border border-white/10 bg-white/5 p-6 text-center backdrop-blur">
          <p className="text-sm uppercase tracking-widest text-white/50">Audience totale</p>
          <p className="text-6xl font-black" style={{ color: 'var(--a)', textShadow: '0 0 40px var(--a40)' }}>{compact(i.total_abonnes)}</p>
          {i.nb_avis > 0 && <p className="mt-1 text-sm text-white/60"><StarsRow n={i.note_moyenne} className="text-amber-400" /> {Number(i.note_moyenne).toFixed(1)} · {i.nb_avis} avis</p>}
        </div>
        <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
          {s.map((a) => (
            <a key={a.id} href={safeHref(a.lien_profil)} target="_blank" className="rounded-3xl border border-white/10 bg-white/5 p-4 backdrop-blur hover:border-white/30">
              <p className="flex items-center gap-1.5 text-sm text-white/70"><Dot id={a.plateforme} />{plateformeLabel(a.plateforme)}</p>
              <p className="mt-1 text-2xl font-extrabold">{compact(a.abonnes)}</p>
              <p className="text-xs text-white/50">{compact(a.vues_moyennes)} vues · {engagement(a)}</p>
            </a>
          ))}
        </div>
        {sh.length > 0 && <Section title="Stats vérifiées"><Captures sh={sh} className="rounded-2xl border border-white/10" caption="text-xs text-white/50" /></Section>}
        <Section title="Prestations">
          {sv.length === 0 ? <p className="text-white/60">Tarifs sur demande.</p> : <div className="space-y-2">{sv.map((x) => (
            <div key={x.id} className="rounded-3xl border border-white/10 bg-white/5 p-4">
              <div className="flex items-start justify-between gap-3">
                <div><p className="font-bold">{x.titre}</p><p className="text-xs text-white/50">{plateformeLabel(x.plateforme)} · {serviceTypeLabel(x.type)} · {x.delai_jours} j</p></div>
                <p className="whitespace-nowrap rounded-full px-3 py-1 text-sm font-extrabold" style={{ background: 'var(--a)' }}>{fcfa(x.prix)}</p>
              </div>
              {x.description && <p className="mt-2 text-sm text-white/70">{x.description}</p>}
              {k.isCompany && <p className="mt-2 text-xs text-white/40">{prixEntreprise(x.prix)}</p>}
            </div>
          ))}</div>}
        </Section>
        {r.length > 0 && <Section title="Avis">{r.map((x) => (
          <div key={x.id} className="mb-2 rounded-3xl border border-white/10 bg-white/5 p-4"><StarsRow n={x.note} className="text-amber-400" />{x.commentaire && <p className="mt-1 text-sm text-white/80">{x.commentaire}</p>}</div>
        ))}</Section>}
        <KolaboMark className="text-white/40" />
      </div>
    </div>
  )
}

/* ============================== 4. MAGAZINE ============================== */
export function Magazine(k: KitProps) {
  const { p, i, s, sh, sv, r } = k
  return (
    <div className="min-h-screen bg-[#F4EFE6] pb-32 text-[#1D1A16]">
      <div className="mx-auto max-w-4xl px-5 pt-6">
        <div className="flex items-center justify-between border-b-2 border-[#1D1A16] pb-2">
          <p className="font-serif text-sm font-semibold italic">Media kit · {new Date().getFullYear()}</p>
          <Actions k={k} cls="rounded-full border border-[#1D1A16]/20 p-2 hover:bg-white/50" />
        </div>
        <div className="mt-6 grid items-center gap-6 md:grid-cols-[1fr_1.2fr]">
          <div className="relative">
            <Photo p={p} size={320} rounded="rounded-none" className="!h-auto aspect-[4/5] !w-full" />
            <span className="absolute bottom-3 left-3 bg-[#F4EFE6] px-2 py-1 text-xs font-bold uppercase tracking-widest" style={{ color: 'var(--a)' }}>{i.niches[0] ?? 'Créateur'}</span>
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.3em]" style={{ color: 'var(--a)' }}>@{i.username}</p>
            <h1 className="mt-2 font-serif text-5xl font-extrabold leading-[0.95] md:text-6xl">{p.nom_complet}</h1>
            {i.verifie && <p className="mt-2 inline-flex items-center gap-1 text-sm font-semibold"><Badge /> Statistiques vérifiées par KOLABO</p>}
            {i.bio && <p className="mt-4 font-serif text-lg italic leading-relaxed first-letter:float-left first-letter:mr-2 first-letter:text-5xl first-letter:font-extrabold">{i.bio}</p>}
            {lieu(p) && <p className="mt-3 text-sm uppercase tracking-widest text-[#1D1A16]/60">{lieu(p)}</p>}
          </div>
        </div>

        <div className="mt-10 grid grid-cols-2 gap-px bg-[#1D1A16]/15 sm:grid-cols-4">
          <div className="bg-[#F4EFE6] p-4"><p className="font-serif text-4xl font-extrabold" style={{ color: 'var(--a)' }}>{compact(i.total_abonnes)}</p><p className="text-xs uppercase tracking-widest">Audience</p></div>
          {s.slice(0, 3).map((a) => <div key={a.id} className="bg-[#F4EFE6] p-4"><p className="font-serif text-4xl font-extrabold">{compact(a.abonnes)}</p><p className="text-xs uppercase tracking-widest">{plateformeLabel(a.plateforme)} · {engagement(a)}</p></div>)}
        </div>

        {sh.length > 0 && <Section title={<span className="font-serif text-2xl">Les chiffres, preuves à l'appui</span>}><Captures sh={sh} className="border-4 border-white shadow" caption="text-xs italic opacity-70" /></Section>}

        <Section title={<span className="font-serif text-2xl">Collaborer avec moi</span>}>
          {sv.length === 0 ? <p className="italic">Tarifs sur demande.</p> : (
            <div className="grid gap-4 sm:grid-cols-2">{sv.map((x, n) => (
              <div key={x.id} className="border-t-2 border-[#1D1A16] pt-3">
                <p className="font-serif text-sm italic opacity-60">N° {String(n + 1).padStart(2, '0')}</p>
                <p className="font-serif text-xl font-extrabold">{x.titre}</p>
                <p className="text-sm opacity-70">{plateformeLabel(x.plateforme)} · {x.delai_jours} jours{x.description ? ` — ${x.description}` : ''}</p>
                <p className="mt-1 font-serif text-2xl font-extrabold" style={{ color: 'var(--a)' }}>{fcfa(x.prix)}</p>
                {k.isCompany && <p className="text-xs opacity-60">{prixEntreprise(x.prix)}</p>}
              </div>
            ))}</div>
          )}
        </Section>
        {r.length > 0 && <Section title={<span className="font-serif text-2xl">Ce qu'en disent les marques</span>}><div className="grid gap-4 sm:grid-cols-2">{r.map((x) => (
          <figure key={x.id} className="bg-white/60 p-5"><p className="font-serif text-4xl leading-none" style={{ color: 'var(--a)' }}>“</p><blockquote className="font-serif text-lg italic">{x.commentaire || 'Collaboration réussie.'}</blockquote><figcaption className="mt-2 text-sm"><StarsRow n={x.note} /> · {dateFr(x.created_at)}</figcaption></figure>
        ))}</div></Section>}
        <KolaboMark className="font-serif italic opacity-60" />
      </div>
    </div>
  )
}

/* ============================== 5. SOLEIL ============================== */
const WAX = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='60' height='60' viewBox='0 0 60 60'%3E%3Cg fill='none' stroke='%23fff' stroke-opacity='.22' stroke-width='2'%3E%3Ccircle cx='30' cy='30' r='12'/%3E%3Ccircle cx='30' cy='30' r='5'/%3E%3Cpath d='M0 0l15 15M60 0L45 15M0 60l15-15M60 60L45 45'/%3E%3C/g%3E%3C/svg%3E")`

export function Soleil(k: KitProps) {
  const { p, i, s, sh, sv, r } = k
  return (
    <div className="min-h-screen bg-[#FFF6EC] pb-32 text-[#2B1B12]">
      <div className="relative overflow-hidden rounded-b-[3rem] px-4 pb-20 pt-6 text-white" style={{ background: 'linear-gradient(135deg, #FF8A00, #FF2E63 60%, var(--a))' }}>
        <div className="absolute inset-0" style={{ backgroundImage: WAX }} />
        <div className="relative mx-auto flex max-w-3xl justify-end"><Actions k={k} cls="rounded-full bg-white/20 p-2.5 backdrop-blur hover:bg-white/30" /></div>
        <div className="relative mx-auto flex max-w-3xl flex-col items-center text-center">
          <Photo p={p} size={120} className="border-4 border-white shadow-xl" />
          <h1 className="mt-3 flex items-center gap-2 text-3xl font-black drop-shadow">{p.nom_complet} {i.verifie && <span className="rounded-full bg-white p-0.5"><Badge /></span>}</h1>
          <p className="font-semibold text-white/90">@{i.username}{lieu(p) ? ` · ${lieu(p)}` : ''}</p>
          <div className="mt-3 flex flex-wrap justify-center gap-2">{i.niches.map((n) => <span key={n} className="rounded-full bg-white/25 px-3 py-1 text-xs font-bold backdrop-blur">{n}</span>)}</div>
        </div>
      </div>
      <div className="mx-auto -mt-12 max-w-3xl px-4">
        <div className="relative grid grid-cols-2 gap-3 sm:grid-cols-3">
          <div className="rounded-[2rem] bg-[#2B1B12] p-4 text-white shadow-lg"><p className="text-sm text-white/70">Audience</p><p className="text-3xl font-black">{compact(i.total_abonnes)}</p></div>
          {s.map((a) => (
            <a key={a.id} href={safeHref(a.lien_profil)} target="_blank" className="rounded-[2rem] bg-white p-4 shadow-lg">
              <p className="flex items-center gap-1.5 text-sm font-bold"><Dot id={a.plateforme} />{plateformeLabel(a.plateforme)}</p>
              <p className="text-2xl font-black">{compact(a.abonnes)}</p>
              <p className="text-xs text-[#2B1B12]/60">{engagement(a)} d'engagement</p>
            </a>
          ))}
        </div>
        {i.bio && <p className="mt-6 whitespace-pre-line rounded-[2rem] bg-white p-5 text-[15px] leading-relaxed shadow-sm">{i.bio}</p>}
        {sh.length > 0 && <Section title="📊 Mes stats vérifiées"><Captures sh={sh} className="rounded-3xl shadow" /></Section>}
        <Section title="✨ Mes offres">
          {sv.length === 0 ? <p className="opacity-70">Tarifs sur demande.</p> : <div className="space-y-3">{sv.map((x) => (
            <div key={x.id} className="flex items-center gap-4 rounded-[2rem] bg-white p-4 shadow-sm">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-lg font-black text-white" style={{ background: 'linear-gradient(135deg, #FF8A00, #FF2E63)' }}>{plateformeLabel(x.plateforme)[0]}</div>
              <div className="min-w-0 flex-1">
                <p className="font-extrabold">{x.titre}</p>
                <p className="text-xs opacity-60">{serviceTypeLabel(x.type)} · {x.delai_jours} j{x.description ? ` · ${x.description}` : ''}</p>
                {k.isCompany && <p className="text-xs opacity-50">{prixEntreprise(x.prix)}</p>}
              </div>
              <p className="whitespace-nowrap text-lg font-black text-[#FF2E63]">{fcfa(x.prix)}</p>
            </div>
          ))}</div>}
        </Section>
        {r.length > 0 && <Section title="💬 Avis">{r.map((x) => (
          <div key={x.id} className="mb-2 rounded-[2rem] bg-white p-4 shadow-sm"><StarsRow n={x.note} className="text-[#FF8A00]" />{x.commentaire && <p className="mt-1 text-sm">{x.commentaire}</p>}</div>
        ))}</Section>}
        <KolaboMark className="opacity-50" />
      </div>
    </div>
  )
}

/* ============================== 6. LIEN EN BIO ============================== */
export function Lien(k: KitProps) {
  const { p, i, s, sh, sv, r } = k
  return (
    <div className="min-h-screen pb-32" style={{ background: 'linear-gradient(180deg, var(--a) 0%, var(--a) 30%, #0F0F14 100%)' }}>
      <div className="mx-auto flex max-w-md flex-col items-center px-4 pt-10 text-center text-white">
        <div className="self-end"><Actions k={k} cls="rounded-full bg-white/15 p-2.5 hover:bg-white/25" /></div>
        <Photo p={p} size={96} className="border-4 border-white/80" />
        <h1 className="mt-3 flex items-center gap-1.5 text-xl font-extrabold">{p.nom_complet} {i.verifie && <span className="rounded-full bg-white p-0.5"><Badge className="h-4 w-4" /></span>}</h1>
        <p className="text-sm text-white/80">@{i.username}{lieu(p) ? ` · ${lieu(p)}` : ''}</p>
        {i.bio && <p className="mt-3 whitespace-pre-line text-sm text-white/90">{i.bio}</p>}

        <div className="mt-5 flex w-full justify-around rounded-3xl bg-white/15 py-3 backdrop-blur">
          <div><p className="text-xl font-black">{compact(i.total_abonnes)}</p><p className="text-[11px] uppercase tracking-wide text-white/70">abonnés</p></div>
          <div><p className="text-xl font-black">{s.length}</p><p className="text-[11px] uppercase tracking-wide text-white/70">réseaux</p></div>
          <div><p className="text-xl font-black">{i.nb_avis > 0 ? Number(i.note_moyenne).toFixed(1) : '—'}</p><p className="text-[11px] uppercase tracking-wide text-white/70">note</p></div>
        </div>

        <div className="mt-5 w-full space-y-3">
          {s.map((a) => (
            <a key={a.id} href={safeHref(a.lien_profil)} target="_blank" className="flex w-full items-center gap-3 rounded-full bg-white px-5 py-3.5 text-left text-ink shadow-lg transition hover:scale-[1.02]">
              <Dot id={a.plateforme} /><span className="flex-1 font-bold">{plateformeLabel(a.plateforme)}</span>
              <span className="text-sm font-semibold text-ink-muted">{compact(a.abonnes)}</span>
            </a>
          ))}
        </div>

        {sv.length > 0 && <>
          <p className="mt-8 text-xs font-bold uppercase tracking-widest text-white/70">Mes tarifs</p>
          <div className="mt-3 w-full space-y-3">{sv.map((x) => (
            <div key={x.id} className="w-full rounded-3xl border border-white/20 bg-white/10 px-5 py-3.5 text-left backdrop-blur">
              <div className="flex items-center justify-between gap-3"><span className="font-bold">{x.titre}</span><span className="whitespace-nowrap font-black">{fcfa(x.prix)}</span></div>
              <p className="text-xs text-white/70">{plateformeLabel(x.plateforme)} · {x.delai_jours} j</p>
              {k.isCompany && <p className="text-[11px] text-white/60">{prixEntreprise(x.prix)}</p>}
            </div>
          ))}</div>
        </>}

        {sh.length > 0 && <>
          <p className="mt-8 text-xs font-bold uppercase tracking-widest text-white/70">Stats vérifiées</p>
          <div className="mt-3 w-full"><Captures sh={sh} className="rounded-2xl" caption="text-[11px] text-white/60" /></div>
        </>}

        {r.length > 0 && <>
          <p className="mt-8 text-xs font-bold uppercase tracking-widest text-white/70">Avis</p>
          <div className="mt-3 w-full space-y-2">{r.slice(0, 5).map((x) => (
            <div key={x.id} className="rounded-3xl bg-white/10 p-4 text-left text-sm"><StarsRow n={x.note} className="text-amber-300" />{x.commentaire && <p className="mt-1 text-white/90">{x.commentaire}</p>}</div>
          ))}</div>
        </>}
        <KolaboMark className="text-white/50" />
      </div>
    </div>
  )
}
