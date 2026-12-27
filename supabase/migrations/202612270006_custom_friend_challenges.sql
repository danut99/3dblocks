begin;

alter table public.blokvale_challenges
  drop constraint if exists blokvale_challenges_layout_version_check,
  add column board text[],
  add constraint blokvale_challenges_layout_version_check check (
    (layout_version in (1, 2) and board is null) or (layout_version = 3 and board is not null)
  );

alter table public.blokvale_challenge_solves add column commands text[];

-- Custom boards use the same tile and heading notation as the browser's map parser.
create function public.blokvale_custom_board_solved(board text[], commands text[]) returns boolean
language plpgsql immutable set search_path = ''
as $$
declare
  row_text text;
  tile text;
  command text;
  column_index integer;
  row_index integer;
  x integer;
  y integer;
  next_x integer;
  next_y integer;
  heading integer;
  flag_count integer := 0;
  dx integer[] := array[0, 1, 0, -1];
  dy integer[] := array[-1, 0, 1, 0];
begin
  if array_ndims(board) is distinct from 1 or array_lower(board, 1) is distinct from 1
      or cardinality(board) is distinct from 7
      or array_ndims(commands) is distinct from 1 or cardinality(commands) not between 1 and 32 then
    return false;
  end if;

  for row_index in 1..7 loop
    row_text := board[row_index];
    if row_text is null or char_length(row_text) <> 7 or row_text !~ '^[.~RF^>v<]{7}$' then return false; end if;
    for column_index in 1..7 loop
      tile := substr(row_text, column_index, 1);
      if tile = 'F' then
        flag_count := flag_count + 1;
      elsif strpos('^>v<', tile) > 0 then
        if heading is not null then return false; end if;
        x := column_index;
        y := row_index;
        heading := strpos('^>v<', tile) - 1;
      end if;
    end loop;
  end loop;
  if heading is null or flag_count <> 1 then return false; end if;

  foreach command in array commands loop
    case command
      when 'turn-left' then heading := (heading + 3) % 4;
      when 'turn-right' then heading := (heading + 1) % 4;
      when 'move', 'bridge' then
        next_x := x + dx[heading + 1];
        next_y := y + dy[heading + 1];
        if next_x not between 1 and 7 or next_y not between 1 and 7 then return false; end if;
        tile := substr(board[next_y], next_x, 1);
        if command = 'bridge' then
          if tile <> '~' then return false; end if;
          board[next_y] := overlay(board[next_y] placing '.' from next_x for 1);
        else
          if tile in ('~', 'R') then return false; end if;
          x := next_x;
          y := next_y;
        end if;
      else return false;
    end case;
  end loop;
  return substr(board[y], x, 1) = 'F';
end;
$$;
revoke all on function public.blokvale_custom_board_solved(text[], text[]) from public, anon, authenticated;

create function public.blokvale_create_custom_challenge(
  expected_owner uuid, challenge_id uuid, challenge_title text, challenge_board text[], proof text[]
) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  account_id uuid := auth.uid();
begin
  if account_id is null or account_id is distinct from expected_owner or auth.jwt() ->> 'is_anonymous' = 'true' then
    raise exception 'Sign in to create a challenge' using errcode = '42501';
  end if;
  if challenge_title is null or char_length(btrim(challenge_title)) not between 1 and 60
      or not public.blokvale_custom_board_solved(challenge_board, proof) then
    raise exception 'Playtest a valid challenge before sharing' using errcode = '22023';
  end if;

  insert into public.blokvale_challenges (id, owner_id, title, layout_version, board)
    values (challenge_id, account_id, btrim(challenge_title), 3, challenge_board)
    on conflict (id) do nothing;
  if not found and not exists (
    select 1 from public.blokvale_challenges
    where id = challenge_id and owner_id = account_id and layout_version = 3
      and title = btrim(challenge_title) and board = challenge_board
  ) then
    raise exception 'Challenge link is already in use' using errcode = '23505';
  end if;
end;
$$;
revoke all on function public.blokvale_create_custom_challenge(uuid, uuid, text, text[], text[]) from public, anon, authenticated;
grant execute on function public.blokvale_create_custom_challenge(uuid, uuid, text, text[], text[]) to authenticated;

create or replace function public.blokvale_get_bridge_challenge(challenge_id uuid) returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_strip_nulls(jsonb_build_object('title', title, 'layout_version', layout_version, 'board', board))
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
  end;
  if solved is distinct from true then
    raise exception 'Program does not solve the bridge challenge' using errcode = '22023';
  end if;

  insert into public.blokvale_challenge_solves (challenge_id, id, solver_name, commands)
    values ($1, $2, btrim($3), $4)
    on conflict do nothing;
end;
$$;

comment on column public.blokvale_challenges.board is 'Seven tile rows for a player-authored challenge. Built-in layouts use no stored board.';
comment on column public.blokvale_challenge_solves.commands is 'Submitted coding blocks for private creator replays. Older built-in solves use their original fixed program.';

commit;
