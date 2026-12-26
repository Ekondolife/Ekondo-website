-- Run after the events and orders schema migrations.
-- A ticket order can be checked in once. The row lock makes simultaneous scans safe.
alter table public.orders
  add column if not exists event_checked_in_at timestamptz,
  add column if not exists event_checked_in_by text;

create or replace function public.check_in_event_ticket_order(
  p_event_id bigint,
  p_order_id bigint,
  p_checked_in_by text
)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_event public.events%rowtype;
  v_order public.orders%rowtype;
  v_product_ids bigint[];
  v_matches boolean;
begin
  select * into v_event from public.events where id = p_event_id;
  if not found then return 'not_found'; end if;

  select * into v_order from public.orders where id = p_order_id for update;
  if not found then return 'not_found'; end if;

  if v_order.status not in ('completed', 'paid') then return 'unpaid'; end if;
  if v_order.event_checked_in_at is not null then return 'already_checked_in'; end if;

  v_product_ids := array_remove(array_prepend(v_event.ticket_product_id, coalesce(v_event.legacy_ticket_product_ids, '{}')), null);
  select exists (
    select 1
    from jsonb_array_elements(coalesce(v_order.items, '[]'::jsonb)) line
    where (line ->> 'id') ~ '^[0-9]+$'
      and (line ->> 'id')::bigint = any(v_product_ids)
  ) or v_order.product_id = any(v_product_ids)
  into v_matches;
  if not coalesce(v_matches, false) then return 'not_event_order'; end if;

  update public.orders
  set event_checked_in_at = now(), event_checked_in_by = p_checked_in_by
  where id = p_order_id;
  return 'checked_in';
end;
$$;

revoke all on function public.check_in_event_ticket_order(bigint, bigint, text) from public, anon, authenticated;
grant execute on function public.check_in_event_ticket_order(bigint, bigint, text) to service_role;
