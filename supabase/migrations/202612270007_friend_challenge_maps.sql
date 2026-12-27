begin;

alter table public.blokvale_challenges
  drop constraint blokvale_challenges_layout_version_check,
  add column map_world text,
  add constraint blokvale_challenges_layout_version_check check (
    (layout_version in (1, 2) and board is null and map_world is null)
    or (layout_version = 3 and board is not null and map_world is null)
    or (layout_version = 4 and board is not null and map_world is not null
      and map_world in ('meadow', 'sky-foundry', 'mirror-observatory', 'prism-caverns'))
  );

-- Validate the saved program and match each control block to its jump target.
create function public.blokvale_friend_program_jumps(tokens text[]) returns integer[]
language plpgsql immutable set search_path = ''
as $$
declare
  jumps integer[];
  frames integer[] := array[]::integer[];
  depth integer := 0;
  blocks integer := 0;
  opening integer;
  token text;
begin
  if array_ndims(tokens) is distinct from 1 or array_lower(tokens, 1) is distinct from 1
      or cardinality(tokens) not between 1 and 96 then
    return null;
  end if;
  jumps := array_fill(0, array[cardinality(tokens)]);

  for position in 1..cardinality(tokens) loop
    token := tokens[position];
    opening := frames[depth];
    if token = 'else' then
      if depth = 0 or tokens[opening] not like 'if:%' or jumps[opening] <> 0 then return null; end if;
      jumps[opening] := position;
    elsif token = 'end-repeat' or token = 'end-if' then
      if depth = 0 then return null; end if;
      if token = 'end-repeat' and tokens[opening] like 'repeat:%' then
        jumps[position] := opening;
      elsif token = 'end-if' and tokens[opening] like 'if:%' then
        if jumps[opening] = 0 then
          jumps[opening] := position;
        else
          jumps[jumps[opening]] := position;
        end if;
      else
        return null;
      end if;
      depth := depth - 1;
    else
      blocks := blocks + 1;
      if blocks > 32 then return null; end if;
      if token ~ '^repeat:([1-9]|1[0-9]|20)$'
          or token ~ '^if:(path_ahead|blocked_ahead|gap_ahead|rock_ahead|mirror_ahead|path_left|path_right)$' then
        depth := depth + 1;
        frames[depth] := position;
      elsif token is null or token not in ('move', 'jump', 'bridge', 'turn-left', 'turn-right', 'warp', 'beam', 'rotateMirror') then
        return null;
      end if;
    end if;
  end loop;

  if depth <> 0 then return null; end if;
  return jumps;
end;
$$;
revoke all on function public.blokvale_friend_program_jumps(text[]) from public, anon, authenticated;

-- Keep these mechanics aligned with the browser interpreter. Coordinates are one-based here.
create function public.blokvale_friend_board_solved(board text[], commands text[]) returns boolean
language plpgsql immutable set search_path = ''
as $$
declare
  tiles text;
  tile text;
  command text;
  row_index integer;
  column_index integer;
  x integer;
  y integer;
  next_x integer;
  next_y integer;
  heading integer;
  ray_heading integer;
  relative_heading integer;
  instruction integer := 1;
  executed integer := 0;
  jumps integer[];
  repeats integer[] := array_fill(0, array[96]);
  condition_name text;
  sense boolean;
  dx integer[] := array[0, 1, 0, -1];
  dy integer[] := array[-1, 0, 1, 0];
