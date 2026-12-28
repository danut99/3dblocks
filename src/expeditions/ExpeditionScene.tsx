import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { mapMouseTurn } from '../world/useOrbitInput'
import { MapQuality } from '../world/MapQuality'
import { StaticBoxes } from '../world/StaticBoxes'
import type { ThreeEvent } from '@react-three/fiber'
import type { ReactNode, RefObject } from 'react'
import { AlwaysStencilFunc, BackSide, BufferGeometry, Color, DoubleSide, EqualStencilFunc, Float32BufferAttribute, Fog, KeepStencilOp, Object3D, Plane, Raycaster, RepeatWrapping, ReplaceStencilOp, Shape, ShapeGeometry, SphereGeometry, Vector2, Vector3, Vector4 } from 'three'
import type { Group, InstancedMesh, Mesh, OrthographicCamera } from 'three'
import Avatar, { defaultLook } from '../world/Avatar'
import type { Look, Motion } from '../world/Avatar'
import type { Point } from '../world/terrain'
import { archHeight, bridgeWidth, buildingKinds, canSit, hammockPivot, hammockSway, seatReach, seatSpot, colourKinds, decorReach, groupMembers, groupReach, siteFootprint, siteScale, complete, distance, interactive, islandLook, lakeContains, lakeDepth, lakeShoreline, lakeWidth, outlineHandleCount, poolSize, radiusKinds, reachOf, riverControlPoints, riverPoints, shoreline, standingHeight } from './maps'
import { decorModels } from './Decor'
import { resortModels } from './Resort'
import type { Crossing, Expedition, Island, IslandTerrain, River, Site } from './maps'
import { Bench, FlowerBed, Hedge, Pad, PlaceModel, SignText } from '../world/Buildings'
import { Cottage, FootballField, Gazebo, Lighthouse, MarketStall, Playground, TennisCourt, Windmill } from '../world/Venues'
import type { PlaceOptions } from '../landing/blocks'
import { placeById } from '../world/places'
import type { Place } from '../world/places'
import { canvasTexture } from '../world/labels'
import { characterLooks } from './islandProject'
import { kicker } from '../world/kicker'
import { alongLine, asphalt, interactionPoint, overLandOf, roadLampBaseRadius, roadLampPositions, spawnHeading, treeClearance, walkKeys } from './maps'
import { businessModels } from './BusinessModels'
import { isBusinessRoom } from './businessRooms'
export { walkKeys } from './maps'

/** A click moves less than this many pixels; anything more is a pan. */
const clickSlop = 4

export type Walker = Point & { heading: number }

type Props = {
  map: Expedition
  look: Look
  found: readonly string[]
  angles: Record<string, number>
  walker: RefObject<Walker>
  waypoints: RefObject<Point[]>
  keys: RefObject<Set<string>>
  pins: RefObject<Map<string, HTMLButtonElement>>
  paused: boolean
  /** Show the whole map from high up, with a label on every place. */
  overview?: boolean
  ground: (p: Point) => boolean
  onArrive: (site: Site | null) => void
  onWalk: (target: Point, site?: Site) => void
  /** One-shot requests from the keyboard or HUD; the scene clears each flag once it has handled it. */
  actions?: RefObject<{ sit: boolean; jump: boolean }>
  /** The seat in reach (or being sat on), and whether the explorer is sitting. */
  onSeat?: (site: Site | null, seated: boolean) => void
}

type XYZ = [number, number, number]
function Box({ at, size, color, angle = 0 }: { at: XYZ; size: XYZ; color: string; angle?: number }) {
  return <mesh position={at} rotation-y={angle}><boxGeometry args={size} /><meshStandardMaterial color={color} roughness={0.85} /></mesh>
}

function Ball({ at, size, color }: { at: XYZ; size: XYZ; color: string }) {
  return <mesh position={at} scale={size}><icosahedronGeometry args={[1, 0]} /><meshStandardMaterial color={color} flatShading /></mesh>
}

function Lamp({ color, lit, height, size = 0.32 }: { color: string; lit: boolean; height: number; size?: number }) {
  return (
    <mesh position-y={height}>
      <dodecahedronGeometry args={[size, 0]} />
      <meshStandardMaterial color={lit ? color : '#455b66'} emissive={color} emissiveIntensity={lit ? 1.5 : 0} />
    </mesh>
  )
}

function CrossingMesh({ bridge, open, cloud, onSelect }: {
  bridge: Crossing; open: boolean; cloud: boolean; onSelect?: (id: string) => void
}) {
  const { from, to } = bridge
  const style = bridge.style ?? 'boardwalk'
  const length = distance(from, to)
  const count = Math.ceil(length / 0.5)
  const wood = cloud ? '#cfab83' : '#806253'
  const stone = style === 'stone'
  // The deck height and tilt at a fraction along the bridge: arches rise, rope bridges sag a little.
  const lift = (t: number) => style === 'arch' ? archHeight(length, t) : style === 'rope' ? -Math.sin(Math.PI * t) * 0.12 : 0
  const slope = (t: number) => (lift(Math.min(1, t + 0.01)) - lift(Math.max(0, t - 0.01))) / (0.02 * length)
  const plank = (i: number) => stone ? (i % 2 ? '#b9b6ab' : '#c9c5b8') : i % 3 === 0 ? (cloud ? '#ecce9f' : '#ab8464') : wood
  const rail = (height: number, color: string, thick = 0.07, tall = 0.08) => Array.from({ length: count }, (_, i) => {
    const t = (i + 0.5) / count
    return <mesh key={'rail' + i} position={[0, lift(t) + height, length * t]} rotation-x={-Math.atan(slope(t))}>
      <boxGeometry args={[thick, tall, length / count + 0.02]} /><meshStandardMaterial color={color} roughness={0.85} />
    </mesh>
  })
  return (
    <group position={[from.x, 0, from.z]} rotation-y={Math.atan2(to.x - from.x, to.z - from.z)}
      onPointerOver={() => { if (onSelect) document.body.style.cursor = 'pointer' }}
      onPointerOut={() => { document.body.style.cursor = '' }}
      onClick={(event) => {
        if (!onSelect || !bridge.id || event.delta >= clickSlop) return
        event.stopPropagation()
        onSelect(bridge.id)
      }}>
      {Array.from({ length: count }, (_, i) => {
        const t = (i + 0.5) / count
        return (open || i < 2 || i >= count - 2) &&
          <mesh key={i} position={[0, lift(t) - 0.07, length * t]} rotation-x={-Math.atan(slope(t))}>
            <boxGeometry args={[bridgeWidth, stone ? 0.3 : 0.17, length / count - (stone || style === 'arch' ? 0 : style === 'rope' ? 0.12 : 0.035)]} />
            <meshStandardMaterial color={plank(i)} roughness={0.85} />
          </mesh>
      })}
      {style === 'boardwalk' && [-1, 1].map((side) => (
        <group key={side} position-x={side * (bridgeWidth / 2 - 0.11)}>
          {[0.25, length - 0.25].map((z) => <Box key={z} at={[0, 0.35, z]} size={[0.17, 0.95, 0.17]} color={wood} />)}
          {open && <Box at={[0, 0.66, length / 2]} size={[0.07, 0.08, length - 0.5]} color={cloud ? '#faf3d6' : '#a49372'} />}
        </group>
      ))}
      {style === 'arch' && [-1, 1].map((side) => (
        <group key={side} position-x={side * (bridgeWidth / 2 - 0.1)}>
          {Array.from({ length: Math.ceil(count / 2) + 1 }, (_, i) => {
            const t = Math.min(1, (i * 2) / count)
            return (open || t < 0.15 || t > 0.85) && <Box key={i} at={[0, lift(t) + 0.32, Math.min(length - 0.12, Math.max(0.12, length * t))]} size={[0.12, 0.7, 0.12]} color={wood} />
          })}
          {open && rail(0.66, '#e2554f', 0.1)}
        </group>
      ))}
      {style === 'rope' && [-1, 1].map((side) => (
        <group key={side} position-x={side * (bridgeWidth / 2 - 0.05)}>
          {[0.2, length - 0.2].map((z) => <Box key={z} at={[0, 0.65, z]} size={[0.2, 1.5, 0.2]} color={wood} />)}
          {open && rail(0.85, '#d9c89a', 0.05, 0.05)}
          {open && Array.from({ length: Math.ceil(count / 2) }, (_, i) => {
            const t = (i * 2 + 1) / count
            return <Box key={'tie' + i} at={[0, lift(t) + 0.42, length * t]} size={[0.03, 0.86, 0.03]} color="#d9c89a" />
          })}
        </group>
      ))}
      {stone && <>
        {open && [-1, 1].map((side) => <group key={side} position-x={side * (bridgeWidth / 2 - 0.15)}>{rail(0.25, '#a5a396', 0.3, 0.5)}</group>)}
        {[-1, 1].flatMap((side) => [0.2, length - 0.2].map((z) => <Box key={'cap' + side + z} at={[side * (bridgeWidth / 2 - 0.15), 0.4, z]} size={[0.42, 0.8, 0.42]} color="#9a9e92" />))}
      </>}
      {!open && <Box at={[0, lift(0.12) + 0.43, 0.63]} size={[bridgeWidth, 0.18, 0.14]} color="#eaac75" />}
    </group>
  )
}

function terrainShape(island: Island) {
  const shape = new Shape()
  for (let i = 0; i < 64; i++) {
    const theta = i / 64 * Math.PI * 2
    const radius = shoreline(island, theta)
    const x = Math.cos(theta) * island.rx * radius
    const y = -Math.sin(theta) * island.rz * radius
    if (i === 0) shape.moveTo(x, y)
    else shape.lineTo(x, y)
  }
  shape.closePath()
  return shape
}

/** The island's top as many small triangles, so the grass can vary in colour like the landing island. */
const terrainPatch: Partial<Record<IslandTerrain, string>> = { forest: '#2c6a47', flowers: '#b9dc7e', rocky: '#929a95', grass: '#5aab45' }

function groundGeometry(island: Island, base: Color, edge: Color, terrain?: IslandTerrain) {
  const patchColor = terrain && terrainPatch[terrain] ? new Color(terrainPatch[terrain]) : null
  const rings = 12
  const segments = 72
  const light = base.clone().offsetHSL(0, 0.02, 0.035)
  const dark = base.clone().offsetHSL(0, 0, -0.035)
  const color = new Color()
  const positions: number[] = []
  const colors: number[] = []
  const point = (i: number, j: number) => {
    const t = i / rings
    const a = (j / segments) * Math.PI * 2
    const r = shoreline(island, a) * t
    const x = Math.cos(a) * island.rx * r
    const z = Math.sin(a) * island.rz * r
    const noise = (Math.sin((x + island.x) * 0.31) + Math.cos((z + island.z) * 0.27) + Math.sin((x + z + island.x + island.z) * 0.17)) / 6 + 0.5
    color.copy(light).lerp(dark, noise)
    if (patchColor) {
      const patch = Math.sin((x + island.x) * 0.13 + 1) * Math.cos((z + island.z) * 0.11 - (x + island.x) * 0.05)
      if (patch > 0.15) color.lerp(patchColor, Math.min(0.8, (patch - 0.15) * 1.3))
    }
    if (t > 0.88) color.lerp(edge, Math.min(0.55, (t - 0.88) * 6))
    return [x, z, color.r, color.g, color.b] as const
  }
  for (let i = 0; i < rings; i++) {
    for (let j = 0; j < segments; j++) {
      for (const [a, b] of [[i, j], [i + 1, j + 1], [i + 1, j], [i, j], [i, j + 1], [i + 1, j + 1]]) {
        const [x, z, r, g, bl] = point(a, b)
        positions.push(x, 0, z)
        colors.push(r, g, bl)
      }
    }
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3))
  geometry.computeVertexNormals()
  return geometry
}

/** A running track follows the shore this far in (outer and inner edge), on islands big enough to hold one. */
const trackBand = { from: 1.0, to: 3.3 }
const hasTrack = (island: Island) => !!island.track && Math.min(island.rx, island.rz) >= 7

/** How far a point (relative to the island's middle) is inside the shore, measured towards the middle. */
function shoreGap(island: Island, lx: number, lz: number) {
  const a = Math.atan2(lz / island.rz, lx / island.rx)
  const r = shoreline(island, a)
  return Math.hypot(Math.cos(a) * island.rx * r, Math.sin(a) * island.rz * r) - Math.hypot(lx, lz)
}
const onTrack = (island: Island, lx: number, lz: number) => hasTrack(island) && shoreGap(island, lx, lz) < trackBand.to + 1

