import { defaultGateSign } from '../brand'
import { memo, useContext, useLayoutEffect, useMemo, useRef } from 'react'
import { batchBoxes, StaticBoxes } from './StaticBoxes'
import type { ReactNode } from 'react'
import { useFrame } from '@react-three/fiber'
import type { ThreeElements } from '@react-three/fiber'
import { DoubleSide, Object3D } from 'three'
import type { CanvasTexture, Group, InstancedMesh, Mesh } from 'three'
import type { PlaceOptions } from '../landing/blocks'
import { paints } from '../landing/blocks'
import { ObjectModel, Tree } from '../models'
import { cream, fonts, ink, pill, useCanvasTexture } from './labels'
import type { Place } from './places'
import { placeById } from './places'

const wood = '#8a5a3a'
const rainbow = ['#f0703f', '#f2b632', '#8fd14f', '#4f8ff0', '#a58bff', '#ff6fa5']

// Stack paint, solid paving and the uninterrupted plot outline above the pad.
const compoundPaintY = 0.075
const compoundStripeY = 0.095
const compoundPavingY = 0.125
const plotOutlineY = 0.165

/** Pops its children in with a springy overshoot the first time it mounts. */
export function Grow({ children, delay = 0, ...props }: ThreeElements['group'] & { delay?: number; children: ReactNode }) {
  const ref = useRef<Group>(null)
  const time = useRef(-delay)
  useFrame((_, dt) => {
    if (!ref.current || time.current >= 1) return
    time.current = Math.min(1, time.current + Math.min(dt, 0.05) * 2.2)
    const k = Math.max(0, time.current) - 1
    const scale = time.current <= 0 ? 0.001 : 1 + 2.70158 * k ** 3 + 1.70158 * k ** 2
    ref.current.scale.setScalar(Math.max(0.001, scale))
  })
  return <group ref={ref} scale={0.001} {...props}>{children}</group>
}

function Box({ at, size, color, rotation, emissive }: {
  at: [number, number, number]; size: [number, number, number]; color: string; rotation?: [number, number, number]; emissive?: number
}) {
  if (useContext(batchBoxes) && !emissive) return <group position={at} rotation={rotation} scale={size} userData={{ boxColor: color }} />
  return (
    <mesh position={at} rotation={rotation} castShadow receiveShadow>
      <boxGeometry args={size} />
      <meshStandardMaterial color={color} roughness={0.7} emissive={emissive ? color : '#000000'} emissiveIntensity={emissive ?? 0} />
    </mesh>
  )
}

function Board({ at, width, height, texture, frame = ink, depth = 0.14, rotation }: {
  at: [number, number, number]; width: number; height: number; texture: CanvasTexture; frame?: string; depth?: number; rotation?: [number, number, number]
}) {
  return (
    <group position={at} rotation={rotation}>
      <mesh castShadow>
        <boxGeometry args={[width + 0.16, height + 0.16, depth]} />
        <meshStandardMaterial color={frame} roughness={0.7} />
      </mesh>
      <mesh position-z={depth / 2 + 0.006}>
        <planeGeometry args={[width, height]} />
        <meshStandardMaterial map={texture} emissive="#ffffff" emissiveMap={texture} emissiveIntensity={0.3} roughness={0.9} />
      </mesh>
    </group>
  )
}

function SignText({ text, at, width, color = cream, textColor = ink, rotation }: {
  text: string; at: [number, number, number]; width: number; color?: string; textColor?: string; rotation?: [number, number, number]
}) {
  const texture = useCanvasTexture(1024, 220, `${text}|${color}|${textColor}`, (ctx, w, h) => {
    ctx.fillStyle = color; ctx.fillRect(0, 0, w, h)
    ctx.fillStyle = textColor
    ctx.font = `900 130px ${fonts.display}`
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
    ctx.fillText(text, w / 2, h / 2 + 8, w - 60)
  })
  return <Board at={at} width={width} height={width * 220 / 1024} texture={texture} rotation={rotation} />
}

function Flag({ at, color, height = 1.6 }: { at: [number, number, number]; color: string; height?: number }) {
  const flag = useRef<Mesh>(null)
  useFrame(({ clock }) => { if (flag.current) flag.current.rotation.y = Math.sin(clock.elapsedTime * 3 + at[0]) * 0.35 })
  return (
    <group position={at}>
      <Box at={[0, height / 2, 0]} size={[0.07, height, 0.07]} color={ink} />
      <mesh ref={flag} position={[0, height - 0.25, 0]}>
        <group position-x={0.32}>
          <mesh><planeGeometry args={[0.62, 0.38]} /><meshStandardMaterial color={color} side={DoubleSide} /></mesh>
        </group>
      </mesh>
    </group>
  )
}

/** Dust puff the moment a building appears. */
function Puff({ color, onComplete }: { color: string; onComplete?: () => void }) {
  const group = useRef<Group>(null)
  const time = useRef(0)
  const bits = useMemo(() => Array.from({ length: 14 }, (_, i) => ({ angle: (i / 14) * Math.PI * 2, speed: 2 + (i % 3) })), [])
  useFrame((_, dt) => {
    if (!group.current || time.current >= 1) return
    // Share Grow's frame cap so the dust clears after the building and its grounds finish growing.
    time.current = Math.min(1, time.current + Math.min(dt, 0.05))
    const t = time.current
    group.current.visible = t < 1
    group.current.children.forEach((child, i) => {
      const bit = bits[i]
      child.position.set(Math.cos(bit.angle) * t * bit.speed, 0.3 + t * 1.2 - t * t, Math.sin(bit.angle) * t * bit.speed)
      child.scale.setScalar(Math.max(0.001, 0.35 * (1 - t)))
    })
    if (t === 1) onComplete?.()
  })
  return (
    <group ref={group}>
      {bits.map((_, i) => <mesh key={i}><icosahedronGeometry args={[1, 0]} /><meshStandardMaterial color={i % 3 ? '#fffaf0' : color} flatShading /></mesh>)}
    </group>
  )
}

/* ---------- Welcome Gate ---------- */

