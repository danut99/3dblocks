import { useMemo, useRef } from 'react'
import type { RefObject } from 'react'
import { useFrame } from '@react-three/fiber'
import { CapsuleGeometry, Color, SphereGeometry } from 'three'
import type { Group, Mesh } from 'three'

export type Hat = 'none' | 'cap' | 'beanie' | 'sprout' | 'crown' | 'headphones'
export type Face = 'happy' | 'cool' | 'wink'
export type Look = { color: string; hat: Hat; face: Face; name: string }
/** `kick` counts down from 1 to 0 while the right foot swings forward. */
export type Motion = { moving: boolean; wave: number; kick?: number }
/** Extra kit for special worlds, worn on top of the explorer's own look. */
export type Gear = 'none' | 'sunhat' | 'goggles' | 'lantern' | 'straw' | 'scarf' | 'helmet'

export const bodyColors = ['#4fc3a1', '#4f8ff0', '#ff8a5b', '#f2b632', '#a58bff', '#ff6fa5', '#8fd14f', '#f4efe0']
export const hats: Hat[] = ['none', 'cap', 'beanie', 'sprout', 'crown', 'headphones']
export const faces: Face[] = ['happy', 'cool', 'wink']
export const defaultLook: Look = { color: '#4fc3a1', hat: 'sprout', face: 'happy', name: '' }

const sphere = new SphereGeometry(1, 24, 18)
const capsule = new CapsuleGeometry(1, 1, 6, 12)
const ink = '#1b211d'

function Mat({ color, rough = 0.55 }: { color: string; rough?: number }) {
  return <meshStandardMaterial color={color} roughness={rough} />
}

function HatModel({ hat, accent }: { hat: Hat; accent: string }) {
  switch (hat) {
    case 'cap': return (
      <group position-y={1.28}>
        <mesh geometry={sphere} scale={[0.5, 0.3, 0.5]} castShadow><Mat color={accent} /></mesh>
        <mesh position={[0, -0.04, 0.36]} rotation-x={0.12} castShadow><boxGeometry args={[0.62, 0.05, 0.42]} /><Mat color={accent} /></mesh>
        <mesh geometry={sphere} position-y={0.3} scale={0.06}><Mat color="#fff" /></mesh>
      </group>
    )
    case 'beanie': return (
      <group position-y={1.24}>
        <mesh geometry={sphere} scale={[0.53, 0.36, 0.53]} castShadow><Mat color={accent} rough={0.9} /></mesh>
        <mesh position-y={-0.06}><torusGeometry args={[0.5, 0.08, 8, 24]} /><Mat color="#fbf6e9" rough={0.9} /></mesh>
        <mesh geometry={sphere} position-y={0.4} scale={0.13}><Mat color="#fbf6e9" rough={0.9} /></mesh>
      </group>
    )
    case 'sprout': return (
      <group position-y={1.3}>
        <mesh position-y={0.12}><cylinderGeometry args={[0.025, 0.03, 0.26, 6]} /><Mat color="#4f9e2c" /></mesh>
        <mesh geometry={sphere} position={[-0.13, 0.28, 0]} rotation-z={0.6} scale={[0.16, 0.06, 0.09]} castShadow><Mat color="#8fd14f" /></mesh>
        <mesh geometry={sphere} position={[0.13, 0.31, 0]} rotation-z={-0.6} scale={[0.16, 0.06, 0.09]} castShadow><Mat color="#6fbf3a" /></mesh>
      </group>
    )
    case 'crown': return (
      <group position-y={1.3}>
        <mesh><cylinderGeometry args={[0.3, 0.32, 0.16, 10, 1, true]} /><meshStandardMaterial color="#f2b632" metalness={0.5} roughness={0.3} side={2} /></mesh>
        {Array.from({ length: 5 }, (_, i) => {
          const a = (i / 5) * Math.PI * 2
          return <mesh key={i} position={[Math.cos(a) * 0.3, 0.14, Math.sin(a) * 0.3]}><coneGeometry args={[0.06, 0.16, 4]} /><meshStandardMaterial color="#f2b632" metalness={0.5} roughness={0.3} /></mesh>
        })}
      </group>
    )
    case 'headphones': return (
      <group position-y={0.98}>
        <mesh position-y={0.04} rotation-x={Math.PI / 2 - 0.15}><torusGeometry args={[0.55, 0.05, 6, 24, Math.PI]} /><Mat color={ink} /></mesh>
        {[-1, 1].map((side) => (
          <mesh key={side} geometry={sphere} position={[side * 0.55, 0, 0]} scale={[0.1, 0.17, 0.17]}><Mat color={accent} /></mesh>
        ))}
      </group>
    )
    default: return null
  }
}