/** A ring between two distances in from the shore, as a flat strip in the island's own frame. */
function shoreBand(island: Island, outer: number, inner: number, y: number) {
  const segments = 160
  const positions: number[] = []
  const edge = (a: number, inset: number) => {
    const r = shoreline(island, a)
    const x = Math.cos(a) * island.rx * r
    const z = Math.sin(a) * island.rz * r
    const k = Math.max(0, 1 - inset / Math.hypot(x, z))
    return [x * k, z * k] as const
  }
  for (let i = 0; i < segments; i++) {
    const a = (i / segments) * Math.PI * 2
    const b = ((i + 1) / segments) * Math.PI * 2
    const [ox1, oz1] = edge(a, outer)
    const [ox2, oz2] = edge(b, outer)
    const [ix1, iz1] = edge(a, inner)
    const [ix2, iz2] = edge(b, inner)
    positions.push(ox1, y, oz1, ix1, y, iz1, ox2, y, oz2, ox2, y, oz2, ix1, y, iz1, ix2, y, iz2)
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geometry.computeVertexNormals()
  return geometry
}

/** A pink running track with white lanes and cream kerbs, just inside the shore. */
function ShoreTrack({ island }: { island: Island }) {
  const layers = useMemo(() => {
    const { from, to } = trackBand
    const lane = (to - from - 0.5) / 3
    return [
      { geometry: shoreBand(island, from, from + 0.25, 0.03), color: '#fbf6e9' },
      { geometry: shoreBand(island, from + 0.25, to - 0.25, 0.034), color: '#ff86b8' },
      ...[1, 2].map((k) => ({ geometry: shoreBand(island, from + 0.25 + lane * k - 0.03, from + 0.25 + lane * k + 0.03, 0.038), color: '#ffffff' })),
      { geometry: shoreBand(island, to - 0.25, to, 0.03), color: '#fbf6e9' },
    ]
  }, [island])
  return <>{layers.map(({ geometry, color }, i) => (
    <mesh key={i} geometry={geometry} receiveShadow><meshStandardMaterial color={color} side={DoubleSide} {...onGround} /></mesh>
  ))}</>
}

/** The middle and reach of all the land, for the clouds and the overview camera. */
function mapBounds(map: Expedition) {
  const islands = map.islands.length ? map.islands : [{ ...map.spawn, rx: 10, rz: 10 }]
  const shore = islands.flatMap((island) => Array.from({ length: 48 }, (_, index) => {
    const angle = index * Math.PI / 24
    const radius = shoreline(island, angle)
    return { x: island.x + Math.cos(angle) * island.rx * radius, z: island.z + Math.sin(angle) * island.rz * radius }
  }))
  const minX = Math.min(...shore.map(({ x }) => x))
  const maxX = Math.max(...shore.map(({ x }) => x))
  const minZ = Math.min(...shore.map(({ z }) => z))
  const maxZ = Math.max(...shore.map(({ z }) => z))
  return { x: (minX + maxX) / 2, z: (minZ + maxZ) / 2, radius: Math.hypot(maxX - minX, maxZ - minZ) / 2 }
}

/** The landing page's sky: deep blue overhead fading to pale blue at the horizon, all the way round and below. */
function SkyDome({ horizon }: { horizon: string }) {
  const geometry = useMemo(() => {
    const sphere = new SphereGeometry(900, 32, 20)
    const top = new Color('#5ea8ee')
    const mid = new Color('#9fd0f5')
    const low = new Color(horizon)
    const color = new Color()
    const position = sphere.getAttribute('position')
    const colors: number[] = []
    for (let i = 0; i < position.count; i++) {
      const h = position.getY(i) / 900
      if (h > 0.25) color.copy(mid).lerp(top, Math.min(1, (h - 0.25) / 0.6))
      else color.copy(low).lerp(mid, Math.max(0, h / 0.25))
      colors.push(color.r, color.g, color.b)
    }
    sphere.setAttribute('color', new Float32BufferAttribute(colors, 3))
    return sphere
  }, [horizon])
  return <mesh geometry={geometry} raycast={ignoreHits}><meshBasicMaterial vertexColors side={BackSide} fog={false} depthWrite={false} toneMapped={false} /></mesh>
}

const cloudPuffs: [number, number, number, number][] = [
  [0, 0, 0, 1], [1.1, -0.15, 0.2, 0.78], [-1.05, -0.2, -0.1, 0.72], [0.45, 0.45, -0.3, 0.72],
  [-0.4, 0.38, 0.35, 0.64], [1.95, -0.35, 0, 0.5], [-1.85, -0.35, 0.15, 0.5], [0.2, -0.3, 0.75, 0.6],
]
const ignoreHits = () => {}

/** Big soft clouds drifting in a slow ring around the land, high enough to frame it. */
function SkyClouds({ map, preview }: { map: Expedition; preview?: boolean }) {
  const ring = useRef<Group>(null)
  const bounds = useMemo(() => mapBounds(map), [map])
  const clouds = useMemo(() => Array.from({ length: 11 }, (_, i) => {
    const a = (i / 11) * Math.PI * 2 + hash(i, 3) * 0.45
    const s = 2.6 + hash(i, 9) * 2.8
    // Well past the shore. Up in the sky when playing; low in the editor so its top-down view never puts one over the land.
    const d = bounds.radius + 6 + s * 2.2 + hash(i, 5) * 14
    const y = preview ? -1 + hash(i, 7) * 4 : 7 + hash(i, 7) * 9
    return { x: Math.cos(a) * d, z: Math.sin(a) * d, y, s, turn: hash(i, 11) * Math.PI }
  }), [bounds, preview])
  useFrame((_, delta) => { if (ring.current) ring.current.rotation.y += Math.min(delta, 0.1) * 0.006 })
  return (
    <group position={[bounds.x, 0, bounds.z]}>
      <group ref={ring}>
        {clouds.map((c, i) => (
          <group key={i} position={[c.x, c.y, c.z]} rotation-y={c.turn} scale={[c.s, c.s * 0.78, c.s]}>
            {cloudPuffs.map(([x, y, z, r], k) => (
              <mesh key={k} position={[x, y, z]} scale={r} raycast={ignoreHits}>
                <sphereGeometry args={[1, 18, 14]} />
                <meshStandardMaterial color="#ffffff" emissive="#e4f1ff" emissiveIntensity={0.45} roughness={1} fog={false} toneMapped={false} />
              </mesh>
            ))}
          </group>
        ))}
      </group>
    </group>
  )
}

/** Where scenery goes: a ring along the shore, plus inner rings on bigger islands so they don't look empty. */
function decorSpots(island: Island, index: number, grass: boolean) {
  const perimeter = 2 * Math.PI * Math.sqrt((island.rx ** 2 + island.rz ** 2) / 2)
  const base = Math.max(12, Math.min(72, Math.round(perimeter / 3.4)))
  const rings = island.rx > 10 ? [0.84, 0.58, 0.3] : grass ? [0.84, 0.55] : [0.84]
  return rings.flatMap((ring, k) => {
    const n = Math.max(6, Math.round(base * ring * (grass ? 2 : 1)))
    return Array.from({ length: n }, (_, j) => ({ j: j + k * 1000, a: j * Math.PI * 2 / n + index * 0.19 + k * 0.7, ring }))
  })
}

type Scenic = { kind: 'tree' | 'rock' | 'pebble' | 'flowers' | 'grass'; x: number; z: number; s: number; r: number }

/** A repeatable pseudo-random number from a few inputs, so scenery doesn't jump around while you edit. */
function hash(...values: number[]) {
  let h = 2166136261
  for (const value of values) { h ^= Math.floor(value * 1000) | 0; h = Math.imul(h, 16777619) }
  h ^= h >>> 13
  h = Math.imul(h, 0x5bd1e995)
  h ^= h >>> 15
  return (h >>> 0) / 4294967296
}

function segmentDistance(a: Point, b: Point, p: Point) {
  const dx = b.x - a.x
  const dz = b.z - a.z
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz || 1)))
  return Math.hypot(p.x - a.x - dx * t, p.z - a.z - dz * t)
}

/** Everything scenery has to keep clear of: pieces, bridges, water, roads, and the start. */
function makeBlocked(map: Expedition) {
  const lines = [
    ...(map.rivers ?? []).map((river) => ({ line: riverPoints(river), pad: river.width / 2 + 1.4 })),
    ...(map.roads ?? []).map((road) => ({ line: riverPoints(road, 28, 0.6), pad: road.width / 2 + 1.3 })),
  ]
  return (p: Point, extra = 0) =>
    distance(p, map.spawn) < 3 + extra ||
    map.sites.some((site) => site.kind === 'lake'
      ? lakeContains(site, p, 1.6 + extra)
      : distance(p, site) < (buildingKinds.has(site.kind) ? siteFootprint(site) : site.kind === 'clearing' ? (site.size ?? radiusKinds.clearing)
        : site.kind === 'pond' || site.kind === 'puddle' ? (site.size ?? radiusKinds[site.kind]) + 1.6
        : site.group ? groupReach(site) : decorReach[site.kind] ?? 2.4) + extra) ||
    map.crossings.some(({ from, to }) => segmentDistance(from, to, p) < bridgeWidth / 2 + 1.4 + extra) ||
    lines.some(({ line, pad }) => line.some((a, i) => line[i + 1] && segmentDistance(a, line[i + 1], p) < pad + extra))
}

/** A few natural clusters (groves, boulders, flower patches, grass clumps) with open ground between them. */
function scatterIsland(island: Island, index: number, terrain: IslandTerrain, blocked: (p: Point, extra?: number) => boolean): Scenic[] {
  if (terrain === 'plain') return []
  const area = Math.PI * island.rx * island.rz
  const plan = {
    forest: { per: 260, min: 1, max: 16, gap: 8 }, rocky: { per: 380, min: 1, max: 10, gap: 9 },
    flowers: { per: 140, min: 2, max: 24, gap: 4.5 }, grass: { per: 110, min: 2, max: 26, gap: 4 }, meadow: { per: 200, min: 2, max: 18, gap: 6 },
  }[terrain]
  if (island.amount === 'none') return []
  const factor = island.amount === 'few' ? 2.2 : island.amount === 'lots' ? 0.5 : 1
  const wanted = Math.max(plan.min, Math.min(Math.round(plan.max * (island.amount === 'lots' ? 1.6 : 1)), Math.round(area / (plan.per * factor))))
  const seed = index * 7919 + island.x * 13 + island.z * 29 + (island.variation ?? 0) * 104729
  const inside = (p: Point) => {
    const dx = (p.x - island.x) / island.rx
    const dz = (p.z - island.z) / island.rz
    return Math.hypot(dx, dz) < shoreline(island, Math.atan2(dz, dx)) * 0.9
  }
  const centers: Point[] = []
  const items: Scenic[] = []
  for (let k = 0; k < wanted * 14 && centers.length < wanted; k++) {
    const a = hash(seed, k, 1) * Math.PI * 2
    const f = Math.sqrt(hash(seed, k, 2)) * 0.8
    const c = { x: island.x + Math.cos(a) * island.rx * shoreline(island, a) * f, z: island.z + Math.sin(a) * island.rz * shoreline(island, a) * f }
    if (blocked(c, 1) || centers.some((other) => distance(c, other) < plan.gap)) continue
    centers.push(c)
    const pick = terrain === 'meadow' ? ['grass', 'flowers', 'tree'][Math.floor(hash(seed, k, 3) * 3)] : terrain === 'forest' ? 'tree' : terrain === 'rocky' ? 'rock' : terrain
    const around = (n: number, radius: number, kind: Scenic['kind'], size: [number, number], spacing = 0) => {
      const placed: Point[] = []
      for (let i = 0; i < n * 4 && placed.length < n; i++) {
        const b = hash(seed, k, 10 + i) * Math.PI * 2
        const d = Math.sqrt(hash(seed, k, 40 + i)) * radius
        const p = { x: c.x + Math.cos(b) * d, z: c.z + Math.sin(b) * d }
        if (!inside(p) || blocked(p) || placed.some((other) => distance(p, other) < spacing)) continue
        placed.push(p)
        items.push({ kind, x: p.x, z: p.z, s: size[0] + hash(seed, k, 70 + i) * (size[1] - size[0]), r: hash(seed, k, 90 + i) * 6 })
      }
    }
    if (pick === 'tree') around(terrain === 'meadow' ? 1 + Math.floor(hash(seed, k, 4) * 2) : 3 + Math.floor(hash(seed, k, 4) * 4), 3.4, 'tree', [0.8, 1.25], 1.7)
    else if (pick === 'rock') { around(2 + Math.floor(hash(seed, k, 4) * 3), 1.8, 'rock', [0.8, 1.7], 1.3); around(3 + Math.floor(hash(seed, k, 5) * 4), 2.8, 'pebble', [0.7, 1.3]) }
    else if (pick === 'flowers') around(6 + Math.floor(hash(seed, k, 4) * 5), 2.3, 'flowers', [0.9, 1.3], 0.7)
    else around(5 + Math.floor(hash(seed, k, 4) * 5), 2.1, 'grass', [0.8, 1.4], 0.6)
  }
  return items
}

/** One tree, boulder, pebble, flower patch or grass tuft, placed in world coordinates. */
function ScenicPiece({ item, n, origin, cloud, stone, edge, ground, colour }: {
  item: Scenic; n: number; origin: Point; cloud: boolean; stone: string; edge: string; ground: string; colour?: string
}) {
  return (
    <group position={[item.x - origin.x, 0, item.z - origin.z]} rotation-y={item.r} scale={item.s}>
      {item.kind === 'tree' && <Tree at={[0, 0, 0]} cloud={cloud} colour={colour} />}
      {item.kind === 'rock' && <><Ball at={[0, 0.24, 0]} size={[0.72, 0.52, 0.6]} color={colour ? shade(colour, n % 2 ? -0.05 : 0) : n % 2 ? '#73847f' : stone} /><Ball at={[0.48, 0.11, 0.18]} size={[0.31, 0.28, 0.3]} color={colour ? shade(colour, 0.1) : edge} /></>}
      {item.kind === 'pebble' && <Ball at={[0, 0.06, 0]} size={[0.2, 0.11, 0.17]} color={colour ? shade(colour, n % 2 ? 0.08 : -0.02) : n % 2 ? '#a9b0ab' : stone} />}
      {item.kind === 'flowers' && <FlowerPatch colour={colour} />}
      {item.kind === 'grass' && <GrassPatch light={edge} dark={ground} />}
    </group>
  )
}

/** A bunch you place yourself: a grove, a flower bed, or a pile of boulders filling a circle. */
function Bunch({ kind, radius, seed, cloud, colour, covered }: {
  kind: 'grove' | 'blossoms' | 'boulders'; radius: number; seed: number; cloud: boolean; colour?: string; covered?: (point: Point) => boolean
}) {
  const items = useMemo(() => {
    const area = Math.PI * radius * radius
    const plan = {
      grove: { item: 'tree' as const, n: area / 7, spacing: 1.7, size: [0.8, 1.25] },
      blossoms: { item: 'flowers' as const, n: area / 1.8, spacing: 0.7, size: [0.9, 1.3] },
      boulders: { item: 'rock' as const, n: area / 5, spacing: 1.3, size: [0.8, 1.7] },
    }[kind]
    const out: Scenic[] = []
    const fill = (item: Scenic['kind'], count: number, spacing: number, size: number[], salt: number) => {
      const placed: Scenic[] = []
      for (let i = 0; i < count * 6 && placed.length < count; i++) {
        const a = hash(seed, salt + i, 1) * Math.PI * 2
        const d = Math.sqrt(hash(seed, salt + i, 2)) * radius
        const p = { x: Math.cos(a) * d, z: Math.sin(a) * d }
        if (placed.some((other) => distance(p, other) < spacing)) continue
        placed.push({ kind: item, ...p, s: size[0] + hash(seed, salt + i, 3) * (size[1] - size[0]), r: hash(seed, salt + i, 4) * 6 })
      }
      out.push(...placed)
    }
    fill(plan.item, Math.max(1, Math.round(plan.n)), plan.spacing, plan.size, 0)
    if (kind === 'boulders') fill('pebble', Math.round(area / 2.5), 0, [0.7, 1.3], 500)
    return out
  }, [kind, radius, seed])
  return <>{items.map((item, n) => !covered?.(item) &&
    <ScenicPiece key={n} item={item} n={n} origin={{ x: 0, z: 0 }} cloud={cloud} stone="#8d9692" edge="#93c47a" ground="#6db551" colour={colour} />)}</>
}

function terrainColor(base: string, terrain: IslandTerrain | undefined) {
  const color = new Color(base)
  if (terrain === 'forest') color.lerp(new Color('#315f53'), 0.42)
  if (terrain === 'flowers') color.lerp(new Color('#9fcf78'), 0.25)
  if (terrain === 'rocky') color.lerp(new Color('#7f8790'), 0.55)
  return color
}

/** A lighter or darker version of a chosen colour, so one pick still looks natural. */
const shade = (colour: string, amount: number) => new Color(colour).offsetHSL(0, 0, amount).getStyle()

function FlowerPatch({ colour }: { colour?: string }) {
  return <group>
    {[[-0.42, -0.1], [0.05, 0.22], [0.38, -0.22], [-0.15, 0.4]].map(([x, z], i) =>
      <group key={i} position={[x, 0, z]}>
        <Box at={[0, 0.17, 0]} size={[0.055, 0.34, 0.055]} color="#4f7049" />
        <Ball at={[0, 0.38, 0]} size={[0.2, 0.13, 0.2]} color={colour ? shade(colour, [0, 0.06, -0.05, 0.1][i]) : ['#f2a2b5', '#ffe59a', '#d4b0ec', '#f6bf8d'][i]} />
      </group>)}
  </group>
}

