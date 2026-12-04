import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { BadgeCheck, Ban, ExternalLink, Mail, Pencil, Phone, Search, ShieldCheck, Trash2, UserCog, Wallet } from 'lucide-react'
import { compact, dateFr, dateHeure, fcfa, safeHref } from '../../lib/format'
import { operateurLabel, plateformeLabel } from '../../lib/constants'
import { Avatar, Empty, Field, Modal, PageLoader, Stars, StatusBadge, Tabs, Verified } from '../../components/ui'
import { CsvButton, Pager, Row, Toolbar, ask, rpc } from './shared'

type U = {
  id: string; role: string; nom_complet: string; pays: string | null; ville: string | null; avatar_url: string | null; suspendu: boolean
  created_at: string; email: string; last_sign_in_at: string | null; email_confirme: boolean; username: string | null; verifie: boolean | null
  total_abonnes: number | null; nom_entreprise: string | null; solde_disponible: number; solde_en_attente: number
}
const SIZE = 30

export default function Users() {
  const [q, setQ] = useState('')
  const [role, setRole] = useState('')
  const [filtre, setFiltre] = useState('')
  const [page, setPage] = useState(0)
  const [res, setRes] = useState<{ total: number; rows: U[] } | null>(null)
  const [sel, setSel] = useState<string | null>(null)

  const load = async () => {
    const r = await rpc('admin_list_users', { p_q: q || null, p_role: role || null, p_filtre: filtre || null, p_limit: SIZE, p_offset: page * SIZE })
    if (r.ok) setRes(r.data as any)
  }
  useEffect(() => { load() }, [role, filtre, page])

  return (
    <div className="space-y-3">
      <Toolbar>
        <form onSubmit={(e) => { e.preventDefault(); setPage(0); load() }} className="flex flex-1 gap-2">
          <div className="relative flex-1"><Search className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
            <input className="input pl-10" placeholder="Nom, e-mail, @username, entreprise…" value={q} onChange={(e) => setQ(e.target.value)} /></div>
          <button className="btn-primary">Chercher</button>
        </form>
        <select className="input sm:w-40" value={role} onChange={(e) => { setPage(0); setRole(e.target.value) }}>
          <option value="">Tous les rôles</option><option value="influenceur">Influenceurs</option><option value="entreprise">Entreprises</option><option value="admin">Admins</option>
        </select>
        <select className="input sm:w-44" value={filtre} onChange={(e) => { setPage(0); setFiltre(e.target.value) }}>
          <option value="">Tous les statuts</option><option value="suspendus">Suspendus</option><option value="verifies">Vérifiés</option><option value="non_verifies">Non vérifiés</option>
        </select>
        <CsvButton name="utilisateurs" rows={res?.rows ?? null} />
      </Toolbar>
      {!res ? <PageLoader /> : res.rows.length === 0 ? <Empty title="Aucun utilisateur" /> : (
        <>
          <p className="text-sm font-semibold text-ink-muted">{res.total} utilisateur(s)</p>
          <div className="card divide-y divide-line p-0">
            {res.rows.map((u) => (
              <button key={u.id} onClick={() => setSel(u.id)} className="flex w-full items-center gap-3 p-3 text-left hover:bg-panel">
                <Avatar url={u.avatar_url} name={u.nom_complet} size={40} />
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-1 truncate font-semibold">
                    {u.role === 'entreprise' && u.nom_entreprise ? u.nom_entreprise : u.nom_complet || '—'} {u.verifie && <Verified />}
                    {u.suspendu && <span className="rounded-full bg-red-100 px-2 text-xs font-bold text-red-700">suspendu</span>}
                  </p>
                  <p className="truncate text-xs text-ink-muted">{u.email} · <span className="capitalize">{u.role}</span>{u.username ? ` · @${u.username}` : ''}</p>
                </div>
                <div className="hidden text-right text-xs sm:block">
                  {u.role === 'influenceur' && <p className="font-bold">{fcfa(u.solde_disponible)}</p>}
                  <p className="text-ink-muted">inscrit le {dateFr(u.created_at)}</p>
                </div>
              </button>
            ))}
          </div>
          <Pager page={page} setPage={setPage} total={res.total} size={SIZE} />
        </>
      )}
      <UserDetail id={sel} onClose={() => setSel(null)} onChange={load} />
    </div>
  )
}

