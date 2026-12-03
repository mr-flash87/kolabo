-- =====================================================================
-- KOLABO – 008 : le prix minimum réglé dans l'admin s'applique partout
-- (les contraintes "≥ 1000" écrites en dur sont remplacées)
-- =====================================================================
alter table public.services drop constraint if exists services_prix_check;
alter table public.services add constraint services_prix_check check (prix >= 100);
alter table public.orders drop constraint if exists orders_prix_base_check;
alter table public.orders add constraint orders_prix_base_check check (prix_base >= 100);

-- Prestations : le prix doit respecter le minimum réglé par l'admin
create or replace function public.tg_service_prix_min() returns trigger
language plpgsql security definer set search_path = public as $$
declare m int;
begin
  select prix_min into m from app_settings where id = 1;
  if new.prix < coalesce(m, 100) and (tg_op = 'INSERT' or new.prix is distinct from old.prix) then
    raise exception 'Le prix minimum est de % FCFA', coalesce(m, 100);
  end if;
  return new;
end $$;
drop trigger if exists service_prix_min on public.services;
create trigger service_prix_min before insert or update of prix on public.services for each row execute function public.tg_service_prix_min();