function Gate({ options }: { options: PlaceOptions }) {
  const text = (options.text || defaultGateSign).toUpperCase().slice(0, 14)
  const sign = useCanvasTexture(1160, 260, text, (ctx, w, h) => {
    ctx.fillStyle = cream; ctx.fillRect(0, 0, w, h)
    ctx.fillStyle = '#c5ef5a'; ctx.strokeStyle = ink; ctx.lineWidth = 12
    ctx.beginPath(); ctx.roundRect(48, 46, 168, 168, 46); ctx.fill(); ctx.stroke()
    ctx.fillStyle = '#2f6b4f'
    ctx.beginPath(); ctx.ellipse(110, 116, 30, 15, -0.6, 0, Math.PI * 2); ctx.fill()
    ctx.beginPath(); ctx.ellipse(156, 106, 30, 15, 0.6, 0, Math.PI * 2); ctx.fill()
    ctx.fillRect(127, 116, 10, 64)
    ctx.fillStyle = ink
    ctx.font = `900 150px ${fonts.display}`
    ctx.textBaseline = 'middle'
    ctx.fillText(text, 260, h / 2 + 10, w - 300)
  })
  return (
    <group>
      {[-1, 1].map((side) => (
        <group key={side} position-x={side * 2.8}>
          <Box at={[0, 1.9, 0]} size={[0.6, 3.8, 0.6]} color="#4f8ff0" />
          <Box at={[0, 0.2, 0]} size={[0.8, 0.4, 0.8]} color={ink} />
          <Flag at={[0, 3.8, 0]} color={side < 0 ? '#f2b632' : '#ff8a5b'} />
          <mesh position={[side * -0.55, 2.4, 0.4]}>
            <sphereGeometry args={[0.16, 12, 10]} />
            <meshStandardMaterial color="#ffd77a" emissive="#ffb43a" emissiveIntensity={0.8} />
          </mesh>
        </group>
      ))}
      <Board at={[0, 3.25, 0.25]} width={5.8} height={5.8 * 260 / 1160} texture={sign} />
    </group>
  )
}

/* ---------- Block Workshop ---------- */

function Brick({ at, color, size = [1.3, 0.6, 1.3] }: { at: [number, number, number]; color: string; size?: [number, number, number] }) {
  return (
    <group position={at}>
      <Box at={[0, 0, 0]} size={size} color={color} />
      {[-1, 1].flatMap((x) => [-1, 1].map((z) => (
        <mesh key={`${x}${z}`} position={[x * size[0] / 4, size[1] / 2 + 0.07, z * size[2] / 4]} castShadow>
          <cylinderGeometry args={[0.16, 0.16, 0.14, 12]} />
          <meshStandardMaterial color={color} roughness={0.6} />
        </mesh>
      )))}
    </group>
  )
}

function Workshop({ options }: { options: PlaceOptions }) {
  const colorAt = (i: number) => options.color === 'rainbow' || !options.color ? rainbow[i % rainbow.length] : paints[options.color]
  const hover = useRef<Group>(null)
  useFrame(({ clock }) => {
    if (!hover.current) return
    const t = clock.elapsedTime
    hover.current.position.y = 1.4 + Math.abs(Math.sin(t * 1.4)) * 1.2
    hover.current.rotation.y = Math.sin(t * 0.7) * 0.4
  })
  return (
    <group>
      <Box at={[0, 1.1, 0]} size={[4.2, 2.2, 3]} color={cream} />
      <Box at={[0, 0.75, 1.51]} size={[1.1, 1.5, 0.05]} color={ink} />
      {[-1.4, 1.4].map((x) => <Box key={x} at={[x, 1.3, 1.51]} size={[0.8, 0.7, 0.05]} color="#9fd8ff" emissive={0.2} />)}
      {[-1, 0, 1].flatMap((x) => [-0.5, 0.5].map((z, j) => <Brick key={`${x}${z}`} at={[x * 1.38, 2.52, z * 1.4]} color={colorAt(x + 1 + j * 3)} />))}
      <SignText text="WORKSHOP" at={[0, 1.85, 1.6]} width={2.2} color="#f2b632" />
      <Brick at={[2.9, 0.3, 1.2]} color={colorAt(2)} size={[1, 0.6, 1]} />
      <Brick at={[2.9, 0.95, 1.2]} color={colorAt(4)} size={[1, 0.6, 1]} />
      <group ref={hover} position={[-3, 1.4, 1.3]}><Brick at={[0, 0, 0]} color={colorAt(5)} size={[0.9, 0.5, 0.9]} /></group>
    </group>
  )
}

/* ---------- Atelier ---------- */

