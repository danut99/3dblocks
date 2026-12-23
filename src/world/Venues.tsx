import { useMemo, useRef } from 'react'
import { createPortal, useFrame, useThree } from '@react-three/fiber'
import { DoubleSide, Float32BufferAttribute, IcosahedronGeometry, Quaternion, Shape, Vector2, Vector3 } from 'three'
import type { Group, Mesh } from 'three'
import { Bench, Box, Flag, Pad, SignText } from './Buildings'
import { kicker } from './kicker'
import { cream, ink } from './labels'

/* Sports grounds and village buildings for the island editor, in the same toy style as the main island. */

const line = '#fbfdf5'
const gable = new Shape([new Vector2(-1.45, 0), new Vector2(1.45, 0), new Vector2(0, 1.02)])

/** A flat white pitch marking. */
function Line({ at, size }: { at: [number, number]; size: [number, number] }) {
  return <Box at={[at[0], 0.034, at[1]]} size={[size[0], 0.01, size[1]]} color={line} />
}

/** A flat white arc on the ground; `start`/`length` are ring-geometry angles (x right, -z up). */
function Arc({ at, radius, start = 0, length = Math.PI * 2 }: { at: [number, number]; radius: number; start?: number; length?: number }) {
  return (
    <mesh rotation-x={-Math.PI / 2} position={[at[0], 0.041, at[1]]}>
      <ringGeometry args={[radius - 0.06, radius + 0.06, 40, 1, start, length]} /><meshBasicMaterial color={line} />
    </mesh>
  )
}

/** A darker mown patch laid over the stripes. */
function Shade({ at, size, round }: { at: [number, number]; size: [number, number]; round?: boolean }) {
  return (
    <mesh rotation-x={-Math.PI / 2} position={[at[0], 0.031, at[1]]}>
      {round ? <circleGeometry args={[size[0], 40]} /> : <planeGeometry args={size} />}
      <meshBasicMaterial color="#1d5e1a" transparent opacity={0.16} depthWrite={false} />
    </mesh>
  )
}

/** A goal on the line at x = 0, its net reaching out towards +x. */
function Goal() {
  const posts = '#ffffff'
  const cord = '#e8efe6'
  return (
    <group>
      {[-1.2, 1.2].map((z) => <Box key={z} at={[0, 0.52, z]} size={[0.1, 1.04, 0.1]} color={posts} />)}
      <Box at={[0, 1.04, 0]} size={[0.1, 0.1, 2.5]} color={posts} />
      {[-1.2, 1.2].map((z) => <Box key={'s' + z} at={[0.35, 0.03, z]} size={[0.7, 0.05, 0.05]} color={posts} />)}
      {[-1.2, 1.2].map((z) => <Box key={'b' + z} at={[0.7, 0.5, z]} size={[0.05, 1, 0.05]} color={posts} />)}
      {[-1.2, 1.2].map((z) => <Box key={'t' + z} at={[0.35, 0.99, z]} size={[0.7, 0.04, 0.04]} color={cord} />)}
      {Array.from({ length: 9 }, (_, i) => <Box key={'v' + i} at={[0.7, 0.5, -1.2 + i * 0.3]} size={[0.02, 1, 0.02]} color={cord} />)}
      {[0.25, 0.5, 0.75, 1].map((y) => <Box key={'h' + y} at={[0.7, y, 0]} size={[0.02, 0.02, 2.4]} color={cord} />)}
      {[0.23, 0.47].map((x) => <Box key={'r' + x} at={[x, 1, 0]} size={[0.02, 0.02, 2.4]} color={cord} />)}
      <mesh position={[0.35, 0.52, 0]}>
        <boxGeometry args={[0.7, 1.02, 2.4]} />
        <meshStandardMaterial color="#ffffff" transparent opacity={0.16} depthWrite={false} />
      </mesh>
    </group>
  )
}

/** A floodlight on a tall pole, its lamp head tilted towards the centre spot. */
function Floodlight({ at, facing }: { at: [number, number]; facing: number }) {
  const pole = '#26365c'
  return (
    <group position={[at[0], 0, at[1]]} rotation-y={facing}>
      <mesh position-y={0.1}><cylinderGeometry args={[0.18, 0.22, 0.2, 8]} /><meshStandardMaterial color="#c9c1aa" /></mesh>
      <mesh position-y={2.1} castShadow><cylinderGeometry args={[0.06, 0.09, 4.2, 8]} /><meshStandardMaterial color={pole} /></mesh>
      <group position={[0, 4.25, 0.08]} rotation-x={0.55}>
        <Box at={[0, 0, 0]} size={[0.95, 0.55, 0.12]} color={pole} />
        {[-0.22, 0.22].flatMap((x) => [-0.12, 0.12].map((y) => (
          <mesh key={`${x}${y}`} position={[x, y, 0.065]}><planeGeometry args={[0.38, 0.2]} /><meshBasicMaterial color="#fff6c8" toneMapped={false} /></mesh>
        )))}
      </group>
    </group>
  )
}

