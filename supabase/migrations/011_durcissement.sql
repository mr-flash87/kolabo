-- =====================================================================
-- KOLABO – Durcissement sécurité (audit)
-- 1. Liens : seules les adresses http(s) sont acceptées (bloque les liens
--    « javascript: » qui pourraient voler la session d'un admin/entreprise)
-- 2. Les fonctions de trigger ne sont plus appelables via l'API
-- 3. Plus aucun droit d'écriture direct sur les tables d'argent
--    (tout passe par les fonctions contrôlées)
-- 4. search_path figé sur fmt_fcfa
-- =====================================================================

-- 1. Liens
alter table social_accounts   add constraint lien_profil_http  check (lien_profil is null or lien_profil ~* '^https?://');
alter table orders            add constraint preuve_lien_http  check (preuve_lien is null or preuve_lien ~* '^https?://');
alter table orders            add constraint preuve_images_http check (preuve_images is null or array_to_string(preuve_images, ' ') !~* '(^|\s)(?!https?://)\S');
alter table messages          add constraint image_url_http    check (image_url is null or image_url ~* '^https?://');
alter table stats_screenshots add constraint image_url_http    check (image_url is null or image_url ~* '^https?://');
alter table company_profiles  add constraint site_web_http     check (site_web is null or site_web = '' or site_web ~* '^https?://');

-- 2. Fonctions de trigger : pas d'exécution directe
do $$ declare f record; begin
  for f in select oid::regprocedure p from pg_proc
           where pronamespace = 'public'::regnamespace and pg_get_function_result(oid) = 'trigger' loop
    execute format('revoke execute on function %s from public, anon, authenticated', f.p);
  end loop;
end $$;

-- 3. Tables d'argent : lecture seule pour les clients (RLS les bloquait déjà ; défense en profondeur)
revoke insert, update, delete on orders, wallets, wallet_transactions, withdrawals, payments from anon, authenticated;
revoke update on applications from anon, authenticated;

-- 4. fmt_fcfa
do $$ declare f record; begin
  for f in select oid::regprocedure p from pg_proc where pronamespace = 'public'::regnamespace and proname = 'fmt_fcfa' loop
    execute format('alter function %s set search_path = public', f.p);
  end loop;
end $$;
