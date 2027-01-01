import type { IslandObject, IslandProjectMap } from '../expeditions/islandProject'
import { islandProblem, islandTemplate, newObject, objectLabels, playableIsland } from '../expeditions/islandProject'
import { alongBridge, clearCoveredTrees, distance, siteFootprint, groupMembers, makeGround, riverPoints, roadRouter } from '../expeditions/maps'

export type BuildBrief = { title: string; description: string; checklist: string[]; exampleId?: string }

export function exampleChecklist(map: IslandProjectMap) {
  const counts = new Map<string, number>()
  for (const piece of clearCoveredTrees(map.objects, map.roads)) {
    for (const { kind } of piece.group ? groupMembers(piece) : [piece]) {
      const label = objectLabels[kind]
      counts.set(label, (counts.get(label) ?? 0) + 1)
    }
  }
  const landscape: [string, number][] = [
    ['Land', map.land.length > 1 ? map.land.length : 0],
    ['Path', map.roads?.length ?? 0],
    ['River', map.rivers?.length ?? 0],
    ['Bridge', map.bridges.length],
  ]
  return [...counts, ...landscape].filter(([, count]) => count > 0).map(([label, count]) => `${count} × ${label}`)
}

export const buildInvitePath = (id: string) => '/arena/build#example=' + id
export const firstBuildPath = '/arena/build/pancake-run'
type Goal = [IslandObject['kind'], number, string]
export const starters: Record<string, Goal[]> = {
  'Garden retreat': [['tree', 2, 'Classic tree'], ['bench', 1, 'Bench'], ['flowers', 1, 'Wildflowers']],
  'Market square': [['house', 2, 'Main cottage'], ['shop', 1, 'Market stall'], ['fountain', 1, 'Fountain']],
  'Harbor lights': [['lighthouse', 1, 'Lighthouse'], ['boathouse', 1, 'Boathouse'], ['bench', 2, 'Bench']],
}
const legacyBriefs = [
  'Give tired explorers a shady seat between two trees, surrounded by flowers.',
  'Build a village where neighbors can shop and meet by the fountain.',
  'Guide boats home and give visitors two places to sit by the shore.',
].map((description, index) => {
  const title = Object.keys(starters)[index]
  return { title, description, checklist: starters[title].map(([, count, label]) => count + ' × ' + label) }
})


type Scene = [IslandObject['kind'], string, string, string]
type Story = Omit<BuildBrief, 'checklist'> & {
  first: Scene
  last: Scene
  ending: string
  goals: [IslandObject['kind'], string][]
}

const stories: Story[] = [
  {
    title: 'The last firefly',
    description: 'Pip the firefly needs a garden to sleep in. Pip and his lantern are already here. Add a tree and flowers anywhere on the island.',
    goals: [['tree', 'Add one Classic tree from Trees.'], ['flowers', 'Add Wildflowers from Plants.']],
    first: ['secret', 'Pip', 'A tiny voice whispers, "Is it morning yet?"', 'Pip rides in your pocket, blinking twice for yes.'],
    last: ['lantern', 'Night light', 'Pip taps the glass from inside your pocket.', 'A hundred little lights blink back.'],
    ending: 'Pip slips into the hollow tree. One tiny light stays on until you get home.',
  },
  {
    title: 'The loaf that rang',
    description: 'The baker found the missing bell inside a loaf! The bread chest and bell tower are ready. Build a place for everyone to celebrate.',
    goals: [['shop', 'Add one Market stall from Buildings.'], ['fountain', 'Add one Fountain from Outdoor.']],
    first: ['supply', 'Bread chest', 'The biggest loaf has a little brass handle.', 'You break the crust. Out rolls the missing bell!'],
    last: ['beacon', 'Bell tower', 'The rope is still dangling. Tie on the bell?', 'Ding! Every window flies open.'],
    ending: 'The festival begins. From now on, the baker checks every loaf for bells.',
  },
  {
    title: 'Three flashes in the fog',
    description: 'Your sister is sailing home through fog. The fuel chest and signal tower are ready. Give her a place to dock and a light to guide her.',
    goals: [['boathouse', 'Add one Boathouse from Buildings.'], ['campfire', 'Add a Campfire from Outdoor.']],
    first: ['supply', 'Fuel chest', 'There is enough oil for one signal.', 'You fill the brass oil can.'],
    last: ['beacon', 'Rescue tower', 'Which signal did she teach you?', 'Three flashes. A little horn answers through the fog.'],
    ending: 'A boat bumps against the dock. Your sister holds up two mugs. "I kept yours warm."',
  },
]

