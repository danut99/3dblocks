import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import type { RefObject } from 'react'
import { Shape, Vector3 } from 'three'
import type { Group, Mesh, OrthographicCamera } from 'three'
import Avatar, { defaultLook } from '../world/Avatar'
import type { Look, Motion } from '../world/Avatar'
import type { Point } from '../world/terrain'
import { bridgeWidth, complete, distance, interactive, reach, shoreline } from './maps'
import type { Crossing, Expedition, Island, Site } from './maps'
import { characterLooks } from './islandProject'

export type Walker = Point & { heading: number }
export const walkKeys: Record<string, [number, number]> = {
  KeyW: [0, -1], ArrowUp: [0, -1], KeyS: [0, 1], ArrowDown: [0, 1],
  KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0],
}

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
  ground: (p: Point) => boolean
  onArrive: (site: Site | null) => void
  onWalk: (target: Point) => void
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

function CrossingMesh({ bridge, open, cloud }: { bridge: Crossing; open: boolean; cloud: boolean }) {
  const { from, to } = bridge
  const length = distance(from, to)
  const count = Math.ceil(length / 0.5)
  const wood = cloud ? '#cfab83' : '#806253'
  return (
    <group position={[from.x, 0, from.z]} rotation-y={Math.atan2(to.x - from.x, to.z - from.z)}>
      {Array.from({ length: count }, (_, i) => (open || i < 2 || i >= count - 2) &&
        <Box key={i} at={[0, -0.07, length * (i + 0.5) / count]} size={[bridgeWidth, 0.17, length / count - 0.035]}
          color={i % 3 === 0 ? (cloud ? '#ecce9f' : '#ab8464') : wood} />)}
      {[-1, 1].map((side) => (
        <group key={side} position-x={side * (bridgeWidth / 2 - 0.11)}>
          {[0.25, length - 0.25].map((z) => <Box key={z} at={[0, 0.35, z]} size={[0.17, 0.95, 0.17]} color={wood} />)}
          {open && <Box at={[0, 0.66, length / 2]} size={[0.07, 0.08, length - 0.5]} color={cloud ? '#faf3d6' : '#a49372'} />}
        </group>
      ))}
      {!open && <Box at={[0, 0.43, 0.63]} size={[bridgeWidth, 0.18, 0.14]} color="#eaac75" />}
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

function Tree({ at, cloud }: { at: XYZ; cloud: boolean }) {
  return (
    <group position={at}>
      <mesh position-y={0.82} rotation-z={0.17}>
        <cylinderGeometry args={[0.12, 0.26, 1.75, 6]} /><meshStandardMaterial color={cloud ? '#a77478' : '#635751'} />
      </mesh>
      <Ball at={[-0.26, 1.84, 0]} size={cloud ? [0.98, 0.84, 0.91] : [1.32, 0.82, 0.83]} color={cloud ? '#df9bb9' : '#3f716c'} />
      <Ball at={[0.53, 1.42, 0.07]} size={cloud ? [0.78, 0.64, 0.74] : [0.72, 0.95, 0.69]} color={cloud ? '#f5bcce' : '#588777'} />
      <Ball at={[-0.9, 1.36, 0.23]} size={[0.53, 0.68, 0.49]} color={cloud ? '#f2cece' : '#6a957b'} />
    </group>
  )
}

function Landscape({ map, found, preview }: Pick<Props, 'map' | 'found'> & { preview?: boolean }) {
  const { palette } = map
  const cloud = map.id === 'cloudgarden'
  const shapes = useMemo(() => map.islands.map(terrainShape), [map])
  return (
    <>
      <mesh position-y={cloud ? -9 : -0.53} rotation-x={-Math.PI / 2}>
        <planeGeometry args={[220, 220]} /><meshStandardMaterial color={cloud ? '#c1abdf' : '#2c5366'} roughness={0.86} />
      </mesh>
      {Array.from({ length: 28 }, (_, i) => {
        const x = Math.sin(i * 5.71) * (15 + i * 0.7)
        const z = Math.cos(i * 2.92) * (13 + i * 1.3)
        return cloud
          ? <group key={i} position={[x, -5 - (i % 3), z]}>
              <Ball at={[0, 0, 0]} size={[3.2 + i % 4, 1.15, 2.4 + i % 3]} color={i % 3 ? '#f5dcf2' : '#ead7f5'} />
              <Ball at={[1.3, 0.5, 0.2]} size={[2.8, 1.15, 2.2]} color="#f9e3ea" />
            </group>
          : <mesh key={i} position={[x, -0.51, z]} rotation-x={-Math.PI / 2} scale={[1 + i % 4, 0.38 + i % 2, 1]}>
              <ringGeometry args={[0.94, 1, 24]} /><meshBasicMaterial color="#699d9e" transparent opacity={0.37} depthWrite={false} />
            </mesh>
      })}
      {map.islands.map(({ x, z, rx, rz }, i) => (
        <group key={i} position={[x, 0, z]}>
          <mesh position-y={cloud ? -2.35 : -0.55} rotation-x={-Math.PI / 2}>
            <extrudeGeometry args={[shapes[i], { depth: cloud ? 2.2 : 0.45, bevelEnabled: false }]} />
            <meshStandardMaterial color={palette.stone} flatShading roughness={1} />
          </mesh>
          <mesh position-y={-0.15} rotation-x={-Math.PI / 2}>
            <extrudeGeometry args={[shapes[i], { depth: 0.15, bevelEnabled: false }]} /><meshStandardMaterial color={palette.edge} />
          </mesh>
          <mesh position-y={0.004} rotation-x={-Math.PI / 2}>
            <shapeGeometry args={[shapes[i]]} /><meshStandardMaterial color={palette.ground} />
          </mesh>
          {Array.from({ length: 12 }, (_, j) => {
            const a = j * Math.PI / 6 + i * 0.19
            const edge = shoreline(map.islands[i], a) * 0.84
            const sx = Math.cos(a) * rx * edge
            const sz = Math.sin(a) * rz * edge
            const nearCrossing = map.crossings.some(({ from, to }) => distance({ x: x + sx, z: z + sz }, from) < 3 || distance({ x: x + sx, z: z + sz }, to) < 3)
            if (nearCrossing) return null
            if (j % 5 === 0 && !map.sites.some((site) => distance({ x: x + sx, z: z + sz }, site) < 3)) {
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
              size={[0.43 + j * 0.06, 0.04, 0.32]} color={palette.trail} />)
          }))}
        </group>
      ))}
      {map.crossings.map((bridge, i) => distance(bridge.from, bridge.to) > 0.1 &&
        <CrossingMesh key={i} bridge={bridge} open={preview || complete(bridge.requires, found)} cloud={cloud} />)}
    </>
  )
}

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

function Landmark({ site, lit, angle, accent, cloud }: { site: Site; lit: boolean; angle: number; accent: string; cloud: boolean }) {
  const marker = useRef<Mesh>(null)
  useFrame(({ clock }) => { if (marker.current) marker.current.position.y = 0.65 + Math.sin(clock.elapsedTime * 2.2) * 0.13 })
  return (
    <group position={[site.x, 0, site.z]}>
      {site.kind === 'keeper' && <Avatar look={site.character ? characterLooks[site.character].look : { ...defaultLook,
        color: cloud ? '#ad85dc' : '#efa774', hat: cloud ? 'sprout' : 'beanie' }} motion={keeperMotion} />}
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
      {site.kind === 'tree' && <Tree at={[0, 0, 0]} cloud={cloud} />}
      {site.kind === 'rocks' && <>
        <Ball at={[-0.31, 0.25, 0]} size={[0.64, 0.48, 0.53]} color={cloud ? '#a498ba' : '#507986'} />
        <Ball at={[0.42, 0.14, 0.25]} size={[0.34, 0.29, 0.34]} color={cloud ? '#cbc2d8' : '#6d8d85'} />
      </>}
      {site.kind === 'flowers' && [
        [-0.38, 0, '#f0a3b1'], [0.17, 0.32, '#ffc58f'], [0.41, -0.26, '#ffec9d'], [-0.28, -0.39, '#d4a9ef'],
      ].map(([x, z, color]) => <group key={color} position={[Number(x), 0, Number(z)]}>
        <Box at={[0, 0.21, 0]} size={[0.07, 0.42, 0.07]} color="#52784b" />
        <Ball at={[0, 0.45, 0]} size={[0.25, 0.16, 0.25]} color={String(color)} />
      </group>)}
      {site.kind === 'sign' && <>
        <Box at={[0, 0.47, 0]} size={[0.12, 0.94, 0.12]} color="#8c6358" />
        <Box at={[0, 1.03, 0]} size={[1.11, 0.48, 0.16]} color="#e2b27d" />
        <Box at={[0.04, 1.04, 0.085]} size={[0.55, 0.045, 0.025]} color="#765955" />
      </>}
      {site.kind === 'switch' && <>
        <Box at={[0, 0.12, 0]} size={[0.85, 0.23, 0.82]} color="#8c7d91" />
        <group rotation-z={lit ? -0.63 : 0.63}>
          <Box at={[0, 0.48, 0]} size={[0.13, 0.72, 0.13]} color="#786770" />
          <Lamp color={accent} height={0.88} lit={lit} size={0.19} />
        </group>
      </>}
    </group>
  )
}

const keeperMotion = { current: { moving: false, wave: 0 } }

function WalkAndCamera({ map, look, walker, waypoints, keys, pins, paused, ground, onArrive, found }: Props) {
  const avatar = useRef<Group>(null)
  const ring = useRef<Mesh>(null)
  const motion = useRef<Motion>({ moving: false, wave: 0 })
  const last = useRef<Site | null>(null)
  const center = useMemo(() => new Vector3(map.spawn.x, 0, map.spawn.z), [map])
  const projected = useMemo(() => new Vector3(), [])
  const { camera, size } = useThree()
  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.06)
    const pos = walker.current
    let x = 0
    let z = 0
    if (!paused) for (const code of keys.current) { x += walkKeys[code][0]; z += walkKeys[code][1] }
    if (x || z) waypoints.current = []
    else if (!paused) {
      const step = waypoints.current[0]
      if (step) {
        if (distance(pos, step) < 0.23) waypoints.current.shift()
        else { x = step.x - pos.x; z = step.z - pos.z }
      }
    }
    const length = Math.hypot(x, z)
    motion.current.moving = length > 0
    if (length) {
      const speed = Math.min(7.3 * dt / length, waypoints.current.length ? 1 : Infinity)
      const next = { x: pos.x + x * speed, z: pos.z + z * speed }
      if (ground(next)) Object.assign(pos, next)
      else if (ground({ x: next.x, z: pos.z })) pos.x = next.x
      else if (ground({ x: pos.x, z: next.z })) pos.z = next.z
      else waypoints.current = []
      const angle = Math.atan2(x, z)
      pos.heading += Math.atan2(Math.sin(angle - pos.heading), Math.cos(angle - pos.heading)) * (1 - Math.exp(-13 * dt))
    }
    if (avatar.current) {
      avatar.current.position.set(pos.x, 0, pos.z)
      avatar.current.rotation.y = pos.heading
    }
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
    camera.position.set(center.x, narrow ? 18 : 15, center.z + (narrow ? 18 : 16))
    camera.lookAt(center.x, 0, center.z - (narrow ? 2.1 : 3.2))
    camera.updateMatrixWorld()

    let near: Site | null = null
    for (const site of map.sites) {
      if (!interactive(site)) continue
      const dist = distance(pos, site)
      if (dist < reach && (!near || dist < distance(pos, near))) near = site
      const pin = pins.current.get(site.id)
      if (!pin) continue
      const height = site.kind === 'beacon' ? 4.35 : site.kind === 'greenhouse' || site.kind === 'vane' ? 3.5 : site.kind === 'lantern' ? 2.5 : 1.85
      projected.set(site.x, height, site.z).project(camera)
      const sx = (projected.x / 2 + 0.5) * size.width
      const sy = (0.5 - projected.y / 2) * size.height
      const visible = !paused && dist < (site.kind === 'secret' && !found.includes(site.id) ? 4.2 : 13)
        && sx > 55 && sx < size.width - 55 && sy > 115 && sy < size.height - 65
      pin.style.visibility = visible ? 'visible' : 'hidden'
      pin.style.transform = 'translate(' + sx + 'px, ' + sy + 'px) translate(-50%, -50%)'
      pin.style.zIndex = String(Math.round(100 - dist))
    }
    if (last.current !== near) { last.current = near; onArrive(near) }
  })
  return (
    <>
      <group ref={avatar}><Avatar look={look} motion={motion} gear={map.id === 'lantern-marsh' ? 'lantern' : 'none'} /></group>
      <mesh ref={ring} visible={false} rotation-x={-Math.PI / 2}><ringGeometry args={[0.31, 0.46, 28]} /><meshBasicMaterial color={map.accent} side={2} /></mesh>
    </>
  )
}

