import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode, RefObject } from 'react'
import { BufferGeometry, Color, DoubleSide, Float32BufferAttribute, MathUtils, Object3D, PCFShadowMap, Vector3 } from 'three'
import type { Group, InstancedMesh, Mesh, PerspectiveCamera } from 'three'
import { ObjectModel, Rock, Tree } from '../models'
import Avatar from '../world/Avatar'
import { characterLooks } from '../expeditions/islandProject'
import type { ChallengeGuide } from './bridgeChallenge'
import type { Look, Motion } from '../world/Avatar'
import { GRID, key, laserOn } from './levels'
import type { Cell, Heading, Pose, WorldId } from './levels'
import { isArenaWorld } from './themes'
import type { Theme } from './themes'

export const TILE = 2
const R = 12.2
export const tileToWorld = (x: number, y: number, size = GRID) => {
  const half = (size - 1) / 2
  return { x: (x - half) * TILE, z: (y - half) * TILE }
}
const headingAngle = (heading: Heading) => [Math.PI, Math.PI / 2, 0, -Math.PI / 2][heading]
const ink = '#1b211d'

/** What the explorer should be doing; `stamp` changes every time a new action starts. */
export type Actor = Pose & {
  action: 'idle' | 'move' | 'jump' | 'slide' | 'turn' | 'bump' | 'wait'
  stamp: number; duration: number; cheer: boolean; scan: number
}
export type Orbit = { yaw: number; pitch: number; zoom: number }

function random(seed: number) {
  let state = seed
  return () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0
    return state / 4294967296
  }
}

function Box({ at, size, color, emissive = 0, rotation }: { at: [number, number, number]; size: [number, number, number]; color: string; emissive?: number; rotation?: [number, number, number] }) {
  return (
    <mesh position={at} rotation={rotation} castShadow receiveShadow>
      <boxGeometry args={size} />
      <meshStandardMaterial color={color} roughness={0.7} emissive={emissive ? color : '#000000'} emissiveIntensity={emissive} />
    </mesh>
  )
}

/* ---------- Shared little models ---------- */

function Palm({ scale = 1, rotation = 0 }: { scale?: number; rotation?: number }) {
  return (
    <group scale={scale} rotation-y={rotation}>
      {[0, 1, 2, 3].map((i) => (
        <mesh key={i} position={[i * 0.06, 0.35 + i * 0.62, 0]} rotation-z={-0.08} castShadow>
          <cylinderGeometry args={[0.16 - i * 0.02, 0.19 - i * 0.02, 0.62, 7]} /><meshStandardMaterial color={i % 2 ? '#b08654' : '#9a7346'} flatShading />
        </mesh>
      ))}
      {Array.from({ length: 6 }, (_, i) => {
        const a = (i / 6) * Math.PI * 2
        return (
          <mesh key={i} position={[0.25 + Math.cos(a) * 0.55, 2.6, Math.sin(a) * 0.55]} rotation={[0, -a, -0.5]} scale={[1, 0.08, 0.32]} castShadow>
            <sphereGeometry args={[1, 8, 4]} /><meshStandardMaterial color={i % 2 ? '#4fa84a' : '#62bb55'} flatShading />
          </mesh>
        )
      })}
      <mesh position={[0.3, 2.4, 0.1]}><sphereGeometry args={[0.13, 8, 6]} /><meshStandardMaterial color="#7a5133" /></mesh>
    </group>
  )
}

function Pine({ scale = 1, snowy = false, dark = false }: { scale?: number; snowy?: boolean; dark?: boolean }) {
  const greens = dark ? ['#1f4a37', '#275a43', '#2f6a4f'] : ['#2f7d5b', '#3b8f68', '#4ea377']
  return (
    <group scale={scale}>
      <mesh position-y={0.4} castShadow><cylinderGeometry args={[0.12, 0.16, 0.8, 6]} /><meshStandardMaterial color="#6b4a30" /></mesh>
      {[0, 1, 2].map((k) => (
        <group key={k} position-y={1 + k * 0.62}>
          <mesh castShadow><coneGeometry args={[1 - k * 0.25, 1.1, 8]} /><meshStandardMaterial color={greens[k]} flatShading /></mesh>
          {snowy && <mesh position-y={0.32}><coneGeometry args={[0.6 - k * 0.15, 0.48, 8]} /><meshStandardMaterial color="#ffffff" flatShading /></mesh>}
        </group>
      ))}
    </group>
  )
}

function Snowman({ scale = 1 }: { scale?: number }) {
  return (
    <group scale={scale}>
      <mesh position-y={0.45} castShadow><sphereGeometry args={[0.5, 16, 12]} /><meshStandardMaterial color="#ffffff" /></mesh>
      <mesh position-y={1.1} castShadow><sphereGeometry args={[0.36, 16, 12]} /><meshStandardMaterial color="#ffffff" /></mesh>
      <mesh position-y={1.6} castShadow><sphereGeometry args={[0.26, 16, 12]} /><meshStandardMaterial color="#ffffff" /></mesh>
      <mesh position={[0, 1.6, 0.27]} rotation-x={Math.PI / 2}><coneGeometry args={[0.05, 0.24, 8]} /><meshStandardMaterial color="#ff8a2a" /></mesh>
      {[-0.08, 0.08].map((x) => <mesh key={x} position={[x, 1.68, 0.22]}><sphereGeometry args={[0.03, 6, 6]} /><meshStandardMaterial color={ink} /></mesh>)}
      <mesh position-y={1.9}><cylinderGeometry args={[0.2, 0.2, 0.3, 14]} /><meshStandardMaterial color={ink} /></mesh>
      <mesh position-y={1.32} rotation-x={Math.PI / 2}><torusGeometry args={[0.3, 0.06, 6, 16]} /><meshStandardMaterial color="#e2554f" /></mesh>
    </group>
  )
}

