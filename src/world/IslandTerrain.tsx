import { memo, useLayoutEffect, useMemo, useRef } from 'react'
import type { ReactNode } from 'react'
import { useFrame } from '@react-three/fiber'
import type { ThreeEvent } from '@react-three/fiber'
import { BufferGeometry, Color, DoubleSide, Float32BufferAttribute, InstancedMesh, Object3D, RepeatWrapping, Vector3 } from 'three'
import type { Group } from 'three'
import { canvasTexture, fonts, ink, useCanvasTexture } from './labels'
import { places, spawn } from './places'
import {
  allPathSamples, bridges, edgePoint, groundHeight, hill, insideIslet, insideMain, islet, main, onBridge, outline, paths,
  pathDistance, plazas, pond, riverDistance, riverWidth, S,
} from './terrain'

function random(seed: number) {
  let state = seed
  return () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0
    return state / 4294967296
  }
}

const c = new Color()
const grassA = new Color('#8fd16a')
const grassB = new Color('#7cc35c')
const grassHill = new Color('#6db551')
const sand = new Color('#f2dfa7')
const bank = new Color('#e3cf95')
const rim = new Color('#6fae4c')

function groundColor(x: number, z: number, t: number) {
  const noise = (Math.sin(x * 0.31) + Math.cos(z * 0.27) + Math.sin((x + z) * 0.17)) / 6 + 0.5
  c.copy(grassA).lerp(grassB, noise)
  const h = Math.hypot(x - hill.x, z - hill.z) / hill.radius
  if (h < 1) c.lerp(grassHill, (1 - h) * 0.8)
  const beach = (z - 26 * S) / (6 * S)
  if (beach > 0) c.lerp(sand, Math.min(1, beach * 1.6))
  const r = riverDistance(x, z)
  if (r < riverWidth / 2 + 1.6) c.lerp(bank, Math.min(1, (riverWidth / 2 + 1.6 - r) / 1.2))
  const p = Math.hypot(x - pond.x, z - pond.z)
  if (p < pond.radius + 1.6) c.lerp(bank, Math.min(1, (pond.radius + 1.6 - p) / 1.2))
  if (t > 0.985) c.lerp(rim, 0.8)
  return c
}

/** A low-poly disc whose rim follows `radiusAt`, with heights and colours baked into its vertices. */
function islandTop(cx: number, cz: number, radiusAt: (angle: number) => number, rings: number, segments: number,
  height: (x: number, z: number) => number, color: (x: number, z: number, t: number) => Color) {
  const positions: number[] = []
  const colors: number[] = []
  const point = (i: number, j: number) => {
    const t = i / rings
    const a = (j / segments) * Math.PI * 2
    const r = radiusAt(a) * t
    const x = cx + Math.cos(a) * r
    const z = cz + Math.sin(a) * r
    return [x, height(x, z) - (t > 0.97 ? (t - 0.97) * 6 : 0), z, t] as const
  }
  const push = (p: readonly [number, number, number, number]) => {
    positions.push(p[0], p[1], p[2])
    const col = color(p[0], p[2], p[3])
    colors.push(col.r, col.g, col.b)
  }
  for (let i = 0; i < rings; i++) {
    for (let j = 0; j < segments; j++) {
      const p00 = point(i, j); const p10 = point(i + 1, j); const p11 = point(i + 1, j + 1); const p01 = point(i, j + 1)
      push(p00); push(p11); push(p10)
      push(p00); push(p01); push(p11)
    }
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3))
  geometry.computeVertexNormals()
  return geometry
}

/** The rocky underside: rings that shrink and drop below the rim. */
function islandBottom(cx: number, cz: number, radiusAt: (angle: number) => number, depth: number, segments: number, seed: number) {
  const next = random(seed)
  const levels = [[1, -0.3], [0.985, -1.3], [0.9, -0.3 - depth * 0.22], [0.74, -0.3 - depth * 0.45], [0.52, -0.3 - depth * 0.68], [0.28, -0.3 - depth * 0.88], [0.06, -0.3 - depth]]
  const jitter = levels.map((_, k) => Array.from({ length: segments + 1 }, () => (k === 0 ? 0 : (next() - 0.5) * 0.9)))
  for (const row of jitter) row[segments] = row[0]
  const positions: number[] = []
  const colors: number[] = []
  const palette = ['#5f9e42', '#a8774c', '#93643f', '#a8774c', '#875a38', '#7a5133']
  const point = (k: number, j: number) => {
    const a = (j / segments) * Math.PI * 2
    const r = radiusAt(a) * levels[k][0] + jitter[k][j]
    return [cx + Math.cos(a) * r, levels[k][1] + jitter[k][j] * 0.6, cz + Math.sin(a) * r]
  }
  for (let k = 0; k < levels.length - 1; k++) {
    c.set(palette[Math.min(k, palette.length - 1)])
    for (let j = 0; j < segments; j++) {
      for (const p of [point(k, j), point(k + 1, j), point(k + 1, j + 1), point(k, j), point(k + 1, j + 1), point(k, j + 1)]) {
        positions.push(...p)
        colors.push(c.r, c.g, c.b)
      }
    }
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3))
  geometry.computeVertexNormals()
  return geometry
}

function Instanced({ count, children, place, castShadow = false, receiveShadow = true, ground = false }: {
  count: number; children: ReactNode; place: (index: number, dummy: Object3D, mesh: InstancedMesh) => void; castShadow?: boolean; receiveShadow?: boolean; ground?: boolean
}) {
  const ref = useRef<InstancedMesh>(null)
  useLayoutEffect(() => {
    const mesh = ref.current
    if (!mesh) return
    const dummy = new Object3D()
    for (let i = 0; i < count; i++) {
      dummy.position.set(0, 0, 0); dummy.rotation.set(0, 0, 0); dummy.scale.set(1, 1, 1)
      place(i, dummy, mesh)
      dummy.updateMatrix()
      mesh.setMatrixAt(i, dummy.matrix)
    }
    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
  }, [count, place])
  if (count === 0) return null
  return <instancedMesh ref={ref} args={[undefined, undefined, count]} receiveShadow={receiveShadow} castShadow={castShadow} userData={{ ground }}>{children}</instancedMesh>
}

