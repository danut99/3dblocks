begin;

create table public.blokvale_puzzle_events (
  id bigint generated always as identity primary key,
  session_id uuid not null,
  player_id uuid references auth.users(id) on delete set null,
  puzzle_source text not null check (puzzle_source in ('arena', 'warmup', 'friend')),
  puzzle_id text not null check (
    case when puzzle_source = 'friend'
      then puzzle_id ~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$'
      else puzzle_id ~ '^[a-z0-9-]{1,48}$'
    end
  ),
  event_name text not null check (event_name in ('opened', 'run', 'solved')),
  block_count integer check (block_count between 1 and 10000),
  recorded_at timestamptz not null default now(),
  check ((event_name = 'opened') = (block_count is null))
);

create index blokvale_puzzle_events_puzzle_idx
  on public.blokvale_puzzle_events (puzzle_source, puzzle_id, event_name, recorded_at);
create index blokvale_puzzle_events_player_idx
  on public.blokvale_puzzle_events (player_id) where player_id is not null;

alter table public.blokvale_puzzle_events enable row level security;
revoke all on public.blokvale_puzzle_events from public, anon, authenticated;

create function public.blokvale_record_puzzle_event(
  puzzle_source text, puzzle_key text, puzzle_event text, play_session uuid, blocks_used integer
) returns void
language sql security definer set search_path = ''
as $$
  insert into public.blokvale_puzzle_events
    (puzzle_source, puzzle_id, event_name, session_id, block_count, player_id)
  values ($1, lower($2), $3, $4, $5, auth.uid());
$$;

revoke all on function public.blokvale_record_puzzle_event(text, text, text, uuid, integer) from public, anon, authenticated;
grant execute on function public.blokvale_record_puzzle_event(text, text, text, uuid, integer) to anon, authenticated;

comment on table public.blokvale_puzzle_events is
  'Client-reported opens, program runs and solves for Arena puzzles, warm-ups and shared Friend Challenges. Separate from validated solution submissions.';
comment on column public.blokvale_puzzle_events.player_id is
  'Supabase Auth account when available. Signed-out players can record events with a browser session ID alone.';

commit;
