import type { Point } from '../world/terrain'

export type ExpeditionId = 'lantern-marsh' | 'cloudgarden'
export type Character = 'guide' | 'gardener' | 'mechanic' | 'traveler'
export type Site = Point & {
  id: string
  name: string
  kind: 'keeper' | 'supply' | 'lantern' | 'beacon' | 'vane' | 'observatory' | 'greenhouse' | 'secret' | 'sign' | 'switch' | 'tree' | 'flowers' | 'rocks'
  character?: Character
  text: string
  action: string
  result: string
  requires?: string[]
  locked?: string
  choices?: { options: string[]; answer: number }
}
export const interactive = ({ kind }: Site) => kind !== 'tree' && kind !== 'flowers' && kind !== 'rocks'
export type Island = Point & { rx: number; rz: number }
export type Crossing = { from: Point; to: Point; requires?: string[] }
export type Expedition = {
  id: ExpeditionId
  name: string
  introduction: string
  invitation: string
  accent: string
  spawn: Point
  palette: { sky: string; fog: string; ground: string; edge: string; stone: string; trail: string; light: string }
  islands: Island[]
  crossings: Crossing[]
  sites: Site[]
  goals: { text: string; sites: string[] }[]
  finale: string
  next: ExpeditionId
}

const crossing = (x1: number, z1: number, x2: number, z2: number, requires?: string[]): Crossing =>
  ({ from: { x: x1, z: z1 }, to: { x: x2, z: z2 }, requires })

