export type Role = 'influenceur' | 'entreprise' | 'admin'
export type Profile = { id: string; role: Role; nom_complet: string; pays: string | null; ville: string | null; avatar_url: string | null; suspendu: boolean; created_at: string; emails_actifs?: boolean }
export type InfluencerProfile = { user_id: string; username: string | null; bio: string | null; niches: string[]; langues: string[]; verifie: boolean; note_moyenne: number; nb_avis: number; total_abonnes: number; prix_min: number | null; mediakit_theme?: string | null; mediakit_couleur?: string | null }
export type CompanyProfile = { user_id: string; nom_entreprise: string; secteur: string | null; site_web: string | null; logo_url: string | null; description: string | null; note_moyenne: number; nb_avis: number }
export type SocialAccount = { id: string; influencer_id: string; plateforme: string; lien_profil: string | null; abonnes: number; vues_moyennes: number; taux_engagement: number; updated_at: string }
export type Screenshot = { id: string; influencer_id: string; plateforme: string; image_url: string; statut: 'en_attente' | 'validee' | 'refusee'; note_admin: string | null; created_at: string }
export type Service = { id: string; influencer_id: string; titre: string; plateforme: string; type: string; description: string | null; prix: number; delai_jours: number; actif: boolean }
export type Campaign = { id: string; company_id: string; titre: string; description: string; objectif: string | null; plateformes: string[]; niches: string[]; pays: string[]; budget_par_influenceur: number | null; nb_influenceurs: number | null; date_limite: string | null; statut: 'ouverte' | 'fermee'; created_at: string }
export type Conversation = { id: string; company_id: string; influencer_id: string; last_message_at: string; last_message: string | null }
export type Message = { id: string; conversation_id: string; sender_id: string | null; type: 'texte' | 'image' | 'offre' | 'systeme'; contenu: string; image_url: string | null; order_id: string | null; masque: boolean; lu: boolean; created_at: string }
export type Order = {
  id: string; reference: string; company_id: string; influencer_id: string; conversation_id: string | null; service_id: string | null
  titre: string; description: string | null; delai_jours: number; prix_base: number; frais_entreprise: number; montant_paye: number
  commission_influenceur: number; montant_net_influenceur: number; statut: string; date_limite_livraison: string | null
  preuve_lien: string | null; preuve_images: string[]; commentaire_livraison: string | null; litige_motif: string | null; litige_decision: string | null
  paid_at: string | null; delivered_at: string | null; validated_at: string | null; created_at: string
}
export type Wallet = { user_id: string; solde_en_attente: number; solde_disponible: number; total_gagne: number }
export type Withdrawal = { id: string; user_id: string; montant: number; operateur: string; numero: string; pays: string | null; statut: string; reference_provider: string | null; note_admin: string | null; created_at: string; processed_at: string | null }
