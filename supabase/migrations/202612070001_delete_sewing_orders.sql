alter table public.sewing_orders add column deleted_at timestamptz;

-- Keep completed orders as references for their cash entries.
create policy "deleted sewing orders hidden" on public.sewing_orders
  as restrictive for select to authenticated using (deleted_at is null);
create policy "new sewing orders visible" on public.sewing_orders
  as restrictive for insert to authenticated with check (deleted_at is null);
create policy "deleted sewing orders protected" on public.sewing_orders
  as restrictive for update to authenticated
  using (deleted_at is null) with check (deleted_at is null);

-- Removing a completed order from the list must not rewrite its cash entries.
drop trigger sewing_order_cash on public.sewing_orders;
create trigger sewing_order_cash
  after insert or update of status, amount, deposit, description, customer_id on public.sewing_orders
  for each row execute function public.sync_sewing_order_cash();

create function public.delete_sewing_order(p_order_id uuid, p_expected_status text)
returns text
language plpgsql security definer set search_path = public, pg_temp as $$
declare order_status text;
begin
  if not public.is_admin(auth.uid()) then raise exception 'FORBIDDEN'; end if;
  select status into order_status from public.sewing_orders
    where id = p_order_id and deleted_at is null for update;
  if not found then return 'NOT_FOUND'; end if;
  if order_status is distinct from p_expected_status then return 'STATUS_CHANGED'; end if;

  if order_status = 'SELESAI' then
    update public.sewing_orders set deleted_at = now() where id = p_order_id;
  else
    delete from public.cash_transactions where sewing_order_id = p_order_id;
    delete from public.sewing_orders where id = p_order_id;
  end if;
  return 'OK';
end;
$$;

revoke all on function public.delete_sewing_order(uuid,text) from public;
grant execute on function public.delete_sewing_order(uuid,text) to authenticated;
