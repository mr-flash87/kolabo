-- =====================================================================
-- KOLABO – 007 : notifications (in-app + push sur le téléphone)
--  * notifications       : centre de notifications de chaque utilisateur
--  * push_subscriptions  : appareils abonnés aux notifications push
--  * chaque nouvelle notification appelle l'edge function "push"
--  * déclencheurs : messages, commandes, candidatures, campagnes,
--    retraits, vérifications, avis, + alertes admin
-- =====================================================================
create extension if not exists pg_net;

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles on delete cascade,
  type text not null default 'info',
  titre text not null,
  corps text,
  lien text,
  lu boolean not null default false,
  push_envoye boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists notifications_user_idx on public.notifications (user_id, created_at desc);
alter table public.notifications enable row level security;
drop policy if exists notif_select on public.notifications;
create policy notif_select on public.notifications for select using (user_id = auth.uid());
drop policy if exists notif_update on public.notifications;
create policy notif_update on public.notifications for update using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists notif_delete on public.notifications;
create policy notif_delete on public.notifications for delete using (user_id = auth.uid());
-- l'utilisateur ne peut modifier que "lu"
revoke update on public.notifications from authenticated, anon;
grant update (lu) on public.notifications to authenticated;

create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  user_agent text,
  created_at timestamptz not null default now()
);
create index if not exists push_sub_user_idx on public.push_subscriptions (user_id);
alter table public.push_subscriptions enable row level security;
drop policy if exists push_own on public.push_subscriptions;
create policy push_own on public.push_subscriptions for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Enregistre (ou rattache au bon compte) l'appareil courant
create or replace function public.save_push_subscription(p_endpoint text, p_p256dh text, p_auth text, p_user_agent text default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Non connecté'; end if;
  insert into push_subscriptions (user_id, endpoint, p256dh, auth, user_agent)
  values (auth.uid(), p_endpoint, p_p256dh, p_auth, left(p_user_agent, 300))
  on conflict (endpoint) do update set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth, user_agent = excluded.user_agent;
end $$;
revoke all on function public.save_push_subscription(text, text, text, text) from public, anon;
grant execute on function public.save_push_subscription(text, text, text, text) to authenticated;

-- Montant lisible : 52 500 FCFA
create or replace function public.fmt_fcfa(n int) returns text language sql immutable as $$
  select replace(to_char(n, 'FM999,999,999,999'), ',', ' ') || ' FCFA' $$;

-- ---------- Création d'une notification (interne) ----------
create or replace function public.notify(p_user uuid, p_type text, p_titre text, p_corps text, p_lien text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_user is null then return; end if;
  -- anti-spam : pas deux fois la même notif non lue en moins de 2 minutes (ex. rafale de messages)
  if exists (select 1 from notifications where user_id = p_user and lien is not distinct from p_lien and type = p_type
             and not lu and created_at > now() - interval '2 minutes') then return; end if;
  insert into notifications (user_id, type, titre, corps, lien) values (p_user, p_type, p_titre, left(p_corps, 180), p_lien);
end $$;
revoke all on function public.notify(uuid, text, text, text, text) from public, anon, authenticated;

create or replace function public.notify_admins(p_type text, p_titre text, p_corps text, p_lien text)
returns void language plpgsql security definer set search_path = public as $$
declare a uuid;
begin
  for a in select id from profiles where role = 'admin' and not suspendu loop
    perform notify(a, p_type, p_titre, p_corps, p_lien);
  end loop;
end $$;
revoke all on function public.notify_admins(text, text, text, text) from public, anon, authenticated;

-- ---------- Envoi push : appelle l'edge function ----------
create or replace function public.tg_notification_push() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  begin
    perform net.http_post(
      url := 'https://qykundjfqlnoihfuzvng.supabase.co/functions/v1/push',
      body := jsonb_build_object('id', new.id),
      headers := '{"Content-Type":"application/json"}'::jsonb,
      timeout_milliseconds := 5000);
  exception when others then
    raise warning 'push non envoyé : %', sqlerrm;  -- ne bloque jamais l'action
  end;
  return new;
end $$;
drop trigger if exists notification_push on public.notifications;
create trigger notification_push after insert on public.notifications for each row execute function public.tg_notification_push();

-- ---------- Déclencheurs métier ----------
-- Messages
create or replace function public.tg_notif_message() returns trigger
language plpgsql security definer set search_path = public as $$
declare c record; nom text; dest uuid;
begin
  select * into c from conversations where id = new.conversation_id;
  if c is null then return new; end if;
  if new.sender_id is null then
    -- message officiel de l'admin : on prévient les deux
    if new.contenu like '🛡️ KOLABO%' then
      perform notify(c.company_id, 'message', 'Message de KOLABO', new.contenu, '/messages/' || c.id);
      perform notify(c.influencer_id, 'message', 'Message de KOLABO', new.contenu, '/messages/' || c.id);
    end if;
    return new;
  end if;
  if new.type in ('offre', 'systeme') or new.masque then return new; end if;
  dest := case when new.sender_id = c.company_id then c.influencer_id else c.company_id end;
  select coalesce(nullif(cp.nom_entreprise, ''), p.nom_complet) into nom
    from profiles p left join company_profiles cp on cp.user_id = p.id where p.id = new.sender_id;
  perform notify(dest, 'message', '💬 ' || coalesce(nom, 'Nouveau message'),
    case when new.type = 'image' then '📷 Photo' else new.contenu end, '/messages/' || c.id);
  return new;
end $$;
drop trigger if exists notif_message on public.messages;
create trigger notif_message after insert on public.messages for each row execute function public.tg_notif_message();

-- Commandes
create or replace function public.tg_notif_order() returns trigger
language plpgsql security definer set search_path = public as $$
declare l text := '/commandes/' || new.id; r text := new.reference || ' · ' || new.titre;
begin
  if tg_op = 'INSERT' then
    if new.statut = 'proposee' then perform notify(new.company_id, 'commande', '📩 Nouvelle offre reçue', r || ' · ' || fmt_fcfa(new.montant_paye), l); end if;
    return new;
  end if;
  if new.statut is not distinct from old.statut then return new; end if;
  case new.statut
    when 'en_attente_paiement' then perform notify(new.influencer_id, 'commande', '👍 Offre acceptée', r || ' · en attente du paiement', l);
    when 'refusee' then perform notify(new.influencer_id, 'commande', 'Offre refusée', r, l);
    when 'payee' then
      perform notify(new.influencer_id, 'commande', '💰 Commande payée, à vous de jouer !', r || ' · à livrer sous ' || new.delai_jours || ' j', l);
      perform notify(new.company_id, 'commande', '✅ Paiement confirmé', r || ' · le montant est sécurisé', l);
    when 'livree' then perform notify(new.company_id, 'commande', '📦 Prestation livrée', r || ' · vérifiez et validez', l);
    when 'validee' then perform notify(new.influencer_id, 'commande', '🎉 Commande validée', fmt_fcfa(new.montant_net_influenceur) || ' ajoutés à votre solde', l);
    when 'en_litige' then
      perform notify(case when auth.uid() = new.company_id then new.influencer_id else new.company_id end, 'commande', '⚠️ Litige ouvert', r, l);
      perform notify_admins('admin', '⚠️ Nouveau litige', r, '/admin?s=litiges');
    when 'annulee' then
      perform notify(new.company_id, 'commande', 'Commande annulée', r, l);
      perform notify(new.influencer_id, 'commande', 'Commande annulée', r, l);
    when 'remboursee' then
      perform notify(new.company_id, 'commande', '↩️ Commande remboursée', r, l);
      perform notify(new.influencer_id, 'commande', 'Commande remboursée', r, l);
    else null;
  end case;
  return new;
end $$;
drop trigger if exists notif_order on public.orders;
create trigger notif_order after insert or update of statut on public.orders for each row execute function public.tg_notif_order();

-- Candidatures
create or replace function public.tg_notif_application() returns trigger
language plpgsql security definer set search_path = public as $$
declare cp record; nom text;
begin
  select * into cp from campaigns where id = new.campaign_id;
  if tg_op = 'INSERT' then
    select p.nom_complet into nom from profiles p where p.id = new.influencer_id;
    perform notify(cp.company_id, 'campagne', '🙋 Nouvelle candidature', coalesce(nom, 'Un influenceur') || ' · ' || cp.titre, '/campagnes/' || cp.id);
  elsif new.statut is distinct from old.statut and new.statut in ('acceptee', 'refusee') then
    perform notify(new.influencer_id, 'campagne',
      case when new.statut = 'acceptee' then '🎉 Candidature acceptée' else 'Candidature non retenue' end, cp.titre, '/campagnes/' || cp.id);
  end if;
  return new;
end $$;
drop trigger if exists notif_application on public.applications;
create trigger notif_application after insert or update of statut on public.applications for each row execute function public.tg_notif_application();

-- Nouvelle campagne : influenceurs dont les niches correspondent (ou tous si aucune niche)
create or replace function public.tg_notif_campaign() returns trigger
language plpgsql security definer set search_path = public as $$
declare u uuid;
begin
  if new.statut <> 'ouverte' then return new; end if;
  for u in
    select i.user_id from influencer_profiles i join profiles p on p.id = i.user_id
    where p.role = 'influenceur' and not p.suspendu and i.username is not null
      and (cardinality(new.niches) = 0 or i.niches && new.niches)
      and (cardinality(new.pays) = 0 or p.pays = any(new.pays))
    limit 2000
  loop
    perform notify(u, 'campagne', '📣 Nouvelle campagne pour vous', new.titre ||
      coalesce(' · ' || fmt_fcfa(new.budget_par_influenceur), ''), '/campagnes/' || new.id);
  end loop;
  return new;
end $$;
drop trigger if exists notif_campaign on public.campaigns;
create trigger notif_campaign after insert on public.campaigns for each row execute function public.tg_notif_campaign();

-- Retraits
create or replace function public.tg_notif_withdrawal() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    perform notify_admins('admin', '💸 Demande de retrait', fmt_fcfa(new.montant) || ' · ' || new.operateur, '/admin?s=retraits');
  elsif new.statut is distinct from old.statut then
    if new.statut = 'paye' then perform notify(new.user_id, 'argent', '💸 Retrait envoyé', fmt_fcfa(new.montant) || ' envoyés sur ' || new.numero, '/gains');
    elsif new.statut = 'echoue' then perform notify(new.user_id, 'argent', 'Retrait échoué', coalesce(new.note_admin, 'Le montant a été recrédité sur votre solde'), '/gains');
    end if;
  end if;
  return new;
end $$;
drop trigger if exists notif_withdrawal on public.withdrawals;
create trigger notif_withdrawal after insert or update of statut on public.withdrawals for each row execute function public.tg_notif_withdrawal();

-- Captures de stats
create or replace function public.tg_notif_screenshot() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    perform notify_admins('admin', '🔍 Capture à vérifier', 'Nouvelle capture de statistiques', '/admin?s=verif');
  elsif new.statut is distinct from old.statut then
    if new.statut = 'validee' then perform notify(new.influencer_id, 'profil', '✅ Statistiques validées', 'Elles apparaissent sur votre media kit', '/profil');
    elsif new.statut = 'refusee' then perform notify(new.influencer_id, 'profil', 'Capture refusée', coalesce(new.note_admin, 'Envoyez une nouvelle capture'), '/profil');
    end if;
  end if;
  return new;
end $$;
drop trigger if exists notif_screenshot on public.stats_screenshots;
create trigger notif_screenshot after insert or update of statut on public.stats_screenshots for each row execute function public.tg_notif_screenshot();

-- Badge vérifié
create or replace function public.tg_notif_verifie() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.verifie and not old.verifie then
    perform notify(new.user_id, 'profil', '🏅 Vous êtes vérifié !', 'Le badge Vérifié apparaît sur votre profil', '/profil');
  end if;
  return new;
end $$;
drop trigger if exists notif_verifie on public.influencer_profiles;
create trigger notif_verifie after update of verifie on public.influencer_profiles for each row execute function public.tg_notif_verifie();

-- Avis
create or replace function public.tg_notif_review() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform notify(new.cible_id, 'avis', '⭐ Nouvel avis : ' || new.note || '/5', new.commentaire, '/commandes/' || new.order_id);
  return new;
end $$;
drop trigger if exists notif_review on public.reviews;
create trigger notif_review after insert on public.reviews for each row execute function public.tg_notif_review();

-- Nettoyage : on garde 90 jours
select cron.schedule('nettoyage-notifications', '17 3 * * *', $$delete from public.notifications where created_at < now() - interval '90 days'$$);

-- Temps réel pour la cloche
do $$ begin
  alter publication supabase_realtime add table public.notifications;
exception when duplicate_object then null; end $$;

-- Clés VAPID (générées une seule fois par l'edge function "push", jamais lisibles côté client)
create table if not exists public.vapid_keys (
  id int primary key default 1 check (id = 1),
  public_key text not null,
  private_key text not null,
  created_at timestamptz not null default now()
);
alter table public.vapid_keys enable row level security;   -- aucune policy : service_role uniquement
revoke all on public.vapid_keys from anon, authenticated;
