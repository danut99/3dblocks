import type { Point } from '../world/terrain'
import { businessFurniture, businessRoomKinds, isBusinessRoom } from './businessRooms'
import type { BusinessRoomKind } from './businessRooms'

export type ExpeditionId = 'lantern-marsh' | 'cloudgarden'
export type Character = 'guide' | 'gardener' | 'mechanic' | 'traveler'
export type Site = Point & {
  id: string
  name: string
  kind: 'keeper' | 'supply' | 'lantern' | 'beacon' | 'vane' | 'observatory' | 'greenhouse' | 'secret' | 'sign' | 'booking' | 'switch' | 'tree' | 'flowers' | 'rocks' | 'pond' | 'butterflies' | 'grass' | 'grove' | 'blossoms' | 'boulders' | 'clearing'
    | 'pine' | 'palm' | 'willow' | 'cherry' | 'bush' | 'flowerbush' | 'lilies' | 'lake' | 'puddle' | DecorKind | BuildingKind | GroupKind
  character?: Character
  /** Several of the same thing laid out together; only for group kinds. */
  group?: Group
  /** Group members visible in the current layout. The saved group keeps its full count. */
  visibleMembers?: Site[]
  /** Which way a building faces, in degrees. */
  turn?: number
  /** Legacy radius used by ponds and by lake projects saved before width/depth were added. */
  size?: number
  /** Lake dimensions are full width and depth; old projects fall back to `size` as a radius. */
  width?: number
  depth?: number
  lakeShape?: IslandShape
  outline?: number[]
  /** A chosen colour (#rrggbb) for trees, flowers and rocks; empty uses the island's own. */
  colour?: string
  /** How much bigger or smaller a sports ground is drawn than its standard size. */
  scale?: number
  /** Show a label for it on the island map, even if it has nothing to read. */
  marker?: boolean
  /** Visitor arrival offset in the landmark's own frame. */
  arrival?: Point
  followRoad?: boolean
  /** Height multiplier for scenery. The ground footprint stays the same. */
  heightScale?: number
  text: string
  action: string
  result: string
  requires?: string[]
  locked?: string
  choices?: { options: string[]; answer: number }
  services?: string[]
}
export type BuildingKind = 'gate' | 'workshop' | 'atelier' | 'arena' | 'clubhouse' | 'cafe' | 'park' | 'portal' | 'bench' | 'hedge' | 'flowerbed'
  | 'football' | 'tennis' | 'playground' | 'house' | 'shop' | 'lighthouse' | 'windmill' | 'gazebo' | 'shed' | 'boathouse' | 'clubmodern' | 'basketball' | 'padel' | BusinessRoomKind
/** Small outdoor things: fences, furniture, lights, boats. Scenery you can turn, without a message. */
export type DecorKind = 'fence' | 'wall' | 'gardengate' | 'posts' | 'hammock' | 'swing' | 'parasol' | 'lounger' | 'table' | 'stool' | 'beanbag' | 'fountain'
  | 'lamppost' | 'groundlamp' | 'campfire' | 'torch' | 'pontoon' | 'rowboat' | 'canoe' | 'sailboat' | 'pool'
  | 'lappool' | 'resortpool' | 'pergola' | 'parking' | 'palmrow' | 'floodlight'
export const decorKinds: ReadonlySet<string> = new Set<DecorKind>([
  'fence', 'wall', 'gardengate', 'posts', 'hammock', 'swing', 'parasol', 'lounger', 'table', 'stool', 'beanbag', 'fountain',
  'lamppost', 'groundlamp', 'campfire', 'torch', 'pontoon', 'rowboat', 'canoe', 'sailboat', 'pool',
  'lappool', 'resortpool', 'pergola', 'parking', 'palmrow', 'floodlight',
])
/** How a path looks on the ground. Older roads without one keep their lamp-lit avenue. */
export type PathStyle = 'avenue' | 'dirt' | 'gravel' | 'pavers' | 'deck' | 'stepping' | 'asphalt'
export const asphalt = '#4a4f57'
export type BridgeStyle = 'boardwalk' | 'arch' | 'rope' | 'stone'
/** The pool's water, in its own turned frame. */
export const poolSize = { w: 5, d: 3 }
/** Water you can't walk through, as rectangles in each piece's own turned frame. */
export const waterRects: Readonly<Record<string, { x: number; z: number; w: number; d: number }[]>> = {
  pool: [{ x: 0, z: 0, ...poolSize }],
  lappool: [{ x: 0, z: 0, w: 12, d: 6 }],
  resortpool: [{ x: -1.5, z: -1.5, w: 8, d: 4 }, { x: 1, z: 2.3, w: 3, d: 4.6 }],
}
/** How far big decor reaches from its middle, so automatic scenery keeps clear. */
export const decorReach: Readonly<Record<string, number>> = { pool: 4.2, lappool: 9, resortpool: 8.5, parking: 7.5, pergola: 3, palmrow: 4.5, fountain: 2.2 }
export const pontoonSize = { w: 1.8, d: 5 }
/** Buildings and parks from the main island. They set the scene but can't be used. */
export const buildingKinds: ReadonlySet<string> = new Set<BuildingKind>([
  'gate', 'workshop', 'atelier', 'arena', 'clubhouse', 'cafe', 'park', 'portal', 'bench', 'hedge', 'flowerbed', 'football', 'tennis', 'playground', 'house', 'shop', 'lighthouse', 'windmill', 'gazebo',
  'shed', 'boathouse', 'clubmodern', 'basketball', 'padel', ...businessRoomKinds,
])
/** How far a building reaches from its middle; scenery keeps clear of it. Sports grounds are bigger than houses. */
export const footprint = (kind: string) => kind === 'tennis' ? 13.5 : kind === 'padel' ? 12.5
  : kind === 'football' ? 10.5 : kind === 'clubmodern' || kind === 'basketball' ? 7.6
  : isBusinessRoom(kind) ? 4.5 : kind === 'shed' ? 3.4 : kind === 'boathouse' ? 4.6 : 6.5