function Atelier({ options }: { options: PlaceOptions }) {
  const count = Math.max(1, Math.min(3, options.count || 2))
  const bots = useRef<Group>(null)
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    bots.current?.children.forEach((bot, i) => {
      const a = t * 0.7 + (i * Math.PI * 2) / count
      bot.position.set(Math.sin(a) * 1.6, Math.abs(Math.sin(t * 7 + i)) * 0.05, 2.9 + Math.cos(a) * 0.7)
      bot.rotation.y = a + Math.PI / 2
    })
  })
  return (
    <group>
      <mesh position-y={0.8} castShadow receiveShadow><cylinderGeometry args={[2.1, 2.2, 1.6, 24]} /><meshStandardMaterial color="#eef3f2" roughness={0.5} /></mesh>
      <mesh position-y={1.35}><cylinderGeometry args={[2.13, 2.13, 0.22, 24]} /><meshStandardMaterial color="#2fb6a3" /></mesh>
      <mesh position-y={1.6}><sphereGeometry args={[2, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshStandardMaterial color="#7fe3d4" transparent opacity={0.55} roughness={0.1} /></mesh>
      <Box at={[0, 0.7, 2.12]} size={[1, 1.4, 0.12]} color={ink} />
      <SignText text="ATELIER" at={[0, 2, 1.95]} width={2.25} color="#2fb6a3" textColor="#fff" rotation={[-0.2, 0, 0]} />
      <group ref={bots}>
        {Array.from({ length: count }, (_, i) => <group key={i} scale={0.42}><ObjectModel kind="robot" /></group>)}
      </group>
    </group>
  )
}

/* ---------- Quest Arena ---------- */

function Arena({ options }: { options: PlaceOptions }) {
  const flag = paints[options.color] ?? paints.sun
  const trophy = useRef<Group>(null)
  const board = useCanvasTexture(1024, 400, 'arena', (ctx, w, h) => {
    ctx.fillStyle = ink; ctx.fillRect(0, 0, w, h)
    ctx.fillStyle = '#c5ef5a'
    ctx.font = `900 120px ${fonts.display}`
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
    ctx.fillText('QUESTS', w / 2, 120)
    ctx.font = `700 56px ${fonts.mono}`
    ctx.fillStyle = '#fbf6e9'
    ctx.fillText('XP ▮▮▮▮▮▯▯  LV 4', w / 2, 270)
  })
  useFrame(({ clock }) => {
    if (!trophy.current) return
    trophy.current.rotation.y = clock.elapsedTime * 0.8
    trophy.current.position.y = 1.35 + Math.sin(clock.elapsedTime * 2) * 0.08
  })
  const segments = 20
  return (
    <group>
      {Array.from({ length: segments }, (_, i) => {
        const a = (i / segments) * Math.PI * 2
        if (Math.abs(Math.atan2(Math.sin(a - Math.PI / 2), Math.cos(a - Math.PI / 2))) < 0.5) return null
        return (
          <Box key={i} at={[Math.cos(a) * 2.8, 0.6, Math.sin(a) * 2.4]} size={[0.95, 1.2, 0.5]} rotation={[0, -a + Math.PI / 2, 0]}
            color={i % 2 ? flag : cream} />
        )
      })}
      {[0.5, 0.35, 0.2].map((h, i) => (
        <mesh key={i} position-y={h / 2 + i * 0.25 - 0.05} castShadow><cylinderGeometry args={[1.1 - i * 0.3, 1.15 - i * 0.3, 0.25, 16]} /><meshStandardMaterial color={i === 1 ? flag : cream} /></mesh>
      ))}
      <group ref={trophy} position-y={1.35}>
        <mesh castShadow><cylinderGeometry args={[0.32, 0.14, 0.5, 16]} /><meshStandardMaterial color="#f2b632" metalness={0.6} roughness={0.25} /></mesh>
        <mesh position-y={-0.35}><cylinderGeometry args={[0.18, 0.24, 0.2, 12]} /><meshStandardMaterial color="#f2b632" metalness={0.6} roughness={0.25} /></mesh>
        {[-1, 1].map((side) => <mesh key={side} position={[side * 0.34, 0.06, 0]} rotation-y={side > 0 ? 0 : Math.PI}><torusGeometry args={[0.13, 0.04, 6, 12, Math.PI]} /><meshStandardMaterial color="#f2b632" metalness={0.6} roughness={0.25} /></mesh>)}
      </group>
      {[-2.4, 2.4].map((x) => <Flag key={x} at={[x, 1.2, -1.2]} color={flag} height={1.8} />)}
      <group position={[0, 0, -2.6]}>
        {[-1.3, 1.3].map((x) => <Box key={x} at={[x, 1.4, -0.1]} size={[0.14, 2.8, 0.14]} color={ink} />)}
        <Board at={[0, 2.6, 0]} width={2.8} height={2.8 * 400 / 1024} texture={board} />
      </group>
    </group>
  )
}

/* ---------- Clubhouse ---------- */

function Clubhouse({ options }: { options: PlaceOptions }) {
  const bell = useRef<Group>(null)
  const chalk = useCanvasTexture(800, 520, 'clubhause-chalk', (ctx, w, h) => {
    ctx.fillStyle = '#2f4a3a'; ctx.fillRect(0, 0, w, h)
    ctx.strokeStyle = '#8a5a3a'; ctx.lineWidth = 24; ctx.strokeRect(0, 0, w, h)
    ctx.fillStyle = '#c5ef5a'
    ctx.font = `900 72px ${fonts.display}`
    ctx.fillText('Group challenge', 60, 145, w - 120)
    ctx.fillStyle = '#fbf6e9'
    ctx.font = `700 60px ${fonts.mono}`
    ctx.fillText('Build a map with', 60, 285, w - 120)
    ctx.fillText('a hidden bridge.', 60, 375, w - 120)
  })
  useFrame(({ clock }) => { if (bell.current) bell.current.rotation.z = options.flag ? Math.sin(clock.elapsedTime * 4) * 0.5 : 0 })
  return (
    <group>
      <Box at={[0, 1.1, 0]} size={[3.8, 2.2, 2.8]} color="#e2554f" />
      {/* Gable roof: a triangular prism along x with its apex up, stretched to overhang the walls. */}
      <group position-y={2.6} scale={[1, 0.62, 1.42]}>
        <mesh rotation={[-Math.PI / 2, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[1.3, 1.3, 4.2, 3, 1]} />
          <meshStandardMaterial color="#3b3f4a" flatShading />
        </mesh>
      </group>
      <Box at={[0, 0.8, 1.41]} size={[0.9, 1.6, 0.05]} color={cream} />
      {[-1.3, 1.3].map((x) => <Box key={x} at={[x, 1.3, 1.41]} size={[0.8, 0.8, 0.05]} color="#9fd8ff" emissive={0.25} />)}
      <SignText text={placeById.school.title.toUpperCase()} at={[0, 2, 1.48]} width={2.1} />
      <group position={[0, 3.75, 0]}>
        <Box at={[0, 0, 0]} size={[0.8, 0.8, 0.8]} color={cream} />
        <mesh position-y={0.75} castShadow><coneGeometry args={[0.7, 0.7, 4]} /><meshStandardMaterial color="#3b3f4a" flatShading /></mesh>
        <group ref={bell} position={[0, 0.25, 0.42]}>
          <mesh position-y={-0.22}><coneGeometry args={[0.2, 0.3, 12, 1, true]} /><meshStandardMaterial color="#f2b632" metalness={0.5} roughness={0.3} side={DoubleSide} /></mesh>
        </group>
      </group>
      <group position={[2.6, 0, 2]} rotation-y={-0.4}>
        {[-0.6, 0.6].map((x) => <Box key={x} at={[x, 0.7, 0]} size={[0.08, 1.4, 0.08]} color={wood} rotation={[0.15, 0, 0]} />)}
        <Board at={[0, 1.25, 0.12]} width={1.6} height={1.04} texture={chalk} frame={wood} depth={0.08} />
      </group>
    </group>
  )
}

/* ---------- Village Café ---------- */

function Cafe({ options }: { options: PlaceOptions }) {
  const stripe = paints[options.color] ?? paints.coral
  return (
    <group>
      <Box at={[0, 1, 0]} size={[3.4, 2, 2.4]} color={cream} />
      <Box at={[0, 2.08, 0]} size={[3.6, 0.16, 2.6]} color={ink} />
      {Array.from({ length: 7 }, (_, i) => (
        <Box key={i} at={[-1.53 + i * 0.51, 1.85, 1.55]} size={[0.51, 0.08, 0.9]} rotation={[0.45, 0, 0]} color={i % 2 ? '#fffaf0' : stripe} />
      ))}
      <Box at={[0, 0.8, 1.21]} size={[2.4, 1.1, 0.05]} color="#9fd8ff" emissive={0.3} />
      <SignText text={placeById.cafe.title.toUpperCase()} at={[0, 2.44, 1]} width={2.45} color={stripe} />
      {[[-2, 2.6], [0, 3.2], [2, 2.6]].map(([x, z], i) => (
        <group key={i} position={[x, 0, z]}>
          <mesh position-y={0.4}><cylinderGeometry args={[0.04, 0.04, 0.8, 6]} /><meshStandardMaterial color={ink} /></mesh>
          <mesh position-y={0.8} castShadow><cylinderGeometry args={[0.38, 0.38, 0.05, 16]} /><meshStandardMaterial color={cream} /></mesh>
          <mesh position-y={1.2}><cylinderGeometry args={[0.03, 0.03, 0.8, 6]} /><meshStandardMaterial color={ink} /></mesh>
          <mesh position-y={1.65} castShadow><coneGeometry args={[0.8, 0.4, 8]} /><meshStandardMaterial color={i % 2 ? stripe : '#fffaf0'} flatShading /></mesh>
          <mesh position={[0.1, 0.89, 0]}><cylinderGeometry args={[0.07, 0.06, 0.14, 10]} /><meshStandardMaterial color="#fff" /></mesh>
        </group>
      ))}
    </group>
  )
}

/* ---------- Showcase Park ---------- */

function Park({ options }: { options: PlaceOptions }) {
  const drops = useRef<Group>(null)
  const spin = useRef<Group>(null)
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    if (spin.current) spin.current.rotation.y = t
    drops.current?.children.forEach((drop, i) => {
      const k = (t * 0.9 + i / 12) % 1
      const a = (i / 12) * Math.PI * 2
      drop.position.set(Math.cos(a) * k * 0.9, 1.6 + k * 1.2 - k * k * 2.2, Math.sin(a) * k * 0.9)
    })
  })
  return (
    <group>
      <mesh position-y={0.04} receiveShadow><cylinderGeometry args={[3.3, 3.3, 0.08, 32]} /><meshStandardMaterial color="#efe6cf" /></mesh>
      <mesh position-y={0.25} castShadow><cylinderGeometry args={[1.3, 1.4, 0.45, 24]} /><meshStandardMaterial color="#d9d2bd" /></mesh>
      <mesh position-y={0.43}><cylinderGeometry args={[1.15, 1.15, 0.05, 24]} /><meshStandardMaterial color="#6cc4e8" roughness={0.15} /></mesh>
      <mesh position-y={0.9}><cylinderGeometry args={[0.16, 0.22, 1, 10]} /><meshStandardMaterial color="#d9d2bd" /></mesh>
      <mesh position-y={1.45}><cylinderGeometry args={[0.55, 0.2, 0.2, 16]} /><meshStandardMaterial color="#d9d2bd" /></mesh>
      {options.flag && (
        <group ref={drops}>
          {Array.from({ length: 12 }, (_, i) => <mesh key={i} scale={0.07}><sphereGeometry args={[1, 8, 6]} /><meshStandardMaterial color="#9fe3ff" emissive="#4fb6e8" emissiveIntensity={0.3} /></mesh>)}
        </group>
      )}
      {[-2.3, 0, 2.3].map((x, i) => (
        <group key={x} position={[x, 0, i === 1 ? -2.4 : -1.6]}>
          <Box at={[0, 0.4, 0]} size={[0.8, 0.8, 0.8]} color={cream} />
          <group position-y={0.82}>
            {i === 0 && <group scale={0.33}><ObjectModel kind="robot" /></group>}
            {i === 1 && <Tree scale={0.5} variant={1} />}
            {i === 2 && <group ref={spin} position-y={0.4}><Brick at={[0, 0, 0]} color="#a58bff" size={[0.5, 0.3, 0.5]} /></group>}
          </group>
        </group>
      ))}
      {[-1, 1].map((side) => (
        <group key={side} position={[side * 2.4, 0, 1.6]} rotation-y={side * -0.6}>
          <Box at={[0, 0.4, 0]} size={[1.3, 0.1, 0.45]} color={wood} />
          {[-0.5, 0.5].map((x) => <Box key={x} at={[x, 0.2, 0]} size={[0.08, 0.4, 0.4]} color={ink} />)}
        </group>
      ))}
    </group>
  )
}