function FaceModel({ face, eyes }: { face: Face; eyes: RefObject<Group | null> }) {
  return (
    <group position={[0, 0.86, 0.49]}>
      {face === 'cool' ? (
        <group position-y={0.06}>
          {[-1, 1].map((side) => <mesh key={side} position={[side * 0.16, 0, 0.02]}><boxGeometry args={[0.24, 0.12, 0.05]} /><meshStandardMaterial color={ink} roughness={0.2} /></mesh>)}
          <mesh position-z={0.02}><boxGeometry args={[0.1, 0.03, 0.04]} /><Mat color={ink} /></mesh>
        </group>
      ) : (
        <group ref={eyes} position-y={0.06}>
          {[-1, 1].map((side) => face === 'wink' && side === -1 ? (
            <mesh key={side} position={[-0.16, 0, 0]} rotation-z={Math.PI / 2}><capsuleGeometry args={[0.022, 0.09, 4, 8]} /><Mat color={ink} /></mesh>
          ) : (
            <group key={side} position-x={side * 0.16}>
              <mesh geometry={capsule} scale={[0.05, 0.045, 0.05]}><Mat color={ink} rough={0.3} /></mesh>
              <mesh geometry={sphere} position={[0.018, 0.03, 0.04]} scale={0.018}><meshBasicMaterial color="#fff" /></mesh>
            </group>
          ))}
        </group>
      )}
      {[-1, 1].map((side) => (
        <mesh key={side} geometry={sphere} position={[side * 0.29, -0.08, -0.04]} scale={[0.08, 0.05, 0.03]}><meshStandardMaterial color="#ff8fa3" transparent opacity={0.75} /></mesh>
      ))}
      <mesh position={[0, -0.09, 0.02]} rotation-z={Math.PI}><torusGeometry args={[0.075, 0.024, 6, 12, Math.PI]} /><Mat color={ink} /></mesh>
    </group>
  )
}


