import { allPathSamples, S } from './terrain'

export type PlaceId = 'gate' | 'workshop' | 'lab' | 'arena' | 'school' | 'cafe' | 'park' | 'portal'
export type PlaceGroup = 'learn' | 'community'
export type Cta = { label: string } & (
  | { action: 'meadow' | 'arena' | 'islandJam' | 'atelier' | 'newProject' | 'showcase' }
  | { action: 'blocks'; place: PlaceId }
)

export type Place = {
  id: PlaceId
  group: PlaceGroup
  title: string
  color: string
  x: number
  z: number
  radius: number
  teaser: string
  eyebrow: string
  body: string[]
  chips: string[]
  ctas?: Cta[]
}

export const spawn = { x: 0, z: 26 * S }

/** The tour, in walking order. Everything on the landing page lives in here. */
const rawPlaces: Place[] = [
  {
    id: 'gate', group: 'learn', title: 'Welcome Gate', color: '#4f8ff0', x: 0, z: 21, radius: 3.4,
    teaser: 'Where your Sprout journey begins.',
    eyebrow: 'Stop 1 · What is Sprout',
    body: [
      'Sprout is a playground for learning to code. Instead of typing, you snap colourful blocks together — and every block makes something happen in a living 3D world.',
      'It’s for everyone: curious beginners, kids, parents, teachers and teams. If you can drag a block, you can code.',
    ],
    chips: ['Runs in your browser', 'Real coding ideas', 'Free to start'],
  },
  {
    id: 'workshop', group: 'learn', title: 'Block Workshop', color: '#f0703f', x: -15, z: 19, radius: 3.8,
    teaser: 'See how one block becomes real code.',
    eyebrow: 'Stop 2 · How blocks work',
    body: [
      'Every block is one instruction. Snap blocks in order and the world runs them from top to bottom — that’s a program.',
      'Find the Workshop block in Learn and snap it under “when the island wakes up”. Change its paint colour to repaint the Workshop.',
    ],
    chips: ['Sequences', 'Events', 'Instant feedback'],
    ctas: [{ label: 'Show Workshop block', action: 'blocks', place: 'workshop' }],
  },
  {
    // Keep the original plot ID so saved island workspaces still build this place.
    id: 'lab', group: 'learn', title: 'Atelier', color: '#2fb6a3', x: -26, z: 10, radius: 3.8,
    teaser: 'Build your own playable projects.',
    eyebrow: 'Stop 3 · Build and code',
    body: [
      'Design a level, give your explorer a program, and test it right away. Save your drafts in My Projects and share a playable copy when it’s ready.',
    ],
    chips: ['Build', 'Code', 'Share'],
    ctas: [{ label: 'Open My Projects', action: 'atelier' }, { label: 'New project', action: 'newProject' }],
  },
  {
    id: 'arena', group: 'learn', title: 'Quest Arena', color: '#f2b632', x: -16, z: -14.5, radius: 4,
    teaser: 'Explore a collection of replayable coding challenges.',
    eyebrow: 'Stop 4 · Coding challenges',
    body: [
      'Explore worlds built for the Arena. Bridge gaps between floating decks, warp between paired pads, or aim beams at crystals. Pick a puzzle and come back anytime to beat your best block count.',
      'At the Island Jam, build an island in Atelier from a shared brief and vote for your favorite entry when voting opens.',
    ],
    chips: ['Replayable', 'Personal best'],
    ctas: [{ label: 'Browse challenges', action: 'arena' }, { label: 'Island Jam', action: 'islandJam' }],
  },
  {
    // Keep the original plot ID so saved island workspaces still build this place.
    id: 'school', group: 'community', title: 'Clubhause', color: '#e2554f', x: 14, z: 19, radius: 3.8,
    teaser: 'A meeting place for friends, coding clubs and classes.',
    eyebrow: 'Stop 5 · Groups & challenges',
    body: [
      'A meeting place for friends, coding clubs and classrooms to build together.',
      'Group features are planned. You’ll be able to invite friends or classmates to a private group, pick a shared challenge and see what everyone builds.',
    ],
    chips: ['Private groups', 'Shared challenges'],
  },
  {
    id: 'cafe', group: 'community', title: 'Village Café', color: '#a58bff', x: 25, z: 9, radius: 3.6,
    teaser: 'Ask a coding question or help another explorer.',
    eyebrow: 'Stop 6 · Community discussions',
    body: [
      'Everyone is welcome at the Village Café, from first-time explorers to experienced builders.',
      'Public discussions are planned. You’ll be able to ask for a hint when you’re stuck, talk through how a block works or share something you’ve learned.',
    ],
    chips: ['Coding questions', 'Hints & tips'],
  },
  {
    id: 'park', group: 'community', title: 'Showcase Park', color: '#5aa832', x: 14, z: -18, radius: 3.8,
    teaser: 'Worlds built by the Sprout community.',
    eyebrow: 'Stop 7 · Community',
    body: [
      'Play projects published by other Sprout builders. If a level gives you an idea, remix it into your own editable copy in the Atelier.',
    ],
    chips: ['Play', 'Remix'],
    ctas: [{ label: 'Browse projects', action: 'showcase' }],
  },
  {
    id: 'portal', group: 'community', title: 'Meadow Portal', color: '#8fd14f', x: 0, z: -39, radius: 3.6,
    teaser: 'Step through to learn coding across seven worlds.',
    eyebrow: 'Stop 8 · Guided courses',
    body: [
      'Start with First steps, then unlock new worlds as you solve puzzles and build your coding skills.',
    ],
    chips: ['Seven worlds', 'Guided lessons'],
    ctas: [{ label: 'Browse courses', action: 'meadow' }],
  },
]

/** Places sit in roomy compounds, scaled with the island. */
export const places: Place[] = rawPlaces.map((place) => ({ ...place, x: place.x * S, z: place.id === 'portal' ? -40 * S : place.z * S, radius: place.id === 'portal' ? 4 : place.radius * 1.45 }))

export const placeById = Object.fromEntries(places.map((place) => [place.id, place])) as Record<PlaceId, Place>

/** Each place turns its front door toward the nearest path. */
export const facing = (place: Place) => {
  let best = Infinity
  let angle = 0
  for (const point of allPathSamples) {
    const d = Math.hypot(point.x - place.x, point.z - place.z)
    if (d > place.radius - 0.5 && d < best) { best = d; angle = Math.atan2(point.x - place.x, point.z - place.z) }
  }
  return place.id === 'gate' ? 0 : angle
}

export function placeEntrance(place: Place) {
  const angle = facing(place)
  const distance = place.radius + 0.8
  return { x: place.x + Math.sin(angle) * distance, z: place.z + Math.cos(angle) * distance }
}