/** A low three-step stand with coloured seats, running along x and rising towards -z. */
function Stand({ length, color }: { length: number; color: string }) {
  const seats = Math.floor(length / 0.5)
  return (
    <group>
      {[0, 1, 2].map((step) => (
        <group key={step} position={[0, 0, -step * 0.3]}>
          <Box at={[0, 0.13 + step * 0.13, 0]} size={[length, 0.26 + step * 0.26, 0.3]} color="#e4dcc6" />
          {Array.from({ length: seats }, (_, i) => (
            <Box key={i} at={[-length / 2 + 0.25 + i * 0.5, 0.31 + step * 0.26, 0.03]} size={[0.36, 0.1, 0.2]} color={(i + step) % 4 ? color : '#fbf6e9'} />
          ))}
        </group>
      ))}
    </group>
  )
}

/** A team shelter: a bench under a clear roof, open towards +z. */
function Dugout({ color }: { color: string }) {
  return (
    <group>
      <Box at={[0, 0.04, 0]} size={[2, 0.08, 0.75]} color="#c9c1aa" />
      <Box at={[0, 0.6, -0.33]} size={[2, 1.1, 0.06]} color={color} />
      {[-0.98, 0.98].map((x) => <Box key={x} at={[x, 0.6, 0]} size={[0.05, 1.1, 0.7]} color={color} />)}
      <Box at={[0, 1.18, 0.02]} size={[2.06, 0.05, 0.8]} color="#bfe6ff" rotation={[0.12, 0, 0]} />
      <Box at={[0, 0.4, -0.15]} size={[1.8, 0.08, 0.3]} color="#fbf6e9" />
    </group>
  )
}

/** A classic black-and-white football: a round mesh with twelve dark pentagon patches, flat-shaded. */
const footballGeometry = (() => {
  const geometry = new IcosahedronGeometry(1, 5)
  const corners = new IcosahedronGeometry(1, 0).getAttribute('position')
  const patches: Vector3[] = []
  for (let i = 0; i < corners.count; i++) {
    const v = new Vector3().fromBufferAttribute(corners, i)
    if (!patches.some((p) => p.distanceTo(v) < 1e-3)) patches.push(v)
  }
  const position = geometry.getAttribute('position')
  const colors: number[] = []
  const a = new Vector3()
  const b = new Vector3()
  const c = new Vector3()
  for (let i = 0; i < position.count; i += 3) {
    a.fromBufferAttribute(position, i); b.fromBufferAttribute(position, i + 1); c.fromBufferAttribute(position, i + 2)
    const centre = a.add(b).add(c).normalize()
    const dark = patches.some((p) => p.dot(centre) > 0.95)
    const tone = dark ? 0.1 : 0.97
    for (let k = 0; k < 3; k++) colors.push(tone, tone, tone)
  }
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3))
  return geometry
})()

const ballRadius = 0.3
const goalMouth = 1.1
const netDepth = 0.62

/**
 * A ball the explorer can kick around the pitch while playing. It works in the field's own frame (x along the pitch),
 * where `scale` stretches x and z, so its footprint there is `ballRadius / scale`.
 */
