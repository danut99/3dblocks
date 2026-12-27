begin;

-- This migration works on both fresh and previously provisioned Supabase projects.
create table if not exists public.blokvale_playtest_events (
  id bigint generated always as identity primary key,
  session_id uuid not null,
  event_name text not null,
  lesson_id text,
  recorded_at timestamptz not null default now(),
  check (case when event_name in ('lesson_opened', 'lesson_run', 'lesson_solved')
    then lesson_id is not null and lesson_id ~ '^[a-z0-9-]{1,48}$' else lesson_id is null end)
);

-- Preserve character names and the original event, session and account IDs.
do $$
begin
  if to_regclass('public.blokvale_playtest_players') is not null then
    update auth.users account
    set raw_user_meta_data = coalesce(account.raw_user_meta_data, '{}'::jsonb)
      || jsonb_build_object('blokvale_character_name', player.character_name)
    from public.blokvale_playtest_players player
    where player.player_id = account.id and player.character_name is not null;
  end if;
end;
$$;

alter table public.blokvale_playtest_events
  add column if not exists player_id uuid,
  drop constraint if exists blokvale_playtest_events_event_name_check,
  drop constraint if exists blokvale_playtest_events_player_id_fkey;

alter table public.blokvale_playtest_events
  add constraint blokvale_playtest_events_player_id_fkey
    foreign key (player_id) references auth.users(id) on delete set null,
  add constraint blokvale_playtest_events_event_name_check check (event_name in (
    'exploration_started', 'gate_named', 'lesson_opened', 'lesson_run', 'lesson_solved',
    'gate_built', 'workshop_built', 'atelier_built', 'meadow_portal_built',
    'quest_arena_built', 'clubhouse_built', 'village_cafe_built', 'showcase_park_built'
  ));

create index if not exists blokvale_playtest_events_player_id_idx
  on public.blokvale_playtest_events (player_id);
alter table public.blokvale_playtest_events enable row level security;
revoke all on public.blokvale_playtest_events from public, anon, authenticated;

create or replace function public.record_playtest_event(event_name text, session_id uuid, lesson_id text) returns void
language sql security definer set search_path = ''
as $$
  insert into public.blokvale_playtest_events (event_name, session_id, lesson_id)
    values ($1, $2, $3);
$$;
revoke all on function public.record_playtest_event(text, uuid, text) from public, anon, authenticated;
grant execute on function public.record_playtest_event(text, uuid, text) to anon;

create or replace view public.blokvale_users with (security_invoker = true) as
select
  account.id as user_id,
  case when account.is_anonymous then 'guest' else 'registered' end as account_type,
  account.email,
  account.raw_user_meta_data ->> 'blokvale_character_name' as character_name,
  account.created_at,
  account.last_sign_in_at
from auth.users account;

revoke all on public.blokvale_users from public, anon, authenticated;
comment on view public.blokvale_users is
  'Private account directory for database administrators. Character names are part of the Auth account.';

create or replace function public.record_player_playtest(
  playtest_session_id uuid, playtest_event_name text, playtest_lesson_id text, player_character_name text
) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  current_player_id uuid := auth.uid();
  saved_name text := nullif(btrim(player_character_name), '');
begin
  if current_player_id is null then
    raise exception 'Sign-in required' using errcode = '42501';
  end if;

  if char_length(saved_name) > 14 then
    raise exception 'Character name must be at most 14 characters' using errcode = '22023';
  end if;

  if player_character_name is not null then
    update auth.users
    set raw_user_meta_data = case
      when saved_name is null then coalesce(raw_user_meta_data, '{}'::jsonb) - 'blokvale_character_name'
      else coalesce(raw_user_meta_data, '{}'::jsonb) || jsonb_build_object('blokvale_character_name', saved_name)
    end
    where id = current_player_id
      and raw_user_meta_data ->> 'blokvale_character_name' is distinct from saved_name;
  end if;

  if playtest_event_name is not null then
    insert into public.blokvale_playtest_events (session_id, event_name, lesson_id, player_id)
      values (playtest_session_id, playtest_event_name, playtest_lesson_id, current_player_id);
  end if;
end;
$$;

revoke all on function public.record_player_playtest(uuid, text, text, text) from public, anon, authenticated;
grant execute on function public.record_player_playtest(uuid, text, text, text) to authenticated;

comment on table public.blokvale_playtest_events is
  'Playtest milestones for exploration, building and lessons, grouped by browser session.';
comment on column public.blokvale_playtest_events.session_id is
  'Browser playtest session ID. Several sessions can belong to the same account.';
