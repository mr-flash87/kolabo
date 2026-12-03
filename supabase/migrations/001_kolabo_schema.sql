-- =====================================================================
-- KOLABO – Schéma complet (Supabase / Postgres)
-- À exécuter une seule fois dans Supabase > SQL Editor.
-- Monnaie : FCFA (XOF), montants en entiers.
-- Commissions : entreprise +5 %, influenceur -10 %.
-- =====================================================================

-- ---------- Types ----------
create type public.user_role as enum ('influenceur', 'entreprise', 'admin');
create type public.plateforme as enum ('tiktok', 'instagram', 'facebook', 'youtube', 'snapchat', 'x');
create type public.service_type as enum ('video_tiktok', 'story', 'post', 'reel', 'live', 'placement_produit', 'ugc', 'autre');
create type public.verif_statut as enum ('en_attente', 'validee', 'refusee');
create type public.order_statut as enum (
  'proposee', 'refusee', 'en_attente_paiement', 'payee', 'livree',
  'validee', 'en_litige', 'annulee', 'remboursee'
);
create type public.message_type as enum ('texte', 'image', 'offre', 'systeme');
create type public.withdrawal_statut as enum ('en_attente', 'en_cours', 'paye', 'echoue');
create type public.campaign_statut as enum ('ouverte', 'fermee');
create type public.application_statut as enum ('en_attente', 'acceptee', 'refusee');

-- ---------- Profils ----------
create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  role public.user_role not null,
  nom_complet text not null default '',
  pays text,
  ville text,
  avatar_url text,
  suspendu boolean not null default false,
  created_at timestamptz not null default now()
);

-- Données privées (jamais publiques)
create table public.private_contacts (
  user_id uuid primary key references public.profiles on delete cascade,
  telephone text
);

create table public.influencer_profiles (
  user_id uuid primary key references public.profiles on delete cascade,
  username text unique check (username ~ '^[a-z0-9_.]{3,30}$'),
  bio text default '',
  niches text[] not null default '{}',
  langues text[] not null default '{}',
  verifie boolean not null default false,
  note_moyenne numeric(3,2) not null default 0,
  nb_avis int not null default 0,
  total_abonnes int not null default 0,
  prix_min int,
  updated_at timestamptz not null default now()
);

create table public.company_profiles (
  user_id uuid primary key references public.profiles on delete cascade,
  nom_entreprise text not null default '',
  secteur text,
  site_web text,
  logo_url text,
  description text,
  note_moyenne numeric(3,2) not null default 0,
  nb_avis int not null default 0
);

create table public.social_accounts (
  id uuid primary key default gen_random_uuid(),
  influencer_id uuid not null references public.influencer_profiles on delete cascade,
  plateforme public.plateforme not null,
  lien_profil text,
  abonnes int not null default 0 check (abonnes >= 0),
  vues_moyennes int not null default 0 check (vues_moyennes >= 0),
  taux_engagement numeric(5,2) not null default 0 check (taux_engagement >= 0),
  updated_at timestamptz not null default now(),
  unique (influencer_id, plateforme)
);

create table public.stats_screenshots (
  id uuid primary key default gen_random_uuid(),
  influencer_id uuid not null references public.influencer_profiles on delete cascade,
  plateforme public.plateforme not null,
  image_url text not null,
  statut public.verif_statut not null default 'en_attente',
  note_admin text,
  created_at timestamptz not null default now()
);

create table public.services (
  id uuid primary key default gen_random_uuid(),
  influencer_id uuid not null references public.influencer_profiles on delete cascade,
  titre text not null,
  plateforme public.plateforme not null,
  type public.service_type not null default 'autre',
  description text default '',
  prix int not null check (prix >= 1000),
  delai_jours int not null default 3 check (delai_jours between 1 and 90),
  actif boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.favorites (
  company_id uuid references public.profiles on delete cascade,
  influencer_id uuid references public.influencer_profiles on delete cascade,
  created_at timestamptz not null default now(),
  primary key (company_id, influencer_id)
);

-- ---------- Campagnes ----------
create table public.campaigns (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.profiles on delete cascade,
  titre text not null,
  description text not null default '',
  objectif text,
  plateformes public.plateforme[] not null default '{}',
  niches text[] not null default '{}',
  pays text[] not null default '{}',
  budget_par_influenceur int,
  nb_influenceurs int default 1,
  date_limite date,
  statut public.campaign_statut not null default 'ouverte',
  created_at timestamptz not null default now()
);

create table public.applications (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.campaigns on delete cascade,
  influencer_id uuid not null references public.influencer_profiles on delete cascade,
  message text,
  prix_propose int,
  statut public.application_statut not null default 'en_attente',
  created_at timestamptz not null default now(),
  unique (campaign_id, influencer_id)
);

-- ---------- Messagerie ----------
create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.profiles on delete cascade,
  influencer_id uuid not null references public.profiles on delete cascade,
  created_at timestamptz not null default now(),
  last_message_at timestamptz not null default now(),
  last_message text,
  unique (company_id, influencer_id)
);

