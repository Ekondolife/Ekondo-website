-- Event tickets remain rows in public.products so the existing cart, orders,
-- and Paystack flow continue to price them from the database. They are marked
-- digital so retail product listings can exclude them.
alter table public.products
  add column if not exists is_digital boolean not null default false;

-- Preserve existing ticket products already categorized as events.
update public.products
set is_digital = true
where lower(trim(category::text)) in ('event', 'events', 'ticket', 'tickets', 'experience', 'experiences');

-- Explicitly distinguish a single dated event from a recurring experience.
alter table public.events
  add column if not exists schedule_type text,
  add column if not exists legacy_ticket_product_ids bigint[] not null default '{}';

update public.events
set schedule_type = case
  when nullif(trim(recurrence_text), '') is not null then 'recurring'
  else 'one_time'
end
where schedule_type is null;

alter table public.events
  alter column schedule_type set default 'one_time',
  alter column schedule_type set not null,
  drop constraint if exists events_schedule_type_valid;

alter table public.events
  add constraint events_schedule_type_valid check (
    (schedule_type = 'one_time' and starts_at is not null and nullif(trim(recurrence_text), '') is null)
    or
    (schedule_type = 'recurring' and nullif(trim(recurrence_text), '') is not null)
  );

-- Replace the older general schedule check with the stricter mode-aware rule.
alter table public.events drop constraint if exists events_need_schedule;

-- Repair existing event rows that were accidentally linked to a plant/product.
-- Keep the previous product ids so historical paid ticket orders remain visible
-- in the event attendee export after the event gets its own digital ticket.
do $$
declare
  product_sequence text;
  max_product_id bigint;
begin
  lock table public.products in access exclusive mode;
  product_sequence := pg_get_serial_sequence('public.products', 'id');
  if product_sequence is null then
    raise exception 'Could not find the id sequence for public.products';
  end if;
  select coalesce(max(id), 0) into max_product_id from public.products;
  if max_product_id = 0 then
    perform setval(product_sequence::regclass, 1, false);
  else
    perform setval(product_sequence::regclass, max_product_id, true);
  end if;
end;
$$;

do $$
declare
  event_row record;
  new_ticket_product_id bigint;
begin
  for event_row in
    select e.id, e.ticket_product_id, e.title, e.short_description,
      e.cover_image, e.ticket_price, e.legacy_ticket_product_ids
    from public.events e
    join public.products p on p.id = e.ticket_product_id
    where not p.is_digital
    order by e.id
    for update of e
  loop
    insert into public.products(name, description, price, image, category, is_digital)
    values (
      event_row.title || ' — Ticket',
      coalesce(event_row.short_description, ''),
      event_row.ticket_price,
      coalesce(event_row.cover_image, '/images/ekondo event.jpg'),
      'Events',
      true
    )
    returning id into new_ticket_product_id;

    update public.events
    set ticket_product_id = new_ticket_product_id,
      legacy_ticket_product_ids = (
        select array_agg(distinct old_id order by old_id)
        from unnest(coalesce(event_row.legacy_ticket_product_ids, '{}'::bigint[]) || event_row.ticket_product_id) as old_id
      ),
      updated_at = now()
    where id = event_row.id;
  end loop;
end;
$$;