function Tree({ at, cloud, colour }: { at: XYZ; cloud: boolean; colour?: string }) {
  return (
    <group position={at}>
      <mesh position-y={0.82} rotation-z={0.17}>
        <cylinderGeometry args={[0.12, 0.26, 1.75, 6]} /><meshStandardMaterial color={cloud ? '#a77478' : '#635751'} />
      </mesh>
      <Ball at={[-0.26, 1.84, 0]} size={cloud ? [0.98, 0.84, 0.91] : [1.32, 0.82, 0.83]} color={colour ? shade(colour, -0.06) : cloud ? '#df9bb9' : '#3f716c'} />
      <Ball at={[0.53, 1.42, 0.07]} size={cloud ? [0.78, 0.64, 0.74] : [0.72, 0.95, 0.69]} color={colour ? colour : cloud ? '#f5bcce' : '#588777'} />
      <Ball at={[-0.9, 1.36, 0.23]} size={[0.53, 0.68, 0.49]} color={colour ? shade(colour, 0.07) : cloud ? '#f2cece' : '#6a957b'} />
    </group>
  )
}

/** A flat, upward-facing strip that follows a line, with texture coordinates running along it.
 * Each segment has a straight cap. Bevel the outside of each bend so joined roads
 * stay flush without spilling onto the adjacent road or parking pad. */
function ribbon(line: { x: number; z: number }[], width: number) {
  const positions: number[] = []
  const uvs: number[] = []
  const index: number[] = []
  const half = width / 2
  const vertex = (x: number, z: number, u: number, v: number) => {
    positions.push(x, 0, z)
    uvs.push(u, v)
    return positions.length / 3 - 1
  }
  const alongs = line.map(() => 0)
  line.forEach((point, i) => { if (i) alongs[i] = alongs[i - 1] + Math.hypot(point.x - line[i - 1].x, point.z - line[i - 1].z) })
  line.forEach((a, i) => {
    const b = line[i + 1]
    if (!b) return
    const length = Math.hypot(b.x - a.x, b.z - a.z)
    if (!length) return
    const nx = -(b.z - a.z) / length * half
    const nz = (b.x - a.x) / length * half
    const va = alongs[i] / width
    const vb = alongs[i + 1] / width
    const l0 = vertex(a.x + nx, a.z + nz, 0, va)
    const r0 = vertex(a.x - nx, a.z - nz, 1, va)
    const l1 = vertex(b.x + nx, b.z + nz, 0, vb)
    const r1 = vertex(b.x - nx, b.z - nz, 1, vb)
    index.push(l0, l1, r0, r0, l1, r1)
  })
  line.slice(1, -1).forEach((point, j) => {
    const i = j + 1
    const ax = point.x - line[i - 1].x
    const az = point.z - line[i - 1].z
    const bx = line[i + 1].x - point.x
    const bz = line[i + 1].z - point.z
    const aLength = Math.hypot(ax, az)
    const bLength = Math.hypot(bx, bz)
    const turn = ax * bz - az * bx
    if (!aLength || !bLength || Math.abs(turn) < aLength * bLength * 0.00001) return
    const side = turn > 0 ? -1 : 1
    const v = alongs[i] / width
    const u = side === 1 ? 0 : 1
    const centre = vertex(point.x, point.z, 0.5, v)
    const before = vertex(point.x - az / aLength * half * side, point.z + ax / aLength * half * side, u, v)
    const after = vertex(point.x - bz / bLength * half * side, point.z + bx / bLength * half * side, u, v)
    if (turn > 0) index.push(centre, after, before)
    else index.push(centre, before, after)
  })
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geometry.setAttribute('normal', new Float32BufferAttribute(positions.map((_, k) => k % 3 === 1 ? 1 : 0), 3))
  geometry.setAttribute('uv', new Float32BufferAttribute(uvs, 2))
  geometry.setIndex(index)
  return geometry
}

// Water and paths are only drawn where an island's top has been drawn, so they never float past a shore.
const onGround = { stencilWrite: true, stencilRef: 1, stencilFunc: AlwaysStencilFunc, stencilZPass: ReplaceStencilOp }
const onlyOnGround = { stencilWrite: true, stencilRef: 1, stencilFunc: EqualStencilFunc, stencilFail: KeepStencilOp, stencilZFail: KeepStencilOp, stencilZPass: KeepStencilOp }

type LineProps = { line: River; onSelect?: (id: string) => void; overLand: (point: Point) => boolean }

/** Pointer handling shared by rivers and roads: clicking the part over land selects the piece. */
function linePointer({ line, onSelect, overLand }: LineProps) {
  if (!onSelect || !line.id) return undefined
  const id = line.id
  return {
    onPointerOver: (event: ThreeEvent<PointerEvent>) => { if (overLand(event.point)) document.body.style.cursor = 'pointer' },
    onPointerOut: () => { document.body.style.cursor = '' },
    onClick: (event: ThreeEvent<MouseEvent>) => {
      if (event.delta >= clickSlop || !overLand(event.point)) return
      event.stopPropagation()
      onSelect(id)
    },
  }
}

/** The landing island's river: sandy banks and a rippling, flowing surface. */
function RiverMesh(props: LineProps) {
  const { line: river } = props
  const points = useMemo(() => riverPoints(river), [river])
  const water = useMemo(() => ribbon(points, river.width), [points, river.width])
  const bank = useMemo(() => ribbon(points, river.width + 1.5), [points, river.width])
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
  useFrame((_, dt) => { texture.offset.y -= Math.min(dt, 0.05) * 0.25 })
  return (
    <group {...linePointer(props)}>
      <mesh geometry={bank} position-y={0.02} renderOrder={2}>
        <meshStandardMaterial color="#e3cf95" roughness={1} {...onlyOnGround} />
      </mesh>
      <mesh geometry={water} position-y={0.03} renderOrder={3}>
        <meshStandardMaterial map={texture} roughness={0.15} metalness={0.05} emissive="#2a8fc0" emissiveIntensity={0.12} {...onlyOnGround} />
      </mesh>
    </group>
  )
}

const pathLooks = {
  avenue: { edge: '#d9c89a', top: '#efe3bf' },
  dirt: { edge: '#9b7a52', top: '#b8946a' },
  gravel: { edge: '#9a9e92', top: '#c4c6bd' },
  pavers: { edge: '#8d8f88', top: '#b9b6ab' },
  asphalt: { edge: asphalt, top: asphalt },
  deck: { edge: '#7a5133', top: '#a8774c' },
  stepping: null,
}

/** Draw the two rows of tiles for a path in one WebGL draw call. */
function RoadPavers({ stones, width, lift }: { stones: ReturnType<typeof alongLine>; width: number; lift: number }) {
  const ref = useRef<InstancedMesh>(null)
  useLayoutEffect(() => {
    const mesh = ref.current
    if (!mesh) return
    const tile = new Object3D()
    const light = new Color('#c9c5b8')
    const dark = new Color('#b3afa1')
    let index = 0
    for (const { x, z, angle, k } of stones) {
      for (const side of [-1, 1]) {
        const offset = side * width * 0.25 + (k % 2) * 0.1
        tile.position.set(x + Math.cos(angle) * offset, 0.04 + lift, z - Math.sin(angle) * offset)
        tile.rotation.y = angle
        tile.updateMatrix()
        mesh.setMatrixAt(index, tile.matrix)
        mesh.setColorAt(index, (k + side) % 3 ? light : dark)
        index++
      }
    }
    mesh.instanceMatrix.needsUpdate = true
    mesh.instanceColor!.needsUpdate = true
    mesh.computeBoundingSphere()
  }, [stones, width, lift])
  return <instancedMesh ref={ref} args={[undefined, undefined, stones.length * 2]}>
    <boxGeometry args={[width * 0.46, 0.04, 0.54]} />
    <meshStandardMaterial roughness={0.9} />
  </instancedMesh>
}

/** A path in one of several looks: the lamp-lit avenue, packed dirt, gravel, stone pavers, a wooden deck or stepping stones. */
function RoadMesh(props: LineProps & { accent: string; lift: number }) {
  const { line: road, overLand, accent, lift } = props
  const style = road.style ?? 'avenue'
  const look = pathLooks[style]
  const points = useMemo(() => riverPoints(road, 28, 0.6), [road])
  const base = useMemo(() => style === 'asphalt' ? null : ribbon(points, road.width + (style === 'deck' ? 0.15 : 0.5)), [points, road.width, style])
  const dust = useMemo(() => {
    if (style !== 'asphalt' || points.length < 2) return ribbon(points, road.width)
    // Let asphalt cover the seam at butt joins without moving path control points.
    const extend = (end: Point, neighbor: Point) => {
      const length = distance(end, neighbor)
      return length > 0 ? { x: end.x + (end.x - neighbor.x) * 0.12 / length, z: end.z + (end.z - neighbor.z) * 0.12 / length } : end
    }
    const last = points.length - 1
    return ribbon([extend(points[0], points[1]), ...points, extend(points[last], points[last - 1])], road.width)
  }, [points, road.width, style])
  const lamps = useMemo(() => roadLampPositions(road, overLand, points), [road, overLand, points])
  const stones = useMemo(() => {
    const w = road.width
    if (style === 'avenue') return alongLine(points, 0.55, 0.3, overLand).map((p) => {
      const jitter = Math.sin((p.k * 0.55 + 0.3) * 12.9898) * 0.5
      return { ...p, x: p.x + Math.cos(p.angle) * jitter * w * 0.5, z: p.z - Math.sin(p.angle) * jitter * w * 0.5 }
    })
    if (style === 'gravel') return alongLine(points, 0.12, 0.05, overLand).map((p) => {
      const off = Math.sin(p.k * 7.31) * 0.45 * w
      return { ...p, x: p.x + Math.cos(p.angle) * off, z: p.z - Math.sin(p.angle) * off }
    })
    if (style === 'pavers' || style === 'deck') return alongLine(points, style === 'deck' ? 0.32 : 0.6, 0.2, overLand)
    if (style === 'asphalt') return alongLine(points, 2.65, 1.65, overLand)
    if (style === 'stepping') return alongLine(points, 0.85, 0.4, overLand).map((p) => {
      const off = (p.k % 2 ? 1 : -1) * 0.18 * w
      return { ...p, x: p.x + Math.cos(p.angle) * off, z: p.z - Math.sin(p.angle) * off }
    })
    return []
  }, [points, road.width, overLand, style])
  return (
    <group {...linePointer(props)}>
      {look && <>
        {base && <mesh geometry={base} position-y={0.018} renderOrder={2}>
          <meshStandardMaterial color={look.edge} roughness={1} {...onlyOnGround} />
        </mesh>}
        <mesh geometry={dust} position-y={0.024 + lift} renderOrder={3}>
          <meshStandardMaterial color={look.top} roughness={style === 'deck' ? 0.7 : 1} {...onlyOnGround} />
        </mesh>
      </>}
      {/* Stepping stones still need something to click on between the stones. */}
      {!look && <mesh geometry={dust} position-y={0.012}><meshBasicMaterial transparent opacity={0} depthWrite={false} side={DoubleSide} /></mesh>}
      {style === 'avenue' && stones.map(({ x, z, angle, k }) => (
        <mesh key={k} position={[x, 0.05, z]} rotation-y={angle + k} scale={[0.3 + (k % 3) * 0.05, 0.05, 0.24]}>
          <icosahedronGeometry args={[1, 0]} /><meshStandardMaterial color={k % 2 ? '#f6efdb' : '#e9dfc3'} flatShading />
        </mesh>
      ))}
      {style === 'gravel' && stones.map(({ x, z, k }) => (
        <mesh key={k} position={[x, 0.035, z]} rotation-y={k} scale={[0.07 + (k % 3) * 0.02, 0.03, 0.06]}>
          <icosahedronGeometry args={[1, 0]} /><meshStandardMaterial color={['#8f938a', '#d7d8d0', '#a9a698'][k % 3]} flatShading />
        </mesh>
      ))}
      {style === 'pavers' && stones.length > 0 && <RoadPavers stones={stones} width={road.width} lift={lift} />}
      {style === 'asphalt' && stones.map(({ x, z, angle, k }) =>
        <Box key={k} at={[x, 0.045 + lift, z]} size={[0.08, 0.01, 0.9]} angle={angle} color="#f4f2dc" />)}
      {style === 'deck' && stones.map(({ x, z, angle, k }) => (
        <mesh key={k} position={[x, 0.07, z]} rotation-y={angle}>
          <boxGeometry args={[road.width + 0.1, 0.06, 0.28]} /><meshStandardMaterial color={k % 3 ? '#a8774c' : '#b98a5c'} roughness={0.8} />
        </mesh>
      ))}
      {style === 'stepping' && stones.map(({ x, z, k }) => (
        <mesh key={k} position={[x, 0.05, z]} rotation-y={k * 1.7} scale={[0.42 + (k % 3) * 0.05, 0.06, 0.36]}>
          <cylinderGeometry args={[1, 1.05, 1, 9]} /><meshStandardMaterial color={k % 2 ? '#c9c5b8' : '#b3afa1'} flatShading />
        </mesh>
      ))}
      {lamps.map(({ x, z }, k) => (
        <group key={'lamp' + k} position={[x, 0, z]}>
          <mesh position-y={0.75}><cylinderGeometry args={[0.05, roadLampBaseRadius, 1.5, 6]} /><meshStandardMaterial color="#1b211d" /></mesh>
          <mesh position-y={1.6}><sphereGeometry args={[0.18, 10, 8]} /><meshStandardMaterial color="#ffd77a" emissive={accent} emissiveIntensity={0.9} /></mesh>
        </group>
      ))}
    </group>
  )
}

