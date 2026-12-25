create table public.blokvale_drafts (
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  id text not null check (id ~ '^(legacy|[0-9a-f]{32})$'),
  title text not null check (char_length(title) between 1 and 60),
  draft jsonb not null check (jsonb_typeof(draft) = 'object' and octet_length(draft::text) <= 524288),
  updated_at timestamptz not null default now(),
  primary key (owner_id, id)
);

alter table public.blokvale_drafts enable row level security;
revoke all on public.blokvale_drafts from public, anon, authenticated;
grant select, insert, update, delete on public.blokvale_drafts to authenticated;
create policy own_drafts on public.blokvale_drafts for all to authenticated
  using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);

create table public.blokvale_shares (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  snapshot jsonb not null check (jsonb_typeof(snapshot) = 'object' and octet_length(snapshot::text) <= 98304),
  created_at timestamptz not null default now()
);

alter table public.blokvale_shares enable row level security;
revoke all on public.blokvale_shares from public, anon, authenticated;
grant select, delete on public.blokvale_shares to authenticated;
grant insert (snapshot) on public.blokvale_shares to authenticated;
create policy own_shares on public.blokvale_shares for select to authenticated using ((select auth.uid()) = owner_id);
create policy create_share on public.blokvale_shares for insert to authenticated with check ((select auth.uid()) = owner_id);
create policy delete_share on public.blokvale_shares for delete to authenticated using ((select auth.uid()) = owner_id);

create function public.blokvale_read_share(share_id uuid) returns jsonb
language sql stable security definer set search_path = ''
as $$
  select snapshot from public.blokvale_shares where id = share_id;
$$;
revoke all on function public.blokvale_read_share(uuid) from public;
grant execute on function public.blokvale_read_share(uuid) to anon, authenticated;

create table public.blokvale_playtest_events (
  id bigint generated always as identity primary key,
  session_id uuid not null,
  event_name text not null check (event_name in ('exploration_started', 'gate_built', 'gate_named', 'workshop_built',
    'lesson_opened', 'lesson_run', 'lesson_solved')),
  lesson_id text,
  recorded_at timestamptz not null default now(),
  check (case when event_name in ('lesson_opened', 'lesson_run', 'lesson_solved')
    then lesson_id is not null and lesson_id ~ '^[a-z0-9-]{1,48}$' else lesson_id is null end)
);

alter table public.blokvale_playtest_events enable row level security;
revoke all on public.blokvale_playtest_events from public, anon, authenticated;

create function public.record_playtest_event(event_name text, session_id uuid, lesson_id text) returns void
language sql security definer set search_path = ''
as $$
  insert into public.blokvale_playtest_events (event_name, session_id, lesson_id) values ($1, $2, $3);
$$;
revoke all on function public.record_playtest_event(text, uuid, text) from public;
grant execute on function public.record_playtest_event(text, uuid, text) to anon;
