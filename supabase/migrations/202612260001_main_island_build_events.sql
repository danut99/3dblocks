alter table public.blokvale_playtest_events
  drop constraint blokvale_playtest_events_event_name_check,
  add constraint blokvale_playtest_events_event_name_check check (event_name in (
    'exploration_started', 'gate_named', 'lesson_opened', 'lesson_run', 'lesson_solved',
    'gate_built', 'workshop_built', 'atelier_built', 'meadow_portal_built',
    'quest_arena_built', 'clubhouse_built', 'village_cafe_built', 'showcase_park_built'
  ));