/* ---------- Meadow Portal ---------- */

function Portal({ options }: { options: PlaceOptions }) {
  const glow = paints[options.color] ?? paints.lime
  const swirl = useRef<Mesh>(null)
  const swirlBack = useRef<Mesh>(null)
  const sparks = useRef<Group>(null)
  const crystals = useRef<Group>(null)
  const keystone = useRef<Mesh>(null)
  const label = useCanvasTexture(760, 190, `portal|${glow}`, (ctx, w, h) => {
    pill(ctx, 8, 8, w - 16, h - 30, glow, ink, 9, 12)
    ctx.fillStyle = ink
    ctx.font = `900 74px ${fonts.display}`
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
    ctx.fillText('Enter the Meadow →', w / 2, h / 2 - 6, w - 80)
  })
  const vortex = useCanvasTexture(512, 512, `vortex|${glow}`, (ctx, w, h) => {
    const gradient = ctx.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, w / 2)
    gradient.addColorStop(0, '#ffffff'); gradient.addColorStop(0.4, '#f4ffe0'); gradient.addColorStop(1, glow)
    ctx.fillStyle = gradient; ctx.fillRect(0, 0, w, h)
    ctx.strokeStyle = '#ffffffb0'; ctx.lineWidth = 14
    for (let arm = 0; arm < 4; arm++) {
      ctx.beginPath()
      for (let t = 0; t < 1; t += 0.02) {
        const a = arm * Math.PI / 2 + t * 5
        ctx.lineTo(w / 2 + Math.cos(a) * t * w / 2, h / 2 + Math.sin(a) * t * h / 2)
      }
      ctx.stroke()
    }
  })
  const ringY = 2.55
  useFrame(({ clock }, dt) => {
    const time = clock.elapsedTime
    if (swirl.current) swirl.current.rotation.z -= dt * 1.6
    if (swirlBack.current) {
      swirlBack.current.rotation.z += dt * 0.9
      swirlBack.current.scale.setScalar(0.9 + Math.sin(time * 2) * 0.06)
    }
    if (keystone.current) { keystone.current.rotation.y = time * 1.5; keystone.current.position.y = ringY + 2.8 + Math.sin(time * 2) * 0.1 }
    crystals.current?.children.forEach((child, i) => {
      child.rotation.y = time * (i ? -1.2 : 1.2)
      child.position.y = 3.95 + Math.sin(time * 1.8 + i * 2) * 0.12
    })
    // Sparks spiral in from the rim and vanish into the centre of the vortex.
    sparks.current?.children.forEach((child, i) => {
      const t = (time * (0.3 + (i % 4) * 0.08) + i * 0.37) % 1
      const a = i * 2.4 + t * 5
      const r = 2.2 * (1 - t)
      child.position.set(Math.cos(a) * r, ringY + Math.sin(a) * r, 0.35 + (1 - t) * 0.6)
      child.scale.setScalar(Math.sin(t * Math.PI) * 0.13 + 0.001)
      child.rotation.set(t * 6, t * 4, 0)
    })
  })
  const stone = '#e8dfc8'
  return (
    <group>
      <mesh position-y={0.12} castShadow receiveShadow><cylinderGeometry args={[2.95, 3.1, 0.24, 12]} /><meshStandardMaterial color="#c9c1aa" flatShading /></mesh>
      <mesh position-y={0.32} castShadow receiveShadow><cylinderGeometry args={[2.4, 2.55, 0.16, 12]} /><meshStandardMaterial color="#d9d2bd" flatShading /></mesh>
      <mesh position-y={0.41} rotation-x={-Math.PI / 2}><ringGeometry args={[2.05, 2.2, 48]} /><meshBasicMaterial color={glow} toneMapped={false} /></mesh>
      <mesh position={[0, 0.12, 3.05]} castShadow receiveShadow><boxGeometry args={[1.8, 0.24, 0.5]} /><meshStandardMaterial color="#c9c1aa" /></mesh>

      <mesh position-y={ringY} castShadow><torusGeometry args={[2, 0.3, 10, 40]} /><meshStandardMaterial color={stone} flatShading /></mesh>
      <mesh position-y={ringY}><torusGeometry args={[1.72, 0.07, 8, 56]} /><meshStandardMaterial color={glow} emissive={glow} emissiveIntensity={1.2} toneMapped={false} /></mesh>
      {Array.from({ length: 10 }, (_, i) => {
        const a = (i / 10) * Math.PI * 2 + Math.PI / 10
        return [1, -1].map((side) => (
          <mesh key={`${i}${side}`} position={[Math.cos(a) * 2, ringY + Math.sin(a) * 2, side * 0.29]} rotation-z={a}>
            <boxGeometry args={[0.1, 0.22, 0.04]} /><meshBasicMaterial color={glow} toneMapped={false} />
          </mesh>
        ))
      })}
      <mesh ref={swirl} position-y={ringY}>
        <circleGeometry args={[1.68, 48]} />
        <meshBasicMaterial map={vortex} side={DoubleSide} toneMapped={false} />
      </mesh>
      <mesh ref={swirlBack} position={[0, ringY, 0.02]}>
        <circleGeometry args={[1.68, 48]} />
        <meshBasicMaterial map={vortex} side={DoubleSide} transparent opacity={0.45} depthWrite={false} toneMapped={false} />
      </mesh>
      <pointLight position={[0, ringY, 0.8]} color={glow} intensity={6} distance={7} />

      {[-1, 1].map((side) => (
        <group key={side} position-x={side * 2.6}>
          <mesh position-y={0.55} castShadow><boxGeometry args={[0.85, 0.3, 0.85]} /><meshStandardMaterial color="#c9c1aa" /></mesh>
          <mesh position-y={2.05} castShadow><cylinderGeometry args={[0.26, 0.36, 2.7, 4]} /><meshStandardMaterial color={stone} flatShading /></mesh>
          <mesh position-y={3.45}><boxGeometry args={[0.7, 0.14, 0.7]} /><meshStandardMaterial color="#c9c1aa" /></mesh>
          <mesh position={[-side * 0.4, ringY, 0]}><boxGeometry args={[0.5, 0.22, 0.3]} /><meshStandardMaterial color="#c9c1aa" /></mesh>
        </group>
      ))}
      <group ref={crystals}>
        {[-1, 1].map((side) => (
          <mesh key={side} position={[side * 2.6, 3.95, 0]} scale={[1, 1.6, 1]}>
            <octahedronGeometry args={[0.22, 0]} /><meshStandardMaterial color={glow} emissive={glow} emissiveIntensity={1} flatShading />
          </mesh>
        ))}
      </group>
      <mesh ref={keystone} position-y={ringY + 2.8} scale={[1, 1.4, 1]}>
        <octahedronGeometry args={[0.28, 0]} /><meshStandardMaterial color="#f2b632" emissive="#f2b632" emissiveIntensity={0.6} metalness={0.4} roughness={0.3} flatShading />
      </mesh>

      <Board at={[0, 0.85, 3.4]} width={2.6} height={2.6 * 190 / 760} texture={label} depth={0.08} />
      <group ref={sparks}>
        {Array.from({ length: 16 }, (_, i) => <mesh key={i}><boxGeometry args={[1, 1, 1]} /><meshBasicMaterial color={i % 2 ? glow : '#ffffff'} toneMapped={false} /></mesh>)}
      </group>
    </group>
  )
}

