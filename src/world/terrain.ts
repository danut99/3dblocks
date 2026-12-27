/**
 * The island's geography: shape, river, hill, paths, bridges — plus the rules for walking on it.
 * Everything is pure math so the 3D scene, the minimap and the characters all agree.
 */
import { CatmullRomCurve3, Vector3 } from 'three'

export type Point = { x: number; z: number }

export function random(seed: number) {
  let state = seed
  return () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0
    return state / 4294967296
  }
}

/** One knob to make the whole island bigger or smaller. */
export const S = 1.3

/* ---------- Shape ---------- */

export const main = { x: 0, z: 0, rx: 34 * S, rz: 30 * S }
export const islet = { x: 0, z: -40 * S, radius: 8 }

export function outline(angle: number) {
  const c = Math.cos(angle)
  const s = Math.sin(angle)
  const ellipse = 1 / Math.sqrt((c / main.rx) ** 2 + (s / main.rz) ** 2)
  return ellipse * (1 + 0.045 * Math.sin(3 * angle + 1) + 0.035 * Math.sin(5 * angle + 2) + 0.025 * Math.sin(8 * angle))
}

export const edgePoint = (angle: number, fraction: number): Point => {
  const r = outline(angle) * fraction
  return { x: main.x + Math.cos(angle) * r, z: main.z + Math.sin(angle) * r }
}

export function insideMain(x: number, z: number, fraction = 1) {
  const dx = x - main.x
  const dz = z - main.z
  return Math.hypot(dx, dz) < outline(Math.atan2(dz, dx)) * fraction
}

export const insideIslet = (x: number, z: number, fraction = 1) => Math.hypot(x - islet.x, z - islet.z) < islet.radius * fraction

/* ---------- River ---------- */

export const riverWidth = 3.6
const riverCurve = new CatmullRomCurve3(
  [[-38, -1], [-27, 1.5], [-16, 4], [-6, 4.6], [3, 3], [12, -0.5], [22, -3], [38, -5]].map(([x, z]) => new Vector3(x * S, 0, z * S)),
)
const allRiver = riverCurve.getSpacedPoints(220)
/** River samples within the island outline. */
export const river = allRiver.filter((point) => insideMain(point.x, point.z, 0.985))

function nearestOn(points: Vector3[], x: number, z: number) {
  let best = Infinity
  let index = 0
  for (let i = 0; i < points.length; i++) {
    const d = (points[i].x - x) ** 2 + (points[i].z - z) ** 2
    if (d < best) { best = d; index = i }
  }
  return { distance: Math.sqrt(best), index }
}

export const riverDistance = (x: number, z: number) => nearestOn(allRiver, x, z).distance

/* ---------- Hill ---------- */

/** The Quest Arena stands on the flat top (`plateau`) so its round pad sits flush with the grass. */
export const hill = { x: -16 * S, z: -15 * S, radius: 15, plateau: 7.5, height: 2.2 }
export const pond = { x: 23 * S, z: -13 * S, radius: 4 }

/* ---------- Paths ---------- */

const rawPaths: [number, number][][] = [
  [[0, 27], [0, 21], [0, 15], [0.5, 9], [1.5, 3.5], [1, -2], [0, -6], [0, -12], [0, -20], [0, -26], [0, -30], [0, -33.5], [0, -35.5]],
  [[0, 13], [-6, 13], [-13, 13.5], [-17, 11], [-21, 9]],
  [[0, 13], [6, 13], [12, 13.5], [16, 11.5], [20, 9.5]],
  [[-17, 11], [-16, 6], [-15.5, 2], [-15, -3], [-15, -8.5]],
  [[20, 9.5], [20.5, 4], [20.5, -1], [18, -7], [14, -12]],
  [[0, -6], [-6, -7], [-11, -8], [-15, -8.5]],
  [[0, -6], [6, -8], [10, -10], [14, -12]],
]
const pathDefs = rawPaths.map((points) => points.map(([x, z]) => [x * S, z * S] as [number, number]))

export const paths = pathDefs.map((points) => {
  const curve = new CatmullRomCurve3(points.map(([x, z]) => new Vector3(x, 0, z)), false, 'catmullrom', 0.2)
  return curve.getSpacedPoints(Math.max(2, Math.round(curve.getLength() / 0.9)))
})
export const pathPoints = pathDefs
export const allPathSamples = paths.flat()

export const pathDistance = (x: number, z: number) => nearestOn(allPathSamples, x, z).distance

/* ---------- Bridges ---------- */