const Landscape = memo(function Landscape({ map, found, preview, onSelect }: Pick<Props, 'map' | 'found'> & {
  preview?: boolean; onSelect?: (id: string) => void
}) {
  const { palette } = map
  const cloud = map.id === 'cloudgarden'
  const shapes = useMemo(() => map.islands.map(terrainShape), [map])
  const overLand = useMemo(() => overLandOf(map), [map])
  const scenery = useMemo(() => {
    const blocked = makeBlocked(map)
    return map.islands.map((island, i) => island.terrain
      ? scatterIsland(island, i, island.terrain, blocked).filter((item) => !onTrack(island, item.x - island.x, item.z - island.z)) : [])
  }, [map])
  const tops = useMemo(() => map.islands.map((island) => {
    const look = islandLook(island, map.id)
    return groundGeometry(island, terrainColor(look.ground, island.terrain), new Color(look.edge), island.terrain)
  }), [map])
  return (
    <>
      {!preview && !palette.dome && <mesh position-y={cloud ? -9 : -0.53} rotation-x={-Math.PI / 2}>
        <planeGeometry args={[2400, 2400]} /><meshStandardMaterial color={cloud ? '#c1abdf' : '#2c5366'} roughness={0.86} />
      </mesh>}
      {!preview && !palette.dome && Array.from({ length: 28 }, (_, i) => {
        const x = Math.sin(i * 5.71) * (15 + i * 0.7)
        const z = Math.cos(i * 2.92) * (13 + i * 1.3)
        return cloud
          ? <group key={i} position={[x, -5 - (i % 3), z]}>
              <Ball at={[0, 0, 0]} size={[3.2 + i % 4, 1.15, 2.4 + i % 3]} color={palette.puffs ? palette.puffs[i % 2] : i % 3 ? '#f5dcf2' : '#ead7f5'} />
              <Ball at={[1.3, 0.5, 0.2]} size={[2.8, 1.15, 2.2]} color={palette.puffs?.[0] ?? '#f9e3ea'} />
            </group>
          : <mesh key={i} position={[x, -0.51, z]} rotation-x={-Math.PI / 2} scale={[1 + i % 4, 0.38 + i % 2, 1]}>
              <ringGeometry args={[0.94, 1, 24]} /><meshBasicMaterial color="#699d9e" transparent opacity={0.37} depthWrite={false} />
            </mesh>
      })}
      {map.islands.map(({ id, x, z, rx, rz, terrain }, i) => {
        const look = islandLook(map.islands[i], map.id)
        const cloud = look.cloud
        return (
        <Follow key={i} id={id}>
        <group position={[x, 0, z]} {...(onSelect && id ? {
          onPointerOver: () => { document.body.style.cursor = 'pointer' },
          onPointerOut: () => { document.body.style.cursor = '' },
          onClick: (event: ThreeEvent<MouseEvent>) => {
            if (event.delta >= clickSlop) return
            event.stopPropagation()
            onSelect(id)
          },
        } : undefined)}>
          {map.islands[i].style === 'main' ? ['#a8774c', '#93643f', '#875a38', '#7a5133'].map((color, k) => (
            <mesh key={k} position-y={-0.15 - 0.9 * (k + 1)} scale={[1 - k * 0.2, 1 - k * 0.2, 1]} rotation-x={-Math.PI / 2}>
              <extrudeGeometry args={[shapes[i], { depth: 0.9, bevelEnabled: false }]} />
              <meshStandardMaterial color={color} flatShading roughness={1} />
            </mesh>
          )) : (
            <mesh position-y={cloud ? -2.35 : -0.55} rotation-x={-Math.PI / 2}>
              <extrudeGeometry args={[shapes[i], { depth: cloud ? 2.2 : 0.45, bevelEnabled: false }]} />
              <meshStandardMaterial color={look.stone} flatShading roughness={1} />
            </mesh>
          )}
          <mesh position-y={-0.15} rotation-x={-Math.PI / 2}>
            <extrudeGeometry args={[shapes[i], { depth: 0.15, bevelEnabled: false }]} /><meshStandardMaterial color={look.edge} />
          </mesh>
          <mesh geometry={tops[i]} position-y={0.004} renderOrder={1}>
            <meshStandardMaterial vertexColors side={DoubleSide} {...onGround} />
          </mesh>
          {hasTrack(map.islands[i]) && <ShoreTrack island={map.islands[i]} />}
          {scenery[i].map((item, n) => <ScenicPiece key={'scenic' + n} item={item} n={n} origin={{ x, z }} cloud={cloud} stone={look.stone} edge={look.edge} ground={look.ground} />)}
          {terrain === undefined && decorSpots(map.islands[i], i, false).map(({ j, a, ring }) => {
            const edge = shoreline(map.islands[i], a) * ring
            const sx = Math.cos(a) * rx * edge
            const sz = Math.sin(a) * rz * edge
            const nearCrossing = map.crossings.some(({ from, to }) => distance({ x: x + sx, z: z + sz }, from) < 3 || distance({ x: x + sx, z: z + sz }, to) < 3)
            if (nearCrossing || onTrack(map.islands[i], sx, sz)) return null
            if (terrain === 'grass') {
              return nearCrossing || map.sites.some((site) => distance({ x: x + sx, z: z + sz }, site) < 1.6) ? null
                : <group key={j} position={[sx, 0, sz]} rotation-y={a}><GrassPatch light={look.edge} dark={look.ground} /></group>
            }
            if (terrain === 'rocky' && !map.sites.some((site) => distance({ x: x + sx, z: z + sz }, site) < 2.5)) {
              return <group key={j} position={[sx, 0, sz]} rotation-y={a}>
                <Ball at={[0, 0.24, 0]} size={[0.72, 0.52, 0.6]} color={j % 2 ? '#73847f' : look.stone} />
                <Ball at={[0.48, 0.11, 0.18]} size={[0.31, 0.28, 0.3]} color={look.edge} />
              </group>
            }
            if (terrain === 'flowers') {
              return <group key={j} position={[sx, 0, sz]} rotation-y={a}><FlowerPatch /></group>
            }
            if ((j % 5 === 0 || terrain === 'forest' && j % 3 === 0) &&
              !map.sites.some((site) => distance({ x: x + sx, z: z + sz }, site) < 3)) {
              return <Tree key={j} at={[sx, 0, sz]} cloud={cloud} />
            }
            return cloud
              ? <group key={j} position={[sx, 0, sz]}><Ball at={[0, 0.22, 0]} size={[0.7, 0.38, 0.5]} color={j % 2 ? '#f5bcce' : '#a4ce9d'} /><Ball at={[0.3, 0.39, 0.12]} size={[0.29, 0.36, 0.31]} color="#fde5ab" /></group>
              : <group key={j} position={[sx, 0, sz]} rotation-y={a}>
                  <Ball at={[0, 0.21, 0]} size={[0.68, 0.45, 0.62]} color={j % 2 ? '#507986' : '#609988'} />
                  <Box at={[-0.22, 0.5, 0]} size={[0.055, 0.99, 0.055]} color="#90a95c" />
                  <Box at={[0.15, 0.38, 0.16]} size={[0.055, 0.75, 0.055]} color="#adc16f" />
                </group>
          })}
          {map.crossings.flatMap(({ from, to }, index) => [from, to].map((end, side) => {
            if (Math.hypot((end.x - x) / rx, (end.z - z) / rz) > 0.85) return null
            return [0.27, 0.48, 0.69].map((fraction, j) => <Ball key={index + '-' + side + '-' + j}
              at={[(end.x - x) * fraction + (j % 2 - 0.5) * 0.4, 0.02, (end.z - z) * fraction]}
              size={[0.43 + j * 0.06, 0.04, 0.32]} color={look.trail} />)
          }))}
        </group>
        </Follow>
        )
      })}
      {/* Separate intersecting road surfaces and pavers in depth, including in the overhead view. */}
      {map.roads?.map((road, i, roads) => <RoadMesh key={'road' + (road.id ?? i)} line={road} onSelect={onSelect} overLand={overLand}
        accent={map.accent} lift={0.022 * i / Math.max(1, roads.length - 1)} />)}
      {(map.rivers ?? []).map((river, i) => <RiverMesh key={'river' + (river.id ?? i)} line={river} onSelect={onSelect} overLand={overLand} />)}
      {map.crossings.map((bridge, i) => distance(bridge.from, bridge.to) > 0.1 &&
        <CrossingMesh key={i} bridge={bridge} open={preview || complete(bridge.requires, found)} cloud={cloud} onSelect={onSelect} />)}
    </>
  )
})

function WindVane({ lit, angle }: { lit: boolean; angle: number }) {
  const blades = useRef<Group>(null)
  const swivel = useRef<Group>(null)
  useFrame((_, dt) => {
    if (blades.current) blades.current.rotation.z -= Math.min(dt, 0.05) * (lit ? 2.6 : 0.18)
    if (swivel.current) swivel.current.rotation.y += (angle - swivel.current.rotation.y) * Math.min(dt * 6, 1)
  })
  return (
    <>
      <mesh position-y={1.28}><cylinderGeometry args={[0.16, 0.39, 2.55, 8]} /><meshStandardMaterial color="#825e78" /></mesh>
      <group ref={swivel} position-y={2.56}>
        <Ball at={[0, 0, 0]} size={[0.4, 0.4, 0.47]} color="#fde0a3" />
        <group ref={blades} position-z={0.42}>{[0, 1, 2, 3].map((i) => (
          <group key={i} rotation-z={i * Math.PI / 2}>
            <Box at={[0.15, 0.63, 0]} size={[0.34, 1.02, 0.08]} color={lit ? '#ffebad' : '#cbb7e5'} />
          </group>
        ))}</group>
      </group>
    </>
  )
}

function Ferry({ color }: { color: string }) {
  const boat = useRef<Group>(null)
  useFrame(({ clock }, dt) => {
    if (!boat.current) return
    boat.current.position.z += (2.1 - boat.current.position.z) * Math.min(dt * 1.15, 1)
    boat.current.position.y = -0.4 + Math.sin(clock.elapsedTime * 2.8) * 0.06
  })
  return (
    <group ref={boat} position={[7.6, -0.4, 8]} rotation-y={0.38}>
      <Box at={[0, 0.24, 0]} size={[1.35, 0.55, 2.35]} color="#ab7755" />
      <Box at={[0, 0.73, -0.22]} size={[0.72, 0.55, 0.95]} color="#ecd398" /><Lamp color={color} lit height={1.14} size={0.2} />
    </group>
  )
}

function Ribbons() {
  const ribbons = useRef<Group>(null)
  useFrame(({ clock }) => {
    if (!ribbons.current) return
    ribbons.current.rotation.y = Math.sin(clock.elapsedTime * 3) * 0.14
    ribbons.current.rotation.z = Math.sin(clock.elapsedTime * 4.2) * 0.11
  })
  return (
    <>
      {[-1, 1].map((x) => <Box key={x} at={[x * 0.86, 0.84, 0]} size={[0.12, 1.68, 0.14]} color="#9d7296" />)}
      <Box at={[0, 1.61, 0]} size={[1.83, 0.11, 0.13]} color="#9d7296" />
      <group ref={ribbons} position-y={1.58}>
        {['#f5c27b', '#e98f9c', '#9d8dcc'].map((color, i) => <Box key={color} at={[(i - 1) * 0.47, -0.24 - i * 0.11, 0.08]} size={[0.21, 0.52 + i * 0.22, 0.08]} color={color} />)}
      </group>
    </>
  )
}

/** A tuft of grass blades, leaning a little in different directions. */
function GrassPatch({ light, dark }: { light: string; dark: string }) {
  const blades = useMemo(() => Array.from({ length: 11 }, (_, i) => {
    const a = i * 2.4
    const r = 0.1 + (i % 4) * 0.2
    return { x: Math.cos(a) * r, z: Math.sin(a) * r, h: 0.4 + (i * 0.37) % 0.4, lean: Math.cos(a) * 0.35, tilt: Math.sin(a) * 0.35, k: i }
  }), [])
  return (
    <group>
      {blades.map(({ x, z, h, lean, tilt, k }) => (
        <mesh key={k} position={[x, h / 2, z]} rotation={[tilt, 0, -lean]}>
          <coneGeometry args={[0.055, h, 4]} /><meshStandardMaterial color={k % 2 ? light : dark} flatShading />
        </mesh>
      ))}
    </group>
  )
}

/** Like the landing island's pond: a sandy bank, lily pads, and a duck paddling in circles. */
function Pond({ radius }: { radius: number }) {
  const duck = useRef<Group>(null)
  useFrame(({ clock }) => {
    if (!duck.current) return
    const a = clock.elapsedTime * 0.35
    duck.current.position.set(Math.cos(a) * radius * 0.55, 0.05, Math.sin(a) * radius * 0.55)
    duck.current.rotation.y = -a
  })
  const pads = useMemo(() => Array.from({ length: 7 }, (_, i) => {
    const a = i * 2.1
    const reach = radius * (0.25 + (i % 3) * 0.22)
    return { x: Math.cos(a) * reach, z: Math.sin(a) * reach, s: 0.3 + (i % 2) * 0.14 }
  }), [radius])
  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} position-y={0.02} renderOrder={2}>
        <circleGeometry args={[radius + 0.7, 32]} /><meshStandardMaterial color="#e3cf95" roughness={1} {...onlyOnGround} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position-y={0.03} renderOrder={3}>
        <circleGeometry args={[radius, 32]} /><meshStandardMaterial color="#5cc0e8" roughness={0.12} emissive="#2a8fc0" emissiveIntensity={0.12} {...onlyOnGround} />
      </mesh>
      {pads.map((pad, i) => (
        <group key={i} position={[pad.x, 0.045, pad.z]}>
          <mesh rotation-x={-Math.PI / 2}><circleGeometry args={[pad.s, 10, 0.3, Math.PI * 1.8]} /><meshStandardMaterial color="#4fa84a" side={DoubleSide} /></mesh>
          {i % 3 === 0 && <mesh position-y={0.08}><sphereGeometry args={[0.12, 8, 6]} /><meshStandardMaterial color="#ffb3c7" /></mesh>}
        </group>
      ))}
      <group ref={duck}>
        <mesh scale={[0.3, 0.22, 0.4]}><sphereGeometry args={[1, 12, 10]} /><meshStandardMaterial color="#fffaf0" /></mesh>
        <mesh position={[0, 0.25, 0.28]} scale={0.16}><sphereGeometry args={[1, 10, 8]} /><meshStandardMaterial color="#fffaf0" /></mesh>
        <mesh position={[0, 0.24, 0.46]} rotation-x={Math.PI / 2}><coneGeometry args={[0.06, 0.14, 6]} /><meshStandardMaterial color="#f2a33a" /></mesh>
      </group>
    </group>
  )
}

function lakeGeometry(width: number, depth: number, shape: NonNullable<Site['lakeShape']>, profile?: number[]) {
  const outline = new Shape()
  for (let i = 0; i < 64; i++) {
    const angle = i / 64 * Math.PI * 2
    const radius = lakeShoreline(shape, angle, profile)
    const x = Math.cos(angle) * width / 2 * radius
    const z = -Math.sin(angle) * depth / 2 * radius
    if (i === 0) outline.moveTo(x, z)
    else outline.lineTo(x, z)
  }
  outline.closePath()
  return new ShapeGeometry(outline)
}

/** Open water: a deep lake (or a small sea) with a sandy bank and slow ripples. */
function Lake({ width, depth, shape, outline }: { width: number; depth: number; shape: NonNullable<Site['lakeShape']>; outline?: number[] }) {
  const ripples = useRef<Group>(null)
  const beach = useMemo(() => lakeGeometry(width + 2.2, depth + 2.2, shape, outline), [width, depth, shape, outline])
  const water = useMemo(() => lakeGeometry(width, depth, shape, outline), [width, depth, shape, outline])
  const deepWater = useMemo(() => lakeGeometry(width * 0.62, depth * 0.62, shape, outline), [width, depth, shape, outline])
  useFrame(({ clock }) => {
    ripples.current?.children.forEach((ring, i) => {
      const t = (clock.elapsedTime * 0.25 + i / 3) % 1
      ring.scale.setScalar(0.3 + t * 0.6)
      ;((ring as Mesh).material as { opacity: number }).opacity = 0.35 * (1 - t)
    })
  })
  return (
    <group>
      <mesh geometry={beach} rotation-x={-Math.PI / 2} position-y={0.02} renderOrder={2}>
        <meshStandardMaterial color="#f2dfa7" roughness={1} {...onlyOnGround} />
      </mesh>
      <mesh geometry={water} rotation-x={-Math.PI / 2} position-y={0.03} renderOrder={3}>
        <meshStandardMaterial color="#4fa6dc" roughness={0.1} emissive="#1f6fa8" emissiveIntensity={0.15} {...onlyOnGround} />
      </mesh>
      <mesh geometry={deepWater} rotation-x={-Math.PI / 2} position-y={0.035} renderOrder={3}>
        <meshStandardMaterial color="#2f7fbf" roughness={0.1} transparent opacity={0.55} {...onlyOnGround} />
      </mesh>
      <group ref={ripples} position-y={0.045} scale={[width / 2, 1, depth / 2]}>
        {[0, 1, 2].map((i) => <mesh key={i} rotation-x={-Math.PI / 2} position={[Math.cos(i * 2.1) * 0.35, 0, Math.sin(i * 2.1) * 0.35]}>
          <ringGeometry args={[0.14, 0.18, 32]} /><meshBasicMaterial color="#ffffff" transparent opacity={0.3} depthWrite={false} />
        </mesh>)}
      </group>
    </group>
  )
}

