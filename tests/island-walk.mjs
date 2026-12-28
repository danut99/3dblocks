import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { CylinderGeometry, Mesh, Raycaster, Vector3 } from 'three'

// Use the same geometry and collision footprints as the 3D scene, without a WebGL context.
const server = await createServer({
  configFile: false, server: { middlewareMode: true, hmr: false, watch: null },
  optimizeDeps: { noDiscovery: true }, appType: 'custom',
})
try {
  const { groundHeight, heightAt, onBridge, paths, pathDistance, roadStones, roadStoneSurface, walkable } = await server.ssrLoadModule('/src/world/terrain.ts')
  const { places, placeEntrance, spawn } = await server.ssrLoadModule('/src/world/places.ts')
  const { blocked, canStand, setBuiltPlaces } = await server.ssrLoadModule('/src/world/colliders.ts')
  const { advanceRoute, walkRoute } = await server.ssrLoadModule('/src/world/tourRoute.ts')
  const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)

  function checkTrip(from, to, onRoad = true) {
    const door = placeEntrance(to)
    const route = walkRoute(from, door)
    assert.equal(route.at(-1), door, 'Missing route to ' + to.title)
    let current = from
    for (const point of route) {
      const samples = Math.ceil(distance(current, point) / 0.05)
      for (let i = 1; i <= samples; i++) {
        const x = current.x + (point.x - current.x) * i / samples
        const z = current.z + (point.z - current.z) * i / samples
        assert(canStand(x, z), 'Blocked on the way to ' + to.title + ' at ' + [x, z])
        if (onRoad) assert(pathDistance(x, z) < 1.6, 'Left the road to ' + to.title)
      }
      current = point
    }
  }

  const { radius, baseRadius, depth, sides } = roadStoneSurface
  const stoneGeometry = new CylinderGeometry(radius, baseRadius, depth, sides)
  const stoneMeshes = roadStones.map(stone => {
    const mesh = new Mesh(stoneGeometry)
    mesh.position.set(stone.x, stone.y, stone.z)
    mesh.rotation.y = stone.angle
    mesh.scale.set(stone.scaleX, 1, stone.scaleZ)
    mesh.updateMatrixWorld()
    return mesh
  })
  const down = new Vector3(0, -1, 0)
  const ray = new Raycaster()
  for (const stone of roadStones) {
    for (const offset of [-0.75, -0.3, 0, 0.3, 0.75]) {
      const x = stone.x + offset
      const z = stone.z + offset / 3
      if (onBridge(x, z)) continue
      ray.set(new Vector3(x, 10, z), down)
      const top = ray.intersectObjects(stoneMeshes).find(hit => hit.face.normal.y > 0.99)?.point.y ?? -Infinity
      assert(Math.abs(heightAt(x, z) - Math.max(groundHeight(x, z), top)) < 1e-6,
        'Walking height does not match the stepping stones at ' + [x, z])
    }
  }
  stoneGeometry.dispose()
  console.log('Passed walking height against the rendered stepping-stone tops.')

  for (const built of [false, true]) {
    setBuiltPlaces(() => built)
    for (const path of paths) {
      for (let i = 1; i < path.length; i++) {
        const a = path[i - 1], b = path[i]
        for (let j = 0; j <= 12; j++) {
          const x = a.x + (b.x - a.x) * j / 12, z = a.z + (b.z - a.z) * j / 12
          assert(walkable(x, z) && !blocked(x, z, 0.85), 'Obstructed road at ' + [x, z])
        }
      }
    }
    for (const to of places) {
      checkTrip(spawn, to)
      for (const from of places) if (from !== to) checkTrip(placeEntrance(from), to)
    }
  }

  // Crossing a waypoint must not throw away the rest of the frame's movement.
  const goal = placeEntrance(places.find(place => place.id === 'portal'))
  const route = walkRoute(spawn, goal)
  const length = route.reduce((sum, p, i) => sum + distance(route[i - 1] ?? spawn, p), 0)
  for (const fps of [20, 30, 60, 144]) {
    const player = { ...spawn }
    const steps = [spawn, ...route]
    const frames = Math.ceil(length / 5.6 * fps)
    for (let i = 0; i < frames; i++) {
      assert(advanceRoute(player, steps, 5.6 / fps))
      if (i < frames - 1) assert(steps.length, 'Arrived too early at ' + fps + ' fps')
    }
    assert.equal(steps.length, 0)
    assert.equal(distance(player, goal), 0)
  }
  console.log('Passed continuous walking to the portal at 20, 30, 60 and 144 fps.')

  const { lamps, plazaSeats, plazaPieceOffset } = await server.ssrLoadModule('/src/world/IslandTerrain.tsx')
  const { plazas } = await server.ssrLoadModule('/src/world/terrain.ts')
  const props = [...lamps]
  plazas.forEach((plaza, i) => {
    const piece = plazaPieceOffset(i)
    props.push({ x: plaza.x + piece.x, z: plaza.z + piece.z })
    for (const { angle, radius } of plazaSeats(i)) {
      props.push({ x: plaza.x + Math.cos(angle) * radius, z: plaza.z + Math.sin(angle) * radius })
    }
  })
  let approaches = 0
  for (const prop of props) {
    for (let i = 0; i < 8; i++) {
      const angle = i * Math.PI / 4
      for (let r = 0.5; r <= 3; r += 0.05) {
        const x = prop.x + Math.cos(angle) * r, z = prop.z + Math.sin(angle) * r
        if (!canStand(x, z)) continue
        checkTrip({ x, z }, places[approaches++ % places.length], false)
        break
      }
    }
  }
  console.log('Passed', approaches, 'approaches from beside lamps, seats and plaza landmarks.')

  assert.deepEqual(places.map(({ id }) => id), ['gate', 'portal', 'workshop', 'lab', 'arena', 'school', 'cafe', 'park'])
  const built = new Set()
  let player = spawn
  for (const place of places) {
    setBuiltPlaces(id => built.has(id))
    checkTrip(player, place)
    built.add(place.id)
    player = placeEntrance(place)
  }
  console.log('Passed road clearance, 128 entrance routes and the progressive island tour.')
} finally {
  await server.close()
}