function Mushroom({ scale = 1, color = '#ff5d73' }: { scale?: number; color?: string }) {
  return (
    <group scale={scale}>
      <mesh position-y={0.45} castShadow><cylinderGeometry args={[0.18, 0.24, 0.9, 10]} /><meshStandardMaterial color="#f4ead2" emissive="#f4ead2" emissiveIntensity={0.15} /></mesh>
      <mesh position-y={0.95} castShadow><sphereGeometry args={[0.62, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.55} /></mesh>
      {[0, 1, 2, 3].map((i) => {
        const a = i * 1.7
        return <mesh key={i} position={[Math.cos(a) * 0.35, 1.25, Math.sin(a) * 0.35]}><sphereGeometry args={[0.08, 8, 6]} /><meshStandardMaterial color="#ffffff" emissive="#ffffff" emissiveIntensity={0.6} /></mesh>
      })}
    </group>
  )
}

/* ---------- Island and per-world scenery ---------- */

const ring = (count: number, radius: number, seed: number) => {
  const next = random(seed)
  return Array.from({ length: count }, (_, i) => {
    const a = (i / count) * Math.PI * 2 + next() * 0.2
    const r = radius + (next() - 0.5) * 0.8
    return { x: Math.cos(a) * r, z: Math.sin(a) * r, a, s: 0.8 + next() * 0.4, v: Math.floor(next() * 3) }
  })
}

function Decor({ world }: { world: WorldId }) {
  const spots = useMemo(() => ring(16, R - 1.3, world.length * 7), [world])
  switch (world) {
    case 'beach': return (
      <>
        {spots.map((p, i) => i % 3 === 0
          ? <group key={i} position={[p.x, 0, p.z]} rotation-y={p.a}>
              <mesh position-y={1.1}><cylinderGeometry args={[0.04, 0.04, 2.2, 6]} /><meshStandardMaterial color="#fbf6e9" /></mesh>
              <mesh position-y={2.15} castShadow><coneGeometry args={[1.1, 0.5, 8, 1, true]} /><meshStandardMaterial color={i % 2 ? '#ff6f61' : '#22a6b3'} side={DoubleSide} /></mesh>
            </group>
          : <group key={i} position={[p.x, 0, p.z]}><Palm scale={0.55 * p.s} rotation={p.a} /></group>)}
        {ring(10, R - 0.4, 3).map((p, i) => (
          <mesh key={`s${i}`} position={[p.x, 0.05, p.z]} rotation={[-Math.PI / 2, 0, p.a]}><circleGeometry args={[0.22, 5]} /><meshStandardMaterial color={i % 2 ? '#ff8a5b' : '#f2b632'} /></mesh>
        ))}
      </>
    )
    case 'lab': return (
      <>
        {spots.map((p, i) => i % 4 === 0
          ? <group key={i} position={[p.x, 0, p.z]} rotation-y={-p.a - Math.PI / 2} scale={0.55}><ObjectModel kind="robot" /></group>
          : i % 4 === 1
            ? <group key={i} position={[p.x, 0, p.z]}>
                <mesh position-y={0.9} castShadow><cylinderGeometry args={[0.55, 0.55, 1.8, 16]} /><meshStandardMaterial color="#d6dcea" metalness={0.3} roughness={0.35} /></mesh>
                <mesh position-y={1.2}><cylinderGeometry args={[0.57, 0.57, 0.3, 16]} /><meshStandardMaterial color="#8a6cf0" emissive="#8a6cf0" emissiveIntensity={0.4} /></mesh>
              </group>
            : <group key={i} position={[p.x, 0, p.z]} rotation-y={-p.a + Math.PI / 2}>
                <Box at={[0, 0.6, 0]} size={[1.2, 1.2, 0.5]} color="#3b3f5c" />
                <Box at={[0, 0.75, 0.26]} size={[0.9, 0.5, 0.02]} color={i % 2 ? '#4fd1a5' : '#7fb6ff'} emissive={0.9} />
              </group>)}
        <mesh position-y={0.06} rotation-x={-Math.PI / 2}><ringGeometry args={[R - 0.6, R - 0.35, 64]} /><meshStandardMaterial color="#8a6cf0" emissive="#8a6cf0" emissiveIntensity={0.5} /></mesh>
      </>
    )
    case 'night': return (
      <>
        {spots.map((p, i) => <group key={i} position={[p.x, 0, p.z]}>{i % 3 === 0 ? <Mushroom scale={0.55} color={i % 2 ? '#7fd3ff' : '#ff5d73'} /> : <Pine scale={0.7 * p.s} dark />}</group>)}
        <mesh position={[-30, 26, -50]}><sphereGeometry args={[4, 24, 18]} /><meshBasicMaterial color="#fff6d6" fog={false} /></mesh>
        <Fireflies />
      </>
    )
    case 'farm': return (
      <>
        {Array.from({ length: 40 }, (_, i) => {
          const a = (i / 40) * Math.PI * 2
          return <Box key={i} at={[Math.cos(a) * (R - 0.5), 0.45, Math.sin(a) * (R - 0.5)]} size={[0.14, 0.9, 0.14]} color="#fbf6e9" />
        })}
        <group position={[-8.4, 0, -7.6]} rotation-y={0.75}>
          <Box at={[0, 1.2, 0]} size={[3, 2.4, 2.4]} color="#c0392b" />
          <mesh position-y={2.9} rotation-z={Math.PI / 4} castShadow><boxGeometry args={[2.3, 2.3, 2.5]} /><meshStandardMaterial color="#7a2a20" /></mesh>
          <Box at={[0, 0.8, 1.21]} size={[1.2, 1.6, 0.05]} color="#fbf6e9" />
        </group>
        {spots.filter((_, i) => i % 2).map((p, i) => (
          <group key={i} position={[p.x, 0, p.z]}>
            {i % 2 ? (
              <mesh position-y={0.45} rotation-z={Math.PI / 2} castShadow><cylinderGeometry args={[0.45, 0.45, 0.9, 14]} /><meshStandardMaterial color="#e8c46a" /></mesh>
            ) : (
              <>
                <mesh position-y={0.8}><cylinderGeometry args={[0.04, 0.05, 1.6, 6]} /><meshStandardMaterial color="#4f9e2c" /></mesh>
                <mesh position-y={1.65} rotation-x={0.4}><cylinderGeometry args={[0.32, 0.32, 0.08, 12]} /><meshStandardMaterial color="#f2b632" /></mesh>
                <mesh position={[0, 1.67, 0.04]} rotation-x={0.4}><cylinderGeometry args={[0.15, 0.15, 0.1, 10]} /><meshStandardMaterial color="#6b4a30" /></mesh>
              </>
            )}
          </group>
        ))}
      </>
    )
    case 'snow': return (
      <>
        {spots.map((p, i) => <group key={i} position={[p.x, 0, p.z]}>{i % 5 === 0 ? <Snowman scale={0.7} /> : <Pine scale={0.65 * p.s} snowy />}</group>)}
        <Snowfall />
      </>
    )
    case 'space': return (
      <>
        {spots.filter((_, i) => i % 2 === 0).map((p, i) => (
          <group key={i} position={[p.x, 0, p.z]} rotation-y={-p.a}>
            {i % 2 ? (
              <>
                <mesh position-y={0.5}><sphereGeometry args={[1, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshStandardMaterial color="#cfd6f5" transparent opacity={0.75} /></mesh>
                <mesh position-y={0.25}><cylinderGeometry args={[1.02, 1.02, 0.5, 18]} /><meshStandardMaterial color="#8e97c8" /></mesh>
              </>
            ) : (
              <>
                <mesh position-y={0.7}><cylinderGeometry args={[0.06, 0.08, 1.4, 6]} /><meshStandardMaterial color="#cfd6f5" /></mesh>
                <mesh position-y={1.5} rotation-x={-0.7}><coneGeometry args={[0.6, 0.3, 16, 1, true]} /><meshStandardMaterial color="#e6e9f5" side={DoubleSide} /></mesh>
                <mesh position-y={1.6}><sphereGeometry args={[0.07, 8, 6]} /><meshStandardMaterial color="#ff4d6d" emissive="#ff4d6d" emissiveIntensity={1.2} /></mesh>
              </>
            )}
          </group>
        ))}
        <Starfield />
        <mesh position={[34, 10, -46]}><sphereGeometry args={[7, 28, 20]} /><meshStandardMaterial color="#f08a5d" emissive="#f08a5d" emissiveIntensity={0.2} fog={false} /></mesh>
        <mesh position={[34, 10, -46]} rotation-x={1.2}><ringGeometry args={[9, 12, 48]} /><meshBasicMaterial color="#f7c59f" transparent opacity={0.5} side={DoubleSide} fog={false} /></mesh>
        <mesh position={[-40, 18, -30]}><sphereGeometry args={[3, 20, 14]} /><meshStandardMaterial color="#7fb6ff" emissive="#4f8ff0" emissiveIntensity={0.3} fog={false} /></mesh>
      </>
    )
    default: return (
      <>
        {spots.map((p, i) => <Tree key={i} at={[p.x, 0, p.z]} scale={0.5 * p.s} variant={p.v} rotation={p.a} />)}
        {ring(40, R - 0.5, 11).map((p, i) => (
          <mesh key={`f${i}`} position={[p.x, 0.1, p.z]} scale={0.12}><icosahedronGeometry args={[1, 0]} /><meshStandardMaterial color={['#fff7d6', '#ffb3c7', '#ffd84d', '#c9b8ff'][i % 4]} /></mesh>
        ))}
      </>
    )
  }
}

function Island({ theme }: { theme: Theme }) {
  return (
    <group>
      {theme.id === 'beach' && (
        <mesh position-y={-1.2} rotation-x={-Math.PI / 2}><circleGeometry args={[60, 64]} /><meshStandardMaterial color="#29b6c9" roughness={0.2} /></mesh>
      )}
      <mesh position-y={-0.35} receiveShadow><cylinderGeometry args={[R, R + 0.2, 0.7, 48]} /><meshStandardMaterial color={theme.ground} flatShading /></mesh>
      <mesh position-y={-0.95}><cylinderGeometry args={[R + 0.2, R - 0.8, 0.5, 48]} /><meshStandardMaterial color={theme.rim} flatShading /></mesh>
      {theme.id !== 'beach' && (
        <>
          <mesh position-y={-4.6}><cylinderGeometry args={[R - 0.8, 3.5, 6.8, 14]} /><meshStandardMaterial color={theme.cliff[0]} flatShading /></mesh>
          <mesh position={[1.5, -9.2, -1]}><coneGeometry args={[3.2, 3.2, 8]} /><meshStandardMaterial color={theme.cliff[1]} flatShading /></mesh>
        </>
      )}
      <mesh position-y={-0.02} receiveShadow><boxGeometry args={[GRID * TILE + 0.5, 0.1, GRID * TILE + 0.5]} /><meshStandardMaterial color={theme.plate} /></mesh>
      {!isArenaWorld(theme.id) && <Decor world={theme.id} />}
    </group>
  )
}

function ArenaScenery({ theme }: { theme: Theme }) {
  if (theme.id === 'sky-foundry') return (
    <group>
      {[-9, 9].map((x) => (
        <group key={x} position={[x, -2.6, -2.5]}>
          <mesh rotation-z={Math.PI / 2}><cylinderGeometry args={[1.8, 1.8, 4.5, 12]} /><meshStandardMaterial color="#462f3a" metalness={0.45} roughness={0.55} /></mesh>
          <mesh rotation-y={Math.PI / 2}><torusGeometry args={[1.82, 0.12, 8, 28]} /><meshStandardMaterial color="#ffad6b" emissive="#ef904e" emissiveIntensity={0.4} /></mesh>
          <Box at={[0, -0.5, 2.1]} size={[1.1, 0.3, 5.3]} color="#693e43" rotation={[0.24, 0, 0]} />
          <Box at={[0, 0.2, 1.8]} size={[0.15, 0.14, 3.2]} color="#ffc77b" emissive={0.8} />
        </group>
      ))}
      <mesh position={[-22, 8, -38]}><sphereGeometry args={[4.5, 24, 16]} /><meshBasicMaterial color="#fff0b0" fog={false} /></mesh>
    </group>
  )
  if (theme.id === 'mirror-observatory') return (
    <group>
      <Starfield />
      <group position={[0, -3, -9]} rotation={[-0.65, 0.15, 0.2]}>
        {[4.8, 5.8, 6.9].map((radius, index) => (
          <mesh key={radius} rotation-y={index * 0.43}>
            <torusGeometry args={[radius, 0.095, 8, 64]} />
            <meshStandardMaterial color={index === 1 ? '#77dacf' : '#a990f4'} emissive={index === 1 ? '#77dacf' : '#a990f4'} emissiveIntensity={0.55} />
          </mesh>
        ))}
        <mesh><sphereGeometry args={[1.25, 16, 12]} /><meshBasicMaterial color="#cac9ff" /></mesh>
      </group>
    </group>
  )
  return (
    <group>
      {ring(12, 10.1, 42).map((p, index) => (
        <group key={index} position={[p.x, -3.2, p.z]} rotation-y={p.a}>
          <mesh position-y={-0.8}><dodecahedronGeometry args={[1.8 * p.s, 0]} /><meshStandardMaterial color={theme.cliff[index % 2]} flatShading /></mesh>
          <mesh position-y={0.65} rotation-z={0.22}><octahedronGeometry args={[0.8 * p.s, 0]} /><meshStandardMaterial color="#396e73" emissive="#4da891" emissiveIntensity={0.28} flatShading /></mesh>
        </group>
      ))}
      <Particles count={42} color="#87e9bc" size={0.09} spread={24} height={9} fall={0.12} glow seed={42} />
    </group>
  )
}

function Clouds() {
  const group = useRef<Group>(null)
  const clouds = useMemo(() => {
    const next = random(5)
    return Array.from({ length: 8 }, (_, i) => {
      const a = (i / 8) * Math.PI * 2 + next()
      return { x: Math.cos(a) * (26 + next() * 8), y: 1 + next() * 8, z: Math.sin(a) * (26 + next() * 8), s: 1.4 + next() * 1.4 }
    })
  }, [])
  useFrame((_, dt) => { if (group.current) group.current.rotation.y += dt * 0.01 })
  return (
    <group ref={group}>
      {clouds.map((c, i) => (
        <group key={i} position={[c.x, c.y, c.z]} scale={c.s}>
          {[[0, 0, 0, 1.2], [1.2, -0.2, 0.2, 0.9], [-1.1, -0.25, -0.1, 0.85]].map(([x, y, z, s], j) => (
            <mesh key={j} position={[x, y, z]} scale={s}><icosahedronGeometry args={[1, 1]} /><meshStandardMaterial color="#ffffff" flatShading /></mesh>
          ))}
        </group>
      ))}
    </group>
  )
}

function Particles({ count, color, size, spread, height, fall, glow = false, seed }: {
  count: number; color: string; size: number; spread: number; height: number; fall: number; glow?: boolean; seed: number
}) {
  const ref = useRef<InstancedMesh>(null)
  const seeds = useMemo(() => {
    const next = random(seed)
    return Array.from({ length: count }, () => ({ x: (next() - 0.5) * spread, y: next() * height, z: (next() - 0.5) * spread, p: next() * 6 }))
  }, [count, spread, height, seed])
  const dummy = useMemo(() => new Object3D(), [])
  useFrame(({ clock }) => {
    const mesh = ref.current
    if (!mesh) return
    const t = clock.elapsedTime
    seeds.forEach((s, i) => {
      const y = fall ? ((s.y - t * fall) % height + height) % height : s.y + Math.sin(t * 1.3 + s.p) * 0.6
      dummy.position.set(s.x + Math.sin(t * 0.6 + s.p) * 0.6, y, s.z + Math.cos(t * 0.5 + s.p) * 0.6)
      dummy.scale.setScalar(glow ? size * (0.6 + 0.4 * Math.sin(t * 3 + s.p)) : size)
      dummy.updateMatrix()
      mesh.setMatrixAt(i, dummy.matrix)
    })
    mesh.instanceMatrix.needsUpdate = true
  })
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, count]}>
      <icosahedronGeometry args={[1, 0]} />
      <meshBasicMaterial color={color} toneMapped={!glow} />
    </instancedMesh>
  )
}

