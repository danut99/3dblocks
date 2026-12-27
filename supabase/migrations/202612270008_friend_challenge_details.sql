begin;

alter table public.blokvale_challenges
  add column instructions text not null default '' check (char_length(instructions) <= 400),
  add column block_limit integer not null default 32 check (block_limit between 1 and 32),
  add column guides jsonb not null default '[]'::jsonb;

-- Control delimiters belong to their enclosing block, as in the Blockly counter.
create function public.blokvale_within_block_limit(tokens text[], max_blocks integer) returns boolean
language sql immutable set search_path = ''
as $$
  select count(*) <= max_blocks from unnest(tokens) as program(token)
  where token not in ('else', 'end-if', 'end-repeat');
$$;
revoke all on function public.blokvale_within_block_limit(text[], integer) from public, anon, authenticated;

create function public.blokvale_valid_guides(board text[], guides jsonb) returns boolean
language plpgsql immutable set search_path = ''
as $$
declare
  entry jsonb;
  x integer;
  y integer;
  occupied integer[] := '{}';
begin
  if jsonb_typeof(guides) is distinct from 'array' then return false; end if;
  if jsonb_array_length(guides) > 6 then return false; end if;
  for entry in select value from jsonb_array_elements(guides) loop
    if jsonb_typeof(entry) is distinct from 'object'
        or (entry - array['x','y','character','message']) <> '{}'::jsonb
        or jsonb_typeof(entry->'x') is distinct from 'number' or (entry->>'x') !~ '^[0-6]$'
        or jsonb_typeof(entry->'y') is distinct from 'number' or (entry->>'y') !~ '^[0-6]$'
        or jsonb_typeof(entry->'character') is distinct from 'string'
        or entry->>'character' not in ('guide','gardener','mechanic','traveler')
        or jsonb_typeof(entry->'message') is distinct from 'string'
        or char_length(entry->>'message') not between 1 and 240 or entry->>'message' !~ '[^[:space:]]' then
      return false;
    end if;
    x := (entry->>'x')::integer;
    y := (entry->>'y')::integer;
    if substr(board[y+1], x+1, 1) not in ('.','F','o','u') or y*7+x = any(occupied) then return false; end if;
    occupied := array_append(occupied, y*7+x);
  end loop;
  return true;
end;
$$;
revoke all on function public.blokvale_valid_guides(text[], jsonb) from public, anon, authenticated;

drop function public.blokvale_create_custom_challenge(uuid, uuid, text, text[], text[], text);
create function public.blokvale_create_custom_challenge(
  expected_owner uuid, challenge_id uuid, challenge_title text, challenge_board text[], proof text[], challenge_world text,
  challenge_details jsonb default '{}'::jsonb
) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  account_id uuid := auth.uid();
  goal_text text := coalesce(challenge_details->>'instructions', '');
  max_blocks integer;
  characters jsonb := coalesce(challenge_details->'guides', '[]'::jsonb);
begin
  if account_id is null or account_id is distinct from expected_owner or auth.jwt() ->> 'is_anonymous' = 'true' then
    raise exception 'Sign in to create a challenge' using errcode = '42501';
  end if;
  if jsonb_typeof(challenge_details) is distinct from 'object'
      or (challenge_details - array['instructions','block_limit','guides']) <> '{}'::jsonb
      or (challenge_details ? 'instructions' and jsonb_typeof(challenge_details->'instructions') <> 'string')
      or char_length(goal_text) > 400
      or (challenge_details ? 'block_limit' and (jsonb_typeof(challenge_details->'block_limit') <> 'number'
          or (challenge_details->>'block_limit') !~ '^([1-9]|[12][0-9]|3[0-2])$')) then
    raise exception 'Invalid challenge details' using errcode = '22023';
  end if;
  max_blocks := coalesce((challenge_details->>'block_limit')::integer, 32);
  if challenge_title is null or char_length(btrim(challenge_title)) not between 1 and 60
      or challenge_world is null or challenge_world not in ('meadow', 'sky-foundry', 'mirror-observatory', 'prism-caverns')
      or not public.blokvale_valid_guides(challenge_board, characters)
      or not public.blokvale_within_block_limit(proof, max_blocks)
      or not public.blokvale_friend_board_solved(challenge_board, proof) then
    raise exception 'Playtest a valid challenge before sharing' using errcode = '22023';
  end if;

  insert into public.blokvale_challenges (id, owner_id, title, layout_version, board, map_world, instructions, block_limit, guides)
    values (challenge_id, account_id, btrim(challenge_title), 4, challenge_board, challenge_world, goal_text, max_blocks, characters)
    on conflict (id) do nothing;
  if not found and not exists (
    select 1 from public.blokvale_challenges
    where id = challenge_id and owner_id = account_id and layout_version = 4
      and title = btrim(challenge_title) and board = challenge_board and map_world = challenge_world
      and instructions = goal_text and block_limit = max_blocks and guides = characters
  ) then
    raise exception 'Challenge link is already in use' using errcode = '23505';
  end if;
end;
$$;
revoke all on function public.blokvale_create_custom_challenge(uuid, uuid, text, text[], text[], text, jsonb) from public, anon, authenticated;
grant execute on function public.blokvale_create_custom_challenge(uuid, uuid, text, text[], text[], text, jsonb) to authenticated;

create or replace function public.blokvale_get_bridge_challenge(challenge_id uuid) returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_strip_nulls(jsonb_build_object(
    'title', title, 'layout_version', layout_version, 'board', board, 'map_world', map_world,
    'instructions', instructions, 'block_limit', block_limit, 'guides', guides
  ))
  from public.blokvale_challenges where id = $1;
$$;

create or replace function public.blokvale_submit_bridge_solve(challenge_id uuid, solve_id uuid, solver_name text, commands text[]) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  challenge public.blokvale_challenges%rowtype;
  solved boolean;
begin
  select * into challenge from public.blokvale_challenges where id = $1;
  solved := case challenge.layout_version
    when 1 then commands = array['bridge', 'move', 'move']
    when 2 then commands = array['bridge', 'move', 'move', 'turn-left', 'bridge', 'move', 'move', 'turn-right', 'move', 'move']
    when 3 then public.blokvale_custom_board_solved(challenge.board, commands)
    when 4 then public.blokvale_within_block_limit(commands, challenge.block_limit)
      and public.blokvale_friend_board_solved(challenge.board, commands)
  end;
  if solved is distinct from true then
    raise exception 'Program does not solve the bridge challenge' using errcode = '22023';
  end if;

  insert into public.blokvale_challenge_solves (challenge_id, id, solver_name, commands)
    values ($1, $2, btrim($3), $4)
    on conflict do nothing;
end;
$$;

commit;