export type Bridge = { x: number; z: number; angle: number; length: number; width: number; arch: number; sky: boolean }

/** Bridges appear wherever a path crosses the river, plus the sky bridge to the portal islet. */
export const bridges: Bridge[] = (() => {
  const list: Bridge[] = []
  for (const samples of paths) {
    let best = { distance: Infinity, index: -1 }
    samples.forEach((point, index) => {
      const distance = riverDistance(point.x, point.z)
      if (distance < best.distance) best = { distance, index }
    })
    if (best.distance > 1.4 || !insideMain(samples[best.index].x, samples[best.index].z, 0.97)) continue
    const at = samples[best.index]
    const before = samples[Math.max(0, best.index - 1)]
    const after = samples[Math.min(samples.length - 1, best.index + 1)]
    list.push({ x: at.x, z: at.z, angle: Math.atan2(after.x - before.x, after.z - before.z), length: 7, width: 2.4, arch: 0.75, sky: false })
  }
  const northEdge = edgePoint(-Math.PI / 2, 1)
  const isletEdge = islet.z + islet.radius
  const length = northEdge.z - isletEdge + 2.4
  list.push({ x: 0, z: (northEdge.z + isletEdge) / 2, angle: Math.PI, length, width: 2.2, arch: -0.25, sky: true })
  return list
})()

/** Position along/across a bridge, or null when not on it. `reach` extends the bridge lane past both ends. */
export function onBridge(x: number, z: number, reach = 0) {
  for (const bridge of bridges) {
    const dx = x - bridge.x
    const dz = z - bridge.z
    const along = dx * Math.sin(bridge.angle) + dz * Math.cos(bridge.angle)
    const across = dx * Math.cos(bridge.angle) - dz * Math.sin(bridge.angle)
    if (Math.abs(along) <= bridge.length / 2 + reach && Math.abs(across) <= bridge.width / 2) return { bridge, along }
  }
  return null
}

/* ---------- Height & walking ---------- */

const smooth = (t: number) => t * t * (3 - 2 * t)

export function groundHeight(x: number, z: number) {
  let y = 0
  const h = Math.max(0, Math.hypot(x - hill.x, z - hill.z) - hill.plateau) / (hill.radius - hill.plateau)
  if (h < 1) y += hill.height * smooth(1 - h)
  const r = riverDistance(x, z)
  if (r < 2.8) y -= 0.55 * smooth(1 - r / 2.8)
  const p = Math.hypot(x - pond.x, z - pond.z)
  if (p < pond.radius + 1) y -= 0.5 * smooth(1 - p / (pond.radius + 1))
  return y
}

export const roadStoneSurface = { radius: 0.66, baseRadius: 0.7, depth: 0.08, sides: 7 }

// Share the exact rendered stepping-stone positions with the walking surface.
export const roadStones = allPathSamples
  .filter(p => !onBridge(p.x, p.z) && (insideMain(p.x, p.z, 0.98) || insideIslet(p.x, p.z)) && riverDistance(p.x, p.z) > riverWidth / 2 + 0.2)
  .map((p, i) => {
    const jitter = random(i + 11)
    const x = p.x + (jitter() - 0.5) * 0.3
    const z = p.z + (jitter() - 0.5) * 0.3
    const angle = jitter() * 3
    const scaleX = 1 + jitter() * 0.3
    const scaleZ = 0.85 + jitter() * 0.3
    const y = groundHeight(p.x, p.z) + roadStoneSurface.depth / 2
    return { x, y, z, angle, scaleX, scaleZ, cos: Math.cos(angle), sin: Math.sin(angle) }
  })

const stoneSector = 2 * Math.PI / roadStoneSurface.sides
const stoneEdges = Array.from({ length: roadStoneSurface.sides }, (_, i) => {
  const angle = (i + 0.5) * stoneSector
  return { x: Math.sin(angle), z: Math.cos(angle) }
})
const stoneApothem = roadStoneSurface.radius * Math.cos(stoneSector / 2)
const stoneBucketSize = 2
const stoneBucket = (value: number) => Math.floor(value / stoneBucketSize)
const stoneBuckets = new Map<string, typeof roadStones>()
for (const stone of roadStones) {
  const reach = roadStoneSurface.radius * Math.max(stone.scaleX, stone.scaleZ)
  for (let x = stoneBucket(stone.x - reach); x <= stoneBucket(stone.x + reach); x++) {
    for (let z = stoneBucket(stone.z - reach); z <= stoneBucket(stone.z + reach); z++) {
      const key = x + ',' + z
      const bucket = stoneBuckets.get(key)
      if (bucket) bucket.push(stone)
      else stoneBuckets.set(key, [stone])
    }
  }
}

