-- =====================================================================
-- KOLABO – Validation automatique des commandes livrées après 72 h
-- 1) Supabase > Database > Extensions : activer "pg_cron"
-- 2) Exécuter ce script dans le SQL Editor
-- =====================================================================
create extension if not exists pg_cron;

select cron.schedule(
  'kolabo-auto-validation',
  '7 * * * *',                       -- toutes les heures, à la minute 7
  $$ select public.auto_validate_orders(); $$
);