function KickBall({ scale }: { scale: number }) {
  const holder = useRef<Group>(null)
  const ball = useRef<Mesh>(null)
  const cheer = useRef<Group>(null)
  const state = useRef({ x: 1.3, z: 0.9, y: 0, vx: 0, vz: 0, vy: 0, goal: 0, cooldown: 0, px: NaN, pz: NaN })
  const tools = useMemo(() => ({ v: new Vector3(), axis: new Vector3(), turn: new Quaternion() }), [])
  const { scene, camera } = useThree()
  useFrame(({ clock }, delta) => {
    const group = holder.current
    const field = group?.parent
    if (!group || !field || !ball.current) return
    const dt = Math.min(delta, 0.05)
    const s = state.current
    const r = ballRadius / scale
    const halfX = 8.55
    const halfZ = 4.75
    s.cooldown = Math.max(0, s.cooldown - dt)

    if (kicker.active && s.goal === 0) {
      const { v } = tools
      field.worldToLocal(v.set(kicker.x, 0, kicker.z))
      const pvx = Number.isNaN(s.px) ? 0 : (v.x - s.px) / dt
      const pvz = Number.isNaN(s.pz) ? 0 : (v.z - s.pz) / dt
      s.px = v.x; s.pz = v.z
      const reach = r + 0.32 / scale
      const dx = s.x - v.x
      const dz = s.z - v.z
      const gap = Math.hypot(dx, dz)
      if (gap < reach && s.y < 0.6) {
        const run = Math.hypot(pvx, pvz)
        let nx = gap > 1e-4 ? dx / gap : pvx / (run || 1)
        let nz = gap > 1e-4 ? dz / gap : pvz / (run || 1)
        if (run > 0.5) {
          // Mostly where the explorer is running, nudged by which side of the ball they hit.
          nx = nx * 0.45 + (pvx / run) * 0.55
          nz = nz * 0.45 + (pvz / run) * 0.55
          const n = Math.hypot(nx, nz) || 1
          nx /= n; nz /= n
        }
        if (s.cooldown === 0) {
          const power = run > 0.5 ? 5 + run * 1.15 : 1.6
          s.vx = nx * power
          s.vz = nz * power
          s.vy = run > 0.5 ? 2.2 + run * 0.18 : 0
          s.cooldown = 0.3
          if (run > 0.5) kicker.kicked = true
        }
        s.x = v.x + nx * reach
        s.z = v.z + nz * reach
      }
    } else if (!kicker.active) { s.px = NaN; s.pz = NaN }

    s.x += s.vx * dt
    s.z += s.vz * dt
    s.vy -= 16 * dt
    s.y += s.vy * dt
    if (s.y <= 0) { s.y = 0; s.vy = s.vy < -1.2 ? -s.vy * 0.45 : 0 }
    const drag = Math.exp(-(s.y > 0 ? 0.25 : 1.05) * dt)
    s.vx *= drag; s.vz *= drag

    const inMouth = Math.abs(s.z) < goalMouth - r && s.y < 1.0 * scale - ballRadius
    if (s.goal === 0 && Math.abs(s.x) > 7.4 && inMouth) s.goal = 2.6
    if (s.goal > 0) {
      // In the net: soak up the speed and keep it between the posts, then put it back on the centre spot.
      const side = Math.sign(s.x)
      if (Math.abs(s.x) > 7.4 + netDepth - r) { s.x = side * (7.4 + netDepth - r); s.vx *= -0.2 }
      if (Math.abs(s.z) > goalMouth - r) { s.z = Math.sign(s.z) * (goalMouth - r); s.vz *= -0.2 }
      s.vx *= Math.exp(-3 * dt); s.vz *= Math.exp(-3 * dt)
      s.goal = Math.max(0, s.goal - dt)
      if (s.goal === 0) Object.assign(s, { x: 0, z: 0, y: 2.2, vx: 0, vz: 0, vy: 0 })
    } else {
      if (Math.abs(s.x) > halfX - r) { s.x = Math.sign(s.x) * (halfX - r); s.vx *= -0.6 }
      if (Math.abs(s.z) > halfZ - r) { s.z = Math.sign(s.z) * (halfZ - r); s.vz *= -0.6 }
      for (const px of [-7.4, 7.4]) for (const pz of [-1.2, 1.2]) {
        const ex = s.x - px
        const ez = s.z - pz
        const d = Math.hypot(ex, ez)
        const hit = r + 0.06
        if (d < hit && d > 1e-4) {
          s.x = px + (ex / d) * hit; s.z = pz + (ez / d) * hit
          const along = (s.vx * ex + s.vz * ez) / d
          if (along < 0) { s.vx -= 1.7 * along * ex / d; s.vz -= 1.7 * along * ez / d }
        }
      }
    }

    group.position.set(s.x, ballRadius + 0.03 + s.y, s.z)
    const speed = Math.hypot(s.vx * scale, s.vz * scale)
    if (speed > 1e-3) {
      const { axis, turn } = tools
      axis.set(s.vz, 0, -s.vx).normalize()
      ball.current.quaternion.premultiply(turn.setFromAxisAngle(axis, (speed * dt) / ballRadius))
    }
    if (cheer.current) {
      cheer.current.visible = s.goal > 0
      if (s.goal > 0) {
        // Lives in world space, above the crossbar of the goal that was scored in, always facing the camera.
        const pop = Math.min(1, (2.6 - s.goal) * 4)
        field.localToWorld(tools.v.set(Math.sign(s.x) * 7.4, 1.04 * scale + 1.1 + Math.sin(clock.elapsedTime * 6) * 0.12, 0))
        cheer.current.position.copy(tools.v)
        cheer.current.quaternion.copy(camera.quaternion)
        cheer.current.scale.setScalar(pop)
      }
    }
  })
  return (
    <>
      <group ref={holder}>
        <group scale={[1 / scale, 1, 1 / scale]}>
          <mesh ref={ball} geometry={footballGeometry} scale={ballRadius} castShadow>
            <meshStandardMaterial vertexColors flatShading roughness={0.45} />
          </mesh>
        </group>
      </group>
      {createPortal(
        <group ref={cheer} visible={false}>
          <SignText text="GOAL!" at={[0, 0, 0]} width={2.6} color="#f2b632" textColor={ink} />
        </group>,
        scene,
      )}
    </>
  )
}