function Scenery({ map, found, angles, preview }: Pick<Props, 'map' | 'found' | 'angles'> & { preview?: boolean }) {
  const { palette } = map
  const cloud = map.id === 'cloudgarden'
  const particles = useMemo(() => Float32Array.from(Array.from({ length: 90 }, (_, i) => [
    Math.sin(i * 5.81) * (8 + (i % 13)), 0.7 + i % 7 * 0.51, Math.cos(i * 4.18) * (8 + i % 16),
  ]).flat()), [])
  return (
    <>
      <color attach="background" args={[palette.sky]} />
      {!preview && <fog attach="fog" args={[palette.fog, cloud ? 30 : 21, cloud ? 66 : 53]} />}
      <ambientLight intensity={cloud ? 1.28 : 0.9} />
      <hemisphereLight args={[palette.light, palette.stone, 1.15]} />
      <directionalLight position={[-10, 18, 8]} intensity={cloud ? 1.8 : 1.25} color={palette.light} />
      <Landscape map={map} found={found} preview={preview} />
      {map.sites.map((site) => <Landmark key={site.id} site={site} lit={found.includes(site.id)} angle={angles[site.id] ?? (found.includes(site.id) ? (site.choices?.answer ?? 0) * 0.95 - 0.7 : 0)} accent={map.accent} cloud={cloud} />)}
      <points><bufferGeometry><bufferAttribute attach="attributes-position" args={[particles, 3]} /></bufferGeometry>
        <pointsMaterial color={cloud ? '#fff1d2' : '#e5f69b'} size={0.13} opacity={0.8} transparent depthWrite={false} />
      </points>
    </>
  )
}

