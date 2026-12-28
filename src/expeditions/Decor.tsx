import { useContext, useMemo, useRef } from 'react'
import { batchBoxes } from '../world/StaticBoxes'
import type { ReactNode } from 'react'
import { useFrame } from '@react-three/fiber'
import { BufferGeometry, CatmullRomCurve3, Color, CylinderGeometry, DoubleSide, Float32BufferAttribute, IcosahedronGeometry, Object3D, Quaternion, Shape, SphereGeometry, TubeGeometry, Vector2, Vector3 } from 'three'
import type { Group, Mesh } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import type { Site } from './maps'
import { hammockPivot, hammockSway, pontoonSize } from './maps'

/* Low-poly outdoor pieces for the Atelier: trees, plants, fences, furniture, lights, boats and small buildings. */

type XYZ = [number, number, number]
const shade = (colour: string, amount: number) => new Color(colour).offsetHSL(0, 0, amount).getStyle()
const wood = '#a8774c'
const darkWood = '#7a5133'
const ink = '#1b211d'

export function Box({ at, size, color, rotation }: { at: XYZ; size: XYZ; color: string; rotation?: XYZ }) {
  if (useContext(batchBoxes)) return <group position={at} scale={size} rotation={rotation} userData={{ boxColor: color }} />
  return <mesh position={at} rotation={rotation}><boxGeometry args={size} /><meshStandardMaterial color={color} roughness={0.85} /></mesh>
}
export function Ball({ at, size, color, detail = 0 }: { at: XYZ; size: XYZ; color: string; detail?: number }) {
  return <mesh position={at} scale={size}><icosahedronGeometry args={[1, detail]} /><meshStandardMaterial color={color} flatShading /></mesh>
}
export function Rod({ at, length, radius = 0.06, color, rotation }: { at: XYZ; length: number; radius?: number; color: string; rotation?: XYZ }) {
  return <mesh position={at} rotation={rotation}><cylinderGeometry args={[radius, radius, length, 6]} /><meshStandardMaterial color={color} /></mesh>
}
export function Glow({ at, size, color = '#ffd77a' }: { at: XYZ; size: number; color?: string }) {
  return <mesh position={at}><sphereGeometry args={[size, 10, 8]} /><meshStandardMaterial color="#fff3c4" emissive={color} emissiveIntensity={1.1} /></mesh>
}
/** A pitched roof: a triangular prism along x. */
function Roof({ at, width, depth, height, color }: { at: XYZ; width: number; depth: number; height: number; color: string }) {
  return (
    <mesh position={at} rotation={[0, 0, Math.PI / 2]} scale={[height / 0.5, 1, depth / 0.866]}>
      <cylinderGeometry args={[0.5, 0.5, width, 3]} /><meshStandardMaterial color={color} flatShading />
    </mesh>
  )
}

/* ---------- Trees ---------- */

function Pine({ colour }: { colour?: string }) {
  const greens = colour ? [shade(colour, -0.08), colour, shade(colour, 0.08)] : ['#2f7d5b', '#3b8f68', '#4ea377']
  return (
    <group>
      <Rod at={[0, 0.5, 0]} length={1} radius={0.14} color="#7a5133" />
      {[0, 1, 2].map((k) => (
        <mesh key={k} position-y={1.25 + k * 0.78} rotation-y={k}>
          <coneGeometry args={[1.25 - k * 0.32, 1.35, 7]} /><meshStandardMaterial color={greens[k]} flatShading />
        </mesh>
      ))}
    </group>
  )
}

/** The trunk, fronds and coconuts are static and share one coloured mesh. */
function buildPalmGeometry() {
  const parts: BufferGeometry[] = []
  const frond = new Object3D()
  function add(part: BufferGeometry, hex: string) {
    const color = new Color(hex)
    const count = part.getAttribute('position').count
    const colors = new Float32BufferAttribute(count * 3, 3)
    for (let i = 0; i < count; i++) colors.setXYZ(i, color.r, color.g, color.b)
    part.setAttribute('color', colors)
    if (!part.index) part.setIndex(Array.from({ length: count }, (_, i) => i))
    parts.push(part)
  }
  for (let i = 0; i < 6; i++) {
    const trunk = new CylinderGeometry(0.13 - i * 0.008, 0.16 - i * 0.008, 0.52, 7)
    trunk.rotateZ(-i * 0.05).translate(i * i * 0.012, 0.28 + i * 0.5, 0)
    add(trunk, i % 2 ? '#b08654' : '#9b7447')
  }
  for (let i = 0; i < 7; i++) {
    const angle = i / 7 * Math.PI * 2
    frond.position.set(0.42 + Math.cos(angle) * 0.75, 2.97, Math.sin(angle) * 0.75)
    frond.rotation.set(0, -angle, -0.42)
    frond.scale.set(1.05, 0.07, 0.3)
    frond.updateMatrix()
    add(new SphereGeometry(1, 8, 4).applyMatrix4(frond.matrix), i % 2 ? '#4fa84a' : '#62bb55')
  }
  for (const angle of [0, 2.1, 4.2]) {
    add(new IcosahedronGeometry(0.13, 0).translate(0.42 + Math.cos(angle) * 0.18, 2.95, Math.sin(angle) * 0.18), '#7a5133')
  }
  const geometry = mergeGeometries(parts)
  parts.forEach((part) => part.dispose())
  return geometry
}

let palmGeometry: BufferGeometry | undefined
export function Palm() {
  palmGeometry ??= buildPalmGeometry()
  return <mesh geometry={palmGeometry}><meshStandardMaterial vertexColors flatShading /></mesh>
}

