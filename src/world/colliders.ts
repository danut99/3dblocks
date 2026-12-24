import { landmarks, plazaPieceOffset, plazaSeats, scenery, lamps } from './IslandTerrain'
import { facing, places } from './places'
import type { PlaceId } from './places'
import { plazas, walkable } from './terrain'

/** Solid footprints on the ground: circles, and boxes turned by `angle` (like a mesh's rotation-y). */
type Collider = { kind: 'circle'; x: number; z: number; r: number } | { kind: 'box'; x: number; z: number; hw: number; hd: number; angle: number }
type Shape = { x: number; z: number; r: number } | { x: number; z: number; w: number; d: number; angle?: number }

const PLAYER_RADIUS = 0.35

const box = (x: number, z: number, w: number, d: number, angle = 0): Shape => ({ x, z, w, d, angle })
const circle = (x: number, z: number, r: number): Shape => ({ x, z, r })
/** Shapes placed inside a child group at (x, z) turned by `angle`. */
const nested = (x: number, z: number, angle: number, shapes: Shape[]) => shapes.map((shape) => place(shape, x, z, angle))

function place(shape: Shape, x: number, z: number, angle: number): Shape {
  const cos = Math.cos(angle)
  const sin = Math.sin(angle)
  const moved = { x: x + shape.x * cos + shape.z * sin, z: z - shape.x * sin + shape.z * cos }
  return 'r' in shape ? { ...moved, r: shape.r } : { ...moved, w: shape.w, d: shape.d, angle: (shape.angle ?? 0) + angle }
}

const arenaRing = Array.from({ length: 20 }, (_, i) => {
  const a = (i / 20) * Math.PI * 2
  if (Math.abs(Math.atan2(Math.sin(a - Math.PI / 2), Math.cos(a - Math.PI / 2))) < 0.5) return null
  return box(Math.cos(a) * 2.8, Math.sin(a) * 2.4, 0.95, 0.5, -a + Math.PI / 2)
}).filter((shape): shape is Shape => !!shape)

/** Footprints of each finished building and its garden, in the place's own coordinates (front door towards +z). */
const buildingShapes: Record<PlaceId, Shape[]> = {
  gate: [
    circle(-2.8, 0, 0.45), circle(2.8, 0, 0.45),
    box(-4.4, 0.6, 2.4, 0.9), box(4.4, 0.6, 2.4, 0.9),
    ...[-4.2, -2.6, 2.6, 4.2].map((x) => circle(x, -1.8, 0.15)),
    box(-3.6, 2.6, 1.4, 0.45, 0.3), box(3.6, 2.6, 1.4, 0.45, -0.3),
  ],
  workshop: [
    box(0, 0, 4.2, 3), box(2.9, 1.2, 1, 1),
    circle(-4.6, -3.4, 0.25), box(4.4, -0.6, 1.8, 0.9),
  ],
  lab: [
    circle(0, 0, 2.2),
    box(-4.4, 0, 1.4, 4.1),
  ],
  arena: [
    ...arenaRing,
    circle(0, 0, 1.15),
    circle(-2.4, -1.2, 0.15), circle(2.4, -1.2, 0.15),
    circle(-1.3, -2.7, 0.1), circle(1.3, -2.7, 0.1),
    box(0, -6.05, 5, 1.3),
    ...nested(2.8, 3.6, -0.18, [box(0, 0, 1.6, 0.2)]),
  ],
  school: [
    box(0, 0, 3.8, 2.8),
    ...nested(2.6, 2, -0.4, [box(0, 0.05, 1.6, 0.3)]),
    circle(-4.8, -1.3, 0.12),
    circle(3.4, 0, 0.12), circle(5.8, 0, 0.12),
    ...nested(4.2, 3.4, -0.5, [box(0, 0.08, 0.9, 3.1)]),
  ],
  cafe: [
    box(0, 0, 3.6, 2.6),
    circle(-2, 2.6, 0.4), circle(0, 3.2, 0.4), circle(2, 2.6, 0.4),
    box(-4.4, 0.6, 1.6, 1), box(4.4, 0.6, 1.6, 1),
    box(0, -2.4, 3.2, 0.6),
  ],
  park: [
    circle(0, 0, 1.4),
    box(-2.3, -1.6, 0.8, 0.8), box(0, -2.4, 0.8, 0.8), box(2.3, -1.6, 0.8, 0.8),
    box(-2.4, 1.6, 1.3, 0.45, 0.6), box(2.4, 1.6, 1.3, 0.45, -0.6),
    box(-4.6, 0, 3.6, 0.7, Math.PI / 2), box(4.6, 0, 3.6, 0.7, Math.PI / 2),
    box(-2.6, -4.2, 3, 0.7, 0.4), box(2.6, -4.2, 3, 0.7, -0.4),
    box(-3.6, 3.6, 1.8, 0.9), box(3.6, 3.6, 1.8, 0.9),
    circle(-4.8, -3.4, 0.3), circle(4.8, -3.4, 0.3),
  ],
  portal: [
    circle(-2.6, 0, 0.45), circle(2.6, 0, 0.45),
    ...Array.from({ length: 6 }, (_, i) => {
      const a = (i / 6) * Math.PI * 2
      return circle(Math.cos(a) * 5, Math.sin(a) * 5, 0.4)
    }),
  ],
}
const constructionShapes = [box(0, 0, 2.8, 1.9), circle(-1.9, 1.6, 0.2), circle(1.9, 1.6, 0.2), circle(0, 2.1, 0.2)]
const gateScaffolds = [-1, 1].flatMap(side => [box(side * 2.6, 0, 1.3, 1.9), circle(side * 2.6, 1.6, 0.2)])