comment on column public.blokvale_playtest_events.player_id is
  'Optional Supabase Auth account link. Older events and events without a guest login can have no account ID.';

-- Rename existing feature tables to preserve record IDs, share links and foreign keys.
alter table if exists public.blokvale_drafts rename to blokvale_projects;
alter table if exists public.blokvale_shares rename to blokvale_project_shares;
alter table if exists public.blokvale_bridge_challenges rename to blokvale_challenges;
alter table if exists public.blokvale_bridge_solves rename to blokvale_challenge_solves;

create table if not exists public.blokvale_projects (
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  id text not null check (id ~ '^(legacy|[0-9a-f]{32})$'),
  title text not null check (char_length(title) between 1 and 60),
  draft jsonb not null check (jsonb_typeof(draft) = 'object' and octet_length(draft::text) <= 524288),
  updated_at timestamptz not null default now(),
  primary key (owner_id, id)
);

alter table public.blokvale_projects enable row level security;
revoke all on public.blokvale_projects from public, anon, authenticated;
grant select, insert, update, delete on public.blokvale_projects to authenticated;
drop policy if exists own_drafts on public.blokvale_projects;
create policy own_drafts on public.blokvale_projects for all to authenticated
  using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);

create table if not exists public.blokvale_project_shares (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  snapshot jsonb not null check (jsonb_typeof(snapshot) = 'object' and octet_length(snapshot::text) <= 98304),
  created_at timestamptz not null default now()
);

alter table public.blokvale_project_shares enable row level security;
revoke all on public.blokvale_project_shares from public, anon, authenticated;
grant select, delete on public.blokvale_project_shares to authenticated;
grant insert (snapshot) on public.blokvale_project_shares to authenticated;
drop policy if exists own_shares on public.blokvale_project_shares;
create policy own_shares on public.blokvale_project_shares for select to authenticated using ((select auth.uid()) = owner_id);
drop policy if exists create_share on public.blokvale_project_shares;
create policy create_share on public.blokvale_project_shares for insert to authenticated with check ((select auth.uid()) = owner_id);
drop policy if exists delete_share on public.blokvale_project_shares;
create policy delete_share on public.blokvale_project_shares for delete to authenticated using ((select auth.uid()) = owner_id);

create or replace function public.blokvale_read_share(share_id uuid) returns jsonb
language sql stable security definer set search_path = ''
as $$
  select snapshot from public.blokvale_project_shares where id = share_id;
$$;
revoke all on function public.blokvale_read_share(uuid) from public;
grant execute on function public.blokvale_read_share(uuid) to anon, authenticated;

create table if not exists public.blokvale_challenges (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  layout_version smallint not null default 2 check (layout_version in (1, 2)),
  title text not null check (char_length(btrim(title)) between 1 and 60),
  created_at timestamptz not null default now()
);

create index if not exists blokvale_challenges_owner_idx on public.blokvale_challenges (owner_id, created_at desc);

create table if not exists public.blokvale_challenge_solves (
  challenge_id uuid not null references public.blokvale_challenges(id) on delete cascade,
  id uuid not null,
  solver_name text not null check (char_length(btrim(solver_name)) between 1 and 30),
  solved_at timestamptz not null default now(),
  primary key (challenge_id, id)
);

alter table public.blokvale_challenges enable row level security;
alter table public.blokvale_challenge_solves enable row level security;
revoke all on public.blokvale_challenges, public.blokvale_challenge_solves from public, anon, authenticated;
grant select on public.blokvale_challenges, public.blokvale_challenge_solves to authenticated;
grant insert (title) on public.blokvale_challenges to authenticated;

drop policy if exists bridge_challenge_owner on public.blokvale_challenges;
create policy bridge_challenge_owner on public.blokvale_challenges
  for select to authenticated using ((select auth.uid()) = owner_id);
drop policy if exists bridge_challenge_create on public.blokvale_challenges;
create policy bridge_challenge_create on public.blokvale_challenges
  for insert to authenticated with check (
    (select auth.uid()) = owner_id and (select auth.jwt() ->> 'is_anonymous') is distinct from 'true'
  );
drop policy if exists bridge_solve_owner on public.blokvale_challenge_solves;
create policy bridge_solve_owner on public.blokvale_challenge_solves
  for select to authenticated using (
    exists (select 1 from public.blokvale_challenges challenge
      where challenge.id = challenge_id and challenge.owner_id = (select auth.uid()))
  );

alter table public.blokvale_challenges
  add column if not exists layout_version smallint not null default 1 check (layout_version in (1, 2));