export const expeditions: Record<ExpeditionId, Expedition> = {
  'lantern-marsh': {
    id: 'lantern-marsh', name: 'Lantern Marsh', accent: '#ffcf83', next: 'cloudgarden',
    invitation: 'A ferry has lost its way in the fog. Follow the boardwalks and find out why its signal went dark.',
    introduction: 'The last ferry is still out in the fog. Rill, the keeper at the landing, is waiting for someone to help.',
    spawn: { x: 0, z: 15 },
    palette: { sky: '#23365d', fog: '#394b70', ground: '#426c63', edge: '#69a78c', stone: '#233f49', trail: '#94aa87', light: '#ffd7a0' },
    islands: [
      { x: 0, z: 13, rx: 8, rz: 6 }, { x: 0, z: -2, rx: 7, rz: 6 },
      { x: -13, z: 0, rx: 6.5, rz: 6 }, { x: 13, z: 0, rx: 6.5, rz: 6 },
      { x: 0, z: -17, rx: 7.5, rz: 5.5 },
    ],
    crossings: [
      crossing(0, 9, 0, 2), crossing(-4, -2, -9, 0), crossing(4, -2, 9, 0),
      crossing(0, -6, 0, -14, ['west-light', 'east-light']),
    ],
    sites: [
      { id: 'rill', name: 'Rill, the ferry keeper', kind: 'keeper', x: -2, z: 12, action: 'Talk to Rill',
        text: '“The fog came in before I could refill the lamps. There’s a tin of oil by the landing. Light both banks and the tower bridge will unfold.”',
        result: 'Rill says to take the oil from the landing, then relight both banks.' },
      { id: 'oil', name: 'Oil chest', kind: 'supply', x: 4, z: 12, action: 'Take the lamp oil',
        text: 'A tin of lamp oil is wrapped in dry cloth. Rill has marked the lid with two little flames.',
        result: 'Lamp oil packed. Follow the boardwalk north, then look for the lanterns on either bank.' },
      { id: 'west-light', name: 'Willow lantern', kind: 'lantern', x: -14, z: -1, action: 'Light the Willow lantern', requires: ['oil'],
        locked: 'The wick is dry. Take the oil from the chest at the landing.',
        text: 'A willow branch knocks softly against the glass. The ferry needs a light on this bank.',
        result: 'The Willow lantern is burning. Its reflection marks the west bank.' },
      { id: 'east-light', name: 'Reed lantern', kind: 'lantern', x: 14, z: -1, action: 'Light the Reed lantern', requires: ['oil'],
        locked: 'The wick is dry. Take the oil from the chest at the landing.',
        text: 'Something has been sheltering in this lamp. A tiny moth slips out as you lift the cover.',
        result: 'The Reed lantern is burning. Its reflection marks the east bank.' },
      { id: 'tower', name: 'Ferry signal tower', kind: 'beacon', x: 0, z: -18, action: 'Send the ferry signal', requires: ['west-light', 'east-light'],
        locked: 'The tower needs both bank lanterns.',
        text: 'The two lanterns are reflected in the tower glass. Pull the brass handle to tell the ferry the channel is clear.',
        result: 'The ferry sounds its bell. A passenger on deck holds up a packet of seeds addressed to the Cloudgarden.' },
      { id: 'ticket', name: 'Waterlogged ferry ticket', kind: 'secret', x: -15, z: 4, action: 'Read the old ticket',
        text: 'Under a bent reed lies a ticket stamped MARSH → CLOUDGARDEN. On the back, someone has drawn a greenhouse in bloom.',
        result: 'The very first ferry carried seeds uphill. The old ticket still smells faintly of mint.' },
    ],
    goals: [
      { text: 'The last ferry is lost in the fog. Talk to Rill at the landing.', sites: ['rill'] },
      { text: 'Find the lamp oil at the ferry landing.', sites: ['oil'] },
      { text: 'Follow the boardwalk to the west and east banks. Relight both lanterns.', sites: ['west-light', 'east-light'] },
      { text: 'Cross the open tower bridge to the north and signal the ferry.', sites: ['tower'] },
    ],
    finale: 'The Last Ferry',
  },
  cloudgarden: {
    id: 'cloudgarden', name: 'Cloudgarden', accent: '#c7ed99', next: 'lantern-marsh',
    invitation: 'A greenhouse is drifting above a sea of clouds. Read the weather notes and guide the wind back to its garden.',
    introduction: 'Pip has seeds ready, but the greenhouse has drifted out of reach. The old wind vanes might bring it back.',
    spawn: { x: 0, z: 15 },
    palette: { sky: '#b0b4e8', fog: '#e3b9dd', ground: '#80ad88', edge: '#c5db9d', stone: '#7775aa', trail: '#dfcaac', light: '#fff3d4' },
    islands: [
      { x: 0, z: 13, rx: 7.5, rz: 6.5 }, { x: -2, z: 0, rx: 8, rz: 5.5 },
      { x: -14, z: -6, rx: 6.5, rz: 6.5 }, { x: 13, z: 2, rx: 7, rz: 6 },
      { x: 2, z: -16, rx: 8, rz: 6 }, { x: -23, z: -15, rx: 4.2, rz: 4.5 },
    ],
    crossings: [
      crossing(-2, 9, -2, 3), crossing(-7, -2, -11, -5), crossing(4, 1, 9, 2),
      crossing(-1, -3, 1, -13, ['west-vane', 'east-vane']), crossing(-16, -9, -22, -14),
    ],
    sites: [
      { id: 'pip', name: 'Pip, the sky gardener', kind: 'keeper', x: -3, z: 12, action: 'Talk to Pip',
        text: '“The greenhouse has lost its mooring. Align the two vanes to bring the wind bridge back. I left my weather notes out where I was working.”',
        result: 'Pip is looking for the right wind. Check the lookout on the west ridge and the ribbons on the east deck.' },
      { id: 'lookout', name: 'Weather lookout', kind: 'observatory', x: -14, z: -3, action: 'Read the lookout notes',
        text: 'Pip’s notebook is wedged beneath the telescope. “West vane → Mountain. The ridge wind is the only one strong enough to lift the bridge.”',
        result: 'Aim the west vane towards the mountains.' },
      { id: 'west-vane', name: 'West wind vane', kind: 'vane', x: -15, z: -8, action: 'Set the west vane', requires: ['lookout'],
        locked: 'Check the notebook under the telescope on this ridge for the west vane’s setting.',
        text: 'The markings on the vane match the lookout’s weather notes. Which way should it face?',
        choices: { options: ['Towards the marsh', 'Towards the mountains', 'Towards the sun'], answer: 1 },
        result: 'The west vane catches the ridge wind and begins turning steadily.' },
      { id: 'ribbons', name: 'Ribbon deck', kind: 'observatory', x: 13, z: 5, action: 'Read the ribbon tags',
        text: 'The longest ribbon points down towards the marsh. Its tag reads “East vane → Marsh wind. Brings the rain our seeds need.”',
        result: 'Aim the east vane towards the marsh.' },
      { id: 'east-vane', name: 'East wind vane', kind: 'vane', x: 15, z: 0, action: 'Set the east vane', requires: ['ribbons'],
        locked: 'Read the tags on the nearby ribbon deck for the east vane’s setting.',
        text: 'The vane wobbles in the breeze. The ribbons on this deck tell you which wind the greenhouse needs.',
        choices: { options: ['Towards the marsh', 'Towards the mountains', 'Towards the sun'], answer: 0 },
        result: 'The east vane catches the marsh breeze. The air smells like rain.' },
      { id: 'greenhouse', name: 'The floating greenhouse', kind: 'greenhouse', x: 2, z: -17, action: 'Sow Pip’s sky seeds', requires: ['west-vane', 'east-vane'],
        locked: 'The greenhouse is still adrift. Set both wind vanes.',
        text: 'The wind bridge is holding. A packet of sky seeds sits beside the empty planter, still stamped with the ferry mark.',
        result: 'Leaves unfurl along the greenhouse roof. Pip has somewhere to grow the next packet of seeds.' },
      { id: 'nest', name: 'Nest beneath the windbreak', kind: 'secret', x: -24, z: -16, action: 'Look beneath the windbreak',
        text: 'A little nest holds a bent teaspoon and three silver threads. Someone has been collecting scraps from the garden.',
        result: 'The garden’s first resident has started building a home of its own.' },
    ],
    goals: [
      { text: 'The greenhouse has drifted away. Talk to Pip at the landing.', sites: ['pip'] },
      { text: 'Read the weather clues and set the vanes on the west ridge and east deck.', sites: ['west-vane', 'east-vane'] },
      { text: 'Take the wind bridge north to the greenhouse and sow the seeds.', sites: ['greenhouse'] },
    ],
    finale: 'The Garden That Came Home',
  },
}