function GearModel({ gear }: { gear: Gear }) {
  switch (gear) {
    case 'sunhat':
    case 'straw': return (
      <group position-y={1.3}>
        <mesh position-y={-0.02} castShadow><cylinderGeometry args={[0.78, 0.82, 0.05, 24]} /><Mat color={gear === 'straw' ? '#e8c46a' : '#fbf6e9'} rough={0.9} /></mesh>
        <mesh position-y={0.14} castShadow><cylinderGeometry args={[0.34, 0.4, 0.3, 20]} /><Mat color={gear === 'straw' ? '#e8c46a' : '#fbf6e9'} rough={0.9} /></mesh>
        <mesh position-y={0.05}><cylinderGeometry args={[0.41, 0.41, 0.08, 20]} /><Mat color={gear === 'straw' ? '#c0392b' : '#ff6fa5'} /></mesh>
      </group>
    )
    case 'goggles': return (
      <group position={[0, 1.02, 0.3]}>
        <mesh rotation-x={Math.PI / 2}><torusGeometry args={[0.5, 0.035, 6, 32]} /><Mat color={ink} /></mesh>
        {[-1, 1].map((side) => (
          <mesh key={side} position={[side * 0.17, 0, 0.18]} rotation-x={Math.PI / 2}>
            <cylinderGeometry args={[0.13, 0.13, 0.08, 18]} /><meshStandardMaterial color="#7fe3ff" emissive="#2fb6e0" emissiveIntensity={0.5} transparent opacity={0.8} />
          </mesh>
        ))}
      </group>
    )
    case 'scarf': return (
      <group position-y={0.48}>
        <mesh rotation-x={Math.PI / 2}><torusGeometry args={[0.44, 0.09, 8, 24]} /><Mat color="#e2554f" rough={0.9} /></mesh>
        <mesh position={[0.22, -0.2, 0.36]} rotation-z={0.2}><boxGeometry args={[0.16, 0.36, 0.08]} /><Mat color="#e2554f" rough={0.9} /></mesh>
      </group>
    )
    case 'helmet': return (
      <group position-y={0.95}>
        <mesh><sphereGeometry args={[0.72, 28, 20]} /><meshStandardMaterial color="#cfeeff" transparent opacity={0.28} roughness={0.05} depthWrite={false} /></mesh>
        <mesh position-y={-0.46} rotation-x={Math.PI / 2}><torusGeometry args={[0.5, 0.06, 8, 28]} /><Mat color="#e6e9f5" /></mesh>
        <mesh position={[0.3, 0.7, 0]}><cylinderGeometry args={[0.015, 0.015, 0.3, 6]} /><Mat color={ink} /></mesh>
        <mesh position={[0.3, 0.88, 0]}><sphereGeometry args={[0.05, 10, 8]} /><meshStandardMaterial color="#ff4d6d" emissive="#ff4d6d" emissiveIntensity={1} /></mesh>
      </group>
    )
    case 'lantern': return (
      <group position={[0.62, 0.48, 0.22]}>
        <mesh position-y={0.26}><torusGeometry args={[0.07, 0.015, 6, 12]} /><Mat color={ink} /></mesh>
        <mesh><boxGeometry args={[0.2, 0.26, 0.2]} /><meshStandardMaterial color="#ffe08a" emissive="#ffb43a" emissiveIntensity={1.6} /></mesh>
        <pointLight color="#ffc46b" intensity={9} distance={9} decay={1.6} />
      </group>
    )
    default: return null
  }
}