const oldBriefs: BuildBrief[] = stories.map(({ title, description, goals }) => ({
  title, description, checklist: goals.map(([, step]) => step),
}))

const previousBriefs = [
  { title: oldBriefs[0].title, description: 'Pip is the last firefly awake. His family is asleep in a hollow tree. Build a moonlit garden where he can find his way home without waking the whole forest.', checklist: ['Plant a tree within 4 units of Pip, the hidden collectible.',
      'Put wildflowers within 4 units of the lantern.', 'Keep the lantern locked until Pip is found. Finish at the lantern.'] },
  { title: oldBriefs[1].title, description: 'The village bell vanished just before the festival. Now a loaf of bread rings every time the baker cuts a slice. Build a market where the villagers can solve the mystery.', checklist: ['Set a market stall 3 to 7 units from the chest of bread.',
      'Put a fountain 3 to 7 units from the signal tower.', 'Unlock the tower with the chest. Finish at the tower.'] },
  { title: oldBriefs[2].title, description: 'Three flashes, a pause, then three more. Your sister is out in the fog with a broken compass. Build a rescue station and mark the way from the fuel chest to the signal tower.', checklist: ['Place a boathouse 4 to 8 units from the fuel chest.',
      'Make a trail of lights from chest to tower. Keep gaps at most 6 units.',
      'Unlock the tower with the fuel chest. Finish at the tower.'] },
]

export function currentBrief(brief: BuildBrief) {
  if (brief.exampleId) return brief
  const pancake = briefs[0]
  if (brief.title === pancake.title && brief.description === 'Pip promised pancakes for breakfast, but the flour jar is empty! Can you get him to the store before his friends wake up?' &&
      (brief.checklist[2] === 'Plant 3 trees beside the road.' ||
        (brief.checklist.length === 3 && brief.checklist[2] === 'Plant 6 trees beside the road, with 3 on each side.'))) return pancake
  if (brief.title === pancake.title &&
      brief.description === 'Pip promised pancakes, but the flour jar is empty! Help him visit Maple at the market, then bring the flour to his friends at the breakfast table.' &&
      brief.checklist[4] === 'Extend the road from the market to the table.') return pancake
  if (brief.title === pancake.title && brief.description === pancake.description &&
      ['Add a character beside the road and fill in What they say.',
        'Add someone from Characters and fill in What they say.'].includes(brief.checklist[3])) return pancake
  if (brief.title === pancake.title && brief.description === pancake.description &&
      brief.checklist.length === 4 && brief.checklist[3] === pancake.checklist[3]) return pancake
  const upgraded = (brief.title === briefs[1].title && ['Connect Start to the boathouse with a road from Paths.', 'Build a Boathouse from Buildings.'].includes(brief.checklist[1])) ? briefs[1] :
    (brief.title === briefs[2].title && (brief.checklist[1]?.startsWith('Use Paths to make a road from Start to the caf') || brief.checklist[1]?.startsWith('Build a Caf'))) ? briefs[2] : undefined
  if (upgraded) return upgraded
  const index = previousBriefs.findIndex(entry => JSON.stringify(entry) === JSON.stringify(brief))
  return oldBriefs[index] ?? brief
}

