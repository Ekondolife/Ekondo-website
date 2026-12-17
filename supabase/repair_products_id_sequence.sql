-- Repair the products identity/serial sequence after IDs were inserted
-- manually or imported. This prevents generated IDs from colliding with rows.
do $$
declare
  sequence_name text;
  max_product_id bigint;
begin
  lock table public.products in access exclusive mode;
  sequence_name := pg_get_serial_sequence('public.products', 'id');
  if sequence_name is null then
    raise exception 'Could not find the id sequence for public.products';
  end if;

  select coalesce(max(id), 0) into max_product_id from public.products;
  if max_product_id = 0 then
    perform setval(sequence_name::regclass, 1, false);
  else
    perform setval(sequence_name::regclass, max_product_id, true);
  end if;
end;
$$;
