-- =====================================================================
-- KOLABO – Contrôle admin complet, réglages plateforme, journal, thèmes media kit
-- =====================================================================

-- ---------- Réglages plateforme ----------
alter table public.app_settings
  add column if not exists frais_entreprise_pct numeric(5,2) not null default 5 check (frais_entreprise_pct between 0 and 50),
  add column if not exists commission_influenceur_pct numeric(5,2) not null default 10 check (commission_influenceur_pct between 0 and 50),
  add column if not exists retrait_min int not null default 1000 check (retrait_min >= 100),
  add column if not exists prix_min int not null default 1000 check (prix_min >= 100),
  add column if not exists delai_validation_h int not null default 72 check (delai_validation_h between 1 and 720),
  add column if not exists maintenance boolean not null default false,
  add column if not exists inscriptions_ouvertes boolean not null default true,
  add column if not exists annonce text,
  add column if not exists annonce_type text not null default 'info' check (annonce_type in ('info', 'alerte', 'succes'));

-- Réglages publics (sans donnée sensible), lisibles par tous
create or replace function public.public_settings() returns json
language sql stable security definer set search_path = public as $$
  select json_build_object(
    'frais_entreprise_pct', frais_entreprise_pct, 'commission_influenceur_pct', commission_influenceur_pct,
    'retrait_min', retrait_min, 'prix_min', prix_min, 'delai_validation_h', delai_validation_h,
    'maintenance', maintenance, 'inscriptions_ouvertes', inscriptions_ouvertes,
    'annonce', annonce, 'annonce_type', annonce_type)
  from app_settings where id = 1
$$;
grant execute on function public.public_settings() to anon, authenticated;

-- ---------- Journal des actions admin ----------
create table if not exists public.admin_audit (
  id uuid primary key default gen_random_uuid(),
  admin_id uuid references public.profiles on delete set null,
  action text not null,
  cible_type text,
  cible_id text,
  details jsonb,
  created_at timestamptz not null default now()
);
create index if not exists admin_audit_created on public.admin_audit (created_at desc);
alter table public.admin_audit enable row level security;
drop policy if exists "journal admin" on public.admin_audit;
create policy "journal admin" on public.admin_audit for select using (is_admin());

create or replace function public.log_admin(p_action text, p_type text, p_id text, p_details jsonb default null) returns void
language sql security definer set search_path = public as $$
  insert into admin_audit (admin_id, action, cible_type, cible_id, details) values (auth.uid(), p_action, p_type, p_id, p_details)
$$;
revoke execute on function public.log_admin(text, text, text, jsonb) from public, anon, authenticated;

-- Journalise aussi les changements de réglages
create or replace function public.trg_settings_audit() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null then
    perform log_admin('reglages_modifies', 'reglages', '1',
      (select jsonb_object_agg(n.key, n.value) from jsonb_each(to_jsonb(new)) n
       where n.key <> 'updated_at' and n.value is distinct from (to_jsonb(old) -> n.key)));
  end if;
  return new;
end $$;
drop trigger if exists settings_audit on public.app_settings;
create trigger settings_audit after update on public.app_settings for each row execute function public.trg_settings_audit();
revoke execute on function public.trg_settings_audit() from public, anon, authenticated;

-- ---------- Thème du media kit ----------
alter table public.influencer_profiles
  add column if not exists mediakit_theme text not null default 'classique'
    check (mediakit_theme in ('classique', 'minimal', 'nuit', 'magazine', 'soleil', 'lien')),
  add column if not exists mediakit_couleur text not null default '#235BF7'
    check (mediakit_couleur ~ '^#[0-9A-Fa-f]{6}$');

-- ---------- Lecture admin sur toutes les données ----------
drop policy if exists "campagnes admin" on public.campaigns;
create policy "campagnes admin" on public.campaigns for select using (is_admin());
drop policy if exists "candidatures admin" on public.applications;
create policy "candidatures admin" on public.applications for select using (is_admin());
drop policy if exists "services admin" on public.services;
create policy "services admin" on public.services for select using (is_admin());
drop policy if exists "services admin maj" on public.services;
create policy "services admin maj" on public.services for update using (is_admin());
drop policy if exists "favoris admin" on public.favorites;
create policy "favoris admin" on public.favorites for select using (is_admin());

