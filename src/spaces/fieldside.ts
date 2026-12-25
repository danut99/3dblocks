import { newObject } from '../expeditions/islandProject'
import type { IslandObject, IslandProjectMap, RoadPiece } from '../expeditions/islandProject'
import { defaultGroup } from '../expeditions/maps'
import type { GroupKind, PathStyle, Site } from '../expeditions/maps'
import type { Point } from '../world/terrain'

export const retiredFieldsidePlanterIds = ['arrival-flowerbed', 'west-entry-flowers', 'play-flowerbed']
const gardenShelter = { x: -1.6, z: -24.9 }

export function fieldsideShelterUpdate(map: IslandProjectMap): Point | undefined {
  const shelter = map.objects.find(({ id }) => id === 'green-gazebo')
  const fountain = map.objects.find(({ id }) => id === 'green-fountain')
  if (shelter?.kind === 'gazebo' && shelter.x === -1.5 && shelter.z === -17.1 &&
      fountain?.kind === 'park' && fountain.x === 0.3 && Math.abs(fountain.z + 12.15) < 0.06 &&
      !map.objects.some((object) => Math.hypot(object.x - gardenShelter.x, object.z - gardenShelter.z) < 3.8)) {
    return gardenShelter
  }
}

function piece(id: string, kind: Site['kind'], x: number, z: number, options?: Partial<IslandObject>) {
  return { ...newObject(kind, { x, z }, id), ...options }
}

function venue(id: string, kind: Site['kind'], name: string, x: number, z: number, arrival: Point, text: string, scale?: number) {
  return piece(id, kind, x, z, { name, arrival, text, ...(scale !== undefined && { scale }) })
}

function road(id: string, name: string, width: number, style: PathStyle, coordinates: [number, number][]): RoadPiece {
  const [from, ...rest] = coordinates.map(([x, z]) => ({ x, z }))
  const to = rest.pop()!
  const points = rest.length ? rest : [{ x: (from.x + to.x) / 2, z: (from.z + to.z) / 2 }]
  return { id, name, width, style, from, to, points }
}

function planting(id: string, kind: GroupKind, type: string, count: number, x: number, z: number, turn?: number, colour?: string) {
  const group = defaultGroup(kind, type, count, turn === undefined ? 'cluster' : 'row')
  if (kind === 'trees' && turn !== undefined) group.gap = 1.65
  return piece(id, kind, x, z, { group, ...(turn !== undefined && { turn }), ...(colour && { colour }),
    ...(kind === 'trees' && { heightScale: type === 'palm' ? 1.55 : 1.22 }) })
}