/** `scale` is the field's x/z stretch: upright props undo it to keep their shape, goals and the stand grow evenly with it. */
export function FootballField({ name, color = '#e2554f', scale = 1 }: { name: string; color?: string; scale?: number }) {
  const goalX = 7.4
  const edgeZ = 4.6
  const upright = [1 / scale, 1, 1 / scale] as const
  const even = [1, scale, 1] as const
  return (
    <group>
      <Box at={[0, 0.01, 0]} size={[17.4, 0.02, 11.6]} color="#ead9b8" />
      {[-1, 1].map((side) => <Box key={'kz' + side} at={[0, 0.05, side * 5.75]} size={[17.4, 0.1, 0.1]} color="#d8c49c" />)}
      {[-1, 1].map((side) => <Box key={'kx' + side} at={[side * 8.65, 0.05, 0]} size={[0.1, 0.1, 11.6]} color="#d8c49c" />)}
      {Array.from({ length: 10 }, (_, i) => (
        <Box key={i} at={[-6.93 + i * 1.54, 0.025, 0]} size={[1.54, 0.01, 9.6]} color={i % 2 ? '#5db54b' : '#6cc45a'} />
      ))}
      <Shade at={[0, 0]} size={[1.4, 0]} round />
      <Line at={[0, -edgeZ]} size={[goalX * 2 + 0.12, 0.12]} />
      <Line at={[0, edgeZ]} size={[goalX * 2 + 0.12, 0.12]} />
      <Line at={[-goalX, 0]} size={[0.12, edgeZ * 2]} />
      <Line at={[goalX, 0]} size={[0.12, edgeZ * 2]} />
      <Line at={[0, 0]} size={[0.12, edgeZ * 2]} />
      <Arc at={[0, 0]} radius={1.4} />
      <mesh rotation-x={-Math.PI / 2} position-y={0.042}><circleGeometry args={[0.12, 16]} /><meshBasicMaterial color={line} /></mesh>
      {[-1, 1].map((side) => (
        <group key={side}>
          <Shade at={[side * (goalX - 1.2), 0]} size={[2.4, 5.6]} />
          <Line at={[side * (goalX - 2.4), 0]} size={[0.12, 5.6]} />
          {[-1, 1].map((z) => <Line key={z} at={[side * (goalX - 1.2), z * 2.8]} size={[2.4, 0.12]} />)}
          <Line at={[side * (goalX - 0.8), 0]} size={[0.12, 2.8]} />
          {[-1, 1].map((z) => <Line key={'g' + z} at={[side * (goalX - 0.4), z * 1.4]} size={[0.8, 0.12]} />)}
          <mesh rotation-x={-Math.PI / 2} position={[side * (goalX - 1.6), 0.042, 0]}><circleGeometry args={[0.09, 12]} /><meshBasicMaterial color={line} /></mesh>
          <Arc at={[side * (goalX - 1.6), 0]} radius={1.35} start={(side > 0 ? Math.PI : 0) - 0.94} length={1.88} />
          {[-1, 1].map((end) => (
            <group key={'c' + end}>
              <Arc at={[side * goalX, end * edgeZ]} radius={0.35} start={Math.atan2(end, -side) - Math.PI / 4} length={Math.PI / 2} />
              <group position={[side * goalX, 0.03, end * edgeZ]} scale={upright}><Flag at={[0, 0, 0]} color={color} height={0.95} /></group>
              <group position={[side * 8.3, 0, end * 5.35]} scale={upright}><Floodlight at={[0, 0]} facing={Math.atan2(-side * 8.3, -end * 5.35)} /></group>
            </group>
          ))}
          <group position-x={side * goalX} rotation-y={side > 0 ? 0 : Math.PI} scale={even}><Goal /></group>
          <group position={[side * 2.4, 0, 5.2]} scale={upright}><group rotation-y={Math.PI}><Dugout color={color} /></group></group>
        </group>
      ))}
      <KickBall scale={scale} />
      <group position-z={-4.95} scale={even}><Stand length={9} color={color} /></group>
      <group position-z={-5.75} scale={upright}>
        {[-2.3, 2.3].map((x) => <Box key={x} at={[x, 1.05, 0]} size={[0.12, 2.1, 0.12]} color={ink} />)}
        <SignText text={name.toUpperCase()} at={[0, 2.2, 0]} width={4.8} color={color} textColor={cream} />
      </group>
    </group>
  )
}

const clay = '#dd5a43'
const surround = '#f4a197'
const teal = '#1f9c9c'

/** A white tennis net: a grid of thin cords between two teal posts, with a top tape. */
function TennisNet({ span }: { span: number }) {
  const cords = Math.round(span / 0.42)
  return (
    <group>
      {[-1, 1].map((side) => <Box key={side} at={[0, 0.6, side * (span / 2 + 0.1)]} size={[0.14, 1.2, 0.14]} color={teal} />)}
      {Array.from({ length: cords + 1 }, (_, i) => (
        <Box key={'v' + i} at={[0, 0.58, -span / 2 + (i * span) / cords]} size={[0.03, 0.9, 0.03]} color={line} />
      ))}
      {[0.2, 0.45, 0.7].map((y) => <Box key={'h' + y} at={[0, y, 0]} size={[0.03, 0.03, span]} color={line} />)}
      <Box at={[0, 1.02, 0]} size={[0.06, 0.1, span]} color={line} />
    </group>
  )
}

function UmpireChair() {
  return (
    <group>
      {[-0.35, 0.35].flatMap((x) => [-0.35, 0.35].map((z) => <Box key={x + '' + z} at={[x, 1.1, z]} size={[0.09, 2.2, 0.09]} color={line} />))}
      {[0.6, 1.2].map((y) => <Box key={y} at={[0, y, 0.35]} size={[0.8, 0.07, 0.07]} color={line} />)}
      <Box at={[0, 2.22, 0]} size={[0.85, 0.1, 0.85]} color={line} />
      <Box at={[0, 2.4, 0]} size={[0.62, 0.26, 0.6]} color={clay} />
      <Box at={[0, 2.85, -0.3]} size={[0.62, 0.7, 0.1]} color={clay} />
      {[-0.32, 0.32].map((x) => <Box key={x} at={[x, 2.55, 0]} size={[0.07, 0.07, 0.62]} color={line} />)}
    </group>
  )
}

function WhiteBench() {
  return (
    <group>
      <Box at={[0, 0.48, 0]} size={[2.3, 0.1, 0.5]} color={line} />
      {[-1, 1].map((side) => <Box key={side} at={[side * 1.0, 0.24, 0]} size={[0.08, 0.48, 0.42]} color={line} />)}
    </group>
  )
}