function Willow({ colour }: { colour?: string }) {
  const green = colour ?? '#7fb35a'
  const strands = useMemo(() => Array.from({ length: 16 }, (_, i) => {
    const a = (i / 16) * Math.PI * 2 + (i % 3) * 0.2
    const r = 1.05 + (i % 2) * 0.25
    return { x: Math.cos(a) * r, z: Math.sin(a) * r, h: 1.3 + (i % 3) * 0.35 }
  }), [])
  return (
    <group>
      <mesh position-y={0.9} rotation-z={0.1}><cylinderGeometry args={[0.14, 0.24, 1.8, 7]} /><meshStandardMaterial color="#6b5544" flatShading /></mesh>
      <Ball at={[0, 2.2, 0]} size={[1.35, 0.75, 1.35]} color={shade(green, -0.04)} />
      {strands.map(({ x, z, h }, i) => (
        <mesh key={i} position={[x, 2.25 - h / 2, z]}>
          <cylinderGeometry args={[0.1, 0.05, h, 5]} /><meshStandardMaterial color={i % 2 ? green : shade(green, 0.07)} flatShading />
        </mesh>
      ))}
    </group>
  )
}

function Cherry({ colour }: { colour?: string }) {
  const pink = colour ?? '#f7a8c4'
  return (
    <group>
      <mesh position-y={0.8} rotation-z={-0.12}><cylinderGeometry args={[0.11, 0.2, 1.6, 6]} /><meshStandardMaterial color="#5b3f3a" /></mesh>
      <Rod at={[0.35, 1.55, 0]} length={0.9} radius={0.06} color="#5b3f3a" rotation={[0, 0, -0.9]} />
      <Ball at={[0, 2, 0]} size={[1.1, 0.8, 1]} color={pink} />
      <Ball at={[0.75, 1.75, 0.2]} size={[0.68, 0.58, 0.65]} color={shade(pink, 0.06)} />
      <Ball at={[-0.7, 1.7, -0.15]} size={[0.6, 0.55, 0.6]} color={shade(pink, -0.05)} />
      {Array.from({ length: 9 }, (_, i) => (
        <mesh key={i} position={[Math.cos(i * 2.3) * (0.6 + i * 0.12), 0.03, Math.sin(i * 2.3) * (0.6 + i * 0.12)]} rotation-x={-Math.PI / 2}>
          <circleGeometry args={[0.07, 5]} /><meshBasicMaterial color={shade(pink, 0.08)} side={DoubleSide} />
        </mesh>
      ))}
    </group>
  )
}

/* ---------- Plants ---------- */

function Bush({ colour, bloom }: { colour?: string; bloom?: string }) {
  const green = bloom ? '#4f9a4a' : colour ?? '#4f9a4a'
  const dots = useMemo(() => Array.from({ length: 12 }, (_, i) => {
    const a = i * 2.4
    return { x: Math.cos(a) * (0.35 + (i % 3) * 0.2), y: 0.35 + (i % 4) * 0.13, z: Math.sin(a) * (0.3 + (i % 3) * 0.18) }
  }), [])
  return (
    <group>
      <Ball at={[0, 0.42, 0]} size={[0.65, 0.5, 0.6]} color={green} />
      <Ball at={[0.5, 0.3, 0.12]} size={[0.42, 0.36, 0.42]} color={shade(green, 0.06)} />
      <Ball at={[-0.45, 0.28, -0.1]} size={[0.4, 0.34, 0.4]} color={shade(green, -0.05)} />
      {bloom && dots.map(({ x, y, z }, i) => <Ball key={i} at={[x, y + 0.18, z]} size={[0.09, 0.09, 0.09]} color={i % 3 ? bloom : '#fff7d6'} />)}
    </group>
  )
}

function Lilies() {
  return (
    <group>
      {[[0, 0, 0.42], [0.8, 0.4, 0.3], [-0.6, 0.6, 0.34], [0.3, -0.7, 0.28], [-0.9, -0.3, 0.24]].map(([x, z, s], i) => (
        <group key={i} position={[x, 0.05, z]}>
          <mesh rotation-x={-Math.PI / 2}><circleGeometry args={[s, 10, 0.3, Math.PI * 1.8]} /><meshStandardMaterial color="#4fa84a" side={DoubleSide} /></mesh>
          {i % 2 === 0 && <Ball at={[0, 0.07, 0]} size={[0.1, 0.07, 0.1]} color={i ? '#fff7d6' : '#ffb3c7'} />}
        </group>
      ))}
      {Array.from({ length: 9 }, (_, i) => {
        const x = 1.2 + Math.cos(i * 1.7) * 0.35
        const z = -0.9 + Math.sin(i * 1.7) * 0.35
        const h = 0.9 + (i % 3) * 0.25
        return <group key={i} position={[x, 0, z]} rotation-z={(i % 3 - 1) * 0.08}>
          <Rod at={[0, h / 2, 0]} length={h} radius={0.025} color="#6f9a4a" />
          {i % 2 === 0 && <mesh position-y={h - 0.05}><capsuleGeometry args={[0.05, 0.18, 2, 6]} /><meshStandardMaterial color="#7a4f2e" /></mesh>}
        </group>
      })}
    </group>
  )
}

/* ---------- Boundaries ---------- */

function Fence() {
  return (
    <group>
      {[-1.5, -0.75, 0, 0.75, 1.5].map((x) => <group key={x} position-x={x}>
        <Box at={[0, 0.5, 0]} size={[0.14, 1, 0.14]} color={wood} />
        <mesh position-y={1.04} rotation-y={Math.PI / 4}><coneGeometry args={[0.1, 0.12, 4]} /><meshStandardMaterial color={wood} /></mesh>
      </group>)}
      {[0.35, 0.75].map((y) => <Box key={y} at={[0, y, 0.08]} size={[3.1, 0.1, 0.05]} color={shade(wood, 0.06)} />)}
    </group>
  )
}

function StoneWall() {
  const stones = useMemo(() => [0, 1, 2].flatMap((row) => Array.from({ length: 5 - (row % 2) }, (_, i) => ({
    x: -1.25 + i * 0.62 + (row % 2) * 0.31, y: 0.16 + row * 0.27, k: row * 5 + i,
  }))), [])
  return (
    <group>
      {stones.map(({ x, y, k }) => <Box key={k} at={[x, y, 0]} size={[0.58, 0.25, 0.55]} color={['#a5ab9b', '#bdb9a6', '#9a9e92'][k % 3]} />)}
      <Box at={[0, 0.86, 0]} size={[3.15, 0.1, 0.62]} color="#c9c3ad" />
    </group>
  )
}

