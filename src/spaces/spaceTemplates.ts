import { islandTemplate, newObject } from '../expeditions/islandProject'
import type { IslandObject, IslandProjectMap } from '../expeditions/islandProject'
import { defaultGroup } from '../expeditions/maps'
import type { Site } from '../expeditions/maps'
import { fieldside } from './fieldside'

export const spaceTemplates = {
  blank: { label: 'Blank space', name: 'My space', description: 'Shape the land and build from scratch.', kinds: [], services: [] },
  salon: { label: 'Salon', name: 'Bloom Salon', description: 'A garden salon with Maya at the front desk.', kinds: ['space-reception', 'space-styling', 'space-treatment'], services: ['Haircut', 'Wash & blow-dry', 'Scalp treatment'] },
  club: { label: 'Sports club', name: 'Fieldside Sports Club', description: 'An island campus with playable venues, a clubhouse and a running track.', kinds: ['space-reception', 'football', 'tennis'], services: ['Football session', 'Tennis lesson', 'Club tour'] },
  resort: { label: 'Resort', name: 'Palm Cove Resort', description: 'A reception, pool deck and shaded terrace.', kinds: ['space-reception', 'resortpool', 'pergola'], services: ['Resort tour', 'Pool day pass', 'Terrace visit'] },
  cafe: { label: 'Café', name: 'Daybreak Café', description: 'A service counter, lounge and outdoor seating.', kinds: ['space-counter', 'space-lounge', 'pergola'], services: ['Table for two', 'Table for four', 'Coffee tasting'] },
  shop: { label: 'Shop', name: 'Juniper Shop', description: 'A checkout, product display and lounge.', kinds: ['space-counter', 'space-display', 'space-lounge'], services: ['Collection pickup', 'Personal shopping', 'Shop visit'] },
} satisfies Record<string, { label: string; name: string; description: string; kinds: Site['kind'][]; services: string[] }>

export type SpaceTemplate = keyof typeof spaceTemplates
export const availableSpaceTemplateIds: readonly SpaceTemplate[] = ['club']

const legacyKinds = {
  reception: 'space-reception', styling: 'space-styling', treatment: 'space-treatment', counter: 'space-counter',
  display: 'space-display', lounge: 'space-lounge', pitch: 'football', court: 'tennis', pool: 'resortpool', terrace: 'pergola',
} as const
type LegacyPiece = { kind: keyof typeof legacyKinds; name: string; rotation: number; host?: string; message?: string }
type LegacySpace = { name: string; pieces: (LegacyPiece | null)[]; bookingPlot: number | null }

export function legacySpaces(): Partial<Record<SpaceTemplate, LegacySpace>> {
  try { return JSON.parse(localStorage.getItem('sprout.space-studio.v1') ?? 'null')?.drafts ?? {} }
  catch { return {} }
}

function bookingSign(id: string, x: number, z: number, services: string[]): IslandObject {
  return { ...newObject('booking', { x, z }, id), name: 'Book a visit', services: services.length ? services : ['Visit', 'Consultation'] }
}

function bloomSalon(map: IslandProjectMap): IslandProjectMap {
  const place = (id: string, kind: Site['kind'], x: number, z: number, options?: Partial<IslandObject>) =>
    ({ ...newObject(kind, { x, z }, id), ...options })
  return {
    ...map,
    intro: 'Follow the entrance path to Maya at reception.',
    spawn: { x: 0, z: 12.5 },
    land: [{ ...map.land[0], rx: 21, rz: 18, terrain: 'meadow', amount: 'normal', variation: 8 }],
    roads: [
      { id: 'entry-path', name: 'Reception walk', from: { x: 0, z: 14.45 }, to: { x: 0, z: 5.65 }, width: 3, style: 'pavers',
        points: [{ x: 0, z: 14.45 }, { x: 0, z: 9.3 }, { x: 0, z: 5.65 }] },
      { id: 'salon-walk', name: 'Salon promenade', from: { x: -9.7, z: -0.5 }, to: { x: 9.7, z: -0.5 }, width: 2.45, style: 'pavers',
        points: [{ x: -9.7, z: -0.5 }, { x: -4.8, z: 1.2 }, { x: 0, z: 0.85 }, { x: 4.8, z: 1.2 }, { x: 9.7, z: -0.5 }] },
      { id: 'west-walk', name: 'Styling walk', from: { x: -2.05, z: 6.05 }, to: { x: -5.15, z: 1.2 }, width: 1.9, style: 'pavers',
        points: [{ x: -2.05, z: 6.05 }, { x: -4.65, z: 5.25 }, { x: -5.15, z: 1.2 }] },
      { id: 'east-walk', name: 'Treatment walk', from: { x: 2.05, z: 6.05 }, to: { x: 5.15, z: 1.2 }, width: 1.9, style: 'pavers',
        points: [{ x: 2.05, z: 6.05 }, { x: 4.65, z: 5.25 }, { x: 5.15, z: 1.2 }] },
    ],
    objects: [
      place('bloom-gate', 'gate', 0, 9.25, { name: 'Bloom Salon' }),
      place('space-0', 'space-reception', 0, 3.8, { name: 'Reception' }),
      place('staff', 'keeper', -0.32, 2.24, {
        name: 'Maya', character: 'gardener', services: [...spaceTemplates.salon.services],
        text: 'Hi, I’m Maya. Welcome to Bloom Salon! What can I help you with?',
      }),
      place('space-1', 'space-styling', -8.35, -3.4, {
        turn: 344, text: 'Come here for haircuts and blow-dries. Pick a chair by the mirror.',
      }),
      place('space-2', 'space-treatment', 8.35, -3.4, {
        turn: 16, text: 'A quiet room for scalp treatments and consultations.',
      }),
      place('garden-court', 'park', 0, -6.6, { name: 'Fountain garden' }),
      place('garden-gazebo', 'gazebo', 0.3, -12.1, { name: 'Garden pavilion' }),
      place('garden-water', 'pond', 12.1, -8.7, { name: 'Lily pond', size: 2.9 }),
      place('terrace', 'parasol', -9.35, 4.05, { name: 'Waiting terrace' }),
      place('terrace-table', 'table', -9.35, 4.05),
      place('terrace-seat', 'lounger', -10.6, 4.52, { turn: 75 }),
      place('garden-bench', 'bench', 10.2, 1.8, { turn: 328 }),
      place('west-bed', 'flowerbed', -3.85, 8.1),
      place('east-bed', 'flowerbed', 3.85, 8.1),
      place('west-lamp', 'lamppost', -3.8, 10.2),
      place('east-lamp', 'lamppost', 3.8, 10.2),
      place('west-garden-lamp', 'groundlamp', -5.75, -0.65),
      place('east-garden-lamp', 'groundlamp', 5.75, -0.65),
      place('west-cherry', 'cherry', -12.5, 0.15),
      place('east-cherry', 'cherry', 12.55, 0.05),
      place('west-pines', 'trees', -9.1, -9.9, { group: defaultGroup('trees', 'pine', 4) }),
      place('east-trees', 'trees', 9.1, -11.2, { group: defaultGroup('trees', 'tree', 4) }),
      place('south-west-trees', 'trees', -7.3, 10.1, { group: defaultGroup('trees', 'tree', 3) }),
      place('south-east-trees', 'trees', 7.5, 9.65, { group: defaultGroup('trees', 'tree', 3) }),
      place('east-flowers', 'plants', 7.2, 5.6, { group: defaultGroup('plants', 'flowers', 11) }),
      place('west-flowers', 'plants', -7.5, 6.25, { group: defaultGroup('plants', 'flowers', 10) }),
      place('garden-butterflies', 'butterflies', 2.1, -6.2),
    ],
  }
}

