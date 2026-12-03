-- =====================================================================
-- KOLABO – 009 : e-mails automatiques + diagnostic des notifications push
--  * chaque notification importante part aussi par e-mail (edge function "push")
--  * l'utilisateur peut couper les e-mails (profiles.emails_actifs)
--  * push_debug : erreurs d'activation des notifications (pour diagnostic)
-- =====================================================================
alter table public.profiles add column if not exists emails_actifs boolean not null default true;
alter table public.notifications add column if not exists email_envoye boolean not null default false;

create or replace function public.set_emails_actifs(p_actif boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Non connecté'; end if;
  update profiles set emails_actifs = p_actif where id = auth.uid();
end $$;
revoke all on function public.set_emails_actifs(boolean) from public, anon;
grant execute on function public.set_emails_actifs(boolean) to authenticated;

-- Notification de test envoyée à soi-même (push + cloche)
create or replace function public.push_test()
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Non connecté'; end if;
  insert into notifications (user_id, type, titre, corps, lien)
  values (auth.uid(), 'test', '🔔 Test réussi !', 'Les notifications KOLABO fonctionnent sur cet appareil.', '/accueil');
end $$;
revoke all on function public.push_test() from public, anon;
grant execute on function public.push_test() to authenticated;

-- Journal des échecs d'activation (lecture réservée au service)
create table if not exists public.push_debug (
  id bigint generated always as identity primary key,
  user_id uuid default auth.uid() references public.profiles on delete cascade,
  etape text,
  erreur text,
  user_agent text,
  created_at timestamptz not null default now()
);
alter table public.push_debug enable row level security;
drop policy if exists push_debug_insert on public.push_debug;
create policy push_debug_insert on public.push_debug for insert to authenticated with check (user_id = auth.uid());
revoke all on public.push_debug from anon;
grant insert (etape, erreur, user_agent) on public.push_debug to authenticated;
select cron.schedule('kolabo-push-debug-cleanup', '17 3 * * *', $$delete from public.push_debug where created_at < now() - interval '30 days'$$);
