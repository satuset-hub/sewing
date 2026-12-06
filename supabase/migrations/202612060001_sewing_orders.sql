create table public.sewing_customers (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) between 2 and 100),
  phone text check (phone ~ '^62[0-9]{8,13}$'),
  unique (name, phone)
);
create index sewing_customers_name_idx on public.sewing_customers(name);

create table public.sewing_orders (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.sewing_customers(id),
  estimated_date date not null,
  description text not null check (char_length(trim(description)) between 2 and 1000),
  amount numeric(12,2) not null check (amount > 0),
  measurements jsonb not null default '{}' check (jsonb_typeof(measurements) = 'object'),
  status text not null default 'HOLD' check (status in ('HOLD', 'PROSES', 'SELESAI')),
  created_by uuid not null default auth.uid() references public.profiles(id),
  created_at timestamptz not null default now()
);

alter table public.sewing_customers enable row level security;
alter table public.sewing_orders enable row level security;
create policy "sewing customers admin" on public.sewing_customers for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy "sewing orders admin" on public.sewing_orders for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
grant select, insert, update on public.sewing_customers, public.sewing_orders to authenticated;

alter table public.cash_transactions add column sewing_order_id uuid unique references public.sewing_orders(id) on delete restrict;
create policy "sewing cash protected on insert" on public.cash_transactions as restrictive for insert to authenticated
  with check (sewing_order_id is null);
create policy "sewing cash protected on update" on public.cash_transactions as restrictive for update to authenticated
  using (sewing_order_id is null) with check (sewing_order_id is null);
create policy "sewing cash protected on delete" on public.cash_transactions as restrictive for delete to authenticated
  using (sewing_order_id is null);

create function public.sync_sewing_order_cash() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if new.status = 'SELESAI' then
    insert into public.cash_transactions
      (transaction_type, transaction_date, amount, category, description, created_by, sewing_order_id)
    select 'INCOME', (now() at time zone 'Asia/Jakarta')::date, new.amount, 'Jasa jahit',
      left(c.name || ' · ' || new.description, 200), new.created_by, new.id
    from public.sewing_customers c where c.id = new.customer_id
    on conflict (sewing_order_id) do update set amount = excluded.amount, description = excluded.description;
  else
    delete from public.cash_transactions where sewing_order_id = new.id;
  end if;
  return new;
end;
$$;
revoke all on function public.sync_sewing_order_cash() from public;
create trigger sewing_order_cash after insert or update on public.sewing_orders
  for each row execute function public.sync_sewing_order_cash();

create function public.create_sewing_order(
  p_customer_id uuid, p_name text, p_phone text, p_estimated_date date,
  p_description text, p_amount numeric, p_measurements jsonb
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
  insert into public.sewing_orders (customer_id, estimated_date, description, amount, measurements)
    values (customer, p_estimated_date, p_description, p_amount, p_measurements);
end;
$$;
revoke all on function public.create_sewing_order(uuid,text,text,date,text,numeric,jsonb) from public;
grant execute on function public.create_sewing_order(uuid,text,text,date,text,numeric,jsonb) to authenticated;
