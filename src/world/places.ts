import { allPathSamples, S } from './terrain'

export type PlaceId = 'gate' | 'workshop' | 'lab' | 'arena' | 'school' | 'cafe' | 'park' | 'portal'
export type PlaceGroup = 'learn' | 'community'
export type Cta = { label: string; action: 'meadow' | 'blocks' | 'list' | 'avatar' }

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
  courses?: { name: string; level: string; text: string }[]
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
      'You just proved it: the block you snapped built this workshop. Change its colour in the blocks panel and watch the bricks repaint.',
    ],
    chips: ['Sequences', 'Events', 'Instant feedback'],
    ctas: [{ label: 'Open the blocks', action: 'blocks' }],
  },
  {
    id: 'lab', group: 'learn', title: 'Robot Lab', color: '#2fb6a3', x: -26, z: 10, radius: 3.8,
    teaser: 'Teach robots to move, see and decide.',
    eyebrow: 'Stop 3 · What you learn',
    body: [
      'Give robots abilities — movement, vision, decisions — and watch them come alive. Behind the fun are the ideas every programmer uses.',
      'Events, conditions, loops, variables and debugging: the same concepts you’ll later write in Python or JavaScript.',
    ],
    chips: ['Logic', 'Loops', 'Sensors', 'Debugging'],
  },
  {
    id: 'arena', group: 'learn', title: 'Quest Arena', color: '#f2b632', x: -16, z: -14.5, radius: 4,
    teaser: 'Interactive courses that feel like a game.',
    eyebrow: 'Stop 4 · Interactive courses',
    body: [
      'Courses turn into quests: a short lesson, a hands-on challenge, instant feedback. Earn XP, level up and collect badges as you go — from your very first block to real code.',
    ],
    chips: ['Bite-size lessons', 'XP & levels', 'Badges'],
    courses: [
      { name: 'Blocks 101', level: 'Beginner', text: 'Your first program in 10 minutes.' },
      { name: 'Robots & Sensors', level: 'Beginner', text: 'Events, vision and decisions.' },
      { name: 'Game Maker', level: 'Intermediate', text: 'Build a playable mini-game.' },
      { name: 'From Blocks to Python', level: 'Advanced', text: 'Turn your blocks into real code.' },
    ],
    ctas: [{ label: 'Try a quest', action: 'meadow' }],
  },
  {
    id: 'school', group: 'community', title: 'School House', color: '#e2554f', x: 14, z: 19, radius: 3.8,
    teaser: 'Everything teachers need to run a class.',
    eyebrow: 'Stop 5 · For teachers & teams',
    body: [
      'Bring Sprout to your classroom, club or team. Ready-made lesson plans, a class dashboard and assignments that check themselves — no setup, works on any laptop or Chromebook.',
    ],
    chips: ['Lesson plans', 'Class dashboard', 'Auto-checked tasks'],
  },
  {
    id: 'cafe', group: 'community', title: 'Parents’ Café', color: '#a58bff', x: 25, z: 9, radius: 3.6,
    teaser: 'Safety, progress and plans — over coffee.',
    eyebrow: 'Stop 6 · Safety, progress & pricing',
    body: [
      'Safe by design: no ads, no chat with strangers, and you stay in control. Weekly progress reports show exactly what was learned.',
      'Free to start. Upgrade to Plus anytime to unlock every course and quest.',
    ],
    chips: ['No ads', 'Progress reports', 'Free plan'],
  },
  {
    id: 'park', group: 'community', title: 'Showcase Park', color: '#5aa832', x: 14, z: -18, radius: 3.8,
    teaser: 'Worlds built by the Sprout community.',
    eyebrow: 'Stop 7 · Community',
    body: [
      'Share what you build, remix other people’s worlds and get featured in the weekly showcase. Learning is better together.',
    ],
    chips: ['Share', 'Remix', 'Weekly showcase'],
  },
  {
    id: 'portal', group: 'community', title: 'Meadow Portal', color: '#8fd14f', x: 0, z: -39, radius: 3.6,
    teaser: 'Step through and start building.',
    eyebrow: 'Stop 8 · Start building',
    body: [
      'Ready? Step through the portal into the Meadow — your own sandbox to place objects, give robots abilities and build your first world.',
    ],
    chips: ['Free sandbox', 'Save your worlds'],
    ctas: [{ label: 'Enter the Meadow', action: 'meadow' }],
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