/** A shallow puddle you can splash through. */
function Puddle({ radius }: { radius: number }) {
  return (
    <group scale={[1, 1, 0.72]}>
      <mesh rotation-x={-Math.PI / 2} position-y={0.02} renderOrder={2}>
        <circleGeometry args={[radius + 0.25, 14]} /><meshStandardMaterial color="#8a7a5c" roughness={1} {...onlyOnGround} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position-y={0.03} renderOrder={3}>
        <circleGeometry args={[radius, 14]} /><meshStandardMaterial color="#8cc4dc" roughness={0.05} transparent opacity={0.85} {...onlyOnGround} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position={[radius * 0.3, 0.035, -radius * 0.2]}>
        <circleGeometry args={[radius * 0.18, 10]} /><meshBasicMaterial color="#ffffff" transparent opacity={0.45} />
      </mesh>
    </group>
  )
}

/** A clean, turquoise swimming pool with a stone rim and a ladder. */
function Pool() {
  const { w, d } = poolSize
  return (
    <group>
      {[[0, -(d / 2 + 0.2), w + 0.8, 0.4], [0, d / 2 + 0.2, w + 0.8, 0.4]].map(([x, z, sx, sz]) => <Box key={z} at={[x, 0.08, z]} size={[sx, 0.16, sz]} color="#f4efe0" />)}
      {[-1, 1].map((side) => <Box key={side} at={[side * (w / 2 + 0.2), 0.08, 0]} size={[0.4, 0.16, d]} color="#f4efe0" />)}
      <mesh rotation-x={-Math.PI / 2} position-y={0.05}><planeGeometry args={[w, d]} /><meshStandardMaterial color="#2fd0d6" roughness={0.05} emissive="#18a8b8" emissiveIntensity={0.25} /></mesh>
      <mesh rotation-x={-Math.PI / 2} position-y={0.055}><planeGeometry args={[w * 0.92, d * 0.86]} /><meshStandardMaterial color="#6fe6e4" transparent opacity={0.5} /></mesh>
      {[-1, 1].map((side) => <mesh key={side} position={[w / 2 - 0.5 + side * 0.18, 0.4, -d / 2 + 0.02]} rotation-x={Math.PI / 2}>
        <torusGeometry args={[0.22, 0.03, 6, 12, Math.PI]} /><meshStandardMaterial color="#d9d2bd" metalness={0.6} roughness={0.3} />
      </mesh>)}
      <mesh position={[-w / 2 + 0.8, 0.09, d / 2 - 0.7]} rotation-x={-Math.PI / 2}><torusGeometry args={[0.3, 0.1, 8, 16]} /><meshStandardMaterial color="#ff6f61" /></mesh>
    </group>
  )
}

const wingColors = ['#ff8a5b', '#f2b632', '#a58bff', '#4f8ff0', '#ff6fa5', '#fbf6e9']

/** A few butterflies drifting around one spot. */
function ButterflyFlock() {
  const group = useRef<Group>(null)
  const seeds = useMemo(() => Array.from({ length: 6 }, (_, i) => ({
    radius: 0.8 + (i * 0.37) % 2.2, speed: 0.35 + (i % 3) * 0.12, phase: i * 1.7, height: 0.9 + (i % 4) * 0.4,
  })), [])
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    group.current?.children.forEach((butterfly, i) => {
      const s = seeds[i]
      const a = t * s.speed + s.phase
      butterfly.position.set(Math.cos(a) * s.radius + Math.sin(a * 3) * 0.3, s.height + Math.sin(t * 2 + i) * 0.25, Math.sin(a) * s.radius * 0.85)
      butterfly.rotation.y = -a
      const flap = Math.sin(t * 18 + i) * 0.9
      butterfly.children[0].rotation.z = flap
      butterfly.children[1].rotation.z = -flap
    })
  })
  return (
    <group ref={group}>
      {seeds.map((_, i) => (
        <group key={i} scale={0.22}>
          {[-1, 1].map((side) => (
            <group key={side}>
              <mesh position-x={side * 0.5} rotation-x={-Math.PI / 2}>
                <circleGeometry args={[0.55, 6]} /><meshStandardMaterial color={wingColors[i % wingColors.length]} side={DoubleSide} />
              </mesh>
            </group>
          ))}
        </group>
      ))}
    </group>
  )
}

const buildingPlaces: Partial<Record<Site['kind'], Place['id']>> = {
  gate: 'gate', workshop: 'workshop', atelier: 'lab', arena: 'arena', clubhouse: 'school', cafe: 'cafe', park: 'park', portal: 'portal',
}
const venueKinds: ReadonlySet<string> = new Set(['football', 'tennis', 'playground', 'house', 'shop', 'lighthouse', 'windmill', 'gazebo'])
const buildingPaint: Partial<Record<Site['kind'], string>> = { workshop: 'rainbow', arena: 'sun', cafe: 'coral', portal: 'lime' }

const Landmark = memo(function Landmark({ site, lit, angle, accent, cloud, preview, treeCovered }: {
  site: Site; lit: boolean; angle: number; accent: string; cloud: boolean; preview?: boolean; treeCovered?: (point: Point) => boolean
}) {
  const marker = useRef<Mesh>(null)
  useFrame(({ clock }) => { if (marker.current) marker.current.position.y = 0.65 + Math.sin(clock.elapsedTime * 2.2) * 0.13 })
  const Resort = resortModels[site.kind]
  const Decor = decorModels[site.kind]
  const Business = isBusinessRoom(site.kind) ? businessModels[site.kind] : null
  const heightScale = site.heightScale ?? 1
  // Only these models have fixed Box parts. Flags, the ball and other animated meshes stay independent.
  const fixed = (model: ReactNode, roughness: number) => preview ? model : <StaticBoxes roughness={roughness}>{model}</StaticBoxes>
  if (site.group) return (
    <group position={[site.x, 0, site.z]} scale={[1, heightScale, 1]}>
      {groupMembers(site).map((member) => <Landmark key={member.id} site={{ ...member, x: member.x - site.x, z: member.z - site.z }}
        lit={lit} angle={angle} accent={accent} cloud={cloud} preview={preview} />)}
    </group>
  )
  return (
    <group position={[site.x, 0, site.z]} scale={[1, heightScale, 1]}>
      {site.kind === 'keeper' && <group rotation-y={-(site.turn ?? 0) * Math.PI / 180}><Avatar look={site.character ? characterLooks[site.character].look : { ...defaultLook,
        color: cloud ? '#ad85dc' : '#efa774', hat: cloud ? 'sprout' : 'beanie' }} motion={keeperMotion} /></group>}
      {site.kind === 'supply' && <><Box at={[0, 0.32, 0]} size={[1.18, 0.65, 0.84]} color="#ac7352" /><Box at={[0, 0.7, lit ? -0.32 : 0]} size={[1.25, 0.16, 0.91]} color="#dfa569" /><Box at={[0, 0.46, 0.45]} size={[0.18, 0.16, 0.08]} color="#f7cf71" /></>}
      {site.kind === 'lantern' && <>
        <Box at={[0, 0.12, 0]} size={[0.84, 0.24, 0.84]} color="#7d9181" />
        <Box at={[0, 0.88, 0]} size={[0.16, 1.68, 0.16]} color="#b69278" />
        <Lamp color={accent} lit={lit} height={1.78} />
        <mesh position-y={2.07}><coneGeometry args={[0.55, 0.38, 6]} /><meshStandardMaterial color="#926254" /></mesh>
        {lit && <pointLight position-y={1.7} color={accent} intensity={7} distance={5} />}
      </>}
      {site.kind === 'beacon' && <>
        <mesh position-y={1.38}><cylinderGeometry args={[1.05, 1.55, 2.76, 8]} /><meshStandardMaterial color="#c7a781" /></mesh>
        <Box at={[0, 0.63, 1.45]} size={[0.57, 1.2, 0.2]} color="#6a5258" />
        <Lamp color={accent} height={3.23} size={0.73} lit={lit} />
        <mesh position-y={3.96}><coneGeometry args={[1.25, 0.98, 8]} /><meshStandardMaterial color="#a25e65" /></mesh>
        {lit && <><pointLight position-y={3.15} color={accent} intensity={36} distance={14} /><Ferry color={accent} /></>}
      </>}
      {site.kind === 'vane' && <WindVane lit={lit} angle={angle} />}
      {site.kind === 'observatory' && (site.id === 'ribbons' ? <Ribbons /> : <>
        <Box at={[0, 0.09, 0]} size={[1.42, 0.18, 1.14]} color="#bea1b8" />
        <Box at={[0, 0.63, 0]} size={[0.18, 1.1, 0.22]} color="#795f88" />
        <Box at={[0, 1.2, 0.04]} size={[0.99, 0.2, 0.5]} color="#ffdfa1" angle={0.45} />
        <Ball at={[0.24, 1.34, 0.03]} size={[0.21, 0.15, 0.22]} color="#d58b98" />
      </>)}
      {site.kind === 'greenhouse' && <>
        <Box at={[0, 0.18, 0]} size={[3.15, 0.33, 2.88]} color="#a68a9a" />
        <Box at={[0, 1.2, -0.22]} size={[2.78, 1.8, 2.22]} color={lit ? '#a4cd8a' : '#9eb6c4'} />
        <mesh position={[0, 2.16, -0.22]} rotation-y={Math.PI / 4}><coneGeometry args={[1.98, 1.35, 4]} /><meshStandardMaterial color={lit ? '#cae897' : '#b1c8cc'} /></mesh>
        <Box at={[0, 0.82, 0.94]} size={[0.68, 1.3, 0.105]} color={lit ? '#fff1b7' : '#685b83'} />
        {[-1, 1].map((x) => <Box key={x} at={[x * 0.88, 1.43, 0.94]} size={[0.68, 0.62, 0.1]} color={lit ? '#fff3ac' : '#d1ddee'} />)}
        {lit && Array.from({ length: 14 }, (_, i) => <Ball key={i}
          at={[Math.sin(i * 2.2) * (1.3 + i * 0.07), 0.28 + i % 3 * 0.11, Math.cos(i * 2.2) * (1.4 + i * 0.06)]}
          size={[0.36, 0.34, 0.34]} color={['#f5a9bd', '#ffed9b', '#c4f198'][i % 3]} />)}
      </>}
      {site.kind === 'secret' && <>
        <Ball at={[0.17, 0.21, 0]} size={[0.48, 0.24, 0.44]} color={cloud ? '#ae876c' : '#506c67'} />
        {!lit && <mesh ref={marker} rotation-z={0.4}><octahedronGeometry args={[0.16, 0]} /><meshBasicMaterial color="#fff4b7" /></mesh>}
      </>}
      {site.kind === 'tree' && <Tree at={[0, 0, 0]} cloud={cloud} colour={site.colour} />}
      {site.kind === 'rocks' && <>
        <Ball at={[-0.31, 0.25, 0]} size={[0.64, 0.48, 0.53]} color={site.colour ?? (cloud ? '#a498ba' : '#507986')} />
        <Ball at={[0.42, 0.14, 0.25]} size={[0.34, 0.29, 0.34]} color={site.colour ? shade(site.colour, 0.1) : cloud ? '#cbc2d8' : '#6d8d85'} />
      </>}
      {site.kind === 'flowers' && [
        [-0.38, 0, '#f0a3b1'], [0.17, 0.32, '#ffc58f'], [0.41, -0.26, '#ffec9d'], [-0.28, -0.39, '#d4a9ef'],
      ].map(([x, z, color]) => <group key={color} position={[Number(x), 0, Number(z)]}>
        <Box at={[0, 0.21, 0]} size={[0.07, 0.42, 0.07]} color="#52784b" />
        <Ball at={[0, 0.45, 0]} size={[0.25, 0.16, 0.25]} color={site.colour ? shade(site.colour, (Number(x) + Number(z)) * 0.1) : String(color)} />
      </group>)}
      {site.kind === 'sign' && <>
        <Box at={[0, 0.47, 0]} size={[0.12, 0.94, 0.12]} color="#8c6358" />
        <Box at={[0, 1.03, 0]} size={[1.11, 0.48, 0.16]} color="#e2b27d" />
        <Box at={[0.04, 1.04, 0.085]} size={[0.55, 0.045, 0.025]} color="#765955" />
      </>}
      {site.kind === 'booking' && <>
        <Box at={[0, 0.63, 0]} size={[0.14, 1.26, 0.14]} color="#886b52" />
        <SignText text="BOOK A VISIT" at={[0, 1.36, 0.03]} width={1.9} color="#dcecb4" />
      </>}
      {Business && <group rotation-y={-(site.turn ?? 0) * Math.PI / 180}><Business name={site.name} /></group>}
      {buildingPlaces[site.kind] && <group rotation-y={-(site.turn ?? 0) * Math.PI / 180}>
        {site.kind !== 'gate' && <Pad radius={placeById[buildingPlaces[site.kind]!].radius} />}
        <PlaceModel id={buildingPlaces[site.kind]!} options={{ text: site.name, color: buildingPaint[site.kind] ?? '', count: 2, flag: true } satisfies PlaceOptions} />
      </group>}
      {site.kind === 'grass' && <GrassPatch light="#8fd16a" dark="#6db551" />}
      {site.kind === 'pond' && <Pond radius={site.size ?? radiusKinds.pond} />}
      {(site.kind === 'grove' || site.kind === 'blossoms' || site.kind === 'boulders') &&
        <Bunch kind={site.kind} radius={site.size ?? radiusKinds[site.kind]} seed={site.x * 13 + site.z * 7} cloud={cloud} colour={site.colour}
          covered={treeCovered && (point => treeCovered({ x: site.x + point.x, z: site.z + point.z }))} />}
      {site.kind === 'clearing' && preview && <mesh rotation-x={-Math.PI / 2} position-y={0.06}>
        <ringGeometry args={[(site.size ?? radiusKinds.clearing) - 0.18, site.size ?? radiusKinds.clearing, 48]} /><meshBasicMaterial color="#fff4b7" transparent opacity={0.85} />
      </mesh>}
      {site.kind === 'butterflies' && <ButterflyFlock />}
      {site.kind === 'lake' && <Lake width={lakeWidth(site)} depth={lakeDepth(site)} shape={site.lakeShape ?? 'round'} outline={site.outline} />}
      {site.kind === 'puddle' && <Puddle radius={site.size ?? radiusKinds.puddle} />}
      {site.kind === 'pool' && <group rotation-y={-(site.turn ?? 0) * Math.PI / 180}><Pool /></group>}
      {Resort && <group rotation-y={-(site.turn ?? 0) * Math.PI / 180} scale={[siteScale(site), 1, siteScale(site)]}>
        {fixed(<Resort name={site.name} scale={siteScale(site)}
          palmCovered={treeCovered && (x => treeCovered(interactionPoint({ ...site, arrival: { x: x * siteScale(site), z: 0 } })))} />, 0.85)}
      </group>}
      {Decor && <group rotation-y={-(site.turn ?? 0) * Math.PI / 180}><Decor colour={site.colour} /></group>}
      {venueKinds.has(site.kind) && <group rotation-y={-(site.turn ?? 0) * Math.PI / 180} scale={[siteScale(site), 1, siteScale(site)]}>
        {site.kind === 'football' && fixed(<FootballField name={site.name} scale={siteScale(site)} />, 0.7)}
        {site.kind === 'tennis' && fixed(<TennisCourt name={site.name} />, 0.7)}
        {site.kind === 'playground' && <Playground />}
        {site.kind === 'house' && <Cottage />}
        {site.kind === 'shop' && <MarketStall name={site.name} />}
        {site.kind === 'lighthouse' && <Lighthouse />}
        {site.kind === 'windmill' && <Windmill />}
        {site.kind === 'gazebo' && <Gazebo />}
      </group>}
      {site.kind === 'bench' && <Bench at={[0, 0, 0]} rotation={-(site.turn ?? 0) * Math.PI / 180} />}
      {site.kind === 'hedge' && <Hedge at={[0, 0, 0]} length={3} rotation={-(site.turn ?? 0) * Math.PI / 180} />}
      {site.kind === 'flowerbed' && <group rotation-y={-(site.turn ?? 0) * Math.PI / 180}><FlowerBed at={[0, 0, 0]} width={2.4} /></group>}
      {site.kind === 'switch' && <>
        <Box at={[0, 0.12, 0]} size={[0.85, 0.23, 0.82]} color="#8c7d91" />
        <group rotation-z={lit ? -0.63 : 0.63}>
          <Box at={[0, 0.48, 0]} size={[0.13, 0.72, 0.13]} color="#786770" />
          <Lamp color={accent} height={0.88} lit={lit} size={0.19} />
        </group>
      </>}
    </group>
  )
})