function GardenGate() {
  return (
    <group>
      {[-1, 1].map((side) => <group key={side} position-x={side * 0.9}>
        <Box at={[0, 0.75, 0]} size={[0.22, 1.5, 0.22]} color="#f4efe0" />
        <Ball at={[0, 1.6, 0]} size={[0.14, 0.14, 0.14]} color="#f4efe0" />
        <Box at={[-side * 0.42, 0.6, 0.05]} size={[0.76, 0.08, 0.05]} color={wood} />
        <Box at={[-side * 0.42, 0.95, 0.05]} size={[0.76, 0.08, 0.05]} color={wood} />
        {[0.15, 0.4, 0.65].map((d) => <Box key={d} at={[-side * d, 0.78, 0.05]} size={[0.08, 0.7, 0.05]} color={wood} />)}
      </group>)}
      <mesh position-y={1.55}><torusGeometry args={[0.9, 0.07, 6, 18, Math.PI]} /><meshStandardMaterial color="#f4efe0" /></mesh>
      {Array.from({ length: 7 }, (_, i) => {
        const a = (i / 6) * Math.PI
        return <Ball key={i} at={[Math.cos(a) * 0.9, 1.55 + Math.sin(a) * 0.9, 0.06]} size={[0.13, 0.13, 0.13]} color={i % 2 ? '#ff8fb0' : '#4f9a4a'} />
      })}
    </group>
  )
}

function Posts() {
  return (
    <group>
      {[-1.2, 0, 1.2].map((x) => <group key={x} position-x={x}>
        <mesh position-y={0.4}><cylinderGeometry args={[0.1, 0.12, 0.8, 8]} /><meshStandardMaterial color={darkWood} /></mesh>
        <mesh position-y={0.82}><sphereGeometry args={[0.11, 8, 6, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshStandardMaterial color={darkWood} /></mesh>
      </group>)}
      {[-0.6, 0.6].map((x) => <mesh key={x} position={[x, 0.66, 0]} rotation-z={Math.PI / 2}>
        <torusGeometry args={[0.6, 0.025, 4, 12, Math.PI]} /><meshStandardMaterial color="#d9c89a" />
      </mesh>)}
    </group>
  )
}

/* ---------- Relax ---------- */

/** A striped sling that sags along its length and curls up at the sides, with a trim tube along each edge. */
const hammockBed = (() => {
  const [nu, nv, half, wide] = [28, 14, 1.1, 0.56]
  const stripes = ['#4fb3e3', '#fff4dc', '#e86a5a', '#f2b632', '#e86a5a', '#fff4dc', '#4fb3e3'].map((hex) => new Color(hex))
  const positions: number[] = []
  const colors: number[] = []
  const index: number[] = []
  // Heights are relative to the swing pivot between the posts.
  const point = (u: number, v: number) => new Vector3(u * half, -0.65 + 0.45 * u * u + 0.3 * v * v * (1 - 0.6 * u * u), v * wide * (1 - 0.12 * u * u))
  for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
    const u = i / nu * 2 - 1
    const v = j / nv * 2 - 1
    const { x, y, z } = point(u, v)
    positions.push(x, y, z)
    const stripe = stripes[Math.min(stripes.length - 1, Math.floor((v + 1) / 2 * stripes.length))]
    colors.push(stripe.r, stripe.g, stripe.b)
  }
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
    const a = i * (nv + 1) + j
    index.push(a, a + nv + 1, a + 1, a + 1, a + nv + 1, a + nv + 2)
  }
  const sling = new BufferGeometry()
  sling.setAttribute('position', new Float32BufferAttribute(positions, 3))
  sling.setAttribute('color', new Float32BufferAttribute(colors, 3))
  sling.setIndex(index)
  sling.computeVertexNormals()
  const edge = (side: number) => new TubeGeometry(new CatmullRomCurve3(Array.from({ length: 13 }, (_, k) => point(k / 6 - 1, side))), 32, 0.025, 6)
  return { sling, edges: [edge(-1), edge(1)], end: (side: number, across: number) => point(side, across) }
})()

/** A thin rope stretched between two points. */
function Rope({ from, to }: { from: Vector3; to: Vector3 }) {
  const { position, quaternion, length } = useMemo(() => {
    const direction = to.clone().sub(from)
    return { position: from.clone().add(to).multiplyScalar(0.5), length: direction.length(),
      quaternion: new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), direction.normalize()) }
  }, [from, to])
  return <mesh position={position} quaternion={quaternion}><cylinderGeometry args={[0.014, 0.014, length, 5]} /><meshStandardMaterial color="#e9dcc0" roughness={1} /></mesh>
}

const hammockRings = [-1, 1].map((side) => new Vector3(side * 1.42, 0, 0))
const hammockRopes = [-1, 1].flatMap((side) => [-1, -0.5, 0, 0.5, 1].map((across) => ({ from: hammockBed.end(side, across), to: hammockRings[(side + 1) / 2] })))

