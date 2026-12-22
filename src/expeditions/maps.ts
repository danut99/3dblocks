import type { Point } from '../world/terrain'

export type ExpeditionId = 'lantern-marsh' | 'cloudgarden'
export type Character = 'guide' | 'gardener' | 'mechanic' | 'traveler'
export type Site = Point & {
  id: string
  name: string
  kind: 'keeper' | 'supply' | 'lantern' | 'beacon' | 'vane' | 'observatory' | 'greenhouse' | 'secret' | 'sign' | 'switch' | 'tree' | 'flowers' | 'rocks' | 'pond' | 'butterflies' | 'grass' | 'grove' | 'blossoms' | 'boulders' | 'clearing' | BuildingKind
  character?: Character
  /** Which way a building faces, in degrees. */
  turn?: number
  /** How wide a pond or bunch is, as a radius. */
  size?: number
  /** A chosen colour (#rrggbb) for trees, flowers and rocks; empty uses the island's own. */
  colour?: string
  text: string
  action: string
  result: string
  requires?: string[]
  locked?: string
  choices?: { options: string[]; answer: number }
}
export type BuildingKind = 'gate' | 'workshop' | 'atelier' | 'arena' | 'clubhouse' | 'cafe' | 'park' | 'portal' | 'bench' | 'hedge' | 'flowerbed'
  | 'football' | 'tennis' | 'playground' | 'house' | 'shop' | 'lighthouse' | 'windmill' | 'gazebo'
