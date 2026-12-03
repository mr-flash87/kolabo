# KOLABO – Guide d'installation (Supabase + Hostinger)

## Architecture
- **Hostinger** : héberge l'application (PWA React compilée = fichiers statiques). Marche sur toutes les offres (Premium, Business, Cloud).
- **Supabase** : base de données, connexion, chat temps réel, stockage des images, fonctions de paiement.
- **AfriPay (Afrishopp)** : paiements et retraits Mobile Money (via les fonctions Supabase, les clés ne sont jamais dans le navigateur).

## Étape 1 – Supabase (✅ déjà fait)
Le projet **kolabo** (ref `qykundjfqlnoihfuzvng`) est créé : base, sécurité, tâche automatique 72 h et fonctions de paiement sont installées et testées.
Il te reste seulement, dans le tableau de bord Supabase :
1. **Authentication → URL Configuration** : Site URL = `https://kolabo.pixelpub.online`, et ajoute `https://kolabo.pixelpub.online/**` dans Redirect URLs.
2. **Authentication → Emails** : l'envoi d'e-mails par défaut est limité (quelques e-mails/heure). Pour tester, tu peux désactiver « Confirm email » (Sign In / Providers → Email). Avant le lancement, configure un SMTP (Hostinger Mail, Brevo, Resend…) dans **Authentication → SMTP Settings**, et traduis les e-mails en français.

## Étape 2 – AfriPay (Afrishopp)
1. Dans ton espace développeur Afrishopp, récupère ta clé secrète de test (`afri_test_sk_…`) et le secret de webhook.
2. Supabase → **Edge Functions → Secrets** → ajoute :
   - `AFRIPAY_SECRET_KEY` = ta clé (`afri_test_sk_…` pour tester, `afri_live_sk_…` en production)
   - `AFRIPAY_WEBHOOK_SECRET` = le secret de webhook
   ⚠️ Ne partage jamais ces clés dans un message ou un fichier.
3. Dans le tableau de bord AfriPay, URL de webhook :
   `https://qykundjfqlnoihfuzvng.supabase.co/functions/v1/afrishopp-webhook`
4. Par défaut, KOLABO est en mode **Simulation** (paiements fictifs pour tout tester). Quand les clés sont en place : **/admin → Statistiques → Mode de paiement → AfriPay**.
- Les frais AfriPay (~3 %) sont payés par le marchand par défaut : vérifie ta configuration, ils viennent en déduction de ta commission.
- Les retraits (payouts) nécessitent que ton compte AfriPay soit vérifié (KYC) et validé en production.
- Numéros de test en mode test : finissant par `0002` → échec, `0003` → en cours.

## Étape 3 – Hostinger
1. hPanel → **Sites web** → ton domaine → **Gestionnaire de fichiers** → dossier `public_html`.
2. Supprime le contenu par défaut (`default.php`…).
3. Envoie `kolabo-hostinger.zip` dans `public_html`, puis clic droit → **Extraire** (les fichiers doivent être directement dans `public_html`, avec le fichier caché `.htaccess`).
4. hPanel → **SSL** → active le certificat gratuit.
5. Ouvre ton site : la PWA est installable depuis le navigateur du téléphone.

## Étape 4 – Ton compte admin
1. Inscris-toi sur ton site avec ton e-mail.
2. Supabase → **SQL Editor** → exécute `supabase/migrations/003_creer_admin.sql` (remplace `TON_EMAIL_ICI` par ton e-mail).
3. Reconnecte-toi : tu arrives sur `/admin`.

## Déploiement automatique (✅ en place)
Site : **https://kolabo.pixelpub.online** (Hostinger, compte u426568232).
1. Tu modifies le code sur la branche `main`.
2. GitHub Actions (`.github/workflows/deploy-hostinger.yml`) compile le site et publie le résultat sur la branche `deploy`.
3. Hostinger est branché sur `deploy` et met le site à jour tout seul.
Aucun mot de passe FTP n'est nécessaire. Les valeurs publiques Supabase sont dans `.env.production`.
Suivi : onglet **Actions** du dépôt (coche verte = site à jour).

## Mise à jour du site manuelle
Modifie le code → `npm install` (1re fois) puis `npm run build` (le fichier `.env` doit contenir VITE_SUPABASE_URL et VITE_SUPABASE_ANON_KEY, voir `.env.example`) → renvoie le contenu de `dist/` dans `public_html`.

## Fonctionnalités
- Inscription influenceur / entreprise, téléphone privé
- Media kit public : `ton-domaine.com/@nom` (réseaux, stats vérifiées, tarifs, avis)
- Captures de stats 30 jours vérifiées par l'admin + badge Vérifié
- Recherche entreprises : réseau, niche, pays, ville, audience, budget, engagement, note
- Campagnes publiques + candidatures
- Messagerie temps réel avec masquage automatique des numéros / e-mails / liens WhatsApp
- Offres dans le chat → paiement → séquestre → livraison avec preuves → validation (auto à 72 h) → avis
- Litiges tranchés par l'admin (libération totale, partielle ou remboursement)
- Wallet influenceur + retraits Mobile Money (Orange, MTN, Moov, Wave…)
- Commissions : entreprise +5 %, influenceur −10 %
- Back-office : statistiques, vérifications, litiges, retraits, suspension, tentatives de contournement