function Hammock() {
  const bed = useRef<Group>(null)
  useFrame(({ clock }) => { if (bed.current) bed.current.rotation.x = hammockSway(clock.elapsedTime) })
  return (
    <group>
      {[-1, 1].map((side) => <group key={side} position-x={side * 1.58}>
        <mesh position-y={0.06}><cylinderGeometry args={[0.17, 0.2, 0.12, 10]} /><meshStandardMaterial color="#cfc8b8" roughness={0.9} /></mesh>
        <mesh position-y={0.72}><cylinderGeometry args={[0.065, 0.085, 1.32, 10]} /><meshStandardMaterial color={wood} roughness={0.8} /></mesh>
        <mesh position-y={1.4}><sphereGeometry args={[0.09, 12, 8]} /><meshStandardMaterial color={darkWood} roughness={0.8} /></mesh>
        <mesh position={[-side * 0.1, hammockPivot, 0]} rotation-z={Math.PI / 2}><cylinderGeometry args={[0.03, 0.03, 0.12, 6]} /><meshStandardMaterial color={darkWood} /></mesh>
      </group>)}
      <group ref={bed} position-y={hammockPivot}>
        <mesh geometry={hammockBed.sling} castShadow receiveShadow><meshStandardMaterial vertexColors side={DoubleSide} roughness={0.95} /></mesh>
        {hammockBed.edges.map((edge, i) => <mesh key={i} geometry={edge}><meshStandardMaterial color="#fffaf0" roughness={0.9} /></mesh>)}
        {[-1, 1].map((side) => {
          const bar = hammockBed.end(side, 0)
          return <mesh key={side} position={[bar.x, bar.y + 0.04, 0]} rotation-x={Math.PI / 2}>
            <cylinderGeometry args={[0.03, 0.03, 1.12, 8]} /><meshStandardMaterial color={darkWood} roughness={0.8} />
          </mesh>
        })}
        {hammockRopes.map(({ from, to }, i) => <Rope key={i} from={from} to={to} />)}
        {hammockRings.map((ring, i) => <mesh key={i} position={ring} rotation-y={Math.PI / 2}>
          <torusGeometry args={[0.05, 0.014, 6, 14]} /><meshStandardMaterial color="#b9b4aa" metalness={0.6} roughness={0.35} />
        </mesh>)}
        {/* The explorer lies with their head towards +x. */}
        <mesh position={[0.58, -0.45, 0]} rotation-z={0.3} scale={[0.17, 0.08, 0.3]}><sphereGeometry args={[1, 14, 10]} /><meshStandardMaterial color="#fffaf0" roughness={1} /></mesh>
      </group>
    </group>
  )
}

function TreeSwing() {
  const seat = useRef<Group>(null)
  useFrame(({ clock }) => { if (seat.current) seat.current.rotation.x = Math.sin(clock.elapsedTime * 1.6) * 0.25 })
  return (
    <group>
      <mesh position={[-1, 1.3, 0]} rotation-z={0.05}><cylinderGeometry args={[0.18, 0.3, 2.6, 7]} /><meshStandardMaterial color="#6b5544" flatShading /></mesh>
      <Rod at={[0, 2.35, 0]} length={2.2} radius={0.1} color="#6b5544" rotation={[0, 0, Math.PI / 2 - 0.08]} />
      <Ball at={[-1, 2.9, 0]} size={[1.3, 0.85, 1.15]} color="#5fae5a" />
      <Ball at={[0.4, 2.75, 0.2]} size={[0.95, 0.7, 0.85]} color="#79c06a" />
      <group ref={seat} position={[0.35, 2.3, 0]}>
        {[-0.25, 0.25].map((x) => <Rod key={x} at={[x, -0.85, 0]} length={1.7} radius={0.018} color="#d9c89a" />)}
        <Box at={[0, -1.7, 0]} size={[0.7, 0.07, 0.3]} color={wood} />
      </group>
    </group>
  )
}

export function Parasol({ color = '#ff6f61', stripes = true }: { color?: string; stripes?: boolean }) {
  return (
    <group>
      <Rod at={[0, 1.1, 0]} length={2.2} radius={0.04} color="#f4efe0" />
      <mesh position-y={2.15}><coneGeometry args={[1.3, 0.55, 8, 1, true]} /><meshStandardMaterial color={color} side={DoubleSide} flatShading /></mesh>
      {stripes && Array.from({ length: 4 }, (_, i) => (
        <mesh key={i} position-y={2.151} rotation-y={(i / 4) * Math.PI * 2}>
          <coneGeometry args={[1.31, 0.55, 8, 1, true, 0, Math.PI / 4]} /><meshStandardMaterial color="#fff7d6" side={DoubleSide} flatShading />
        </mesh>
      ))}
      <mesh position-y={0.06}><cylinderGeometry args={[0.28, 0.32, 0.12, 10]} /><meshStandardMaterial color="#d9d2bd" /></mesh>
    </group>
  )
}

export function Lounger({ color = '#4fb3e3' }: { color?: string }) {
  return (
    <group>
      <Box at={[0, 0.3, 0.2]} size={[0.7, 0.08, 1.4]} color="#f4efe0" />
      <Box at={[0, 0.36, 0.2]} size={[0.62, 0.06, 1.3]} color={color} />
      <group position={[0, 0.3, -0.5]} rotation-x={-0.7}>
        <Box at={[0, 0, -0.35]} size={[0.7, 0.08, 0.75]} color="#f4efe0" />
        <Box at={[0, 0.06, -0.35]} size={[0.62, 0.06, 0.68]} color={color} />
      </group>
      {[[-0.3, 0.75], [0.3, 0.75], [-0.3, -0.45], [0.3, -0.45]].map(([x, z]) => <Box key={`${x}${z}`} at={[x, 0.13, z]} size={[0.06, 0.26, 0.06]} color="#d9d2bd" />)}
    </group>
  )
}

function Table() {
  return (
    <group>
      <Box at={[0, 0.72, 0]} size={[1.5, 0.08, 0.9]} color={wood} />
      {[[-0.62, -0.35], [0.62, -0.35], [-0.62, 0.35], [0.62, 0.35]].map(([x, z]) => <Box key={`${x}${z}`} at={[x, 0.36, z]} size={[0.08, 0.72, 0.08]} color={darkWood} />)}
      <mesh position={[0.3, 0.84, 0.1]}><cylinderGeometry args={[0.07, 0.06, 0.16, 10]} /><meshStandardMaterial color="#fff" /></mesh>
      <mesh position={[-0.35, 0.79, -0.1]}><cylinderGeometry args={[0.2, 0.2, 0.03, 14]} /><meshStandardMaterial color="#f4efe0" /></mesh>
    </group>
  )
}

