-- Run after the existing commerce/events schema migration.
-- Auth users are managed by Supabase Auth. Admin access is granted only by
-- public.admin_users; profiles.user_type is descriptive and never authorizes.
alter table public.orders
  add column if not exists customer_email text,
  add column if not exists customer_name text,
  add column if not exists customer_phone text;

create table if not exists public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text,
  full_name text not null default '',
  phone text not null default '',
  user_type text not null default 'customer' check (user_type in ('customer', 'admin')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
drop policy if exists "Users can read own profile" on public.profiles;
create policy "Users can read own profile" on public.profiles
  for select to authenticated using (user_id = (select auth.uid()));

create or replace function public.handle_new_auth_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles(user_id, email, full_name, phone)
  values (new.id, new.email, coalesce(new.raw_user_meta_data ->> 'full_name', ''), coalesce(new.raw_user_meta_data ->> 'phone', ''))
  on conflict (user_id) do update set email = excluded.email;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created_profile on auth.users;
create trigger on_auth_user_created_profile after insert on auth.users
  for each row execute function public.handle_new_auth_user();

-- Keep profile data in sync when a user edits their own display details.
create or replace function public.sync_auth_user_profile()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update public.profiles set email = new.email,
    full_name = coalesce(new.raw_user_meta_data ->> 'full_name', full_name),
    phone = coalesce(new.raw_user_meta_data ->> 'phone', phone),
    updated_at = now()
  where user_id = new.id;
  return new;
end;
$$;
drop trigger if exists on_auth_user_updated_profile on auth.users;
create trigger on_auth_user_updated_profile after update of email, raw_user_meta_data on auth.users
  for each row execute function public.sync_auth_user_profile();

-- Give existing Supabase Auth accounts a profile row too.
insert into public.profiles(user_id, email, full_name, phone)
select id, email, coalesce(raw_user_meta_data ->> 'full_name', ''), coalesce(raw_user_meta_data ->> 'phone', '')
from auth.users on conflict (user_id) do nothing;

-- RLS is the authorization boundary for public listings and admin writes.
alter table public.events enable row level security;
alter table public.admin_users enable row level security;
drop policy if exists "Public can read active events" on public.events;
create policy "Public can read active events" on public.events
  for select to anon, authenticated using (status = 'active');
drop policy if exists "Admins manage events" on public.events;
create policy "Admins manage events" on public.events
  for all to authenticated
  using (exists (select 1 from public.admin_users a where a.user_id = (select auth.uid())))
  with check (exists (select 1 from public.admin_users a where a.user_id = (select auth.uid())));
drop policy if exists "Users can see own admin membership" on public.admin_users;
create policy "Users can see own admin membership" on public.admin_users
  for select to authenticated using (user_id = (select auth.uid()));

grant select on public.events to anon, authenticated;
grant insert, update, delete on public.events to authenticated;
grant select on public.admin_users, public.profiles to authenticated;

insert into storage.buckets (id, name, public)
values ('event-images', 'event-images', true)
on conflict (id) do nothing;
drop policy if exists "Public can read event images" on storage.objects;
create policy "Public can read event images" on storage.objects
  for select to anon, authenticated using (bucket_id = 'event-images');
drop policy if exists "Admins upload event images" on storage.objects;
create policy "Admins upload event images" on storage.objects
  for insert to authenticated with check (
    bucket_id = 'event-images' and exists (
      select 1 from public.admin_users a where a.user_id = (select auth.uid())
    )
  );
drop policy if exists "Admins update event images" on storage.objects;
create policy "Admins update event images" on storage.objects
  for update to authenticated using (
    bucket_id = 'event-images' and exists (select 1 from public.admin_users a where a.user_id = (select auth.uid()))
  ) with check (
    bucket_id = 'event-images' and exists (select 1 from public.admin_users a where a.user_id = (select auth.uid()))
  );

-- Keep these rows as drafts if there is no matching ticket product yet; link an
-- existing ticket product in /admin/events before publishing each event.
with seed(title, slug, short_description, long_description, starts_at, ends_at, recurrence_text, venue, city, cover_image, ticket_price, ticket_capacity, featured) as (
  values
    ('Potheads', 'potheads', 'A hands-on pot painting and plant session.', 'Paint a pot, plant something meaningful, and spend a creative afternoon with the Ekondo community.', '2026-12-12 12:00:00+01'::timestamptz, '2026-12-12 16:00:00+01'::timestamptz, null::text, 'Ekondo Park', 'Abuja', '/images/ekondo event.jpg', 15000::numeric, 40::integer, true),
    ('Southside Festival (Calabar)', 'southside-festival-calabar', 'Culture, art, plants and community in Calabar.', 'Southside Festival celebrates art, nature, and self-expression with hands-on workshops, live music, games, and community.', '2026-12-12 10:00:00+01'::timestamptz, '2026-12-19 22:00:00+01'::timestamptz, null::text, 'Festival venue', 'Calabar', '/images/two_girls.webp', 5000::numeric, 500::integer, true),
    ('The Bloom Series', 'the-bloom-series', 'Plant talks, workshops and a mini plant market.', 'A recurring gathering for plant lovers, with conversations, practical workshops, and a mini plant market.', null::timestamptz, null::timestamptz, 'Every Friday', 'Ekondo Park', 'Abuja', '/images/ekondo event.jpg', 15000::numeric, 100::integer, true)
)
insert into public.events(title, slug, short_description, long_description, starts_at, ends_at, recurrence_text, venue, city, cover_image, ticket_price, ticket_capacity, status, featured, ticket_product_id)
select s.title, s.slug, s.short_description, s.long_description, s.starts_at, s.ends_at, s.recurrence_text, s.venue, s.city, s.cover_image, s.ticket_price, s.ticket_capacity,
  case when p.id is null then 'draft' else 'active' end, s.featured, p.id
from seed s
left join lateral (select id from public.products where name ilike '%' || split_part(s.title, ' (', 1) || '%' order by id limit 1) p on true
on conflict (slug) do nothing;

-- Confirm ticket sales under row locks so two paid checkouts cannot oversell
-- the same event. Order creation performs an earlier availability check too.
create or replace function public.confirm_storefront_payment(p_reference text, p_paid_kobo bigint)
returns text language plpgsql security definer set search_path = '' as $$
declare
  v_order public.orders%rowtype;
  v_ticket record;
  v_quantity integer;
begin
  select * into v_order from public.orders where paystack_reference = p_reference for update;
  if not found then return 'not_found'; end if;
  if round(coalesce(v_order.total_price, 0) * 100)::bigint <> p_paid_kobo then return 'mismatch'; end if;
  if v_order.status in ('completed', 'paid') then return 'already_paid'; end if;
  if v_order.status <> 'pending' then return 'not_pending'; end if;

  for v_ticket in
    select e.id, e.status, e.ends_at, e.ticket_capacity, e.tickets_sold
    from public.events e
    where e.ticket_product_id in (
      select (line ->> 'id')::bigint from jsonb_array_elements(coalesce(v_order.items, '[]'::jsonb)) line
    )
    order by e.id for update
  loop
    select coalesce(sum((line ->> 'quantity')::integer), 0)::integer into v_quantity
    from jsonb_array_elements(coalesce(v_order.items, '[]'::jsonb)) line
    where (line ->> 'id')::bigint = (select ticket_product_id from public.events where id = v_ticket.id);
    if v_ticket.status <> 'active' or (v_ticket.ends_at is not null and v_ticket.ends_at < now()) then return 'event_unavailable'; end if;
    if v_ticket.ticket_capacity is not null and v_ticket.tickets_sold + v_quantity > v_ticket.ticket_capacity then return 'event_sold_out'; end if;
  end loop;

  for v_ticket in
    select e.id
    from public.events e
    where e.ticket_product_id in (
      select (line ->> 'id')::bigint from jsonb_array_elements(coalesce(v_order.items, '[]'::jsonb)) line
    )
    order by e.id
  loop
    select coalesce(sum((line ->> 'quantity')::integer), 0)::integer into v_quantity
    from jsonb_array_elements(coalesce(v_order.items, '[]'::jsonb)) line
    where (line ->> 'id')::bigint = (select ticket_product_id from public.events where id = v_ticket.id);
    update public.events set tickets_sold = tickets_sold + v_quantity, updated_at = now() where id = v_ticket.id;
  end loop;

  update public.orders set status = 'completed' where id = v_order.id;
  if v_order.discount_code is not null then
    update public.discount_codes set redemption_count = redemption_count + 1 where code = upper(v_order.discount_code);
  end if;
  return 'confirmed';
end;
$$;
revoke all on function public.confirm_storefront_payment(text, bigint) from public, anon, authenticated;
grant execute on function public.confirm_storefront_payment(text, bigint) to service_role;

-- Set the initial administrator after signing up: replace the email below.
-- insert into public.admin_users(user_id)
-- select id from auth.users where lower(email) = lower('YOUR_ADMIN_EMAIL')
-- on conflict do nothing;
-- update public.profiles p set user_type = 'admin'
-- from auth.users u where p.user_id = u.id and lower(u.email) = lower('YOUR_ADMIN_EMAIL');

-- Rollback:
-- drop trigger if exists on_auth_user_updated_profile on auth.users;
-- drop function if exists public.sync_auth_user_profile();
-- drop trigger if exists on_auth_user_created_profile on auth.users;
-- drop function if exists public.handle_new_auth_user();
-- drop table if exists public.profiles;
-- drop policy if exists "Admins update event images" on storage.objects;
-- drop policy if exists "Admins upload event images" on storage.objects;
-- drop policy if exists "Public can read event images" on storage.objects;
-- (Restore prior event/admin_users policies before dropping these policies.)