function storyFor(brief: BuildBrief) {
  return stories[oldBriefs.findIndex(entry => JSON.stringify(entry) === JSON.stringify(brief))]
}

type Mission = BuildBrief & {
  start: IslandObject['kind']
  startLabel: string
  destinationLabel: string
  actor: string
  host: string
  neighborLine: string
  decorationLabel: string
  minimumLength: number
  scoreVersion: string
  returnHome?: boolean
  requiredDecorations?: number
  crossings?: number
  waystation?: { kind: IslandObject['kind']; label: string }
  destination: IslandObject['kind']
  decoration: IslandObject['kind'][]
  count: number
  arrival: string
  reward: string
  ending: string
}

const pipNeighborLine = 'Maple has flour at the market. Follow this road!'

const missions: Mission[] = [
  {
    title: "Pip's Pancake Run",
    description: 'Pip is out of flour. Build his home and a road to the market. On the way, he stops to talk to a character you create.',
    destination: 'shop', decoration: ['tree', 'pine', 'palm', 'willow', 'cherry'], count: 6,
    start: 'house', startLabel: 'cottage', destinationLabel: 'market stall', actor: 'Pip',
    host: 'Maple the shopkeeper', neighborLine: pipNeighborLine, decorationLabel: 'trees',
    minimumLength: 16, scoreVersion: '.market-and-back-trees', returnHome: true,
    checklist: ['Build a Main cottage from Buildings.', 'Build a Market stall from Buildings.',
      'Connect them with a walkable road at least 16 units long.',
      'Place someone from Characters beside the road. In What they say, enter: "' + pipNeighborLine + '"',
      'Plant 6 trees beside the road, with 3 on each side.'],
    arrival: 'The shopkeeper slides a paper bag across the counter. "Breakfast for the whole island, Pip?"',
    reward: 'Flour collected',
    ending: 'Pip is home with the flour.'
  },
  {
    title: 'The midnight boat',
    description: 'Mira hears three short blasts through the fog. Dad is almost home! Build a lighthouse to send a signal, then light a road so Mira can reach the boathouse to meet him.',
    start: 'lighthouse', startLabel: 'lighthouse', destination: 'boathouse', destinationLabel: 'boathouse', actor: 'Mira',
    host: "Mira's dad", neighborLine: 'That was your dad! Follow the lights to the boathouse.',
    decoration: ['lamppost', 'groundlamp', 'torch'], decorationLabel: 'lights', requiredDecorations: 4, count: 6,
    minimumLength: 18, scoreVersion: '.lighthouse-crossing', crossings: 1,
    checklist: ['Build a Lighthouse from Buildings.', 'Build a Boathouse from Buildings.',
      'Connect them with a walkable road at least 18 units long.',
      'Place someone from Characters beside the road. In What they say, enter: "That was your dad! Follow the lights to the boathouse."',
      'Put 4 lights beside the road from Outdoor > Lamps & torches.',
      'Add a River from Water and cross it with a bridge. Connect a path to each bank.'],
    arrival: '"Mira! I saw your signal through the fog!" Dad lifts a little ship in a bottle out of his coat.',
    reward: 'Boat safely home',
    ending: 'Mira and Dad watch the fog lift from the boathouse.',
  },
  {
    title: 'A birthday for two',
    description: 'Jo and her twin Kit think everyone has forgotten their birthday. Build their cottage and a flower-lined road to the café. At a gazebo between the crossings, a friend has an invitation for Jo.',
    start: 'house', startLabel: 'cottage', destination: 'cafe', destinationLabel: 'café', actor: 'Jo',
    host: 'Kit', neighborLine: 'Happy birthday! Kit is waiting at the café. Follow the flowers!',
    decoration: ['flowers'], decorationLabel: 'wildflower patches', requiredDecorations: 5, count: 7,
    minimumLength: 20, scoreVersion: '.birthday-crossings', crossings: 2, waystation: { kind: 'gazebo', label: 'gazebo' },
    checklist: ['Build a Main cottage from Buildings.', 'Build a Café from Buildings.',
      'Connect them with a walkable road at least 20 units long.',
      'Place someone from Characters beside the road. In What they say, enter: "Happy birthday! Kit is waiting at the party. Follow the flowers!"',
      'Place 5 patches of Wildflowers beside the road from Plants.',
      'Build two rivers and cross both on bridges. Connect a path to each bank.',
      'Build a Gazebo from Buildings between the two bridges. Place the character with the invitation beside it.'],
    arrival: 'Kit opens the door and everyone shouts, "Surprise!" There are two cakes on the counter.',
    reward: 'Party found',
    ending: 'Two cakes, two wishes, and a room full of friends. The twins blow out their candles together.',
  },
]

