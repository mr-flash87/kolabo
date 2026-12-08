-- 014 : suivi des visites (trafic, provenance, actions) pour le tableau admin
drop function if exists public._hdr_test();

create table if not exists public.visits (
  id uuid primary key,
  visitor_id uuid not null,
  user_id uuid references auth.users(id) on delete set null,
  started_at timestamptz not null default now(),
  last_seen timestamptz not null default now(),
  landing text,
  referrer text,
  source text not null default 'Direct',
  utm_source text, utm_medium text, utm_campaign text, utm_content text,
  pays text,
  timezone text,
  appareil text,
  navigateur text,
  langue text,
  nouveau boolean not null default true,
  pages int not null default 0,
  events int not null default 0
);
create index if not exists visits_started_idx on public.visits (started_at desc);
create index if not exists visits_visitor_idx on public.visits (visitor_id);

create table if not exists public.visit_events (
  id bigint generated always as identity primary key,
  visit_id uuid not null references public.visits(id) on delete cascade,
  at timestamptz not null default now(),
  type text not null,
  path text,
  label text
);
create index if not exists visit_events_visit_idx on public.visit_events (visit_id, at);
create index if not exists visit_events_type_idx on public.visit_events (type, at desc);

alter table public.visits enable row level security;
alter table public.visit_events enable row level security;
drop policy if exists visits_admin on public.visits;
create policy visits_admin on public.visits for select using (is_admin());
drop policy if exists visit_events_admin on public.visit_events;
create policy visit_events_admin on public.visit_events for select using (is_admin());

-- Enregistre un évènement (appelé par le site, visiteurs anonymes compris)
create or replace function public.track_event(p_visit jsonb, p_type text, p_path text default null, p_label text default null)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_id uuid := nullif(p_visit->>'id', '')::uuid;
  v_hdr json := nullif(current_setting('request.headers', true), '')::json;
  v_pays text;
  v_count int;
begin
  if v_id is null or p_type is null or length(p_type) > 40 then return; end if;
  v_pays := upper(nullif(coalesce(v_hdr->>'cf-ipcountry', v_hdr->>'x-country'), ''));
  if v_pays in ('XX', 'T1') then v_pays := null; end if;

  insert into visits (id, visitor_id, user_id, landing, referrer, source, utm_source, utm_medium, utm_campaign, utm_content,
                      pays, timezone, appareil, navigateur, langue, nouveau)
  values (v_id, coalesce(nullif(p_visit->>'visitor', '')::uuid, v_id), auth.uid(),
          left(p_visit->>'landing', 300), left(p_visit->>'referrer', 300), left(coalesce(p_visit->>'source', 'Direct'), 40),
          left(p_visit->>'utm_source', 100), left(p_visit->>'utm_medium', 100), left(p_visit->>'utm_campaign', 150), left(p_visit->>'utm_content', 150),
          coalesce(v_pays, left(p_visit->>'pays', 2)), left(p_visit->>'tz', 60), left(p_visit->>'device', 20),
          left(p_visit->>'browser', 30), left(p_visit->>'lang', 10), coalesce((p_visit->>'new')::boolean, true))
  on conflict (id) do update set
    last_seen = now(),
    user_id = coalesce(visits.user_id, auth.uid())
  returning events into v_count;

  if v_count >= 400 then return; end if; -- garde-fou anti-abus
  update visits set events = events + 1, pages = pages + (case when p_type = 'page' then 1 else 0 end) where id = v_id;
  insert into visit_events (visit_id, type, path, label) values (v_id, p_type, left(p_path, 300), left(p_label, 200));
end $$;
grant execute on function public.track_event(jsonb, text, text, text) to anon, authenticated;

-- Statistiques de trafic pour l'admin
create or replace function public.admin_trafic(p_days int default 7)
returns json language plpgsql security definer set search_path = public as $$
declare
  v_from timestamptz;
  r json;