function Stool() {
  return (
    <group>
      <mesh position-y={0.5}><cylinderGeometry args={[0.24, 0.24, 0.08, 12]} /><meshStandardMaterial color="#e2554f" /></mesh>
      {[0, 2.1, 4.2].map((a) => <Rod key={a} at={[Math.cos(a) * 0.15, 0.24, Math.sin(a) * 0.15]} length={0.5} radius={0.03} color={darkWood}
        rotation={[Math.sin(a) * 0.15, 0, -Math.cos(a) * 0.15]} />)}
    </group>
  )
}

/** A soft bean bag: a squashed blob with a raised back and a dent to sit in. */
function BeanBag({ colour = '#4fc3f7' }: { colour?: string }) {
  const fabric = <meshStandardMaterial color={colour} roughness={0.95} />
  return (
    <group>
      <mesh position-y={0.36} scale={[0.62, 0.38, 0.62]}><sphereGeometry args={[1, 18, 12]} />{fabric}</mesh>
      <mesh position={[0, 0.68, -0.22]} rotation-x={-0.35} scale={[0.54, 0.46, 0.32]}><sphereGeometry args={[1, 18, 12]} />{fabric}</mesh>
      {[-1, 1].map((side) => <mesh key={side} position={[side * 0.38, 0.56, 0.02]} rotation-z={side * 0.3} scale={[0.2, 0.24, 0.42]}>
        <sphereGeometry args={[1, 12, 10]} />{fabric}
      </mesh>)}
      <mesh position={[0, 0.6, 0.1]} scale={[0.3, 0.08, 0.3]}><sphereGeometry args={[1, 14, 8]} /><meshStandardMaterial color={shade(colour, -0.06)} roughness={0.95} /></mesh>
    </group>
  )
}

const stone = '#f1f3f5'
const water = '#6ec6e8'
const lathe = (points: [number, number][]) => points.map(([x, y]) => new Vector2(x, y))
const lowerBasin = lathe([[0, 0], [1.75, 0], [1.82, 0.12], [1.78, 0.52], [1.56, 0.56], [1.5, 0.28], [0, 0.28]])
const upperBasin = lathe([[0, -0.22], [0.32, -0.22], [1.02, 0.02], [1.06, 0.2], [0.92, 0.22], [0.86, 0.08], [0, 0.08]])
const pedestal = lathe([[0, 0], [0.5, 0], [0.5, 0.12], [0.3, 0.22], [0.26, 0.9], [0.36, 1.0], [0, 1.0]])
const topCup = lathe([[0, 0], [0.12, 0], [0.38, 0.22], [0.4, 0.3], [0.32, 0.3], [0, 0.18]])

/** A two-tier park fountain with a bubbling spout and water spilling into the pool. */
function Fountain() {
  const jet = useRef<Mesh>(null)
  const ripples = useRef<Group>(null)
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    if (jet.current) jet.current.scale.y = 1 + Math.sin(t * 6) * 0.12
    ripples.current?.children.forEach((ring, i) => {
      const k = (t * 0.4 + i / 3) % 1
      ring.scale.setScalar(0.4 + k * 1.1)
      ;((ring as Mesh).material as { opacity: number }).opacity = 0.55 * (1 - k)
    })
  })
  return (
    <group>
      <mesh><latheGeometry args={[lowerBasin, 12]} /><meshStandardMaterial color={stone} flatShading side={DoubleSide} /></mesh>
      <mesh position-y={0.44} rotation-x={-Math.PI / 2}><circleGeometry args={[1.54, 24]} /><meshStandardMaterial color={water} roughness={0.15} /></mesh>
      <group ref={ripples} position-y={0.45}>
        {[0, 1, 2].map((i) => <mesh key={i} rotation-x={-Math.PI / 2}><ringGeometry args={[0.9, 0.97, 28]} /><meshBasicMaterial color="#ffffff" transparent opacity={0.4} /></mesh>)}
      </group>
      <mesh position-y={0.28}><latheGeometry args={[pedestal, 10]} /><meshStandardMaterial color={stone} flatShading /></mesh>
      <group position-y={1.5}>
        <mesh><latheGeometry args={[upperBasin, 12]} /><meshStandardMaterial color={stone} flatShading side={DoubleSide} /></mesh>
        <mesh position-y={0.17} rotation-x={-Math.PI / 2}><circleGeometry args={[0.88, 20]} /><meshStandardMaterial color={water} roughness={0.15} /></mesh>
        <mesh position-y={-0.52}><cylinderGeometry args={[1.03, 1.12, 1.08, 20, 1, true]} /><meshStandardMaterial color="#bfe9f7" transparent opacity={0.35} side={DoubleSide} depthWrite={false} /></mesh>
        <mesh position-y={0.4}><cylinderGeometry args={[0.13, 0.17, 0.5, 8]} /><meshStandardMaterial color={stone} flatShading /></mesh>
        <mesh position-y={0.62}><latheGeometry args={[topCup, 10]} /><meshStandardMaterial color={stone} flatShading side={DoubleSide} /></mesh>
        <mesh ref={jet} position-y={0.92}><coneGeometry args={[0.07, 0.45, 8]} /><meshStandardMaterial color="#d8f3fc" transparent opacity={0.8} /></mesh>
        <mesh position-y={0.52}><cylinderGeometry args={[0.38, 0.42, 0.7, 16, 1, true]} /><meshStandardMaterial color="#bfe9f7" transparent opacity={0.3} side={DoubleSide} depthWrite={false} /></mesh>
      </group>
    </group>
  )
}

/* ---------- Light ---------- */