export function fieldside(map: IslandProjectMap, services: string[]): IslandProjectMap {
  return {
    ...map,
    startInMap: true,
    intro: 'Explore the campus. Talk to Maya to book a session.',
    spawn: { x: 0, z: 33.65 },
    land: [{
      ...map.land[0], rx: 40, rz: 52, terrain: 'grass', amount: 'none', style: 'main', track: true,
      outline: [1.08, 1.16, 1.12, 1.01, 1.12, 1.14, 1.06, 1.06, 1.07, 1.05, 1.045, 1.02],
    }],
    roads: [
      road('entry-drive', 'Entrance drive', 3.2, 'asphalt', [[0, 47.15], [0, 39.6]]),
      road('parking-aisle', 'Parking access', 3.2, 'asphalt', [[-6.7, 38], [6.7, 38]]),
      road('arrival-walk', 'Entrance promenade', 3.55, 'pavers', [[0, 36.4], [0, -5.15]]),
      road('club-drive', 'Clubhouse forecourt', 2.6, 'pavers', [[-22.9, 29.25], [-1.77, 29.25]]),
      road('west-lot-walk', 'West parking walkway', 1.9, 'pavers', [[-13, 33.5], [-13, 30.55]]),
      road('east-lot-walk', 'East parking walkway', 1.9, 'pavers', [[13, 33.5], [13, 31.75]]),
      road('east-forecourt', 'East parking forecourt', 2.2, 'pavers', [[18.2, 30.65], [1.77, 30.65]]),
      road('pitch-path', 'Grandstand walk', 2.65, 'pavers', [[1.77, 26.3], [34.85, 26.3]]),
      road('pitch-side', 'East sideline walk', 2.3, 'pavers', [[33.7, 24.975], [33.7, 2.65]]),
      road('court-square', 'Court square', 2.7, 'pavers', [[1.77, 1.3], [34.85, 1.3]]),
      road('racket-path', 'Racket club walk', 2.4, 'pavers', [[-5.7, 27.95], [-5.7, -12.2]]),
      road('racket-crossing', 'Tennis entrance', 2.2, 'pavers', [[-31.1, 3.35], [-6.9, 3.35]]),
      road('racket-spur', 'Promenade to tennis', 2.2, 'pavers', [[-4.5, 3.35], [-1.77, 3.35]]),
      road('padel-path', 'Padel entrance', 1.95, 'pavers', [[-28.9, -12.2], [-5.7, -12.2]]),
      road('play-walk', 'Play garden walk', 2.3, 'pavers', [[-5.7, -13.1], [-5.7, -20], [-6.5, -25], [-6.7, -29.8], [-8.6, -31.8], [-10.1, -31.8], [-11.89, -31.8]]),
      road('green-loop', 'Garden promenade', 2.55, 'pavers', [[0, -5.15], [3.7, -6.1], [6.65, -9.05], [6.65, -15.85], [4.1, -20.2], [3.25, -26.1], [2.4, -33.2], [2.55, -35.75]]),
      road('pool-link', 'Lido forecourt', 2.45, 'pavers', [[3.6, -22.12], [21.8, -22.12]]),
      road('pavilion-path', 'Pavilion walk', 2.15, 'pavers', [[2.55, -35.75], [-7.8, -35.75]]),
      road('splash-path', 'Splash garden walk', 1.75, 'pavers', [[2.55, -35.75], [2.85, -37.4], [2.9, -39], [3.55, -39], [4.1, -39]]),
    ],
    objects: [
      piece('arrival-gate', 'gate', 0, 31.9, { name: 'Fieldside', heightScale: 1.16 }),
      venue('clubhouse', 'clubmodern', 'Clubhouse', -17, 22.8, { x: 0, z: 6.45 }, 'Welcome to the clubhouse. Ask Maya about football sessions, tennis lessons and campus tours.'),
      piece('club-assistant', 'keeper', -14.6, 28.7, { name: 'Maya', character: 'gardener', services,
        text: 'Hi, I’m Maya. Need a court, a football session or a tour? I can help at the clubhouse.' }),
      piece('west-parking', 'parking', -13, 38),
      piece('east-parking', 'parking', 13, 38),
      venue('football-pitch', 'football', 'Football pitch', 18, 13.5, { x: -3.4, z: 2.7 }, 'Run into the ball to kick it. Try sending it into either goal.', 1.46),
      piece('pitch-coach', 'keeper', 17.2, 26.3, { name: 'Coach Kai', character: 'mechanic', text: 'Try a running kick. Approach the ball from the side opposite the goal you want to score in.' }),
      venue('tennis-court', 'tennis', 'Tennis courts', -19, -4.4, { x: 4.1, z: 3.6 }, 'Walk onto the clay court or stop by the benches to watch. Maya can help book a lesson.', 0.83),
      piece('practice-court', 'tennis', -19, 11.1, { name: 'Practice court', scale: 0.83 }),
      venue('padel-court', 'padel', 'Padel court', -19.1, -19.3, { x: -3.4, z: 7.1 }, 'Use the opening on the path side to step inside the glass court.', 0.94),
      venue('basketball-court', 'basketball', 'Basketball court', 18, -11.2, { x: 0.4, z: 2.35 }, 'Explore the courts beside the green. The bleachers are on the far sideline.', 1.35),
      venue('lap-pool', 'lappool', 'Swimming pool', 15.3, -28.5, { x: 0, z: 6.38 }, 'Walk the pool deck, find a lounger in the sun, or follow the path to the splash garden.'),
      piece('splash-pool', 'resortpool', 10.6, -39, { name: 'Splash garden' }),
      piece('pool-attendant', 'keeper', 18, -22.3, { name: 'Pool attendant Jules', character: 'guide', text: 'Welcome to the lido. The lane markers and start blocks are on the pool deck. There’s an empty lounger by the entrance.' }),
      piece('pool-lounger', 'lounger', 20.5, -20.65, { name: 'Poolside lounger', turn: 15 }),
      venue('play-garden', 'playground', 'Play garden', -18, -31.8, { x: 2.7, z: 3.3 }, 'Walk among the swings and play equipment. Follow the outer track for a lap around the island.', 1.42),
      venue('fitness-pavilion', 'clubmodern', 'Fitness pavilion', -4.6, -42, { x: 0, z: 5.9 }, 'The pavilion terrace is a good place to meet after a lap on the track.'),
      piece('green-fountain', 'park', 0.3, -12.15, { name: 'Club green fountain' }),
      venue('club-green', 'sign', 'Club green', 0, -7.5, { x: 0, z: 1.85 }, 'Meet at the fountain, then take the path to the courts or the pool. You can sit on the garden bench.'),
      piece('green-bench', 'bench', 4.9, -12.4, { name: 'Garden bench', turn: 276 }),
      piece('green-gazebo', 'gazebo', gardenShelter.x, gardenShelter.z, { name: 'Garden shelter', heightScale: 1.24 }),
      piece('east-cabana', 'pergola', 25.1, -20, { name: 'Courtside shade', heightScale: 1.2 }),
      planting('green-west-palms', 'trees', 'palm', 2, -3.85, -13.3, 90),
      piece('green-east-palm', 'palm', 4.25, -15.6, { heightScale: 1.55 }),
      piece('green-approach-tree', 'tree', 4.7, -3.35, { heightScale: 1.22, colour: '#75bc89' }),
      planting('pitch-east-palms', 'trees', 'palm', 7, 36.5, 13.4, 90),
      planting('pitch-west-trees', 'trees', 'tree', 6, 3.45, 13.5, 90, '#75bc89'),
      planting('pitch-south-trees', 'trees', 'tree', 6, 19.8, 23.65, 0, '#77bf87'),
      planting('west-front-palms', 'trees', 'palm', 4, -9.2, 44.65, 0),
      planting('east-front-palms', 'trees', 'palm', 4, 9.2, 44.65, 0),
      planting('west-entry-palms', 'trees', 'palm', 5, -26.1, 24.8, 90),
      planting('racket-terrace-trees', 'trees', 'tree', 8, -33.35, 2, 90, '#79ba90'),
      planting('basket-neighbourhood', 'trees', 'tree', 5, 29.3, -9.9, 90, '#81c598'),
      planting('fitness-west-trees', 'trees', 'tree', 3, -14.7, -42.35, 90, '#8bc68e'),
      planting('pool-palms', 'trees', 'palm', 4, 26.25, -28.2, 75),
      planting('arrival-lights', 'row', 'lamppost', 4, -13, 31.65, 0),
      planting('court-south-lamps', 'row', 'lamppost', 5, 20.25, -2.55, 0),
      planting('green-south-flowers', 'plants', 'flowers', 5, -3.25, -5.45, 90, '#fbae9b'),
      planting('garden-rocks', 'stones', 'rocks', 6, 31.4, -17),
      planting('west-shore-rocks', 'stones', 'rocks', 6, -27.8, -29.65),
      piece('green-butterflies', 'butterflies', 4.5, -13.1),
    ],
    rules: [
      { id: 'sit-at-green', kind: 'sit', target: 'green-bench', after: [] },
      { id: 'sit-at-pool', kind: 'sit', target: 'pool-lounger', after: [] },
      { id: 'club-jump', kind: 'jump', target: '', after: [] },
    ],
  }
}