-- ---------- Offres et retraits : utilisent les réglages ----------
create or replace function public.create_offer(
  p_conversation_id uuid, p_titre text, p_description text, p_prix int,
  p_delai_jours int, p_service_id uuid default null
) returns uuid
language plpgsql security definer set search_path = public as $$
declare c record; s record; v_id uuid; v_frais int; v_comm int;
begin
  select * into s from app_settings where id = 1;
  select * into c from conversations where id = p_conversation_id;
  if c is null or c.influencer_id <> auth.uid() then raise exception 'Conversation introuvable'; end if;
  if exists (select 1 from profiles where id = auth.uid() and suspendu) then raise exception 'Compte suspendu'; end if;
  if p_prix < s.prix_min then raise exception 'Le prix minimum est de % FCFA', s.prix_min; end if;
  if p_delai_jours < 1 or p_delai_jours > 90 then raise exception 'Délai invalide'; end if;
  v_frais := round(p_prix * s.frais_entreprise_pct / 100.0);
  v_comm  := round(p_prix * s.commission_influenceur_pct / 100.0);
  insert into orders (company_id, influencer_id, conversation_id, service_id, titre, description,
                      delai_jours, prix_base, frais_entreprise, montant_paye, commission_influenceur, montant_net_influenceur)
  values (c.company_id, c.influencer_id, c.id, p_service_id, p_titre, coalesce(p_description, ''),
          p_delai_jours, p_prix, v_frais, p_prix + v_frais, v_comm, p_prix - v_comm)
  returning id into v_id;
  insert into messages (conversation_id, sender_id, type, contenu, order_id)
  values (c.id, auth.uid(), 'offre', p_titre, v_id);
  return v_id;
end $$;

create or replace function public.request_withdrawal(p_montant int, p_operateur text, p_numero text, p_pays text) returns uuid
language plpgsql security definer set search_path = public as $$
declare w record; v_id uuid; v_min int;
begin
  if my_role() is distinct from 'influenceur' then raise exception 'Accès refusé'; end if;
  if exists (select 1 from profiles where id = auth.uid() and suspendu) then raise exception 'Compte suspendu'; end if;
  select retrait_min into v_min from app_settings where id = 1;
  if p_montant < v_min then raise exception 'Le retrait minimum est de % FCFA', v_min; end if;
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
alter table public.withdrawals drop constraint if exists withdrawals_montant_check;
alter table public.withdrawals add constraint withdrawals_montant_check check (montant >= 100);

create or replace function public.auto_validate_orders() returns int
language plpgsql security definer set search_path = public as $$
declare o record; n int := 0; h int;
begin
  select delai_validation_h into h from app_settings where id = 1;
  for o in select * from orders where statut = 'livree' and delivered_at < now() - make_interval(hours => h) for update skip locked loop
    update orders set statut = 'validee', validated_at = now(), updated_at = now() where id = o.id;
    perform release_funds(o.id, o.montant_net_influenceur);
    perform post_system_message(o.id, '⏱️ Validation automatique après ' || h || ' h. ' || o.montant_net_influenceur || ' FCFA libérés.');
    n := n + 1;
  end loop;
  return n;
end $$;
revoke execute on function public.auto_validate_orders() from public, anon, authenticated;

-- ---------- Utilisateurs ----------
create or replace function public.admin_list_users(p_q text default null, p_role text default null, p_filtre text default null, p_limit int default 50, p_offset int default 0)
returns json language plpgsql stable security definer set search_path = public, auth as $$
declare res json;
begin
  if not is_admin() then raise exception 'Accès refusé'; end if;
  select json_build_object('total', coalesce(max(x.total), 0), 'rows', coalesce(json_agg(x order by x.created_at desc), '[]'::json)) into res
  from (
    select p.id, p.role, p.nom_complet, p.pays, p.ville, p.avatar_url, p.suspendu, p.created_at,
      u.email, u.last_sign_in_at, u.email_confirmed_at is not null as email_confirme,
      i.username, i.verifie, i.total_abonnes, c.nom_entreprise,
      coalesce(w.solde_disponible, 0) solde_disponible, coalesce(w.solde_en_attente, 0) solde_en_attente,
      count(*) over () total
    from profiles p join auth.users u on u.id = p.id
    left join influencer_profiles i on i.user_id = p.id
    left join company_profiles c on c.user_id = p.id
    left join wallets w on w.user_id = p.id
    where (p_role is null or p.role::text = p_role)
      and (p_filtre is null
        or (p_filtre = 'suspendus' and p.suspendu)
        or (p_filtre = 'verifies' and i.verifie)
        or (p_filtre = 'non_verifies' and p.role = 'influenceur' and not coalesce(i.verifie, false)))
      and (coalesce(trim(p_q), '') = '' or p.nom_complet ilike '%' || p_q || '%' or u.email ilike '%' || p_q || '%'
        or i.username ilike '%' || p_q || '%' or c.nom_entreprise ilike '%' || p_q || '%')
    order by p.created_at desc limit least(p_limit, 500) offset p_offset
  ) x;
  return res;