function BallBox() {
  return (
    <group>
      <Box at={[0, 0.2, 0]} size={[0.6, 0.4, 0.45]} color="#2f8f3a" />
      {[-0.15, 0.05, 0.18].map((x, i) => (
        <mesh key={x} position={[x, 0.42, (i - 1) * 0.1]}><sphereGeometry args={[0.08, 8, 6]} /><meshStandardMaterial color="#e6f24a" /></mesh>
      ))}
    </group>
  )
}

/** A clay tennis court on a salmon surround, laid out along x with the net across the middle. */
export function TennisCourt({ name }: { name: string; color?: string }) {
  return (
    <group>
      <Box at={[0, 0.01, 0]} size={[26, 0.02, 15]} color={surround} />
      {[-1, 1].map((side) => <Box key={'cz' + side} at={[0, 0.012, side * 7.55]} size={[26.2, 0.024, 0.2]} color={line} />)}
      {[-1, 1].map((side) => <Box key={'cx' + side} at={[side * 13.05, 0.012, 0]} size={[0.2, 0.024, 15.2]} color={line} />)}
      <Box at={[0, 0.024, 0]} size={[20.4, 0.01, 10.4]} color={clay} />
      {[-1, 1].map((side) => <group key={side}>
        <Line at={[side * 10, 0]} size={[0.14, 10.14]} />
        <Line at={[0, side * 5]} size={[20.14, 0.14]} />
        <Line at={[0, side * 3.9]} size={[20.14, 0.1]} />
        <Line at={[side * 5.5, 0]} size={[0.1, 7.8]} />
        <Line at={[side * 9.8, 0]} size={[0.4, 0.1]} />
      </group>)}
      <Line at={[0, 0]} size={[11, 0.1]} />
      <TennisNet span={10.6} />
      <group position={[0, 0, -6.4]}><UmpireChair /></group>
      {[-1, 1].map((side) => <group key={'bench' + side} position={[side * 2.2, 0, 6.5]}>
        <WhiteBench />
        <group position={[side * 1.65, 0, 0]}><BallBox /></group>
      </group>)}
      <mesh position={[-4.1, 0.26, 2.1]}><sphereGeometry args={[0.15, 10, 8]} /><meshStandardMaterial color="#e6f24a" /></mesh>
      {name && <SignText text={name.toUpperCase()} at={[-9, 1.6, -7.1]} width={3.6} color={clay} textColor={cream} />}
    </group>
  )
}

export function Playground() {
  const swings = useRef<Group>(null)
  const seesaw = useRef<Group>(null)
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    swings.current?.children.forEach((swing, i) => { swing.rotation.x = Math.sin(t * 1.8 + i * 1.7) * 0.45 })
    if (seesaw.current) seesaw.current.rotation.z = Math.sin(t * 1.3) * 0.22
  })
  return (
    <group>
      <Pad radius={4.3} color="#f2b632" />
      <group position={[-1.5, 0, -1.2]}>
        {[-1.5, 1.5].map((x) => (
          <group key={x} position-x={x}>
            <Box at={[0, 1.1, -0.55]} size={[0.12, 2.3, 0.12]} rotation={[0.25, 0, 0]} color="#e2554f" />
            <Box at={[0, 1.1, 0.55]} size={[0.12, 2.3, 0.12]} rotation={[-0.25, 0, 0]} color="#e2554f" />
          </group>
        ))}
        <Box at={[0, 2.2, 0]} size={[3.2, 0.14, 0.14]} color="#e2554f" />
        <group ref={swings} position-y={2.15}>
          {[-0.7, 0.7].map((x) => (
            <group key={x} position-x={x}>
              {[-0.22, 0.22].map((dx) => <Box key={dx} at={[dx, -0.75, 0]} size={[0.03, 1.5, 0.03]} color={ink} />)}
              <Box at={[0, -1.5, 0]} size={[0.56, 0.07, 0.3]} color="#4f8ff0" />
            </group>
          ))}
        </group>
      </group>
      <group position={[2, 0, -0.8]} rotation-y={-0.5}>
        <Box at={[0, 0.8, -1]} size={[1, 1.6, 1]} color="#a58bff" />
        <Box at={[0, 1.7, -1]} size={[1.1, 0.12, 1.1]} color={cream} />
        <Box at={[0, 0.85, 0.45]} size={[0.8, 0.08, 2.2]} rotation={[0.62, 0, 0]} color="#f2b632" />
        {[0.3, 0.7, 1.1, 1.5].map((y) => <Box key={y} at={[0, y, -1.56]} size={[0.8, 0.07, 0.12]} color={ink} />)}
      </group>
      <group position={[1.6, 0, 2.2]}>
        <Box at={[0, 0.12, 0]} size={[2.2, 0.24, 2.2]} color="#a87447" />
        <Box at={[0, 0.2, 0]} size={[1.9, 0.12, 1.9]} color="#f3dfa2" />
        <mesh position={[0.4, 0.32, 0.3]}><coneGeometry args={[0.32, 0.36, 8]} /><meshStandardMaterial color="#e9cf8a" flatShading /></mesh>
        <Box at={[-0.4, 0.33, -0.3]} size={[0.3, 0.2, 0.3]} color="#e2554f" />
      </group>
      <group position={[-1.8, 0, 2.2]}>
        <Box at={[0, 0.25, 0]} size={[0.2, 0.5, 0.3]} color={ink} />
        <group ref={seesaw} position-y={0.52}>
          <Box at={[0, 0, 0]} size={[2.6, 0.1, 0.32]} color="#8fd14f" />
          {[-1.15, 1.15].map((x) => <Box key={x} at={[x, 0.2, 0]} size={[0.06, 0.3, 0.3]} color={ink} />)}
        </group>
      </group>
    </group>
  )
}

