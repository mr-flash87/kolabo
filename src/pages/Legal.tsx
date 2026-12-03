import { Link } from 'react-router-dom'
import { pct, useSettings } from '../lib/settings'
import { fcfa } from '../lib/format'
import Logo from '../components/Logo'

export default function Legal() {
  const s = useSettings()
  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <Link to="/"><Logo /></Link>
      <h1 className="h1 mt-8">Conditions générales d'utilisation</h1>
      <p className="muted mt-1">Modèle à faire relire par un juriste avant le lancement.</p>
      <div className="mt-6 space-y-5 text-sm leading-relaxed text-ink-soft dark:text-slate-300">
        <section><h2 className="mb-1 font-semibold">1. Objet</h2><p>KOLABO est une plateforme de mise en relation entre des créateurs de contenu (« influenceurs ») et des annonceurs (« entreprises »), avec un service de paiement sécurisé.</p></section>
        <section><h2 className="mb-1 font-semibold">2. Frais</h2><p>L'inscription est gratuite. Sur chaque commande payée, KOLABO prélève {pct(s.frais_entreprise_pct)} de frais de service à l'entreprise (ajoutés au prix) et {pct(s.commission_influenceur_pct)} de commission sur le montant perçu par l'influenceur.</p></section>
        <section><h2 className="mb-1 font-semibold">3. Paiement sécurisé</h2><p>Le paiement de l'entreprise est conservé par KOLABO jusqu'à la validation de la prestation. L'entreprise dispose de {s.delai_validation_h} heures après la livraison pour valider ou signaler un problème. Sans action de sa part, la prestation est validée automatiquement et les fonds sont libérés au profit de l'influenceur.</p></section>
        <section><h2 className="mb-1 font-semibold">4. Litiges</h2><p>En cas de litige, l'équipe KOLABO examine les échanges, le brief et les preuves de livraison, puis décide de libérer tout ou partie des fonds ou de rembourser l'entreprise. Cette décision est définitive.</p></section>
        <section><h2 className="mb-1 font-semibold">5. Interdiction de contournement</h2><p>Il est interdit d'échanger des coordonnées ou de payer une collaboration initiée sur KOLABO en dehors de la plateforme. Les coordonnées sont masquées automatiquement dans la messagerie. Tout contournement peut entraîner la suspension du compte.</p></section>
        <section><h2 className="mb-1 font-semibold">6. Exactitude des informations</h2><p>L'influenceur garantit l'exactitude de ses statistiques. Toute falsification entraîne la suppression du badge « Vérifié » et peut entraîner la suspension du compte.</p></section>
        <section><h2 className="mb-1 font-semibold">7. Retraits</h2><p>Les fonds disponibles peuvent être retirés vers un compte Mobile Money au nom de l'influenceur, à partir de {fcfa(s.retrait_min)}.</p></section>
        <section><h2 className="mb-1 font-semibold">8. Données personnelles</h2><p>Le numéro de téléphone et l'e-mail ne sont jamais affichés publiquement. Vous pouvez demander la suppression de votre compte à tout moment.</p></section>
      </div>
    </div>
  )
}
