-- Registra las transferencias sugeridas (RF-703) que no equivalen a cuotas
-- directas entre dos personas. Antes se rechazaban: la app las mostraba, pero
-- nadie podía marcarlas como pagadas.
create table public.event_settlements (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null,
  event_id uuid not null,
  -- Una cuenta solo se borra de verdad si no tiene gastos ni cuotas; en ese
  -- caso sus transferencias ya no tienen contraparte y se van con ella.
  debtor uuid not null references public.profiles (id) on delete cascade,
  creditor uuid not null references public.profiles (id) on delete cascade,
  amount numeric(12, 2) not null check (amount > 0),
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  check (debtor <> creditor),
  foreign key (event_id, group_id) references public.events (id, group_id) on delete cascade
);
create index event_settlements_event_idx on public.event_settlements (event_id, group_id);
create index event_settlements_debtor_idx on public.event_settlements (debtor);
create index event_settlements_creditor_idx on public.event_settlements (creditor);
create index event_settlements_created_by_idx on public.event_settlements (created_by);

alter table public.event_settlements enable row level security;
alter table public.event_settlements force row level security;
create policy event_settlements_select on public.event_settlements for select to authenticated
  using ((select private.is_group_member(group_id)));

-- Solo settle_event_debt escribe aquí.
revoke all on public.event_settlements from anon, authenticated;
grant select on public.event_settlements to authenticated;

-- Saldo pendiente por persona: cuotas sin saldar más transferencias (suma cero).
create or replace function public.get_event_balances(p_event_id uuid)
returns table (user_id uuid, net_amount numeric)
language sql stable security invoker set search_path = '' as $$
  with moves as (
    select e.paid_by as plus, s.user_id as minus, s.share_amount as amount
    from public.expenses e
    join public.expense_splits s on s.expense_id = e.id
    where e.event_id = p_event_id and not s.settled and s.user_id <> e.paid_by
    union all
    select t.debtor, t.creditor, t.amount
    from public.event_settlements t where t.event_id = p_event_id
  ), entries as (
    select plus as user_id, amount from moves
    union all
    select minus, -amount from moves
  )
  select n.user_id, sum(n.amount) from entries n group by n.user_id;
$$;

-- Salda una transferencia sugerida. Si coincide con las cuotas directas de la
-- pareja, las marca; si no, registra la transferencia y no toca cuotas ajenas.
create or replace function public.settle_event_debt(
  p_event_id uuid, p_debtor uuid, p_creditor uuid, p_amount numeric default null
)
returns integer
language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := (select auth.uid());
  v_group uuid;
  v_suggested numeric;
  v_direct numeric;
  v_count integer;
begin
  if v_user is null then
    raise exception 'not authenticated' using errcode = '42501';
  end if;
  -- El bloqueo de la salida serializa los pagos simultáneos.
  select group_id into v_group from public.events where id = p_event_id for update;
  if not found or not private.is_group_member(v_group)
    or (v_user is distinct from p_debtor and v_user is distinct from p_creditor
        and not private.is_group_admin(v_group)) then
    raise exception 'not authorized' using errcode = '42501';
  end if;

  perform 1 from public.expense_splits s
  join public.expenses e on e.id = s.expense_id
  where e.event_id = p_event_id
  order by e.id, s.id for update of e, s;

  select d.amount into v_suggested
  from public.get_event_debts(p_event_id) d
  where d.debtor = p_debtor and d.creditor = p_creditor;
  if v_suggested is null or (p_amount is not null and p_amount <> v_suggested) then
    raise exception 'settlement amount does not match current debt' using errcode = '22023';
  end if;

  select coalesce(sum(case when s.user_id = p_debtor then s.share_amount else -s.share_amount end), 0)
    into v_direct
  from public.expense_splits s
  join public.expenses e on e.id = s.expense_id
  where e.event_id = p_event_id and not s.settled
    and ((s.user_id = p_debtor and e.paid_by = p_creditor)
      or (s.user_id = p_creditor and e.paid_by = p_debtor));

  if v_direct <> v_suggested then
    insert into public.event_settlements (group_id, event_id, debtor, creditor, amount, created_by)
    values (v_group, p_event_id, p_debtor, p_creditor, v_suggested, v_user);
    return 1;
  end if;

  update public.expense_splits s set settled = true, settled_at = now()
  from public.expenses e
  where e.id = s.expense_id and e.event_id = p_event_id and not s.settled
    and ((s.user_id = p_debtor and e.paid_by = p_creditor)
      or (s.user_id = p_creditor and e.paid_by = p_debtor));
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

-- El inicio suma también las transferencias propias.
create or replace function public.get_dashboard_balance()
returns numeric language sql stable security invoker set search_path = '' as $$
  select coalesce((
    select sum(case when s.user_id = (select auth.uid()) then -s.share_amount else s.share_amount end)
    from public.expense_splits s
    join public.expenses e on e.id = s.expense_id
    where not s.settled and s.user_id <> e.paid_by
      and ((select auth.uid()) = e.paid_by or (select auth.uid()) = s.user_id)
  ), 0) + coalesce((
    select sum(case when t.debtor = (select auth.uid()) then t.amount else -t.amount end)
    from public.event_settlements t
    where (select auth.uid()) in (t.debtor, t.creditor)
  ), 0);
$$;

create or replace function public.get_dashboard_debts()
returns table (event_id uuid, group_id uuid, title text, amount numeric, creditors uuid[])
language sql stable security invoker set search_path = '' as $$
  with candidates as (
    select e.event_id
    from public.expense_splits s join public.expenses e on e.id = s.expense_id
    where s.user_id = (select auth.uid()) and not s.settled and s.user_id <> e.paid_by
    union
    -- Quien cobró de más (p. ej. se borró un gasto) también puede deber.
    select t.event_id from public.event_settlements t where t.creditor = (select auth.uid())
  )
  select e.id, e.group_id, e.title, d.amount, d.creditors
  from candidates c join public.events e on e.id = c.event_id
  cross join lateral (
    select sum(amount) as amount, array_agg(creditor order by creditor) as creditors
    from public.get_event_debts(e.id) where debtor = (select auth.uid())
  ) d
  where d.amount is not null
  order by e.starts_at desc, e.id desc
  limit 4;
$$;