export default function ExpeditionScene(props: Props) {
  const { map, found, angles, paused, onWalk } = props
  return (
    <Canvas dpr={[0.8, 1.4]} camera={{ fov: 47, near: 0.1, far: 180 }} gl={{ antialias: true }}
      fallback={<div className="expedition-webgl">This island needs a browser with WebGL enabled.</div>}>
      <Scenery map={map} found={found} angles={angles} />
      <mesh rotation-x={-Math.PI / 2} position-y={0.022} onClick={(event) => {
        if (!paused && event.delta < 7) onWalk({ x: event.point.x, z: event.point.z })
      }}><planeGeometry args={[160, 160]} /><meshBasicMaterial visible={false} /></mesh>
      <WalkAndCamera {...props} />
    </Canvas>
  )
}

function PreviewCamera({ map }: { map: Expedition }) {
  const { camera, size } = useThree()
  const { x, z, width, depth } = useMemo(() => {
    const minX = Math.min(map.spawn.x - 3, ...map.islands.map(({ x, rx }) => x - rx), ...map.sites.map(({ x }) => x - 1))
    const maxX = Math.max(map.spawn.x + 3, ...map.islands.map(({ x, rx }) => x + rx), ...map.sites.map(({ x }) => x + 1))
    const minZ = Math.min(map.spawn.z - 3, ...map.islands.map(({ z, rz }) => z - rz), ...map.sites.map(({ z }) => z - 1))
    const maxZ = Math.max(map.spawn.z + 3, ...map.islands.map(({ z, rz }) => z + rz), ...map.sites.map(({ z }) => z + 1))
    return { x: (minX + maxX) / 2, z: (minZ + maxZ) / 2, width: maxX - minX + 10, depth: maxZ - minZ + 10 }
  }, [map])
  useFrame(() => {
    const ortho = camera as OrthographicCamera
    ortho.zoom = Math.max(0.1, Math.min(size.width / width, size.height / depth, 39))
    ortho.position.set(x, 70, z + 45)
    ortho.lookAt(x, 0, z)
    ortho.updateProjectionMatrix()
    ortho.updateMatrixWorld()
  })
  return null
}

export function IslandPreview({ map, selected, placing, onPlace }: {
  map: Expedition; selected: Point | null; placing: boolean; onPlace: (point: Point) => void
}) {
  return (
    <Canvas orthographic dpr={[0.8, 1.2]} camera={{ near: 0.1, far: 210 }}>
      <PreviewCamera map={map} />
      <Scenery map={map} found={[]} angles={{}} preview />
      <mesh position={[map.spawn.x, 0.075, map.spawn.z]} rotation-x={-Math.PI / 2}>
        <circleGeometry args={[0.42, 24]} /><meshBasicMaterial color="#fff4b7" />
      </mesh>
      {selected && <mesh position={[selected.x, 0.085, selected.z]} rotation-x={-Math.PI / 2}>
        <ringGeometry args={[0.76, 0.93, 30]} /><meshBasicMaterial color="#fff3a7" />
      </mesh>}
      <mesh position-y={0.022} rotation-x={-Math.PI / 2} onClick={(event) => { if (placing && event.delta < 7) onPlace(event.point) }}>
        <planeGeometry args={[160, 160]} /><meshBasicMaterial visible={false} />
      </mesh>
    </Canvas>
  )
}