function LampPost() {
  return (
    <group>
      <mesh position-y={0.08}><cylinderGeometry args={[0.18, 0.22, 0.16, 8]} /><meshStandardMaterial color="#2c3a52" /></mesh>
      <Rod at={[0, 1.2, 0]} length={2.3} radius={0.055} color="#2c3a52" />
      <Box at={[0, 2.42, 0]} size={[0.36, 0.06, 0.36]} color="#2c3a52" />
      <Glow at={[0, 2.25, 0]} size={0.17} />
      <mesh position-y={2.55}><coneGeometry args={[0.27, 0.22, 4]} /><meshStandardMaterial color="#2c3a52" /></mesh>
    </group>
  )
}

function GroundLamp() {
  return (
    <group>
      <Box at={[0, 0.05, 0]} size={[0.36, 0.1, 0.36]} color={ink} />
      {[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, z]) => <Box key={`${x}${z}`} at={[x * 0.15, 0.27, z * 0.15]} size={[0.04, 0.36, 0.04]} color={ink} />)}
      <Glow at={[0, 0.27, 0]} size={0.12} />
      <mesh position-y={0.5}><coneGeometry args={[0.26, 0.16, 4]} /><meshStandardMaterial color={ink} /></mesh>
    </group>
  )
}

function Flame({ at, scale = 1 }: { at: XYZ; scale?: number }) {
  const flame = useRef<Mesh>(null)
  useFrame(({ clock }) => {
    if (!flame.current) return
    const t = clock.elapsedTime * 9 + at[0] * 5
    flame.current.scale.set(scale * (1 + Math.sin(t) * 0.08), scale * (1 + Math.sin(t * 1.3) * 0.18), scale * (1 + Math.cos(t) * 0.08))
  })
  return (
    <group position={at}>
      <mesh ref={flame} position-y={0.2 * scale}>
        <coneGeometry args={[0.16, 0.45, 7]} /><meshBasicMaterial color="#ffb43a" toneMapped={false} />
      </mesh>
      <mesh position-y={0.14 * scale} scale={scale}><coneGeometry args={[0.09, 0.26, 6]} /><meshBasicMaterial color="#fff3b0" toneMapped={false} /></mesh>
    </group>
  )
}

function Campfire() {
  return (
    <group>
      {Array.from({ length: 9 }, (_, i) => {
        const a = (i / 9) * Math.PI * 2
        return <Ball key={i} at={[Math.cos(a) * 0.55, 0.1, Math.sin(a) * 0.55]} size={[0.17, 0.13, 0.15]} color={i % 2 ? '#9a9e92' : '#bdb9a6'} />
      })}
      {[0, 1.05, 2.1].map((a) => <Rod key={a} at={[0, 0.12, 0]} length={0.85} radius={0.07} color={darkWood} rotation={[Math.PI / 2 - 0.25, a, 0]} />)}
      <Flame at={[0, 0.12, 0]} scale={1.6} />
      <pointLight position-y={0.7} color="#ffb43a" intensity={6} distance={5} />
    </group>
  )
}

function Torch() {
  return (
    <group>
      <mesh position-y={0.7}><cylinderGeometry args={[0.04, 0.06, 1.4, 6]} /><meshStandardMaterial color={darkWood} /></mesh>
      <mesh position-y={1.42}><cylinderGeometry args={[0.11, 0.07, 0.16, 8]} /><meshStandardMaterial color="#3b3f4a" /></mesh>
      <Flame at={[0, 1.48, 0]} />
    </group>
  )
}

/* ---------- On water ---------- */

/** Boats rock gently where they are moored. */
function Bob({ children, speed = 1.4 }: { children: ReactNode; speed?: number }) {
  const boat = useRef<Group>(null)
  useFrame(({ clock }) => {
    if (!boat.current) return
    const t = clock.elapsedTime * speed
    boat.current.position.y = Math.sin(t) * 0.04
    boat.current.rotation.z = Math.sin(t * 0.8) * 0.05
  })
  return <group ref={boat}>{children}</group>
}

function Pontoon() {
  const { w, d } = pontoonSize
  const planks = Math.round(d / 0.36)
  return (
    <group>
      {Array.from({ length: planks }, (_, i) => (
        <Box key={i} at={[0, 0.16, -d / 2 + (i + 0.5) * d / planks]} size={[w, 0.08, d / planks - 0.04]} color={i % 3 ? wood : shade(wood, 0.05)} />
      ))}
      {[-1, 1].flatMap((x) => [-1, 0, 1].map((z) => <mesh key={`${x}${z}`} position={[x * (w / 2 - 0.08), 0.05, z * (d / 2 - 0.15)]}>
        <cylinderGeometry args={[0.08, 0.08, 0.6, 6]} /><meshStandardMaterial color={darkWood} />
      </mesh>))}
      <mesh position={[w / 2 - 0.15, 0.32, d / 2 - 0.25]} rotation-x={Math.PI / 2}><torusGeometry args={[0.12, 0.04, 6, 12]} /><meshStandardMaterial color="#ff6f61" /></mesh>
    </group>
  )
}

function Hull({ length, width, color, rim = '#f4efe0' }: { length: number; width: number; color: string; rim?: string }) {
  return (
    <group>
      <mesh position-y={0.34} scale={[width / 2, 0.36, length / 2]}>
        <sphereGeometry args={[1, 12, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2]} /><meshStandardMaterial color={color} side={DoubleSide} flatShading />
      </mesh>
      <mesh position-y={0.2} rotation-x={-Math.PI / 2} scale={[width / 2 * 0.8, length / 2 * 0.8, 1]}>
        <circleGeometry args={[1, 14]} /><meshStandardMaterial color={shade(color, -0.12)} />
      </mesh>
      <mesh position-y={0.34} rotation-x={-Math.PI / 2} scale={[width / 2, length / 2, 1]}>
        <ringGeometry args={[0.88, 1, 18]} /><meshStandardMaterial color={rim} side={DoubleSide} />
      </mesh>
    </group>
  )
}