-- ---------- Commandes ----------
create sequence public.order_ref_seq start 1;

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  reference text unique not null default ('CMD-' || to_char(now(), 'YYYY') || '-' || lpad(nextval('public.order_ref_seq')::text, 5, '0')),
  company_id uuid not null references public.profiles,
  influencer_id uuid not null references public.profiles,
  conversation_id uuid references public.conversations on delete set null,
  service_id uuid references public.services on delete set null,
  titre text not null,
  description text default '',
  delai_jours int not null default 3,
  prix_base int not null check (prix_base >= 1000),
  frais_entreprise int not null,          -- 5 %
  montant_paye int not null,              -- prix_base + 5 %
  commission_influenceur int not null,    -- 10 %
  montant_net_influenceur int not null,   -- prix_base - 10 %
  statut public.order_statut not null default 'proposee',
  date_limite_livraison timestamptz,
  preuve_lien text,
  preuve_images text[] not null default '{}',
  commentaire_livraison text,
  litige_motif text,
  litige_decision text,
  paid_at timestamptz,
  delivered_at timestamptz,
  validated_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations on delete cascade,
  sender_id uuid references public.profiles on delete set null,
  type public.message_type not null default 'texte',
  contenu text not null default '',
  image_url text,
  order_id uuid references public.orders on delete set null,
  masque boolean not null default false,
  lu boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders on delete cascade,
  provider text not null default 'afrishopp',
  provider_reference text unique,
  montant int not null,
  statut text not null default 'initie',  -- initie | reussi | echoue
  raw jsonb,
  created_at timestamptz not null default now()
);

create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders on delete cascade,
  auteur_id uuid not null references public.profiles on delete cascade,
  cible_id uuid not null references public.profiles on delete cascade,
  note int not null check (note between 1 and 5),
  commentaire text,
  created_at timestamptz not null default now(),
  unique (order_id, auteur_id)
);

-- ---------- Wallet (registre) ----------
create table public.wallets (
  user_id uuid primary key references public.profiles on delete cascade,
  solde_en_attente int not null default 0 check (solde_en_attente >= 0),
  solde_disponible int not null default 0 check (solde_disponible >= 0),
  total_gagne int not null default 0
);

create table public.wallet_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles on delete cascade,  -- null = plateforme
  order_id uuid references public.orders on delete set null,
  withdrawal_id uuid,
  type text not null,  -- credit_sequestre | liberation | retrait | retrait_annule | remboursement | commission
  montant int not null,
  libelle text,
  created_at timestamptz not null default now()
);

create table public.withdrawals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles on delete cascade,
  montant int not null check (montant >= 1000),
  operateur text not null,
  numero text not null,
  pays text,
  statut public.withdrawal_statut not null default 'en_attente',
  reference_provider text,
  note_admin text,
  created_at timestamptz not null default now(),
  processed_at timestamptz
);

-- Index utiles
create index on public.social_accounts (influencer_id);
create index on public.services (influencer_id);
create index on public.messages (conversation_id, created_at);
create index on public.orders (company_id);
create index on public.orders (influencer_id);
create index on public.orders (statut);
create index on public.influencer_profiles using gin (niches);

-- =====================================================================
-- Fonctions utilitaires
-- =====================================================================
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and role = 'admin');
$$;

create or replace function public.my_role() returns public.user_role
language sql stable security definer set search_path = public as $$
  select role from profiles where id = auth.uid();
$$;

-- Création automatique du profil à l'inscription
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_role public.user_role;
begin
  -- Le rôle admin ne peut JAMAIS être choisi à l'inscription
  v_role := case when new.raw_user_meta_data->>'role' = 'entreprise' then 'entreprise'::public.user_role
                 else 'influenceur'::public.user_role end;

  insert into profiles (id, role, nom_complet, pays, ville)
  values (new.id, v_role,
          coalesce(new.raw_user_meta_data->>'nom_complet', ''),
          new.raw_user_meta_data->>'pays',
          new.raw_user_meta_data->>'ville');

  insert into private_contacts (user_id, telephone)
  values (new.id, new.raw_user_meta_data->>'telephone');

  if v_role = 'influenceur' then
    insert into influencer_profiles (user_id) values (new.id);
    insert into wallets (user_id) values (new.id);
  else
    insert into company_profiles (user_id, nom_entreprise)
    values (new.id, coalesce(new.raw_user_meta_data->>'nom_entreprise', ''));
  end if;
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
for each row execute function public.handle_new_user();