export function Cottage({ color = '#e2554f' }: { color?: string }) {
  return (
    <group>
      <Pad radius={3.8} color={color} />
      <Box at={[0, 1.1, 0]} size={[3.4, 2.2, 2.8]} color={cream} />
      {[-1, 1].map((side) => (
        <Box key={side} at={[0, 2.62, side * 0.78]} size={[3.8, 0.16, 1.95]} rotation={[side * 0.62, 0, 0]} color={color} />
      ))}
      {[-1, 1].map((side) => (
        <mesh key={side} position={[side * 1.71, 2.2, 0]} rotation-y={Math.PI / 2}>
          <shapeGeometry args={[gable]} />
          <meshStandardMaterial color={cream} side={DoubleSide} />
        </mesh>
      ))}
      <Box at={[0, 2.9, 0]} size={[3.86, 0.16, 0.2]} color={ink} />
      <Box at={[1, 3, -0.6]} size={[0.42, 1, 0.42]} color="#a87447" />
      <Box at={[0, 0.7, 1.42]} size={[0.75, 1.4, 0.08]} color="#8a5a3a" />
      <mesh position={[0.22, 0.72, 1.48]}><sphereGeometry args={[0.06, 8, 6]} /><meshStandardMaterial color="#f2b632" /></mesh>
      {[-1.05, 1.05].map((x) => (
        <group key={x}>
          <Box at={[x, 1.3, 1.42]} size={[0.75, 0.7, 0.06]} color="#9fd8ff" emissive={0.25} />
          <Box at={[x, 1.3, 1.45]} size={[0.06, 0.7, 0.04]} color={ink} />
          <Box at={[x, 0.86, 1.55]} size={[0.85, 0.2, 0.28]} color="#8a5a3a" />
          {[-0.25, 0, 0.25].map((dx, i) => (
            <mesh key={dx} position={[x + dx, 1.02, 1.55]}><icosahedronGeometry args={[0.1, 0]} /><meshStandardMaterial color={['#ffb3c7', '#ffd84d', '#c9b8ff'][i]} /></mesh>
          ))}
        </group>
      ))}
      {[0.9, 1.6, 2.3].map((z, i) => <Box key={z} at={[(i % 2 - 0.5) * 0.2, 0.08, 1.4 + z]} size={[0.6, 0.06, 0.45]} color="#d9d2bd" />)}
    </group>
  )
}

function Glow({ at, size = 0.07, color = '#ffd77a' }: { at: [number, number, number]; size?: number; color?: string }) {
  return <mesh position={at}><sphereGeometry args={[size, 8, 6]} /><meshStandardMaterial color="#fff3c4" emissive={color} emissiveIntensity={1.2} /></mesh>
}

