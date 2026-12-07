-- =====================================================================
-- KOLABO – 013 : notifications push envoyées par l'admin
--  * admin_push_audience  : nombre de destinataires / appareils avant envoi
--  * admin_push_broadcast : crée une notification pour chaque destinataire
--    (push + cloche, + e-mail si demandé) via le déclencheur existant
--  * push_broadcasts      : historique des envois
-- =====================================================================
create table if not exists public.push_broadcasts (
  id uuid primary key default gen_random_uuid(),
  admin_id uuid references public.profiles on delete set null,
  cible text not null,
  pays text,
  titre text not null,
  corps text,
  lien text,
  email boolean not null default false,
  destinataires int not null default 0,
  appareils int not null default 0,
  created_at timestamptz not null default now()
);
alter table public.push_broadcasts enable row level security;
drop policy if exists push_broadcasts_admin on public.push_broadcasts;
create policy push_broadcasts_admin on public.push_broadcasts for select using (is_admin());

-- Destinataires d'une cible : tous | influenceurs | entreprises | admins | user
create or replace function public.admin_push_cible(p_cible text, p_pays text, p_user uuid)
returns table (id uuid) language sql stable security definer set search_path = public as $$
  select p.id from profiles p
  where not p.suspendu
    and case p_cible
          when 'tous' then true
          when 'influenceurs' then p.role = 'influenceur'
          when 'entreprises' then p.role = 'entreprise'
          when 'admins' then p.role = 'admin'
          when 'user' then p.id = p_user
          else false end
    and (p_pays is null or p_pays = '' or p.pays = p_pays)
$$;
revoke all on function public.admin_push_cible(text, text, uuid) from public, anon, authenticated;

create or replace function public.admin_push_audience(p_cible text, p_pays text default null, p_user uuid default null)
returns json language plpgsql stable security definer set search_path = public as $$
declare r json;
begin
  if not is_admin() then raise exception 'Réservé aux administrateurs'; end if;
  select json_build_object(
    'destinataires', count(*),
    'avec_appareil', count(*) filter (where exists (select 1 from push_subscriptions s where s.user_id = c.id)),
    'appareils', (select count(*) from push_subscriptions s where s.user_id in (select id from admin_push_cible(p_cible, p_pays, p_user))))
  into r from admin_push_cible(p_cible, p_pays, p_user) c;
  return r;
end $$;
revoke all on function public.admin_push_audience(text, text, uuid) from public, anon;
grant execute on function public.admin_push_audience(text, text, uuid) to authenticated;

create or replace function public.admin_push_broadcast(
  p_cible text, p_titre text, p_corps text, p_lien text default '/accueil',
  p_email boolean default false, p_pays text default null, p_user uuid default null)
returns json language plpgsql security definer set search_path = public as $$
declare n int; d int; lien text := coalesce(nullif(trim(p_lien), ''), '/accueil');
begin
  if not is_admin() then raise exception 'Réservé aux administrateurs'; end if;
  if p_cible not in ('tous', 'influenceurs', 'entreprises', 'admins', 'user') then raise exception 'Cible invalide'; end if;
  if p_cible = 'user' and p_user is null then raise exception 'Choisis un utilisateur'; end if;
  if length(trim(coalesce(p_titre, ''))) < 2 then raise exception 'Le titre est obligatoire'; end if;
  if length(p_titre) > 80 then raise exception 'Titre trop long (80 caractères max)'; end if;
  if length(coalesce(p_corps, '')) > 180 then raise exception 'Message trop long (180 caractères max)'; end if;
  -- Lien interne uniquement (ex. /campagnes) : pas de redirection vers un autre site
  if lien !~ '^/[A-Za-z0-9/_?=&.@%-]*$' then raise exception 'Le lien doit être une page de KOLABO, ex. /campagnes'; end if;
  -- Anti-rafale : 1 envoi groupé par minute
  if p_cible <> 'user' and exists (select 1 from push_broadcasts where cible <> 'user' and created_at > now() - interval '1 minute') then
    raise exception 'Attends une minute avant un nouvel envoi groupé';
  end if;

  insert into notifications (user_id, type, titre, corps, lien)
  select c.id, case when p_email then 'annonce_email' else 'annonce' end, trim(p_titre), nullif(trim(coalesce(p_corps, '')), ''), lien
  from admin_push_cible(p_cible, p_pays, p_user) c;
  get diagnostics n = row_count;
  select count(*) into d from push_subscriptions where user_id in (select id from admin_push_cible(p_cible, p_pays, p_user));

  insert into push_broadcasts (admin_id, cible, pays, titre, corps, lien, email, destinataires, appareils)
  values (auth.uid(), case when p_cible = 'user' then 'user:' || p_user else p_cible end, nullif(p_pays, ''), trim(p_titre), p_corps, lien, p_email, n, d);
  perform log_admin('notification_envoyee', 'notification', p_cible,
    jsonb_build_object('titre', p_titre, 'destinataires', n, 'appareils', d, 'email', p_email, 'pays', p_pays));
  return json_build_object('destinataires', n, 'appareils', d);
end $$;
revoke all on function public.admin_push_broadcast(text, text, text, text, boolean, text, uuid) from public, anon;
grant execute on function public.admin_push_broadcast(text, text, text, text, boolean, text, uuid) to authenticated;