type Tab = 'profil' | 'argent' | 'commandes' | 'offre' | 'avis'

export function UserDetail({ id, onClose, onChange }: { id: string | null; onClose: () => void; onChange?: () => void }) {
  const [d, setD] = useState<any>(null)
  const [tab, setTab] = useState<Tab>('profil')
  const [edit, setEdit] = useState<any>(null)
  const [adj, setAdj] = useState<{ montant: string; compte: string; motif: string } | null>(null)

  const load = async () => { if (!id) return; const r = await rpc('admin_user_detail', { p_user: id }); if (r.ok) setD(r.data) }
  useEffect(() => { setD(null); setTab('profil'); load() }, [id])
  const done = () => { load(); onChange?.() }

  if (!id) return null
  const p = d?.profile, inf = d?.influenceur, ent = d?.entreprise, w = d?.wallet

  const suspend = async () => {
    const motif = p.suspendu ? 'réactivation' : ask(`Motif de la suspension de ${p.nom_complet} :`)
    if (!motif) return
    if ((await rpc('admin_set_suspended', { p_user: id, p_suspendu: !p.suspendu, p_motif: motif }, p.suspendu ? 'Compte réactivé' : 'Compte suspendu : connexion bloquée')).ok) done()
  }
  const setRole = async (role: string) => {
    if (!confirm(`Changer le rôle en « ${role} » ?`)) return
    if ((await rpc('admin_set_role', { p_user: id, p_role: role }, 'Rôle modifié')).ok) done()
  }
  const badge = async () => { if ((await rpc('admin_set_verified', { p_user: id, p_verifie: !inf.verifie }, inf.verifie ? 'Badge retiré' : 'Badge Vérifié attribué')).ok) done() }
  const save = async () => {
    const r = await rpc('admin_update_user', { p_user: id, p_nom: edit.nom, p_pays: edit.pays || null, p_ville: edit.ville || null, p_username: edit.username ?? null, p_bio: edit.bio ?? null, p_nom_entreprise: edit.entreprise ?? null }, 'Profil mis à jour')
    if (r.ok) { setEdit(null); done() }
  }
  const adjust = async () => {
    if (!adj) return
    const r = await rpc('admin_wallet_adjust', { p_user: id, p_montant: Math.round(Number(adj.montant)), p_compte: adj.compte, p_motif: adj.motif }, 'Wallet ajusté')
    if (r.ok) { setAdj(null); done() }
  }
  const toggleService = async (s: any) => { if ((await rpc('admin_set_service_active', { p_id: s.id, p_actif: !s.actif }, s.actif ? 'Prestation masquée' : 'Prestation réactivée')).ok) done() }
  const delReview = async (r: any) => {
    const motif = ask('Motif de la suppression de cet avis :'); if (!motif) return
    if ((await rpc('admin_delete_review', { p_id: r.id, p_motif: motif }, 'Avis supprimé')).ok) done()
  }

  return (
    <Modal open={!!id} onClose={onClose} title="Fiche utilisateur" wide>
      {!d ? <PageLoader /> : (
        <div className="space-y-4">
          <div className="flex items-start gap-3">
            <Avatar url={p.avatar_url} name={p.nom_complet} size={56} />
            <div className="min-w-0 flex-1">
              <p className="flex flex-wrap items-center gap-1 text-lg font-extrabold">{ent?.nom_entreprise || p.nom_complet} {inf?.verifie && <Verified />}
                {p.suspendu && <span className="rounded-full bg-red-100 px-2 text-xs font-bold text-red-700">suspendu</span>}</p>
              <p className="text-sm capitalize text-ink-muted">{p.role}{inf?.username ? ` · @${inf.username}` : ''} · inscrit le {dateFr(p.created_at)}</p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {p.role !== 'admin' && <button className={`btn-ghost py-2 ${p.suspendu ? '' : 'text-red-600'}`} onClick={suspend}><Ban className="h-4 w-4" /> {p.suspendu ? 'Réactiver' : 'Suspendre'}</button>}
            {inf && <button className="btn-ghost py-2" onClick={badge}><BadgeCheck className="h-4 w-4" /> {inf.verifie ? 'Retirer le badge' : 'Badge Vérifié'}</button>}
            <button className="btn-ghost py-2" onClick={() => setEdit({ nom: p.nom_complet, pays: p.pays ?? '', ville: p.ville ?? '', username: inf?.username ?? undefined, bio: inf?.bio ?? undefined, entreprise: ent?.nom_entreprise ?? undefined })}><Pencil className="h-4 w-4" /> Modifier</button>
            {inf?.username && <Link to={`/@${inf.username}`} target="_blank" className="btn-ghost py-2"><ExternalLink className="h-4 w-4" /> Media kit</Link>}
            <label className="btn-ghost relative py-2"><UserCog className="h-4 w-4" /> Rôle
              <select className="absolute inset-0 cursor-pointer opacity-0" value={p.role} onChange={(e) => setRole(e.target.value)}>
                <option value="influenceur">Influenceur</option><option value="entreprise">Entreprise</option><option value="admin">Admin</option>
              </select>
            </label>
          </div>

          <Tabs value={tab} onChange={setTab} tabs={[
            { id: 'profil', label: 'Profil' }, { id: 'argent', label: 'Argent' }, { id: 'commandes', label: 'Commandes', count: d.commandes.length },
            ...(inf ? [{ id: 'offre' as Tab, label: 'Réseaux & tarifs' }] : []), { id: 'avis', label: 'Avis', count: d.avis_recus.length },
          ]} />

          {tab === 'profil' && (
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-3xl bg-panel p-4">
                <Row k="E-mail" v={<a href={`mailto:${d.email}`} className="inline-flex items-center gap-1 text-brand-700"><Mail className="h-3.5 w-3.5" />{d.email}</a>} />
                <Row k="E-mail confirmé" v={d.email_confirme ? 'Oui' : 'Non'} />
                <Row k="Téléphone" v={d.telephone ? <a href={`tel:${d.telephone}`} className="inline-flex items-center gap-1 text-brand-700"><Phone className="h-3.5 w-3.5" />{d.telephone}</a> : '—'} />
                <Row k="Pays / ville" v={[p.ville, p.pays].filter(Boolean).join(', ') || '—'} />
                <Row k="Dernière connexion" v={dateHeure(d.derniere_connexion)} />
                <Row k="Contournements détectés" v={<span className={d.nb_messages_masques > 0 ? 'text-red-600' : ''}>{d.nb_messages_masques}</span>} />
              </div>
              <div className="rounded-3xl bg-panel p-4">
                {inf && <><Row k="Audience totale" v={compact(inf.total_abonnes)} /><Row k="Note" v={inf.nb_avis ? <Stars value={inf.note_moyenne} count={inf.nb_avis} /> : '—'} /><Row k="Niches" v={inf.niches?.join(', ') || '—'} /><Row k="Thème media kit" v={inf.mediakit_theme} /></>}
                {ent && <><Row k="Entreprise" v={ent.nom_entreprise} /><Row k="Secteur" v={ent.secteur} /><Row k="Site web" v={ent.site_web} /><Row k="Note" v={ent.nb_avis ? <Stars value={ent.note_moyenne} count={ent.nb_avis} /> : '—'} /></>}
                {inf?.bio && <p className="mt-2 whitespace-pre-line text-sm text-ink-soft">{inf.bio}</p>}
                {ent?.description && <p className="mt-2 whitespace-pre-line text-sm text-ink-soft">{ent.description}</p>}
              </div>
            </div>
          )}

          {tab === 'argent' && (
            <div className="space-y-3">
              <div className="grid grid-cols-3 gap-2">
                <div className="rounded-3xl bg-emerald-50 p-3"><p className="text-xs font-semibold text-emerald-800">Disponible</p><p className="font-extrabold">{fcfa(w?.solde_disponible)}</p></div>
                <div className="rounded-3xl bg-amber-50 p-3"><p className="text-xs font-semibold text-amber-800">Séquestre</p><p className="font-extrabold">{fcfa(w?.solde_en_attente)}</p></div>
                <div className="rounded-3xl bg-panel p-3"><p className="text-xs font-semibold text-ink-muted">Total gagné</p><p className="font-extrabold">{fcfa(w?.total_gagne)}</p></div>
              </div>
              <button className="btn-ghost" onClick={() => setAdj({ montant: '', compte: 'disponible', motif: '' })}><Wallet className="h-4 w-4" /> Créditer / débiter le wallet</button>
              <p className="font-bold">Transactions</p>
              {d.transactions.length === 0 ? <p className="muted">Aucune transaction.</p> : (
                <div className="divide-y divide-line rounded-3xl bg-panel px-4">
                  {d.transactions.map((t: any) => (
                    <div key={t.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                      <div className="min-w-0"><p className="truncate font-semibold">{t.libelle}</p><p className="text-xs text-ink-muted">{t.type} · {dateHeure(t.created_at)}</p></div>
                      <span className={`whitespace-nowrap font-bold ${t.montant < 0 ? 'text-red-600' : 'text-emerald-700'}`}>{t.montant > 0 ? '+' : ''}{fcfa(t.montant)}</span>
                    </div>
                  ))}
                </div>
              )}
              {d.retraits.length > 0 && <>
                <p className="font-bold">Retraits</p>
                <div className="divide-y divide-line rounded-3xl bg-panel px-4">
                  {d.retraits.map((r: any) => (
                    <div key={r.id} className="flex justify-between gap-3 py-2 text-sm"><span>{operateurLabel(r.operateur)} · {r.numero}<br /><span className="text-xs text-ink-muted">{dateHeure(r.created_at)} · {r.statut}</span></span><b>{fcfa(r.montant)}</b></div>
                  ))}
                </div>
              </>}
            </div>
          )}

          {tab === 'commandes' && (d.commandes.length === 0 ? <p className="muted">Aucune commande.</p> : (
            <div className="divide-y divide-line rounded-3xl bg-panel px-4">
              {d.commandes.map((o: any) => (
                <Link key={o.id} to={`/commandes/${o.id}`} target="_blank" className="flex items-center justify-between gap-3 py-2 text-sm">
                  <span className="min-w-0"><span className="block truncate font-semibold">{o.titre}</span><span className="text-xs text-ink-muted">{o.reference} · {dateFr(o.created_at)}</span></span>
                  <span className="flex flex-col items-end gap-1"><StatusBadge statut={o.statut} /><b>{fcfa(o.montant_paye)}</b></span>
                </Link>
              ))}
            </div>
          ))}

          {tab === 'offre' && (
            <div className="space-y-3">
              <div className="grid gap-2 sm:grid-cols-2">
                {d.reseaux.length === 0 && <p className="muted">Aucun réseau.</p>}
                {d.reseaux.map((r: any) => (
                  <div key={r.id} className="rounded-3xl bg-panel p-3 text-sm">
                    <p className="font-bold">{plateformeLabel(r.plateforme)} · {compact(r.abonnes)}</p>
                    <p className="text-xs text-ink-muted">{compact(r.vues_moyennes)} vues moy. · {r.taux_engagement} % eng.</p>
                    {r.lien_profil && <a href={safeHref(r.lien_profil)} target="_blank" className="text-xs font-semibold text-brand-700">Ouvrir le profil ↗</a>}
                  </div>
                ))}
              </div>
              <p className="font-bold">Prestations</p>
              {d.services.length === 0 ? <p className="muted">Aucune prestation.</p> : d.services.map((s: any) => (
                <div key={s.id} className={`flex items-center gap-3 rounded-3xl bg-panel p-3 text-sm ${s.actif ? '' : 'opacity-60'}`}>
                  <div className="min-w-0 flex-1"><p className="font-semibold">{s.titre}</p><p className="text-xs text-ink-muted">{plateformeLabel(s.plateforme)} · {s.delai_jours} j</p></div>
                  <b>{fcfa(s.prix)}</b>
                  <button className="btn-ghost py-1.5 text-xs" onClick={() => toggleService(s)}>{s.actif ? 'Masquer' : 'Réactiver'}</button>
                </div>
              ))}
            </div>
          )}

          {tab === 'avis' && (d.avis_recus.length === 0 ? <p className="muted">Aucun avis reçu.</p> : (
            <div className="space-y-2">
              {d.avis_recus.map((r: any) => (
                <div key={r.id} className="flex items-start gap-3 rounded-3xl bg-panel p-3">
                  <div className="flex-1"><Stars value={r.note} /><p className="mt-1 text-sm">{r.commentaire || <i className="text-ink-muted">Sans commentaire</i>}</p><p className="text-xs text-ink-muted">{dateFr(r.created_at)}</p></div>
                  <button className="btn-ghost py-1.5 text-red-600" onClick={() => delReview(r)} title="Supprimer"><Trash2 className="h-4 w-4" /></button>
                </div>
              ))}
            </div>
          ))}

          {edit && (
            <div className="space-y-3 rounded-3xl border border-line p-4">
              <p className="flex items-center gap-2 font-bold"><ShieldCheck className="h-4 w-4 text-brand-700" /> Modifier le profil</p>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Nom complet"><input className="input" value={edit.nom} onChange={(e) => setEdit({ ...edit, nom: e.target.value })} /></Field>
                {edit.entreprise !== undefined && <Field label="Nom de l'entreprise"><input className="input" value={edit.entreprise} onChange={(e) => setEdit({ ...edit, entreprise: e.target.value })} /></Field>}
                {edit.username !== undefined && <Field label="Nom d'utilisateur"><input className="input" value={edit.username ?? ''} onChange={(e) => setEdit({ ...edit, username: e.target.value })} /></Field>}
                <Field label="Pays"><input className="input" value={edit.pays} onChange={(e) => setEdit({ ...edit, pays: e.target.value })} /></Field>
                <Field label="Ville"><input className="input" value={edit.ville} onChange={(e) => setEdit({ ...edit, ville: e.target.value })} /></Field>
              </div>
              {edit.bio !== undefined && <Field label="Bio"><textarea className="input" rows={3} value={edit.bio ?? ''} onChange={(e) => setEdit({ ...edit, bio: e.target.value })} /></Field>}
              <div className="flex gap-2"><button className="btn-primary" onClick={save}>Enregistrer</button><button className="btn-ghost" onClick={() => setEdit(null)}>Annuler</button></div>
            </div>
          )}

          {adj && (
            <div className="space-y-3 rounded-3xl border border-line p-4">
              <p className="font-bold">Ajuster le wallet</p>
              <p className="text-xs text-ink-muted">Montant positif = crédit, négatif = débit. Chaque ajustement est enregistré dans le journal et visible par l'utilisateur.</p>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Montant (FCFA)"><input className="input" type="number" value={adj.montant} onChange={(e) => setAdj({ ...adj, montant: e.target.value })} placeholder="ex. 5000 ou -2000" /></Field>
                <Field label="Compte"><select className="input" value={adj.compte} onChange={(e) => setAdj({ ...adj, compte: e.target.value })}><option value="disponible">Solde disponible</option><option value="en_attente">Séquestre</option></select></Field>
              </div>
              <Field label="Motif (visible par l'utilisateur)"><input className="input" value={adj.motif} onChange={(e) => setAdj({ ...adj, motif: e.target.value })} /></Field>
              <div className="flex gap-2"><button className="btn-primary" disabled={!Number(adj.montant) || !adj.motif.trim()} onClick={adjust}>Appliquer</button><button className="btn-ghost" onClick={() => setAdj(null)}>Annuler</button></div>
            </div>
          )}
        </div>
      )}
    </Modal>
  )
}
