import { useEffect, useState } from 'react'
import { BellRing, Mail, Send, Smartphone, X } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { PAYS } from '../../lib/constants'
import { dateHeure } from '../../lib/format'
import { Empty, Field, Spinner, toast } from '../../components/ui'

type Cible = 'tous' | 'influenceurs' | 'entreprises' | 'admins' | 'user'
type Audience = { destinataires: number; avec_appareil: number; appareils: number }
type Envoi = { id: string; cible: string; pays: string | null; titre: string; corps: string | null; lien: string | null; email: boolean; destinataires: number; appareils: number; created_at: string }
type UserLite = { id: string; nom_complet: string | null; email: string; role: string; username: string | null; nom_entreprise: string | null }

const CIBLES: { id: Cible; label: string }[] = [
  { id: 'tous', label: 'Tout le monde' },
  { id: 'influenceurs', label: 'Influenceurs' },
  { id: 'entreprises', label: 'Marques / entreprises' },
  { id: 'admins', label: 'Admins (test)' },
  { id: 'user', label: 'Un utilisateur précis' },
]
const LIENS = [
  { v: '/accueil', l: 'Accueil' },
  { v: '/campagnes', l: 'Campagnes' },
  { v: '/influenceurs', l: 'Liste des créateurs' },
  { v: '/messages', l: 'Messagerie' },
  { v: '/commandes', l: 'Commandes' },
  { v: '/profil', l: 'Mon profil' },
]
const cibleLabel = (c: string) => c.startsWith('user:') ? 'Un utilisateur' : CIBLES.find((x) => x.id === c)?.label ?? c