/* ---------- Landmarks (positions shared with the scenery filter) ---------- */

export const landmarks = {
  windmill: edgePoint(-2.6, 0.8),
  lighthouse: edgePoint(0.75, 0.88),
  balloon: { x: spawn.x - 7, z: spawn.z + 1 },
  signs: [
    { x: 3.2, z: 13 * S + 2.6, text: ['◀ LEARNING QUARTER', 'THE VILLAGE ▶'] },
    { x: 3.2, z: -6 * S - 4.4, text: ['◀ QUEST ARENA', 'SHOWCASE PARK ▶'] },
    { x: 2.4, z: -28 * S, text: ['MEADOW PORTAL ▲', 'SKY BRIDGE AHEAD'] },
  ],
}

/* ---------- Scenery ---------- */

function clearSpot(x: number, z: number, margin: number) {
  if (!insideMain(x, z, 0.93)) return false
  if (riverDistance(x, z) < riverWidth / 2 + 1.8) return false
  if (pathDistance(x, z) < 2.2) return false
  if (Math.hypot(x - pond.x, z - pond.z) < pond.radius + 2) return false
  if (Math.hypot(x - spawn.x, z - spawn.z) < 6) return false
  if (places.some((place) => Math.hypot(x - place.x, z - place.z) < place.radius + margin)) return false
  if (plazas.some((plaza) => Math.hypot(x - plaza.x, z - plaza.z) < plaza.radius + 0.6)) return false
  const marks = [landmarks.windmill, landmarks.lighthouse, landmarks.balloon, ...landmarks.signs]
  return !marks.some((mark) => Math.hypot(x - mark.x, z - mark.z) < 3.4)
}

export const scenery = (() => {
  const next = random(23)
  const round: { x: number; z: number; s: number; v: number; r: number }[] = []
  const pines: { x: number; z: number; s: number }[] = []
  const palms: { x: number; z: number; s: number; r: number }[] = []
  const rocks: { x: number; z: number; s: number; r: number }[] = []
  const flowers: { x: number; z: number; c: number }[] = []
  const taken = (x: number, z: number, gap: number) => [...round, ...pines, ...palms].some((tree) => Math.hypot(tree.x - x, tree.z - z) < gap)
  // A dense ring of trees hugging the coast, like a park border.
  for (let i = 0; i < 150; i++) {
    const a = (i / 150) * Math.PI * 2 + next() * 0.02
    const p = edgePoint(a, 0.9 + next() * 0.04)
    if (!clearSpot(p.x, p.z, 1) || taken(p.x, p.z, 1.6)) continue
    if (p.z > 24 * S) palms.push({ x: p.x, z: p.z, s: 0.8 + next() * 0.4, r: next() * 6 })
    else if (p.z < -18 * S) pines.push({ x: p.x, z: p.z, s: 0.8 + next() * 0.5 })
    else round.push({ x: p.x, z: p.z, s: 0.6 + next() * 0.35, v: Math.floor(next() * 3), r: next() * 6 })
  }
  // Inland groves.
  for (let attempt = 0; attempt < 2600 && round.length + pines.length + palms.length < 260; attempt++) {
    const a = next() * Math.PI * 2
    const p = edgePoint(a, Math.sqrt(next()) * 0.88)
    if (!clearSpot(p.x, p.z, 1.4) || taken(p.x, p.z, 2.1)) continue
    const onHill = Math.hypot(p.x - hill.x, p.z - hill.z) < hill.radius + 2
    if (p.z > 24 * S) palms.push({ x: p.x, z: p.z, s: 0.8 + next() * 0.4, r: next() * 6 })
    else if (onHill || (p.z < -20 * S && next() < 0.6)) pines.push({ x: p.x, z: p.z, s: 0.7 + next() * 0.5 })
    else round.push({ x: p.x, z: p.z, s: 0.55 + next() * 0.35, v: Math.floor(next() * 3), r: next() * 6 })
  }
  for (let attempt = 0; attempt < 400 && rocks.length < 18; attempt++) {
    const p = edgePoint(next() * Math.PI * 2, Math.sqrt(next()) * 0.9)
    if (clearSpot(p.x, p.z, 0.8) && !taken(p.x, p.z, 1.2)) rocks.push({ x: p.x, z: p.z, s: 0.5 + next() * 0.7, r: next() * 6 })
  }
  for (let attempt = 0; attempt < 3000 && flowers.length < 380; attempt++) {
    const p = edgePoint(next() * Math.PI * 2, Math.sqrt(next()) * 0.92)
    if (clearSpot(p.x, p.z, 0.2)) flowers.push({ x: p.x, z: p.z, c: Math.floor(next() * 4) })
  }
  return { round, pines, palms, rocks, flowers }
})()

const flowerColors = ['#fff7d6', '#ffb3c7', '#ffd84d', '#c9b8ff']
const crownPalette = [['#5fae5a', '#79c06a', '#9ad47a'], ['#3f9a76', '#5bb58c', '#83cfa6'], ['#7cb342', '#94c45a', '#b5d97c']]
const crownOffsets: [number, number, number, number][] = [[0, 2.05, 0, 0.95], [-0.5, 1.6, 0.25, 0.68], [0.5, 1.68, -0.2, 0.7]]

