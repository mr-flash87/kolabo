import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Bell, BellOff, BellRing, CheckCheck, Mail, Send, Share, X } from 'lucide-react'
import { useAuth } from '../lib/auth'
import { supabase } from '../lib/supabase'
import { ETAPES, clearBadge, disablePush, enablePush, isIOS, pushState, refreshPush, testPush, type Etape, type PushState } from '../lib/push'
import { Modal, Spinner, toast } from './ui'
import { errMsg } from '../lib/supabase'

let lienNotifsVu = false

type Notif = { id: string; type: string; titre: string; corps: string | null; lien: string | null; lu: boolean; created_at: string }

const ilya = (d: string) => {
  const s = (Date.now() - new Date(d).getTime()) / 1000
  if (s < 60) return "à l'instant"
  if (s < 3600) return `il y a ${Math.floor(s / 60)} min`
  if (s < 86400) return `il y a ${Math.floor(s / 3600)} h`
  if (s < 604800) return `il y a ${Math.floor(s / 86400)} j`
  return new Date(d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })
}

const dejaAffiches = new Set<string>()

/** Notifications de l'utilisateur, en temps réel */
function useNotifs(userId?: string) {
  const [rows, setRows] = useState<Notif[]>([])
  const load = async () => {
    if (!userId) return
    const { data } = await supabase.from('notifications').select('id, type, titre, corps, lien, lu, created_at').order('created_at', { ascending: false }).limit(40)
    setRows((data as Notif[]) ?? [])
  }
  useEffect(() => {
    if (!userId) return
    load()
    const ch = supabase.channel(`notifs-${userId}-${Math.random().toString(36).slice(2, 8)}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'notifications', filter: `user_id=eq.${userId}` }, (p) => {
        const n = p.new as Notif
        setRows((r) => [n, ...r.filter((x) => x.id !== n.id)].slice(0, 40))
        if (document.visibilityState === 'visible' && !dejaAffiches.has(n.id)) { dejaAffiches.add(n.id); toast.ok(n.titre) }
      }).subscribe()
    return () => { supabase.removeChannel(ch) }
  }, [userId])
  return { rows, setRows, reload: load }
}

export function NotifBell({ className = '' }: { className?: string }) {
  const { profile, refreshProfile } = useAuth()
  const nav = useNavigate()
  const [params, setParams] = useSearchParams()
  const { rows, setRows } = useNotifs(profile?.id)
  const [open, setOpen] = useState(false)
  const [etat, setEtat] = useState<PushState | null>(null)
  const [busy, setBusy] = useState(false)
  const [etape, setEtape] = useState<Etape | null>(null)
  const unread = rows.filter((r) => !r.lu).length

  // lien « Gérer mes e-mails » reçu par e-mail : ouvre directement le panneau
  useEffect(() => {
    // la cloche existe en double (mobile + ordinateur) : une seule s'ouvre
    if (params.get('notifs') === '1' && !lienNotifsVu) { lienNotifsVu = true; setOpen(true); params.delete('notifs'); setParams(params, { replace: true }) }
  }, [params])

  useEffect(() => { refreshPush(); pushState().then(setEtat) }, [profile?.id])
  useEffect(() => { if (open) pushState().then(setEtat) }, [open])

  const markAll = async () => {
    if (!unread) return
    setRows(rows.map((r) => ({ ...r, lu: true })))
    clearBadge()
    await supabase.from('notifications').update({ lu: true }).eq('lu', false)
  }
  const go = async (n: Notif) => {
    setOpen(false)
    if (!n.lu) { setRows(rows.map((r) => r.id === n.id ? { ...r, lu: true } : r)); supabase.from('notifications').update({ lu: true }).eq('id', n.id).then() }
    if (n.lien) nav(n.lien)
  }
  const toggle = async () => {
    setBusy(true)
    try {
      if (etat === 'actif') { await disablePush(); setEtat('inactif'); toast.ok('Notifications désactivées sur cet appareil') }
      else { const e = await enablePush(setEtape); setEtat(e); if (e === 'actif') toast.ok('Notifications activées 🔔'); else if (e === 'bloque') toast.err('Notifications bloquées dans les réglages du navigateur') }
    } catch (e) { toast.err(errMsg(e)) }
    setBusy(false); setEtape(null)
  }
  const tester = async () => {
    try { await testPush(); toast.ok('Notification de test envoyée : elle arrive dans quelques secondes') } catch (e) { toast.err(errMsg(e)) }
  }
  const emailsActifs = profile?.emails_actifs !== false
  const toggleEmails = async () => {
    const { error } = await supabase.rpc('set_emails_actifs', { p_actif: !emailsActifs })
    if (error) return toast.err(errMsg(error))
    await refreshProfile()
    toast.ok(emailsActifs ? 'E-mails désactivés' : 'E-mails activés ✉️')
  }

  return (
    <>
      <button onClick={() => setOpen(true)} className={`relative rounded-full p-2.5 text-ink-soft hover:bg-panel dark:text-slate-300 ${className}`} title="Notifications" aria-label="Notifications">
        <Bell className="h-5 w-5" />
        {unread > 0 && <span className="absolute right-1 top-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-accent-500 px-1 text-[10px] font-bold text-white ring-2 ring-white dark:ring-slate-900">{unread > 9 ? '9+' : unread}</span>}
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title="Notifications">
        <PushCard etat={etat} busy={busy} etape={etape} onToggle={toggle} onTest={tester} />
        <div className="mt-3 flex items-center gap-3 rounded-3xl border border-line p-4 dark:border-slate-800">
          <Mail className="h-6 w-6 shrink-0 text-brand-700" />
          <p className="flex-1 text-sm font-semibold">Recevoir aussi par e-mail les commandes, paiements et nouvelles campagnes</p>
          <button onClick={toggleEmails} role="switch" aria-checked={emailsActifs} aria-label="E-mails"
            className={`relative h-7 w-12 shrink-0 rounded-full transition ${emailsActifs ? 'bg-brand-700' : 'bg-slate-300'}`}>
            <span className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-all ${emailsActifs ? 'left-6' : 'left-1'}`} />
          </button>
        </div>
        <div className="mb-2 mt-4 flex items-center justify-between">
          <p className="text-sm font-bold text-ink-muted">{unread ? `${unread} non lue${unread > 1 ? 's' : ''}` : 'Tout est lu'}</p>
          {unread > 0 && <button onClick={markAll} className="inline-flex items-center gap-1 text-sm font-bold text-brand-700"><CheckCheck className="h-4 w-4" /> Tout marquer lu</button>}
        </div>
        {rows.length === 0 ? <p className="py-10 text-center text-sm text-ink-muted">Aucune notification pour l'instant.</p> : (
          <div className="-mx-2 divide-y divide-line dark:divide-slate-800">
            {rows.map((n) => (
              <button key={n.id} onClick={() => go(n)} className={`flex w-full gap-3 rounded-2xl px-2 py-3 text-left hover:bg-panel dark:hover:bg-slate-800 ${n.lu ? 'opacity-60' : ''}`}>
                <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${n.lu ? 'bg-transparent' : 'bg-brand-700'}`} />
                <span className="min-w-0 flex-1">
                  <span className="block font-bold leading-snug">{n.titre}</span>
                  {n.corps && <span className="line-clamp-2 block text-sm text-ink-soft dark:text-slate-300">{n.corps}</span>}
                  <span className="text-xs text-ink-muted">{ilya(n.created_at)}</span>
                </span>
              </button>
            ))}
          </div>
        )}
      </Modal>
    </>
  )
}

function PushCard({ etat, busy, etape, onToggle, onTest }: { etat: PushState | null; busy: boolean; etape: Etape | null; onToggle: () => void; onTest: () => void }) {
  if (!etat || etat === 'non_supporte') return null
  if (etat === 'installer') return <InstallIOS />
  if (etat === 'bloque') return (
    <div className="flex gap-3 rounded-3xl bg-amber-50 p-4 text-sm text-amber-900"><BellOff className="h-5 w-5 shrink-0" />
      <p>Les notifications sont bloquées pour KOLABO. Autorisez-les dans les réglages de votre navigateur ou de votre téléphone (Notifications → KOLABO), puis revenez ici.</p></div>
  )
  return (
    <div className={`rounded-3xl p-4 ${etat === 'actif' ? 'bg-emerald-50 text-emerald-900' : 'bg-brand-50 text-brand-900'}`}>
      <div className="flex items-center gap-3">
        <BellRing className="h-6 w-6 shrink-0" />
        <p className="flex-1 text-sm font-semibold">{etat === 'actif' ? 'Notifications activées sur cet appareil' : 'Recevez les messages, offres et paiements même app fermée'}</p>
        <button onClick={onToggle} disabled={busy} className={`${etat === 'actif' ? 'btn-ghost' : 'btn-primary'} shrink-0 py-2 text-sm`}>
          {busy ? <><Spinner className="h-4 w-4" />{etape && <span className="text-xs">{ETAPES[etape]}</span>}</> : etat === 'actif' ? 'Désactiver' : 'Activer'}
        </button>
      </div>
      {etat === 'actif' && <button onClick={onTest} className="mt-3 inline-flex items-center gap-1.5 text-sm font-bold text-emerald-800 underline-offset-2 hover:underline"><Send className="h-4 w-4" /> Envoyer une notification de test</button>}
    </div>
  )
}

function InstallIOS() {
  return (
    <div className="rounded-3xl bg-brand-50 p-4 text-sm text-brand-900">
      <p className="font-bold">📲 Installez KOLABO pour recevoir les notifications</p>
      <ol className="mt-2 list-decimal space-y-1 pl-5">
        <li>Touchez <Share className="inline h-4 w-4 align-text-bottom" /> <b>Partager</b> en bas de Safari</li>
        <li>Choisissez <b>« Sur l'écran d'accueil »</b></li>
        <li>Ouvrez KOLABO depuis l'icône, puis activez les notifications ici</li>
      </ol>
    </div>
  )
}

/** Bandeau proposé une fois aux utilisateurs connectés (masquable 7 jours) */
export function PushBanner() {
  const { profile } = useAuth()
  const [etat, setEtat] = useState<PushState | null>(null)
  const [busy, setBusy] = useState(false)
  const [etape, setEtape] = useState<Etape | null>(null)
  const KEY = 'kolabo-push-banner'
  const masque = () => { try { return Number(localStorage.getItem(KEY) ?? 0) > Date.now() } catch { return false } }
  useEffect(() => { if (profile && !masque()) pushState().then(setEtat) }, [profile?.id])
  if (!profile || !etat || !['inactif', 'installer'].includes(etat) || masque()) return null
  if (etat === 'installer' && !isIOS()) return null
  const close = () => { try { localStorage.setItem(KEY, String(Date.now() + 7 * 864e5)) } catch { /* */ } setEtat(null) }
  const activer = async () => {
    setBusy(true)
    try { const e = await enablePush(setEtape); if (e === 'actif') { toast.ok('Notifications activées 🔔'); setEtat(null) } else { setEtat(e); if (e === 'bloque') { toast.err('Notifications refusées'); close() } } }
    catch (e) { toast.err(errMsg(e)) }
    setBusy(false); setEtape(null)
  }
  return (
    <div className="relative mb-4 rounded-4xl border border-brand-100 bg-brand-50 p-4 pr-10 dark:border-slate-800 dark:bg-slate-900">
      <button onClick={close} className="absolute right-3 top-3 rounded-full p-1 text-ink-muted hover:bg-white" aria-label="Fermer"><X className="h-4 w-4" /></button>
      {etat === 'installer' ? <InstallIOS /> : (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="flex flex-1 items-center gap-3"><BellRing className="h-6 w-6 shrink-0 text-brand-700" /><p className="text-sm font-semibold">Activez les notifications pour ne rater aucun message, offre ou paiement.</p></div>
          <button onClick={activer} disabled={busy} className="btn-primary py-2.5">{busy ? <><Spinner className="h-4 w-4" />{etape && <span className="text-xs">{ETAPES[etape]}</span>}</> : 'Activer'}</button>
        </div>
      )}
    </div>
  )
}