/* ---------- Construction site ---------- */

function Dashes({ radius, color }: { radius: number; color: string }) {
  const ref = useRef<InstancedMesh>(null)
  const count = Math.round(radius * 7)
  useLayoutEffect(() => {
    const mesh = ref.current
    if (!mesh) return
    const dummy = new Object3D()
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2
      dummy.position.set(Math.cos(angle) * radius, 0.04, Math.sin(angle) * radius)
      dummy.rotation.set(0, -angle, 0)
      dummy.updateMatrix()
      mesh.setMatrixAt(i, dummy.matrix)
    }
    mesh.instanceMatrix.needsUpdate = true
  }, [radius, count])
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, count]} userData={{ ground: true }}>
      <boxGeometry args={[0.1, 0.06, 0.42]} />
      <meshBasicMaterial color={color} />
    </instancedMesh>
  )
}

const ConstructionSite = memo(function ConstructionSite({ place }: { place: Place }) {
  const cube = useRef<Group>(null)
  useFrame(({ clock }) => {
    if (!cube.current) return
    cube.current.position.y = 2.9 + Math.sin(clock.elapsedTime * 2 + place.x) * 0.2
    cube.current.rotation.set(0.5, clock.elapsedTime * 0.9, 0.3)
  })
  return (
    <group>
      <StaticBoxes roughness={0.7} shadows>
        {place.id === 'gate' ? [-1, 1].map(side => (
          <group key={side} position-x={side * 2.6}>
            {[-1, 1].flatMap(x => [-1, 1].map(z => <Box key={`${x}${z}`} at={[x * 0.6, 1.1, z * 0.9]} size={[0.1, 2.2, 0.1]} color="#f2b632" />))}
            {[0.9, 1.9].map(y => <Box key={y} at={[0, y, 0]} size={[1.3, 0.1, 1.9]} color={wood} />)}
            <mesh position={[0, 0.3, 1.6]} castShadow><coneGeometry args={[0.2, 0.6, 10]} /><meshStandardMaterial color="#ff7a3d" /></mesh>
          </group>
        )) : <>
          {[-1, 1].flatMap((x) => [-1, 1].map((z) => <Box key={`${x}${z}`} at={[x * 1.3, 1.1, z * 0.9]} size={[0.1, 2.2, 0.1]} color="#f2b632" />))}
          {[0.9, 1.9].map((y) => <Box key={y} at={[0, y, 0.9]} size={[2.8, 0.08, 0.3]} color={wood} />)}
          <Box at={[0, 0.12, 0]} size={[2.2, 0.24, 1.4]} color="#c9b98f" />
          {[[-1.9, 1.6], [1.9, 1.6], [0, 2.1]].map(([x, z]) => (
            <mesh key={`${x}${z}`} position={[x, 0.3, z]} castShadow><coneGeometry args={[0.2, 0.6, 10]} /><meshStandardMaterial color="#ff7a3d" /></mesh>
          ))}
        </>}
      </StaticBoxes>
      <group ref={cube}>
        <mesh castShadow>
          <boxGeometry args={[0.7, 0.7, 0.7]} />
          <meshStandardMaterial color={place.color} emissive={place.color} emissiveIntensity={0.3} roughness={0.4} />
        </mesh>
      </group>
    </group>
  )
})