-- Empêche un utilisateur de modifier les champs protégés
create or replace function public.protect_profile_fields() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not is_admin() and auth.role() <> 'service_role' then
    new.role := old.role;
    new.suspendu := old.suspendu;
  end if;
  return new;
end $$;
create trigger protect_profiles before update on public.profiles
for each row execute function public.protect_profile_fields();

create or replace function public.protect_influencer_fields() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not is_admin() and auth.role() <> 'service_role' and current_setting('kolabo.internal', true) is distinct from 'on' then
    new.verifie := old.verifie;
    new.note_moyenne := old.note_moyenne;
    new.nb_avis := old.nb_avis;
    new.total_abonnes := old.total_abonnes;
    new.prix_min := old.prix_min;
  end if;
  new.updated_at := now();
  return new;
end $$;
create trigger protect_influencer before update on public.influencer_profiles
for each row execute function public.protect_influencer_fields();

create or replace function public.protect_company_fields() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not is_admin() and current_setting('kolabo.internal', true) is distinct from 'on' then
    new.note_moyenne := old.note_moyenne;
    new.nb_avis := old.nb_avis;
  end if;
  return new;
end $$;
create trigger protect_company before update on public.company_profiles
for each row execute function public.protect_company_fields();

-- Les captures modifiées par l'influenceur repassent en attente
create or replace function public.protect_screenshot() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' and not is_admin() then
    new.statut := 'en_attente';
  elsif tg_op = 'UPDATE' and not is_admin() then
    new.statut := old.statut;
  end if;
  return new;
end $$;
create trigger protect_screenshot before insert or update on public.stats_screenshots
for each row execute function public.protect_screenshot();

