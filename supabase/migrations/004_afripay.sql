-- =====================================================================
-- KOLABO – Intégration AfriPay (Afrishopp) : réglages, idempotence, webhooks
-- =====================================================================
alter table public.payments
  add column if not exists checkout_url text,
  add column if not exists expires_at timestamptz,
  add column if not exists merchant_reference text;

-- Événements webhook déjà traités (anti-rejeu)
create table if not exists public.webhook_events (
  event_id text primary key,
  event_type text,
  received_at timestamptz not null default now()
);
alter table public.webhook_events enable row level security;

-- Réglages plateforme (une seule ligne), modifiables par l'admin
create table if not exists public.app_settings (
  id int primary key default 1 check (id = 1),
  payment_mode text not null default 'simulation' check (payment_mode in ('simulation', 'afripay')),
  updated_at timestamptz not null default now()
);
insert into public.app_settings (id) values (1) on conflict do nothing;
alter table public.app_settings enable row level security;
create policy "réglages lecture" on public.app_settings for select using (is_admin());
create policy "réglages admin" on public.app_settings for update using (is_admin());

create or replace function public.admin_stats() returns json
language plpgsql security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'Accès refusé'; end if;
  return json_build_object(
    'volume_paye', coalesce((select sum(montant_paye) from orders where paid_at is not null), 0),
    'commissions', coalesce((select sum(montant) from wallet_transactions where type = 'commission'), 0),
    'nb_influenceurs', (select count(*) from profiles where role = 'influenceur'),
    'nb_entreprises', (select count(*) from profiles where role = 'entreprise'),
    'commandes_par_statut', (select coalesce(json_object_agg(statut, n), '{}'::json) from (select statut, count(*) n from orders group by statut) s),
    'retraits_en_attente', (select count(*) from withdrawals where statut in ('en_attente', 'en_cours')),
    'captures_a_verifier', (select count(*) from stats_screenshots where statut = 'en_attente'),
    'litiges', (select count(*) from orders where statut = 'en_litige'),
    'messages_masques', (select count(*) from messages where masque),
    'paiements_a_rembourser', (select count(*) from payments where statut = 'a_rembourser'),
    'payment_mode', (select payment_mode from app_settings where id = 1),
    'volume_30j', (select coalesce(json_agg(d order by d.jour), '[]'::json) from (
        select date_trunc('day', paid_at)::date jour, sum(montant_paye) montant
        from orders where paid_at > now() - interval '30 days' group by 1) d)
  );
end $$;