export default function Notifs() {
  const [cible, setCible] = useState<Cible>('tous')
  const [pays, setPays] = useState('')
  const [user, setUser] = useState<UserLite | null>(null)
  const [q, setQ] = useState('')
  const [res, setRes] = useState<UserLite[]>([])
  const [titre, setTitre] = useState('')
  const [corps, setCorps] = useState('')
  const [lien, setLien] = useState('/accueil')
  const [email, setEmail] = useState(false)
  const [aud, setAud] = useState<Audience | null>(null)
  const [busy, setBusy] = useState(false)
  const [hist, setHist] = useState<Envoi[] | null>(null)

  const loadHist = () => supabase.from('push_broadcasts').select('*').order('created_at', { ascending: false }).limit(30).then(({ data }) => setHist((data as Envoi[]) ?? []))
  useEffect(() => { loadHist() }, [])

  // Nombre de destinataires / appareils
  useEffect(() => {
    setAud(null)
    if (cible === 'user' && !user) return
    supabase.rpc('admin_push_audience', { p_cible: cible, p_pays: cible === 'user' ? null : pays || null, p_user: user?.id ?? null })
      .then(({ data }) => setAud(data as Audience))
  }, [cible, pays, user])

  // Recherche d'utilisateur
  useEffect(() => {
    if (cible !== 'user' || q.trim().length < 2) { setRes([]); return }
    const t = setTimeout(() => {
      supabase.rpc('admin_list_users', { p_q: q.trim(), p_limit: 8 }).then(({ data }) => setRes(((data as any)?.rows ?? []) as UserLite[]))
    }, 250)
    return () => clearTimeout(t)
  }, [q, cible])

  const envoyer = async () => {
    if (titre.trim().length < 2) return toast.err('Ajoute un titre')
    if (cible === 'user' && !user) return toast.err('Choisis un utilisateur')
    const qui = cible === 'user' ? (user!.nom_complet || user!.email) : `${aud?.destinataires ?? '?'} personne(s)`
    if (!confirm(`Envoyer « ${titre.trim()} » à ${qui}${email ? ' (notification + e-mail)' : ''} ?`)) return
    setBusy(true)
    const { data, error } = await supabase.rpc('admin_push_broadcast', {
      p_cible: cible, p_titre: titre.trim(), p_corps: corps.trim() || null, p_lien: lien.trim() || '/accueil',
      p_email: email, p_pays: cible === 'user' ? null : pays || null, p_user: user?.id ?? null,
    })
    setBusy(false)
    if (error) return toast.err(error.message)
    const r = data as { destinataires: number; appareils: number }
    toast.ok(`Envoyé à ${r.destinataires} personne(s) · ${r.appareils} appareil(s)`)
    setTitre(''); setCorps('')
    loadHist()
  }

  return (
    <div className="space-y-4">
      <section className="card space-y-4">
        <div>
          <h2 className="flex items-center gap-2 font-extrabold"><BellRing className="h-5 w-5 text-brand-700" /> Envoyer une notification</h2>
          <p className="muted">Elle arrive sur le téléphone des personnes qui ont activé les notifications, et dans la cloche 🔔 de tout le monde.</p>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Destinataires">
            <select className="input" value={cible} onChange={(e) => { setCible(e.target.value as Cible); setUser(null); setQ('') }}>
              {CIBLES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
            </select>
          </Field>
          {cible !== 'user' ? (
            <Field label="Pays">
              <select className="input" value={pays} onChange={(e) => setPays(e.target.value)}>
                <option value="">Tous les pays</option>
                {PAYS.map((p) => <option key={p.id} value={p.id}>{p.id}</option>)}
              </select>
            </Field>
          ) : (
            <Field label="Utilisateur">
              {user ? (
                <div className="input flex items-center justify-between gap-2">
                  <span className="truncate font-semibold">{user.nom_complet || user.email}</span>
                  <button className="text-ink-muted" onClick={() => setUser(null)} aria-label="Changer"><X className="h-4 w-4" /></button>
                </div>
              ) : (
                <div className="relative">
                  <input className="input" placeholder="Nom, e-mail, @pseudo…" value={q} onChange={(e) => setQ(e.target.value)} />
                  {res.length > 0 && (
                    <div className="absolute z-10 mt-1 w-full overflow-hidden rounded-2xl bg-white shadow-float ring-1 ring-line">
                      {res.map((u) => (
                        <button key={u.id} className="block w-full px-4 py-2 text-left text-sm hover:bg-panel" onClick={() => { setUser(u); setRes([]) }}>
                          <b>{u.nom_complet || u.nom_entreprise || '—'}</b> {u.username ? <span className="text-ink-muted">@{u.username}</span> : null}
                          <span className="block text-xs text-ink-muted">{u.email} · {u.role}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </Field>
          )}
        </div>

        <p className="flex items-center gap-2 rounded-2xl bg-panel p-3 text-sm">
          <Smartphone className="h-4 w-4 shrink-0 text-brand-700" />
          {aud ? <span><b>{aud.destinataires}</b> destinataire(s), dont <b>{aud.avec_appareil}</b> avec les notifications activées ({aud.appareils} appareil(s)).</span>
            : cible === 'user' && !user ? 'Choisis un utilisateur.' : <Spinner className="h-4 w-4" />}
        </p>

        <Field label={`Titre (${titre.length}/80)`}>
          <input className="input" maxLength={80} value={titre} onChange={(e) => setTitre(e.target.value)} placeholder="Ex. 🔥 Nouvelles campagnes disponibles" />
        </Field>
        <Field label={`Message (${corps.length}/180)`}>
          <textarea className="input" rows={3} maxLength={180} value={corps} onChange={(e) => setCorps(e.target.value)} placeholder="Ex. 5 marques cherchent des créateurs cette semaine. Postule avant vendredi !" />
        </Field>
        <Field label="Page ouverte au clic" hint="Une page de KOLABO, ex. /campagnes ou /@pseudo">
          <div className="flex flex-wrap gap-2">
            <input className="input flex-1" value={lien} onChange={(e) => setLien(e.target.value)} />
            <select className="input w-auto" value="" onChange={(e) => e.target.value && setLien(e.target.value)}>
              <option value="">Raccourcis…</option>
              {LIENS.map((l) => <option key={l.v} value={l.v}>{l.l}</option>)}
            </select>
          </div>
        </Field>
        <label className="flex items-center gap-3 text-sm font-semibold">
          <input type="checkbox" className="h-5 w-5 accent-brand-700" checked={email} onChange={(e) => setEmail(e.target.checked)} />
          <Mail className="h-4 w-4 text-brand-700" /> Envoyer aussi par e-mail
          <span className="font-normal text-ink-muted">(sauf à ceux qui ont coupé les e-mails)</span>
        </label>

        {/* Aperçu */}
        <div className="rounded-3xl bg-ink p-4">
          <div className="flex gap-3 rounded-2xl bg-white/95 p-3">
            <img src="/icon-192.png" alt="" className="h-10 w-10 rounded-xl" />
            <div className="min-w-0">
              <p className="text-xs text-ink-muted">KOLABO · maintenant</p>
              <p className="truncate font-bold">{titre || 'Titre de la notification'}</p>
              <p className="line-clamp-2 text-sm text-ink-soft">{corps || 'Ton message apparaîtra ici.'}</p>
            </div>
          </div>
        </div>

        <button className="btn-primary w-full sm:w-auto" disabled={busy || !titre.trim() || (cible === 'user' && !user)} onClick={envoyer}>
          {busy ? <Spinner className="h-4 w-4" /> : <Send className="h-4 w-4" />} Envoyer
        </button>
      </section>

      <section className="card space-y-3">
        <h2 className="font-extrabold">Historique</h2>
        {!hist ? <Spinner /> : !hist.length ? <Empty title="Aucune notification envoyée" /> : (
          <div className="divide-y divide-line">
            {hist.map((h) => (
              <div key={h.id} className="py-3 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <b>{h.titre}</b>
                  <span className="text-xs text-ink-muted">{dateHeure(h.created_at)}</span>
                </div>
                {h.corps && <p className="text-ink-soft">{h.corps}</p>}
                <p className="mt-1 text-xs text-ink-muted">
                  {cibleLabel(h.cible)}{h.pays ? ` · ${h.pays}` : ''} · {h.destinataires} destinataire(s) · {h.appareils} appareil(s){h.email ? ' · + e-mail' : ''} · {h.lien}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