export const briefs: BuildBrief[] = missions.map(({ title, description, checklist }) => ({ title, description, checklist }))

export function missionFor(brief: BuildBrief) {
  if (brief.exampleId) return undefined
  return missions[briefs.findIndex(entry => JSON.stringify(entry) === JSON.stringify(brief))]
}

export function buildScoreKey(id: string, brief: BuildBrief) {
  return 'build.pass.' + id + (missionFor(brief)?.scoreVersion ?? '')
}

export function startBuild(brief: BuildBrief) {
  const map = islandTemplate('blank-island')
  const mission = missionFor(brief)
  if (mission) {
    map.spawn = { x: 0, z: 8 }
    if (mission.start === 'lighthouse') map.theme = 'lantern-marsh'
    map.intro = mission.description
    map.ending = mission.ending
  }
  return map
}

export function readBrief(hash: string): BuildBrief | undefined {
  try {
    const { title, description, checklist } = JSON.parse(decodeURIComponent(hash.slice(1)))
    const valid = (value: unknown, limit: number) => typeof value === 'string' && value.trim() && value.length <= limit
    if (valid(title, 60) && valid(description, 300) && Array.isArray(checklist) && checklist.length && checklist.length <= 5 &&
        checklist.every(item => valid(item, 80))) return { title, description, checklist }
  } catch { /* malformed invitation */ }
}

export function isStarter(brief: BuildBrief) {
  return !brief.exampleId && (!!missionFor(brief) || !!storyFor(brief) || legacyBriefs.some(entry => JSON.stringify(entry) === JSON.stringify(brief)))
}

const localArrival = (site: IslandObject, point: IslandObject | IslandProjectMap['spawn']) => {
  const angle = (site.turn ?? 0) * Math.PI / 180
  const dx = point.x - site.x, dz = point.z - site.z
  return { x: dx * Math.cos(angle) + dz * Math.sin(angle), z: dz * Math.cos(angle) - dx * Math.sin(angle) }
}

