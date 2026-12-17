-- Fixes the storefront/coupon lookup error: products.discount does not exist.
-- Safe to run even if the column was added separately already.
alter table public.products
  add column if not exists discount numeric not null default 0;

alter table public.products
  drop constraint if exists products_discount_percent_range,
  add constraint products_discount_percent_range
    check (discount between 0 and 100);
