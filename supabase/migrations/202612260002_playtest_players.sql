create table public.blokvale_playtest_players (
  player_id uuid primary key references auth.users(id) on delete cascade,
  character_name text check (char_length(character_name) between 1 and 14)
);

alter table public.blokvale_playtest_players enable row level security;
revoke all on public.blokvale_playtest_players from public, anon, authenticated;

alter table public.blokvale_playtest_events
  add column player_id uuid references public.blokvale_playtest_players(player_id) on delete set null;

create index blokvale_playtest_events_player_id_idx
  on public.blokvale_playtest_events (player_id);

-- Guest accounts use the authenticated role too. Cloud drafts and shares still require permanent accounts.
create policy permanent_draft_accounts on public.blokvale_drafts as restrictive for all to authenticated
  using ((select auth.jwt() ->> 'is_anonymous') is distinct from 'true')
  with check ((select auth.jwt() ->> 'is_anonymous') is distinct from 'true');

create policy permanent_share_accounts on public.blokvale_shares as restrictive for all to authenticated
  using ((select auth.jwt() ->> 'is_anonymous') is distinct from 'true')
  with check ((select auth.jwt() ->> 'is_anonymous') is distinct from 'true');

-- A null event records only the character name. A null name leaves the stored name alone.
create function public.record_player_playtest(
  playtest_session_id uuid, playtest_event_name text, playtest_lesson_id text, player_character_name text
) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  current_player_id uuid := auth.uid();
begin
  if current_player_id is null then
    raise exception 'Sign-in required' using errcode = '42501';
  end if;

  insert into public.blokvale_playtest_players as player (player_id, character_name)
    values (current_player_id, nullif(btrim(player_character_name), ''))
    on conflict (player_id) do update set character_name = excluded.character_name
    where player_character_name is not null and player.character_name is distinct from excluded.character_name;

  if playtest_event_name is not null then
    insert into public.blokvale_playtest_events (session_id, event_name, lesson_id, player_id)
      values (playtest_session_id, playtest_event_name, playtest_lesson_id, current_player_id);
  end if;
end;
$$;

revoke all on function public.record_player_playtest(uuid, text, text, text) from public, anon, authenticated;
grant execute on function public.record_player_playtest(uuid, text, text, text) to authenticated;
