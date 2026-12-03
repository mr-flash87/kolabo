import { useEffect, useState } from 'react'
import { Save } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { loadSettings } from '../../lib/settings'
import { ACTION_LABELS, CsvButton, Pager } from './shared'
import { dateHeure, fcfa } from '../../lib/format'
import { Empty, Field, PageLoader, toast } from '../../components/ui'

export function Reglages() {
  const [s, setS] = useState<any>(null)
  const [busy, setBusy] = useState(false)
  useEffect(() => { supabase.from('app_settings').select('*').eq('id', 1).single().then(({ data }) => setS(data)) }, [])
  if (!s) return <PageLoader />
  const set = (k: string, v: unknown) => setS({ ...s, [k]: v })
  const save = async () => {
    setBusy(true)
    const { id, updated_at, payment_mode, ...rest } = s
    const { error } = await supabase.from('app_settings').update({
      ...rest, annonce: rest.annonce?.trim() || null, updated_at: new Date().toISOString(),
      frais_entreprise_pct: Number(rest.frais_entreprise_pct), commission_influenceur_pct: Number(rest.commission_influenceur_pct),
      retrait_min: Number(rest.retrait_min), prix_min: Number(rest.prix_min), delai_validation_h: Number(rest.delai_validation_h),
    }).eq('id', 1)
    setBusy(false)
    if (error) return toast.err(error.message)
    await loadSettings(true)
    toast.ok('Réglages enregistrés')
  }
  const ex = 50000
  const frais = Math.round(ex * Number(s.frais_entreprise_pct) / 100)
  const comm = Math.round(ex * Number(s.commission_influenceur_pct) / 100)

  return (
    <div className="space-y-4">
      <section className="card space-y-3">
        <h2 className="font-extrabold">Commissions & montants</h2>
        <p className="muted">S'appliquent aux nouvelles offres uniquement. Les commandes déjà créées gardent leurs montants.</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Frais entreprise (%)" hint="Ajoutés au prix payé par l'entreprise"><input className="input" type="number" step="0.5" min={0} max={50} value={s.frais_entreprise_pct} onChange={(e) => set('frais_entreprise_pct', e.target.value)} /></Field>
          <Field label="Commission influenceur (%)" hint="Retenue sur le prix pour l'influenceur"><input className="input" type="number" step="0.5" min={0} max={50} value={s.commission_influenceur_pct} onChange={(e) => set('commission_influenceur_pct', e.target.value)} /></Field>
          <Field label="Prix minimum d'une prestation (FCFA)"><input className="input" type="number" min={100} step={100} value={s.prix_min} onChange={(e) => set('prix_min', e.target.value)} /></Field>
          <Field label="Retrait minimum (FCFA)"><input className="input" type="number" min={100} step={100} value={s.retrait_min} onChange={(e) => set('retrait_min', e.target.value)} /></Field>
          <Field label="Validation automatique après (heures)" hint="Délai laissé à l'entreprise après la livraison"><input className="input" type="number" min={1} max={720} value={s.delai_validation_h} onChange={(e) => set('delai_validation_h', e.target.value)} /></Field>
        </div>
        <p className="rounded-2xl bg-panel p-3 text-sm">Exemple pour 50 000 F : l'entreprise paie <b>{fcfa(ex + frais)}</b>, l'influenceur reçoit <b>{fcfa(ex - comm)}</b>, KOLABO gagne <b className="text-brand-700">{fcfa(frais + comm)}</b>.</p>
      </section>

      <section className="card space-y-3">
        <h2 className="font-extrabold">Annonce</h2>
        <p className="muted">Bandeau affiché en haut du site et de l'application pour tout le monde. Laissez vide pour le masquer.</p>
        <Field label="Texte de l'annonce"><textarea className="input" rows={2} value={s.annonce ?? ''} onChange={(e) => set('annonce', e.target.value)} placeholder="Ex. Paiements Wave momentanément indisponibles." /></Field>
        <Field label="Style"><select className="input sm:w-48" value={s.annonce_type} onChange={(e) => set('annonce_type', e.target.value)}><option value="info">Information (bleu)</option><option value="alerte">Alerte (orange)</option><option value="succes">Bonne nouvelle (vert)</option></select></Field>
      </section>

      <section className="card space-y-3">
        <h2 className="font-extrabold">Accès au site</h2>
        <Toggle label="Inscriptions ouvertes" text="Désactivez pour bloquer les nouvelles inscriptions." on={s.inscriptions_ouvertes} set={(v) => set('inscriptions_ouvertes', v)} />
        <Toggle label="Mode maintenance" text="Tout le monde voit une page de maintenance, sauf vous (admin). Le texte de l'annonce y est affiché." on={s.maintenance} set={(v) => set('maintenance', v)} danger />
      </section>

      <div className="sticky bottom-safe-bar z-10 flex justify-end md:bottom-4">
        <button className="btn-primary px-8 py-3" disabled={busy} onClick={save}><Save className="h-4 w-4" /> Enregistrer les réglages</button>
      </div>
    </div>
  )
}

function Toggle({ label, text, on, set, danger }: { label: string; text: string; on: boolean; set: (v: boolean) => void; danger?: boolean }) {
  return (
    <button type="button" onClick={() => set(!on)} className="flex w-full items-center gap-3 rounded-2xl bg-panel p-3 text-left">
      <div className="flex-1"><p className="font-bold">{label}</p><p className="text-sm text-ink-muted">{text}</p></div>
      <span className={`relative h-7 w-12 shrink-0 rounded-full transition ${on ? (danger ? 'bg-red-600' : 'bg-brand-700') : 'bg-line'}`}>
        <span className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-all ${on ? 'left-6' : 'left-1'}`} />
      </span>
    </button>
  )
}

const SIZE = 50
export function Journal() {
  const [rows, setRows] = useState<any[] | null>(null)
  const [page, setPage] = useState(0)
  const [total, setTotal] = useState(0)
  useEffect(() => {
    supabase.from('admin_audit').select('*, profiles(nom_complet)', { count: 'exact' }).order('created_at', { ascending: false }).range(page * SIZE, page * SIZE + SIZE - 1)
      .then(({ data, count }) => { setRows(data ?? []); setTotal(count ?? 0) })
  }, [page])
  if (!rows) return <PageLoader />
  if (rows.length === 0) return <Empty title="Aucune action enregistrée" text="Chaque action admin (suspension, remboursement, ajustement…) apparaîtra ici." />
  return (
    <div className="space-y-3">
      <CsvButton name="journal" rows={rows.map((r) => ({ date: r.created_at, admin: r.profiles?.nom_complet, action: r.action, cible: `${r.cible_type}:${r.cible_id}`, details: r.details }))} />
      <div className="card divide-y divide-line p-0">
        {rows.map((r) => (
          <div key={r.id} className="p-3 text-sm">
            <p className="font-bold">{ACTION_LABELS[r.action] ?? r.action} <span className="text-xs font-medium text-ink-muted">· {r.profiles?.nom_complet ?? '—'} · {dateHeure(r.created_at)}</span></p>
            {r.details && <p className="mt-0.5 break-words text-xs text-ink-muted">{Object.entries(r.details).filter(([, v]) => v !== null && v !== '').map(([k, v]) => `${k} : ${typeof v === 'object' ? JSON.stringify(v) : v}`).join(' · ')}</p>}
          </div>
        ))}
      </div>
      <Pager page={page} setPage={setPage} total={total} size={SIZE} />
    </div>
  )
}