export const expeditionIds = Object.keys(expeditions) as ExpeditionId[]
export const expeditionPath = (id?: ExpeditionId) => id ? '/expeditions/' + id : '/expeditions'
export const complete = (requires: readonly string[] | undefined, found: readonly string[]) =>
  !requires || requires.every((id) => found.includes(id))
export const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z)
export const bridgeWidth = 2.8
export const reach = 2.35
export const shoreline = (island: Island, angle: number) =>
  1 + Math.sin(angle * 3 + island.x * 0.3) * 0.08 + Math.cos(angle * 5 + island.z * 0.3) * 0.05

export function loadDiscoveries(map: Expedition): string[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem('sprout.expedition.' + map.id) ?? 'null')
    return Array.isArray(saved) ? map.sites.filter(({ id }) => saved.includes(id)).map(({ id }) => id) : []
  } catch { return [] }
}

export function makeGround(map: Expedition, found: readonly string[]) {
  const bridges = map.crossings.filter((bridge) => complete(bridge.requires, found))
  return ({ x, z }: Point) => map.islands.some((island) => {
    const dx = (x - island.x) / island.rx
    const dz = (z - island.z) / island.rz
    return Math.hypot(dx, dz) <= shoreline(island, Math.atan2(dz, dx)) - 0.015
  }) || bridges.some(({ from, to }) => {
    const dx = to.x - from.x
    const dz = to.z - from.z
    const along = ((x - from.x) * dx + (z - from.z) * dz) / (dx * dx + dz * dz)
    return along >= 0 && along <= 1 && Math.hypot(x - from.x - dx * along, z - from.z - dz * along) <= bridgeWidth / 2
  })
}

// Sample the same ground used by manual movement so click-to-walk respects closed crossings.
export function walkRoute(from: Point, to: Point, ground: (p: Point) => boolean): Point[] | null {
  if (!ground(to)) return null
  const clear = (a: Point, b: Point) => {
    const steps = Math.ceil(distance(a, b) * 4)
    for (let i = 1; i < steps; i++) {
      if (!ground({ x: a.x + (b.x - a.x) * i / steps, z: a.z + (b.z - a.z) * i / steps })) return false
    }
    return true
  }
  if (clear(from, to)) return [to]
  const keyOf = ({ x, z }: Point) => x + ',' + z
  const grid = { x: Math.round(from.x), z: Math.round(from.z) }
  const queue: { p: Point; last: number }[] = [{ p: from, last: -1 }]
  const seen = new Set([keyOf(from)])
  for (let i = 0; i < queue.length; i++) {
    const { p } = queue[i]
    if (distance(p, to) < 2 && clear(p, to)) {
      const path = [to]
      for (let j = i; j > 0; j = queue[j].last) path.unshift(queue[j].p)
      const waypoints: Point[] = []
      let start = from
      for (let j = 0; j < path.length; j++) {
        if (j < path.length - 1 && clear(start, path[j + 1])) continue
        start = path[j]
        waypoints.push(start)
      }
      return waypoints
    }
    const start = i === 0 ? grid : p
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
      const next = { x: start.x + dx, z: start.z + dz }
      const key = keyOf(next)
      if (seen.has(key) || !ground(next) || !clear(p, next)) continue
      seen.add(key)
      queue.push({ p: next, last: i })
    }
  }
  return null
}