/** Buildings and parks from the main island. They set the scene but can't be used. */
export const buildingKinds: ReadonlySet<string> = new Set<BuildingKind>([
  'gate', 'workshop', 'atelier', 'arena', 'clubhouse', 'cafe', 'park', 'portal', 'bench', 'hedge', 'flowerbed', 'football', 'tennis', 'playground', 'house', 'shop', 'lighthouse', 'windmill', 'gazebo',
])
/** How far a building reaches from its middle; scenery keeps clear of it. Sports grounds are bigger than houses. */
export const footprint = (kind: string) => kind === 'football' ? 10.5 : kind === 'tennis' ? 7.4 : 6.5
export const scenery: ReadonlySet<string> = new Set(['tree', 'flowers', 'rocks', 'pond', 'butterflies', 'grass', 'grove', 'blossoms', 'boulders', 'clearing', ...buildingKinds])
/** Buildings only become something to talk to once you give them a message. */
export const interactive = ({ kind, text }: Site) => !scenery.has(kind) || (buildingKinds.has(kind) && text.trim() !== '')
export const reachOf = ({ kind }: Site) => buildingKinds.has(kind) ? footprint(kind) - 1.3 : reach
/** Pieces with a radius, and how wide they start. */
export const radiusKinds: Readonly<Record<string, number>> = { pond: 4, grove: 4, blossoms: 3, boulders: 2.5, clearing: 4 }
/** Pieces you can recolour, and which swatch set they use. */
export const colourKinds: Readonly<Record<string, 'trees' | 'flowers' | 'rocks'>> = {
  tree: 'trees', grove: 'trees', flowers: 'flowers', blossoms: 'flowers', rocks: 'rocks', boulders: 'rocks',
}
export type SceneryAmount = 'none' | 'few' | 'normal' | 'lots'
export type River = { id?: string; from: Point; to: Point; width: number }
export type IslandShape = 'pebble' | 'round' | 'cove' | 'jagged'
export type IslandTerrain = 'plain' | 'grass' | 'meadow' | 'flowers' | 'forest' | 'rocky'
export type IslandStyle = 'main' | 'cloudgarden' | 'lantern-marsh' | 'meadow' | 'sand' | 'snow'
export type Island = Point & { id?: string; rx: number; rz: number; shape?: IslandShape; terrain?: IslandTerrain; style?: IslandStyle; amount?: SceneryAmount; variation?: number }
export type Crossing = { id?: string; from: Point; to: Point; requires?: string[] }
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
  rivers?: River[]
  roads?: River[]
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
    spawn: { x: 0, z: 16 },
    palette: { sky: '#23365d', fog: '#394b70', ground: '#426c63', edge: '#69a78c', stone: '#233f49', trail: '#94aa87', light: '#ffd7a0' },
    islands: [
      { x: 0, z: 14, rx: 7.2, rz: 5.6, shape: 'round', terrain: 'meadow' },
      { x: 0, z: -3, rx: 6.4, rz: 5.2, shape: 'pebble', terrain: 'forest' },
      { x: -15, z: -2, rx: 5.2, rz: 5.4, shape: 'cove', terrain: 'flowers' },
      { x: 15, z: -1, rx: 5.3, rz: 5.5, shape: 'jagged', terrain: 'rocky' },
      { x: 0, z: -20, rx: 6.4, rz: 5, shape: 'cove', terrain: 'rocky' },
    ],
    crossings: [
      crossing(0, 9, 0, 1), crossing(-5, -2.5, -10.5, -2), crossing(5, -2.5, 10.5, -1.5),
      crossing(0, -7, 0, -16, ['west-light', 'east-light']),
    ],
    sites: [
      { id: 'rill', name: 'Rill, the ferry keeper', kind: 'keeper', x: -2, z: 13, action: 'Talk to Rill',
        text: '“The fog came in before I could refill the lamps. There’s a tin of oil by the landing. Light both banks and the tower bridge will unfold.”',
        result: 'Rill says to take the oil from the landing, then relight both banks.' },
      { id: 'oil', name: 'Oil chest', kind: 'supply', x: 4, z: 13, action: 'Take the lamp oil',
        text: 'A tin of lamp oil is wrapped in dry cloth. Rill has marked the lid with two little flames.',
        result: 'Lamp oil packed. Follow the boardwalk north, then look for the lanterns on either bank.' },
      { id: 'west-light', name: 'Willow lantern', kind: 'lantern', x: -16, z: -2, action: 'Light the Willow lantern', requires: ['oil'],
        locked: 'The wick is dry. Take the oil from the chest at the landing.',
        text: 'A willow branch knocks softly against the glass. The ferry needs a light on this bank.',
        result: 'The Willow lantern is burning. Its reflection marks the west bank.' },
      { id: 'east-light', name: 'Reed lantern', kind: 'lantern', x: 16, z: -1, action: 'Light the Reed lantern', requires: ['oil'],
        locked: 'The wick is dry. Take the oil from the chest at the landing.',
        text: 'Something has been sheltering in this lamp. A tiny moth slips out as you lift the cover.',
        result: 'The Reed lantern is burning. Its reflection marks the east bank.' },
      { id: 'tower', name: 'Ferry signal tower', kind: 'beacon', x: 0, z: -21, action: 'Send the ferry signal', requires: ['west-light', 'east-light'],
        locked: 'The tower needs both bank lanterns.',
        text: 'The two lanterns are reflected in the tower glass. Pull the brass handle to tell the ferry the channel is clear.',
        result: 'The ferry sounds its bell. A passenger on deck holds up a packet of seeds addressed to the Cloudgarden.' },
      { id: 'ticket', name: 'Waterlogged ferry ticket', kind: 'secret', x: -16, z: 2, action: 'Read the old ticket',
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
    spawn: { x: 0, z: 16 },
    palette: { sky: '#b0b4e8', fog: '#e3b9dd', ground: '#80ad88', edge: '#c5db9d', stone: '#7775aa', trail: '#dfcaac', light: '#fff3d4' },
    islands: [
      { x: 0, z: 14, rx: 6.5, rz: 5.4, shape: 'round', terrain: 'flowers' },
      { x: -2, z: -1, rx: 6.8, rz: 5.2, shape: 'pebble', terrain: 'meadow' },
      { x: -17, z: -6, rx: 5.6, rz: 5.5, shape: 'jagged', terrain: 'rocky' },
      { x: 16, z: 2, rx: 5.8, rz: 5.2, shape: 'cove', terrain: 'forest' },
      { x: 2, z: -19, rx: 6.6, rz: 5.2, shape: 'round', terrain: 'flowers' },
      { x: -26, z: -18, rx: 3.8, rz: 3.8, shape: 'pebble', terrain: 'forest' },
    ],
    crossings: [
      crossing(-1.5, 9, -1.5, 3), crossing(-6, -3, -12.5, -5.2), crossing(3.5, 0.5, 11.5, 1.7),
      crossing(-1, -4.5, 1, -15, ['west-vane', 'east-vane']), crossing(-20, -9.5, -22.7, -16),
    ],
    sites: [
      { id: 'pip', name: 'Pip, the sky gardener', kind: 'keeper', x: -3, z: 13, action: 'Talk to Pip',
        text: '“The greenhouse has lost its mooring. Align the two vanes to bring the wind bridge back. I left my weather notes out where I was working.”',
        result: 'Pip is looking for the right wind. Check the lookout on the west ridge and the ribbons on the east deck.' },
      { id: 'lookout', name: 'Weather lookout', kind: 'observatory', x: -17, z: -3, action: 'Read the lookout notes',
        text: 'Pip’s notebook is wedged beneath the telescope. “West vane → Mountain. The ridge wind is the only one strong enough to lift the bridge.”',
        result: 'Aim the west vane towards the mountains.' },
      { id: 'west-vane', name: 'West wind vane', kind: 'vane', x: -18, z: -8, action: 'Set the west vane', requires: ['lookout'],
        locked: 'Check the notebook under the telescope on this ridge for the west vane’s setting.',
        text: 'The markings on the vane match the lookout’s weather notes. Which way should it face?',
        choices: { options: ['Towards the marsh', 'Towards the mountains', 'Towards the sun'], answer: 1 },
        result: 'The west vane catches the ridge wind and begins turning steadily.' },
      { id: 'ribbons', name: 'Ribbon deck', kind: 'observatory', x: 16, z: 5, action: 'Read the ribbon tags',
        text: 'The longest ribbon points down towards the marsh. Its tag reads “East vane → Marsh wind. Brings the rain our seeds need.”',
        result: 'Aim the east vane towards the marsh.' },
      { id: 'east-vane', name: 'East wind vane', kind: 'vane', x: 17, z: 0, action: 'Set the east vane', requires: ['ribbons'],
        locked: 'Read the tags on the nearby ribbon deck for the east vane’s setting.',
        text: 'The vane wobbles in the breeze. The ribbons on this deck tell you which wind the greenhouse needs.',
        choices: { options: ['Towards the marsh', 'Towards the mountains', 'Towards the sun'], answer: 0 },
        result: 'The east vane catches the marsh breeze. The air smells like rain.' },
      { id: 'greenhouse', name: 'The floating greenhouse', kind: 'greenhouse', x: 2, z: -20, action: 'Sow Pip’s sky seeds', requires: ['west-vane', 'east-vane'],
        locked: 'The greenhouse is still adrift. Set both wind vanes.',
        text: 'The wind bridge is holding. A packet of sky seeds sits beside the empty planter, still stamped with the ferry mark.',
        result: 'Leaves unfurl along the greenhouse roof. Pip has somewhere to grow the next packet of seeds.' },
      { id: 'nest', name: 'Nest beneath the windbreak', kind: 'secret', x: -27, z: -19, action: 'Look beneath the windbreak',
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

export type IslandLook = { name: string; mark: string; ground: string; edge: string; stone: string; trail: string; cloud: boolean }
/** What an island is made of. Each island can pick its own, whatever the world is. */
export const islandLooks: Record<IslandStyle, IslandLook> = {
  main: { name: 'Main island', mark: '🏝️', cloud: false, ground: '#85c864', edge: '#6fae4c', stone: '#8a7560', trail: '#e3cf95' },
  cloudgarden: { name: 'Cloudgarden', mark: '☁️', cloud: true, ...pickLook(expeditions.cloudgarden.palette) },
  'lantern-marsh': { name: 'Lantern Marsh', mark: '🏮', cloud: false, ...pickLook(expeditions['lantern-marsh'].palette) },
  meadow: { name: 'Meadow', mark: '🌿', cloud: false, ground: '#6fae5c', edge: '#b4dc7a', stone: '#6d6a7c', trail: '#e6d8ad' },
  sand: { name: 'Sand', mark: '🏖️', cloud: false, ground: '#e3c98e', edge: '#f4e6b8', stone: '#b08a5a', trail: '#f7edcc' },
  snow: { name: 'Snow', mark: '❄️', cloud: false, ground: '#e6eff4', edge: '#ffffff', stone: '#8fa7b8', trail: '#cadce8' },
}
function pickLook({ ground, edge, stone, trail }: Expedition['palette']) { return { ground, edge, stone, trail } }
export const islandLook = (island: Island, world: ExpeditionId) => islandLooks[island.style ?? world]

export const expeditionIds = Object.keys(expeditions) as ExpeditionId[]
export const expeditionPath = (id?: ExpeditionId) => id ? '/expeditions/' + id : '/expeditions'
export const complete = (requires: readonly string[] | undefined, found: readonly string[]) =>
  !requires || requires.every((id) => found.includes(id))
export const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z)
export const bridgeWidth = 2.8
export const reach = 2.35
export const shoreline = (island: Island, angle: number) => {
  const phase = island.x * 0.3 + island.z * 0.17
  const bump = Math.sin(angle * 3 + phase) * 0.08 + Math.cos(angle * 5 - phase) * 0.05
  switch (island.shape) {
    case 'round': return 0.98 + bump * 0.35
    case 'cove': return 0.97 + bump * 0.55 - Math.max(0, Math.cos(angle - 0.7)) ** 5 * 0.2
    case 'jagged': return 0.96 + Math.sin(angle * 8 + phase) * 0.055 + bump * 0.45
    default: return 1 + bump
  }
}

export function loadDiscoveries(map: Expedition): string[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem('sprout.expedition.' + map.id) ?? 'null')
    return Array.isArray(saved) ? map.sites.filter(({ id }) => saved.includes(id)).map(({ id }) => id) : []
  } catch { return [] }
}

/** A gently winding line from one end of a river to the other, shared by drawing and walking. */
export function riverPoints({ from, to }: River, steps = 28, bend = 1): Point[] {
  const length = distance(from, to) || 1
  const nx = -(to.z - from.z) / length
  const nz = (to.x - from.x) / length
  const sway = Math.min(1.1, length * 0.05) * bend
  return Array.from({ length: steps + 1 }, (_, i) => {
    const t = i / steps
    const offset = Math.sin(t * Math.PI * 3) * Math.sin(t * Math.PI) * sway
    return { x: from.x + (to.x - from.x) * t + nx * offset, z: from.z + (to.z - from.z) * t + nz * offset }
  })
}

type RiverLine = { line: Point[]; half: number }
const riverLine = (river: River): RiverLine => ({ line: riverPoints(river), half: river.width / 2 })
function inRiver(lines: readonly RiverLine[], { x, z }: Point) {
  return lines.some(({ line, half }) => line.some((a, i) => {
    const b = line[i + 1]
    if (!b) return false
    const dx = b.x - a.x
    const dz = b.z - a.z
    const along = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1)))
    return Math.hypot(x - a.x - dx * along, z - a.z - dz * along) <= half
  }))
}

export function makeGround(map: Expedition, found: readonly string[]) {
  const bridges = map.crossings.filter((bridge) => complete(bridge.requires, found))
  const rivers = (map.rivers ?? []).map(riverLine)
  const ponds = map.sites.filter(({ kind }) => kind === 'pond')
  return (point: Point) => (map.islands.some((island) => {
    const { x, z } = point
    const dx = (x - island.x) / island.rx
    const dz = (z - island.z) / island.rz
    return Math.hypot(dx, dz) <= shoreline(island, Math.atan2(dz, dx)) - 0.015
  }) && !inRiver(rivers, point) && !ponds.some((pond) => Math.hypot(point.x - pond.x, point.z - pond.z) <= (pond.size ?? radiusKinds.pond))) || bridges.some(({ from, to }) => {
    const { x, z } = point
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