const Snowfall = () => <Particles count={260} color="#ffffff" size={0.07} spread={40} height={18} fall={1.4} seed={4} />
const Fireflies = () => <Particles count={50} color="#fff27a" size={0.09} spread={30} height={4} fall={0} glow seed={8} />

function Starfield() {
  const geometry = useMemo(() => {
    const next = random(12)
    const positions: number[] = []
    for (let i = 0; i < 900; i++) {
      const a = next() * Math.PI * 2
      const b = Math.acos(next() * 2 - 1)
      const r = 90 + next() * 40
      positions.push(Math.sin(b) * Math.cos(a) * r, Math.cos(b) * r * 0.9, Math.sin(b) * Math.sin(a) * r)
    }
    return new BufferGeometry().setAttribute('position', new Float32BufferAttribute(positions, 3))
  }, [])
  return <points geometry={geometry}><pointsMaterial color="#ffffff" size={1.1} sizeAttenuation fog={false} /></points>
}

/* ---------- Tiles ---------- */

const tileColor = new Color()
function Tiles({ cells, theme, size }: { cells: Record<string, Cell>; theme: Theme; size: number }) {
  const ref = useRef<InstancedMesh>(null)
  useLayoutEffect(() => {
    const mesh = ref.current
    if (!mesh) return
    const dummy = new Object3D()
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const i = y * size + x
        const p = tileToWorld(x, y, size)
        const cell = cells[key(x, y)]
        const low = cell === 'water'
        const platform = isArenaWorld(theme.id)
        dummy.position.set(p.x, platform ? -0.10 : low ? 0.01 : 0.05, p.z)
        if (cell === 'gap' || cell === 'bridge') dummy.scale.setScalar(0)
        else dummy.scale.set(1, low ? 0.4 : platform ? 2 : 1, 1)
        dummy.updateMatrix()
        mesh.setMatrixAt(i, dummy.matrix)
        const base = theme.tiles[(x + y) % 2]
        mesh.setColorAt(i, tileColor.set(low ? theme.water : cell === 'ice' ? '#cdeffc' : cell === 'spot' || cell === 'flower' ? '#e9d49a' : base))
      }
    }
    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
  }, [cells, theme, size])
  return (
    <instancedMesh key={`${theme.id}-${size}`} ref={ref} args={[undefined, undefined, size * size]} receiveShadow>
      <boxGeometry args={[TILE - 0.08, 0.3, TILE - 0.08]} />
      <meshStandardMaterial roughness={theme.id === 'lab' || theme.id === 'space' ? 0.45 : 0.9} metalness={theme.id === 'space' ? 0.3 : 0} />
    </instancedMesh>
  )
}