function toCollider(shape: Shape): Collider {
  return 'r' in shape
    ? { kind: 'circle', x: shape.x, z: shape.z, r: shape.r }
    : { kind: 'box', x: shape.x, z: shape.z, hw: shape.w / 2, hd: shape.d / 2, angle: shape.angle ?? 0 }
}

/** Trees, rocks, lamps, landmarks and plaza pieces never move. */
const scenic: Collider[] = [
  ...scenery.round.map((t) => circle(t.x, t.z, 0.45 * t.s)),
  ...scenery.pines.map((t) => circle(t.x, t.z, 0.5 * t.s)),
  ...scenery.palms.map((t) => circle(t.x, t.z, 0.3 * t.s)),
  ...scenery.rocks.map((t) => circle(t.x, t.z, 0.55 * t.s)),
  ...lamps.map((p) => circle(p.x, p.z, 0.15)),
  circle(landmarks.windmill.x, landmarks.windmill.z, 1.4),
  circle(landmarks.lighthouse.x, landmarks.lighthouse.z, 1.15),
  circle(landmarks.balloon.x, landmarks.balloon.z, 0.65),
  ...landmarks.signs.flatMap((sign) => nested(sign.x, sign.z, -0.35, [box(0, 0.1, 2.3, 0.25)])),
  ...plazas.flatMap((plaza, i) => {
    const piece = plazaPieceOffset(i)
    const pieceShape = [circle(0, 0, 1.6), circle(0, 0, 2.3), box(0, 0, 1.5, 1.5)][i]
    return [
      ...(pieceShape ? nested(plaza.x + piece.x, plaza.z + piece.z, 0, [pieceShape]) : []),
      ...plazaSeats(i).map(({ angle, radius }) => place(box(0, 0, 1.3, 0.45, -angle - Math.PI / 2), plaza.x + Math.cos(angle) * radius, plaza.z + Math.sin(angle) * radius, 0)),
    ]
  }),
].map(toCollider)

const siteColliders = (built: boolean) => Object.fromEntries(places.map((p) => [
  p.id, (built ? buildingShapes[p.id] : p.id === 'gate' ? gateScaffolds : constructionShapes).map((shape) => toCollider(place(shape, p.x, p.z, facing(p)))),
])) as Record<PlaceId, Collider[]>
const finished = siteColliders(true)
const unfinished = siteColliders(false)

let active: Collider[] = scenic

/** Swap building footprints as places get built or demolished. */
export function setBuiltPlaces(built: (id: PlaceId) => boolean) {
  active = [...scenic, ...places.flatMap((p) => (built(p.id) ? finished : unfinished)[p.id])]
}
setBuiltPlaces(() => false)

function hits(collider: Collider, x: number, z: number, pad: number) {
  const dx = x - collider.x
  const dz = z - collider.z
  if (collider.kind === 'circle') return dx * dx + dz * dz < (collider.r + pad) ** 2
  const cos = Math.cos(collider.angle)
  const sin = Math.sin(collider.angle)
  return Math.abs(dx * cos - dz * sin) < collider.hw + pad && Math.abs(dx * sin + dz * cos) < collider.hd + pad
}

export function blocked(x: number, z: number, pad = PLAYER_RADIUS) {
  return active.some((collider) => hits(collider, x, z, pad))
}

/** Ground an explorer can stand on: walkable land that isn't inside a building, tree or prop. */
export const canStand = (x: number, z: number) => walkable(x, z) && !blocked(x, z)

/** Sweep the explorer along the entire segment, including glancing hits between steps. */
export function crossesObject(a: { x: number; z: number }, b: { x: number; z: number }) {
  const dx = b.x - a.x, dz = b.z - a.z
  const lengthSq = dx * dx + dz * dz
  if (!lengthSq) return blocked(a.x, a.z)
  return active.some(c => {
    const x = a.x - c.x, z = a.z - c.z
    if (c.kind === 'circle') {
      const t = Math.min(1, Math.max(0, -(x * dx + z * dz) / lengthSq))
      return (x + dx * t) ** 2 + (z + dz * t) ** 2 < (c.r + PLAYER_RADIUS) ** 2
    }
    // Clip the segment against the two axes of the rotated footprint.
    const cos = Math.cos(c.angle), sin = Math.sin(c.angle)
    let low = 0, high = 1
    const clip = (start: number, delta: number, extent: number) => {
      if (Math.abs(delta) < 1e-10) return Math.abs(start) < extent
      const t1 = (-extent - start) / delta, t2 = (extent - start) / delta
      low = Math.max(low, Math.min(t1, t2))
      high = Math.min(high, Math.max(t1, t2))
      return low < high
    }
    return clip(x * cos - z * sin, dx * cos - dz * sin, c.hw + PLAYER_RADIUS) &&
      clip(x * sin + z * cos, dx * sin + dz * cos, c.hd + PLAYER_RADIUS)
  })
}