function* missionRoutes(map: IslandProjectMap, cottages: IslandObject[], shops: IslandObject[]) {
  if (!cottages.length || !shops.length || !map.roads?.length) return
  const world = playableIsland('', map)
  const ground = makeGround(world, [])
  const routeOnRoad = roadRouter(map.roads, ground, world.crossings)
  const roadLines = map.roads.map(piece => ({ line: riverPoints(piece, 28, 0.6), width: piece.width }))
  const road = roadLines.flatMap(piece => piece.line).filter(ground)
  const terrain = { ...world, sites: [], crossings: [], roads: [] }
  const dryGround = makeGround(terrain, [])
  const islandGround = makeGround({ ...terrain, rivers: [] }, [])
  const riverBanks = (map.rivers ?? []).map(river => makeGround({ ...terrain, rivers: [river] }, []))
  const bridges = world.crossings.filter(bridge => {
    if (!dryGround(bridge.from) || !dryGround(bridge.to)) return false
    const approaches = (bank: IslandProjectMap['spawn'], piece: (typeof roadLines)[number]) =>
      piece.line.some(point => dryGround(point) && distance(point, bank) <= piece.width / 2 + 1.5)
    return roadLines.some(piece => approaches(bridge.from, piece)) &&
      roadLines.some(piece => approaches(bridge.to, piece))
  })
  const stopsNear = (site: IslandObject, limit: number) => road.filter(point => distance(site, point) <= limit)
    .sort((a, b) => distance(a, site) - distance(b, site))
  const buildingStops = (site: IslandObject) => stopsNear(site, Math.max(5, siteFootprint(site) * 0.8))
  for (const cottage of cottages) {
    const starts = buildingStops(cottage)
    for (const shop of shops) {
      const ends = buildingStops(shop)
      let connection: { home: IslandProjectMap['spawn']; market: IslandProjectMap['spawn'];
        path: IslandProjectMap['spawn'][] } | undefined
      for (const home of starts) {
        for (const market of ends) {
          const path = routeOnRoad(home, market)
          if (!path) continue
          connection = { home, market, path }
          break
        }
        if (connection) break
      }
      if (!connection) continue
      const { home, market, path } = connection
      const length = path.reduce((total, point, index) => total + distance(point, index ? path[index - 1] : home), 0)
      const crossedBridges = new Set<number>()
      const crossedRivers = new Set<number>()
      let firstCrossing = Infinity
      let lastCrossing = -Infinity
      let traveled = 0
      for (const [index, to] of path.entries()) {
        const from = index ? path[index - 1] : home
        const span = distance(from, to)
        const samples = Math.ceil(span * 4)
        for (let step = 0; step < samples; step++) {
          const point = { x: from.x + (to.x - from.x) * step / samples, z: from.z + (to.z - from.z) * step / samples }
          if (dryGround(point) || !islandGround(point)) continue
          const bridge = bridges.findIndex(item => alongBridge(item, point) !== null)
          if (bridge < 0) continue
          const rivers = riverBanks.flatMap((bank, river) => bank(point) ? [] : [river])
          if (!rivers.length) continue
          const along = traveled + span * step / samples
          firstCrossing = Math.min(firstCrossing, along)
          lastCrossing = Math.max(lastCrossing, along)
          crossedBridges.add(bridge)
          rivers.forEach(river => crossedRivers.add(river))
        }
        traveled += span
      }
      const crossings = Math.min(crossedBridges.size, crossedRivers.size)
      yield { cottage, shop, home, market, path, length, routeOnRoad, stopsNear, crossings, firstCrossing, lastCrossing }
    }
  }
}

export function missionRoadProgress(mission: Mission, map: IslandProjectMap) {
  const land = makeGround({ ...playableIsland('', map), sites: [], roads: [] }, [])
  const cottages = map.objects.filter(item => item.kind === mission.start && land(item))
  const shops = map.objects.filter(item => item.kind === mission.destination && land(item))
  let length = 0
  for (const route of missionRoutes(map, cottages, shops)) length = Math.max(length, route.length)
  return { length: Math.floor(length), hasCottage: cottages.length > 0, hasMarket: shops.length > 0 }
}

