import { cloud, getPlaytestUser } from './cloud'
import type { PlaceId } from './world/places'

const buildingEvents = {
  gate: 'gate_built', workshop: 'workshop_built', lab: 'atelier_built', portal: 'meadow_portal_built',
  arena: 'quest_arena_built', school: 'clubhouse_built', cafe: 'village_cafe_built', park: 'showcase_park_built',
} as const satisfies Record<PlaceId, string>

type PlaytestEvent = 'exploration_started' | 'gate_named' | (typeof buildingEvents)[PlaceId]
  | 'lesson_opened' | 'lesson_run' | 'lesson_solved'
type PuzzleSource = 'arena' | 'warmup' | 'friend'
type PuzzleEvent = 'opened' | 'run' | 'solved'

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

function playtestSession() {
  const { hostname } = window.location
  const isLoopback = hostname === 'localhost' || hostname.endsWith('.localhost') || hostname === '[::1]'
    || /^127(?:\.\d{1,3}){3}$/.test(hostname)
  if (isLoopback) return
  if (!sessionId) {
    try { sessionId = sessionStorage.getItem('blokvale.playtest') ?? undefined }
    catch { /* The in-memory session still works when storage is blocked. */ }
    if (!sessionId) {
      sessionId = globalThis.crypto?.randomUUID?.()
      if (sessionId) {
        try { sessionStorage.setItem('blokvale.playtest', sessionId) }
        catch { /* Keep using the in-memory session. */ }
      }
    }
  }
  return sessionId
}

export function trackPuzzle(source: PuzzleSource, puzzleId: string, event: PuzzleEvent, blockCount: number | null = null) {
  const client = cloud
  const session = client && playtestSession()
  if (!client || !session) return
  void (async () => {
    await client.rpc('blokvale_record_puzzle_event', {
      puzzle_source: source, puzzle_key: puzzleId, puzzle_event: event,
      play_session: session, blocks_used: blockCount,
    })
  })().catch(() => undefined)
}

function recordPlaytest(event: PlaytestEvent | null, lessonId?: string, characterName?: string) {
  const client = cloud
  const playtestSessionId = client && playtestSession()
  if (!client || !playtestSessionId) return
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