end $$;

create or replace function public.admin_user_detail(p_user uuid) returns json
language plpgsql stable security definer set search_path = public, auth as $$
begin
  if not is_admin() then raise exception 'Accès refusé'; end if;
  return json_build_object(
    'profile', (select to_json(p) from profiles p where id = p_user),
    'email', (select email from auth.users where id = p_user),
    'email_confirme', (select email_confirmed_at is not null from auth.users where id = p_user),
    'derniere_connexion', (select last_sign_in_at from auth.users where id = p_user),
    'telephone', (select telephone from private_contacts where user_id = p_user),
    'influenceur', (select to_json(i) from influencer_profiles i where user_id = p_user),
    'entreprise', (select to_json(c) from company_profiles c where user_id = p_user),
    'wallet', (select to_json(w) from wallets w where user_id = p_user),
    'reseaux', (select coalesce(json_agg(s order by s.abonnes desc), '[]') from social_accounts s where influencer_id = p_user),
    'services', (select coalesce(json_agg(s order by s.prix), '[]') from services s where influencer_id = p_user),
    'commandes', (select coalesce(json_agg(o order by o.created_at desc), '[]') from (
        select id, reference, titre, statut, montant_paye, montant_net_influenceur, created_at from orders
        where p_user in (company_id, influencer_id) order by created_at desc limit 50) o),
    'transactions', (select coalesce(json_agg(t order by t.created_at desc), '[]') from (
        select * from wallet_transactions where user_id = p_user order by created_at desc limit 50) t),
    'retraits', (select coalesce(json_agg(w order by w.created_at desc), '[]') from (
        select * from withdrawals where user_id = p_user order by created_at desc limit 30) w),
    'nb_messages_masques', (select count(*) from messages where sender_id = p_user and masque),
    'avis_recus', (select coalesce(json_agg(r order by r.created_at desc), '[]') from (
        select * from reviews where cible_id = p_user order by created_at desc limit 30) r)
  );
end $$;

create or replace function public.admin_set_suspended(p_user uuid, p_suspendu boolean, p_motif text default null) returns void
language plpgsql security definer set search_path = public, auth as $$
begin
  if not is_admin() then raise exception 'Accès refusé'; end if;
  if p_user = auth.uid() then raise exception 'Vous ne pouvez pas vous suspendre vous-même'; end if;
  update profiles set suspendu = p_suspendu where id = p_user;
  -- bloque aussi la connexion
  update auth.users set banned_until = case when p_suspendu then 'infinity'::timestamptz else null end where id = p_user;
  perform log_admin(case when p_suspendu then 'utilisateur_suspendu' else 'utilisateur_reactive' end, 'utilisateur', p_user::text,
    jsonb_build_object('motif', p_motif));
end $$;

create or replace function public.admin_set_role(p_user uuid, p_role public.user_role) returns void
language plpgsql security definer set search_path = public as $$
declare v_old public.user_role;
begin
  if not is_admin() then raise exception 'Accès refusé'; end if;
  if p_user = auth.uid() and p_role <> 'admin' then raise exception 'Vous ne pouvez pas retirer votre propre rôle admin'; end if;
  select role into v_old from profiles where id = p_user;
  update profiles set role = p_role where id = p_user;
  if p_role = 'influenceur' then
    insert into influencer_profiles (user_id) values (p_user) on conflict do nothing;
    insert into wallets (user_id) values (p_user) on conflict do nothing;
  elsif p_role = 'entreprise' then
    insert into company_profiles (user_id) values (p_user) on conflict do nothing;
  end if;
  perform log_admin('role_modifie', 'utilisateur', p_user::text, jsonb_build_object('avant', v_old, 'apres', p_role));
end $$;