const keeperMotion = { current: { moving: false, wave: 0 } }

function placeOverviewPins(pins: { element: HTMLButtonElement; x: number; y: number }[], width: number, height: number) {
  const placed: { x: number; y: number; halfWidth: number; halfHeight: number }[] = []
  for (const { element, x, y } of pins.sort((a, b) => a.y - b.y)) {
    const halfWidth = element.offsetWidth / 2 + 5
    const halfHeight = element.offsetHeight / 2 + 5
    const left = Math.max(halfWidth + 8, Math.min(width - halfWidth - 8, x))
    let top = Math.max(110 + halfHeight, y)
    for (const other of placed) {
      if (Math.abs(left - other.x) < halfWidth + other.halfWidth) top = Math.max(top, other.y + halfHeight + other.halfHeight)
    }
    if (top > height - 51 - halfHeight) {
      element.style.visibility = 'hidden'
      continue
    }
    placed.push({ x: left, y: top, halfWidth, halfHeight })
    element.style.transform = `translate(${left}px, ${top}px) translate(-50%, -50%)`
  }
}

/** Camera distance multiplier for the play view; on-screen buttons and the wheel both change it. */
const playView = { zoom: 1 }
const zoomLimits = [0.3, 2.6] as const
export function zoomPlayView(factor: number) {
  playView.zoom = Math.min(zoomLimits[1], Math.max(zoomLimits[0], playView.zoom * factor))
}

function WalkAndCamera({ map, look, walker, waypoints, keys, pins, paused, overview = false, ground, onArrive, found, actions, onSeat }: Props) {
  const avatar = useRef<Group>(null)
  const ring = useRef<Mesh>(null)
  const motion = useRef<Motion>({ moving: false, wave: 0 })
  const last = useRef<Site | null>(null)
  const seated = useRef<Site | null>(null)
  const seatNear = useRef<Site | null>(null)
  const lastSeat = useRef('')
  const jump = useRef({ y: 0, v: 0 })
  const center = useMemo(() => new Vector3(map.spawn.x, 0, map.spawn.z), [map])
  const projected = useMemo(() => new Vector3(), [])
  const { camera, size, gl } = useThree()
  // Right-drag turns and tilts the view, the wheel (or a pinch) zooms.
  const orbit = useRef({ yaw: map.startInMap ? -0.38 : 0, tilt: 0, get zoom() { return playView.zoom } })
  const turnTarget = useRef({ yaw: orbit.current.yaw, tilt: 0 })
  const fogBase = useRef<[number, number] | null>(null)
  const bounds = useMemo(() => mapBounds(map), [map])
  const aerial = useRef(overview ? 1 : 0)
  // The map view circles the island on its own; turning it by hand pauses that for a moment.
  const spin = useRef(0)
  const lastTurn = useRef(-Infinity)
  const target = useMemo(() => new Vector3(), [])
  // Opening or closing the map starts from the default distance, not wherever the wheel left it.
  useEffect(() => { playView.zoom = 1 }, [overview])
  useEffect(() => {
    kicker.active = true
    return () => { kicker.active = false }
  }, [])
  useEffect(() => {
    const element = gl.domElement
    let turning: { id: number; x: number; y: number } | null = null
    const touches = new Map<number, { x: number; y: number }>()
    playView.zoom = 1
    const zoomBy = zoomPlayView
    const onDown = (event: PointerEvent) => {
      if (event.pointerType === 'touch') touches.set(event.pointerId, { x: event.clientX, y: event.clientY })
      if (event.button !== 2) return
      turning = { id: event.pointerId, x: event.clientX, y: event.clientY }
      element.setPointerCapture(event.pointerId)
      element.style.cursor = 'grabbing'
    }
    const onMove = (event: PointerEvent) => {
      const touch = touches.get(event.pointerId)
      if (touch && touches.size === 2) {
        const other = [...touches].find(([id]) => id !== event.pointerId)![1]
        const before = Math.hypot(touch.x - other.x, touch.y - other.y)
        const after = Math.hypot(event.clientX - other.x, event.clientY - other.y)
        if (before > 0 && after > 0) zoomBy(before / after)
      }
      if (touch) touches.set(event.pointerId, { x: event.clientX, y: event.clientY })
      if (!turning || turning.id !== event.pointerId) return
      turnTarget.current.yaw -= (event.clientX - turning.x) * mapMouseTurn.yaw
      lastTurn.current = performance.now()
      turnTarget.current.tilt = Math.min(0.6, Math.max(-0.22, turnTarget.current.tilt + (event.clientY - turning.y) * mapMouseTurn.pitch))
      turning = { ...turning, x: event.clientX, y: event.clientY }
    }
    const onUp = (event: PointerEvent) => {
      touches.delete(event.pointerId)
      if (turning?.id !== event.pointerId) return
      turning = null
      element.style.cursor = ''
    }
    const onWheel = (event: WheelEvent) => {
      event.preventDefault()
      zoomBy(Math.exp(event.deltaY * (event.ctrlKey ? 0.01 : 0.0012)))
    }
    const onMenu = (event: MouseEvent) => event.preventDefault()
    element.addEventListener('pointerdown', onDown)
    element.addEventListener('pointermove', onMove)
    element.addEventListener('pointerup', onUp)
    element.addEventListener('pointercancel', onUp)
    element.addEventListener('lostpointercapture', onUp)
    element.addEventListener('wheel', onWheel, { passive: false })
    element.addEventListener('contextmenu', onMenu)
    return () => {
      element.removeEventListener('pointerdown', onDown)
      element.removeEventListener('pointermove', onMove)
      element.removeEventListener('pointerup', onUp)
      element.removeEventListener('pointercancel', onUp)
      element.removeEventListener('lostpointercapture', onUp)
      element.removeEventListener('wheel', onWheel)
      element.removeEventListener('contextmenu', onMenu)
    }
  }, [gl])
  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.06)
    const pos = walker.current
    // Smooth uneven pointer events once per frame. Walking and the camera use the same angle.
    const turn = 1 - Math.exp(-18 * dt)
    orbit.current.yaw += (turnTarget.current.yaw - orbit.current.yaw) * turn
    orbit.current.tilt += (turnTarget.current.tilt - orbit.current.tilt) * turn
    const { yaw } = orbit.current
    let x = 0
    let z = 0
    if (!paused && !overview) for (const code of keys.current) {
      // Keys follow the view: up always walks away from the camera.
      const [kx, kz] = walkKeys[code]
      x += kx * Math.cos(yaw) + kz * Math.sin(yaw)
      z += -kx * Math.sin(yaw) + kz * Math.cos(yaw)
    }
    // Walking (by key or by tapping the ground) gets up from a seat.
    if (seated.current && (x || z || waypoints.current.length)) seated.current = null
    const act = actions?.current
    if (act?.sit) {
      act.sit = false
      if (seated.current) seated.current = null
      else if (!paused && !overview && !jump.current.y && seatNear.current) {
        seated.current = seatNear.current
        waypoints.current = []
      }
    }
    if (act?.jump) {
      act.jump = false
      if (!paused && !overview && !seated.current && map.jump !== false && !jump.current.y) jump.current.v = 5.2
    }
    if (jump.current.v || jump.current.y) {
      jump.current.v -= 16 * dt
      jump.current.y += jump.current.v * dt
      if (jump.current.y <= 0) jump.current = { y: 0, v: 0 }
    }
    if (x || z) waypoints.current.length = 0
    else if (!paused) {
      // Start the next segment in the same frame so the gait never stops at a bend.
      const route = waypoints.current
      while (route.length && distance(pos, route[0]) < 1e-6) route.shift()
      if (route.length) { x = route[0].x - pos.x; z = route[0].z - pos.z }
    }
    const length = Math.hypot(x, z)
    motion.current.moving = length > 0
    if (length) {
      const followingRoute = waypoints.current.length > 0
      const speed = Math.min(7.3 * dt / length, followingRoute ? 1 : Infinity)
      const next = { x: pos.x + x * speed, z: pos.z + z * speed }
      if (ground(next)) Object.assign(pos, next)
      else if (!followingRoute && ground({ x: next.x, z: pos.z })) pos.x = next.x
      else if (!followingRoute && ground({ x: pos.x, z: next.z })) pos.z = next.z
      else waypoints.current = []
      const angle = Math.atan2(x, z)
      pos.heading += Math.atan2(Math.sin(angle - pos.heading), Math.cos(angle - pos.heading)) * (1 - Math.exp(-13 * dt))
    }
    const seat = seated.current && seatSpot(seated.current)
    motion.current.sit = seat ? seat.y : 0
    motion.current.lie = !!seat && seat.lie
    motion.current.air = jump.current.y
    if (seat) {
      motion.current.moving = false
      pos.heading = seat.heading
    }
    if (avatar.current) {
      if (seat) avatar.current.position.set(seat.x, 0, seat.z)
      else avatar.current.position.set(pos.x, standingHeight(map, pos) + jump.current.y, pos.z)
      avatar.current.rotation.set(0, pos.heading, 0)
      if (seat?.lie && seated.current?.kind === 'hammock') {
        // Swing with the hammock's bed: its x axis is the explorer's -z, so the same turn is about their z the other way,
        // around the pivot high between the posts.
        const sway = -hammockSway(state.clock.elapsedTime)
        avatar.current.rotation.z = sway
        const side = hammockPivot * Math.sin(sway)
        avatar.current.position.x += side * Math.cos(pos.heading)
        avatar.current.position.z -= side * Math.sin(pos.heading)
        avatar.current.position.y += hammockPivot * (1 - Math.cos(sway))
      }
    }
    kicker.x = pos.x
    kicker.z = pos.z
    if (kicker.kicked) { kicker.kicked = false; motion.current.kick = 1 }
    if (ring.current) {
      const target = waypoints.current.at(-1)
      ring.current.visible = !!target
      if (target) {
        ring.current.position.set(target.x, 0.03, target.z)
        ring.current.scale.setScalar(1 + Math.sin(state.clock.elapsedTime * 7) * 0.13)
      }
    }
    center.x += (pos.x - center.x) * (1 - Math.exp(-5 * dt))
    center.z += (pos.z - center.z) * (1 - Math.exp(-5 * dt))
    const narrow = size.width < 640
    const pitch = (narrow ? Math.PI / 4 : Math.atan2(15, 16)) + orbit.current.tilt
    const reach = (narrow ? 25.5 : map.startInMap ? 19 : 21.9) * orbit.current.zoom
    const lead = narrow ? 2.1 : 3.2
    const back = { x: Math.sin(yaw), z: Math.cos(yaw) }
    // Ease between following the explorer and a tilted aerial view of all the land.
    const cameraSpeed = map.startInMap ? 7 : 3
    aerial.current += ((overview ? 1 : 0) - aerial.current) * (1 - Math.exp(-cameraSpeed * dt))
    const blend = aerial.current * aerial.current * (3 - 2 * aerial.current)
    // The same slow, low turn as the landing page's opening view (a full circle every ~100 s).
    if (overview && !map.startInMap && performance.now() - lastTurn.current > 2500) spin.current += dt / 16
    else if (!overview && aerial.current < 0.01) spin.current = 0
    const around = { x: Math.sin(yaw + spin.current), z: Math.cos(yaw + spin.current) }
    const highPitch = Math.min(1.2, (map.startInMap ? 0.62 : 0.42) + orbit.current.tilt * 0.5)
    const fitWidth = map.startInMap ? Math.max(1, 1.32 * size.height / Math.max(1, size.width)) : 1
    const highReach = Math.max(22, bounds.radius * (narrow ? 1.7 : map.startInMap ? 1.49 : 1.25)) * orbit.current.zoom * fitWidth
    const mix = (a: number, b: number) => a + (b - a) * blend
    const followX = center.x + back.x * Math.cos(pitch) * reach
    const followZ = center.z + back.z * Math.cos(pitch) * reach
    const highX = bounds.x + around.x * Math.cos(highPitch) * highReach
    const highZ = bounds.z + around.z * Math.cos(highPitch) * highReach
    camera.position.set(mix(followX, highX), mix(Math.sin(pitch) * reach, Math.sin(highPitch) * highReach), mix(followZ, highZ))
    camera.lookAt(target.set(mix(center.x - back.x * lead, bounds.x), mix(0, -highReach * (map.startInMap ? 0.08 : 0.05)), mix(center.z - back.z * lead, bounds.z)))
    camera.updateMatrixWorld()
    const fog = state.scene.fog
    if (fog instanceof Fog) {
      fogBase.current ??= [fog.near, fog.far]
      const away = 1 + blend * (highReach / reach) * 1.6
      fog.near = fogBase.current[0] * orbit.current.zoom * away
      fog.far = fogBase.current[1] * orbit.current.zoom * away
    }

    let nearSeat: Site | null = null
    for (const site of map.sites) {
      if (canSit(map, site) && distance(pos, site) < seatReach && (!nearSeat || distance(pos, site) < distance(pos, nearSeat))) nearSeat = site
    }
    seatNear.current = nearSeat
    const shown = seated.current ?? nearSeat
    const seatKey = (shown?.id ?? '') + (seated.current ? ':sat' : '')
    if (lastSeat.current !== seatKey) { lastSeat.current = seatKey; onSeat?.(shown, !!seated.current) }

    let near: Site | null = null
    let nearDistance = Infinity
    const overviewPins: Parameters<typeof placeOverviewPins>[0] = []
    const steady = !map.startInMap || (overview ? blend > 0.985 : blend < 0.24)
    for (const site of map.sites) {
      const usable = interactive(site)
      if (!usable && !site.marker && !site.arrival) continue
      const dist = distance(pos, interactionPoint(site))
      if (usable && dist < reachOf(site) && dist < nearDistance) { near = site; nearDistance = dist }
      const pin = pins.current.get(site.id)
      if (!pin) continue
      const hiddenSecret = site.kind === 'secret' && !found.includes(site.id)
      const inRange = overview ? !hiddenSecret : usable && dist < (hiddenSecret ? 4.2 : 13)
      if (paused || !steady || !inRange) {
        pin.style.visibility = 'hidden'
        continue
      }
      const height = site.kind === 'lighthouse' ? 8.6 : site.kind === 'windmill' ? 7 : buildingKinds.has(site.kind) ? 4.4 : site.kind === 'beacon' ? 4.35 : site.kind === 'greenhouse' || site.kind === 'vane' ? 3.5 : site.kind === 'lantern' ? 2.5 : 1.85
      projected.set(site.x, height * (site.heightScale ?? 1) + (site.kind === 'keeper' ? standingHeight(map, site) : 0), site.z).project(camera)
      const sx = (projected.x / 2 + 0.5) * size.width
      const sy = (0.5 - projected.y / 2) * size.height
      const visible = projected.z >= -1 && projected.z < 1
        && sx > 55 && sx < size.width - 55 && sy > 115 && sy < size.height - 65
      pin.style.visibility = visible ? 'visible' : 'hidden'
      if (!visible) continue
      if (overview && map.startInMap) overviewPins.push({ element: pin, x: sx, y: sy })
      else pin.style.transform = 'translate(' + sx + 'px, ' + sy + 'px) translate(-50%, -50%)'
      pin.style.zIndex = String(Math.round(overview ? 100 + projected.y * 50 : 100 - dist))
    }
    if (overviewPins.length) placeOverviewPins(overviewPins, size.width, size.height)
    if (last.current !== near) { last.current = near; onArrive(near) }
  })
  return (
    <>
      <group ref={avatar}><Avatar look={look} motion={motion} gear={map.id === 'lantern-marsh' ? 'lantern' : 'none'} /></group>
      <mesh ref={ring} visible={false} rotation-x={-Math.PI / 2}><ringGeometry args={[0.31, 0.46, 28]} /><meshBasicMaterial color={map.accent} side={2} /></mesh>
    </>
  )
}

