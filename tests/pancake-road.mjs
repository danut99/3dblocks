import assert from 'node:assert/strict'
import { createServer } from 'vite'

const server = await createServer({
  configFile: false, server: { middlewareMode: true, hmr: false, watch: null },
  optimizeDeps: { noDiscovery: true }, appType: 'custom',
})

try {
  const { assess, briefs, exampleChecklist, startBuild } = await server.ssrLoadModule('/src/playground/buildBriefs.ts')
  const { newObject, playableIsland } = await server.ssrLoadModule('/src/expeditions/islandProject.ts')
  const { defaultGroup, distance, groupMembers, interactionPoint, makeGround, overLandOf, riverPoints, roadLampPositions, roadRouter, walkRoute } =
    await server.ssrLoadModule('/src/expeditions/maps.ts')
  const brief = briefs[0]
  const map = startBuild(brief)
  const from = { x: -12, z: 0 }
  const to = { x: 12, z: 0 }
  const road = { id: 'road', name: 'Market road', style: 'avenue', from, to, width: 2,
    points: [from, { x: 0, z: 4 }, to] }
  const line = riverPoints(road, 28, 0.6)
  const center = line[14]
  const lamp = newObject('lamppost', center, 'lamp')
  const unobstructedRoute = roadRouter([{ ...road, width: 4 }], () => true)(from, to)
  assert.ok(unobstructedRoute?.some(point => point.z > 3.5), 'A wide curve still draws Pip toward its center')
  map.roads = [road]
  map.objects = [
    newObject('house', { x: -15, z: 0 }, 'home'),
    newObject('shop', { x: 15, z: 0 }, 'market'),
    { ...newObject('keeper', { x: -3, z: 2 }, 'neighbor'), text: 'Maple has flour at the market. Follow this road!' },
    ...[5, 14, 23].flatMap(index => [-1, 1].map(side =>
      newObject('pine', { x: line[index].x, z: line[index].z + 2.8 * side }, `pine-${index}-${side}`))),
    lamp,
  ]
  const result = assess(brief, map)
  assert.equal(result.passed, true, JSON.stringify(result.checks))
  assert.equal(result.stars, 3)
  const preview = playableIsland(brief.title, result.previewMap)
  const ground = makeGround(preview, [])
  const avenueLamps = roadLampPositions(road, overLandOf(preview))
  assert.ok(avenueLamps.length > 0)
  const openAvenue = { ...preview, sites: [] }
  for (const style of ['avenue', undefined]) {
    const avenueGround = makeGround({ ...openAvenue, roads: [{ ...road, style }] }, [])
    for (const post of avenueLamps) assert.equal(avenueGround(post), false, 'Every rendered road lamp blocks walking')
    const [post] = avenueLamps
    const approach = { x: post.x, z: post.z - 1 }
    const beyond = { x: post.x, z: post.z + 1 }
    assert.ok(walkRoute(approach, beyond, avenueGround)?.length > 1, 'Click-to-walk goes around the lamp')
  }
  const widenedRoad = { ...road, width: 4 }
  const widenedGround = makeGround({ ...openAvenue, roads: [widenedRoad] }, [])
  assert.ok(avenueLamps.every(widenedGround), 'Widening the avenue moves its colliders with the lamps')
  assert.ok(roadLampPositions(widenedRoad, overLandOf(preview)).every(post => !widenedGround(post)))
  const dirtGround = makeGround({ ...openAvenue, roads: [{ ...road, style: 'dirt' }] }, [])
  assert.ok(avenueLamps.every(dirtGround), 'Changing the style removes the lamp colliders')
  const routeOnRoad = roadRouter(map.roads, ground)
  const pavementOnly = roadRouter(map.roads, () => true)
  assert.equal(ground(lamp), false)
  assert.equal(routeOnRoad(from, { x: 0, z: 0 }), null, 'The grass across the bend is not a destination')

  const stops = [preview.spawn, ...['neighbor', 'mission-shopkeeper', 'home'].map(id =>
    interactionPoint(preview.sites.find(site => site.id === id)))]
  for (let leg = 1; leg < stops.length; leg++) {
    let start = stops[leg - 1]
    const path = routeOnRoad(start, stops[leg])
    assert.ok(path, 'Pip can reach every stop on the road')
    for (const end of path) {
      const samples = Math.ceil(distance(start, end) * 8)
      for (let step = 1; step <= samples; step++) {
        const point = { x: start.x + (end.x - start.x) * step / samples, z: start.z + (end.z - start.z) * step / samples }
        assert.ok(ground(point), 'Pip clears the lamp')
        assert.ok(pavementOnly(point, point), 'Pip stays on the pavement through bends')
      }
      start = end
    }
  }
  for (const kind of ['groundlamp', 'torch']) {
    const light = newObject(kind, center, kind)
    assert.equal(makeGround({ ...preview, sites: [light] }, [])(light), false)
  }
  assert.equal(assess(brief, { ...map, objects: map.objects.filter(object => object.id !== 'pine-5-1') }).passed, false)

  const grove = { ...newObject('trees', center, 'grove'), group: { ...defaultGroup('trees', 'tree', 3, 'row'), gap: 2 } }
  const [leftTree, middleTree, rightTree] = groupMembers(grove)
  const building = newObject('lighthouse', rightTree, 'lighthouse')
  const path = { ...road, style: 'dirt', points: undefined,
    from: { x: center.x, z: center.z - 5 }, to: { x: center.x, z: center.z + 5 } }
  const wooded = { ...map, roads: [path], objects: [grove, building, newObject('pine', center, 'pine')] }
  const visible = world => groupMembers(world.sites.find(({ id }) => id === grove.id))
  const cleared = playableIsland('', wooded)
  assert.deepEqual(visible(cleared), [leftTree], 'The road and the building each hide one tree in the group')
  assert.ok(cleared.sites.some(({ id }) => id === building.id), 'The building stays visible')
  assert.ok(!cleared.sites.some(({ id }) => id === 'pine'), 'A single tree on the road is hidden')
  const clearedGround = makeGround(cleared, [])
  assert.ok(clearedGround(middleTree), 'A hidden tree no longer blocks walking')
  assert.ok(!clearedGround(leftTree), 'The remaining roadside tree still blocks walking')
  assert.ok(exampleChecklist(wooded).includes('1 × Classic tree'), 'The brief counts visible trees')
  assert.deepEqual(visible(playableIsland('', { ...wooded, roads: [] })), [leftTree, middleTree], 'Removing the road restores its tree')
  assert.deepEqual(visible(playableIsland('', { ...wooded, objects: [grove], roads: [] })), [leftTree, middleTree, rightTree],
    'Removing the building restores its tree too')
  assert.equal(grove.group.count, 3)
  console.log('Passed Pip’s curved-road story, lamp avoidance, and road and building tree clearance.')
} finally {
  await server.close()
}
