import { useEffect, useState } from 'react'
import { AlertTriangle, Clock, Scale, ShieldCheck, Wallet } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { compact, fcfa } from '../../lib/format'
import { PageLoader, StatusBadge, toast } from '../../components/ui'
import { Stat } from './shared'
import type { Section } from './Admin'

export default function Dashboard({ s, go, reload }: { s: any; go: (t: Section) => void; reload: () => void }) {
  const [mode, setMode] = useState<string | null>(null)
  useEffect(() => { if (s) setMode(s.payment_mode) }, [s])
  if (!s) return <PageLoader />

  const switchMode = async () => {
    const next = mode === 'afripay' ? 'simulation' : 'afripay'
    const txt = next === 'afripay'
      ? 'Activer les paiements AfriPay ? Les entreprises paieront via le checkout AfriPay (test ou réel selon la clé configurée).'
      : 'Repasser en SIMULATION ? Les commandes seront marquées payées SANS argent réel. À utiliser uniquement pour tester.'
    if (!confirm(txt)) return
    const { error } = await supabase.from('app_settings').update({ payment_mode: next, updated_at: new Date().toISOString() }).eq('id', 1)
    if (error) return toast.err(error.message)
    setMode(next); toast.ok('Mode de paiement mis à jour'); reload()
  }

  const todo = [
    { n: s.captures_a_verifier, label: 'captures à vérifier', icon: ShieldCheck, go: 'verif' as Section },
    { n: s.litiges, label: 'litiges ouverts', icon: Scale, go: 'litiges' as Section },
    { n: s.retraits_en_attente, label: `retraits à payer (${fcfa(s.montant_retraits_en_attente)})`, icon: Wallet, go: 'retraits' as Section },
    { n: s.retards, label: 'commandes en retard de livraison', icon: Clock, go: 'commandes' as Section },
    { n: s.paiements_a_rembourser, label: 'paiements à rembourser', icon: AlertTriangle, go: 'paiements' as Section },
  ].filter((t) => t.n > 0)

  const max = Math.max(1, ...(s.volume_30j ?? []).map((d: any) => d.montant))
  const maxI = Math.max(1, ...(s.inscriptions_30j ?? []).map((d: any) => d.n))

  return (
    <div className="space-y-4">
      <div className={`card flex flex-col gap-3 sm:flex-row sm:items-center ${mode === 'simulation' ? 'border-amber-300 bg-amber-50' : 'border-emerald-300 bg-emerald-50'}`}>
        <div className="flex-1">
          <p className="font-bold">Mode de paiement : {mode === 'afripay' ? '🟢 AfriPay' : '🟠 Simulation'}</p>
          <p className="muted">{mode === 'afripay' ? 'Les paiements et retraits passent par AfriPay.' : 'Paiements simulés : aucun argent réel. Ne pas laisser ce mode une fois le site ouvert au public.'}</p>
        </div>
        <button className="btn-ghost" onClick={switchMode}>{mode === 'afripay' ? 'Passer en simulation' : 'Activer AfriPay'}</button>
      </div>

      {todo.length > 0 && (
        <div className="card space-y-1 p-2">
          <p className="px-2 pt-1 text-sm font-bold">À traiter</p>
          {todo.map((t) => (
            <button key={t.label} onClick={() => go(t.go)} className="flex w-full items-center gap-3 rounded-2xl px-2 py-2 text-left hover:bg-panel">
              <span className="icon-badge h-9 w-9"><t.icon className="h-4 w-4" /></span>
              <span className="flex-1 text-sm font-semibold"><b className="text-brand-700">{t.n}</b> {t.label}</span>
              <span className="text-xs font-bold text-brand-700">Voir →</span>
            </button>
          ))}
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat tone="brand" label="Commissions KOLABO" value={fcfa(s.commissions)} sub={`Ce mois : ${fcfa(s.commissions_mois)}`} />
        <Stat tone="ink" label="Volume payé" value={fcfa(s.volume_paye)} sub={`Ce mois : ${fcfa(s.volume_mois)}`} />
        <Stat label="Argent en séquestre" value={fcfa(s.sequestre)} sub="Bloqué jusqu'à validation" />
        <Stat label="Soldes à retirer" value={fcfa(s.soldes_disponibles)} sub={`Déjà versé : ${fcfa(s.retraits_payes)}`} />
        <Stat label="Influenceurs" value={s.nb_influenceurs} sub={`${s.nb_verifies} vérifiés`} />
        <Stat label="Entreprises" value={s.nb_entreprises} sub={`+${s.inscrits_7j} inscrits en 7 j`} />
        <Stat label="Commandes" value={s.nb_commandes} sub={`Panier moyen ${fcfa(s.panier_moyen)}`} />
        <Stat label="Campagnes ouvertes" value={s.nb_campagnes_ouvertes} sub={`${s.nb_suspendus} compte(s) suspendu(s)`} />
      </div>

      <div className="grid gap-3 lg:grid-cols-2">
        <div className="card">
          <p className="mb-3 font-bold">Volume payé · 30 jours</p>
          {s.volume_30j.length === 0 ? <p className="muted">Aucun paiement sur la période.</p> : (
            <div className="flex h-36 items-end gap-1">
              {(s.volume_30j ?? []).map((d: any) => (
                <div key={d.jour} title={`${d.jour} · ${fcfa(d.montant)}`} className="flex-1 rounded-t bg-brand-700" style={{ height: `${Math.max(4, (d.montant / max) * 140)}px` }} />
              ))}
            </div>
          )}
        </div>
        <div className="card">
          <p className="mb-3 font-bold">Inscriptions · 30 jours</p>
          {!s.inscriptions_30j?.length ? <p className="muted">Aucune inscription sur la période.</p> : (
            <div className="flex h-36 items-end gap-1">
              {(s.inscriptions_30j ?? []).map((d: any) => (
                <div key={d.jour} title={`${d.jour} · ${d.n}`} className="flex-1 rounded-t bg-ink" style={{ height: `${Math.max(4, (d.n / maxI) * 140)}px` }} />
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="grid gap-3 lg:grid-cols-2">
        <Top title="Top influenceurs (gains validés)" rows={(s.top_influenceurs ?? []).map((t: any) => [t.nom_complet + (t.username ? ` · @${t.username}` : ''), t.montant, t.nb])} />
        <Top title="Top entreprises (dépenses)" rows={(s.top_entreprises ?? []).map((t: any) => [t.nom, t.montant, t.nb])} />
      </div>

      <div className="card">
        <p className="mb-3 font-bold">Commandes par statut</p>
        <div className="flex flex-wrap gap-2">
          {Object.keys(s.commandes_par_statut).length === 0 && <p className="muted">Aucune commande.</p>}
          {Object.entries(s.commandes_par_statut ?? {}).map(([k, v]) => <span key={k} className="flex items-center gap-1"><StatusBadge statut={k} /><b>{String(v)}</b></span>)}
        </div>
        <p className="mt-3 text-xs text-ink-muted">{compact(s.messages_masques)} message(s) avec coordonnées masquées</p>
      </div>
    </div>
  )
}

function Top({ title, rows }: { title: string; rows: [string, number, number][] }) {
  return (
    <div className="card">
      <p className="mb-2 font-bold">{title}</p>
      {rows.length === 0 ? <p className="muted">Pas encore de données.</p> : rows.map(([n, m, c], i) => (
        <div key={i} className="flex items-center gap-3 py-1.5 text-sm">
          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-panel text-xs font-bold">{i + 1}</span>
          <span className="min-w-0 flex-1 truncate font-semibold">{n}</span>
          <span className="text-ink-muted">{c} cmd</span>
          <span className="font-bold">{fcfa(m)}</span>
        </div>
      ))}
    </div>
  )
}
