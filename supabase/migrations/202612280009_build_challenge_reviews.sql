create table public.blokvale_build_invites (
  id uuid primary key references public.blokvale_project_shares(id) on delete cascade
);

create table public.blokvale_build_submissions (
  invite_id uuid references public.blokvale_build_invites(id) on delete cascade,
  id uuid,
  builder text not null check (char_length(builder) between 1 and 40),
  project jsonb not null check (
    jsonb_typeof(project) = 'object'
    and (project->'version' = '2'::jsonb) is true
    and (project->'listed' = 'false'::jsonb) is true
    and jsonb_typeof(project->'map') is not distinct from 'object'
    and char_length(coalesce(project->>'title', '')) between 1 and 60
    and octet_length(project::text) <= 98304
  ),
  grade integer check (grade between 1 and 5),
  notes text not null default '' check (char_length(notes) <= 1000),
  created_at timestamptz not null default now(),
  primary key (invite_id, id)
);

alter table public.blokvale_build_invites enable row level security;
alter table public.blokvale_build_submissions enable row level security;
revoke all on public.blokvale_build_invites, public.blokvale_build_submissions from public, anon, authenticated;

create function public.blokvale_publish_build_invite(build jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare share uuid;
begin
  if auth.uid() is null or (auth.jwt()->>'is_anonymous') = 'true' then
    raise exception 'Sign in as a registered creator';
  end if;
  if (build->'version' = '2'::jsonb) is not true or (build->'listed' = 'false'::jsonb) is not true
    or jsonb_typeof(build->'map') is distinct from 'object'
    or char_length(coalesce(build->>'title', '')) not between 1 and 60 then
    raise exception 'Invalid example island';
  end if;
  insert into public.blokvale_project_shares(owner_id, snapshot) values (auth.uid(), build) returning id into share;
  insert into public.blokvale_build_invites(id) values (share);
  return share;
end;
$$;

create function public.blokvale_submit_island_build(invite uuid, receipt uuid, builder_name text, build jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.blokvale_build_submissions(invite_id, id, builder, project)
  values (invite, receipt, btrim(builder_name), build)
  on conflict (invite_id, id) do nothing;
  return (
    select jsonb_build_object('grade', grade, 'notes', notes)
    from public.blokvale_build_submissions where invite_id = invite and id = receipt
  );
end;
$$;

create function public.blokvale_read_build_feedback(invite uuid, receipt uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('grade', grade, 'notes', notes)
  from public.blokvale_build_submissions where invite_id = invite and id = receipt;
$$;

create function public.blokvale_build_inbox(invites uuid[]) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', b.id, 'invite_id', 's-' || b.invite_id::text, 'builder', b.builder, 'title', b.project->>'title',
    'grade', b.grade, 'notes', b.notes, 'created_at', b.created_at
  ) order by b.created_at desc), '[]'::jsonb)
  from public.blokvale_build_submissions b
  join public.blokvale_project_shares s on s.id = b.invite_id
  where b.invite_id = any(invites) and s.owner_id = auth.uid();
$$;

create function public.blokvale_open_island_build(invite uuid, receipt uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select b.project from public.blokvale_build_submissions b
  join public.blokvale_project_shares s on s.id = b.invite_id
  where b.invite_id = invite and b.id = receipt and s.owner_id = auth.uid();
$$;

create function public.blokvale_grade_island_build(invite uuid, receipt uuid, score integer, review_notes text) returns jsonb
language sql security definer set search_path = '' as $$
  update public.blokvale_build_submissions b set grade = score, notes = btrim(review_notes)
  from public.blokvale_project_shares s
  where s.id = b.invite_id and s.owner_id = auth.uid()
    and b.invite_id = invite and b.id = receipt and score between 1 and 5
  returning jsonb_build_object('grade', b.grade, 'notes', b.notes);
$$;

revoke all on function public.blokvale_publish_build_invite(jsonb),
  public.blokvale_build_inbox(uuid[]), public.blokvale_open_island_build(uuid, uuid),
  public.blokvale_grade_island_build(uuid, uuid, integer, text),
  public.blokvale_submit_island_build(uuid, uuid, text, jsonb),
  public.blokvale_read_build_feedback(uuid, uuid) from public, anon, authenticated;
grant execute on function public.blokvale_publish_build_invite(jsonb),
  public.blokvale_build_inbox(uuid[]), public.blokvale_open_island_build(uuid, uuid),
  public.blokvale_grade_island_build(uuid, uuid, integer, text) to authenticated;
grant execute on function public.blokvale_submit_island_build(uuid, uuid, text, jsonb),
  public.blokvale_read_build_feedback(uuid, uuid) to anon, authenticated;

comment on table public.blokvale_build_invites is 'Project snapshots that accept Build Challenge submissions.';
comment on table public.blokvale_build_submissions is 'Private submitted islands, creator grades and builder feedback.';