function Scenery({ map, found, angles, preview, onSelect, onGrab, onTalk }: Pick<Props, 'map' | 'found' | 'angles'> & {
  preview?: boolean; onSelect?: (id: string) => void; onGrab?: (event: ThreeEvent<PointerEvent>, site: Site) => void
  onTalk?: (site: Site) => void
}) {
  const { palette } = map
  const covered = useMemo(() => map.sites.some(({ kind }) => kind === 'grove' || kind === 'palmrow')
    ? treeClearance(map.sites, map.roads) : undefined, [map.sites, map.roads])
  const cloud = map.id === 'cloudgarden'
  // Pieces take the look of the island they stand on, not of the whole world.
  const cloudAt = (site: Point) => {
    let best = map.islands[0]
    let bestDistance = Infinity
    for (const island of map.islands) {
      const d = Math.hypot((site.x - island.x) / island.rx, (site.z - island.z) / island.rz)
      if (d < bestDistance) { best = island; bestDistance = d }
    }
    return best ? islandLook(best, map.id).cloud : cloud
  }
  const particles = useMemo(() => Float32Array.from(Array.from({ length: 90 }, (_, i) => [
    Math.sin(i * 5.81) * (8 + (i % 13)), 0.7 + i % 7 * 0.51, Math.cos(i * 4.18) * (8 + i % 16),
  ]).flat()), [])
  return (
    <>
      {!preview && <color attach="background" args={[palette.sky]} />}
      {!preview && <fog attach="fog" args={[palette.fog, cloud ? 30 : 21, cloud ? 66 : 53]} />}
      {!preview && palette.dome && <SkyDome horizon={palette.fog} />}
      <ambientLight intensity={cloud ? 1.28 : 0.9} />
      <hemisphereLight args={[palette.light, palette.stone, 1.15]} />
      <directionalLight position={[-10, 18, 8]} intensity={cloud ? 1.8 : 1.25} color={palette.light} />
      <Landscape map={map} found={found} preview={preview} onSelect={onSelect} />
      <SkyClouds map={map} preview={preview} />
      {map.sites.map((site) => {
        const talk = site.kind === 'keeper' && site.services?.length ? onTalk : undefined
        return <Follow key={site.id} id={site.id}><group
          position-y={site.kind === 'keeper' ? standingHeight(map, site) : 0}
          {...(onSelect || onGrab || talk ? {
            onPointerOver: () => { document.body.style.cursor = onGrab ? 'grab' : 'pointer' },
            onPointerOut: () => { if (!handleDrag.active) document.body.style.cursor = '' },
            onPointerDown: (event: ThreeEvent<PointerEvent>) => onGrab?.(event, site),
            onClick: (event: ThreeEvent<MouseEvent>) => {
              if (event.delta >= clickSlop) return
              event.stopPropagation()
              if (onSelect) onSelect(site.id)
              else talk?.(site)
            },
          } : undefined)}>
          <Landmark site={site} lit={found.includes(site.id)} angle={angles[site.id] ?? (found.includes(site.id) ? (site.choices?.answer ?? 0) * 0.95 - 0.7 : 0)}
            accent={map.accent} cloud={cloudAt(site)} preview={preview} treeCovered={site.kind === 'grove' || site.kind === 'palmrow' ? covered : undefined} />
        </group></Follow>
      })}
      {map.ambientParticles !== false && <points><bufferGeometry><bufferAttribute attach="attributes-position" args={[particles, 3]} /></bufferGeometry>
        <pointsMaterial color={cloud ? '#fff1d2' : '#e5f69b'} size={0.13} opacity={0.8} transparent depthWrite={false} />
      </points>}
    </>
  )
}

export default function ExpeditionScene(props: Props) {
  const { map, found, angles, paused, onWalk } = props
  // Keep the chosen resolution across HUD updates and camera transitions.
  const [dpr, setDpr] = useState(() => Math.max(0.8, Math.min(1.4, window.devicePixelRatio || 1)))
  return (
    <Canvas dpr={dpr} camera={{ fov: 47, near: 0.3, far: 1400 }} gl={{ antialias: true, stencil: true, logarithmicDepthBuffer: true }}
      fallback={<div className="expedition-webgl">This island needs a browser with WebGL enabled.</div>}>
      <MapQuality reduce={dpr > 0.75 ? () => setDpr(Math.max(0.75, dpr * 0.8)) : undefined} />
      <Scenery map={map} found={found} angles={angles} onTalk={paused ? undefined : (site) => onWalk(site, site)} />
      <mesh rotation-x={-Math.PI / 2} position-y={0.022} onClick={(event) => {
        if (!paused && event.delta < 7) onWalk({ x: event.point.x, z: event.point.z })
      }}><planeGeometry args={[520, 520]} /><meshBasicMaterial visible={false} /></mesh>
      <WalkAndCamera {...props} />
    </Canvas>
  )
}

export type PreviewControls = { zoomBy: (factor: number) => void; turn: (angle: number) => void; fit: () => void; center: () => Point; cover: () => string | undefined }

const defaultPitch = Math.atan2(70, 45)

/** Set while a handle is being dragged so the map does not pan at the same time. */
const handleDrag = { active: false }

/** Scene groups that can follow the pointer while something is dragged, by piece id. */
const movable = new Map<string, Group>()

/** Wraps a piece so a drag can slide it around before the blocks are updated. */
function Follow({ id, children }: { id?: string; children: ReactNode }) {
  const group = useRef<Group>(null)
  useEffect(() => {
    const current = group.current
    if (!id || !current) return
    movable.set(id, current)
    return () => { if (movable.get(id) === current) movable.delete(id) }
  }, [id])
  return <group ref={group}>{children}</group>
}

function ViewControls({ map, controls }: { map: Expedition; controls: RefObject<PreviewControls | null> }) {
  const { camera, size, gl, scene } = useThree()
  // yaw turns the map around, pitch tilts it between a low side view and straight down.
  const view = useRef({ x: 0, z: 0, zoom: 10, yaw: 0, pitch: defaultPitch })
  const fitted = useRef(false)
  const latest = useRef({ map, size })
  latest.current = { map, size }
  const floor = useMemo(() => new Plane(new Vector3(0, 1, 0), 0), [])
  const ray = useMemo(() => new Raycaster(), [])
  const ndc = useMemo(() => new Vector2(), [])

  const apply = () => {
    // Keep the view inside the world the blocks can describe.
    view.current.x = Math.min(210, Math.max(-210, view.current.x))
    view.current.z = Math.min(210, Math.max(-210, view.current.z))
    const ortho = camera as OrthographicCamera
    ortho.zoom = view.current.zoom
    const { yaw, pitch } = view.current
    ortho.position.set(view.current.x + Math.sin(yaw) * Math.cos(pitch) * 83, Math.sin(pitch) * 83, view.current.z + Math.cos(yaw) * Math.cos(pitch) * 83)
    ortho.lookAt(view.current.x, 0, view.current.z)
    ortho.updateProjectionMatrix()
    ortho.updateMatrixWorld()
  }
  const ground = (clientX: number, clientY: number) => {
    const rect = gl.domElement.getBoundingClientRect()
    ndc.set((clientX - rect.left) / rect.width * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1)
    ray.setFromCamera(ndc, camera)
    return ray.ray.intersectPlane(floor, new Vector3())
  }
  const clampZoom = (zoom: number) => Math.min(90, Math.max(2.5, zoom))
  const zoomAt = (factor: number, clientX?: number, clientY?: number) => {
    const before = clientX === undefined ? null : ground(clientX, clientY!)
    view.current.zoom = clampZoom(view.current.zoom * factor)
    apply()
    const after = before && ground(clientX!, clientY!)
    if (before && after) { view.current.x += before.x - after.x; view.current.z += before.z - after.z; apply() }
  }
  const bounds = () => {
    const { map: current } = latest.current
    const minX = Math.min(current.spawn.x - 3, ...current.islands.map(({ x, rx }) => x - rx), ...current.sites.map(({ x }) => x - 1))
    const maxX = Math.max(current.spawn.x + 3, ...current.islands.map(({ x, rx }) => x + rx), ...current.sites.map(({ x }) => x + 1))
    const minZ = Math.min(current.spawn.z - 3, ...current.islands.map(({ z, rz }) => z - rz), ...current.sites.map(({ z }) => z - 1))
    const maxZ = Math.max(current.spawn.z + 3, ...current.islands.map(({ z, rz }) => z + rz), ...current.sites.map(({ z }) => z + 1))
    return { x: (minX + maxX) / 2, z: (minZ + maxZ) / 2, width: maxX - minX, depth: maxZ - minZ }
  }
  const fit = () => {
    const { x, z, width, depth } = bounds()
    const { size: box } = latest.current
    view.current = {
      x, z, yaw: 0, pitch: defaultPitch,
      zoom: clampZoom(Math.min(box.width / (width + 8), box.height / (depth + 12), 39)),
    }
    apply()
  }

  useEffect(() => {
    controls.current = {
      zoomBy: (factor) => zoomAt(factor),
      turn: (angle) => { view.current.yaw += angle; apply() },
      fit,
      center: () => ({ x: Math.max(-200, Math.min(200, Math.round(view.current.x * 2) / 2)), z: Math.max(-200, Math.min(200, Math.round(view.current.z * 2) / 2)) }),
      cover: () => {
        const source = gl.domElement
        if (!source.width || !source.height || gl.getContext().isContextLost()) return
        const image = document.createElement('canvas')
        image.width = 480
        image.height = 270
        const context = image.getContext('2d')
        if (!context) return
        const aspect = image.width / image.height
        const ratio = gl.getPixelRatio()
        const width = Math.floor(Math.min(source.width, source.height * aspect))
        const height = Math.floor(width / aspect)
        const world = bounds()
        const halfHeight = Math.max(world.width / aspect + 6, world.depth * Math.sin(defaultPitch) + 10) / 2
        const coverCamera = (camera as OrthographicCamera).clone()
        coverCamera.zoom = 1
        coverCamera.left = -halfHeight * aspect
        coverCamera.right = halfHeight * aspect
        coverCamera.top = halfHeight * 0.88
        coverCamera.bottom = -halfHeight * 1.12
        coverCamera.position.set(world.x, Math.sin(defaultPitch) * 83, world.z + Math.cos(defaultPitch) * 83)
        coverCamera.lookAt(world.x, 0, world.z)
        coverCamera.updateProjectionMatrix()
        coverCamera.updateMatrixWorld()
        context.fillStyle = latest.current.map.palette.sky
        context.fillRect(0, 0, image.width, image.height)
        const previousViewport = gl.getViewport(new Vector4())
        try {
          gl.setViewport(0, 0, width / ratio, height / ratio)
          gl.render(scene, coverCamera)
          context.drawImage(source, 0, source.height - height, width, height, 0, 0, image.width, image.height)
        } finally { gl.setViewport(previousViewport) }
        for (const quality of [0.72, 0.5, 0.32]) {
          const jpeg = image.toDataURL('image/jpeg', quality)
          if (jpeg.length <= 36000) return jpeg
        }
      },
    }
    const element = gl.domElement
    const pointers = new Map<number, { x: number; y: number }>()
    let travelled = 0
    let turning = false
    const onWheel = (event: WheelEvent) => {
      event.preventDefault()
      zoomAt(Math.exp(-event.deltaY * (event.ctrlKey ? 0.01 : 0.0016)), event.clientX, event.clientY)
    }
    const onDown = (event: PointerEvent) => {
      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY })
      travelled = 0
      turning = event.button === 2
      if (turning) element.setPointerCapture(event.pointerId)
    }
    const onMenu = (event: MouseEvent) => event.preventDefault()
    const onMove = (event: PointerEvent) => {
      const last = pointers.get(event.pointerId)
      if (!last || handleDrag.active) return
      const next = { x: event.clientX, y: event.clientY }
      if (pointers.size === 2) {
        const other = [...pointers].find(([id]) => id !== event.pointerId)![1]
        const before = Math.hypot(last.x - other.x, last.y - other.y)
        const after = Math.hypot(next.x - other.x, next.y - other.y)
        pointers.set(event.pointerId, next)
        if (before > 0 && after > 0) zoomAt(after / before, (next.x + other.x) / 2, (next.y + other.y) / 2)
        return
      }
      if (turning) {
        pointers.set(event.pointerId, next)
        element.style.cursor = 'grabbing'
        // Turn around the middle of the view, so what you look at stays in place.
        view.current.yaw -= (next.x - last.x) * 0.008
        view.current.pitch = Math.min(1.5, Math.max(0.45, view.current.pitch + (next.y - last.y) * 0.005))
        apply()
        return
      }
      travelled += Math.hypot(next.x - last.x, next.y - last.y)
      if (travelled < clickSlop) return
      if (!element.hasPointerCapture(event.pointerId)) element.setPointerCapture(event.pointerId)
      element.style.cursor = 'grabbing'
      const from = ground(last.x, last.y)
      const to = ground(next.x, next.y)
      pointers.set(event.pointerId, next)
      if (from && to) { view.current.x += from.x - to.x; view.current.z += from.z - to.z; apply() }
    }
    const onUp = (event: PointerEvent) => {
      turning = false
      handleDrag.active = false
      pointers.delete(event.pointerId)
      if (!pointers.size) element.style.cursor = ''
    }
    element.addEventListener('wheel', onWheel, { passive: false })
    element.addEventListener('pointerdown', onDown)
    element.addEventListener('pointermove', onMove)
    element.addEventListener('pointerup', onUp)
    element.addEventListener('pointercancel', onUp)
    element.addEventListener('contextmenu', onMenu)
    return () => {
      element.removeEventListener('contextmenu', onMenu)
      controls.current = null
      element.removeEventListener('wheel', onWheel)
      element.removeEventListener('pointerdown', onDown)
      element.removeEventListener('pointermove', onMove)
      element.removeEventListener('pointerup', onUp)
      element.removeEventListener('pointercancel', onUp)
    }
  }, [gl, camera, scene, controls])

  useFrame(() => {
    if (!fitted.current && size.width > 0) { fitted.current = true; fit() }
    else apply()
  })
  return null
}