const placeTrunk = (i: number, d: Object3D) => {
  const t = scenery.round[i]
  d.position.set(t.x, groundHeight(t.x, t.z) + 0.8 * t.s, t.z); d.rotation.set(0, t.r, 0); d.scale.setScalar(t.s)
}
const placeCrown = (i: number, d: Object3D, mesh: InstancedMesh) => {
  const t = scenery.round[Math.floor(i / 3)]
  const [x, y, z, size] = crownOffsets[i % 3]
  const cos = Math.cos(t.r); const sin = Math.sin(t.r)
  d.position.set(t.x + (x * cos + z * sin) * t.s, groundHeight(t.x, t.z) + y * t.s, t.z + (z * cos - x * sin) * t.s)
  d.rotation.set(i * 0.7, i * 1.3, 0); d.scale.setScalar(size * t.s)
  mesh.setColorAt(i, c.set(crownPalette[t.v][i % 3]))
}
const placePineTrunk = (i: number, d: Object3D) => {
  const t = scenery.pines[i]
  d.position.set(t.x, groundHeight(t.x, t.z) + 0.5 * t.s, t.z); d.scale.setScalar(t.s)
}
const placePineCone = (i: number, d: Object3D, mesh: InstancedMesh) => {
  const t = scenery.pines[Math.floor(i / 3)]
  const k = i % 3
  d.position.set(t.x, groundHeight(t.x, t.z) + (1.3 + k * 0.75) * t.s, t.z)
  d.scale.set((1.1 - k * 0.28) * t.s, 1 * t.s, (1.1 - k * 0.28) * t.s)
  d.rotation.set(0, i, 0)
  mesh.setColorAt(i, c.set(['#2f7d5b', '#3b8f68', '#4ea377'][k]))
}
const placePalmTrunk = (i: number, d: Object3D) => {
  const t = scenery.palms[i]
  d.position.set(t.x, groundHeight(t.x, t.z) + 1.4 * t.s, t.z); d.rotation.set(0.12, t.r, 0.12); d.scale.setScalar(t.s)
}
const placePalmLeaf = (i: number, d: Object3D, mesh: InstancedMesh) => {
  const t = scenery.palms[Math.floor(i / 6)]
  const a = (i % 6) / 6 * Math.PI * 2 + t.r
  d.position.set(t.x + Math.cos(a) * 0.7 * t.s + 0.32 * t.s, groundHeight(t.x, t.z) + 2.7 * t.s, t.z + Math.sin(a) * 0.7 * t.s + 0.32 * t.s)
  d.rotation.set(0, -a, -0.45); d.scale.set(1.1 * t.s, 0.08 * t.s, 0.32 * t.s)
  mesh.setColorAt(i, c.set(i % 2 ? '#4fa84a' : '#62bb55'))
}
const placeRock = (i: number, d: Object3D, mesh: InstancedMesh) => {
  const t = scenery.rocks[i]
  d.position.set(t.x, groundHeight(t.x, t.z) + 0.2 * t.s, t.z); d.rotation.set(0.2, t.r, 0.1); d.scale.set(0.6 * t.s, 0.42 * t.s, 0.5 * t.s)
  mesh.setColorAt(i, c.set(i % 2 ? '#a5ab9b' : '#bdb9a6'))
}
const placeFlower = (i: number, d: Object3D, mesh: InstancedMesh) => {
  const f = scenery.flowers[i]
  d.position.set(f.x, groundHeight(f.x, f.z) + 0.12, f.z); d.scale.setScalar(0.09 + (i % 3) * 0.02)
  mesh.setColorAt(i, c.set(flowerColors[f.c]))
}

/* ---------- Paths ---------- */

const stones = allPathSamples.filter((p) => !onBridge(p.x, p.z) && (insideMain(p.x, p.z, 0.98) || insideIslet(p.x, p.z)) && riverDistance(p.x, p.z) > riverWidth / 2 + 0.2)
const placeStone = (i: number, d: Object3D) => {
  const p = stones[i]
  const j = random(i + 11)
  d.position.set(p.x + (j() - 0.5) * 0.3, groundHeight(p.x, p.z) + 0.04, p.z + (j() - 0.5) * 0.3)
  d.rotation.set(0, j() * 3, 0); d.scale.set(1 + j() * 0.3, 1, 0.85 + j() * 0.3)
}
/** Lamp posts every few steps along the main avenue, alternating sides. */
export const lamps = paths[0].filter((_, i) => i % 6 === 3).map((p, i) => {
  const next = paths[0][Math.min(paths[0].length - 1, paths[0].indexOf(p) + 1)]
  const angle = Math.atan2(next.x - p.x, next.z - p.z)
  const side = i % 2 ? 1 : -1
  return { x: p.x + Math.cos(angle) * 1.8 * side, z: p.z - Math.sin(angle) * 1.8 * side }
}).filter((p) => insideMain(p.x, p.z, 0.95) && pathDistance(p.x, p.z) > 1.55 && !onBridge(p.x, p.z) && riverDistance(p.x, p.z) > riverWidth / 2 + 0.6)
const placeLampPost = (i: number, d: Object3D) => { const p = lamps[i]; d.position.set(p.x, groundHeight(p.x, p.z) + 1.1, p.z) }
const placeLampBulb = (i: number, d: Object3D) => { const p = lamps[i]; d.position.set(p.x, groundHeight(p.x, p.z) + 2.3, p.z) }

