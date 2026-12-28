import { defaultLook } from '../world/Avatar'
import type { Look } from '../world/Avatar'
import type { Point } from '../world/terrain'
import { buildingKinds, clearCoveredTrees, defaultGroup, expeditions, interactive, interactionPoint, isGroupKind, makeGround, reachOf, seatKinds, walkRoute, daySky } from './maps'
import type { Character, Crossing, Expedition, ExpeditionId, Island, River, Site } from './maps'
import { isBusinessRoom } from './businessRooms'

export type LandPiece = Island & { id: string }
export type BridgePiece = Omit<Crossing, 'requires'> & { id: string; name: string }
export type RiverPiece = River & { id: string; name: string }
export type RoadPiece = RiverPiece
export type IslandObject = Omit<Site, 'requires'>
/** `sit` lets the explorer sit on the `target` seat; `jump` lets them jump. Neither uses `after`. */
export type IslandRule = { id: string; kind: 'unlock' | 'finish' | 'sit' | 'jump'; target: string; after: string[] }
export type IslandProjectMap = {
  theme: ExpeditionId
  intro: string
  ending: string
  spawn: Point
  spawnTurn?: number
  player: Character
  startInMap?: boolean
  land: LandPiece[]
  bridges: BridgePiece[]
  rivers?: RiverPiece[]
  roads?: RoadPiece[]
  objects: IslandObject[]
  rules: IslandRule[]
}

export const characterLooks: Record<Character, { name: string; look: Look }> = {
  guide: { name: 'Rowan', look: { ...defaultLook, color: '#efa774', hat: 'beanie' } },
  gardener: { name: 'Fern', look: { ...defaultLook, color: '#ad85dc', hat: 'sprout' } },
  mechanic: { name: 'Milo', look: { ...defaultLook, color: '#71a2ed', hat: 'headphones', face: 'cool' } },
  traveler: { name: 'Juniper', look: { ...defaultLook, hat: 'cap', face: 'wink' } },
}

export const objectLabels: Record<Site['kind'], string> = {
  keeper: 'Character', supply: 'Chest', lantern: 'Lantern', beacon: 'Signal tower', vane: 'Wind vane',
  observatory: 'Lookout', greenhouse: 'Greenhouse', secret: 'Hidden collectible', sign: 'Sign', booking: 'Booking sign',
  'space-reception': 'Reception', 'space-styling': 'Styling stations', 'space-treatment': 'Treatment room',
  'space-counter': 'Service counter', 'space-display': 'Display room', 'space-lounge': 'Lounge',
  switch: 'Switch', tree: 'Classic tree', flowers: 'Wildflowers', rocks: 'Rocks',
  gate: 'Welcome gate', workshop: 'Workshop', atelier: 'Atelier', arena: 'Quest arena', clubhouse: 'Clubhouse', cafe: 'Café',
  park: 'Park & fountain', portal: 'Portal', bench: 'Bench', hedge: 'Hedge', flowerbed: 'Flower bed',
  football: 'Football field', tennis: 'Tennis court', playground: 'Playground', house: 'Main cottage', shop: 'Market stall',
  lighthouse: 'Lighthouse', windmill: 'Windmill', gazebo: 'Gazebo',
  pond: 'Pond', butterflies: 'Butterflies', grass: 'Grass patch',
  grove: 'Grove of trees', blossoms: 'Flower bunch', boulders: 'Boulders', clearing: 'Clear ground',
  pine: 'Pine', palm: 'Palm', willow: 'Willow', cherry: 'Cherry blossom',
  bush: 'Green bush', flowerbush: 'Flowering bush', lilies: 'Lilies & reeds',
  lake: 'Lake / sea', puddle: 'Puddle', pool: 'Garden pool',
  fence: 'Wooden fence', wall: 'Stone wall', gardengate: 'Garden gate', posts: 'Posts',
  hammock: 'Hammock', swing: 'Tree swing', parasol: 'Parasol', lounger: 'Sun lounger', table: 'Table', stool: 'Stool', beanbag: 'Bean bag', fountain: 'Fountain',
  lamppost: 'Lamp post', groundlamp: 'Ground lantern', campfire: 'Campfire', torch: 'Torch',
  pontoon: 'Pontoon', rowboat: 'Rowboat', canoe: 'Canoe', sailboat: 'Sailboat',
  shed: 'Shed', boathouse: 'Boathouse',
  lappool: 'Swimming pool', resortpool: 'Resort pool', clubmodern: 'Modern clubhouse', pergola: 'Pergola cabana',
  basketball: 'Basketball court', padel: 'Padel court', parking: 'Parking lot', palmrow: 'Palm row', floodlight: 'Floodlight',
  trees: 'Trees', plants: 'Plants', stones: 'Rocks', row: 'Row',
}