begin
  if array_ndims(board) is distinct from 1 or array_lower(board, 1) is distinct from 1
      or cardinality(board) is distinct from 7 then
    return false;
  end if;

  for row_index in 1..7 loop
    if board[row_index] is null or char_length(board[row_index]) <> 7 or board[row_index] !~ '^[.~RF^>v<ouXmn]{7}$' then return false; end if;
    for column_index in 1..7 loop
      tile := substr(board[row_index], column_index, 1);
      if strpos('^>v<', tile) > 0 then
        if heading is not null then return false; end if;
        x := column_index;
        y := row_index;
        heading := strpos('^>v<', tile) - 1;
      end if;
    end loop;
  end loop;
  tiles := array_to_string(board, '');
  if heading is null or length(tiles) - length(replace(tiles, 'F', '')) <> 1
      or length(tiles) - length(replace(tiles, 'o', '')) not in (0, 2)
      or length(tiles) - length(replace(tiles, 'u', '')) not in (0, 2) then
    return false;
  end if;

  jumps := public.blokvale_friend_program_jumps(commands);
  if jumps is null then return false; end if;
  while instruction <= cardinality(commands) loop
    command := commands[instruction];
    if command = 'end-repeat' then
      column_index := jumps[instruction];
      repeats[column_index] := repeats[column_index] - 1;
      if repeats[column_index] > 0 then instruction := column_index; end if;
      instruction := instruction + 1;
      continue;
    elsif command in ('else', 'end-if') then
      instruction := case command when 'else' then jumps[instruction] else instruction end + 1;
      continue;
    end if;

    executed := executed + 1;
    if executed > 600 then return false; end if;
    relative_heading := heading;
    if command = 'if:path_left' then relative_heading := (heading + 3) % 4;
    elsif command = 'if:path_right' then relative_heading := (heading + 1) % 4;
    end if;
    next_x := x + dx[relative_heading + 1];
    next_y := y + dy[relative_heading + 1];
    tile := substr(board[next_y], next_x, 1);

    if command like 'repeat:%' then
      repeats[instruction] := substr(command, 8)::integer;
    elsif command like 'if:%' then
      condition_name := substr(command, 4);
      sense := next_x between 1 and 7 and next_y between 1 and 7 and tile not in ('~', 'R', 'X', 'x', 'm', 'n');
      sense := case condition_name
        when 'blocked_ahead' then not sense
        when 'gap_ahead' then tile = '~'
        when 'rock_ahead' then tile = 'R'
        when 'mirror_ahead' then tile in ('m', 'n')
        else sense
      end;
      if sense is distinct from true then instruction := jumps[instruction]; end if;
    else
      case command
        when 'turn-left' then heading := (heading + 3) % 4;
        when 'turn-right' then heading := (heading + 1) % 4;
        when 'move', 'jump' then
          if command = 'jump' then
            if tile in ('X', 'x', 'm', 'n') then return false; end if;
            next_x := next_x + dx[heading + 1];
            next_y := next_y + dy[heading + 1];
          end if;
          if next_x not between 1 and 7 or next_y not between 1 and 7
              or substr(board[next_y], next_x, 1) in ('~', 'R', 'X', 'x', 'm', 'n') then
            return false;
          end if;
          x := next_x;
          y := next_y;
        when 'bridge', 'rotateMirror' then
          if command = 'bridge' and tile = '~' then
            board[next_y] := overlay(board[next_y] placing '.' from next_x for 1);
          elsif command = 'rotateMirror' and tile in ('m', 'n') then
            board[next_y] := overlay(board[next_y] placing translate(tile, 'mn', 'nm') from next_x for 1);
          else
            return false;
          end if;
        when 'warp' then
          tile := substr(board[y], x, 1);
          if tile not in ('o', 'u') then return false; end if;
          tiles := array_to_string(board, '');
          column_index := strpos(tiles, tile);
          if column_index = (y - 1) * 7 + x then
            column_index := column_index + strpos(substr(tiles, column_index + 1), tile);
          end if;
          x := (column_index - 1) % 7 + 1;
          y := (column_index - 1) / 7 + 1;
        when 'beam' then
          next_x := x;
          next_y := y;
          ray_heading := heading;
          tile := null;
          -- A ray can visit each tile in at most four directions before repeating.
          for ray_step in 1..197 loop
            next_x := next_x + dx[ray_heading + 1];
            next_y := next_y + dy[ray_heading + 1];
            if next_x not between 1 and 7 or next_y not between 1 and 7 then exit; end if;
            tile := substr(board[next_y], next_x, 1);
            if tile = 'X' then
              board[next_y] := overlay(board[next_y] placing 'x' from next_x for 1);
              exit;
            elsif tile in ('x', 'R') then
              exit;
            elsif tile in ('m', 'n') then
              ray_heading := (case tile when 'm' then 5 else 3 end - ray_heading) % 4;
            end if;
          end loop;
          if tile is null or tile not in ('X', 'x') then return false; end if;
        else return false;
      end case;
    end if;
    instruction := instruction + 1;
  end loop;

  return substr(board[y], x, 1) = 'F' and strpos(array_to_string(board, ''), 'X') = 0;
end;
$$;
revoke all on function public.blokvale_friend_board_solved(text[], text[]) from public, anon, authenticated;

create function public.blokvale_create_custom_challenge(
  expected_owner uuid, challenge_id uuid, challenge_title text, challenge_board text[], proof text[], challenge_world text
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
      or challenge_world is null or challenge_world not in ('meadow', 'sky-foundry', 'mirror-observatory', 'prism-caverns')
      or not public.blokvale_friend_board_solved(challenge_board, proof) then
    raise exception 'Playtest a valid challenge before sharing' using errcode = '22023';
  end if;

  insert into public.blokvale_challenges (id, owner_id, title, layout_version, board, map_world)
    values (challenge_id, account_id, btrim(challenge_title), 4, challenge_board, challenge_world)
    on conflict (id) do nothing;
  if not found and not exists (
    select 1 from public.blokvale_challenges
    where id = challenge_id and owner_id = account_id and layout_version = 4
      and title = btrim(challenge_title) and board = challenge_board and map_world = challenge_world
  ) then
    raise exception 'Challenge link is already in use' using errcode = '23505';
  end if;
end;
$$;
revoke all on function public.blokvale_create_custom_challenge(uuid, uuid, text, text[], text[], text) from public, anon, authenticated;
grant execute on function public.blokvale_create_custom_challenge(uuid, uuid, text, text[], text[], text) to authenticated;

create or replace function public.blokvale_get_bridge_challenge(challenge_id uuid) returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_strip_nulls(jsonb_build_object(
    'title', title, 'layout_version', layout_version, 'board', board, 'map_world', map_world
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
    when 4 then public.blokvale_friend_board_solved(challenge.board, commands)
  end;
  if solved is distinct from true then
    raise exception 'Program does not solve the bridge challenge' using errcode = '22023';
  end if;

  insert into public.blokvale_challenge_solves (challenge_id, id, solver_name, commands)
    values ($1, $2, btrim($3), $4)
    on conflict do nothing;
end;
$$;

comment on column public.blokvale_challenges.map_world is 'The board template and scene theme chosen for an expanded Friend Challenge.';

commit;