create or replace function public.admin_set_verified(p_user uuid, p_verifie boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'Accès refusé'; end if;
  update influencer_profiles set verifie = p_verifie where user_id = p_user;
  perform log_admin(case when p_verifie then 'badge_attribue' else 'badge_retire' end, 'utilisateur', p_user::text, null);
end $$;

create or replace function public.admin_update_user(p_user uuid, p_nom text, p_pays text, p_ville text, p_username text, p_bio text, p_nom_entreprise text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'Accès refusé'; end if;
  update profiles set nom_complet = coalesce(p_nom, nom_complet), pays = p_pays, ville = p_ville where id = p_user;
  update influencer_profiles set username = nullif(lower(trim(p_username)), ''), bio = coalesce(p_bio, bio) where user_id = p_user;
  update company_profiles set nom_entreprise = coalesce(p_nom_entreprise, nom_entreprise) where user_id = p_user;
  perform log_admin('profil_modifie', 'utilisateur', p_user::text,
    jsonb_build_object('nom', p_nom, 'username', p_username, 'entreprise', p_nom_entreprise));
end $$;

-- Ajustement manuel du wallet (geste commercial, correction). Montant signé.
create or replace function public.admin_wallet_adjust(p_user uuid, p_montant int, p_compte text, p_motif text) returns void
language plpgsql security definer set search_path = public as $$
declare w record;
begin
  if not is_admin() then raise exception 'Accès refusé'; end if;
  if coalesce(trim(p_motif), '') = '' then raise exception 'Motif obligatoire'; end if;
  if p_montant = 0 then raise exception 'Montant nul'; end if;
  if p_compte not in ('disponible', 'en_attente') then raise exception 'Compte invalide'; end if;
  insert into wallets (user_id) values (p_user) on conflict do nothing;
  select * into w from wallets where user_id = p_user for update;
  if p_compte = 'disponible' then
    if w.solde_disponible + p_montant < 0 then raise exception 'Le solde disponible deviendrait négatif'; end if;
    update wallets set solde_disponible = solde_disponible + p_montant,
      total_gagne = total_gagne + greatest(p_montant, 0) where user_id = p_user;
  else
    if w.solde_en_attente + p_montant < 0 then raise exception 'Le solde en attente deviendrait négatif'; end if;
    update wallets set solde_en_attente = solde_en_attente + p_montant where user_id = p_user;
  end if;
  insert into wallet_transactions (user_id, type, montant, libelle)
  values (p_user, 'ajustement_admin', p_montant, 'Ajustement KOLABO : ' || p_motif);
  perform log_admin('wallet_ajuste', 'utilisateur', p_user::text,
    jsonb_build_object('montant', p_montant, 'compte', p_compte, 'motif', p_motif));
end $$;

-- ---------- Commandes ----------
-- Annule une commande à n'importe quel stade. Si elle est payée, le séquestre est retiré et un remboursement est enregistré.
create or replace function public.admin_cancel_order(p_order_id uuid, p_motif text) returns void
language plpgsql security definer set search_path = public as $$
declare o record;
begin
  if not is_admin() then raise exception 'Accès refusé'; end if;
  if coalesce(trim(p_motif), '') = '' then raise exception 'Motif obligatoire'; end if;
  select * into o from orders where id = p_order_id for update;
  if o is null then raise exception 'Commande introuvable'; end if;
  if o.statut in ('validee', 'remboursee', 'annulee', 'refusee') then raise exception 'Commande déjà clôturée (%)', o.statut; end if;
  if o.statut in ('payee', 'livree', 'en_litige') then
    update wallets set solde_en_attente = greatest(solde_en_attente - o.montant_net_influenceur, 0) where user_id = o.influencer_id;
    insert into wallet_transactions (user_id, order_id, type, montant, libelle)
    values (o.influencer_id, o.id, 'sequestre_annule', -o.montant_net_influenceur, 'Commande annulée par KOLABO ' || o.reference);
    insert into wallet_transactions (user_id, order_id, type, montant, libelle)
    values (o.company_id, o.id, 'remboursement', o.montant_paye, 'Remboursement à effectuer ' || o.reference);
    insert into wallet_transactions (user_id, order_id, type, montant, libelle)
    values (null, o.id, 'commission', -(o.frais_entreprise + o.commission_influenceur), 'Commission annulée ' || o.reference);
    update orders set statut = 'remboursee', litige_decision = p_motif, updated_at = now() where id = p_order_id;
  else
    update orders set statut = 'annulee', litige_decision = p_motif, updated_at = now() where id = p_order_id;
  end if;
  perform post_system_message(p_order_id, '🛑 Commande ' || o.reference || ' annulée par KOLABO : ' || p_motif);
  perform log_admin('commande_annulee', 'commande', p_order_id::text, jsonb_build_object('reference', o.reference, 'statut_avant', o.statut, 'motif', p_motif));
end $$;

-- Valide et libère les fonds immédiatement (payée, livrée ou en litige)
create or replace function public.admin_force_validate(p_order_id uuid, p_motif text default null) returns void
language plpgsql security definer set search_path = public as $$
declare o record;
begin
  if not is_admin() then raise exception 'Accès refusé'; end if;
  select * into o from orders where id = p_order_id for update;
  if o is null or o.statut not in ('payee', 'livree', 'en_litige') then raise exception 'Commande non éligible'; end if;
  update orders set statut = 'validee', validated_at = now(), updated_at = now(),
    litige_decision = coalesce(p_motif, litige_decision) where id = p_order_id;
  perform release_funds(p_order_id, o.montant_net_influenceur);
  perform post_system_message(p_order_id, '✅ Commande validée par KOLABO. ' || o.montant_net_influenceur || ' FCFA libérés.');
  perform log_admin('commande_validee', 'commande', p_order_id::text, jsonb_build_object('reference', o.reference, 'motif', p_motif));
end $$;

-- Confirme manuellement un paiement (ex. paiement vérifié chez AfriPay mais non reçu par webhook)
create or replace function public.admin_mark_paid(p_order_id uuid, p_reference text) returns void
language plpgsql security definer set search_path = public as $$
declare o record; v_ref text;
begin
  if not is_admin() then raise exception 'Accès refusé'; end if;
  select * into o from orders where id = p_order_id;
  if o is null then raise exception 'Commande introuvable'; end if;
  if o.statut = 'proposee' then update orders set statut = 'en_attente_paiement' where id = p_order_id; end if;
  v_ref := coalesce(nullif(trim(p_reference), ''), 'MANUEL-' || o.reference || '-' || extract(epoch from now())::bigint);
  insert into payments (order_id, provider, provider_reference, montant, statut)
  values (p_order_id, 'manuel', v_ref, o.montant_paye, 'initie') on conflict (provider_reference) do nothing;
  perform mark_order_paid(p_order_id, v_ref, o.montant_paye);
  perform log_admin('paiement_confirme_manuellement', 'commande', p_order_id::text, jsonb_build_object('reference', o.reference, 'ref_paiement', v_ref));
end $$;

create or replace function public.admin_extend_deadline(p_order_id uuid, p_jours int) returns void
language plpgsql security definer set search_path = public as $$
declare o record;
begin
  if not is_admin() then raise exception 'Accès refusé'; end if;
  if p_jours < 1 or p_jours > 90 then raise exception 'Entre 1 et 90 jours'; end if;
  select * into o from orders where id = p_order_id for update;
  if o is null or o.statut not in ('payee', 'en_litige') then raise exception 'Commande non éligible'; end if;
  update orders set date_limite_livraison = greatest(coalesce(date_limite_livraison, now()), now()) + make_interval(days => p_jours),
    statut = 'payee', updated_at = now() where id = p_order_id;
  perform post_system_message(p_order_id, '📅 KOLABO a prolongé le délai de livraison de ' || p_jours || ' jour(s).');
  perform log_admin('delai_prolonge', 'commande', p_order_id::text, jsonb_build_object('reference', o.reference, 'jours', p_jours));
end $$;

-- ---------- Litiges : on journalise la décision ----------
create or replace function public.admin_resolve_dispute(p_order_id uuid, p_part_influenceur int, p_decision text) returns void
language plpgsql security definer set search_path = public as $$
declare o record;
begin
  if not is_admin() then raise exception 'Accès refusé'; end if;
  select * into o from orders where id = p_order_id for update;
  if o is null or o.statut not in ('en_litige', 'payee', 'livree') then raise exception 'Commande non éligible'; end if;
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
  perform log_admin('litige_tranche', 'commande', p_order_id::text,
    jsonb_build_object('reference', o.reference, 'part_influenceur', p_part_influenceur, 'decision', p_decision));
end $$;

-- ---------- Retraits : journalisation des actions admin ----------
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
  if is_admin() then
    perform log_admin('retrait_' || p_statut::text, 'retrait', p_id::text, jsonb_build_object('montant', w.montant, 'reference', p_reference, 'note', p_note));
  end if;
end $$;

-- ---------- Captures de stats ----------
create or replace function public.admin_review_screenshot(p_id uuid, p_statut public.verif_statut, p_note text default null) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'Accès refusé'; end if;
  update stats_screenshots set statut = p_statut, note_admin = p_note where id = p_id;
  perform log_admin('capture_' || p_statut::text, 'capture', p_id::text, jsonb_build_object('note', p_note));
end $$;

-- ---------- Avis ----------
create or replace function public.admin_delete_review(p_id uuid, p_motif text) returns void
language plpgsql security definer set search_path = public as $$
declare r record;
begin
  if not is_admin() then raise exception 'Accès refusé'; end if;
  select * into r from reviews where id = p_id;
  if r is null then raise exception 'Avis introuvable'; end if;
  delete from reviews where id = p_id;
  perform set_config('kolabo.internal', 'on', true);
  update influencer_profiles set
    note_moyenne = coalesce((select avg(note) from reviews where cible_id = r.cible_id), 0),
    nb_avis = (select count(*) from reviews where cible_id = r.cible_id)
  where user_id = r.cible_id;
  update company_profiles set
    note_moyenne = coalesce((select avg(note) from reviews where cible_id = r.cible_id), 0),
    nb_avis = (select count(*) from reviews where cible_id = r.cible_id)
  where user_id = r.cible_id;
  perform set_config('kolabo.internal', 'off', true);
  perform log_admin('avis_supprime', 'avis', p_id::text, jsonb_build_object('note', r.note, 'commentaire', r.commentaire, 'motif', p_motif));
end $$;

-- ---------- Campagnes ----------
create or replace function public.admin_set_campaign_status(p_id uuid, p_statut public.campaign_statut) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'Accès refusé'; end if;
  update campaigns set statut = p_statut where id = p_id;
  perform log_admin('campagne_' || p_statut::text, 'campagne', p_id::text, null);
end $$;

create or replace function public.admin_delete_campaign(p_id uuid, p_motif text) returns void
language plpgsql security definer set search_path = public as $$
declare c record;
begin
  if not is_admin() then raise exception 'Accès refusé'; end if;
  select * into c from campaigns where id = p_id;
  if c is null then raise exception 'Campagne introuvable'; end if;
  delete from campaigns where id = p_id;
  perform log_admin('campagne_supprimee', 'campagne', p_id::text, jsonb_build_object('titre', c.titre, 'motif', p_motif));
end $$;

-- ---------- Prestations ----------
create or replace function public.admin_set_service_active(p_id uuid, p_actif boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'Accès refusé'; end if;
  update services set actif = p_actif where id = p_id;
  perform log_admin(case when p_actif then 'prestation_activee' else 'prestation_desactivee' end, 'prestation', p_id::text, null);
end $$;

-- ---------- Messagerie : message officiel KOLABO ----------
create or replace function public.admin_send_message(p_conversation_id uuid, p_text text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'Accès refusé'; end if;
  if coalesce(trim(p_text), '') = '' then raise exception 'Message vide'; end if;
  insert into messages (conversation_id, sender_id, type, contenu) values (p_conversation_id, null, 'systeme', '🛡️ KOLABO : ' || p_text);
  perform log_admin('message_envoye', 'conversation', p_conversation_id::text, jsonb_build_object('texte', p_text));
end $$;

-- ---------- Statistiques enrichies ----------
create or replace function public.admin_stats() returns json
language plpgsql security definer set search_path = public, auth as $$
begin
  if not is_admin() then raise exception 'Accès refusé'; end if;
  return json_build_object(
    'volume_paye', coalesce((select sum(montant_paye) from orders where paid_at is not null), 0),
    'volume_mois', coalesce((select sum(montant_paye) from orders where paid_at >= date_trunc('month', now())), 0),
    'commissions', coalesce((select sum(montant) from wallet_transactions where type = 'commission'), 0),
    'commissions_mois', coalesce((select sum(montant) from wallet_transactions where type = 'commission' and created_at >= date_trunc('month', now())), 0),
    'sequestre', coalesce((select sum(solde_en_attente) from wallets), 0),
    'soldes_disponibles', coalesce((select sum(solde_disponible) from wallets), 0),
    'retraits_payes', coalesce((select sum(montant) from withdrawals where statut = 'paye'), 0),
    'nb_influenceurs', (select count(*) from profiles where role = 'influenceur'),
    'nb_entreprises', (select count(*) from profiles where role = 'entreprise'),
    'nb_verifies', (select count(*) from influencer_profiles where verifie),
    'nb_suspendus', (select count(*) from profiles where suspendu),
    'inscrits_7j', (select count(*) from profiles where created_at > now() - interval '7 days'),
    'nb_commandes', (select count(*) from orders),
    'nb_campagnes_ouvertes', (select count(*) from campaigns where statut = 'ouverte'),
    'panier_moyen', coalesce((select round(avg(montant_paye)) from orders where paid_at is not null), 0),
    'commandes_par_statut', (select coalesce(json_object_agg(statut, n), '{}'::json) from (select statut, count(*) n from orders group by statut) s),
    'retraits_en_attente', (select count(*) from withdrawals where statut in ('en_attente', 'en_cours')),
    'montant_retraits_en_attente', coalesce((select sum(montant) from withdrawals where statut in ('en_attente', 'en_cours')), 0),
    'captures_a_verifier', (select count(*) from stats_screenshots where statut = 'en_attente'),
    'litiges', (select count(*) from orders where statut = 'en_litige'),
    'retards', (select count(*) from orders where statut = 'payee' and date_limite_livraison < now()),
    'messages_masques', (select count(*) from messages where masque),
    'paiements_a_rembourser', (select count(*) from payments where statut = 'a_rembourser'),
    'payment_mode', (select payment_mode from app_settings where id = 1),
    'top_influenceurs', (select coalesce(json_agg(t), '[]') from (
        select p.id, p.nom_complet, i.username, sum(o.montant_net_influenceur) montant, count(*) nb
        from orders o join profiles p on p.id = o.influencer_id left join influencer_profiles i on i.user_id = p.id
        where o.statut = 'validee' group by 1, 2, 3 order by 4 desc limit 5) t),
    'top_entreprises', (select coalesce(json_agg(t), '[]') from (
        select p.id, coalesce(nullif(c.nom_entreprise, ''), p.nom_complet) nom, sum(o.montant_paye) montant, count(*) nb
        from orders o join profiles p on p.id = o.company_id left join company_profiles c on c.user_id = p.id
        where o.paid_at is not null group by 1, 2 order by 3 desc limit 5) t),
    'volume_30j', (select coalesce(json_agg(d order by d.jour), '[]'::json) from (
        select date_trunc('day', paid_at)::date jour, sum(montant_paye) montant
        from orders where paid_at > now() - interval '30 days' group by 1) d),
    'inscriptions_30j', (select coalesce(json_agg(d order by d.jour), '[]'::json) from (
        select date_trunc('day', created_at)::date jour, count(*) n
        from profiles where created_at > now() - interval '30 days' group by 1) d)
  );
end $$;

-- ---------- Droits ----------
do $$ declare f text; begin
  foreach f in array array[
    'admin_list_users(text, text, text, int, int)', 'admin_user_detail(uuid)', 'admin_set_suspended(uuid, boolean, text)',
    'admin_set_role(uuid, public.user_role)', 'admin_set_verified(uuid, boolean)',
    'admin_update_user(uuid, text, text, text, text, text, text)', 'admin_wallet_adjust(uuid, int, text, text)',
    'admin_cancel_order(uuid, text)', 'admin_force_validate(uuid, text)', 'admin_mark_paid(uuid, text)',
    'admin_extend_deadline(uuid, int)', 'admin_review_screenshot(uuid, public.verif_statut, text)',
    'admin_delete_review(uuid, text)', 'admin_set_campaign_status(uuid, public.campaign_statut)',
    'admin_delete_campaign(uuid, text)', 'admin_set_service_active(uuid, boolean)', 'admin_send_message(uuid, text)',
    'admin_stats()', 'admin_resolve_dispute(uuid, int, text)', 'create_offer(uuid, text, text, int, int, uuid)',
    'request_withdrawal(int, text, text, text)']
  loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
revoke execute on function public.auto_validate_orders() from public, anon, authenticated;
revoke execute on function public.set_withdrawal_status(uuid, public.withdrawal_statut, text, text) from public, anon;
grant execute on function public.set_withdrawal_status(uuid, public.withdrawal_statut, text, text) to authenticated, service_role;
