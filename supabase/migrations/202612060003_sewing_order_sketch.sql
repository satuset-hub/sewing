alter table public.sewing_orders add column sketch jsonb not null default '{}'::jsonb
  check (jsonb_typeof(sketch) = 'object' and octet_length(sketch::text) <= 400000);

create function public.create_sewing_order(
  p_customer_id uuid, p_name text, p_phone text, p_estimated_date date,
  p_description text, p_amount numeric, p_measurements jsonb, p_sketch jsonb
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
  insert into public.sewing_orders (customer_id, estimated_date, description, amount, measurements, sketch)
    values (customer, p_estimated_date, p_description, p_amount, p_measurements, p_sketch);
end;
$$;
revoke all on function public.create_sewing_order(uuid,text,text,date,text,numeric,jsonb,jsonb) from public;
grant execute on function public.create_sewing_order(uuid,text,text,date,text,numeric,jsonb,jsonb) to authenticated;

create function public.update_sewing_order(
  p_order_id uuid, p_customer_id uuid, p_name text, p_phone text,
  p_estimated_date date, p_description text, p_amount numeric, p_measurements jsonb, p_sketch jsonb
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
      amount = p_amount, measurements = p_measurements, sketch = p_sketch
  where id = p_order_id;
  if not found then raise exception 'ORDER_NOT_FOUND'; end if;
end;
$$;

revoke all on function public.update_sewing_order(uuid,uuid,text,text,date,text,numeric,jsonb,jsonb) from public;
grant execute on function public.update_sewing_order(uuid,uuid,text,text,date,text,numeric,jsonb,jsonb) to authenticated;
