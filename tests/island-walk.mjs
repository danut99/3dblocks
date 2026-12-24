import assert from 'node:assert/strict'
import { createServer } from 'vite'

// Use the same geometry and collision footprints as the 3D scene, without a WebGL context.
const server = await createServer({
  configFile: false, server: { middlewareMode: true, hmr: false, watch: null },
  optimizeDeps: { noDiscovery: true }, appType: 'custom',
})
try {
  const { paths, pathDistance, walkable } = await server.ssrLoadModule('/src/world/terrain.ts')
  const { places, placeEntrance, spawn } = await server.ssrLoadModule('/src/world/places.ts')
  const { blocked, canStand, setBuiltPlaces } = await server.ssrLoadModule('/src/world/colliders.ts')
  const { walkRoute } = await server.ssrLoadModule('/src/world/tourRoute.ts')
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