export const scenery: ReadonlySet<string> = new Set(['tree', 'flowers', 'rocks', 'pond', 'butterflies', 'grass', 'grove', 'blossoms', 'boulders', 'clearing', 'trees', 'plants', 'stones', 'row',
  'pine', 'palm', 'willow', 'cherry', 'bush', 'flowerbush', 'lilies', 'lake', 'puddle', ...decorKinds, ...buildingKinds])
/** Buildings only become something to talk to once you give them a message. */
/** Talking to someone or reading a sign or building's message happens as soon as it opens; no extra button. */
export const usedOnOpen = (site: Pick<Site, 'kind' | 'choices' | 'arrival'>) => !site.choices &&
  (site.kind === 'keeper' || site.kind === 'sign' || buildingKinds.has(site.kind) || !!site.arrival && site.kind !== 'booking')

/** Pieces that get a label on the island map: everything you can use, plus anything marked by the builder. */
export const onIslandMap = (site: Site) => interactive(site) || !!site.marker || !!site.arrival
export const interactive = ({ kind, text, arrival }: Site) => !scenery.has(kind) || ((buildingKinds.has(kind) || !!arrival) && text.trim() !== '')
/** Sports grounds whose surface the player can resize, with the size each starts at. */
export const sportScales: Readonly<Record<string, number>> = { football: 1.5, tennis: 1, basketball: 1.4, padel: 1, playground: 1.3 }
export const scaleRange = [0.6, 2.5] as const
export const heightScaleKinds: ReadonlySet<string> = new Set(['tree', 'pine', 'palm', 'willow', 'cherry', 'trees', 'gate', 'gazebo', 'pergola'])
export const siteScale = (site: Pick<Site, 'kind' | 'scale'>) => site.scale ?? sportScales[site.kind] ?? 1
export const siteFootprint = (site: Pick<Site, 'kind' | 'scale'>) => footprint(site.kind) * siteScale(site)
export function interactionPoint(site: Site): Point {
  if (!site.arrival) return site
  const angle = -(site.turn ?? 0) * Math.PI / 180
  const { x, z } = site.arrival
  return { x: site.x + x * Math.cos(angle) + z * Math.sin(angle), z: site.z - x * Math.sin(angle) + z * Math.cos(angle) }
}

export const reachOf = (site: Site) => site.arrival ? 2.7 : buildingKinds.has(site.kind) ? siteFootprint(site) - 1.3
  : site.kind === 'keeper' && site.services?.length ? 3.25 : reach
