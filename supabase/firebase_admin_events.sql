-- Firebase remains the identity provider. Only server routes verify Firebase
-- ID tokens and use the service role; this table is never writable by clients.
create table if not exists public.firebase_admin_users (
  firebase_uid text primary key,
  created_at timestamptz not null default now()
);

alter table public.firebase_admin_users enable row level security;
revoke all on public.firebase_admin_users from anon, authenticated;

-- After running this migration, add the Firebase UID of each event admin:
-- insert into public.firebase_admin_users(firebase_uid) values ('FIREBASE_UID');