export function MarketStall({ name, color = '#f0703f' }: { name: string; color?: string }) {
  const fruit = ['#f0703f', '#e2554f', '#8fd14f', '#f2b632']
  const wood = '#a87447'
  const dark = '#7a5133'
  const awning = Array.from({ length: 7 }, (_, i) => -1.62 + (i + 0.5) * (3.24 / 7))
  return (
    <group>
      <Pad radius={3.6} color={color} />
      <group position-z={-0.5}>
        {/* Counter with a planked front */}
        <Box at={[0, 0.47, 0]} size={[3.2, 0.94, 1]} color={wood} />
        {Array.from({ length: 8 }, (_, i) => <Box key={i} at={[-1.4 + i * 0.4, 0.47, 0.505]} size={[0.03, 0.9, 0.02]} color={dark} />)}
        <Box at={[0, 0.97, 0.05]} size={[3.4, 0.08, 1.15]} color={cream} />
        <Box at={[0, 0.2, 0.52]} size={[3.2, 0.08, 0.04]} color={color} />
        {/* Corner posts and the back shelves */}
        {[-1.62, 1.62].flatMap((x) => [0.5, -1.05].map((z) => <Box key={x + '' + z} at={[x, 1.35, z]} size={[0.12, 2.7, 0.12]} color={dark} />))}
        <Box at={[0, 1.35, -1.12]} size={[3.2, 2.1, 0.06]} color="#c99a63" />
        {[1.35, 1.85].map((y, row) => <group key={y}>
          <Box at={[0, y, -0.95]} size={[3.1, 0.06, 0.32]} color={dark} />
          {Array.from({ length: 7 }, (_, i) => row === 0
            ? <mesh key={i} position={[-1.3 + i * 0.43, y + 0.14, -0.95]}><cylinderGeometry args={[0.09, 0.09, 0.22, 10]} />
                <meshStandardMaterial color={['#f2b632', '#e2554f', '#8fd14f', '#a58bff'][i % 4]} transparent opacity={0.85} /></mesh>
            : <mesh key={i} position={[-1.3 + i * 0.43, y + 0.09, -0.95]} rotation-z={Math.PI / 2}><capsuleGeometry args={[0.07, 0.18, 3, 8]} />
                <meshStandardMaterial color={i % 2 ? '#d9a05b' : '#c4843f'} /></mesh>)}
        </group>)}
        {/* Crates of fruit, tipped towards shoppers */}
        {[-1, 0, 1].map((k, i) => (
          <group key={k} position={[k * 1.02, 1.03, 0.15]} rotation-x={0.28}>
            <Box at={[0, 0.12, 0]} size={[0.86, 0.24, 0.62]} color="#c99a63" />
            {Array.from({ length: 9 }, (_, j) => (
              <mesh key={j} position={[(j % 3 - 1) * 0.25, 0.3, (Math.floor(j / 3) - 1) * 0.17]}>
                <sphereGeometry args={[0.11, 10, 8]} /><meshStandardMaterial color={fruit[(i + j) % fruit.length]} />
              </mesh>
            ))}
          </group>
        ))}
        {/* A little scale */}
        <group position={[1.45, 1.01, 0.3]}>
          <Box at={[0, 0.08, 0]} size={[0.22, 0.16, 0.18]} color="#4f8ff0" />
          <mesh position-y={0.2}><cylinderGeometry args={[0.16, 0.12, 0.04, 12]} /><meshStandardMaterial color="#d9d2bd" metalness={0.5} roughness={0.3} /></mesh>
        </group>
        {/* Striped awning with a scalloped edge */}
        {awning.map((x, i) => (
          <Box key={i} at={[x, 2.72, -0.25]} size={[3.24 / 7, 0.06, 2]} rotation={[0.24, 0, 0]} color={i % 2 ? '#fffaf0' : color} />
        ))}
        {awning.map((x, i) => (
          <mesh key={'s' + i} position={[x, 2.48, 0.73]} rotation-z={Math.PI}>
            <circleGeometry args={[3.24 / 14, 10, 0, Math.PI]} /><meshStandardMaterial color={i % 2 ? '#fffaf0' : color} side={DoubleSide} />
          </mesh>
        ))}
        {/* String lights along the front */}
        {Array.from({ length: 11 }, (_, i) => {
          const t = i / 10
          return <Glow key={i} at={[-1.6 + t * 3.2, 2.22 - Math.sin(t * Math.PI) * 0.22, 0.62]} color={['#ffd77a', '#ff9a8a', '#a8e0ff'][i % 3]} />
        })}
        <SignText text={name.toUpperCase()} at={[0, 3.3, -0.1]} width={2.6} color={color} textColor={cream} />
      </group>
      {/* Stacked crates of melons */}
      <group position={[-2.35, 0, 0.9]} rotation-y={0.3}>
        <Box at={[0, 0.25, 0]} size={[0.8, 0.5, 0.6]} color="#c99a63" />
        {[-0.2, 0.2].map((x) => <mesh key={x} position={[x, 0.6, 0]} scale={[0.22, 0.2, 0.28]}><sphereGeometry args={[1, 12, 8]} /><meshStandardMaterial color="#3f8f3a" /></mesh>)}
        <Box at={[0.1, 0.2, 0.75]} size={[0.6, 0.4, 0.5]} color="#b5835a" />
        {[-0.1, 0.1, 0.3].map((x) => <mesh key={x} position={[x, 0.45, 0.75]}><sphereGeometry args={[0.1, 8, 6]} /><meshStandardMaterial color="#e2554f" /></mesh>)}
      </group>
      {/* A basket of carrots and a sack of flour */}
      <group position={[2.2, 0, 0.75]}>
        <mesh position-y={0.18}><cylinderGeometry args={[0.32, 0.24, 0.36, 12]} /><meshStandardMaterial color="#c4843f" /></mesh>
        {Array.from({ length: 6 }, (_, i) => <mesh key={i} position={[Math.cos(i) * 0.15, 0.42, Math.sin(i) * 0.15]} rotation={[Math.PI + Math.cos(i) * 0.3, 0, Math.sin(i) * 0.3]}>
          <coneGeometry args={[0.05, 0.3, 6]} /><meshStandardMaterial color="#f08a3a" /></mesh>)}
        <mesh position={[0.55, 0.3, -0.25]} scale={[0.3, 0.32, 0.26]}><sphereGeometry args={[1, 10, 8]} /><meshStandardMaterial color="#e8dcc0" /></mesh>
        <mesh position={[0.55, 0.62, -0.25]}><cylinderGeometry args={[0.04, 0.1, 0.12, 8]} /><meshStandardMaterial color="#e8dcc0" /></mesh>
      </group>
      {/* Buckets of flowers in front of the counter */}
      {[-0.9, -0.35, 0.2].map((x, i) => (
        <group key={x} position={[x, 0, 0.6]}>
          <mesh position-y={0.17}><cylinderGeometry args={[0.17, 0.13, 0.34, 10]} /><meshStandardMaterial color="#9fb6c4" metalness={0.4} roughness={0.4} /></mesh>
          {Array.from({ length: 5 }, (_, j) => <mesh key={j} position={[Math.cos(j * 1.3) * 0.09, 0.5 + (j % 2) * 0.07, Math.sin(j * 1.3) * 0.09]}>
            <icosahedronGeometry args={[0.07, 0]} /><meshStandardMaterial color={[['#ff8fb0', '#fff7d6'], ['#ffd84d', '#f0703f'], ['#c9b8ff', '#ffffff']][i][j % 2]} /></mesh>)}
        </group>
      ))}
      {/* Chalkboard price sign */}
      <group position={[1.1, 0, 1.45]} rotation-y={-0.35}>
        {[-1, 1].map((side) => <group key={side} rotation-x={-side * 0.22}>
          <Box at={[0, 0.45, side * 0.2]} size={[0.62, 0.84, 0.04]} color={wood} />
          <Box at={[0, 0.48, side * 0.225]} size={[0.5, 0.66, 0.01]} color="#2f4a3a" />
          {[0.65, 0.5, 0.35].map((y) => <Box key={y} at={[0, y, side * 0.232]} size={[0.32, 0.03, 0.005]} color="#fbf6e9" />)}
        </group>)}
      </group>
    </group>
  )
}

