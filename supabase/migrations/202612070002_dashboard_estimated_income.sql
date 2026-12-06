-- Forecast by booking/order creation date and manual income by transaction date.
create or replace function public.admin_dashboard_summary(p_start date default null, p_end date default null)
returns jsonb
language plpgsql
stable
security definer
set search_path=public,pg_temp
as $$
declare result jsonb;
begin
  if not public.is_admin(auth.uid()) then raise exception 'FORBIDDEN'; end if;

  select jsonb_build_object(
    'members', (select count(*) from public.profiles where role='member'),
    'bookings', (select count(*) from public.bookings),
    'new_bookings', (select count(*) from public.bookings where status='PENDING_ADMIN'),
    'awaiting_payment', (select count(*) from public.bookings where status='AWAITING_PAYMENT'),
    'payment_review', (select count(*) from public.bookings where status='PAYMENT_REVIEW'),
    'confirmed', (select count(*) from public.bookings where status='CONFIRMED'),
    'today_classes', (select count(*) from public.class_dates where class_date=(now() at time zone 'Asia/Jakarta')::date),
    'period_course_income', coalesce((select sum(amount_received) from public.payments where status='VERIFIED' and (p_start is null or (paid_at at time zone 'Asia/Jakarta')::date >= p_start) and (p_end is null or (paid_at at time zone 'Asia/Jakarta')::date <= p_end)),0),
    'period_manual_income', coalesce((select sum(amount) from public.cash_transactions where transaction_type='INCOME' and (p_start is null or transaction_date >= p_start) and (p_end is null or transaction_date <= p_end)),0),
    'period_expense', coalesce((select sum(amount) from public.cash_transactions where transaction_type='EXPENSE' and (p_start is null or transaction_date >= p_start) and (p_end is null or transaction_date <= p_end)),0),
    'period_estimated_income',
      coalesce((
        select sum(case
          when b.status in ('CANCELLED', 'EXPIRED') then
            case when p.status = 'VERIFIED' then p.amount_received else 0 end
          when p.status = 'VERIFIED' then greatest(p.amount_due, p.amount_received)
          else coalesce(p.amount_due, b.price_snapshot)
        end)
        from public.bookings b
        left join public.payments p on p.booking_id = b.id
        where (p_start is null or b.created_at >= p_start::timestamp at time zone 'Asia/Jakarta')
          and (p_end is null or b.created_at < (p_end + 1)::timestamp at time zone 'Asia/Jakarta')
      ), 0)
      + coalesce((
        select sum(o.amount)
        from public.sewing_orders o
        where (o.deleted_at is null or o.status = 'SELESAI')
          and (p_start is null or o.created_at >= p_start::timestamp at time zone 'Asia/Jakarta')
          and (p_end is null or o.created_at < (p_end + 1)::timestamp at time zone 'Asia/Jakarta')
      ), 0)
      + coalesce((
        select sum(t.amount)
        from public.cash_transactions t
        where t.transaction_type = 'INCOME' and t.sewing_order_id is null
          and (p_start is null or t.transaction_date >= p_start)
          and (p_end is null or t.transaction_date <= p_end)
      ), 0),
    'current_balance',
      coalesce((select sum(amount_received) from public.payments where status='VERIFIED'),0)
      + coalesce((select sum(amount) from public.cash_transactions where transaction_type='INCOME'),0)
      - coalesce((select sum(amount) from public.cash_transactions where transaction_type='EXPENSE'),0)
  ) into result;
  return result;
end;
$$;

revoke all on function public.admin_dashboard_summary(date,date) from public;
grant execute on function public.admin_dashboard_summary(date,date) to authenticated;
