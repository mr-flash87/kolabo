-- KOLABO – 010 : journal des e-mails envoyés (réponse du serveur SMTP), lecture réservée au service
create table if not exists public.email_log (
  id bigint generated always as identity primary key,
  notification_id uuid,
  user_id uuid,
  sujet text,
  statut text not null,
  reponse text,
  created_at timestamptz not null default now()
);
alter table public.email_log enable row level security;
revoke all on public.email_log from anon, authenticated;
select cron.schedule('kolabo-email-log-cleanup', '23 3 * * *', $$delete from public.email_log where created_at < now() - interval '60 days'$$);
