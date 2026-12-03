export const PLATEFORMES = [
  { id: 'tiktok', label: 'TikTok', color: '#000000' },
  { id: 'instagram', label: 'Instagram', color: '#E1306C' },
  { id: 'facebook', label: 'Facebook', color: '#1877F2' },
  { id: 'youtube', label: 'YouTube', color: '#FF0000' },
  { id: 'snapchat', label: 'Snapchat', color: '#EAB308' },
  { id: 'x', label: 'X (Twitter)', color: '#111827' },
] as const
export type Plateforme = (typeof PLATEFORMES)[number]['id']
export const plateformeLabel = (id: string) => PLATEFORMES.find((p) => p.id === id)?.label ?? id
export const plateformeColor = (id: string) => PLATEFORMES.find((p) => p.id === id)?.color ?? '#6D28D9'

export const NICHES = ['Mode', 'Beauté', 'Food', 'Tech', 'Humour', 'Sport', 'Voyage', 'Business', 'Lifestyle', 'Musique', 'Gaming', 'Éducation', 'Famille', 'Santé', 'Religion', 'Automobile']

// Pays et opérateurs Mobile Money (codes AfriPay pour les retraits)
export const PAYS = [
  { id: "Côte d'Ivoire", iso: 'CIV', code: '+225', operateurs: [{ code: 'CIV_ORANGE', label: 'Orange Money' }, { code: 'CIV_MTN', label: 'MTN MoMo' }, { code: 'CIV_MOOV', label: 'Moov Money' }, { code: 'CIV_WAVE', label: 'Wave' }] },
  { id: 'Sénégal', iso: 'SEN', code: '+221', operateurs: [{ code: 'SEN_ORANGE', label: 'Orange Money' }, { code: 'SEN_WAVE', label: 'Wave' }, { code: 'SEN_FREE', label: 'Free Money' }] },
  { id: 'Burkina Faso', iso: 'BFA', code: '+226', operateurs: [{ code: 'BFA_ORANGE', label: 'Orange Money' }, { code: 'BFA_MOOV', label: 'Moov Money' }] },
  { id: 'Mali', iso: 'MLI', code: '+223', operateurs: [{ code: 'MLI_ORANGE', label: 'Orange Money' }, { code: 'MLI_MOOV', label: 'Moov Money' }] },
  { id: 'Bénin', iso: 'BEN', code: '+229', operateurs: [{ code: 'BEN_MTN', label: 'MTN MoMo' }, { code: 'BEN_MOOV', label: 'Moov Money' }] },
  { id: 'Togo', iso: 'TGO', code: '+228', operateurs: [{ code: 'TGO_MOOV', label: 'Moov Money (Flooz)' }, { code: 'TGO_T', label: 'T-Money' }] },
]
export const operateurLabel = (code: string) => PAYS.flatMap((p) => p.operateurs).find((o) => o.code === code)?.label ?? code

export const SERVICE_TYPES = [
  { id: 'video_tiktok', label: 'Vidéo TikTok' },
  { id: 'reel', label: 'Reel' },
  { id: 'story', label: 'Story' },
  { id: 'post', label: 'Publication' },
  { id: 'live', label: 'Live' },
  { id: 'placement_produit', label: 'Placement de produit' },
  { id: 'ugc', label: 'Contenu UGC' },
  { id: 'autre', label: 'Autre' },
]
export const serviceTypeLabel = (id: string) => SERVICE_TYPES.find((s) => s.id === id)?.label ?? id

export const ORDER_STATUTS: Record<string, { label: string; cls: string }> = {
  proposee: { label: 'Offre envoyée', cls: 'bg-sky-100 text-sky-800 dark:bg-sky-900/40 dark:text-sky-200' },
  refusee: { label: 'Refusée', cls: 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300' },
  en_attente_paiement: { label: 'En attente de paiement', cls: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200' },
  payee: { label: 'Payée · en cours', cls: 'bg-brand-100 text-brand-800 dark:bg-brand-900/40 dark:text-brand-200' },
  livree: { label: 'Livrée · à valider', cls: 'bg-orange-100 text-orange-800 dark:bg-orange-900/40 dark:text-orange-200' },
  validee: { label: 'Terminée', cls: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200' },
  en_litige: { label: 'En litige', cls: 'bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-200' },
  annulee: { label: 'Annulée', cls: 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300' },
  remboursee: { label: 'Remboursée', cls: 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300' },
}

export const FRAIS_ENTREPRISE = 0.05
export const COMMISSION_INFLUENCEUR = 0.1

export const calcOffre = (prix: number) => {
  const frais = Math.round(prix * FRAIS_ENTREPRISE)
  const commission = Math.round(prix * COMMISSION_INFLUENCEUR)
  return { frais, total: prix + frais, commission, net: prix - commission }
}
