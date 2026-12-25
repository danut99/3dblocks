import { cloud, getPlaytestUser } from './cloud'
import type { PlaceId } from './world/places'

const buildingEvents = {
  gate: 'gate_built', workshop: 'workshop_built', lab: 'atelier_built', portal: 'meadow_portal_built',
  arena: 'quest_arena_built', school: 'clubhouse_built', cafe: 'village_cafe_built', park: 'showcase_park_built',
} as const satisfies Record<PlaceId, string>

type PlaytestEvent = 'exploration_started' | 'gate_named' | (typeof buildingEvents)[PlaceId]
  | 'lesson_opened' | 'lesson_run' | 'lesson_solved'

let sessionId: string | undefined
let pending = Promise.resolve()

export function trackMainIslandBuilding(place: PlaceId) {
  trackPlaytest(buildingEvents[place])
}

export function trackPlaytest(event: PlaytestEvent, lessonId?: string, characterName?: string) {
  recordPlaytest(event, lessonId, characterName)
}

export function savePlaytestCharacterName(name: string) {
  recordPlaytest(null, undefined, name)
}

function recordPlaytest(event: PlaytestEvent | null, lessonId?: string, characterName?: string) {
  const client = cloud
  const { hostname } = window.location
  const isLoopback = hostname === 'localhost' || hostname.endsWith('.localhost') || hostname === '[::1]'
    || /^127(?:\.\d{1,3}){3}$/.test(hostname)
  if (!client || isLoopback) return
  if (!sessionId) {
    try {
      sessionId = sessionStorage.getItem('blokvale.playtest') ?? crypto.randomUUID()
      sessionStorage.setItem('blokvale.playtest', sessionId)
    } catch { return }
  }
  const playtestSessionId = sessionId
  const name = typeof characterName === 'string' ? [...characterName.trim()].slice(0, 14).join('') : null
  pending = pending.then(async () => {
    const user = await getPlaytestUser().catch(() => null)
    if (user) {
      const { error } = await client.rpc('record_player_playtest', {
        playtest_session_id: playtestSessionId,
        playtest_event_name: event,
        playtest_lesson_id: lessonId ?? null,
        player_character_name: name,
      })
      if (!error || error.code !== 'PGRST202') return
    }

    // Keep counting sessions when anonymous sign-in or the new RPC is unavailable.
    if (!event) return
    await fetch(`${import.meta.env.VITE_SUPABASE_URL}/rest/v1/rpc/record_playtest_event`, {
      method: 'POST', keepalive: true,
      headers: { apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ event_name: event, session_id: playtestSessionId, lesson_id: lessonId ?? null }),
    })
  }).catch(() => undefined)
}