/** Pieces with a radius, and how wide they start. */
export const radiusKinds: Readonly<Record<string, number>> = { pond: 4, lake: 8, puddle: 2, grove: 4, blossoms: 3, boulders: 2.5, clearing: 4 }
/** The widest each of those may grow; a lake can be a small sea. */
export const radiusMax = (kind: string) => kind === 'lake' ? 20 : kind === 'puddle' ? 4 : 10
export const radiusMin = (kind: string) => kind === 'puddle' ? 1 : 2
export const lakeShapes: [string, IslandShape][] = [['Smooth', 'pebble'], ['Round', 'round'], ['Cove', 'cove'], ['Jagged', 'jagged']]
export const lakeWidth = (lake: Pick<Site, 'width' | 'size'>) => lake.width ?? (lake.size ?? radiusKinds.lake) * 2
export const lakeDepth = (lake: Pick<Site, 'depth' | 'size'>) => lake.depth ?? (lake.size ?? radiusKinds.lake) * 2
export const outlineHandleCount = 12
export function outlineRadius(outline: number[] | undefined, angle: number, fallback: (angle: number) => number) {
  if (!outline?.length) return fallback(angle)
  const turn = ((angle % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)
  const position = turn / (Math.PI * 2) * outline.length
  const index = Math.floor(position)
  const first = outline[index]
  const second = outline[(index + 1) % outline.length]
  return first + (second - first) * (position - index)
}
export function lakeShoreline(shape: IslandShape, angle: number, outline?: number[]) {
  const bump = Math.sin(angle * 3 + 0.2) * 0.075 + Math.cos(angle * 5 - 0.4) * 0.045
  const base = () => {
    switch (shape) {
      case 'round': return 1
      case 'cove': return 1 + bump * 0.3 - Math.max(0, Math.cos(angle - 0.7)) ** 6 * 0.26
      case 'jagged': return 1 + Math.sin(angle * 8) * 0.065 + bump * 0.35
      default: return 1 + bump
    }
  }
  return outlineRadius(outline, angle, base)
}
export function lakeContains(lake: Site, point: Point, padding = 0) {
  const dx = (point.x - lake.x) / (lakeWidth(lake) / 2 + padding)
  const dz = (point.z - lake.z) / (lakeDepth(lake) / 2 + padding)
  return Math.hypot(dx, dz) <= lakeShoreline(lake.lakeShape ?? 'round', Math.atan2(dz, dx), lake.outline)
}
/** Pieces you can recolour, and which swatch set they use. */
export const colourKinds: Readonly<Record<string, 'trees' | 'flowers' | 'rocks' | 'fabric'>> = {
  trees: 'trees', plants: 'flowers', stones: 'rocks',
  tree: 'trees', grove: 'trees', flowers: 'flowers', blossoms: 'flowers', rocks: 'rocks', boulders: 'rocks',
  pine: 'trees', willow: 'trees', bush: 'trees', flowerbush: 'flowers', cherry: 'flowers',
  beanbag: 'fabric',
}

/** Groups: one block that places several trees, plants, rocks or fence pieces, laid out together. */
export type GroupKind = 'trees' | 'plants' | 'stones' | 'row'
export type GroupLayout = 'cluster' | 'row' | 'circle' | 'grid'
/** `type` is one member kind, or `mixed` for a random mix of the group's kinds. `gap` is the space left between neighbours. */
export type Group = { type: string; count: number; layout: GroupLayout; gap: number; seed: number }
export const groupLayouts: [string, GroupLayout][] = [['cluster', 'cluster'], ['in a row', 'row'], ['in a circle', 'circle'], ['in a grid', 'grid']]
/** What each group can hold: [label, member kind, how wide one is, default gap]. */
export const groupTypes: Readonly<Record<GroupKind, { mixed: boolean; types: [string, Site['kind'], number, number][] }>> = {
  trees: { mixed: true, types: [['Classic tree', 'tree', 1.6, 0.8], ['Pine', 'pine', 1.4, 0.8], ['Palm', 'palm', 1.6, 1], ['Willow', 'willow', 2.2, 0.6], ['Cherry blossom', 'cherry', 1.8, 0.7]] },
  plants: { mixed: true, types: [['Wildflowers', 'flowers', 1, 0.2], ['Green bush', 'bush', 1.1, 0.3], ['Flowering bush', 'flowerbush', 1.1, 0.3], ['Lilies & reeds', 'lilies', 1.2, 0.2]] },
  stones: { mixed: false, types: [['Rocks', 'rocks', 1.4, 0.3]] },
  row: { mixed: false, types: [['Wooden fence', 'fence', 3.15, 0], ['Stone wall', 'wall', 3.15, 0], ['Hedge', 'hedge', 3, 0], ['Posts', 'posts', 3.6, 0],
    ['Lamp post', 'lamppost', 0.5, 3], ['Ground lantern', 'groundlamp', 0.4, 2], ['Torch', 'torch', 0.4, 2.5]] },
}
export const isGroupKind = (kind: string): kind is GroupKind => kind in groupTypes
export const groupCountRange = [1, 40] as const
export function defaultGroup(kind: GroupKind, type = groupTypes[kind].types[0][1] as string, count = 1, layout: GroupLayout = 'cluster'): Group {
  return { type, count, layout, gap: groupGap(kind, type), seed: 0 }
}
/** A group's name, made from what it holds: "Pine", "5 × Pine", "Mixed trees". */
export function groupName(kind: GroupKind, group: Group) {
  const label = group.type === 'mixed' ? 'Mixed ' + kind : groupTypes[kind].types.find(([, id]) => id === group.type)?.[0] ?? groupTypes[kind].types[0][0]
  return group.count > 1 ? group.count + ' × ' + label : label
}
/** The gap a group starts with for a member type, so fences join up and lamps stand apart. */
export const groupGap = (kind: GroupKind, type: string) => groupTypes[kind].types.find(([, id]) => id === type)?.[3] ?? groupTypes[kind].types[0][3]

/** A repeatable pseudo-random number from a few inputs, so a group keeps its look while you edit. */
function groupHash(...values: number[]) {
  let h = 2166136261
  for (const value of values) { h ^= Math.floor(value * 1000) | 0; h = Math.imul(h, 16777619) }
  h ^= h >>> 13
  h = Math.imul(h, 0x5bd1e995)
  h ^= h >>> 15
  return (h >>> 0) / 4294967296
}

const groupCache = new WeakMap<object, Site[]>()
/** Every piece a group places, as ordinary scenery in world coordinates (turned with the group). */
export function groupMembers(site: Pick<Site, 'id' | 'kind' | 'x' | 'z' | 'turn' | 'colour' | 'group' | 'name' | 'visibleMembers'>): Site[] {
  if (site.visibleMembers) return site.visibleMembers
  const cached = groupCache.get(site)
  if (cached) return cached
  const members = layOutGroup(site)
  groupCache.set(site, members)
  return members
}

function layOutGroup(site: Pick<Site, 'id' | 'kind' | 'x' | 'z' | 'turn' | 'colour' | 'group' | 'name'>): Site[] {
  if (!site.group || !isGroupKind(site.kind)) return []
  const { types, mixed } = groupTypes[site.kind]
  const { count: wanted, layout, gap, seed } = site.group
  const count = Math.max(groupCountRange[0], Math.min(groupCountRange[1], Math.round(wanted) || 1))
  const pool = mixed && site.group.type === 'mixed' ? types : types.filter(([, id]) => id === site.group!.type)
  const picks = pool.length ? pool : [types[0]]
  const step = Math.max(...picks.map(([, , width]) => width)) + Math.max(0, gap)
  const natural = site.kind !== 'row'
  const kindOf = (i: number) => picks.length === 1 ? picks[0][1] : picks[Math.floor(groupHash(seed, i, 7) * picks.length) % picks.length][1]
  // Positions before the group's own turn, with each piece's turn in radians (fences follow the line they make).
  const spots: { x: number; z: number; angle: number }[] = []
  if (count === 1) spots.push({ x: 0, z: 0, angle: 0 })
  else if (layout === 'row') for (let i = 0; i < count; i++) spots.push({ x: (i - (count - 1) / 2) * step, z: 0, angle: 0 })
  else if (layout === 'circle') {
    const radius = Math.max(step * count / (Math.PI * 2), step * 0.75)
    for (let i = 0; i < count; i++) {
      const a = i / count * Math.PI * 2
      spots.push({ x: Math.cos(a) * radius, z: Math.sin(a) * radius, angle: -a - Math.PI / 2 })
    }
  } else if (layout === 'grid') {
    const columns = Math.ceil(Math.sqrt(count))
    const rows = Math.ceil(count / columns)
    for (let i = 0; i < count; i++) {
      const column = i % columns
      const row = Math.floor(i / columns)
      const inRow = row === rows - 1 ? count - row * columns : columns
      spots.push({ x: (column - (inRow - 1) / 2) * step, z: (row - (rows - 1) / 2) * step, angle: 0 })
    }
  } else {
    // A loose, natural clump: random spots inside a circle that grows with the count, never too close together.
    const radius = step * Math.sqrt(count) * 0.62
    for (let i = 0; spots.length < count; i++) {
      const a = groupHash(seed, i, 1) * Math.PI * 2
      const d = Math.sqrt(groupHash(seed, i, 2)) * radius * (1 + Math.floor(i / (count * 12)) * 0.25)
      const p = { x: Math.cos(a) * d, z: Math.sin(a) * d, angle: groupHash(seed, i, 3) * Math.PI * 2 }
      if (i < count * 60 && spots.some((other) => Math.hypot(p.x - other.x, p.z - other.z) < step * 0.92)) continue
      spots.push(p)
    }
  }
  const turn = -(site.turn ?? 0) * Math.PI / 180
  const cos = Math.cos(turn)
  const sin = Math.sin(turn)
  return spots.map((spot, i) => {
    // A little wobble keeps rows and grids of plants from looking machine-made.
    const wobble = natural && layout !== 'cluster' && count > 1 ? step * 0.12 : 0
    const x = spot.x + (groupHash(seed, i, 4) - 0.5) * wobble
    const z = spot.z + (groupHash(seed, i, 5) - 0.5) * wobble
    const kind = kindOf(i)
    return {
      id: site.id + '#' + i, name: site.name, kind, text: '', action: '', result: '',
      x: site.x + x * cos + z * sin, z: site.z - x * sin + z * cos,
      turn: ((-(turn + spot.angle) * 180 / Math.PI) % 360 + 360) % 360,
      ...(site.colour && colourKinds[kind] ? { colour: site.colour } : {}),
    }
  })
}
/** How far a group reaches from its middle, so automatic scenery keeps clear. */
export const groupReach = (site: Site) => Math.max(1.5, ...groupMembers(site).map((member) => Math.hypot(member.x - site.x, member.z - site.z) + 1.4))

export type SceneryAmount = 'none' | 'few' | 'normal' | 'lots'
export type River = { id?: string; from: Point; to: Point; width: number; style?: PathStyle; points?: Point[] }
export type IslandShape = 'pebble' | 'round' | 'cove' | 'jagged'
export type IslandTerrain = 'plain' | 'grass' | 'meadow' | 'flowers' | 'forest' | 'rocky'
export type IslandStyle = 'main' | 'cloudgarden' | 'lantern-marsh' | 'meadow' | 'sand' | 'snow'
/** The landing island's daytime sky, used for islands built in the Atelier's sky world. */
export const daySky = { sky: '#8fc4f2', fog: '#cfe8f8', dome: true, puffs: ['#ffffff', '#eef6ff'] as [string, string] }

export type Island = Point & { id?: string; rx: number; rz: number; shape?: IslandShape; terrain?: IslandTerrain; style?: IslandStyle; amount?: SceneryAmount; variation?: number; outline?: number[]; track?: boolean }
export type Crossing = { id?: string; from: Point; to: Point; requires?: string[]; style?: BridgeStyle }
export type Expedition = {
  id: ExpeditionId
  name: string
  introduction: string
  invitation: string
  accent: string
  spawn: Point
  spawnTurn?: number
  /** `dome` swaps the flat sea for a blue sky all round; `puffs` recolours the clouds under Cloudgarden islands. */
  palette: { sky: string; fog: string; ground: string; edge: string; stone: string; trail: string; light: string; dome?: boolean; puffs?: [string, string] }
  islands: Island[]
  crossings: Crossing[]
  rivers?: River[]
  roads?: River[]
  sites: Site[]
  goals: { text: string; sites: string[] }[]
  finale: string
  next: ExpeditionId
  /** Seats the explorer may sit on; every seat when left out. */
  seats?: string[]
  /** Whether the explorer can jump; yes when left out. */
  jump?: boolean
  startInMap?: boolean
  ambientParticles?: boolean
}

export const defaultSpawnTurn = 180
export const spawnHeading = (map: Expedition) => -(map.spawnTurn ?? defaultSpawnTurn) * Math.PI / 180

/** Pieces you can sit on, in the piece's own turned frame: the seat top, how far forward of the middle the sitter is
 * (so their back clears the backrest), and whether to lie along it instead (hammocks). */
export const seatKinds: Readonly<Record<string, { height: number; forward: number; lie?: boolean }>> = {
  bench: { height: 0.47, forward: 0.27 }, beanbag: { height: 0.6, forward: 0.24 }, stool: { height: 0.54, forward: 0.02 },
  lounger: { height: 0.4, forward: 0.05 }, hammock: { height: 0.55, forward: 0, lie: true },
}
export const seatReach = 1.7
/** A hammock's bed slowly swings about the line between its posts, at this height; the angle at time `t`. */
export const hammockPivot = 1.15
export const hammockSway = (t: number) => Math.sin(t * 0.9) * 0.14
/** Where someone sits on a seat, and which way they face. */
export function seatSpot(site: Site) {
  const { height, forward, lie = false } = seatKinds[site.kind]
  const heading = -(site.turn ?? 0) * Math.PI / 180
  // Lying down, the head points along the piece's x axis (a hammock's length).
  return { x: site.x + Math.sin(heading) * forward, z: site.z + Math.cos(heading) * forward, y: height, lie, heading: lie ? heading - Math.PI / 2 : heading }
}
export const canSit = (map: Pick<Expedition, 'seats'>, site: Site) => !!seatKinds[site.kind] && (!map.seats || map.seats.includes(site.id))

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
export const walkKeys: Record<string, [number, number]> = {
  KeyW: [0, -1], ArrowUp: [0, -1], KeyS: [0, 1], ArrowDown: [0, 1],
  KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0],
}
export const bridgeWidth = 2.8
export const reach = 2.35
export const shoreline = (island: Island, angle: number) => outlineRadius(island.outline, angle, () => {
  const phase = island.x * 0.3 + island.z * 0.17
  const bump = Math.sin(angle * 3 + phase) * 0.08 + Math.cos(angle * 5 - phase) * 0.05
  switch (island.shape) {
    case 'round': return 0.98 + bump * 0.35
    case 'cove': return 0.97 + bump * 0.55 - Math.max(0, Math.cos(angle - 0.7)) ** 5 * 0.2
    case 'jagged': return 0.96 + Math.sin(angle * 8 + phase) * 0.055 + bump * 0.45
    default: return 1 + bump
  }
})

