import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { islandProjectMap } from '../server/island-projects.mjs'

// Outer dimensions of the campus pieces from the venue models, including their decks.
const sizes = {
  parking: [12.6, 9], clubmodern: [12, 9.5], football: [17.4, 11.6],
  tennis: [26.4, 15.4], padel: [21.4, 11.6], basketball: [13.4, 8.4],
  lappool: [15.5, 9.5], resortpool: [13, 11.5], playground: [8.6, 8.6],
  park: [6.6, 6.6], pergola: [4.8, 4.2],
}

const server = await createServer({
  configFile: false, server: { middlewareMode: true, hmr: false, watch: null },
  optimizeDeps: { noDiscovery: true }, appType: 'custom',
})
try {
  const { spaceTemplate } = await server.ssrLoadModule('/src/spaces/spaceTemplates.ts')
  const { fieldsideShelterUpdate } = await server.ssrLoadModule('/src/spaces/fieldside.ts')
  const { playableIsland, islandProblem } = await server.ssrLoadModule('/src/expeditions/islandProject.ts')
  const { makeGround, shoreline, interactionPoint, riverPoints, siteScale, groupMembers } = await server.ssrLoadModule('/src/expeditions/maps.ts')
  const source = spaceTemplate('club')
  const map = playableIsland('Fieldside', source)
  const [island] = map.islands
  const ground = makeGround(map, [])
  const shelter = map.sites.find(({ id }) => id === 'green-gazebo')
  const fountain = map.sites.find(({ id }) => id === 'green-fountain')
  // Radius of the shelter pad, plus the outer corners of the four ParkCompound hedges.
  for (const [x, z, length] of [[-4.6, 0, 3.6], [4.6, 0, 3.6], [-2.6, -4.2, 3], [2.6, -4.2, 3]]) {
    assert(Math.hypot(shelter.x - fountain.x - x, shelter.z - fountain.z - z) > 3.4 + Math.hypot(length / 2, 0.35),
      'The garden shelter overlaps a fountain hedge')
  }
  const withOldShelter = { ...source, objects: source.objects.map((object) =>
    object.id === shelter.id ? { ...object, x: -1.5, z: -17.1 } : object) }
  assert.deepEqual(fieldsideShelterUpdate(withOldShelter), { x: shelter.x, z: shelter.z })
  assert.equal(fieldsideShelterUpdate(source), undefined)
  const sides = [-1, 1]
  const gap = ({ x, z }) => {
    const dx = x - island.x
    const dz = z - island.z
    const angle = Math.atan2(dz / island.rz, dx / island.rx)
    return Math.hypot(Math.cos(angle) * island.rx, Math.sin(angle) * island.rz) * shoreline(island, angle) - Math.hypot(dx, dz)
  }
  const parcels = map.sites.flatMap((site) => {
    const size = sizes[site.kind]
    if (!size) return []
    assert.equal(site.turn ?? 0, 0, site.name + ' parcel must stay aligned with its walks')
    return [{ ...site, halfWidth: size[0] * siteScale(site) / 2, halfDepth: size[1] * siteScale(site) / 2 }]
  })

  assert.equal(islandProblem(map), '')
  for (const [index, parcel] of parcels.entries()) {
    for (const x of sides) for (const z of sides) {
      assert(gap({ x: parcel.x + x * parcel.halfWidth, z: parcel.z + z * parcel.halfDepth }) > 3.3, parcel.name + ' crosses the running track')
    }
    for (const next of parcels.slice(index + 1)) {
      assert(Math.abs(parcel.x - next.x) >= parcel.halfWidth + next.halfWidth ||
        Math.abs(parcel.z - next.z) >= parcel.halfDepth + next.halfDepth, parcel.name + ' overlaps ' + next.name)
    }
  }

  for (const road of map.roads) {
    const half = road.width / 2 + (road.style === 'asphalt' ? 0 : 0.25)
    const points = riverPoints(road, 180, 0.6)
    for (const [index, point] of points.entries()) {
      const before = points[Math.max(0, index - 1)]
      const after = points[Math.min(points.length - 1, index + 1)]
      const length = Math.hypot(after.x - before.x, after.z - before.z)
      for (const offset of [-half, -half / 2, 0, half / 2, half]) {
        const x = point.x - (after.z - before.z) * offset / length
        const z = point.z + (after.x - before.x) * offset / length
        assert(gap({ x, z }) > 3.3, road.name + ' crosses the running track')
        assert(Math.hypot(x - shelter.x, z - shelter.z) >= 3.4, road.name + ' cuts through the garden shelter')
        for (const parcel of parcels) {
          assert(Math.abs(x - parcel.x) >= parcel.halfWidth - 0.12 ||
            Math.abs(z - parcel.z) >= parcel.halfDepth - 0.12, road.name + ' cuts through ' + parcel.name)
        }
      }
    }
  }

  const west = parcels.find(({ id }) => id === 'west-parking')
  const east = parcels.find(({ id }) => id === 'east-parking')
  const aisle = map.roads.find(({ id }) => id === 'parking-aisle')
  const drive = map.roads.find(({ id }) => id === 'entry-drive')
  assert.deepEqual(aisle.from, { x: west.x + west.halfWidth, z: west.z })
  assert.deepEqual(aisle.to, { x: east.x - east.halfWidth, z: east.z })
  assert.equal(drive.to.z, aisle.from.z + aisle.width / 2)
  assert.equal(drive.style, 'asphalt')
  assert.equal(aisle.style, 'asphalt')

  const gate = map.sites.find(({ id }) => id === 'arrival-gate')
  assert(!map.sites.some(({ kind }) => kind === 'flowerbed'), 'Fieldside starts without planters')
  const entranceFurniture = sides.map((side) => ({
    x: gate.x + side * 3.6, z: gate.z + 2.6, halfWidth: 0.8, halfDepth: 0.45,
  }))
  for (const [index, box] of entranceFurniture.entries()) {
    for (const other of entranceFurniture.slice(index + 1)) {
      assert(Math.abs(box.x - other.x) > box.halfWidth + other.halfWidth ||
        Math.abs(box.z - other.z) > box.halfDepth + other.halfDepth, 'Entrance furniture overlaps')
    }
    for (const road of map.roads) {
      const points = riverPoints(road, 100, 0.6)
      const width = road.width / 2 + (road.style === 'asphalt' ? 0 : 0.25)
      for (const [i, point] of points.entries()) {
        const before = points[Math.max(0, i - 1)]
        const after = points[Math.min(points.length - 1, i + 1)]
        const dx = after.x - before.x
        const dz = after.z - before.z
        const length = Math.hypot(dx, dz)
        const normalX = -dz / length
        const normalZ = dx / length
        const sideways = (box.x - point.x) * normalX + (box.z - point.z) * normalZ
        const offset = Math.max(-width, Math.min(width, sideways))
        assert(Math.abs(point.x + normalX * offset - box.x) >= box.halfWidth ||
          Math.abs(point.z + normalZ * offset - box.z) >= box.halfDepth, 'Entrance furniture blocks ' + road.name)
      }
    }
  }

  for (const site of map.sites) {
    if (site.arrival) assert(ground(interactionPoint(site)), site.name + ' needs a walkable arrival')
    if (site.group) for (const member of groupMembers(site)) {
      assert(gap(member) > 4.2, site.id + ' places scenery on the running track')
    }
  }
  const shared = islandProjectMap({ ...source, closeWalk: true })
  assert.equal(shared?.roads.find(({ id }) => id === aisle.id)?.style, 'asphalt')
  assert.equal(shared?.closeWalk, undefined)
  assert.equal(shared?.objects.find(({ id }) => id === 'green-west-palms')?.heightScale, 1.55)
  for (const z of [-8, -9, -10, -11, -12, -13, -14, -15, -16]) {
    assert(ground({ x: 6.65, z }), 'The garden promenade is blocked at ' + z)
  }
  console.log('Passed Fieldside parcel clearance, walk and track clearance, parking connections, and visitor arrivals.')
} finally {
  await server.close()
}