function Rowboat() {
  return (
    <Bob>
      <Hull length={2.4} width={1.1} color="#e2554f" />
      <Box at={[0, 0.3, 0.25]} size={[0.95, 0.06, 0.28]} color={wood} />
      {[-1, 1].map((side) => <group key={side} position={[side * 0.55, 0.38, 0.2]} rotation={[0, side * 0.35, side * -0.35]}>
        <Rod at={[side * 0.45, 0, 0]} length={1.1} radius={0.025} color={wood} rotation={[0, 0, Math.PI / 2]} />
        <Box at={[side * 0.98, 0, 0]} size={[0.22, 0.03, 0.12]} color={wood} />
      </group>)}
    </Bob>
  )
}

function Canoe() {
  return (
    <Bob speed={1.7}>
      <Hull length={3} width={0.7} color="#f2b632" rim="#7a5133" />
      <group position={[0.42, 0.42, -0.3]} rotation={[0.2, 0.3, -0.5]}>
        <Rod at={[0, 0, 0]} length={1.2} radius={0.025} color={wood} />
        <Box at={[0, -0.62, 0]} size={[0.14, 0.32, 0.03]} color={wood} />
      </group>
    </Bob>
  )
}

function Sailboat() {
  const sail = useMemo(() => {
    const shape = new Shape()
    shape.moveTo(0, 0)
    shape.lineTo(0, 2.2)
    shape.lineTo(1.25, 0)
    shape.closePath()
    return shape
  }, [])
  return (
    <Bob speed={1.1}>
      <Hull length={2.8} width={1.2} color="#f4efe0" rim="#4f8ff0" />
      <Rod at={[0, 1.6, 0.2]} length={2.6} radius={0.04} color={darkWood} />
      <Rod at={[0, 0.55, -0.35]} length={1.2} radius={0.03} color={darkWood} rotation={[Math.PI / 2, 0, 0]} />
      <mesh position={[0.02, 0.6, 0.15]} rotation-y={-Math.PI / 2}>
        <shapeGeometry args={[sail]} /><meshStandardMaterial color="#fffaf0" side={DoubleSide} />
      </mesh>
      <mesh position={[0, 2.95, 0.2]}><boxGeometry args={[0.02, 0.18, 0.3]} /><meshStandardMaterial color="#e2554f" /></mesh>
    </Bob>
  )
}

/* ---------- Buildings ---------- */

function Shed() {
  return (
    <group>
      <Box at={[0, 0.08, 0]} size={[2.8, 0.16, 2.3]} color="#c9b98f" />
      <Box at={[0, 0.9, 0]} size={[2.4, 1.5, 1.9]} color="#b5835a" />
      {Array.from({ length: 6 }, (_, i) => <Box key={i} at={[-1 + i * 0.4, 0.9, 0.96]} size={[0.03, 1.48, 0.02]} color={darkWood} />)}
      <Roof at={[0, 1.95, 0]} width={2.7} depth={2.3} height={0.75} color="#4d7a5a" />
      <Box at={[0.35, 0.72, 0.97]} size={[0.8, 1.2, 0.05]} color="#6b4a33" />
      <Box at={[-0.65, 1.05, 0.97]} size={[0.5, 0.42, 0.05]} color="#9fd8ff" />
      <Ball at={[0.62, 0.72, 1.01]} size={[0.04, 0.04, 0.04]} color="#f2b632" />
      <group position={[-1.6, 0, 0.6]}>
        <Rod at={[0, 0.55, 0]} length={1.1} radius={0.025} color={darkWood} rotation={[0.25, 0, 0]} />
        <Box at={[0, 0.06, 0.15]} size={[0.25, 0.12, 0.05]} color="#9a9e92" />
      </group>
    </group>
  )
}