/** Control handles shown on uncustomized rivers and roads before their first bend is edited. */
export function riverControlPoints(line: River, bend = 1): Point[] {
  if (line.points?.length) return line.points
  const path = riverPoints(line, 28, bend)
  return [path[7], path[14], path[21]]
}

export function loadDiscoveries(map: Expedition): string[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem('sprout.expedition.' + map.id) ?? 'null')
    return Array.isArray(saved) ? map.sites.filter(({ id }) => saved.includes(id)).map(({ id }) => id) : []
  } catch { return [] }
}

/** A gently winding line from one end of a river to the other, shared by drawing and walking. */
export function riverPoints({ from, to, points }: River, steps = 28, bend = 1): Point[] {
  if (points?.length) {
    const anchors = [from, ...points, to]
    const count = Math.max(steps, anchors.length * 8)
    return Array.from({ length: count + 1 }, (_, i) => {
      const position = i / count * (anchors.length - 1)
      const segment = Math.min(anchors.length - 2, Math.floor(position))
      const t = position - segment
      const p0 = anchors[Math.max(0, segment - 1)]
      const p1 = anchors[segment]
      const p2 = anchors[segment + 1]
      const p3 = anchors[Math.min(anchors.length - 1, segment + 2)]
      const interpolate = (a: number, b: number, c: number, d: number) =>
        0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t ** 2 + (-a + 3 * b - 3 * c + d) * t ** 3)
      return { x: interpolate(p0.x, p1.x, p2.x, p3.x), z: interpolate(p0.z, p1.z, p2.z, p3.z) }
    })
  }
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