/** A round little explorer. `motion` drives walking, idling, blinking and waving without re-rendering. */
export default function Avatar({ look, motion, seed = 0, gear = 'none' }: { look: Look; motion: RefObject<Motion>; seed?: number; gear?: Gear }) {
  const body = useRef<Group>(null)
  const armL = useRef<Group>(null)
  const armR = useRef<Group>(null)
  const footL = useRef<Mesh>(null)
  const footR = useRef<Mesh>(null)
  const eyes = useRef<Group>(null)
  const phase = useRef(seed)
  const shade = useMemo(() => '#' + new Color(look.color).multiplyScalar(0.72).getHexString(), [look.color])
  const belly = useMemo(() => '#' + new Color(look.color).lerp(new Color('#ffffff'), 0.45).getHexString(), [look.color])
  const accent = useMemo(() => {
    const options = ['#e2554f', '#4f8ff0', '#f2b632', '#a58bff']
    return options.find((option) => option !== look.color) ?? '#e2554f'
  }, [look.color])

  useFrame(({ clock }, delta) => {
    const state = motion.current
    const t = clock.elapsedTime + seed
    if (!body.current || !armL.current || !armR.current || !footL.current || !footR.current || !state) return
    if (state.moving) phase.current += Math.min(delta, 0.05) * 11
    const p = phase.current
    const step = state.moving ? Math.sin(p) : 0
    body.current.position.y = state.moving ? Math.abs(Math.sin(p)) * 0.08 : Math.sin(t * 2.2) * 0.015
    body.current.rotation.z = step * 0.06
    body.current.scale.set(1, state.moving ? 1 : 1 + Math.sin(t * 2.2) * 0.02, 1)
    footL.current.position.z = 0.04 + step * 0.2
    footR.current.position.z = 0.04 - step * 0.2
    footL.current.position.y = 0.09 + Math.max(0, step) * 0.08
    footR.current.position.y = 0.09 + Math.max(0, -step) * 0.08
    armL.current.rotation.x = -step * 0.8
    armR.current.rotation.x = step * 0.8
    armL.current.rotation.z = -0.45
    body.current.rotation.x = 0
    if (state.kick && state.kick > 0) {
      state.kick = Math.max(0, state.kick - Math.min(delta, 0.05) * 3.2)
      // Wind the foot back a little, then swing it through high, leaning back as it goes.
      const k = 1 - state.kick
      const swing = k < 0.25 ? -k / 0.25 * 0.4 : Math.sin(((k - 0.25) / 0.75) * Math.PI)
      footR.current.position.z = 0.04 + swing * 0.5
      footR.current.position.y = 0.09 + Math.max(0, swing) * 0.28
      footL.current.position.z = 0.04
      footL.current.position.y = 0.09
      body.current.rotation.x = -Math.max(0, swing) * 0.18
      armL.current.rotation.x = swing * 0.9
      armR.current.rotation.x = -swing * 0.9
    }
    if (state.wave > 0) {
      // Hand up and out to the side, waving from the elbow-ish.
      armR.current.rotation.set(0, 0, 2.6 + Math.sin(t * 12) * 0.3)
    } else armR.current.rotation.z = 0.45
    if (eyes.current) {
      const blink = (t % 3.7) < 0.12
      eyes.current.scale.y = blink ? 0.15 : 1
    }
  })

  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} position-y={0.02}>
        <circleGeometry args={[0.55, 24]} />
        <meshBasicMaterial color="#1b211d" transparent opacity={0.18} depthWrite={false} />
      </mesh>
      <mesh ref={footL} geometry={sphere} position={[-0.21, 0.09, 0.04]} scale={[0.16, 0.1, 0.22]} castShadow><Mat color={shade} /></mesh>
      <mesh ref={footR} geometry={sphere} position={[0.21, 0.09, 0.04]} scale={[0.16, 0.1, 0.22]} castShadow><Mat color={shade} /></mesh>
      <group ref={body}>
        <mesh geometry={sphere} position-y={0.78} scale={[0.56, 0.62, 0.52]} castShadow><Mat color={look.color} /></mesh>
        <mesh geometry={sphere} position={[0, 0.62, 0.22]} scale={[0.36, 0.34, 0.32]}><Mat color={belly} /></mesh>
        <group ref={armL} position={[-0.56, 0.86, 0]}>
          <mesh geometry={capsule} position-y={-0.2} scale={[0.1, 0.14, 0.1]} castShadow><Mat color={look.color} /></mesh>
          <mesh geometry={sphere} position-y={-0.4} scale={0.12} castShadow><Mat color={belly} /></mesh>
        </group>
        <group ref={armR} position={[0.56, 0.86, 0]}>
          <mesh geometry={capsule} position-y={-0.2} scale={[0.1, 0.14, 0.1]} castShadow><Mat color={look.color} /></mesh>
          <mesh geometry={sphere} position-y={-0.4} scale={0.12} castShadow><Mat color={belly} /></mesh>
        </group>
        <FaceModel face={look.face} eyes={eyes} />
        <group position={[0, 0.82, -0.46]}>
          <mesh geometry={capsule} scale={[0.3, 0.12, 0.16]} rotation-z={Math.PI / 2} castShadow><Mat color={accent} /></mesh>
          <mesh position={[0, -0.12, -0.12]} castShadow><boxGeometry args={[0.36, 0.14, 0.08]} /><Mat color={shade} /></mesh>
        </group>
        {!['sunhat', 'straw', 'helmet'].includes(gear) && <HatModel hat={look.hat} accent={accent} />}
        <GearModel gear={gear} />
      </group>
    </group>
  )
}