/** The yellow (start) or orange (finish) ring under the selected piece. It stays the same size on screen at any zoom. */
function DragHandle({ point, end, onGrab }: { point: Point; end: boolean; onGrab: (event: ThreeEvent<PointerEvent>) => void }) {
  const ring = useRef<Group>(null)
  const hit = useRef<Mesh>(null)
  const look = useMemo(() => new Vector3(), [])
  useFrame(({ camera }) => {
    const scale = Math.max(0.6, 30 / (camera as OrthographicCamera).zoom)
    ring.current?.scale.setScalar(scale)
    // The grab area floats toward the camera along its view line, so it lands on the ring on screen but sits in front of buildings.
    camera.getWorldDirection(look).multiplyScalar(-20 / scale)
    hit.current?.position.copy(look)
  })
  const color = end ? '#e88348' : '#fff3a7'
  return (
    <Follow id={end ? '__end' : '__start'}>
      <group ref={ring} position={[point.x, 0.11, point.z]}
        onPointerOver={() => { document.body.style.cursor = 'grab' }}
        onPointerOut={() => { if (!handleDrag.active) document.body.style.cursor = '' }}>
        <mesh ref={hit} onPointerDown={onGrab}>
          <sphereGeometry args={[1, 16, 10]} />
          <meshBasicMaterial transparent opacity={0} colorWrite={false} depthWrite={false} />
        </mesh>
        <mesh rotation-x={-Math.PI / 2} position-y={0.01}>
          <ringGeometry args={[0.62, 0.86, 36]} /><meshBasicMaterial color={color} />
        </mesh>
        <mesh rotation-x={-Math.PI / 2} position-y={0.012}>
          <ringGeometry args={[0.86, 0.95, 36]} /><meshBasicMaterial color="#1b211d" />
        </mesh>
        <mesh rotation-x={-Math.PI / 2} position-y={0.015}>
          <circleGeometry args={[0.13, 18]} /><meshBasicMaterial color={color} />
        </mesh>
      </group>
    </Follow>
  )
}

function ControlHandle({ id, point, colour = '#c5ef5a', onGrab }: { id: string; point: Point; colour?: string; onGrab: (event: ThreeEvent<PointerEvent>) => void }) {
  const ring = useRef<Group>(null)
  const hit = useRef<Mesh>(null)
  const look = useMemo(() => new Vector3(), [])
  useFrame(({ camera }) => {
    const scale = Math.max(0.55, 25 / (camera as OrthographicCamera).zoom)
    ring.current?.scale.setScalar(scale)
    camera.getWorldDirection(look).multiplyScalar(-20 / scale)
    hit.current?.position.copy(look)
  })
  return (
    <Follow id={id}>
      <group ref={ring} position={[point.x, 0.13, point.z]}
        onPointerOver={() => { document.body.style.cursor = 'grab' }}
        onPointerOut={() => { if (!handleDrag.active) document.body.style.cursor = '' }}>
        <mesh ref={hit} onPointerDown={onGrab}>
          <sphereGeometry args={[0.8, 14, 8]} />
          <meshBasicMaterial transparent opacity={0} colorWrite={false} depthWrite={false} />
        </mesh>
        <mesh rotation-x={-Math.PI / 2} position-y={0.01}>
          <circleGeometry args={[0.34, 16]} /><meshBasicMaterial color={colour} side={DoubleSide} />
        </mesh>
        <mesh rotation-x={-Math.PI / 2} position-y={0.012}>
          <ringGeometry args={[0.34, 0.46, 16]} /><meshBasicMaterial color="#1b211d" />
        </mesh>
      </group>
    </Follow>
  )
}

type DragAction =
  | { kind: 'outline'; index: number; center: Point; rx: number; rz: number; profile: number[] }
  | { kind: 'path'; index: number; points: Point[] }
type Drag = { id: string; end: boolean; origin: Point; grab: Point; follow: string[]; lift: number; latest: Point; moved: boolean; x: number; y: number; action?: DragAction }

type PreviewProps = {
  map: Expedition
  look: Look
  selected: Point | null
  selectedId: string
  selectedEnd?: Point | null
  /** Pieces that travel with the selected one, like everything standing on a selected island. */
  followers: string[]
  placing: boolean
  editingIslandOutline: boolean
  controls: RefObject<PreviewControls | null>
  onPlace: (point: Point) => void
  onDragEnd: (point: Point, end: boolean, id: string) => void
  onOutlineChange: (id: string, outline: number[]) => void
  onPathChange: (id: string, points: Point[]) => void
  onSelect: (id: string) => void
}

/**
 * Everything inside the editor canvas. Pieces are dragged with window pointer events, so they keep
 * following the cursor however fast it moves, and they slide in the scene until you let go; only then
 * do the blocks change.
 */
function EditorLayer({ map, look, selected, selectedId, selectedEnd, followers, placing, editingIslandOutline, controls, onPlace, onDragEnd, onOutlineChange, onPathChange, onSelect }: PreviewProps) {
  const { camera, gl } = useThree()
  const floor = useMemo(() => new Plane(new Vector3(0, 1, 0), 0), [])
  const ray = useMemo(() => new Raycaster(), [])
  const ndc = useMemo(() => new Vector2(), [])
  const spawnMotion = useRef<Motion>({ moving: false, wave: 0 })
  const drag = useRef<Drag | null>(null)
  const pending = useRef<string[]>([])
  const latest = useRef({ onDragEnd, onOutlineChange, onPathChange })
  latest.current = { onDragEnd, onOutlineChange, onPathChange }

  const groundAt = (clientX: number, clientY: number) => {
    const rect = gl.domElement.getBoundingClientRect()
    ndc.set((clientX - rect.left) / rect.width * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1)
    ray.setFromCamera(ndc, camera)
    return ray.ray.intersectPlane(floor, new Vector3())
  }
  const offset = (ids: string[], dx: number, dz: number, lift: number) => ids.forEach((id) => movable.get(id)?.position.set(dx, lift, dz))

  // The new positions arrive with the next map, in the same frame the offsets are cleared.
  useLayoutEffect(() => {
    offset(pending.current, 0, 0, 0)
    pending.current = []
  }, [map])

  const stop = () => {
    window.removeEventListener('pointermove', move)
    window.removeEventListener('pointerup', up)
    window.removeEventListener('pointercancel', cancel)
    handleDrag.active = false
    document.body.style.cursor = ''
  }
  const move = (event: PointerEvent) => {
    const current = drag.current
    if (!current) return
    if (!current.moved && Math.hypot(event.clientX - current.x, event.clientY - current.y) < clickSlop) return
    const hit = groundAt(event.clientX, event.clientY)
    if (!hit) return
    const snap = (value: number) => Math.max(-200, Math.min(200, Math.round(value * 4) / 4))
    const target = { x: snap(hit.x + current.grab.x), z: snap(hit.z + current.grab.z) }
    if (current.action?.kind === 'outline') {
      const { center, rx, rz, index } = current.action
      const angle = index / outlineHandleCount * Math.PI * 2
      const x = (target.x - center.x) / rx
      const z = (target.z - center.z) / rz
      const radius = Math.max(0.25, Math.min(1.65, x * Math.cos(angle) + z * Math.sin(angle)))
      current.latest = { x: center.x + Math.cos(angle) * rx * radius, z: center.z + Math.sin(angle) * rz * radius }
    } else current.latest = target
    current.moved = true
    document.body.style.cursor = 'grabbing'
    offset(current.follow, current.latest.x - current.origin.x, current.latest.z - current.origin.z, current.lift)
  }
  const up = () => {
    const current = drag.current
    drag.current = null
    stop()
    if (!current) return
    const changed = current.moved && (current.latest.x !== current.origin.x || current.latest.z !== current.origin.z)
    if (!changed) { offset(current.follow, 0, 0, 0); return }
    offset(current.follow, current.latest.x - current.origin.x, current.latest.z - current.origin.z, 0)
    pending.current = current.follow
    if (current.action?.kind === 'outline') {
      const { center, rx, rz, index, profile } = current.action
      const outline = [...profile]
      outline[index] = Math.hypot((current.latest.x - center.x) / rx, (current.latest.z - center.z) / rz)
      latest.current.onOutlineChange(current.id, outline)
    } else if (current.action?.kind === 'path') {
      const points = [...current.action.points]
      points[current.action.index] = current.latest
      latest.current.onPathChange(current.id, points)
    } else latest.current.onDragEnd(current.latest, current.end, current.id)
  }
  const cancel = () => {
    const current = drag.current
    drag.current = null
    stop()
    if (current) offset(current.follow, 0, 0, 0)
  }
  useEffect(() => () => { drag.current = null; stop() }, [])

  const grab = (event: ThreeEvent<PointerEvent>, id: string, origin: Point, end: boolean, follow: string[], lift = 0, action?: DragAction) => {
    if (event.nativeEvent.button !== 0 || drag.current) return
    event.stopPropagation()
    const hit = groundAt(event.nativeEvent.clientX, event.nativeEvent.clientY)
    if (!hit) return
    offset(pending.current, 0, 0, 0)
    pending.current = []
    drag.current = { id, end, origin, grab: { x: origin.x - hit.x, z: origin.z - hit.z }, follow, lift, latest: origin, moved: false,
      x: event.nativeEvent.clientX, y: event.nativeEvent.clientY, action }
    handleDrag.active = true
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', cancel)
  }

  const selectedIsland = !placing && editingIslandOutline ? map.islands.find((island) => island.id === selectedId) : undefined
  const selectedLake = !placing ? map.sites.find((site) => site.id === selectedId && site.kind === 'lake') : undefined
  const outlineCenter = selectedIsland ?? selectedLake
  const outlineRx = selectedIsland?.rx ?? (selectedLake ? lakeWidth(selectedLake) / 2 : 0)
  const outlineRz = selectedIsland?.rz ?? (selectedLake ? lakeDepth(selectedLake) / 2 : 0)
  const outlineProfile = selectedIsland
    ? Array.from({ length: outlineHandleCount }, (_, i) => shoreline(selectedIsland, i / outlineHandleCount * Math.PI * 2))
    : selectedLake
      ? Array.from({ length: outlineHandleCount }, (_, i) => lakeShoreline(selectedLake.lakeShape ?? 'round', i / outlineHandleCount * Math.PI * 2, selectedLake.outline))
      : []
  const outlineControls = outlineCenter ? outlineProfile.map((radius, index) => {
    const angle = index / outlineHandleCount * Math.PI * 2
    return {
      id: `${selectedId}:outline:${index}`,
      index,
      profile: outlineProfile,
      center: outlineCenter,
      rx: outlineRx,
      rz: outlineRz,
      point: { x: outlineCenter.x + Math.cos(angle) * outlineRx * radius, z: outlineCenter.z + Math.sin(angle) * outlineRz * radius },
    }
  }) : []
  const selectedRoad = !placing ? map.roads?.find((line) => line.id === selectedId) : undefined
  const selectedLine = selectedRoad ?? (!placing ? map.rivers?.find((line) => line.id === selectedId) : undefined)
  const pathControls = selectedLine ? riverControlPoints(selectedLine, selectedRoad ? 0.6 : 1) : []

  return (
    <>
      <ViewControls map={map} controls={controls} />
      <Scenery map={map} found={[]} angles={{}} preview onSelect={placing ? undefined : onSelect}
        onGrab={placing ? undefined : (event, site) => {
          if (event.nativeEvent.button !== 0) return
          if (site.id !== selectedId) onSelect(site.id)
          grab(event, site.id, site, false, [site.id, '__start'], 0.35)
        }} />
      <Follow id="island">
        <group position={[map.spawn.x, standingHeight(map, map.spawn) + 0.075, map.spawn.z]} rotation-y={spawnHeading(map)}
          onPointerOver={() => { document.body.style.cursor = placing ? '' : 'grab' }} onPointerOut={() => { if (!handleDrag.active) document.body.style.cursor = '' }}
          onPointerDown={(event) => {
            if (placing || event.nativeEvent.button !== 0) return
            if (selectedId !== 'island') onSelect('island')
            grab(event, 'island', map.spawn, false, ['island', '__start'], 0.35)
          }}>
          <mesh rotation-x={-Math.PI / 2}><ringGeometry args={[0.5, 0.72, 28]} /><meshBasicMaterial color="#fff4b7" /></mesh>
          <Avatar look={look} motion={spawnMotion} gear={map.id === 'lantern-marsh' ? 'lantern' : 'none'} />
        </group>
      </Follow>
      {selected && <DragHandle point={selected} end={false}
        onGrab={(event) => grab(event, selectedId, selected, false, [...new Set([selectedId, ...followers, '__start'])])} />}
      {selectedEnd && <DragHandle point={selectedEnd} end onGrab={(event) => grab(event, selectedId, selectedEnd, true, ['__end'])} />}
      {outlineControls.map(({ id, index, profile, center, rx, rz, point }) =>
        <ControlHandle key={id} id={id} point={point}
          onGrab={(event) => grab(event, selectedId, point, false, [id], 0, { kind: 'outline', index, profile, center, rx, rz })} />)}
      {selectedLine && pathControls.map((point, index) => {
        const id = `${selectedId}:path:${index}`
        return <ControlHandle key={id} id={id} point={point} colour="#55bce8"
          onGrab={(event) => grab(event, selectedId, point, false, [id], 0, { kind: 'path', index, points: pathControls })} />
      })}
      <mesh position-y={0.022} rotation-x={-Math.PI / 2} onClick={(event) => { if (placing && event.delta < clickSlop) onPlace(event.point) }}>
        <planeGeometry args={[520, 520]} /><meshBasicMaterial visible={false} />
      </mesh>
    </>
  )
}

export function IslandPreview(props: PreviewProps) {
  return (
    <Canvas orthographic dpr={[0.8, 1.2]} camera={{ near: 0.1, far: 210 }} gl={{ stencil: true, alpha: true }}>
      <EditorLayer {...props} />
    </Canvas>
  )
}
