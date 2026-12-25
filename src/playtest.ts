import type { PlaceId } from './world/places'

const buildingEvents = {
  gate: 'gate_built', workshop: 'workshop_built', lab: 'atelier_built', portal: 'meadow_portal_built',
  arena: 'quest_arena_built', school: 'clubhouse_built', cafe: 'village_cafe_built', park: 'showcase_park_built',
} as const satisfies Record<PlaceId, string>

type PlaytestEvent = 'exploration_started' | 'gate_named' | (typeof buildingEvents)[PlaceId]
  | 'lesson_opened' | 'lesson_run' | 'lesson_solved'

let sessionId: string | undefined

export function trackMainIslandBuilding(place: PlaceId) {
  trackPlaytest(buildingEvents[place])
}

export function trackPlaytest(event: PlaytestEvent, lessonId?: string) {
  if (!import.meta.env.VITE_SUPABASE_URL || !import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY) return
  if (!sessionId) {
    try {
      sessionId = sessionStorage.getItem('blokvale.playtest') ?? crypto.randomUUID()
      sessionStorage.setItem('blokvale.playtest', sessionId)
    } catch { return }
  }
  // Use the publishable key alone to keep playtest events separate from player accounts.
  void fetch(`${import.meta.env.VITE_SUPABASE_URL}/rest/v1/rpc/record_playtest_event`, {
    method: 'POST', keepalive: true,
    headers: { apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ event_name: event, session_id: sessionId, lesson_id: lessonId ?? null }),
  }).catch(() => undefined)
}