export function Lighthouse({ color = '#e2554f' }: { color?: string }) {
  const beam = useRef<Group>(null)
  useFrame(({ clock }) => { if (beam.current) beam.current.rotation.y = clock.elapsedTime * 0.9 })
  return (
    <group>
      <Pad radius={3.4} color={color} />
      <mesh position-y={0.4} castShadow><cylinderGeometry args={[1.6, 1.8, 0.8, 10]} /><meshStandardMaterial color="#b9b2a3" flatShading /></mesh>
      {Array.from({ length: 5 }, (_, i) => (
        <mesh key={i} position-y={1.2 + i * 1.02} castShadow>
          <cylinderGeometry args={[1.12 - (i + 1) * 0.1, 1.12 - i * 0.1, 1.02, 16]} />
          <meshStandardMaterial color={i % 2 ? cream : color} />
        </mesh>
      ))}
      <mesh position-y={6.25}><cylinderGeometry args={[1.0, 1.0, 0.12, 16]} /><meshStandardMaterial color={ink} /></mesh>
      <mesh position-y={6.85}><cylinderGeometry args={[0.55, 0.55, 1.05, 12]} /><meshStandardMaterial color="#fff2a6" emissive="#ffd84d" emissiveIntensity={0.9} /></mesh>
      <mesh position-y={7.7}><coneGeometry args={[0.8, 0.7, 12]} /><meshStandardMaterial color={color} flatShading /></mesh>
      <group ref={beam} position-y={6.85}>
        <mesh position-x={2.6} rotation-z={Math.PI / 2}>
          <coneGeometry args={[0.7, 4.6, 16, 1, true]} />
          <meshBasicMaterial color="#fff6c4" transparent opacity={0.22} depthWrite={false} />
        </mesh>
      </group>
      <Box at={[0, 0.75, 1.62]} size={[0.6, 1.1, 0.1]} color="#8a5a3a" />
    </group>
  )
}

export function Windmill({ color = '#a87447' }: { color?: string }) {
  const sails = useRef<Group>(null)
  useFrame((_, dt) => { if (sails.current) sails.current.rotation.z += Math.min(dt, 0.05) * 0.9 })
  return (
    <group>
      <Pad radius={3.6} color="#8fd14f" />
      <mesh position-y={2} castShadow><cylinderGeometry args={[1, 1.5, 4, 8]} /><meshStandardMaterial color={cream} flatShading /></mesh>
      <mesh position-y={4.55}><coneGeometry args={[1.25, 1.2, 8]} /><meshStandardMaterial color={color} flatShading /></mesh>
      <Box at={[0, 0.7, 1.42]} size={[0.7, 1.4, 0.1]} color="#8a5a3a" />
      <Box at={[0, 2.6, 1.17]} size={[0.5, 0.5, 0.08]} color="#9fd8ff" emissive={0.25} />
      <group ref={sails} position={[0, 3.7, 1.35]}>
        <mesh rotation-x={Math.PI / 2}><cylinderGeometry args={[0.2, 0.2, 0.35, 10]} /><meshStandardMaterial color={ink} /></mesh>
        {[0, 1, 2, 3].map((i) => (
          <group key={i} rotation-z={i * Math.PI / 2}>
            <Box at={[0, 1.45, 0.12]} size={[0.1, 2.7, 0.06]} color="#8a5a3a" />
            <Box at={[0.32, 1.6, 0.12]} size={[0.55, 2.1, 0.03]} color="#fffaf0" />
          </group>
        ))}
      </group>
    </group>
  )
}

export function Gazebo({ color = '#a58bff' }: { color?: string }) {
  return (
    <group>
      <Pad radius={3.4} color={color} />
      <mesh position-y={0.2} castShadow receiveShadow><cylinderGeometry args={[2.3, 2.4, 0.4, 6]} /><meshStandardMaterial color="#d9d2bd" flatShading /></mesh>
      {Array.from({ length: 6 }, (_, i) => {
        const a = (i / 6) * Math.PI * 2
        return <Box key={i} at={[Math.sin(a) * 1.95, 1.5, Math.cos(a) * 1.95]} size={[0.14, 2.2, 0.14]} color={cream} />
      })}
      <mesh position-y={2.66}><cylinderGeometry args={[2.35, 2.35, 0.14, 6]} /><meshStandardMaterial color={cream} /></mesh>
      <mesh position-y={3.35} castShadow><coneGeometry args={[2.6, 1.3, 6]} /><meshStandardMaterial color={color} flatShading /></mesh>
      <mesh position-y={4.15}><sphereGeometry args={[0.16, 10, 8]} /><meshStandardMaterial color="#f2b632" /></mesh>
      <Bench at={[0, 0.4, -1.1]} />
    </group>
  )
}