-- Agrégats de recherche (total abonnés, prix min)
create or replace function public.refresh_influencer_aggregates(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform set_config('kolabo.internal', 'on', true);
  update influencer_profiles set
    total_abonnes = coalesce((select sum(abonnes) from social_accounts where influencer_id = p_id), 0),
    prix_min = (select min(prix) from services where influencer_id = p_id and actif)
  where user_id = p_id;
  perform set_config('kolabo.internal', 'off', true);
end $$;

create or replace function public.trg_refresh_aggregates() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform refresh_influencer_aggregates(coalesce(new.influencer_id, old.influencer_id));
  return null;
end $$;
create trigger social_agg after insert or update or delete on public.social_accounts
for each row execute function public.trg_refresh_aggregates();
create trigger services_agg after insert or update or delete on public.services
for each row execute function public.trg_refresh_aggregates();

-- =====================================================================
-- Anti-contournement : masquage des coordonnées dans les messages
-- =====================================================================
create or replace function public.mask_contacts(p text) returns text
language plpgsql immutable as $$
declare r text := p;
begin
  if r is null then return r; end if;
  -- e-mails
  r := regexp_replace(r, '[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}', '[masqué]', 'g');
  -- liens WhatsApp / Telegram / Messenger
  r := regexp_replace(r, '(https?://)?(www\.)?(wa\.me|api\.whatsapp\.com|chat\.whatsapp\.com|t\.me|telegram\.me|m\.me)\S*', '[masqué]', 'gi');
  -- numéros de téléphone (8 à 13 chiffres, avec indicatif, espaces, points ou tirets)
  r := regexp_replace(r, '(\+|00)?\d{0,3}[\s.\-]?(\d{2}[\s.\-]?){3,5}\d{2}', '[masqué]', 'g');
  return r;
end $$;

create or replace function public.trg_messages_before_insert() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_masked text;
begin
  if new.type = 'texte' then
    v_masked := mask_contacts(new.contenu);
    if v_masked is distinct from new.contenu then
      new.contenu := v_masked;
      new.masque := true;
    end if;
  end if;
  return new;
end $$;
create trigger messages_mask before insert on public.messages
for each row execute function public.trg_messages_before_insert();

create or replace function public.trg_messages_after_insert() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update conversations set last_message_at = new.created_at,
    last_message = case new.type when 'image' then '📷 Photo' when 'offre' then '💼 Offre' else left(new.contenu, 120) end
  where id = new.conversation_id;
  return null;
end $$;
create trigger messages_touch after insert on public.messages
for each row execute function public.trg_messages_after_insert();

-- =====================================================================
-- Conversations & campagnes
-- =====================================================================
create or replace function public.start_conversation(p_influencer_id uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  if my_role() is distinct from 'entreprise' then raise exception 'Seules les entreprises peuvent démarrer une conversation'; end if;
  if not exists (select 1 from profiles where id = p_influencer_id and role = 'influenceur' and not suspendu) then
    raise exception 'Influenceur introuvable';
  end if;
  insert into conversations (company_id, influencer_id) values (auth.uid(), p_influencer_id)
  on conflict (company_id, influencer_id) do update set company_id = excluded.company_id
  returning id into v_id;
  return v_id;
end $$;

create or replace function public.respond_application(p_application_id uuid, p_accept boolean) returns uuid
language plpgsql security definer set search_path = public as $$
declare a record; v_conv uuid;
begin
  select ap.*, c.company_id, c.titre into a from applications ap join campaigns c on c.id = ap.campaign_id
  where ap.id = p_application_id;
  if a is null or a.company_id <> auth.uid() then raise exception 'Candidature introuvable'; end if;
  update applications set statut = case when p_accept then 'acceptee' else 'refusee' end::application_statut
  where id = p_application_id;
  if p_accept then
    insert into conversations (company_id, influencer_id) values (a.company_id, a.influencer_id)
    on conflict (company_id, influencer_id) do update set company_id = excluded.company_id
    returning id into v_conv;
    insert into messages (conversation_id, sender_id, type, contenu)
    values (v_conv, null, 'systeme', 'Candidature acceptée pour la campagne « ' || a.titre || ' ». Vous pouvez discuter des détails ici.');
    return v_conv;
  end if;
  return null;
end $$;

-- =====================================================================
-- Commandes : cycle de vie (toutes les transitions passent par ici)
-- =====================================================================
create or replace function public.create_offer(
  p_conversation_id uuid, p_titre text, p_description text, p_prix int,
  p_delai_jours int, p_service_id uuid default null
) returns uuid
language plpgsql security definer set search_path = public as $$
declare c record; v_id uuid; v_frais int; v_comm int;
begin
  select * into c from conversations where id = p_conversation_id;
  if c is null or c.influencer_id <> auth.uid() then raise exception 'Conversation introuvable'; end if;
  if p_prix < 1000 then raise exception 'Le prix minimum est de 1 000 FCFA'; end if;
  if p_delai_jours < 1 or p_delai_jours > 90 then raise exception 'Délai invalide'; end if;
  v_frais := round(p_prix * 0.05);
  v_comm  := round(p_prix * 0.10);
  insert into orders (company_id, influencer_id, conversation_id, service_id, titre, description,
                      delai_jours, prix_base, frais_entreprise, montant_paye, commission_influenceur, montant_net_influenceur)
  values (c.company_id, c.influencer_id, c.id, p_service_id, p_titre, coalesce(p_description, ''),
          p_delai_jours, p_prix, v_frais, p_prix + v_frais, v_comm, p_prix - v_comm)
  returning id into v_id;
  insert into messages (conversation_id, sender_id, type, contenu, order_id)
  values (c.id, auth.uid(), 'offre', p_titre, v_id);
  return v_id;
end $$;

create or replace function public.post_system_message(p_order_id uuid, p_text text) returns void
language plpgsql security definer set search_path = public as $$
declare v_conv uuid;
begin
  select conversation_id into v_conv from orders where id = p_order_id;
  if v_conv is not null then
    insert into messages (conversation_id, sender_id, type, contenu, order_id)
    values (v_conv, null, 'systeme', p_text, p_order_id);
  end if;
end $$;
revoke execute on function public.post_system_message(uuid, text) from public, anon, authenticated;

create or replace function public.respond_offer(p_order_id uuid, p_accept boolean) returns void
language plpgsql security definer set search_path = public as $$
declare o record;
begin
  select * into o from orders where id = p_order_id for update;
  if o is null or o.company_id <> auth.uid() then raise exception 'Commande introuvable'; end if;
  if o.statut <> 'proposee' then raise exception 'Cette offre n''est plus modifiable'; end if;
  update orders set statut = case when p_accept then 'en_attente_paiement' else 'refusee' end::order_statut,
    updated_at = now() where id = p_order_id;
  perform post_system_message(p_order_id, case when p_accept
    then 'Offre ' || o.reference || ' acceptée. En attente du paiement.'
    else 'Offre ' || o.reference || ' refusée.' end);
end $$;

create or replace function public.cancel_order(p_order_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare o record;
begin
  select * into o from orders where id = p_order_id for update;
  if o is null or auth.uid() not in (o.company_id, o.influencer_id) then raise exception 'Commande introuvable'; end if;
  if o.statut not in ('proposee', 'en_attente_paiement') then
    raise exception 'Une commande payée ne peut être annulée que par un litige';
  end if;
  update orders set statut = 'annulee', updated_at = now() where id = p_order_id;
  perform post_system_message(p_order_id, 'Commande ' || o.reference || ' annulée.');
end $$;

-- APPELÉE UNIQUEMENT PAR LE SERVEUR (webhook de paiement vérifié)
create or replace function public.mark_order_paid(p_order_id uuid, p_provider_reference text, p_montant int) returns void
language plpgsql security definer set search_path = public as $$
declare o record;
begin
  select * into o from orders where id = p_order_id for update;
  if o is null then raise exception 'Commande introuvable'; end if;
  if o.statut = 'payee' or o.paid_at is not null then return; end if;  -- idempotent
  if o.statut <> 'en_attente_paiement' then raise exception 'Statut incompatible: %', o.statut; end if;
  if p_montant < o.montant_paye then raise exception 'Montant insuffisant'; end if;

  update orders set statut = 'payee', paid_at = now(), updated_at = now(),
    date_limite_livraison = now() + make_interval(days => o.delai_jours)
  where id = p_order_id;

  update payments set statut = 'reussi' where provider_reference = p_provider_reference;

  update wallets set solde_en_attente = solde_en_attente + o.montant_net_influenceur
  where user_id = o.influencer_id;
  insert into wallet_transactions (user_id, order_id, type, montant, libelle)
  values (o.influencer_id, o.id, 'credit_sequestre', o.montant_net_influenceur, 'Paiement reçu (séquestre) ' || o.reference);
  insert into wallet_transactions (user_id, order_id, type, montant, libelle)
  values (null, o.id, 'commission', o.frais_entreprise + o.commission_influenceur, 'Commission KOLABO ' || o.reference);

  perform post_system_message(p_order_id, '✅ Paiement de ' || o.montant_paye || ' FCFA reçu et sécurisé. L''influenceur peut commencer la prestation.');
end $$;

create or replace function public.mark_delivered(p_order_id uuid, p_lien text, p_images text[], p_commentaire text) returns void
language plpgsql security definer set search_path = public as $$
declare o record;
begin
  select * into o from orders where id = p_order_id for update;
  if o is null or o.influencer_id <> auth.uid() then raise exception 'Commande introuvable'; end if;
  if o.statut <> 'payee' then raise exception 'La commande doit être payée pour être livrée'; end if;
  if coalesce(trim(p_lien), '') = '' then raise exception 'Le lien de la publication est obligatoire'; end if;
  if coalesce(array_length(p_images, 1), 0) = 0 then raise exception 'Ajoutez au moins une capture d''écran'; end if;
  update orders set statut = 'livree', delivered_at = now(), updated_at = now(),
    preuve_lien = p_lien, preuve_images = p_images, commentaire_livraison = p_commentaire
  where id = p_order_id;
  perform post_system_message(p_order_id, '📦 Prestation livrée. L''entreprise a 72 h pour valider ou signaler un problème.');
end $$;

create or replace function public.release_funds(p_order_id uuid, p_montant int) returns void
language plpgsql security definer set search_path = public as $$
declare o record;
begin
  select * into o from orders where id = p_order_id;
  update wallets set
    solde_en_attente = solde_en_attente - o.montant_net_influenceur,
    solde_disponible = solde_disponible + p_montant,
    total_gagne = total_gagne + p_montant
  where user_id = o.influencer_id;
  if p_montant > 0 then
    insert into wallet_transactions (user_id, order_id, type, montant, libelle)
    values (o.influencer_id, o.id, 'liberation', p_montant, 'Fonds libérés ' || o.reference);
  end if;
end $$;
revoke execute on function public.release_funds(uuid, int) from public, anon, authenticated;

create or replace function public.validate_order(p_order_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare o record;
begin
  select * into o from orders where id = p_order_id for update;
  if o is null or o.company_id <> auth.uid() then raise exception 'Commande introuvable'; end if;
  if o.statut <> 'livree' then raise exception 'La commande n''est pas en attente de validation'; end if;
  update orders set statut = 'validee', validated_at = now(), updated_at = now() where id = p_order_id;
  perform release_funds(p_order_id, o.montant_net_influenceur);
  perform post_system_message(p_order_id, '🎉 Prestation validée. ' || o.montant_net_influenceur || ' FCFA ont été libérés pour l''influenceur.');
end $$;

create or replace function public.open_dispute(p_order_id uuid, p_motif text) returns void
language plpgsql security definer set search_path = public as $$
declare o record;
begin
  select * into o from orders where id = p_order_id for update;
  if o is null or o.company_id <> auth.uid() then raise exception 'Commande introuvable'; end if;
  if o.statut = 'livree' then null;
  elsif o.statut = 'payee' and o.date_limite_livraison < now() then null;  -- retard de livraison
  else raise exception 'Litige impossible à ce stade';
  end if;
  if coalesce(trim(p_motif), '') = '' then raise exception 'Expliquez le problème'; end if;
  update orders set statut = 'en_litige', litige_motif = p_motif, updated_at = now() where id = p_order_id;
  perform post_system_message(p_order_id, '⚠️ Un litige a été ouvert. L''équipe KOLABO va examiner la commande.');
end $$;

-- Validation automatique après 72 h (appelée par pg_cron)
create or replace function public.auto_validate_orders() returns int
language plpgsql security definer set search_path = public as $$
declare o record; n int := 0;
begin
  for o in select * from orders where statut = 'livree' and delivered_at < now() - interval '72 hours' for update skip locked loop
    update orders set statut = 'validee', validated_at = now(), updated_at = now() where id = o.id;
    perform release_funds(o.id, o.montant_net_influenceur);
    perform post_system_message(o.id, '⏱️ Validation automatique après 72 h. ' || o.montant_net_influenceur || ' FCFA libérés.');
    n := n + 1;
  end loop;
  return n;
end $$;
revoke execute on function public.auto_validate_orders() from public, anon, authenticated;
revoke execute on function public.mark_order_paid(uuid, text, int) from public, anon, authenticated;

-- Décision admin sur un litige : p_part_influenceur = montant libéré à l'influenceur
create or replace function public.admin_resolve_dispute(p_order_id uuid, p_part_influenceur int, p_decision text) returns void
language plpgsql security definer set search_path = public as $$
declare o record;
begin
  if not is_admin() then raise exception 'Accès refusé'; end if;
  select * into o from orders where id = p_order_id for update;
  if o is null or o.statut not in ('en_litige', 'payee') then raise exception 'Commande non éligible'; end if;
  if p_part_influenceur < 0 or p_part_influenceur > o.montant_net_influenceur then raise exception 'Montant invalide'; end if;
  perform release_funds(p_order_id, p_part_influenceur);
  if p_part_influenceur < o.montant_net_influenceur then
    insert into wallet_transactions (user_id, order_id, type, montant, libelle)
    values (o.company_id, o.id, 'remboursement', o.montant_net_influenceur - p_part_influenceur,
            'Remboursement à effectuer ' || o.reference);
  end if;
  update orders set
    statut = case when p_part_influenceur = o.montant_net_influenceur then 'validee' else 'remboursee' end::order_statut,
    litige_decision = p_decision, validated_at = now(), updated_at = now()
  where id = p_order_id;
  perform post_system_message(p_order_id, '⚖️ Décision KOLABO : ' || coalesce(p_decision, ''));
end $$;

-- =====================================================================
-- Avis
-- =====================================================================
create or replace function public.leave_review(p_order_id uuid, p_note int, p_commentaire text) returns void
language plpgsql security definer set search_path = public as $$
declare o record; v_cible uuid;
begin
  select * into o from orders where id = p_order_id;
  if o is null or auth.uid() not in (o.company_id, o.influencer_id) then raise exception 'Commande introuvable'; end if;
  if o.statut <> 'validee' then raise exception 'Vous pourrez laisser un avis après validation'; end if;
  v_cible := case when auth.uid() = o.company_id then o.influencer_id else o.company_id end;
  insert into reviews (order_id, auteur_id, cible_id, note, commentaire)
  values (p_order_id, auth.uid(), v_cible, p_note, p_commentaire);

  perform set_config('kolabo.internal', 'on', true);
  update influencer_profiles set
    note_moyenne = (select avg(note) from reviews where cible_id = v_cible),
    nb_avis = (select count(*) from reviews where cible_id = v_cible)
  where user_id = v_cible;
  update company_profiles set
    note_moyenne = (select avg(note) from reviews where cible_id = v_cible),
    nb_avis = (select count(*) from reviews where cible_id = v_cible)
  where user_id = v_cible;
  perform set_config('kolabo.internal', 'off', true);
end $$;

-- =====================================================================
-- Retraits Mobile Money
-- =====================================================================
create or replace function public.request_withdrawal(p_montant int, p_operateur text, p_numero text, p_pays text) returns uuid
language plpgsql security definer set search_path = public as $$
declare w record; v_id uuid;
begin
  if my_role() is distinct from 'influenceur' then raise exception 'Accès refusé'; end if;
  if p_montant < 1000 then raise exception 'Le retrait minimum est de 1 000 FCFA'; end if;
  if coalesce(trim(p_numero), '') = '' then raise exception 'Numéro obligatoire'; end if;
  select * into w from wallets where user_id = auth.uid() for update;
  if w.solde_disponible < p_montant then raise exception 'Solde disponible insuffisant'; end if;
  update wallets set solde_disponible = solde_disponible - p_montant where user_id = auth.uid();
  insert into withdrawals (user_id, montant, operateur, numero, pays)
  values (auth.uid(), p_montant, p_operateur, p_numero, p_pays) returning id into v_id;
  insert into wallet_transactions (user_id, withdrawal_id, type, montant, libelle)
  values (auth.uid(), v_id, 'retrait', -p_montant, 'Retrait vers ' || p_numero);
  return v_id;
end $$;

-- Mise à jour d'un retrait (admin, ou serveur après payout Afrishopp)
create or replace function public.set_withdrawal_status(p_id uuid, p_statut public.withdrawal_statut, p_reference text, p_note text) returns void
language plpgsql security definer set search_path = public as $$
declare w record;
begin
  if not is_admin() and coalesce(auth.role(), '') <> 'service_role' then raise exception 'Accès refusé'; end if;
  select * into w from withdrawals where id = p_id for update;
  if w is null then raise exception 'Retrait introuvable'; end if;
  if w.statut in ('paye', 'echoue') then raise exception 'Retrait déjà traité'; end if;
  update withdrawals set statut = p_statut, reference_provider = coalesce(p_reference, reference_provider),
    note_admin = coalesce(p_note, note_admin),
    processed_at = case when p_statut in ('paye', 'echoue') then now() else processed_at end
  where id = p_id;
  if p_statut = 'echoue' then
    update wallets set solde_disponible = solde_disponible + w.montant where user_id = w.user_id;
    insert into wallet_transactions (user_id, withdrawal_id, type, montant, libelle)
    values (w.user_id, w.id, 'retrait_annule', w.montant, 'Retrait échoué, montant recrédité');
  end if;
end $$;

-- Statistiques admin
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
    'volume_30j', (select coalesce(json_agg(d order by d.jour), '[]'::json) from (
        select date_trunc('day', paid_at)::date jour, sum(montant_paye) montant
        from orders where paid_at > now() - interval '30 days' group by 1) d)
  );
end $$;

-- =====================================================================
-- Sécurité : Row Level Security
-- =====================================================================
alter table public.profiles enable row level security;
alter table public.private_contacts enable row level security;
alter table public.influencer_profiles enable row level security;
alter table public.company_profiles enable row level security;
alter table public.social_accounts enable row level security;
alter table public.stats_screenshots enable row level security;
alter table public.services enable row level security;
alter table public.favorites enable row level security;
alter table public.campaigns enable row level security;
alter table public.applications enable row level security;
alter table public.conversations enable row level security;
alter table public.messages enable row level security;
alter table public.orders enable row level security;
alter table public.payments enable row level security;
alter table public.reviews enable row level security;
alter table public.wallets enable row level security;
alter table public.wallet_transactions enable row level security;
alter table public.withdrawals enable row level security;

-- Profils publics (sans téléphone)
create policy "profils lisibles" on public.profiles for select using (true);
create policy "profil modifiable" on public.profiles for update using (id = auth.uid() or is_admin());

create policy "contact privé" on public.private_contacts for select using (user_id = auth.uid() or is_admin());
create policy "contact privé maj" on public.private_contacts for update using (user_id = auth.uid());

create policy "influenceurs lisibles" on public.influencer_profiles for select using (true);
create policy "influenceur maj" on public.influencer_profiles for update using (user_id = auth.uid() or is_admin());

create policy "entreprises lisibles" on public.company_profiles for select using (true);
create policy "entreprise maj" on public.company_profiles for update using (user_id = auth.uid() or is_admin());

create policy "réseaux lisibles" on public.social_accounts for select using (true);
create policy "réseaux gérés" on public.social_accounts for all
  using (influencer_id = auth.uid()) with check (influencer_id = auth.uid());

create policy "captures visibles" on public.stats_screenshots for select
  using (statut = 'validee' or influencer_id = auth.uid() or is_admin());
create policy "captures ajout" on public.stats_screenshots for insert with check (influencer_id = auth.uid());
create policy "captures suppr" on public.stats_screenshots for delete using (influencer_id = auth.uid() or is_admin());
create policy "captures admin" on public.stats_screenshots for update using (is_admin());

create policy "services lisibles" on public.services for select using (actif or influencer_id = auth.uid() or is_admin());
create policy "services gérés" on public.services for all
  using (influencer_id = auth.uid()) with check (influencer_id = auth.uid());

create policy "favoris" on public.favorites for all
  using (company_id = auth.uid()) with check (company_id = auth.uid() and my_role() = 'entreprise');

create policy "campagnes lisibles" on public.campaigns for select using (statut = 'ouverte' or company_id = auth.uid() or is_admin());
create policy "campagnes gérées" on public.campaigns for all
  using (company_id = auth.uid()) with check (company_id = auth.uid() and my_role() = 'entreprise');

create policy "candidatures lisibles" on public.applications for select using (
  influencer_id = auth.uid() or is_admin()
  or exists (select 1 from campaigns c where c.id = campaign_id and c.company_id = auth.uid()));
create policy "candidature ajout" on public.applications for insert with check (
  influencer_id = auth.uid() and statut = 'en_attente'
  and exists (select 1 from campaigns c where c.id = campaign_id and c.statut = 'ouverte'));
create policy "candidature retrait" on public.applications for delete using (influencer_id = auth.uid() and statut = 'en_attente');

create policy "conversations membres" on public.conversations for select
  using (auth.uid() in (company_id, influencer_id) or is_admin());

create policy "messages lisibles" on public.messages for select using (
  is_admin() or exists (select 1 from conversations c where c.id = conversation_id and auth.uid() in (c.company_id, c.influencer_id)));
create policy "messages envoi" on public.messages for insert with check (
  sender_id = auth.uid() and type in ('texte', 'image') and order_id is null
  and exists (select 1 from conversations c where c.id = conversation_id and auth.uid() in (c.company_id, c.influencer_id))
  and not exists (select 1 from profiles p where p.id = auth.uid() and p.suspendu));
create policy "messages lu" on public.messages for update using (
  exists (select 1 from conversations c where c.id = conversation_id and auth.uid() in (c.company_id, c.influencer_id)));

create policy "commandes membres" on public.orders for select
  using (auth.uid() in (company_id, influencer_id) or is_admin());

create policy "paiements membres" on public.payments for select using (
  is_admin() or exists (select 1 from orders o where o.id = order_id and o.company_id = auth.uid()));

create policy "avis lisibles" on public.reviews for select using (true);

create policy "wallet perso" on public.wallets for select using (user_id = auth.uid() or is_admin());
create policy "transactions perso" on public.wallet_transactions for select using (user_id = auth.uid() or is_admin());
create policy "retraits perso" on public.withdrawals for select using (user_id = auth.uid() or is_admin());

-- Seul "lu" est modifiable sur un message
revoke update on public.messages from authenticated, anon;
grant update (lu) on public.messages to authenticated;

-- =====================================================================
-- Realtime
-- =====================================================================
alter publication supabase_realtime add table public.messages;
alter publication supabase_realtime add table public.orders;
alter publication supabase_realtime add table public.conversations;

-- =====================================================================
-- Stockage des fichiers
-- =====================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('avatars', 'avatars', true, 3145728, array['image/png','image/jpeg','image/webp']),
  ('stats',   'stats',   true, 5242880, array['image/png','image/jpeg','image/webp']),
  ('chat',    'chat',    true, 5242880, array['image/png','image/jpeg','image/webp']),
  ('preuves', 'preuves', true, 5242880, array['image/png','image/jpeg','image/webp'])
on conflict (id) do nothing;

-- Chaque utilisateur écrit uniquement dans son dossier : <bucket>/<user_id>/fichier
create policy "kolabo upload perso" on storage.objects for insert to authenticated
  with check (bucket_id in ('avatars','stats','chat','preuves') and (storage.foldername(name))[1] = auth.uid()::text);
create policy "kolabo suppression perso" on storage.objects for delete to authenticated
  using (bucket_id in ('avatars','stats','chat','preuves') and (storage.foldername(name))[1] = auth.uid()::text);
-- Lecture : les buckets sont publics (accès par URL), pas de listing.