alter table public.blokvale_challenges alter column layout_version set default 2;

create or replace function public.blokvale_get_bridge_challenge(challenge_id uuid) returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object('title', title, 'layout_version', layout_version)
  from public.blokvale_challenges where id = $1;
$$;

revoke all on function public.blokvale_get_bridge_challenge(uuid) from public, anon, authenticated;
grant execute on function public.blokvale_get_bridge_challenge(uuid) to anon, authenticated;

create or replace function public.blokvale_submit_bridge_solve(challenge_id uuid, solve_id uuid, solver_name text, commands text[]) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  expected text[];
begin
  select case layout_version
    when 1 then array['bridge', 'move', 'move']
    when 2 then array['bridge', 'move', 'move', 'turn-left', 'bridge', 'move', 'move', 'turn-right', 'move', 'move']
  end into expected from public.blokvale_challenges where id = $1;

  if expected is null or commands is distinct from expected then
    raise exception 'Program does not solve the bridge challenge' using errcode = '22023';
  end if;

  insert into public.blokvale_challenge_solves (challenge_id, id, solver_name)
    values ($1, $2, btrim($3))
    on conflict do nothing;
end;
$$;


revoke all on function public.blokvale_submit_bridge_solve(uuid, uuid, text, text[]) from public, anon, authenticated;
grant execute on function public.blokvale_submit_bridge_solve(uuid, uuid, text, text[]) to anon, authenticated;

drop policy if exists permanent_draft_accounts on public.blokvale_projects;
create policy permanent_draft_accounts on public.blokvale_projects as restrictive for all to authenticated
  using ((select auth.jwt() ->> 'is_anonymous') is distinct from 'true')
  with check ((select auth.jwt() ->> 'is_anonymous') is distinct from 'true');

drop policy if exists permanent_share_accounts on public.blokvale_project_shares;
create policy permanent_share_accounts on public.blokvale_project_shares as restrictive for all to authenticated
  using ((select auth.jwt() ->> 'is_anonymous') is distinct from 'true')
  with check ((select auth.jwt() ->> 'is_anonymous') is distinct from 'true');

create table if not exists public.blokvale_lesson_progress (
  user_id uuid not null references auth.users(id) on delete cascade,
  lesson_id text not null check (lesson_id ~ '^[a-z0-9-]{1,48}$'),
  stars smallint not null check (stars between 1 and 3),
  updated_at timestamptz not null default now(),
  primary key (user_id, lesson_id)
);
alter table public.blokvale_lesson_progress enable row level security;
revoke all on public.blokvale_lesson_progress from public, anon, authenticated;
grant select on public.blokvale_lesson_progress to authenticated;
drop policy if exists own_lesson_progress on public.blokvale_lesson_progress;
create policy own_lesson_progress on public.blokvale_lesson_progress for select to authenticated
  using ((select auth.uid()) = user_id and (select auth.jwt() ->> 'is_anonymous') is distinct from 'true');

create or replace function public.blokvale_save_lesson_progress(expected_user_id uuid, progress jsonb) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  account_id uuid := auth.uid();
begin
  if account_id is null or account_id is distinct from expected_user_id or auth.jwt() ->> 'is_anonymous' = 'true' then
    raise exception 'Sign in to save progress' using errcode = '42501';
  end if;
  if jsonb_typeof(progress) is distinct from 'object' or octet_length(progress::text) > 8192 then
    raise exception 'Invalid lesson progress' using errcode = '22023';
  end if;
  insert into public.blokvale_lesson_progress as existing (user_id, lesson_id, stars)
  select account_id, item.key, item.value::smallint from jsonb_each_text(progress) item
  on conflict (user_id, lesson_id) do update set stars = excluded.stars, updated_at = now()
  where existing.stars < excluded.stars;
end;
$$;
revoke all on function public.blokvale_save_lesson_progress(uuid, jsonb) from public, anon, authenticated;
grant execute on function public.blokvale_save_lesson_progress(uuid, jsonb) to authenticated;

comment on table public.blokvale_projects is
  'Editable cloud project drafts, private to the account that saved them.';
comment on table public.blokvale_project_shares is
  'Project snapshots playable by link, independent of the editable drafts.';
comment on table public.blokvale_challenges is
  'Shareable challenge links and their layout versions.';
comment on table public.blokvale_challenge_solves is
  'Named solves readable by the creator of the challenge.';
comment on table public.blokvale_lesson_progress is
  'Best star count per lesson for each registered account.';

drop function if exists public.blokvale_read_bridge_challenge(uuid);
drop table if exists public.blokvale_playtest_players;

commit;
