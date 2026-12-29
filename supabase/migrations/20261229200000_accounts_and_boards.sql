-- Friends. Rows are only ever created by the signup function.
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 30),
  name_key text not null unique,
  is_admin boolean not null default false,
  must_change_password boolean not null default false,
  stickers_made integer not null default 0,
  created_at timestamptz not null default now()
);

-- One board each. Pointing at profiles means an account without a profile can't save anything.
create table public.boards (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  items jsonb not null default '[]' check (jsonb_typeof(items) = 'array' and pg_column_size(items) < 1000000),
  uploads jsonb not null default '[]' check (jsonb_typeof(uploads) = 'array' and pg_column_size(uploads) < 200000),
  updated_at timestamptz not null default now()
);

-- Recent sign-up tries, used to slow down guessing of the friends password.
create table public.signup_attempts (
  id bigint generated always as identity primary key,
  who text not null,
  at timestamptz not null default now()
);
create index on public.signup_attempts (at);

alter table public.profiles enable row level security;
alter table public.boards enable row level security;
alter table public.signup_attempts enable row level security;

-- Start from nothing, then allow only what the game needs.
revoke all on public.profiles, public.boards, public.signup_attempts from anon, authenticated;
grant select on public.profiles to authenticated;
grant select, insert, update on public.boards to authenticated;
grant select, insert, update, delete on public.profiles, public.boards, public.signup_attempts to service_role;

create policy "see your own profile" on public.profiles
  for select to authenticated using (id = (select auth.uid()));

create policy "see your own board" on public.boards
  for select to authenticated using (user_id = (select auth.uid()));
create policy "create your own board" on public.boards
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "change your own board" on public.boards
  for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Called after a friend replaces a temporary password. Profiles can't be edited directly.
create function public.password_changed() returns void
language sql security definer set search_path = ''
as $$ update public.profiles set must_change_password = false where id = (select auth.uid()) $$;
revoke all on function public.password_changed() from public, anon;
grant execute on function public.password_changed() to authenticated;

-- Private pictures, one folder per friend.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('pictures', 'pictures', false, 3000000, array['image/webp', 'image/png', 'image/jpeg']);

create policy "see your own pictures" on storage.objects
  for select to authenticated
  using (bucket_id = 'pictures' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "add your own pictures" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'pictures' and (storage.foldername(name))[1] = (select auth.uid())::text
    and exists (select 1 from public.profiles p where p.id = (select auth.uid()))
  );
create policy "delete your own pictures" on storage.objects
  for delete to authenticated
  using (bucket_id = 'pictures' and (storage.foldername(name))[1] = (select auth.uid())::text);