/* ---------- Items ---------- */

function Bob({ seed, children, spin = 0.8, height = 0.25 }: { seed: number; children: ReactNode; spin?: number; height?: number }) {
  const ref = useRef<Group>(null)
  useFrame(({ clock }) => {
    if (!ref.current) return
    ref.current.position.y = height + Math.sin(clock.elapsedTime * 2.4 + seed) * 0.12
    ref.current.rotation.y = clock.elapsedTime * spin + seed
  })
  return <group ref={ref}>{children}</group>
}

function Flag({ glow, world }: { glow: boolean; world: Theme['id'] }) {
  const cloth = useRef<Mesh>(null)
  const light = useRef<Mesh>(null)
  useFrame(({ clock }) => {
    if (cloth.current) cloth.current.rotation.y = Math.sin(clock.elapsedTime * 3) * 0.3
    if (light.current) light.current.scale.setScalar(1 + Math.sin(clock.elapsedTime * 4) * 0.2)
  })
  if (world === 'space' || isArenaWorld(world)) return (
    <group>
      <mesh position-y={0.15}><cylinderGeometry args={[0.8, 0.85, 0.12, 24]} /><meshStandardMaterial color={glow ? '#c5ef5a' : '#cfd6f5'} emissive={glow ? '#8fd14f' : '#7fb6ff'} emissiveIntensity={0.5} /></mesh>
      <mesh position-y={1.1}><cylinderGeometry args={[0.08, 0.12, 1.8, 8]} /><meshStandardMaterial color="#e6e9f5" /></mesh>
      <mesh ref={light} position-y={2.1}><octahedronGeometry args={[0.32, 0]} /><meshStandardMaterial color="#7fe3ff" emissive="#4fc3f7" emissiveIntensity={1.4} /></mesh>
    </group>
  )
  return (
    <group>
      <mesh position-y={0.15} receiveShadow><cylinderGeometry args={[0.75, 0.8, 0.1, 20]} /><meshStandardMaterial color={glow ? '#c5ef5a' : '#fbf6e9'} emissive={glow ? '#8fd14f' : '#000000'} emissiveIntensity={0.4} /></mesh>
      <mesh position-y={1.4} castShadow><cylinderGeometry args={[0.06, 0.06, 2.6, 8]} /><meshStandardMaterial color={ink} /></mesh>
      <mesh position-y={2.75}><sphereGeometry args={[0.12, 10, 8]} /><meshStandardMaterial color="#f2b632" /></mesh>
      <mesh ref={cloth} position={[0, 2.3, 0]}>
        <group position-x={0.55}><mesh castShadow><planeGeometry args={[1.1, 0.7]} /><meshStandardMaterial color="#ff3d6e" side={DoubleSide} /></mesh></group>
      </mesh>
    </group>
  )
}

function Laser({ on }: { on: boolean }) {
  return (
    <group>
      {[-0.85, 0.85].map((x) => (
        <group key={x} position-x={x}>
          <Box at={[0, 0.6, 0]} size={[0.24, 1.2, 0.24]} color="#3b3f5c" />
          <mesh position-y={1.25}><sphereGeometry args={[0.13, 10, 8]} /><meshStandardMaterial color={on ? '#ff4d6d' : '#5b2333'} emissive={on ? '#ff1f4b' : '#000000'} emissiveIntensity={1.5} /></mesh>
        </group>
      ))}
      {on && [0.4, 0.75, 1.1].map((y) => (
        <mesh key={y} position-y={y}><boxGeometry args={[1.5, 0.06, 0.06]} /><meshBasicMaterial color="#ff4d6d" toneMapped={false} /></mesh>
      ))}
    </group>
  )
}