function roadStoneHeightAt(x: number, z: number) {
  let top = -Infinity
  const nearby = stoneBuckets.get(stoneBucket(x) + ',' + stoneBucket(z))
  if (!nearby) return top
  for (const stone of nearby) {
    const dx = x - stone.x
    const dz = z - stone.z
    const localX = (dx * stone.cos - dz * stone.sin) / stone.scaleX
    const localZ = (dx * stone.sin + dz * stone.cos) / stone.scaleZ
    if (stoneEdges.every(edge => localX * edge.x + localZ * edge.z <= stoneApothem)) {
      top = Math.max(top, stone.y + roadStoneSurface.depth / 2)
    }
  }
  return top
}

export function heightAt(x: number, z: number) {
  const bridge = onBridge(x, z)
  if (bridge) {
    const t = bridge.along / bridge.bridge.length + 0.5
    return bridge.bridge.arch * Math.sin(Math.PI * t) + (bridge.bridge.sky ? 0.05 : 0.14)
  }
  return Math.max(groundHeight(x, z), roadStoneHeightAt(x, z))
}

export function walkable(x: number, z: number) {
  if (onBridge(x, z)) return true
  if (insideIslet(x, z, 0.92)) return true
  // Landing strips: the shore margin is normally off-limits, but never between a bridge end and the land.
  if (onBridge(x, z, 3) && (insideMain(x, z, 1) || insideIslet(x, z, 1)) && riverDistance(x, z) > riverWidth / 2 + 0.3) return true
  if (Math.hypot(x - pond.x, z - pond.z) < pond.radius + 0.3) return false
  return insideMain(x, z, 0.965) && riverDistance(x, z) > riverWidth / 2 + 0.3
}

/* ---------- Routing along the paths ---------- */

const nodes = allPathSamples
const edges: number[][] = nodes.map(() => [])
{
  let offset = 0
  for (const samples of paths) {
    for (let i = 0; i < samples.length - 1; i++) { edges[offset + i].push(offset + i + 1); edges[offset + i + 1].push(offset + i) }
    offset += samples.length
  }
  for (let a = 0; a < nodes.length; a++) {
    for (let b = a + 1; b < nodes.length; b++) {
      if (Math.hypot(nodes[a].x - nodes[b].x, nodes[a].z - nodes[b].z) < 1.4 && !edges[a].includes(b)) { edges[a].push(b); edges[b].push(a) }
    }
  }
}
export const pathGraph = { nodes, edges }

type CanStand = (x: number, z: number) => boolean

export function clearLine(from: Point, to: Point, canStand: CanStand) {
  const steps = Math.ceil(Math.hypot(to.x - from.x, to.z - from.z) / 0.1)
  for (let i = 1; i <= steps; i++) {
    const t = i / steps
    if (!canStand(from.x + (to.x - from.x) * t, from.z + (to.z - from.z) * t)) return false
  }
  return true
}

/** Route between two road samples. Only cross junctions along unobstructed edges. */
export function roadPath(start: number, goal: number, clear: (a: Point, b: Point) => boolean): Point[] {
  const distance = new Array(nodes.length).fill(Infinity)
  const previous = new Array<number>(nodes.length).fill(-1)
  const open = new Set<number>([start])
  distance[start] = 0
  while (open.size) {
    let current = -1
    for (const node of open) if (current < 0 || distance[node] < distance[current]) current = node
    open.delete(current)
    if (current === goal) break
    for (const next of edges[current]) {
      const cost = distance[current] + Math.hypot(nodes[next].x - nodes[current].x, nodes[next].z - nodes[current].z)
      if (cost >= distance[next] || !clear(nodes[current], nodes[next])) continue
      distance[next] = cost
      previous[next] = current
      open.add(next)
    }
  }
  if (!Number.isFinite(distance[goal])) return []
  const chain: Point[] = []
  for (let node = goal; node >= 0; node = previous[node]) chain.unshift({ x: nodes[node].x, z: nodes[node].z })
  return chain
}

/* ---------- Plazas ---------- */

export const plazas = [
  // Far enough south that they clear the Workshop and Clubhouse plots.
  { x: -17 * S, z: 10 * S, radius: 5.5, color: '#f1e3c2' },
  { x: 16 * S, z: 10 * S, radius: 5.5, color: '#e9d8bd' },
  { x: 0, z: -6 * S, radius: 4.2, color: '#f1e3c2' },
]