begin
  if not is_admin() then raise exception 'Réservé aux administrateurs'; end if;
  v_from := case when p_days <= 0 then '-infinity'::timestamptz
                 when p_days = 1 then date_trunc('day', now() at time zone 'UTC') at time zone 'UTC'
                 else now() - make_interval(days => p_days) end;

  with v as (
    select * from visits where started_at >= v_from
      and (user_id is null or user_id not in (select id from profiles where role = 'admin'))
  ), e as (
    select ve.* from visit_events ve join v on v.id = ve.visit_id
  )
  select json_build_object(
    'visites', (select count(*) from v),
    'visiteurs', (select count(distinct visitor_id) from v),
    'nouveaux', (select count(distinct visitor_id) from v where nouveau),
    'pages', (select coalesce(sum(pages), 0) from v),
    'rebond', (select round(100.0 * count(*) filter (where pages <= 1) / nullif(count(*), 0)) from v),
    'duree_moy', (select round(avg(extract(epoch from last_seen - started_at)) filter (where pages > 1)) from v),
    'clic_inscription', (select count(distinct visit_id) from e where type = 'clic_inscription'),
    'page_inscription', (select count(distinct visit_id) from e where type = 'page' and path like '/inscription%'),
    'inscriptions', (select count(distinct visit_id) from e where type = 'inscription'),
    'connexions', (select count(distinct visit_id) from e where type = 'connexion'),
    'par_jour', (select coalesce(json_agg(d order by d.jour), '[]') from (
        select to_char(date_trunc('day', started_at), 'YYYY-MM-DD') jour, count(*) visites, count(distinct visitor_id) visiteurs
        from v group by 1) d),
    'sources', (select coalesce(json_agg(s order by s.visites desc), '[]') from (
        select v.source, count(distinct v.id) visites,
               count(distinct ev.visit_id) filter (where ev.type = 'inscription') inscriptions
        from v left join e ev on ev.visit_id = v.id group by v.source) s),
    'campagnes', (select coalesce(json_agg(c order by c.visites desc), '[]') from (
        select coalesce(utm_campaign, utm_content) campagne, source, count(*) visites from v
        where coalesce(utm_campaign, utm_content) is not null group by 1, 2 limit 15) c),
    'pays', (select coalesce(json_agg(p order by p.visites desc), '[]') from (
        select coalesce(pays, '??') pays, count(*) visites from v group by 1) p),
    'appareils', (select coalesce(json_agg(a order by a.visites desc), '[]') from (
        select coalesce(appareil, 'Inconnu') appareil, count(*) visites from v group by 1) a),
    'top_pages', (select coalesce(json_agg(t order by t.vues desc), '[]') from (
        select path, count(*) vues from e where type = 'page' group by path order by 2 desc limit 12) t),
    'actions', (select coalesce(json_agg(x order by x.nb desc), '[]') from (
        select type, count(*) nb, count(distinct visit_id) visites from e where type <> 'page' group by type) x)
  ) into r;
  return r;
end $$;
grant execute on function public.admin_trafic(int) to authenticated;

-- Dernières visites avec leur parcours
create or replace function public.admin_visites(p_limit int default 30, p_offset int default 0, p_source text default null)
returns json language plpgsql security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'Réservé aux administrateurs'; end if;
  return (
    select coalesce(json_agg(x order by x.started_at desc), '[]') from (
      select v.id, v.started_at, v.last_seen, v.source, v.referrer, v.landing, v.utm_campaign, v.pays, v.appareil, v.navigateur,
             v.pages, v.nouveau,
             p.nom_complet, p.role,
             (select coalesce(json_agg(json_build_object('at', ve.at, 'type', ve.type, 'path', ve.path, 'label', ve.label) order by ve.at), '[]')
                from (select * from visit_events where visit_id = v.id order by at limit 60) ve) parcours
      from visits v left join profiles p on p.id = v.user_id
      where (p_source is null or v.source = p_source)
        and (v.user_id is null or v.user_id not in (select id from profiles where role = 'admin'))
      order by v.started_at desc
      limit least(p_limit, 100) offset greatest(p_offset, 0)
    ) x
  );
end $$;
grant execute on function public.admin_visites(int, int, text) to authenticated;

-- Purge automatique des données de plus de 6 mois (appelée à l'occasion)
create or replace function public.purge_visites() returns void language sql security definer set search_path = public as $$
  delete from visits where started_at < now() - interval '180 days';
$$;
revoke execute on function public.purge_visites() from public, anon, authenticated;