function judgeMission(mission: Mission, map: IslandProjectMap, placed: IslandObject[]) {
  const cottages = placed.filter(item => item.kind === mission.start)
  const shops = placed.filter(item => item.kind === mission.destination)
  const defaultLine = newObject('keeper', map.spawn, '').text
  const neighbors = placed.filter(item => item.kind === 'keeper' && item.text.trim() && item.text.trim() !== defaultLine)
  let longest = 0
  let mostDecorations = 0
  let bestSides = [0, 0]
  let neighborReady = false
  let mostCrossings = 0
  let waystationReady = false
  let previewMap: IslandProjectMap | undefined
  let bonus = [false, false]

  for (const { cottage, shop, home, market, path, length, routeOnRoad, stopsNear, crossings, firstCrossing, lastCrossing } of missionRoutes(map, cottages, shops)) {
    longest = Math.max(longest, length)
    mostCrossings = Math.max(mostCrossings, crossings)
    if (length < mission.minimumLength) continue

    // Measure against the walk itself so a decoration or conversation on a side road cannot count.
    const segments = path.map((to, i) => ({ from: i ? path[i - 1] : home, to }))
    function roadside(point: IslandProjectMap['spawn']) {
      let best = { gap: Infinity, side: 0, traveled: 0 }
      let traveled = 0
      for (const { from, to } of segments) {
        const dx = to.x - from.x, dz = to.z - from.z
        const lengthSquared = dx * dx + dz * dz
        if (!lengthSquared) continue
        const along = Math.min(1, Math.max(0, ((point.x - from.x) * dx + (point.z - from.z) * dz) / lengthSquared))
        const gap = distance(point, { x: from.x + dx * along, z: from.z + dz * along })
        const length = Math.sqrt(lengthSquared)
        if (gap < best.gap) best = { gap, side: Math.sign(dx * (point.z - from.z) - dz * (point.x - from.x)), traveled: traveled + along * length }
        traveled += length
      }
      return best
    }
    const decorations = new Map<string, number>()
    for (const item of placed.filter(item => mission.decoration.includes(item.kind))) {
      const { gap, side } = roadside(item)
      if (gap >= 1 && gap <= 4 && side) decorations.set(item.x + ',' + item.z, side)
    }
    const sides = [...decorations.values()]
    const left = sides.filter(side => side > 0).length
    const right = sides.length - left
    mostDecorations = Math.max(mostDecorations, sides.length)
    const cappedCount = (counts: number[]) => counts.reduce((total, count) => total + Math.min(count, 3), 0)
    if (cappedCount([left, right]) > cappedCount(bestSides)) bestSides = [left, right]
    const neighborStop = neighbors.flatMap(item => {
      if (roadside(item).gap > 3 || distance(item, home) < 4 || distance(item, market) < 4) return []
      const meeting = stopsNear(item, 3).find(point => roadside(point).gap <= 1 &&
        distance(point, home) >= 3 && distance(point, market) >= 3 &&
        routeOnRoad(home, point) && routeOnRoad(point, market))
      return meeting ? [{ neighbor: item, meeting }] : []
    })[0]
    if (!neighborStop) continue
    const { neighbor, meeting } = neighborStop
    neighborReady = true
    if (mission.waystation) {
      const landmark = placed.find(item => {
        if (item.kind !== mission.waystation?.kind || distance(item, neighbor) > 5) return false
        const { gap, traveled } = roadside(item)
        return gap <= 5 && traveled > firstCrossing && traveled < lastCrossing
      })
      if (!landmark) continue
      waystationReady = true
    }
    if (crossings < (mission.crossings ?? 0)) continue
    if (mission.returnHome ? left < 3 || right < 3 : sides.length < (mission.requiredDecorations ?? 0)) continue
    if (mission.returnHome && !routeOnRoad(market, home)) continue
    const keeper = {
      ...newObject('keeper', { x: (shop.x + market.x) / 2, z: (shop.z + market.z) / 2 }, 'mission-shopkeeper', 'gardener'),
      name: mission.host, action: 'Talk', text: mission.arrival, result: mission.reward, followRoad: true,
      arrival: { x: (market.x - shop.x) / 2, z: (market.z - shop.z) / 2 },
    }
    const candidate: IslandProjectMap = {
      ...map, intro: mission.description, ending: mission.ending, spawn: home, startInMap: false,
      objects: [...map.objects.map(item => item.id === cottage.id && mission.returnHome ? {
        ...item, name: "Pip's cottage", text: 'Pip sets the bag of flour down at home.',
        result: 'Back home', arrival: localArrival(item, home), followRoad: true,
      } : item.id === neighbor.id ? { ...item, arrival: localArrival(item, meeting), followRoad: true } : item), keeper],
      rules: [
        { id: 'preview-market', kind: 'unlock', target: keeper.id, after: [neighbor.id] },
        ...(mission.returnHome ? [{ id: 'preview-return', kind: 'unlock' as const, target: cottage.id, after: [keeper.id] }] : []),
        { id: 'preview-trip', kind: 'finish', target: '', after: [neighbor.id, keeper.id, ...(mission.returnHome ? [cottage.id] : [])] },
      ],
    }
    if (islandProblem(playableIsland(mission.title, candidate))) continue
    const awards = [left > 0 && right > 0,
      mission.requiredDecorations ? sides.length >= mission.count : left >= 3 && right >= 3]
    if (!previewMap || awards.filter(Boolean).length > bonus.filter(Boolean).length) {
      previewMap = candidate
      bonus = awards
    }
  }

  const decorated = mission.returnHome ? bestSides.every(count => count >= 3) : mostDecorations >= (mission.requiredDecorations ?? 0)
  const progress = [cottages.length > 0, shops.length > 0, longest >= mission.minimumLength, neighborReady, decorated, mostCrossings >= (mission.crossings ?? 0), waystationReady]
  const checks = mission.checklist.map((text, index) => ({
    done: progress[index],
    text: index === 2 ? text + ' (' + Math.floor(longest) + '/' + mission.minimumLength + ')' :
      index === 4 ? text + (mission.returnHome ? ' (' + bestSides.join('/3 and ') + '/3)' : ' (' + mostDecorations + '/' + mission.requiredDecorations + ')') :
      index === 5 ? text + ' (' + mostCrossings + '/' + mission.crossings + ')' : text,
  }))
  const hint = !cottages.length ? mission.checklist[0] :
    !shops.length ? mission.checklist[1] :
    mission.crossings && mostCrossings < mission.crossings ? 'Cross each river with a bridge and connect a road to each end.' :
    !longest ? 'Bring the road up to both buildings and leave room to walk.' :
    longest < mission.minimumLength ? 'Move the ' + mission.destinationLabel + ' farther away and extend the road.' :
    !neighbors.length ? 'Select your character and change What they say. Try: ' + mission.neighborLine :
    !neighborReady ? 'Move the character beside the road, between the two buildings.' :
    !decorated && mission.returnHome ? 'Put three trees close to each side of the road. Leave the pavement clear.' :
    !decorated ? 'Add more ' + mission.decorationLabel + ' beside the road.' :
    mission.waystation && !waystationReady ? 'Build a ' + mission.waystation.label + ' between the two bridges and put your character next to it.' :
    !previewMap ? 'Make sure the same route has the character, decorations, and room to walk.' : ''
  return { checks, passed: !!previewMap, problem: '', stars: previewMap ? 1 + bonus.filter(Boolean).length : 0,
    bonus, hint, previewMap }
}

export function assess(brief: BuildBrief, map: IslandProjectMap) {
  const world = playableIsland(brief.title, map)
  const problem = islandProblem(world)
  const ground = makeGround({ ...world, sites: [], roads: [] }, [])
  const placed = world.sites
    .flatMap(object => object.group ? groupMembers(object) : [object])
    .filter(object => ground(object))
  const mission = missionFor(brief)
  if (mission) return judgeMission(mission, map, placed)
  const goals = storyFor(brief)?.goals ?? (isStarter(brief) ? starters[brief.title] : undefined)
  const checks = goals?.map(([kind, requirement], index) => {
    const positions = new Set(placed.filter(item => item.kind === kind).map(item => [item.x, item.z].join(',')))
    return { done: positions.size >= (typeof requirement === 'number' ? requirement : 1), text: brief.checklist[index] }
  })
  const missing = brief.exampleId
    ? (!exampleChecklist(map).length ? 'Add a piece to the island before submitting.' : '')
    : (!placed.length ? 'Add an object on land to get started.' : '')
  return { checks, stars: 0, bonus: undefined, hint: undefined, previewMap: undefined, problem: problem || missing,
    passed: !!checks && checks.every(check => check.done) && !problem }
}
