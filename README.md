# KOLABO

Marketplace d'influence pour l'Afrique de l'Ouest (PWA) : media kits, recherche d'influenceurs, chat, paiement séquestre AfriPay et retraits Mobile Money.

- Front : React + Vite + Tailwind (PWA)
- Back : Supabase (Postgres + RLS, Auth, Realtime, Storage, Edge Functions)
- Paiements : AfriPay (Afrishopp)

Installation et mise en ligne : voir [GUIDE-INSTALLATION.md](GUIDE-INSTALLATION.md).

```bash
cp .env.example .env   # VITE_SUPABASE_URL et VITE_SUPABASE_ANON_KEY
npm install
npm run dev            # développement
npm run build          # dist/ à envoyer sur Hostinger
```
