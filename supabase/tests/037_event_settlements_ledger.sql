begin;
select plan(15);

-- Luis debe 100 a Ana y Ana debe 40 a Sofía: la app sugiere Luis→Ana 60 y
-- Luis→Sofía 40. Ninguna coincide con las cuotas directas.
insert into public.events (id, group_id, title, starts_at, ends_at, status, created_by)
values ('90000000-0000-0000-0000-000000000051', '10000000-0000-0000-0000-000000000001',
  'Transferencias', now() + interval '1 day', now() + interval '2 days',
  'published', '00000000-0000-0000-0000-000000000001');
insert into public.expenses (id, group_id, event_id, description, amount, paid_by, created_by) values
  ('90000000-0000-0000-0000-000000000052', '10000000-0000-0000-0000-000000000001',
   '90000000-0000-0000-0000-000000000051', 'Casa', 100,
   '00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000001'),
  ('90000000-0000-0000-0000-000000000053', '10000000-0000-0000-0000-000000000001',
   '90000000-0000-0000-0000-000000000051', 'Comida', 40,
   '00000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000003');
insert into public.expense_splits (group_id, expense_id, user_id, share_amount) values
  ('10000000-0000-0000-0000-000000000001', '90000000-0000-0000-0000-000000000052',
   '00000000-0000-0000-0000-000000000002', 100),
  ('10000000-0000-0000-0000-000000000001', '90000000-0000-0000-0000-000000000053',
   '00000000-0000-0000-0000-000000000001', 40);

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000002","role":"authenticated"}', true);
select set_config('test.balance', public.get_dashboard_balance()::text, true);

select results_eq(
  $$select debtor, creditor, amount from public.get_event_debts('90000000-0000-0000-0000-000000000051') order by amount$$,
  $$values
    ('00000000-0000-0000-0000-000000000002'::uuid, '00000000-0000-0000-0000-000000000003'::uuid, 40::numeric),
    ('00000000-0000-0000-0000-000000000002'::uuid, '00000000-0000-0000-0000-000000000001'::uuid, 60::numeric)$$,
  'the suggestion nets the chain');
select throws_ok($$select public.settle_event_debt('90000000-0000-0000-0000-000000000051',
  '00000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000001', 100)$$,
  '22023', null, 'a stale amount is rejected');
select lives_ok($$select public.settle_event_debt('90000000-0000-0000-0000-000000000051',
  '00000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000001', 60)$$,
  'the debtor records a partial transfer');
select results_eq(
  $$select user_id, net_amount from public.get_event_balances('90000000-0000-0000-0000-000000000051') order by 1$$,
  $$values
    ('00000000-0000-0000-0000-000000000001'::uuid, 0::numeric),
    ('00000000-0000-0000-0000-000000000002'::uuid, -40::numeric),
    ('00000000-0000-0000-0000-000000000003'::uuid, 40::numeric)$$,
  'only the paid amount leaves the balances');
select is((select count(*) from public.expense_splits s join public.expenses e on e.id = s.expense_id
  where e.event_id = '90000000-0000-0000-0000-000000000051' and s.settled), 0::bigint,
  'no other share is forgiven');
select is(public.get_dashboard_balance() - current_setting('test.balance')::numeric, 60::numeric,
  'the home balance includes the transfer');
select throws_ok($$select public.settle_event_debt('90000000-0000-0000-0000-000000000051',
  '00000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000001', 60)$$,
  '22023', null, 'the same transfer cannot be recorded twice');
select lives_ok($$select public.settle_event_debt('90000000-0000-0000-0000-000000000051',
  '00000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000003', 40)$$,
  'the last transfer is recorded');
select is_empty($$select * from public.get_event_debts('90000000-0000-0000-0000-000000000051')$$,
  'everyone is even');

-- La tabla solo se escribe mediante la RPC.
select throws_ok($$insert into public.event_settlements (group_id, event_id, debtor, creditor, amount)
  values ('10000000-0000-0000-0000-000000000001', '90000000-0000-0000-0000-000000000051',
    '00000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000001', 5)$$,
  '42501', null, 'members cannot insert transfers');
select throws_ok($$delete from public.event_settlements$$, '42501', null, 'members cannot delete transfers');

-- Si se borra un gasto ya pagado, quien cobró debe devolverlo.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000001","role":"authenticated"}', true);
delete from public.expenses where id = '90000000-0000-0000-0000-000000000052';
select is((select sum(net_amount) from public.get_event_balances('90000000-0000-0000-0000-000000000051')),
  0::numeric, 'balances still add up to zero');
select is((select net_amount from public.get_event_balances('90000000-0000-0000-0000-000000000051')
  where user_id = '00000000-0000-0000-0000-000000000002'), 100::numeric, 'the payer is owed the money back');

-- Aislamiento: fuera del grupo no se ve ni se paga nada.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000099","role":"authenticated"}', true);
select is_empty($$select id from public.event_settlements$$, 'outsiders see no transfers');
select throws_ok($$select public.settle_event_debt('90000000-0000-0000-0000-000000000051',
  '00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000002')$$,
  '42501', 'not authorized', 'outsiders cannot settle');

select * from finish();
rollback;