const presets: Partial<Record<Site['kind'], [string, string, string]>> = {
  keeper: ['Talk', '“Welcome to my island!”', 'You met a local.'],
  supply: ['Open chest', 'There is something tucked inside.', 'You opened the chest.'],
  lantern: ['Light lantern', 'The glass is waiting for a flame.', 'The lantern lights up.'],
  beacon: ['Send signal', 'A brass handle controls the signal lamp.', 'The signal is shining.'],
  vane: ['Turn vane', 'The wind is picking up.', 'The vane catches the wind.'],
  observatory: ['Look through the telescope', 'There is a view across the water.', 'You looked out across the island.'],
  greenhouse: ['Plant seeds', 'There is room in the planter.', 'The greenhouse blooms.'],
  secret: ['Pick up', 'Something glimmers here.', 'You found a hidden collectible.'],
  sign: ['Read sign', 'Welcome, explorer. This way to the shore.', 'You read the sign.'],
  booking: ['Book a visit', 'Choose a service and a time for a trial booking.', 'Trial booking complete.'],
  switch: ['Flip switch', 'A sturdy lever is set into the ground.', 'The switch clicks into place.'],
}

export function newObject(kind: Site['kind'], point: Point, id: string, character: Character = 'guide'): IslandObject {
  const [action, text, result] = presets[kind] ?? (buildingKinds.has(kind) ? ['Read more', '', 'You looked around.'] : ['', '', ''])
  return { ...point, id, kind, name: kind === 'keeper' ? characterLooks[character].name : objectLabels[kind], action, text, result,
    ...(kind === 'keeper' ? { character } : {}), ...(kind === 'booking' ? { services: ['Visit', 'Consultation'] } : {}),
    ...(isGroupKind(kind) ? { group: defaultGroup(kind) } : {}) }
}

export const islandTemplates = [
  { id: 'blank-island', name: 'Empty island', description: 'Start with one shore and build your own world.' },
  ...Object.values(expeditions).map(({ id, name, invitation }) => ({ id, name, description: invitation })),
]
export type IslandTemplateId = 'blank-island' | ExpeditionId
export function isIslandTemplate(id: string | undefined): id is IslandTemplateId {
  return islandTemplates.some((template) => template.id === id)
}

export function islandTemplate(id: IslandTemplateId): IslandProjectMap {
  if (id === 'blank-island') return {
    theme: 'cloudgarden', intro: '', ending: 'Adventure complete', spawn: { x: 0, z: 10 }, player: 'traveler',
    land: [{ id: 'land-0', x: 0, z: 0, rx: 24, rz: 19, shape: 'pebble', terrain: 'plain', style: 'main' }], bridges: [], objects: [], rules: [],
  }
  const base = expeditions[id]
  const rules: IslandRule[] = []
  function prerequisites(target: string, after: string[] | undefined) {
    if (after?.length) rules.push({ id: 'rule-' + rules.length, kind: 'unlock', target, after: [...after] })
  }
  const bridges = base.crossings.map(({ requires, ...crossing }, i) => {
    const bridge = { ...crossing, id: 'bridge-' + i, name: requires ? (id === 'cloudgarden' ? 'Wind bridge' : 'Tower bridge') : 'Boardwalk ' + (i + 1) }
    prerequisites(bridge.id, requires)
    return bridge
  })
  const objects = base.sites.map(({ requires, ...site }) => {
    prerequisites(site.id, requires)
    return { ...site, ...(site.kind === 'keeper' ? { character: id === 'cloudgarden' ? 'gardener' as const : 'guide' as const } : {}) }
  })
  rules.push({ id: 'ending', kind: 'finish', target: '', after: [...(base.goals.at(-1)?.sites ?? [])] })
  return structuredClone({
    theme: id, intro: base.introduction, ending: base.finale, spawn: base.spawn, player: 'traveler',
    land: base.islands.map((land, i) => ({ ...land, id: 'land-' + i })), bridges, objects, rules,
  })
}