/** One spot every gap along a line, with the line's direction. */
export function alongLine(points: Point[], gap: number, start: number, overLand: (p: Point) => boolean) {
  const out: (Point & { angle: number; k: number })[] = []
  let travelled = 0
  let next = start
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1]
    const b = points[i]
    const step = Math.hypot(b.x - a.x, b.z - a.z)
    const angle = Math.atan2(b.x - a.x, b.z - a.z)
    while (next < travelled + step) {
      const t = (next - travelled) / step
      const point = { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t }
      if (overLand(point)) out.push({ ...point, angle, k: out.length })
      next += gap
    }
    travelled += step
  }
  return out
}

export const roadLampBaseRadius = 0.07

export function roadLampPositions(road: River, overLand: (point: Point) => boolean, points?: Point[]) {
  if ((road.style ?? 'avenue') !== 'avenue') return []
  const offset = road.width / 2 + 0.7
  return alongLine(points ?? riverPoints(road, 28, 0.6), 6, 3, () => true).map(({ x, z, angle, k }) => {
    const side = k % 2 ? -1 : 1
    return { x: x + Math.cos(angle) * offset * side, z: z - Math.sin(angle) * offset * side }
  }).filter(overLand)
}

type RiverLine = { line: Point[]; half: number }
const riverLine = (river: River): RiverLine => ({ line: riverPoints(river), half: river.width / 2 })
function inRiver(lines: readonly RiverLine[], { x, z }: Point, roundEnds = true) {
  return lines.some(({ line, half }) => line.some((a, i) => {
    const b = line[i + 1]
    if (!b) return false
    const dx = b.x - a.x
    const dz = b.z - a.z
    const projection = ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1)
    if (!roundEnds && (projection < -1e-8 || projection > 1 + 1e-8)) return false
    const along = Math.max(0, Math.min(1, projection))
    return Math.hypot(x - a.x - dx * along, z - a.z - dz * along) <= half
  }))
}