function Boathouse() {
  const plank = '#4f7fa3'
  const trim = '#f4efe0'
  const roof = '#d9534a'
  const gable = useMemo(() => {
    const shape = new Shape()
    shape.moveTo(-2.02, 0)
    shape.lineTo(2.02, 0)
    shape.lineTo(0, 1.3)
    shape.closePath()
    return shape
  }, [])
  const pitch = Math.atan2(1.3, 2)
  return (
    <group>
      {/* The water slip running out through the big front door */}
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.04, 0.3]}><planeGeometry args={[1.8, 5.2]} /><meshStandardMaterial color="#4fa6dc" roughness={0.08} emissive="#1f6fa8" emissiveIntensity={0.15} /></mesh>
      {[-1, 1].map((x) => <group key={x}>
        <Box at={[x * 1.45, 0.2, -0.3]} size={[1.1, 0.4, 3.7]} color="#9a9e92" />
        <Box at={[x * 1.38, 0.45, -0.3]} size={[0.95, 0.1, 3.6]} color={wood} />
      </group>)}
      {/* Plank walls with white corner trim */}
      <Box at={[0, 1.5, -2.08]} size={[4, 2.2, 0.14]} color={plank} />
      {[-1, 1].map((x) => <group key={x}>
        <Box at={[x * 1.93, 1.5, -0.3]} size={[0.14, 2.2, 3.7]} color={plank} />
        {Array.from({ length: 9 }, (_, i) => <Box key={i} at={[x * 2.01, 1.5, -1.95 + i * 0.41]} size={[0.02, 2.18, 0.04]} color={shade(plank, -0.08)} />)}
        <Box at={[x * 1.58, 1.5, 1.5]} size={[0.72, 2.2, 0.14]} color={plank} />
        {[-2.08, 1.5].map((z) => <Box key={z} at={[x * 1.96, 1.5, z]} size={[0.18, 2.24, 0.18]} color={trim} />)}
        <Box at={[x * 1.17, 1.45, 1.59]} size={[0.12, 2.1, 0.06]} color={trim} />
      </group>)}
      <Box at={[0, 2.42, 1.5]} size={[4, 0.36, 0.14]} color={plank} />
      <Box at={[0, 2.26, 1.59]} size={[2.46, 0.1, 0.06]} color={trim} />
      {[1.5, -2.08].map((z) => <mesh key={z} position={[0, 2.6, z]}><shapeGeometry args={[gable]} /><meshStandardMaterial color={plank} side={DoubleSide} /></mesh>)}
      {/* Round window in the front gable */}
      <mesh position={[0, 3.05, 1.53]}><torusGeometry args={[0.28, 0.06, 6, 16]} /><meshStandardMaterial color={trim} /></mesh>
      <mesh position={[0, 3.05, 1.52]}><circleGeometry args={[0.26, 16]} /><meshStandardMaterial color="#9fd8ff" emissive="#9fd8ff" emissiveIntensity={0.2} /></mesh>
      {/* Gabled roof with rows of shingles and a ridge cap */}
      {[-1, 1].map((side) => (
        <group key={side} position={[side * 1.02, 3.27, -0.3]} rotation-z={-side * pitch}>
          <Box at={[0, 0, 0]} size={[2.62, 0.12, 4.3]} color={roof} />
          {[-0.85, -0.3, 0.25, 0.8].map((x) => <Box key={x} at={[x, 0.08, 0]} size={[0.08, 0.05, 4.3]} color={shade(roof, -0.1)} />)}
        </group>
      ))}
      <Box at={[0, 3.93, -0.3]} size={[0.26, 0.16, 4.4]} color={shade(roof, -0.15)} />
      {/* A fish weathervane on the ridge */}
      <group position={[0, 3.95, 1.1]}>
        <Rod at={[0, 0.3, 0]} length={0.6} radius={0.025} color={ink} />
        <group position-y={0.62}>
          <mesh scale={[0.1, 0.1, 0.26]}><sphereGeometry args={[1, 10, 6]} /><meshStandardMaterial color="#f2b632" metalness={0.5} roughness={0.35} /></mesh>
          <mesh position-z={-0.3} rotation-x={-Math.PI / 2}><coneGeometry args={[0.1, 0.14, 4]} /><meshStandardMaterial color="#f2b632" metalness={0.5} roughness={0.35} /></mesh>
        </group>
      </group>
      {/* Side window with a box of flowers */}
      <group position={[2.02, 1.65, -0.5]}>
        <Box at={[0, 0, 0]} size={[0.05, 0.66, 0.9]} color={trim} />
        <Box at={[0.02, 0, 0]} size={[0.03, 0.52, 0.76]} color="#9fd8ff" />
        <Box at={[0.04, 0, 0]} size={[0.02, 0.52, 0.04]} color={trim} />
        <Box at={[0.14, -0.42, 0]} size={[0.22, 0.18, 0.96]} color={wood} />
        {Array.from({ length: 6 }, (_, i) => <Ball key={i} at={[0.16, -0.28, -0.38 + i * 0.15]} size={[0.07, 0.07, 0.07]} color={['#ff8fb0', '#ffd84d', '#fff7d6'][i % 3]} />)}
      </group>
      {/* Lantern by the door, lifebuoy on the wall */}
      <Box at={[-1.55, 1.95, 1.6]} size={[0.16, 0.24, 0.16]} color={ink} />
      <Glow at={[-1.55, 1.95, 1.6]} size={0.07} />
      <mesh position={[1.58, 1.5, 1.6]}><torusGeometry args={[0.24, 0.08, 8, 16]} /><meshStandardMaterial color="#ff6f61" /></mesh>
      {[0, 1, 2, 3].map((i) => <mesh key={i} position={[1.58, 1.5, 1.61]} rotation-z={i * Math.PI / 2 + Math.PI / 4}>
        <torusGeometry args={[0.24, 0.085, 8, 4, Math.PI / 6]} /><meshStandardMaterial color="#fffaf0" />
      </mesh>)}
      {/* A jetty out over the water, with a bollard and a coil of rope */}
      {Array.from({ length: 7 }, (_, i) => <Box key={i} at={[1.38, 0.47, 1.85 + i * 0.3]} size={[0.95, 0.07, 0.26]} color={i % 2 ? wood : shade(wood, 0.05)} />)}
      {[1.85, 3.65].map((z) => [0.95, 1.81].map((x) => <Rod key={x + '' + z} at={[x, 0.3, z]} length={0.7} radius={0.07} color={darkWood} />))}
      <mesh position={[1.7, 0.62, 3.5]}><cylinderGeometry args={[0.1, 0.12, 0.26, 8]} /><meshStandardMaterial color={ink} /></mesh>
      <mesh position={[1.15, 0.55, 2.9]} rotation-x={-Math.PI / 2}><torusGeometry args={[0.16, 0.05, 6, 14]} /><meshStandardMaterial color="#d9c89a" /></mesh>
      {/* Oars leaning by the door */}
      {[-0.08, 0.08].map((x) => <group key={x} position={[-2.15 + x, 0, 1.2]} rotation-z={-0.18}>
        <Rod at={[0, 0.9, 0]} length={1.8} radius={0.025} color={wood} />
        <Box at={[0, 0.18, 0]} size={[0.14, 0.36, 0.03]} color={wood} />
      </group>)}
      <group position={[0, -0.05, -0.3]} scale={0.78}><Rowboat /></group>
    </group>
  )
}

/** Every decor kind the Atelier can place, keyed by its site kind. */
export const decorModels: Partial<Record<Site['kind'], (props: { colour?: string }) => ReactNode>> = {
  pine: Pine, palm: Palm, willow: Willow, cherry: Cherry,
  bush: ({ colour }) => <Bush colour={colour} />, flowerbush: ({ colour }) => <Bush bloom={colour ?? '#ff8fb0'} />, lilies: Lilies,
  fence: Fence, wall: StoneWall, gardengate: GardenGate, posts: Posts,
  hammock: Hammock, swing: TreeSwing, parasol: () => <Parasol />, lounger: () => <Lounger />, table: Table, stool: Stool,
  beanbag: ({ colour }) => <BeanBag colour={colour} />, fountain: Fountain,
  lamppost: LampPost, groundlamp: GroundLamp, campfire: Campfire, torch: Torch,
  pontoon: Pontoon, rowboat: Rowboat, canoe: Canoe, sailboat: Sailboat,
  shed: Shed, boathouse: Boathouse,
}