export function playableIsland(title: string, source: IslandProjectMap, options?: Pick<Expedition, 'ambientParticles'>): Expedition {
  const theme = expeditions[source.theme]
  const objects = clearCoveredTrees(source.objects, source.roads)
  const usable = new Set(objects.filter(interactive).map(({ id }) => id))
  const prerequisites = (id: string) => source.rules.filter((rule) => rule.kind === 'unlock' && rule.target === id)
    .flatMap(({ after }) => after.filter((item) => usable.has(item) && item !== id))
  const goals = source.rules.flatMap(({ kind, after }) => {
    const sites = after.filter((id) => usable.has(id))
    const names = sites.map((id) => source.objects.find((object) => object.id === id)?.name)
    return kind === 'finish' && sites.length ? [{ text: 'Complete: ' + names.join(' and '), sites }] : []
  })
  return {
    ...theme, palette: source.theme === 'cloudgarden' ? { ...theme.palette, ...daySky } : theme.palette,
    name: title, introduction: source.intro, spawn: source.spawn, spawnTurn: source.spawnTurn, islands: source.land, finale: source.ending,
    startInMap: source.startInMap, ambientParticles: options?.ambientParticles,
    rivers: source.rivers ?? [], roads: source.roads ?? [],
    crossings: source.bridges.map((bridge) => ({ ...bridge, requires: prerequisites(bridge.id) })),
    sites: objects.map((object) => ({ ...object, requires: prerequisites(object.id) })), goals,
    seats: source.rules.filter(({ kind, target }) => kind === 'sit' && source.objects.some(({ id, kind }) => id === target && seatKinds[kind]))
      .map(({ target }) => target),
    jump: source.rules.some(({ kind }) => kind === 'jump'),
  }
}

export function islandProblem(map: Expedition): string {
  const open = makeGround(map, map.sites.map((site) => site.id))
  if (!map.islands.length) return 'Add a land block before playing.'
  if (!makeGround(map, [])(map.spawn)) return 'Place the starting point on land or an open bridge.'
  const missing = map.sites.find((site) => interactive(site) && !(site.arrival ? open(interactionPoint(site)) : isBusinessRoom(site.kind)
    ? makeGround({ ...map, sites: map.sites.filter(({ id }) => id !== site.id) }, map.sites.map(({ id }) => id))(site)
    : open(site)))
  if (missing) return 'Place ' + missing.name + ' on land or a bridge.'
  if (!map.goals.some((goal) => goal.sites.length)) return ''
  const found: string[] = []
  const available = map.sites.filter(interactive)
  let added = true
  while (added) {
    const ground = makeGround(map, found)
    const candidates = available.filter((site) => !found.includes(site.id) &&
      site.requires?.every((id) => found.includes(id)) && walkToSite(map.spawn, site, ground))
    found.push(...candidates.map((site) => site.id))
    added = candidates.length > 0
  }
  const unreachable = map.goals.flatMap((goal) => goal.sites).find((id) => !found.includes(id))
  return unreachable ? 'Check the bridges and rules leading to ' + map.sites.find((site) => site.id === unreachable)?.name + '.' : ''
}

export function walkToSite(from: Point, site: Site, ground: (point: Point) => boolean) {
  if (site.arrival) return walkRoute(from, interactionPoint(site), ground)
  if (site.kind === 'keeper' && site.services?.length) {
    // Approach the desk from the visitor's side so the counter stays between them.
    const facing = Math.atan2(from.x - site.x, from.z - site.z)
    const range = reachOf(site) - 0.3
    for (const turn of [0, Math.PI / 4, -Math.PI / 4, Math.PI / 2, -Math.PI / 2, Math.PI]) {
      const target = { x: site.x + Math.sin(facing + turn) * range, z: site.z + Math.cos(facing + turn) * range }
      const path = walkRoute(from, target, ground)
      if (path) return path
    }
  }
  if (!isBusinessRoom(site.kind) || ground(site)) return walkRoute(from, site, ground)
  const start = -(site.turn ?? 0) * Math.PI / 180
  for (const offset of [0, Math.PI / 2, -Math.PI / 2, Math.PI, Math.PI / 4, -Math.PI / 4]) {
    const angle = start + offset
    const target = { x: site.x + Math.sin(angle) * 3.05, z: site.z + Math.cos(angle) * 3.05 }
    const path = walkRoute(from, target, ground)
    if (path) return path
  }
  return null
}