function FocusPulse({ radius, color }: { radius: number; color: string }) {
  const ring = useRef<Mesh>(null)
  useFrame(({ clock }) => {
    if (!ring.current) return
    const t = (clock.elapsedTime * 0.8) % 1
    ring.current.scale.setScalar(1 + t * 0.25)
    ;(ring.current.material as { opacity: number }).opacity = 0.6 * (1 - t)
  })
  return (
    <mesh ref={ring} rotation-x={-Math.PI / 2} position-y={plotOutlineY + 0.025}>
      <ringGeometry args={[radius, radius + 0.25, 48]} />
      <meshBasicMaterial color={color} transparent opacity={0.6} depthWrite={false} />
    </mesh>
  )
}


/* ---------- Compounds: everything that turns a building into a place ---------- */

function FlowerBed({ at, width = 2.4, depth = 0.9, colors = ['#ffb3c7', '#ffd84d', '#c9b8ff'] }: {
  at: [number, number, number]; width?: number; depth?: number; colors?: string[]
}) {
  return (
    <group position={at}>
      <Box at={[0, 0.15, 0]} size={[width, 0.3, depth]} color="#8a5a3a" />
      <Box at={[0, 0.32, 0]} size={[width - 0.15, 0.06, depth - 0.15]} color="#5f9e42" />
      {Array.from({ length: Math.round(width * 2.5) }, (_, i) => (
        <mesh key={i} position={[(i / Math.round(width * 2.5) - 0.5) * (width - 0.4) + 0.1, 0.45, ((i % 2) - 0.5) * (depth - 0.4)]}>
          <icosahedronGeometry args={[0.13, 0]} /><meshStandardMaterial color={colors[i % colors.length]} />
        </mesh>
      ))}
    </group>
  )
}

function Hedge({ at, length, rotation = 0 }: { at: [number, number, number]; length: number; rotation?: number }) {
  return (
    <mesh position={[at[0], at[1] + 0.45, at[2]]} rotation-y={rotation} castShadow receiveShadow>
      <boxGeometry args={[length, 0.9, 0.7]} /><meshStandardMaterial color="#4f9a4a" roughness={0.95} />
    </mesh>
  )
}

function Bench({ at, rotation = 0 }: { at: [number, number, number]; rotation?: number }) {
  return (
    <group position={at} rotation-y={rotation}>
      <Box at={[0, 0.42, 0]} size={[1.4, 0.1, 0.45]} color="#a87447" />
      <Box at={[0, 0.75, -0.2]} size={[1.4, 0.4, 0.08]} color="#a87447" />
      {[-0.55, 0.55].map((x) => <Box key={x} at={[x, 0.2, 0]} size={[0.08, 0.4, 0.4]} color={ink} />)}
    </group>
  )
}

function Pad({ radius, color }: { radius: number; color?: string }) {
  return (
    <group>
      <mesh position-y={-0.15} receiveShadow userData={{ ground: true }}><cylinderGeometry args={[radius, radius + 0.15, 0.4, 40]} /><meshStandardMaterial color="#efe6cf" /></mesh>
      {color && <mesh position-y={plotOutlineY} rotation-x={-Math.PI / 2} userData={{ ground: true }}><ringGeometry args={[radius - 0.35, radius - 0.1, 40]} /><meshStandardMaterial color={color} /></mesh>}
    </group>
  )
}

function GateCompound({ showPlanters = true }: { showPlanters?: boolean }) {
  return (
    <group>
      {showPlanters && <>
        <FlowerBed at={[-4.4, 0, 0.6]} />
        <FlowerBed at={[4.4, 0, 0.6]} colors={['#ff8a5b', '#fff7d6', '#4f8ff0']} />
      </>}
      {[-4.2, -2.6, 2.6, 4.2].map((x) => <Flag key={x} at={[x, 0, -1.8]} color={x < 0 ? '#4f8ff0' : '#f2b632'} height={2.2} />)}
      <Bench at={[-3.6, 0, 2.6]} rotation={0.3} />
      <Bench at={[3.6, 0, 2.6]} rotation={-0.3} />
    </group>
  )
}

