-- =====================================================================
-- KOLABO – Donner le rôle administrateur à ton compte
-- 1) Inscris-toi d'abord normalement sur KOLABO avec ton e-mail
-- 2) Remplace l'e-mail ci-dessous puis exécute dans le SQL Editor
-- =====================================================================
update public.profiles
set role = 'admin'
where id = (select id from auth.users where email = 'TON_EMAIL_ICI');