function Item({ cell, x, y, world, tick, flagGlow }: { cell: Cell; x: number; y: number; world: Theme['id']; tick: number; flagGlow: boolean }) {
  const seed = x * 7 + y
  switch (cell) {
    case 'bridge': return (
      <group>
        <Box at={[0, -0.11, 0]} size={[1.96, 0.23, 1.96]} color="#643a3f" />
        {[-0.62, -0.21, 0.21, 0.62].map((z) => <Box key={z} at={[0, -0.015, z]} size={[1.89, 0.14, 0.32]} color="#f0aa68" />)}
        {[-0.82, 0.82].map((x) => <Box key={x} at={[x, 0.055, 0]} size={[0.10, 0.08, 1.9]} color="#ffdb8d" emissive={0.5} />)}
      </group>
    )
    case 'switchA': case 'switchB': case 'activeSwitchA': case 'activeSwitchB': {
      const active = cell === 'activeSwitchA' || cell === 'activeSwitchB'
      const amber = cell === 'switchA' || cell === 'activeSwitchA'
      const color = amber ? '#ffba6f' : '#6ce0da'
      const sides = amber ? 4 : 6
      return (
        <group>
          <mesh position-y={0.04}><cylinderGeometry args={[0.64, 0.7, 0.09, sides]} /><meshStandardMaterial color="#353241" /></mesh>
          <mesh position-y={active ? 0.08 : 0.16}><cylinderGeometry args={[0.48, 0.5, 0.12, sides]} /><meshStandardMaterial color={color} emissive={color} emissiveIntensity={active ? 1 : 0.15} /></mesh>
        </group>
      )
    }
    case 'gateA': case 'gateB': case 'openGateA': case 'openGateB': {
      const open = cell === 'openGateA' || cell === 'openGateB'
      const color = cell === 'gateA' || cell === 'openGateA' ? '#ffba6f' : '#6ce0da'
      return (
        <group>
          {[-0.78, 0.78].map((px) => <Box key={px} at={[px, 0.85, 0]} size={[0.15, 1.7, 0.28]} color={color} emissive={open ? 0.55 : 0.2} />)}
          <Box at={[0, 0.08, 0]} size={[1.8, 0.16, 0.38]} color={color} emissive={open ? 0.5 : 0} />
          {!open && <Box at={[0, 0.87, 0]} size={[1.42, 1.45, 0.24]} color="#4d465f" />}
          {!open && <Box at={[0, 0.88, 0.13]} size={[0.68, 0.11, 0.035]} color={color} emissive={0.7} />}
        </group>
      )
    }
    case 'mirrorSlash': case 'mirrorBack': return (
      <group rotation-y={cell === 'mirrorSlash' ? Math.PI / 4 : -Math.PI / 4}>
        <Box at={[0, 0.13, 0]} size={[1.45, 0.26, 0.62]} color="#38485c" />
        <Box at={[0, 0.9, 0]} size={[1.59, 1.35, 0.2]} color="#3a5469" />
        <mesh position-y={0.9}><boxGeometry args={[1.4, 1.16, 0.23]} /><meshStandardMaterial color="#b4e1f4" metalness={0.32} roughness={0.2} emissive="#86d9ed" emissiveIntensity={0.38} /></mesh>
      </group>
    )
    case 'portalA': case 'portalB': {
      const violet = cell === 'portalA'
      const color = violet ? '#c29aff' : '#59efd0'
      return (
        <group>
          <mesh position-y={0.07}><cylinderGeometry args={[0.71, 0.79, 0.16, violet ? 24 : 6]} /><meshStandardMaterial color="#2a2549" /></mesh>
          <mesh position-y={0.18} rotation-x={Math.PI / 2}><torusGeometry args={[0.55, 0.055, 8, violet ? 36 : 6]} /><meshBasicMaterial color={color} /></mesh>
          <mesh position-y={1.04} rotation-y={Math.PI / 5}><torusGeometry args={[0.66, 0.055, 8, violet ? 36 : 6]} /><meshStandardMaterial color={color} emissive={color} emissiveIntensity={1.2} /></mesh>
        </group>
      )
    }
    case 'crystal': case 'litCrystal': {
      const lit = cell === 'litCrystal'
      const color = lit ? '#9dfff0' : '#975eaa'
      return (
        <group>
          <mesh position-y={0.09}><cylinderGeometry args={[0.64, 0.78, 0.16, 6]} /><meshStandardMaterial color="#314757" /></mesh>
          <mesh position-y={0.98} scale={[0.62, 1.36, 0.62]} rotation-y={seed}><octahedronGeometry args={[0.74, 0]} /><meshStandardMaterial color={color} emissive={color} emissiveIntensity={lit ? 1.4 : 0.14} flatShading /></mesh>
          <mesh position-y={0.19} rotation-x={Math.PI / 2}><torusGeometry args={[0.54, 0.035, 8, 6]} /><meshBasicMaterial color={lit ? '#76ffd2' : '#6b607f'} /></mesh>
          {lit && <pointLight position-y={0.85} color={color} intensity={3} distance={4.5} />}
        </group>
      )
    }
    case 'rock': return <Rock scale={1.5} rotation={x + y} light={(x + y) % 2 === 0} />
    case 'tree':
      if (world === 'beach') return <Palm scale={0.75} rotation={seed} />
      if (world === 'snow' || world === 'night') return <Pine scale={0.75} snowy={world === 'snow'} dark={world === 'night'} />
      return <Tree scale={0.62} variant={(x * 3 + y) % 3} rotation={x + y} />
    case 'apple': return <Bob seed={seed}><group scale={1.5}><ObjectModel kind="apple" /></group></Bob>
    case 'flag': return <Flag glow={flagGlow} world={world} />
    case 'shell': return (
      <Bob seed={seed} spin={0.5} height={0.15}>
        <mesh rotation-x={-0.3} scale={[0.5, 0.25, 0.45]} castShadow><sphereGeometry args={[1, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshStandardMaterial color="#ffb3c7" flatShading /></mesh>
        {[-0.2, 0, 0.2].map((dx) => <mesh key={dx} position={[dx, 0.15, 0]} rotation-z={dx * 2}><boxGeometry args={[0.04, 0.3, 0.42]} /><meshStandardMaterial color="#ff8aa6" /></mesh>)}
      </Bob>
    )
    case 'spot': return (
      <group>
        <mesh position-y={0.04} rotation-x={-Math.PI / 2}><ringGeometry args={[0.5, 0.62, 24]} /><meshBasicMaterial color={ink} transparent opacity={0.45} /></mesh>
        <mesh position-y={0.05}><sphereGeometry args={[0.12, 8, 6]} /><meshStandardMaterial color="#8a5a3a" /></mesh>
      </group>
    )
    case 'flower': return <Flower seed={seed} />
    case 'battery': return (
      <Bob seed={seed} height={0.45}>
        <mesh castShadow><cylinderGeometry args={[0.28, 0.28, 0.7, 14]} /><meshStandardMaterial color="#2c3a52" /></mesh>
        <mesh position-y={0.1}><cylinderGeometry args={[0.29, 0.29, 0.35, 14]} /><meshStandardMaterial color="#4fd1a5" emissive="#4fd1a5" emissiveIntensity={0.7} /></mesh>
        <mesh position-y={0.4}><cylinderGeometry args={[0.1, 0.1, 0.12, 10]} /><meshStandardMaterial color="#cfd6e4" /></mesh>
      </Bob>
    )
    case 'crate': return (
      <group>
        <Box at={[0, 0.65, 0]} size={[1.3, 1.3, 1.3]} color="#f2b632" />
        {[-0.66, 0.66].map((z) => <Box key={z} at={[0, 0.65, z]} size={[1.34, 0.22, 0.02]} color={ink} />)}
        <Box at={[0, 0.65, 0]} size={[0.24, 1.34, 1.34]} color={ink} />
      </group>
    )
    case 'laser': case 'laserB': return <Laser on={laserOn(cell, tick)} />
    case 'firefly': return (
      <Bob seed={seed} height={0.9} spin={2}>
        <mesh><sphereGeometry args={[0.2, 12, 10]} /><meshBasicMaterial color="#fff27a" toneMapped={false} /></mesh>
        <mesh><sphereGeometry args={[0.45, 12, 10]} /><meshBasicMaterial color="#fff27a" transparent opacity={0.25} depthWrite={false} toneMapped={false} /></mesh>
        <pointLight color="#fff27a" intensity={3} distance={4} decay={1.6} />
      </Bob>
    )
    case 'mushroom': return <Mushroom scale={0.85} color={seed % 2 ? '#7fd3ff' : '#ff5d73'} />
    case 'carrot': return (
      <group>
        <mesh position-y={0.08}><sphereGeometry args={[0.55, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshStandardMaterial color="#7d5a36" flatShading /></mesh>
        <mesh position-y={0.3} rotation-x={Math.PI}><coneGeometry args={[0.18, 0.45, 10]} /><meshStandardMaterial color="#ff8a2a" /></mesh>
        {[-0.5, 0, 0.5].map((a) => <mesh key={a} position={[a * 0.2, 0.75, 0]} rotation-z={a}><coneGeometry args={[0.08, 0.6, 5]} /><meshStandardMaterial color="#4f9e2c" /></mesh>)}
      </group>
    )
    case 'gift': return (
      <Bob seed={seed} height={0.45} spin={0.5}>
        <Box at={[0, 0, 0]} size={[0.75, 0.75, 0.75]} color={seed % 2 ? '#e2554f' : '#4f8ff0'} />
        <Box at={[0, 0, 0]} size={[0.78, 0.78, 0.16]} color="#f2b632" />
        <Box at={[0, 0, 0]} size={[0.16, 0.78, 0.78]} color="#f2b632" />
        <mesh position-y={0.45} rotation-z={Math.PI / 4}><torusGeometry args={[0.12, 0.04, 6, 12]} /><meshStandardMaterial color="#f2b632" /></mesh>
      </Bob>
    )
    case 'snowman': return <Snowman />
    case 'star': return (
      <Bob seed={seed} height={0.7} spin={1.5}>
        <mesh scale={[0.5, 0.5, 0.18]}><octahedronGeometry args={[1, 0]} /><meshStandardMaterial color="#ffd84d" emissive="#ffb43a" emissiveIntensity={0.9} /></mesh>
      </Bob>
    )
    case 'asteroid': return (
      <group position-y={0.7} rotation={[seed, seed * 2, 0]}>
        <mesh castShadow scale={[0.9, 0.75, 0.85]}><icosahedronGeometry args={[1, 0]} /><meshStandardMaterial color="#8c8aa6" flatShading /></mesh>
        <mesh position={[0.4, 0.3, 0.5]} scale={0.2}><icosahedronGeometry args={[1, 0]} /><meshStandardMaterial color="#6b6987" flatShading /></mesh>
      </group>
    )
    default: return null
  }
}

function Flower({ seed }: { seed: number }) {
  const ref = useRef<Group>(null)
  const grown = useRef(0)
  useFrame((_, dt) => {
    if (!ref.current) return
    grown.current = Math.min(1, grown.current + dt * 3)
    const k = grown.current - 1
    ref.current.scale.setScalar(Math.max(0.01, 1 + 2.7 * k ** 3 + 1.7 * k ** 2))
  })
  const petal = ['#ff6fa5', '#f2b632', '#a58bff', '#ff8a5b'][seed % 4]
  return (
    <group ref={ref} scale={0.01}>
      <mesh position-y={0.4}><cylinderGeometry args={[0.04, 0.05, 0.8, 6]} /><meshStandardMaterial color="#4f9e2c" /></mesh>
      <mesh position={[0.12, 0.35, 0]} rotation-z={-0.8} scale={[0.18, 0.06, 0.1]}><sphereGeometry args={[1, 8, 6]} /><meshStandardMaterial color="#62bb55" /></mesh>
      {Array.from({ length: 6 }, (_, i) => {
        const a = (i / 6) * Math.PI * 2
        return <mesh key={i} position={[Math.cos(a) * 0.2, 0.85, Math.sin(a) * 0.2]} scale={[0.16, 0.06, 0.16]}><sphereGeometry args={[1, 10, 6]} /><meshStandardMaterial color={petal} /></mesh>
      })}
      <mesh position-y={0.87}><sphereGeometry args={[0.11, 10, 8]} /><meshStandardMaterial color="#ffd84d" /></mesh>
    </group>
  )
}

function Items({ cells, world, tick, flagGlow, size }: { cells: Record<string, Cell>; world: Theme['id']; tick: number; flagGlow: boolean; size: number }) {
  return (
    <>
      {Object.entries(cells).map(([k, cell]) => {
        if (cell === 'water' || cell === 'ice' || cell === 'gap') return null
        const [x, y] = k.split(',').map(Number)
        const p = tileToWorld(x, y, size)
        return (
          <group key={`${k}:${cell}`} position={[p.x, 0.2, p.z]}>
            <Item cell={cell} x={x} y={y} world={world} tick={tick} flagGlow={flagGlow} />
          </group>
        )
      })}
    </>
  )
}

type Tile = { x: number; y: number }

function CrystalBeam({ from, to, size }: { from: Tile; to: Tile; size: number }) {
  const start = tileToWorld(from.x, from.y, size)
  const end = tileToWorld(to.x, to.y, size)
  const length = Math.hypot(end.x - start.x, end.z - start.z)
  if (!length) return null
  const angle = -Math.atan2(end.z - start.z, end.x - start.x)
  return (
    <group position={[(start.x + end.x) / 2, 1.1, (start.z + end.z) / 2]} rotation-y={angle}>
      <mesh><boxGeometry args={[length, 0.085, 0.085]} /><meshBasicMaterial color="#d7fff4" toneMapped={false} /></mesh>
      <mesh><boxGeometry args={[length, 0.24, 0.24]} /><meshBasicMaterial color="#43ffd8" opacity={0.34} transparent depthWrite={false} /></mesh>
    </group>
  )
}

function Burst({ at, color }: { at: { x: number; z: number }; color: string }) {
  const group = useRef<Group>(null)
  const time = useRef(0)
  useFrame((_, dt) => {
    time.current += dt
    const t = time.current
    if (!group.current) return
    group.current.visible = t < 0.8
    group.current.children.forEach((child, i) => {
      const a = (i / 10) * Math.PI * 2
      child.position.set(Math.cos(a) * t * 2.4, 0.8 + t * 2 - t * t * 2.5, Math.sin(a) * t * 2.4)
      child.scale.setScalar(Math.max(0.001, 0.2 * (1 - t / 0.8)))
    })
  })
  return (
    <group ref={group} position={[at.x, 0, at.z]}>
      {Array.from({ length: 10 }, (_, i) => <mesh key={i}><icosahedronGeometry args={[1, 0]} /><meshBasicMaterial color={i % 2 ? color : '#ffffff'} /></mesh>)}
    </group>
  )
}

/* ---------- Explorer ---------- */

const ease = (t: number) => t * t * (3 - 2 * t)
const cone = (() => {
  const vertices = [0, 0, 0]
  const indexes: number[] = []
  const segments = 20
  for (let i = 0; i <= segments; i++) {
    const a = (i / segments - 0.5) * (Math.PI / 2.4)
    vertices.push(Math.sin(a) * 3.2, 0, Math.cos(a) * 3.2)
    if (i > 0) indexes.push(0, i, i + 1)
  }
  return new BufferGeometry().setAttribute('position', new Float32BufferAttribute(vertices, 3)).setIndex(indexes)
})()

function Explorer({ actor, look, head, theme, size }: { actor: RefObject<Actor>; look: Look; head: RefObject<Vector3>; theme: Theme; size: number }) {
  const root = useRef<Group>(null)
  const scanner = useRef<Mesh>(null)
  const motion = useRef<Motion>({ moving: false, wave: 0 })
  const anim = useRef({ stamp: -1, start: 0, scan: -1, scanStart: -10, from: { x: 0, z: 0, angle: 0 }, to: { x: 0, z: 0, angle: 0 } })
  useFrame(({ clock }) => {
    const a = actor.current
    const g = root.current
    if (!a || !g) return
    const now = clock.elapsedTime
    const target = tileToWorld(a.x, a.y, size)
    const angle = headingAngle(a.heading)
    const s = anim.current
    if (s.stamp !== a.stamp) {
      s.stamp = a.stamp
      s.start = now
      s.from = { x: g.position.x, z: g.position.z, angle: g.rotation.y }
      s.to = { x: target.x, z: target.z, angle }
      if (a.action === 'idle') { s.from = { ...s.to }; g.position.set(target.x, 0.2, target.z); g.rotation.y = angle }
    }
    if (s.scan !== a.scan) { s.scan = a.scan; s.scanStart = now }
    const t = Math.min(1, (now - s.start) / Math.max(0.05, a.duration))
    const k = a.action === 'slide' ? t : ease(t)
    let x = MathUtils.lerp(s.from.x, s.to.x, k)
    let z = MathUtils.lerp(s.from.z, s.to.z, k)
    let y = 0.2
    if (a.action === 'jump') y += Math.sin(Math.PI * t) * 1.6
    if (a.action === 'bump') {
      const push = Math.sin(Math.PI * t) * 0.45
      x += Math.sin(angle) * push
      z += Math.cos(angle) * push
    }
    const turn = Math.atan2(Math.sin(s.to.angle - s.from.angle), Math.cos(s.to.angle - s.from.angle))
    g.position.set(x, y, z)
    g.rotation.y = s.from.angle + turn * (a.action === 'turn' ? k : Math.min(1, k * 3))
    g.rotation.z = a.action === 'bump' ? Math.sin(t * Math.PI * 6) * 0.15 * (1 - t) : a.action === 'slide' ? Math.sin(now * 20) * 0.05 : 0
    motion.current.moving = (a.action === 'move' || a.action === 'jump') && t < 1
    motion.current.wave = a.cheer ? 1 : 0
    head.current?.set(x, y + 2.3, z)
    if (scanner.current) {
      const since = now - s.scanStart
      scanner.current.visible = since < 0.45
      const material = scanner.current.material as { opacity: number }
      material.opacity = 0.42 * (1 - since / 0.45)
      scanner.current.scale.setScalar(0.4 + Math.min(1, since * 5) * 0.6)
    }
  })
  return (
    <group ref={root} position-y={0.2}>
      <Avatar look={look} motion={motion} gear={theme.gear} />
      <mesh ref={scanner} geometry={cone} position-y={0.6} visible={false}>
        <meshBasicMaterial color="#62dbff" transparent opacity={0.4} side={DoubleSide} depthWrite={false} toneMapped={false} />
      </mesh>
    </group>
  )
}

/* ---------- Build cursor ---------- */

function BuildCursor({ active, onCell, start, size, markStart }: {
  active: boolean; onCell: (x: number, y: number) => void; start: Pose; size: number; markStart: boolean
}) {
  const [hover, setHover] = useState<{ x: number; y: number } | null>(null)
  const width = size * TILE
  const cell = (point: Vector3) => {
    const x = Math.floor(point.x / TILE + size / 2)
    const y = Math.floor(point.z / TILE + size / 2)
    return x >= 0 && y >= 0 && x < size && y < size ? { x, y } : null
  }
  const at = hover ? tileToWorld(hover.x, hover.y, size) : null
  const s = tileToWorld(start.x, start.y, size)
  if (!active) return null
  return (
    <>
      <mesh rotation-x={-Math.PI / 2} position-y={0.22} visible={false}
        onPointerMove={(event) => { event.stopPropagation(); setHover(cell(event.point)) }}
        onPointerOut={() => setHover(null)}
        onClick={(event) => { event.stopPropagation(); const c = cell(event.point); if (c) onCell(c.x, c.y) }}>
        <planeGeometry args={[width, width]} />
      </mesh>
      {at && (
        <mesh rotation-x={-Math.PI / 2} position={[at.x, 0.23, at.z]}>
          <ringGeometry args={[0.7, 0.95, 4, 1, Math.PI / 4]} />
          <meshBasicMaterial color={ink} />
        </mesh>
      )}
      {markStart && <mesh rotation={[-Math.PI / 2, 0, -headingAngle(start.heading) + Math.PI]} position={[s.x, 0.22, s.z]}>
        <circleGeometry args={[0.85, 3]} />
        <meshBasicMaterial color="#f2b632" transparent opacity={0.6} />
      </mesh>}
    </>
  )
}

/* ---------- Camera & overlays ---------- */

function Rig({ orbit, allowRotation, drawerWidth, detailsWidth, boardSize }: {
  orbit?: RefObject<Orbit>; allowRotation: boolean; drawerWidth: number; detailsWidth: number; boardSize: number
}) {
  const { camera, gl, size } = useThree()
  const look = useRef(new Vector3())
  const key = useRef('')
  const target = useMemo(() => new Vector3(0, 0, -1.5), [])
  useEffect(() => {
    if (!orbit) return
    const element = gl.domElement
    let drag: { x: number; y: number } | null = null
    const menu = (event: Event) => { if (allowRotation) event.preventDefault() }
    const down = (event: PointerEvent) => {
      if (!allowRotation || event.button !== 2) return
      drag = { x: event.clientX, y: event.clientY }
      element.setPointerCapture(event.pointerId)
      element.style.cursor = 'grabbing'
    }
    const move = (event: PointerEvent) => {
      if (!drag || !orbit.current) return
      orbit.current.yaw -= (event.clientX - drag.x) * 0.006
      orbit.current.pitch = MathUtils.clamp(orbit.current.pitch + (event.clientY - drag.y) * 0.004, -0.5, 0.5)
      drag = { x: event.clientX, y: event.clientY }
    }
    const endDrag = () => {
      if (!drag) return
      drag = null
      element.style.cursor = ''
    }
    const wheel = (event: WheelEvent) => {
      if (!orbit.current) return
      event.preventDefault()
      orbit.current.zoom = MathUtils.clamp(orbit.current.zoom * Math.exp(event.deltaY * 0.0012), 0.55, 1.8)
    }
    element.addEventListener('contextmenu', menu)
    element.addEventListener('pointerdown', down)
    element.addEventListener('pointermove', move)
    element.addEventListener('pointerup', endDrag)
    element.addEventListener('pointercancel', endDrag)
    element.addEventListener('lostpointercapture', endDrag)
    window.addEventListener('blur', endDrag)
    element.addEventListener('wheel', wheel, { passive: false })
    return () => {
      element.removeEventListener('contextmenu', menu)
      element.removeEventListener('pointerdown', down)
      element.removeEventListener('pointermove', move)
      element.removeEventListener('pointerup', endDrag)
      element.removeEventListener('pointercancel', endDrag)
      element.removeEventListener('lostpointercapture', endDrag)
      window.removeEventListener('blur', endDrag)
      element.removeEventListener('wheel', wheel)
      endDrag()
    }
  }, [gl, orbit, allowRotation])
  useFrame((_, delta) => {
    const o = orbit?.current ?? { yaw: 0.32, pitch: -0.07, zoom: Math.max(0.78, 0.78 * size.height / size.width) }
    const perspective = camera as PerspectiveCamera
    const offset = (drawerWidth - detailsWidth) / 2
    const k = `${size.width}x${size.height}:${offset}`
    if (k !== key.current) {
      key.current = k
      if (offset) perspective.setViewOffset(size.width, size.height, -offset, 0, size.width, size.height)
      else perspective.clearViewOffset()
      perspective.updateProjectionMatrix()
    }
    const available = size.width - drawerWidth - detailsWidth
    const fit = detailsWidth ? MathUtils.clamp(size.width * 0.51 / available, 1, 1.45) : 1
    const distance = 28 * o.zoom * boardSize / GRID * fit
    const elevation = 0.82 + o.pitch
    const desired = new Vector3(
      target.x + Math.sin(o.yaw) * Math.cos(elevation) * distance,
      target.y + Math.sin(elevation) * distance,
      target.z + Math.cos(o.yaw) * Math.cos(elevation) * distance,
    )
    const t = 1 - Math.exp(-3 * Math.min(delta, 0.05))
    camera.position.lerp(desired, t)
    look.current.lerp(target, t)
    camera.lookAt(look.current)
  })
  return null
}

const projected = new Vector3()

/** Glues the speech bubble to the explorer's head. */
function BubbleTracker({ head, bubble }: { head: RefObject<Vector3>; bubble: RefObject<HTMLElement | null> }) {
  const { camera, size } = useThree()
  useFrame(() => {
    if (!bubble.current || !head.current) return
    projected.copy(head.current).project(camera)
    bubble.current.style.transform = `translate(${((projected.x * 0.5 + 0.5) * size.width).toFixed(1)}px, ${((-projected.y * 0.5 + 0.5) * size.height).toFixed(1)}px)`
  })
  return null
}

export default function PlaygroundScene({ guides, theme, cells, actor, look, orbit, allowRotation = true, drawerWidth = 0, detailsWidth = 0, building = false, start, flagGlow = false, bursts = [], beam, bubble, tick = 0, onCell, size, inspect, stormlight }: {
  theme: Theme; cells: Record<string, Cell>; actor: RefObject<Actor>; look: Look; orbit?: RefObject<Orbit>; drawerWidth?: number; detailsWidth?: number
  allowRotation?: boolean; building?: boolean; start: Pose; flagGlow?: boolean; bursts?: { id: number; x: number; y: number; color: string }[]
  beam?: Tile[] | null; bubble?: RefObject<HTMLElement | null>; tick?: number; onCell?: (x: number, y: number) => void
  guides?: ChallengeGuide[]; size: number; inspect?: (x: number, y: number) => void; stormlight?: boolean
}) {
  const head = useRef(new Vector3())
  const guideMotion = useRef<Motion>({ moving: false, wave: 0 })
  const shadow = Math.max(16, size * 2)
  const selectCell = inspect ?? onCell
  return (
    <Canvas shadows={{ type: PCFShadowMap }} camera={{ fov: 38, position: [0, 30, 30], near: 0.5, far: 400 }} dpr={[1, 1.75]} gl={{ antialias: true, alpha: true }}>
      <fog attach="fog" args={[theme.fog, 70, 160]} />
      <hemisphereLight args={theme.hemi} />
      <ambientLight intensity={theme.id === 'night' ? 0.15 : 0.35} />
      <directionalLight position={[-10, 22, 12]} intensity={theme.sun[1]} color={theme.sun[0]} castShadow shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-shadow} shadow-camera-right={shadow} shadow-camera-top={shadow} shadow-camera-bottom={-shadow} shadow-bias={-0.0005} shadow-normalBias={0.04} />
      {isArenaWorld(theme.id) ? <group scale={size / GRID}><ArenaScenery key={theme.id} theme={theme} /></group> : <Island key={theme.id} theme={theme} />}
      {theme.clouds && <Clouds />}
      <Tiles cells={cells} theme={theme} size={size} />
      <Items cells={cells} world={theme.id} tick={tick} flagGlow={flagGlow} size={size} />
      {stormlight && <group position={[tileToWorld(5, 3, size).x, 0, tileToWorld(5, 3, size).z]}>
        <mesh position-y={2.25} rotation-x={Math.PI / 2}>
          <torusGeometry args={[0.58, 0.035, 8, 24]} />
          <meshBasicMaterial color={flagGlow ? '#c5ef5a' : '#71f4ec'} />
        </mesh>
        <mesh position-y={3.65}>
          <cylinderGeometry args={[0.28, 0.06, 3.2, 16, 1, true]} />
          <meshBasicMaterial color={flagGlow ? '#c5ef5a' : '#71f4ec'} transparent opacity={0.25} depthWrite={false} side={DoubleSide} />
        </mesh>
      </group>}
      {beam?.slice(1).map((to, index) => <CrystalBeam key={index} from={beam[index]} to={to} size={size} />)}
      {bursts.map((b) => <Burst key={b.id} at={tileToWorld(b.x, b.y, size)} color={b.color} />)}
      {guides?.map(guide => {
        const at = tileToWorld(guide.x, guide.y, size)
        return <group key={key(guide.x, guide.y)} position={[at.x + 0.6, 0.2, at.z - 0.46]} scale={0.58}>
          <Avatar look={characterLooks[guide.character].look} motion={guideMotion} />
          <mesh position-y={2.6}>
            <octahedronGeometry args={[0.26]} />
            <meshBasicMaterial color="#ffaf23" />
          </mesh>
        </group>
      })}
      <Explorer actor={actor} look={look} head={head} theme={theme} size={size} />
      {selectCell && <BuildCursor active={building || !!inspect} onCell={selectCell} start={start} size={size} markStart={building} />}
      <Rig orbit={orbit} allowRotation={allowRotation} drawerWidth={drawerWidth} detailsWidth={detailsWidth} boardSize={size} />
      {bubble && <BubbleTracker head={head} bubble={bubble} />}
    </Canvas>
  )
}