/** Whether a point lies inside a site's turned rectangle (w × d, centred on the site). */
export function insideFrame(site: Site, point: Point, w: number, d: number, ox = 0, oz = 0) {
  const a = (site.turn ?? 0) * Math.PI / 180
  const dx = point.x - site.x
  const dz = point.z - site.z
  // Undo the site's turn (rotation-y of -turn) to measure in its own frame.
  const lx = dx * Math.cos(a) + dz * Math.sin(a)
  const lz = -dx * Math.sin(a) + dz * Math.cos(a)
  return Math.abs(lx - ox) <= w / 2 && Math.abs(lz - oz) <= d / 2
}

/** A solid box in the site's own frame. Normally it grows with the site's size; `fixed` ones are already in real units. */
type LocalRect = { x: number; z: number; w: number; d: number; fixed?: boolean }

/** Four walls of a width × depth box, with door gaps (centre x, width) in the front (+z) wall. */
function enclosureRects(width: number, depth: number, doors: [number, number][]): LocalRect[] {
  const front: LocalRect[] = []
  let from = -width / 2
  for (const [x, door] of [...doors].sort((a, b) => a[0] - b[0])) {
    front.push({ x: (from + x - door / 2) / 2, z: depth / 2, w: x - door / 2 - from, d: 0.28 })
    from = x + door / 2
  }
  front.push({ x: (from + width / 2) / 2, z: depth / 2, w: width / 2 - from, d: 0.28 })
  return [
    { x: -width / 2, z: 0, w: 0.28, d: depth },
    { x: width / 2, z: 0, w: 0.28, d: depth },
    { x: 0, z: -depth / 2, w: width, d: 0.28 },
    ...front,
  ]
}

/** A prop that keeps its real size while its spot moves with the site's size (see the venues' counter-scaled props). */
const prop = (x: number, z: number, w: number, d: number, scale: number): LocalRect => ({ x: x * scale, z: z * scale, w, d, fixed: true })

/** Real geometry that a walker cannot pass through, expressed in the site's own frame. Mirrors Venues.tsx and Resort.tsx. */
function solidRects(site: Site, scale: number): LocalRect[] {
  if (isBusinessRoom(site.kind)) return businessFurniture[site.kind]
  switch (site.kind) {
    case 'clubmodern': return [{ x: -1, z: -1.6, w: 7, d: 4.4 }, { x: 4.1, z: -2, w: 3.2, d: 3.6 }]
    case 'football': return [-1, 1].flatMap((side) => [
      { x: side * 8.1, z: 0, w: 0.1, d: 2.5 },
      { x: side * 7.75, z: -1.2, w: 0.7, d: 0.1 }, { x: side * 7.75, z: 1.2, w: 0.7, d: 0.1 },
      prop(side * 7.4, -4.6, 0.15, 0.15, scale), prop(side * 7.4, 4.6, 0.15, 0.15, scale),
      prop(side * 8.3, -5.35, 0.4, 0.4, scale), prop(side * 8.3, 5.35, 0.4, 0.4, scale),
      prop(side * 2.4, 5.2, 2.05, 0.8, scale),
      prop(side * 2.3, -5.75, 0.15, 0.15, scale),
    ]).concat({ x: 0, z: -5.25, w: 9, d: 0.9 })
    case 'basketball': return [
      ...[-1, 1].map((side) => ({ x: side * (5.45 * scale + 1), z: 0, w: 0.6, d: 0.6, fixed: true })),
      ...[[-6.45, -3.95], [6.45, -3.95], [-6.45, 3.95], [6.45, 3.95], [0, 4]].map(([x, z]) => prop(x, z, 0.22, 0.22, scale)),
      prop(-2.8, 3.85, 2.2, 0.42, scale), prop(2.8, 3.85, 2.2, 0.42, scale),
      prop(-1.6, -4.25, 0.12, 0.12, scale), prop(1.6, -4.25, 0.12, 0.12, scale),
      { x: 0, z: -3.82, w: 6, d: 0.6 },
    ]
    case 'tennis': return [
      { x: 0, z: 0, w: 0.2, d: 10.8 },
      { x: 0, z: -6.4, w: 0.9, d: 0.9 },
      { x: -2.2, z: 6.5, w: 2.3, d: 0.5 }, { x: 2.2, z: 6.5, w: 2.3, d: 0.5 },
      { x: -3.85, z: 6.5, w: 0.6, d: 0.45 }, { x: 3.85, z: 6.5, w: 0.6, d: 0.45 },
    ]
    case 'padel': return [...enclosureRects(20.1, 10.1, [[-3.5, 2.2], [3.5, 2.2]]), { x: 0, z: 0, w: 0.2, d: 10.1 }]
    case 'fence':
    case 'wall':
    case 'hedge': return [{ x: 0, z: 0, w: 3.15, d: site.kind === 'wall' ? 0.68 : 0.38 }]
    case 'gardengate':
      return [{ x: -0.9, z: 0, w: 0.3, d: 0.35 }, { x: 0.9, z: 0, w: 0.3, d: 0.35 }]
    case 'posts':
      return [-1.2, 0, 1.2].map((x) => ({ x, z: 0, w: 0.28, d: 0.28 }))
    case 'lamppost': return [{ x: 0, z: 0, w: 0.44, d: 0.44 }]
    case 'groundlamp': return [{ x: 0, z: 0, w: 0.36, d: 0.36 }]
    case 'torch': return [{ x: 0, z: 0, w: 0.22, d: 0.22 }]
    case 'bench': return [{ x: 0, z: 0, w: 1.8, d: 0.45 }]
    case 'table': return [{ x: 0, z: 0, w: 1.3, d: 1.3 }]
    case 'stool': return [{ x: 0, z: 0, w: 0.65, d: 0.65 }]
    case 'beanbag': return [{ x: 0, z: 0, w: 1, d: 1 }]
    case 'fountain': return [{ x: 0, z: 0, w: 3.4, d: 3.4 }]
    case 'flowerbed': return [{ x: 0, z: 0, w: 2.5, d: 1.25 }]
    default: return []
  }
}