function WorkshopCompound({ options }: { options: PlaceOptions }) {
  const hook = useRef<Group>(null)
  useFrame(({ clock }) => { if (hook.current) hook.current.rotation.z = Math.sin(clock.elapsedTime * 1.2) * 0.25 })
  const colorAt = (i: number) => options.color === 'rainbow' || !options.color ? rainbow[i % rainbow.length] : paints[options.color]
  return (
    <group>
      {Array.from({ length: 16 }, (_, i) => (
        <Box key={i} at={[-5.2 + (i % 4) * 0.8, compoundPavingY / 2, -1.2 + Math.floor(i / 4) * 0.8]} size={[0.78, compoundPavingY, 0.78]} color={(i + Math.floor(i / 4)) % 2 ? colorAt(i) : cream} />
      ))}
      <group position={[-4.6, 0, -3.4]}>
        <Box at={[0, 2.4, 0]} size={[0.3, 4.8, 0.3]} color="#f2b632" />
        <Box at={[1.4, 4.7, 0]} size={[3.6, 0.25, 0.25]} color="#f2b632" />
        <Box at={[-0.5, 4.7, 0]} size={[0.8, 0.5, 0.5]} color={ink} />
        <group ref={hook} position={[2.8, 4.6, 0]}>
          <Box at={[0, -0.9, 0]} size={[0.04, 1.8, 0.04]} color={ink} />
          <Brick at={[0, -1.95, 0]} color={colorAt(3)} size={[0.7, 0.4, 0.7]} />
        </group>
      </group>
      <group position={[4.4, 0, -0.6]}>
        <Box at={[0, 0.5, 0]} size={[1.8, 0.1, 0.9]} color="#a87447" />
        {[-0.8, 0.8].map((x) => <Box key={x} at={[x, 0.25, 0]} size={[0.1, 0.5, 0.8]} color={ink} />)}
        <Brick at={[-0.3, 0.7, 0]} color={colorAt(1)} size={[0.5, 0.3, 0.5]} />
        <Brick at={[0.4, 0.7, 0.1]} color={colorAt(4)} size={[0.4, 0.3, 0.4]} />
      </group>
    </group>
  )
}

function AtelierCompound() {
  return (
    <group>
      {[-1, 0, 1].map((i) => (
        <group key={i} position={[-4.4, 0, i * 1.5]}>
          <Box at={[0, 0.35, 0]} size={[0.1, 0.7, 0.1]} color={ink} />
          <Box at={[0, 0.8, 0]} size={[1.6, 0.08, 1.1]} color="#2c4a8a" rotation={[0, 0, 0.5]} />
        </group>
      ))}
      <mesh position={[0, compoundPaintY, 2.9]} rotation-x={-Math.PI / 2}><ringGeometry args={[1.2, 2.2, 40]} /><meshStandardMaterial color="#c9a6ff" /></mesh>
      <mesh position={[0, compoundStripeY, 2.9]} rotation-x={-Math.PI / 2}><ringGeometry args={[1.66, 1.74, 40]} /><meshStandardMaterial color="#ffffff" /></mesh>
      {[[4, 1], [4.4, -0.8]].map(([x, z]) => (
        <group key={x} position={[x, 0, z]}>
          <mesh position-y={0.08}><cylinderGeometry args={[0.6, 0.6, 0.16, 20]} /><meshStandardMaterial color="#2fb6a3" emissive="#2fb6a3" emissiveIntensity={0.35} /></mesh>
          <mesh position-y={0.17} rotation-x={-Math.PI / 2}><ringGeometry args={[0.3, 0.42, 20]} /><meshBasicMaterial color="#c5ef5a" /></mesh>
        </group>
      ))}
    </group>
  )
}

function ArenaCompound({ options, onArena }: { options: PlaceOptions; onArena?: () => void }) {
  const flag = paints[options.color] ?? paints.sun
  return (
    <group>
      <mesh position-y={compoundPaintY} rotation-x={-Math.PI / 2} scale={[1.18, 1, 1]}><ringGeometry args={[3.6, 4.7, 48]} /><meshStandardMaterial color="#e07a5f" /></mesh>
      {[3.95, 4.35].map((r) => (
        <mesh key={r} position-y={compoundStripeY} rotation-x={-Math.PI / 2} scale={[1.18, 1, 1]}><ringGeometry args={[r, r + 0.05, 48]} /><meshBasicMaterial color="#ffffff" /></mesh>
      ))}
      <group position={[0, 0, -5.4]}>
        {[0, 1, 2].map((i) => <Box key={i} at={[0, 0.25 + i * 0.4, -i * 0.5]} size={[5, 0.4, 0.6]} color={i % 2 ? flag : cream} />)}
      </group>
      <group position={[2.8, 0, 3.6]} rotation-y={-0.18} onClick={onArena && ((event) => { event.stopPropagation(); onArena() })}>
        {[-0.74, 0.74].map((x) => <Box key={x} at={[x, 0.65, 0]} size={[0.1, 1.3, 0.14]} color={wood} />)}
        <SignText text="PLAY ARENA" at={[0, 1.34, 0.07]} width={2.2} color="#c5ef5a" />
      </group>
    </group>
  )
}

function ClubhouseCompound() {
  const swings = useRef<Group>(null)
  useFrame(({ clock }) => {
    swings.current?.children.forEach((seat, i) => { seat.rotation.x = Math.sin(clock.elapsedTime * 2 + i * 1.3) * 0.5 })
  })
  return (
    <group>
      <group position={[-4.8, 0, 0.6]}>
        <Box at={[0, compoundPavingY / 2, 0]} size={[3, compoundPavingY, 4.2]} color="#4f8ff0" />
        <Box at={[0, compoundPavingY + 0.01, 0]} size={[2.7, 0.02, 0.06]} color="#fff" />
        <mesh position={[0, compoundPavingY + 0.03, 0]} rotation-x={-Math.PI / 2}><ringGeometry args={[0.5, 0.56, 24]} /><meshBasicMaterial color="#fff" /></mesh>
        <Box at={[0, 1.2, -1.9]} size={[0.1, 2.4, 0.1]} color={ink} />
        <Box at={[0, 2.3, -1.7]} size={[0.9, 0.6, 0.06]} color="#fff" />
        <mesh position={[0, 2.05, -1.45]} rotation-x={Math.PI / 2}><torusGeometry args={[0.22, 0.03, 6, 16]} /><meshStandardMaterial color="#ff7a3d" /></mesh>
      </group>
      <group position={[4.6, 0, 0]}>
        {[-1, 1].map((side) => <Box key={side} at={[side * 1.2, 1.1, 0]} size={[0.1, 2.2, 0.1]} color="#e2554f" rotation={[0, 0, side * 0.08]} />)}
        <Box at={[0, 2.2, 0]} size={[2.6, 0.12, 0.12]} color="#e2554f" />
        <group ref={swings} position-y={2.15}>
          {[-0.55, 0.55].map((x) => (
            <group key={x} position-x={x}>
              <Box at={[0, -0.75, 0]} size={[0.03, 1.5, 0.03]} color={ink} />
              <Box at={[0, -1.5, 0]} size={[0.5, 0.06, 0.3]} color="#f2b632" />
            </group>
          ))}
        </group>
      </group>
      <group position={[4.2, 0, 3.4]} rotation-y={-0.5}>
        <Box at={[0, 0.9, -1]} size={[0.9, 1.8, 0.9]} color="#a58bff" />
        <Box at={[0, 0.55, 0.4]} size={[0.8, 0.08, 2.4]} color="#f2b632" rotation={[0.62, 0, 0]} />
      </group>
    </group>
  )
}

