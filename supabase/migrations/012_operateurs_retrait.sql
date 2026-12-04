-- =====================================================================
-- KOLABO – Disponibilité des opérateurs de retrait (Mobile Money)
-- La fonction "payments" (action payout_operators) interroge AfriPay
-- (GET /operators?type=payout) et garde l'état ici 5 min.
-- request_withdrawal refuse un opérateur marqué indisponible.
-- =====================================================================
create table if not exists payout_operator_status (
  code text primary key,
  pays text not null,
  disponible boolean not null default true,
  montant_min int,
  montant_max int,
  raw jsonb,
  updated_at timestamptz not null default now()
);
alter table payout_operator_status enable row level security;
drop policy if exists "operateurs lecture" on payout_operator_status;
create policy "operateurs lecture" on payout_operator_status for select using (true);
revoke insert, update, delete on payout_operator_status from anon, authenticated;
revoke select on payout_operator_status from anon, authenticated;
grant select (code, pays, disponible, montant_min, montant_max, updated_at) on payout_operator_status to anon, authenticated;

create or replace function public.request_withdrawal(p_montant integer, p_operateur text, p_numero text, p_pays text)
returns uuid language plpgsql security definer set search_path to 'public' as $function$
declare w record; v_id uuid; v_min int; op record;
begin
  if my_role() is distinct from 'influenceur' then raise exception 'Accès refusé'; end if;
  if exists (select 1 from profiles where id = auth.uid() and suspendu) then raise exception 'Compte suspendu'; end if;
  select retrait_min into v_min from app_settings where id = 1;
  if p_montant < v_min then raise exception 'Le retrait minimum est de % FCFA', v_min; end if;
  if coalesce(trim(p_numero), '') = '' then raise exception 'Numéro obligatoire'; end if;
  if split_part(coalesce(p_operateur, ''), '_', 1) <> coalesce(p_pays, '') then raise exception 'Opérateur invalide pour ce pays'; end if;
  -- Opérateur indisponible (état vérifié auprès d'AfriPay il y a moins de 30 min)
  select * into op from payout_operator_status where code = p_operateur;
  if found and op.updated_at > now() - interval '30 minutes' then
    if not op.disponible then raise exception 'Cet opérateur est indisponible pour le moment. Choisissez-en un autre.'; end if;
    if op.montant_min is not null and p_montant < op.montant_min then raise exception 'Minimum % FCFA pour cet opérateur', op.montant_min; end if;
    if op.montant_max is not null and p_montant > op.montant_max then raise exception 'Maximum % FCFA pour cet opérateur', op.montant_max; end if;
  end if;
  select * into w from wallets where user_id = auth.uid() for update;
  if w.solde_disponible < p_montant then raise exception 'Solde disponible insuffisant'; end if;
  update wallets set solde_disponible = solde_disponible - p_montant where user_id = auth.uid();
  insert into withdrawals (user_id, montant, operateur, numero, pays)
  values (auth.uid(), p_montant, p_operateur, p_numero, p_pays) returning id into v_id;
  insert into wallet_transactions (user_id, withdrawal_id, type, montant, libelle)
  values (auth.uid(), v_id, 'retrait', -p_montant, 'Retrait vers ' || p_numero);
  return v_id;
end $function$;