const solidRound = new Set<Site['kind']>([
  'tree', 'pine', 'palm', 'willow', 'cherry', 'bush', 'flowerbush', 'rocks', 'boulders',
  'house', 'shop', 'lighthouse', 'windmill', 'gazebo', 'shed', 'clubhouse', 'boathouse',
])

function siteCollision(site: Site, pad: number): ((point: Point) => boolean) | undefined {
  if (site.group) {
    const members = siteCollisions(groupMembers(site), pad)
    return (point) => members.some((blocks) => blocks(point))
  }
  if (solidRound.has(site.kind)) {
    const radius = site.kind === 'rocks' ? 0.65 : site.kind === 'lighthouse' || site.kind === 'windmill' ? 1.6
      : site.kind === 'tree' || site.kind === 'pine' || site.kind === 'willow' || site.kind === 'cherry' ? 0.55 : 1.35
    return (point) => distance(site, point) < radius + pad
  }
  const scale = siteScale(site)
  const rects = solidRects(site, scale).map(({ x, z, w, d, fixed }) => {
    const factor = fixed ? 1 : scale
    return { x: x * factor, z: z * factor, halfWidth: w * factor / 2 + pad, halfDepth: d * factor / 2 + pad }
  })
  if (!rects.length) return undefined
  const angle = (site.turn ?? 0) * Math.PI / 180
  const cos = Math.cos(angle)
  const sin = Math.sin(angle)
  return ({ x, z }) => {
    const dx = x - site.x
    const dz = z - site.z
    const lx = dx * cos + dz * sin
    const lz = -dx * sin + dz * cos
    return rects.some((rect) => Math.abs(lx - rect.x) <= rect.halfWidth && Math.abs(lz - rect.z) <= rect.halfDepth)
  }
}

function siteCollisions(sites: Site[], pad: number) {
  return sites.map((site) => siteCollision(site, pad)).filter((blocks) => blocks !== undefined)
}

export function blockedBySite(site: Site, point: Point, pad = 0.36): boolean {
  return siteCollision(site, pad)?.(point) ?? false
}

/** Where a crossing puts a walker: how far along it (0–1), or null when off it. */
export function alongBridge({ from, to }: Crossing, { x, z }: Point) {
  const dx = to.x - from.x
  const dz = to.z - from.z
  const along = ((x - from.x) * dx + (z - from.z) * dz) / (dx * dx + dz * dz)
  return along >= 0 && along <= 1 && Math.hypot(x - from.x - dx * along, z - from.z - dz * along) <= bridgeWidth / 2 ? along : null
}

/** How high an arched bridge lifts its deck at `t` (0–1) along it. */
export const archRise = (length: number) => Math.min(1.1, length * 0.09)
export const archHeight = (length: number, t: number) => Math.sin(Math.PI * Math.min(1, Math.max(0, t))) * archRise(length)

/** Raised sports surfaces, in each ground's own frame (before its size scale): width, depth and the height of the top. */
const surfaces: Readonly<Record<string, [number, number, number][]>> = {
  football: [[17.4, 11.6, 0.03]],
  tennis: [[26, 15, 0.03]],
  basketball: [[13.4, 8.4, 0.03]],
  padel: [[21.2, 11.4, 0.03]],
}

const treeKinds = new Set<Site['kind']>(['tree', 'pine', 'palm', 'willow', 'cherry'])

/** Whether a tree trunk overlaps a road or building in the current layout. */
export function treeClearance(sites: Site[], roads: River[] = []) {
  const pad = 0.55
  const lanes = roads.map(road => ({ line: riverPoints(road, 28, 0.6), half: road.width / 2 + pad +
    (road.style === 'asphalt' ? 0 : road.style === 'deck' ? 0.075 : 0.25) }))
  const buildings = sites.filter(({ kind }) => buildingKinds.has(kind) && !['bench', 'hedge', 'flowerbed'].includes(kind)).map(site => {
    const scale = siteScale(site)
    const surface = isBusinessRoom(site.kind) ? [[6, 5.2]] : surfaces[site.kind]
    if (surface) return (point: Point) => surface.some(([width, depth]) =>
      insideFrame(site, point, width * scale + 2 * pad, depth * scale + 2 * pad))
    return siteCollision(site, pad) ?? ((point: Point) => distance(site, point) < siteFootprint(site) / 2 + pad)
  })
  return (point: Point) => inRiver(lanes, point) || buildings.some(covers => covers(point))
}