/** A colourful running trail beside the main avenue, like the painted tracks of a sports park. */
function trailGeometry() {
  const positions: number[] = []
  const samples = paths[0].filter((p) => insideMain(p.x, p.z, 0.97) && !onBridge(p.x, p.z) && riverDistance(p.x, p.z) > riverWidth / 2 + 0.8)
  for (let i = 0; i < samples.length - 1; i++) {
    const a = samples[i]; const b = samples[i + 1]
    if (Math.hypot(b.x - a.x, b.z - a.z) > 1.5) continue
    const angle = Math.atan2(b.x - a.x, b.z - a.z)
    const ox = Math.cos(angle); const oz = -Math.sin(angle)
    const quad = [[1.05, a], [1.55, a], [1.55, b], [1.05, b]].map(([o, p]) => {
      const q = p as Vector3
      const x = q.x - ox * (o as number); const z = q.z - oz * (o as number)
      return [x, groundHeight(x, z) + 0.05, z]
    })
    positions.push(...quad[0], ...quad[2], ...quad[1], ...quad[0], ...quad[3], ...quad[2])
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geometry.computeVertexNormals()
  return geometry
}

/* ---------- Water ---------- */

function riverGeometry(terrain: BufferGeometry) {
  const ground = terrain.getAttribute('position')
  const positions: number[] = []
  const uvs: number[] = []
  const waterLevel = -0.22
  const inRiverBed = (index: number) => ground.getY(index) < waterLevel
    && riverDistance(ground.getX(index), ground.getZ(index)) < riverWidth / 2 + 0.25

  // Follow the same triangles as the ground so the surface ends at the exact coastline.
  for (let i = 0; i < ground.count; i += 3) {
    if (!inRiverBed(i) && !inRiverBed(i + 1) && !inRiverBed(i + 2)) continue
    for (let j = i; j < i + 3; j++) {
      const x = ground.getX(j)
      const z = ground.getZ(j)
      positions.push(x, waterLevel, z)
      uvs.push(-z / riverWidth, x / riverWidth)
    }
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geometry.setAttribute('uv', new Float32BufferAttribute(uvs, 2))
  geometry.computeVertexNormals()
  return geometry
}

function River({ terrain }: { terrain: BufferGeometry }) {
  const geometry = useMemo(() => riverGeometry(terrain), [terrain])
  const texture = useMemo(() => {
    const t = canvasTexture(128, 256, (ctx, w, h) => {
      ctx.fillStyle = '#5cc0e8'
      ctx.fillRect(0, 0, w, h)
      ctx.strokeStyle = '#ffffffaa'
      ctx.lineWidth = 4
      for (let i = 0; i < 9; i++) {
        const x = (i * 37) % w
        const y = (i * 71) % h
        ctx.beginPath()
        ctx.moveTo(x, y)
        ctx.lineTo(x + 18, y + 4)
        ctx.stroke()
      }
    })
    t.wrapS = t.wrapT = RepeatWrapping
    return t
  }, [])
  useFrame((_, dt) => { texture.offset.y -= dt * 0.25 })
  return (
    <mesh userData={{ ground: true }} geometry={geometry} receiveShadow>
      <meshStandardMaterial map={texture} roughness={0.15} metalness={0.05} emissive="#2a8fc0" emissiveIntensity={0.12} />
    </mesh>
  )
}

function Pond() {
  const duck = useRef<Group>(null)
  useFrame(({ clock }) => {
    if (!duck.current) return
    const a = clock.elapsedTime * 0.35
    duck.current.position.set(pond.x + Math.cos(a) * 2.2, -0.15, pond.z + Math.sin(a) * 2.2)
    duck.current.rotation.y = -a
  })
  const pads = useMemo(() => Array.from({ length: 7 }, (_, i) => {
    const a = i * 2.1
    return { x: pond.x + Math.cos(a) * (1 + (i % 3) * 0.8), z: pond.z + Math.sin(a) * (1 + (i % 3) * 0.8), s: 0.35 + (i % 2) * 0.15 }
  }), [])
  return (
    <group>
      <mesh userData={{ ground: true }} position={[pond.x, -0.22, pond.z]} rotation-x={-Math.PI / 2}>
        <circleGeometry args={[pond.radius + 0.4, 28]} />
        <meshStandardMaterial color="#5cc0e8" roughness={0.12} emissive="#2a8fc0" emissiveIntensity={0.12} />
      </mesh>
      {pads.map((pad, i) => (
        <group key={i} position={[pad.x, -0.19, pad.z]}>
          <mesh rotation-x={-Math.PI / 2}><circleGeometry args={[pad.s, 10, 0.3, Math.PI * 1.8]} /><meshStandardMaterial color="#4fa84a" /></mesh>
          {i % 3 === 0 && <mesh position-y={0.08}><sphereGeometry args={[0.12, 8, 6]} /><meshStandardMaterial color="#ffb3c7" /></mesh>}
        </group>
      ))}
      <group ref={duck}>
        <mesh scale={[0.3, 0.22, 0.4]} castShadow><sphereGeometry args={[1, 12, 10]} /><meshStandardMaterial color="#fffaf0" /></mesh>
        <mesh position={[0, 0.25, 0.28]} scale={0.16}><sphereGeometry args={[1, 10, 8]} /><meshStandardMaterial color="#fffaf0" /></mesh>
        <mesh position={[0, 0.24, 0.46]} rotation-x={Math.PI / 2}><coneGeometry args={[0.06, 0.14, 6]} /><meshStandardMaterial color="#f2a33a" /></mesh>
      </group>
    </group>
  )
}

/* ---------- Bridges ---------- */

function Bridges() {
  return (
    <>
      {bridges.map((bridge, index) => {
        const planks = Math.round(bridge.length / 0.45)
        return (
          <group key={index} position={[bridge.x, 0, bridge.z]} rotation-y={bridge.angle}>
            {Array.from({ length: planks }, (_, i) => {
              const t = (i + 0.5) / planks
              const along = (t - 0.5) * bridge.length
              const y = bridge.arch * Math.sin(Math.PI * t) + (bridge.sky ? 0 : 0.08)
              return (
                <mesh key={i} position={[0, y, along]} rotation-x={-Math.cos(Math.PI * t) * bridge.arch * 0.45} castShadow receiveShadow>
                  <boxGeometry args={[bridge.width, 0.12, bridge.sky ? 0.34 : 0.42]} />
                  <meshStandardMaterial color={i % 2 ? '#a87447' : '#9a683e'} roughness={0.9} />
                </mesh>
              )
            })}
            {[-1, 1].map((side) => (
              <group key={side} position-x={side * (bridge.width / 2 + 0.05)}>
                {Array.from({ length: 5 }, (_, i) => {
                  const t = i / 4
                  const y = bridge.arch * Math.sin(Math.PI * t) + (bridge.sky ? 0 : 0.08)
                  const tall = bridge.sky && (i === 0 || i === 4)
                  return (
                    <mesh key={i} position={[0, y + (tall ? 0.9 : 0.45), (t - 0.5) * bridge.length]} castShadow>
                      <boxGeometry args={[0.14, tall ? 1.8 : 0.9, 0.14]} />
                      <meshStandardMaterial color={bridge.sky ? '#7a5133' : '#f4efe0'} />
                    </mesh>
                  )
                })}
                {Array.from({ length: 8 }, (_, i) => {
                  const t = (i + 0.5) / 8
                  const y = bridge.arch * Math.sin(Math.PI * t) + (bridge.sky ? 0 : 0.08) + 0.85
                  return (
                    <mesh key={`r${i}`} position={[0, y, (t - 0.5) * bridge.length]} rotation-x={-Math.cos(Math.PI * t) * bridge.arch * 0.45}>
                      <boxGeometry args={[0.07, 0.07, bridge.length / 8 + 0.05]} />
                      <meshStandardMaterial color={bridge.sky ? '#d9c08a' : '#4f8ff0'} />
                    </mesh>
                  )
                })}
              </group>
            ))}
          </group>
        )
      })}
    </>
  )
}

/* ---------- Landmarks ---------- */

function Windmill() {
  const blades = useRef<Group>(null)
  const p = landmarks.windmill
  useFrame((_, dt) => { if (blades.current) blades.current.rotation.z += dt * 0.8 })
  return (
    <group position={[p.x, groundHeight(p.x, p.z), p.z]} rotation-y={0.6}>
      <mesh position-y={2.2} castShadow><cylinderGeometry args={[0.9, 1.4, 4.4, 8]} /><meshStandardMaterial color="#fbf6e9" flatShading /></mesh>
      <mesh position-y={4.9} castShadow><coneGeometry args={[1.15, 1.4, 8]} /><meshStandardMaterial color="#e2554f" flatShading /></mesh>
      <mesh position={[0, 1, 1.32]}><boxGeometry args={[0.6, 1.1, 0.1]} /><meshStandardMaterial color={ink} /></mesh>
      <group ref={blades} position={[0, 4.1, 1.15]}>
        {[0, 1, 2, 3].map((i) => (
          <mesh key={i} rotation-z={(i * Math.PI) / 2} position={[0, 0, 0]}>
            <boxGeometry args={[0.35, 3.6, 0.06]} />
            <meshStandardMaterial color={i % 2 ? '#f2b632' : '#fbf6e9'} />
          </mesh>
        ))}
        <mesh rotation-x={Math.PI / 2}><cylinderGeometry args={[0.18, 0.18, 0.3, 10]} /><meshStandardMaterial color={ink} /></mesh>
      </group>
    </group>
  )
}

function Lighthouse() {
  const beam = useRef<Group>(null)
  const p = landmarks.lighthouse
  useFrame((_, dt) => { if (beam.current) beam.current.rotation.y += dt * 0.9 })
  return (
    <group position={[p.x, groundHeight(p.x, p.z), p.z]}>
      {[0, 1, 2, 3].map((i) => (
        <mesh key={i} position-y={0.8 + i * 1.5} castShadow>
          <cylinderGeometry args={[1.05 - i * 0.12, 1.15 - i * 0.12, 1.5, 12]} />
          <meshStandardMaterial color={i % 2 ? '#fbf6e9' : '#e2554f'} />
        </mesh>
      ))}
      <mesh position-y={6.85}><cylinderGeometry args={[0.75, 0.75, 0.9, 12]} /><meshStandardMaterial color="#ffe9a8" emissive="#ffc44d" emissiveIntensity={0.9} /></mesh>
      <mesh position-y={7.65} castShadow><coneGeometry args={[0.95, 0.8, 12]} /><meshStandardMaterial color={ink} /></mesh>
      <group ref={beam} position-y={6.85}>
        <mesh position-x={3.2} rotation-z={Math.PI / 2}>
          <coneGeometry args={[0.9, 6, 16, 1, true]} />
          <meshBasicMaterial color="#fff3b0" transparent opacity={0.18} side={DoubleSide} depthWrite={false} />
        </mesh>
      </group>
    </group>
  )
}

function Balloon({ at, colors, bob = 0, drift = false, detail = true }: {
  at: [number, number, number]; colors: string[]; bob?: number; drift?: boolean; detail?: boolean
}) {
  const group = useRef<Group>(null)
  useFrame(({ clock }) => {
    if (!group.current) return
    const t = clock.elapsedTime + bob
    if (drift) {
      const a = t * 0.03 + bob
      group.current.position.set(Math.cos(a) * 58, at[1] + Math.sin(t * 0.6) * 0.8, main.z + Math.sin(a) * 52)
    } else group.current.position.y = at[1] + Math.sin(t * 1.2) * 0.15
  })
  return (
    <group ref={group} position={at}>
      {colors.map((color, i) => (
        <mesh key={i} position-y={4.2} castShadow>
          <sphereGeometry args={[1.9, detail ? 18 : 8, detail ? 14 : 8, (i / colors.length) * Math.PI * 2, (Math.PI * 2) / colors.length]} />
          <meshStandardMaterial color={color} side={DoubleSide} flatShading />
        </mesh>
      ))}
      <mesh position-y={2.25}><cylinderGeometry args={[0.7, 0.4, 0.5, 10, 1, true]} /><meshStandardMaterial color={colors[0]} side={DoubleSide} /></mesh>
      {[[-0.4, -0.4], [0.4, -0.4], [-0.4, 0.4], [0.4, 0.4]].map(([x, z]) => (
        <mesh key={`${x}${z}`} position={[x, 1.45, z]}><boxGeometry args={[0.04, 1.4, 0.04]} /><meshStandardMaterial color={ink} /></mesh>
      ))}
      <mesh position-y={0.4} castShadow><boxGeometry args={[1, 0.8, 1]} /><meshStandardMaterial color="#a87447" /></mesh>
    </group>
  )
}

function Signpost({ x, z, text }: { x: number; z: number; text: string[] }) {
  const texture = useCanvasTexture(640, 300, text.join('|'), (ctx, w, h) => {
    ctx.fillStyle = '#fbf6e9'; ctx.fillRect(0, 0, w, h)
    ctx.fillStyle = ink
    ctx.font = `900 64px ${fonts.display}`
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
    text.forEach((line, i) => ctx.fillText(line, w / 2, h / 2 + (i - (text.length - 1) / 2) * 110, w - 40))
  })
  const y = groundHeight(x, z)
  return (
    <group position={[x, y, z]} rotation-y={-0.35}>
      <mesh position-y={1.1} castShadow><boxGeometry args={[0.16, 2.2, 0.16]} /><meshStandardMaterial color="#8a5a3a" /></mesh>
      <mesh position={[0, 1.9, 0.1]} castShadow><boxGeometry args={[2.3, 1.1, 0.1]} /><meshStandardMaterial color={ink} /></mesh>
      <mesh position={[0, 1.9, 0.16]}><planeGeometry args={[2.15, 1]} /><meshStandardMaterial map={texture} emissive="#ffffff" emissiveMap={texture} emissiveIntensity={0.25} /></mesh>
    </group>
  )
}

/* ---------- Plaza centrepieces ---------- */

function Seat({ angle, radius }: { angle: number; radius: number }) {
  return (
    <group position={[Math.cos(angle) * radius, 0, Math.sin(angle) * radius]} rotation-y={-angle - Math.PI / 2}>
      <mesh position-y={0.42} castShadow><boxGeometry args={[1.3, 0.1, 0.42]} /><meshStandardMaterial color="#a87447" /></mesh>
      <mesh position={[0, 0.72, -0.18]}><boxGeometry args={[1.3, 0.35, 0.07]} /><meshStandardMaterial color="#a87447" /></mesh>
      {[-0.5, 0.5].map((x) => <mesh key={x} position={[x, 0.2, 0]}><boxGeometry args={[0.07, 0.4, 0.36]} /><meshStandardMaterial color={ink} /></mesh>)}
    </group>
  )
}

function BlockStatue() {
  const top = useRef<Group>(null)
  useFrame(({ clock }) => { if (top.current) { top.current.rotation.y = clock.elapsedTime * 0.6; top.current.position.y = 3.1 + Math.sin(clock.elapsedTime * 1.5) * 0.15 } })
  const stack: [number, number, number, string][] = [[0, 0.5, 0, '#4f8ff0'], [0.3, 1.4, 0.1, '#f0703f'], [-0.2, 2.2, -0.1, '#8fd14f']]
  return (
    <group>
      <mesh position-y={0.2} castShadow><cylinderGeometry args={[1.5, 1.6, 0.4, 16]} /><meshStandardMaterial color="#d9d2bd" /></mesh>
      {stack.map(([x, y, z, color], i) => (
        <mesh key={i} position={[x, y + 0.2, z]} rotation-y={i * 0.4} castShadow><boxGeometry args={[1.3 - i * 0.2, 0.8, 1.3 - i * 0.2]} /><meshStandardMaterial color={color} /></mesh>
      ))}
      <group ref={top}><mesh castShadow><boxGeometry args={[0.6, 0.6, 0.6]} /><meshStandardMaterial color="#f2b632" emissive="#f2b632" emissiveIntensity={0.3} /></mesh></group>
    </group>
  )
}

function Gazebo() {
  return (
    <group>
      <mesh position-y={0.2} castShadow receiveShadow><cylinderGeometry args={[2.2, 2.3, 0.4, 8]} /><meshStandardMaterial color="#fbf6e9" flatShading /></mesh>
      {Array.from({ length: 8 }, (_, i) => {
        const a = (i / 8) * Math.PI * 2
        return <mesh key={i} position={[Math.cos(a) * 1.9, 1.5, Math.sin(a) * 1.9]} castShadow><cylinderGeometry args={[0.08, 0.08, 2.2, 6]} /><meshStandardMaterial color="#fbf6e9" /></mesh>
      })}
      <mesh position-y={2.85} castShadow><coneGeometry args={[2.6, 1.3, 8]} /><meshStandardMaterial color="#e2554f" flatShading /></mesh>
      <mesh position-y={3.65}><sphereGeometry args={[0.2, 10, 8]} /><meshStandardMaterial color="#f2b632" /></mesh>
    </group>
  )
}

function ClockTower() {
  const hands = useRef<(Group | null)[]>([])
  const face = useCanvasTexture(256, 256, 'clock', (ctx, w, h) => {
    ctx.fillStyle = '#fbf6e9'; ctx.beginPath(); ctx.arc(w / 2, h / 2, w / 2 - 6, 0, Math.PI * 2); ctx.fill()
    ctx.strokeStyle = ink; ctx.lineWidth = 12; ctx.stroke()
    ctx.fillStyle = ink
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2
      ctx.beginPath(); ctx.arc(w / 2 + Math.cos(a) * 92, h / 2 + Math.sin(a) * 92, i % 3 ? 5 : 10, 0, Math.PI * 2); ctx.fill()
    }
  })
  useFrame(({ clock }) => {
    hands.current.forEach((h, i) => { if (h) h.rotation.z = -clock.elapsedTime * (i % 2 ? 0.04 : 0.5) })
  })
  const stone = '#e8dfc8'
  const corners = [[-1, -1], [-1, 1], [1, -1], [1, 1]]
  return (
    <group>
      <mesh position-y={0.2} castShadow receiveShadow><boxGeometry args={[2.1, 0.4, 2.1]} /><meshStandardMaterial color="#d9d2bd" /></mesh>
      <mesh position-y={0.47} castShadow><boxGeometry args={[1.8, 0.14, 1.8]} /><meshStandardMaterial color={stone} /></mesh>
      <mesh position-y={2.55} castShadow><boxGeometry args={[1.5, 4.1, 1.5]} /><meshStandardMaterial color="#4f8ff0" /></mesh>
      {corners.map(([x, z]) => (
        <mesh key={`${x}${z}`} position={[x * 0.74, 2.55, z * 0.74]} castShadow><boxGeometry args={[0.22, 4.1, 0.22]} /><meshStandardMaterial color={stone} /></mesh>
      ))}
      <mesh position-y={3.05} castShadow><boxGeometry args={[1.66, 0.14, 1.66]} /><meshStandardMaterial color={stone} /></mesh>
      <mesh position-y={4.68} castShadow><boxGeometry args={[1.86, 0.22, 1.86]} /><meshStandardMaterial color={stone} /></mesh>
      {/* Rotated 45° so the four-sided cone lines up with the square walls. */}
      <mesh position-y={5.59} rotation-y={Math.PI / 4} castShadow><coneGeometry args={[1.38, 1.6, 4]} /><meshStandardMaterial color="#e2554f" flatShading /></mesh>
      <mesh position-y={6.55}><cylinderGeometry args={[0.03, 0.03, 0.5, 6]} /><meshStandardMaterial color={ink} /></mesh>
      <mesh position-y={6.85}><sphereGeometry args={[0.14, 12, 10]} /><meshStandardMaterial color="#f2b632" metalness={0.4} roughness={0.35} /></mesh>
      {[0, Math.PI / 2, Math.PI, -Math.PI / 2].map((a, i) => (
        <group key={a} rotation-y={a}>
          <mesh position={[0, 3.88, 0.76]}><circleGeometry args={[0.52, 32]} /><meshStandardMaterial map={face} /></mesh>
          <mesh position={[0, 3.88, 0.765]}><ringGeometry args={[0.52, 0.6, 32]} /><meshStandardMaterial color="#f2b632" metalness={0.4} roughness={0.35} /></mesh>
          <group ref={(g) => { hands.current[i * 2] = g }} position={[0, 3.88, 0.78]}>
            <mesh position-y={0.2}><boxGeometry args={[0.04, 0.4, 0.02]} /><meshStandardMaterial color={ink} /></mesh>
          </group>
          <group ref={(g) => { hands.current[i * 2 + 1] = g }} position={[0, 3.88, 0.785]} rotation-z={i}>
            <mesh position-y={0.13}><boxGeometry args={[0.06, 0.26, 0.02]} /><meshStandardMaterial color={ink} /></mesh>
          </group>
          <mesh position={[0, 3.88, 0.8]}><circleGeometry args={[0.05, 12]} /><meshStandardMaterial color="#f2b632" /></mesh>
          <mesh position={[0, 2.25, 0.76]}><planeGeometry args={[0.32, 0.6]} /><meshStandardMaterial color="#2f4a7a" /></mesh>
          <mesh position={[0, 2.55, 0.76]}><circleGeometry args={[0.16, 16, 0, Math.PI]} /><meshStandardMaterial color="#2f4a7a" /></mesh>
        </group>
      ))}
      <mesh position={[0, 0.95, 0.76]}><planeGeometry args={[0.6, 0.9]} /><meshStandardMaterial color="#8a5a3a" /></mesh>
      <mesh position={[0, 1.4, 0.76]}><circleGeometry args={[0.3, 16, 0, Math.PI]} /><meshStandardMaterial color="#8a5a3a" /></mesh>
    </group>
  )
}

const centrepieces = [BlockStatue, Gazebo, ClockTower]

// Leave both arms of each junction clear, including the approaches to the bridges.
const plazaFurniture = plazas.map((plaza, i) => {
  const size = [1.6, 2.3, 1.1][i]
  const at = (angle: number, radius: number) => ({ x: Math.cos(angle) * radius, z: Math.sin(angle) * radius })
  const clearance = (p: { x: number; z: number }) => pathDistance(plaza.x + p.x, plaza.z + p.z)
  const candidates = Array.from({ length: 48 }, (_, j) => at(j * Math.PI / 24, plaza.radius - size - 0.35))
  const piece = candidates.sort((a, b) => clearance(b) - clearance(a))[0]
  const radius = plaza.radius - 0.95
  const seats = Array.from({ length: 8 }, (_, j) => ({ angle: j * Math.PI / 4 + 0.2, radius }))
    .filter(({ angle }) => {
      const p = at(angle, radius)
      return clearance(p) > 2 && Math.hypot(p.x - piece.x, p.z - piece.z) > size + 1
    })
  return { piece, seats }
})

export const plazaPieceOffset = (i: number) => plazaFurniture[i].piece
export const plazaSeats = (i: number) => plazaFurniture[i].seats

/* ---------- Ground ---------- */

const Ground = memo(function Ground({ onWalk, detail }: { onWalk: (x: number, z: number) => void; detail: boolean }) {
  const top = useMemo(() => islandTop(main.x, main.z, outline, 54, 200, groundHeight, groundColor), [])
  const bottom = useMemo(() => islandBottom(main.x, main.z, outline, 16, 64, 5), [])
  const isletTop = useMemo(() => islandTop(islet.x, islet.z, () => islet.radius, 10, 48, () => 0, (x, z, t) => (t > 0.98 ? c.copy(rim) : c.copy(grassA).lerp(grassB, 0.5))), [])
  const isletBottom = useMemo(() => islandBottom(islet.x, islet.z, () => islet.radius, 8, 32, 9), [])
  const trail = useMemo(trailGeometry, [])
  const click = (event: ThreeEvent<MouseEvent>) => { event.stopPropagation(); onWalk(event.point.x, event.point.z) }
  return (
    <group>
      <mesh userData={{ ground: true }} geometry={top} receiveShadow onClick={click}><meshStandardMaterial vertexColors roughness={0.95} flatShading /></mesh>
      <River terrain={top} />
      <mesh userData={{ ground: true }} geometry={bottom}><meshStandardMaterial vertexColors roughness={1} flatShading side={DoubleSide} /></mesh>
      <mesh userData={{ ground: true }} geometry={isletTop} receiveShadow onClick={click}><meshStandardMaterial vertexColors roughness={0.95} flatShading /></mesh>
      <mesh userData={{ ground: true }} geometry={isletBottom}><meshStandardMaterial vertexColors roughness={1} flatShading side={DoubleSide} /></mesh>
      <mesh userData={{ ground: true }} geometry={trail} receiveShadow><meshStandardMaterial color="#c9a6ff" roughness={0.8} /></mesh>
      {plazas.map((plaza, i) => (
        <group key={i} position={[plaza.x, groundHeight(plaza.x, plaza.z) + 0.03, plaza.z]}>
          <mesh userData={{ ground: true }} receiveShadow><cylinderGeometry args={[plaza.radius, plaza.radius, 0.08, 36]} /><meshStandardMaterial color={plaza.color} /></mesh>
          {/* Keep the border above the tops of the road stones crossing the plaza. */}
          <mesh userData={{ ground: true }} position-y={0.10} rotation-x={-Math.PI / 2}><ringGeometry args={[plaza.radius - 0.5, plaza.radius - 0.3, 36]} /><meshStandardMaterial color="#d8c59c" /></mesh>
          {(() => {
            const Piece = centrepieces[i]
            if (!Piece) return null
            const offset = plazaPieceOffset(i)
            return <group position={[offset.x, 0, offset.z]}><Piece /></group>
          })()}
          {plazaSeats(i).map(({ angle, radius }) => <Seat key={angle} angle={angle} radius={radius} />)}
        </group>
      ))}
      <Instanced count={stones.length} place={placeStone} ground>
        <cylinderGeometry args={[0.66, 0.7, 0.08, 7]} />
        <meshStandardMaterial color="#f4e7c8" roughness={0.9} />
      </Instanced>
      <Instanced count={scenery.round.length} place={placeTrunk} castShadow>
        <cylinderGeometry args={[0.13, 0.2, 1.6, 6]} /><meshStandardMaterial color="#8f5f39" roughness={0.95} flatShading />
      </Instanced>
      <Instanced count={scenery.round.length * 3} place={placeCrown} castShadow>
        <icosahedronGeometry args={[1, 0]} /><meshStandardMaterial roughness={0.9} flatShading />
      </Instanced>
      <Instanced count={scenery.pines.length} place={placePineTrunk} castShadow>
        <cylinderGeometry args={[0.12, 0.18, 1, 6]} /><meshStandardMaterial color="#7a5133" flatShading />
      </Instanced>
      <Instanced count={scenery.pines.length * 3} place={placePineCone} castShadow>
        <coneGeometry args={[1, 1.4, 7]} /><meshStandardMaterial roughness={0.9} flatShading />
      </Instanced>
      <Instanced count={scenery.palms.length} place={placePalmTrunk} castShadow>
        <cylinderGeometry args={[0.1, 0.18, 2.8, 6]} /><meshStandardMaterial color="#b08654" flatShading />
      </Instanced>
      <Instanced count={scenery.palms.length * 6} place={placePalmLeaf} castShadow>
        <sphereGeometry args={[1, 8, 4]} /><meshStandardMaterial roughness={0.9} flatShading />
      </Instanced>
      <Instanced count={lamps.length} place={placeLampPost} castShadow>
        <cylinderGeometry args={[0.06, 0.09, 2.2, 6]} /><meshStandardMaterial color="#2c3a52" />
      </Instanced>
      <Instanced count={lamps.length} place={placeLampBulb} receiveShadow={false}>
        <sphereGeometry args={[0.2, 10, 8]} /><meshStandardMaterial color="#fff3c4" emissive="#ffc44d" emissiveIntensity={0.8} />
      </Instanced>
      {detail && (
        <>
          <Instanced count={scenery.rocks.length} place={placeRock} castShadow>
            <icosahedronGeometry args={[1, 0]} /><meshStandardMaterial roughness={0.95} flatShading />
          </Instanced>
          <Instanced count={scenery.flowers.length} place={placeFlower} receiveShadow={false}>
            <icosahedronGeometry args={[1, 0]} /><meshStandardMaterial roughness={0.8} />
          </Instanced>
        </>
      )}
    </group>
  )
})

export default function IslandTerrain({ onWalk, detail }: { onWalk: (x: number, z: number) => void; detail: boolean }) {
  return (
    <>
      <Ground onWalk={onWalk} detail={detail} />
      <Pond />
      <Bridges />
      <Windmill />
      <Lighthouse />
      <Balloon at={[landmarks.balloon.x, groundHeight(landmarks.balloon.x, landmarks.balloon.z), landmarks.balloon.z]} colors={['#ff8a5b', '#fbf6e9', '#f2b632', '#fbf6e9']} />
      <Balloon at={[0, 16, 0]} colors={['#4f8ff0', '#fbf6e9']} bob={1} drift detail={detail} />
      <Balloon at={[0, 20, 0]} colors={['#a58bff', '#c5ef5a', '#a58bff', '#c5ef5a']} bob={3.7} drift detail={detail} />
      {landmarks.signs.map((sign) => <Signpost key={sign.text[0]} x={sign.x} z={sign.z} text={sign.text} />)}
    </>
  )
}

