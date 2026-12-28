import { blocked, canStand, crossesObject } from './colliders'
import { allPathSamples, clearLine, roadPath, walkable } from './terrain'
import type { Point } from './terrain'

const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z)
export const clearWalk = (a: Point, b: Point) => !crossesObject(a, b) && clearLine(a, b, walkable)

/** Spend the full frame's travel distance, checking each bend before continuing.
 * Returns false if a new obstacle means we need to replan the remaining route. */
export function advanceRoute(player: Point, route: Point[], remaining: number) {
  while (remaining > 0 && route.length) {
    const target = route[0]
    const gap = distance(player, target)
    const reached = gap <= remaining
    const x = reached ? target.x : player.x + (target.x - player.x) * remaining / gap
    const z = reached ? target.z : player.z + (target.z - player.z) * remaining / gap
    const free = blocked(player.x, player.z) ? walkable : canStand
    if (!free(x, z)) return false
    player.x = x
    player.z = z
    if (!reached) break
    route.shift()
    remaining -= gap
  }
  return true
}

// When a player is behind scenery, find a short safe way back onto the road.
function detour(from: Point, goal: Point): Point[] {
  const size = 0.5
  type Node = Point & { cost: number; score: number; previous?: Node }
  const nodes = new Map<number, Node | null>()
  const open = new Set<Node>()
  function visit(x: number, z: number, previous?: Node) {
    const key = x * 1000 + z
    if (!nodes.has(key)) {
      const px = x * size, pz = z * size
      nodes.set(key, canStand(px, pz) ? { x: px, z: pz, cost: Infinity, score: Infinity } : null)
    }
    const node = nodes.get(key)
    if (!node) return
    const a = previous ?? from
    const cost = (previous?.cost ?? 0) + distance(a, node)
    if (cost >= node.cost || !clearWalk(a, node)) return
    node.cost = cost
    node.score = cost + distance(node, goal) * 1.25
    node.previous = previous
    open.add(node)
  }
  function neighbours(p: Point, previous?: Node) {
    const x = Math.round(p.x / size), z = Math.round(p.z / size)
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
      visit(x + dx, z + dz, previous)
    }
  }
  neighbours(from)
  while (open.size) {
    let best: Node | undefined
    for (const n of open) if (!best || n.score < best.score) best = n
    if (!best) break
    open.delete(best)
    if (distance(best, goal) < 1.3 && clearWalk(best, goal)) {
      const points: Point[] = [goal]
      for (let n: Node | undefined = best; n; n = n.previous) points.unshift({ x: n.x, z: n.z })
      // Smooth the staircase without taking shortcuts through corners or off bridges.
      const result: Point[] = []
      for (let i = 0; i < points.length; i++) {
        const a = result.at(-1) ?? from
        let j = Math.min(points.length - 1, i + 5)
        while (j > i && !clearWalk(a, points[j])) j--
        result.push(points[j])
        i = j
      }
      return result
    }
    neighbours(best, best)
  }
  return []
}

function joinRoad(p: Point) {
  const candidates = allPathSamples.map((sample, index) => ({ index, gap: distance(p, sample), sample }))
    .sort((a, b) => a.gap - b.gap)
  for (const { index, gap, sample } of candidates) {
    if (gap > candidates[0].gap + 2) break
    if (clearWalk(p, sample)) return { index, path: [sample] }
  }
  const { index, sample } = candidates[0]
  return { index, path: detour(p, sample) }
}

/** Building trips follow the stone paths. A short click on open ground stays direct. */
export function walkRoute(from: Point, goal: Point, followRoad = true): Point[] {
  if (!walkable(goal.x, goal.z)) return []
  if (!canStand(goal.x, goal.z)) {
    if (followRoad) return []
    const length = distance(from, goal)
    for (let i = 0.25; i < length; i += 0.25) {
      const x = goal.x + (from.x - goal.x) * i / length
      const z = goal.z + (from.z - goal.z) * i / length
      if (canStand(x, z)) { goal = { x, z }; break }
    }
    if (!canStand(goal.x, goal.z)) return []
  }
  const gap = distance(from, goal)
  if (gap <= (followRoad ? 3 : 12) && clearWalk(from, goal)) return [goal]
  const start = joinRoad(from)
  const end = joinRoad(goal)
  if (!start.path.length || !end.path.length) return []
  const road = roadPath(start.index, end.index, clearWalk)
  if (!road.length) return []
  // The graph includes both endpoints. Keep the final point identical to the requested goal.
  return [...start.path.slice(0, -1), ...road, ...end.path.slice(0, -1).reverse(), goal]
}
