alter table public.sewing_orders
  add column deposit numeric(12,2) not null default 0
  check (deposit >= 0 and deposit <= amount);

alter table public.cash_transactions add column sewing_payment_kind text;
update public.cash_transactions set sewing_payment_kind = 'PELUNASAN' where sewing_order_id is not null;
alter table public.cash_transactions
  drop constraint cash_transactions_sewing_order_id_key,
  add unique (sewing_order_id, sewing_payment_kind),
  add constraint cash_transactions_sewing_payment_kind_check check (
    (sewing_order_id is null and sewing_payment_kind is null)
    or (sewing_order_id is not null and sewing_payment_kind is not null and sewing_payment_kind in ('DP', 'PELUNASAN'))
  );

create or replace function public.sync_sewing_order_cash() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  remaining numeric := case when new.status = 'SELESAI' then new.amount - new.deposit else 0 end;
begin
  insert into public.cash_transactions
    (transaction_type, transaction_date, amount, category, description, created_by, sewing_order_id, sewing_payment_kind)
  select 'INCOME', (now() at time zone 'Asia/Jakarta')::date, payment.amount, 'Jasa jahit',
    left(payment.kind || ' · ' || c.name || ' · ' || new.description, 200), new.created_by, new.id, payment.kind
  from public.sewing_customers c
  cross join (values ('DP', new.deposit), ('PELUNASAN', remaining)) as payment(kind, amount)
  where c.id = new.customer_id and payment.amount > 0
  on conflict (sewing_order_id, sewing_payment_kind) do update
    set amount = excluded.amount, description = excluded.description;

  delete from public.cash_transactions
  where sewing_order_id = new.id
    and ((sewing_payment_kind = 'DP' and new.deposit = 0)
      or (sewing_payment_kind = 'PELUNASAN' and remaining = 0));
  return new;
end;
$$;

create function public.create_sewing_order(
  p_customer_id uuid, p_name text, p_phone text, p_estimated_date date,
  p_description text, p_amount numeric, p_measurements jsonb, p_sketch jsonb, p_deposit numeric
) returns void
language plpgsql security invoker set search_path = public, pg_temp as $$
declare customer uuid := p_customer_id;
begin
  if not public.is_admin() then raise exception 'FORBIDDEN'; end if;
  if customer is null then
    perform pg_advisory_xact_lock(hashtextextended(lower(trim(p_name)), 0));
    select id into customer from public.sewing_customers
      where lower(name) = lower(trim(p_name)) and phone is not distinct from p_phone;
    if customer is null then
      insert into public.sewing_customers (name, phone) values (trim(p_name), p_phone) returning id into customer;
    end if;
  elsif p_phone is not null then
    update public.sewing_customers set phone = p_phone where id = customer and phone is null;
  end if;
  insert into public.sewing_orders (customer_id, estimated_date, description, amount, measurements, sketch, deposit)
    values (customer, p_estimated_date, p_description, p_amount, p_measurements, p_sketch, p_deposit);
end;
$$;
revoke all on function public.create_sewing_order(uuid,text,text,date,text,numeric,jsonb,jsonb,numeric) from public;
grant execute on function public.create_sewing_order(uuid,text,text,date,text,numeric,jsonb,jsonb,numeric) to authenticated;

create function public.update_sewing_order(
  p_order_id uuid, p_customer_id uuid, p_name text, p_phone text,
  p_estimated_date date, p_description text, p_amount numeric, p_measurements jsonb, p_sketch jsonb, p_deposit numeric
) returns void
language plpgsql security invoker set search_path = public, pg_temp as $$
declare customer uuid := p_customer_id;
begin
  if not public.is_admin() then raise exception 'FORBIDDEN'; end if;

  if customer is null then
    perform pg_advisory_xact_lock(hashtextextended(lower(trim(p_name)), 0));
    select id into customer from public.sewing_customers
      where lower(name) = lower(trim(p_name)) and phone is not distinct from p_phone
      order by id limit 1;
    if customer is null then
      insert into public.sewing_customers (name, phone) values (trim(p_name), p_phone)
        returning id into customer;
    end if;
  elsif p_phone is not null then
    update public.sewing_customers set phone = p_phone where id = customer and phone is null;
  end if;

  update public.sewing_orders
  set customer_id = customer, estimated_date = p_estimated_date, description = p_description,
      amount = p_amount, measurements = p_measurements, sketch = p_sketch, deposit = p_deposit
  where id = p_order_id;
  if not found then raise exception 'ORDER_NOT_FOUND'; end if;
end;
$$;

revoke all on function public.update_sewing_order(uuid,uuid,text,text,date,text,numeric,jsonb,jsonb,numeric) from public;
grant execute on function public.update_sewing_order(uuid,uuid,text,text,date,text,numeric,jsonb,jsonb,numeric) to authenticated;
