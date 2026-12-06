create function public.delete_unpaid_registration(p_id uuid)
returns text language plpgsql security definer set search_path = public, pg_temp as $$
declare
  booking_status public.booking_status;
  payment public.payments%rowtype;
begin
  if not public.is_admin(auth.uid()) then raise exception 'FORBIDDEN'; end if;

  select status into booking_status from public.bookings where id = p_id for update;
  if not found then return 'NOT_FOUND'; end if;

  select * into payment from public.payments where booking_id = p_id for update;
  if booking_status in ('CONFIRMED', 'COMPLETED', 'PAYMENT_REVIEW')
    or payment.status in ('VERIFIED', 'REPORTED_PAID')
    or payment.amount_received > 0
    or exists (
      select 1 from public.booking_status_history
      where booking_id = p_id and new_status in ('CONFIRMED', 'COMPLETED', 'PAYMENT_REVIEW')
    )
    or exists (select 1 from public.attendance where booking_id = p_id) then
    return 'HAS_HISTORY';
  end if;

  delete from public.payments where booking_id = p_id;
  delete from public.bookings where id = p_id;
  return 'OK';
end;
$$;

revoke all on function public.delete_unpaid_registration(uuid) from public;
grant execute on function public.delete_unpaid_registration(uuid) to authenticated;