export function clearCoveredTrees(sites: Site[], roads?: River[]) {
  if (!sites.some(({ kind }) => kind === 'trees' || treeKinds.has(kind))) return sites
  const covered = treeClearance(sites, roads)
  return sites.flatMap(site => {
    if (treeKinds.has(site.kind)) return covered(site) ? [] : [site]
    if (site.kind !== 'trees' || !site.group) return [site]
    const members = groupMembers(site)
    const visibleMembers = members.filter(member => !covered(member))
    return visibleMembers.length === members.length ? [site] : [{ ...site, visibleMembers }]
  })
}

/** How high someone stands at a point: up on an arched bridge, on top of a court, otherwise on the ground. */
export function standingHeight(map: Expedition, point: Point) {
  let floor = 0
  for (const site of map.sites) {
    const layers = isBusinessRoom(site.kind) ? [[6, 5.2, 0.16]] : surfaces[site.kind]
    if (!layers) continue
    const scale = siteScale(site)
    for (const [w, d, top] of layers) if (top > floor && insideFrame(site, point, w * scale, d * scale)) floor = top
  }
  for (const bridge of map.crossings) {
    if (bridge.style !== 'arch') continue
    const t = alongBridge(bridge, point)
    if (t !== null) return Math.max(floor, archHeight(distance(bridge.from, bridge.to), t))
  }
  return floor
}

export const overLandOf = (map: Pick<Expedition, 'islands'>, margin = 0) => (point: Point) => map.islands.some((island) => {
  const dx = (point.x - island.x) / island.rx
  const dz = (point.z - island.z) / island.rz
  return Math.hypot(dx, dz) <= shoreline(island, Math.atan2(dz, dx)) - margin
})

export function makeGround(map: Expedition, found: readonly string[]) {
  const bridges = map.crossings.filter((bridge) => complete(bridge.requires, found))
  const clearance = 0.36
  const collisions = siteCollisions(map.sites, clearance)
  const overLand = overLandOf(map)
  const onWalkableLand = overLandOf(map, 0.015)
  const roadLamps = (map.roads ?? []).flatMap(road => roadLampPositions(road, overLand))
  const lampClearance = roadLampBaseRadius + clearance
  const rivers = (map.rivers ?? []).map(riverLine)
  const water = map.sites.filter(({ kind }) => kind === 'pond' || kind === 'lake')
  const pools = map.sites.filter(({ kind }) => waterRects[kind])
  const pontoons = map.sites.filter(({ kind }) => kind === 'pontoon')
  return (point: Point) => ((onWalkableLand(point) && !inRiver(rivers, point)
    && !water.some((pond) => pond.kind === 'lake'
      ? lakeContains(pond, point)
      : Math.hypot(point.x - pond.x, point.z - pond.z) <= (pond.size ?? radiusKinds[pond.kind]))
    && !pools.some((pool) => waterRects[pool.kind].some(({ x, z, w, d }) => insideFrame(pool, point, w, d, x, z))))
    || bridges.some((bridge) => alongBridge(bridge, point) !== null)
    || pontoons.some((pontoon) => insideFrame(pontoon, point, pontoonSize.w, pontoonSize.d)))
    && !collisions.some((blocks) => blocks(point))
    && !roadLamps.some(lamp => distance(lamp, point) < lampClearance)
}

export function roadRouter(roads: River[], ground: (point: Point) => boolean, crossings: Crossing[] = []) {
  const lanes = roads.map(road => ({ line: riverPoints(road, 28, 0.6), half: road.width / 2 }))
  const centers = lanes.map(lane => ({ ...lane, half: Math.min(lane.half, 0.4) }))
  const onBridge = (point: Point) => crossings.some(bridge => alongBridge(bridge, point) !== null)
  const onRoad = (point: Point) => inRiver(lanes, point, false) || onBridge(point)
  return (from: Point, to: Point) => {
    if (!onRoad(to) || !ground(to)) return null
    const nearCenter = (point: Point) => ground(point) && (inRiver(centers, point, false) || onBridge(point))
    if (nearCenter(from) && nearCenter(to)) {
      const path = walkRoute(from, to, nearCenter, 0.5)
      if (path) return path
    }

    // A player starting off-road can step onto it. Roadside stops already on the pavement need no allowance.
    const entering = !onRoad(from)
    return walkRoute(from, to, point => ground(point) && (onRoad(point) || (entering && distance(point, from) <= 2)), 0.5)
  }
}

export function walkRoute(from: Point, to: Point, ground: (p: Point) => boolean, spacing = 1): Point[] | null {
  if (!ground(to)) return null
  const clear = (a: Point, b: Point) => {
    const steps = Math.ceil(distance(a, b) * (4 / spacing))
    for (let i = 1; i < steps; i++) {
      if (!ground({ x: a.x + (b.x - a.x) * i / steps, z: a.z + (b.z - a.z) * i / steps })) return false
    }
    return true
  }
  if (clear(from, to)) return [to]
  const keyOf = ({ x, z }: Point) => x + ',' + z
  const grid = { x: Math.round(from.x / spacing) * spacing, z: Math.round(from.z / spacing) * spacing }
  const queue: { p: Point; last: number }[] = [{ p: from, last: -1 }]
  const seen = new Set([keyOf(from)])
  for (let i = 0; i < queue.length; i++) {
    const { p } = queue[i]
    if (distance(p, to) < 2 * spacing && clear(p, to)) {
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
      const next = { x: start.x + dx * spacing, z: start.z + dz * spacing }
      const key = keyOf(next)
      if (seen.has(key) || !ground(next) || !clear(p, next)) continue
      seen.add(key)
      queue.push({ p: next, last: i })
    }
  }
  return null
}
