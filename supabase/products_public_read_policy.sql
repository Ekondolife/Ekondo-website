-- Allow visitors to browse the public product catalogue with the anon key.
-- This does not grant product writes or access to any other table.
alter table public.products enable row level security;

do $$
begin
  if not exists (
    select 1
    from pg_policies
    where schemaname = 'public'
      and tablename = 'products'
      and policyname = 'Public can read products'
  ) then
    create policy "Public can read products"
      on public.products
      for select
      to anon, authenticated
      using (true);
  end if;
end
$$;

-- Rollback:
-- drop policy if exists "Public can read products" on public.products;