export function spaceTemplate(id: SpaceTemplate, legacy?: LegacySpace): IslandProjectMap {
  const map = islandTemplate('blank-island')
  const template = spaceTemplates[id]
  map.intro = 'Walk the paths and explore this space.'
  map.spawn = { x: 0, z: 8.5 }
  map.land[0] = { ...map.land[0], rx: 30, rz: 19, shape: id === 'resort' ? 'cove' : 'pebble', amount: 'none' }
  if (id === 'salon' && !legacy) return bloomSalon(map)
  if (id === 'club' && !legacy) return fieldside(map, [...template.services])
  if (legacy) {
    const rows = Math.max(1, Math.ceil(legacy.pieces.length / 3))
    map.land[0] = { ...map.land[0], z: -Math.min(60, (rows - 1) * 4.5), rz: Math.min(80, 19 + (rows - 1) * 4.5) }
    map.objects = legacy.pieces.flatMap((piece, index) => {
      if (!piece || !Object.hasOwn(legacyKinds, piece.kind)) return []
      const x = (index % 3 - 1) * 16
      const z = -4 - Math.floor(index / 3) * 9
      const kind = legacyKinds[piece.kind]
      const base = newObject(kind, { x, z }, 'space-' + index)
      const built = { ...base, name: piece.name || base.name,
        turn: (360 - piece.rotation * 90) % 360, text: piece.host ? '' : piece.message ?? '', marker: true,
        ...(kind === 'football' || kind === 'tennis' ? { scale: 0.6 } : {}) }
      const staff = piece.host?.trim() ? [{ ...newObject('keeper', { x: x + 1.8, z: z + 4 }, 'staff-' + index),
        name: piece.host.trim(), text: piece.message?.trim() || 'Welcome! Let me know if you need anything.' }] : []
      return [built, ...staff, ...(index === legacy.bookingPlot ? [bookingSign('booking', x - 1.5, z + 5.2, template.services)] : [])]
    })
  } else {
    if (template.kinds.length) map.land[0] = { ...map.land[0], terrain: 'meadow', amount: 'few' }
    map.objects = template.kinds.map((kind, index) => ({
      ...newObject(kind, { x: (index - 1) * 15, z: -4 }, 'space-' + index),
      marker: true,
      ...(kind === 'football' || kind === 'tennis' ? { scale: 0.68 } : {}),
    }))
    if (template.kinds.length) {
      map.objects.push(
        bookingSign('booking', -9, 3.8, template.services),
        { ...newObject('keeper', { x: -13.6, z: 0.8 }, 'staff'), name: 'Maya', text: `Welcome to ${template.name}! The booking sign is just ahead.` },
      )
    }
  }
  if (map.objects.length) map.roads = [
    { id: 'entry-path', name: 'Entrance path', from: { x: 0, z: 9.5 }, to: { x: 0, z: 3.3 }, width: 2, style: 'pavers' },
    { id: 'main-path', name: 'Main path', from: { x: -17, z: 3.3 }, to: { x: 18, z: 3.3 }, width: 2, style: 'pavers' },
  ]
  return map
}