function CafeCompound({ options }: { options: PlaceOptions }) {
  const stripe = paints[options.color] ?? paints.coral
  return (
    <group>
      {[-4.4, 4.4].map((x, i) => (
        <group key={x} position={[x, 0, 0.6]}>
          <Box at={[0, 0.5, 0]} size={[1.6, 1, 1]} color={cream} />
          {[-0.6, 0.6].map((dx) => <Box key={dx} at={[dx, 1.3, 0.35]} size={[0.07, 1.6, 0.07]} color={ink} />)}
          {Array.from({ length: 4 }, (_, k) => <Box key={k} at={[-0.6 + k * 0.4, 2.1, 0.2]} size={[0.4, 0.06, 1.2]} color={(k + i) % 2 ? '#fffaf0' : stripe} rotation={[0.25, 0, 0]} />)}
          {[0, 1, 2].map((k) => <mesh key={k} position={[-0.45 + k * 0.45, 1.1, 0.2]}><sphereGeometry args={[0.16, 8, 6]} /><meshStandardMaterial color={['#ff8a5b', '#8fd14f', '#f2b632'][k]} /></mesh>)}
        </group>
      ))}
      <FlowerBed at={[0, 0, -2.4]} width={3.2} depth={0.6} colors={[stripe, '#fff7d6']} />
    </group>
  )
}

function ParkCompound({ showPlanters = true }: { showPlanters?: boolean }) {
  return (
    <group>
      <Hedge at={[-4.6, 0, 0]} length={3.6} rotation={Math.PI / 2} />
      <Hedge at={[4.6, 0, 0]} length={3.6} rotation={Math.PI / 2} />
      <Hedge at={[-2.6, 0, -4.2]} length={3} rotation={0.4} />
      <Hedge at={[2.6, 0, -4.2]} length={3} rotation={-0.4} />
      {showPlanters && <>
        <FlowerBed at={[-3.6, 0, 3.6]} width={1.8} />
        <FlowerBed at={[3.6, 0, 3.6]} width={1.8} colors={['#ff8a5b', '#c9b8ff']} />
      </>}
      <Tree at={[-4.8, 0, -3.4]} scale={0.6} variant={0} />
      <Tree at={[4.8, 0, -3.4]} scale={0.55} variant={2} />
    </group>
  )
}

function PortalCompound({ options }: { options: PlaceOptions }) {
  const glow = paints[options.color] ?? paints.lime
  const orbs = useRef<Group>(null)
  useFrame(({ clock }) => {
    orbs.current?.children.forEach((orb, i) => {
      orb.position.y = 2.5 + Math.sin(clock.elapsedTime * 2 + i) * 0.2
      orb.rotation.y = clock.elapsedTime * 1.2 + i
    })
  })
  // Starting at 0° leaves the front (+z, where the bridge lands) between two pillars.
  const spots = Array.from({ length: 6 }, (_, i) => (i / 6) * Math.PI * 2).map((a) => [Math.cos(a) * 5, Math.sin(a) * 5] as const)
  return (
    <group>
      {spots.map(([x, z], i) => (
        <group key={i} position={[x, 0, z]}>
          <mesh position-y={0.12} castShadow><boxGeometry args={[0.8, 0.24, 0.8]} /><meshStandardMaterial color="#c9c1aa" /></mesh>
          <mesh position-y={1.1} castShadow><cylinderGeometry args={[0.2, 0.3, 1.8, 4]} /><meshStandardMaterial color="#e8dfc8" flatShading /></mesh>
          <mesh position-y={2.05}><boxGeometry args={[0.55, 0.12, 0.55]} /><meshStandardMaterial color="#c9c1aa" /></mesh>
        </group>
      ))}
      <group ref={orbs}>
        {spots.map(([x, z], i) => (
          <mesh key={i} position={[x, 2.5, z]}>
            <octahedronGeometry args={[0.26, 0]} /><meshStandardMaterial color={glow} emissive={glow} emissiveIntensity={0.9} flatShading />
          </mesh>
        ))}
      </group>
    </group>
  )
}

const compounds: Partial<Record<Place['id'], (props: { options: PlaceOptions; onArena?: () => void; showPlanters?: boolean }) => ReactNode>> = {
  gate: GateCompound, workshop: WorkshopCompound, lab: () => <AtelierCompound />, arena: ArenaCompound,
  school: () => <ClubhouseCompound />, cafe: CafeCompound, park: ParkCompound, portal: PortalCompound,
}

const buildings = { gate: Gate, workshop: Workshop, lab: Atelier, arena: Arena, school: Clubhouse, cafe: Cafe, park: Park, portal: Portal }

export function PlaceSite({ place, options, blockId, highlighted, onBuildComplete, onArena }: {
  place: Place; options?: PlaceOptions; blockId?: string; highlighted: boolean; onBuildComplete?: () => void; onArena?: () => void
}) {
  const Building = buildings[place.id]
  const Compound = compounds[place.id]
  return (
    <>
      {options ? <Pad radius={place.radius} color={place.color} /> : <Dashes radius={place.radius} color="#fffdf2" />}
      {highlighted && <FocusPulse radius={place.radius} color={place.color} />}
      {options ? (
        <group key={blockId}>
          <Grow><Building options={options} /></Grow>
          {Compound && <Grow delay={0.25}><Compound options={options} onArena={onArena} /></Grow>}
          <Puff color={place.color} onComplete={onBuildComplete} />
        </group>
      ) : <ConstructionSite place={place} />}
    </>
  )
}

/** A building with its garden, without the build-on-a-plot extras. Used by the island editor. */
export function PlaceModel({ id, options }: { id: Place['id']; options: PlaceOptions }) {
  const Building = buildings[id]
  const Compound = compounds[id]
  return <><Building options={options} />{Compound && <Compound options={options} showPlanters={false} />}</>
}

export { Bench, Box, Flag, FlowerBed, Hedge, Pad, SignText }
