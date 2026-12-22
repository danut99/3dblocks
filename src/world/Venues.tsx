import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { DoubleSide, Shape, Vector2 } from 'three'
import type { Group } from 'three'
import { Bench, Box, Flag, Pad, SignText } from './Buildings'
import { cream, ink } from './labels'

/* Sports grounds and village buildings for the island editor, in the same toy style as the main island. */

const line = '#fbfdf5'
const gable = new Shape([new Vector2(-1.45, 0), new Vector2(1.45, 0), new Vector2(0, 1.02)])

/** A flat white pitch marking. */
function Line({ at, size }: { at: [number, number]; size: [number, number] }) {
  return <Box at={[at[0], 0.135, at[1]]} size={[size[0], 0.02, size[1]]} color={line} />
}

export function FootballField({ name, color = '#e2554f' }: { name: string; color?: string }) {
  return (
    <group>
      <Box at={[0, 0.03, 0]} size={[17.4, 0.1, 11.6]} color="#efe6cf" />
      {Array.from({ length: 8 }, (_, i) => (
        <Box key={i} at={[-7 + i * 2, 0.07, 0]} size={[2, 0.12, 10.4]} color={i % 2 ? '#62b14c' : '#6fbf57'} />
      ))}
      <Line at={[0, -4.85]} size={[15.1, 0.12]} />
      <Line at={[0, 4.85]} size={[15.1, 0.12]} />
      <Line at={[-7.5, 0]} size={[0.12, 9.8]} />
      <Line at={[7.5, 0]} size={[0.12, 9.8]} />
      <Line at={[0, 0]} size={[0.12, 9.8]} />
      <mesh rotation-x={-Math.PI / 2} position-y={0.14}><ringGeometry args={[1.38, 1.5, 40]} /><meshBasicMaterial color={line} /></mesh>
      {[-1, 1].map((side) => (
        <group key={side}>
          <Line at={[side * 5.3, 0]} size={[0.12, 4.6]} />
          <Line at={[side * 6.4, -2.24]} size={[2.3, 0.12]} />
          <Line at={[side * 6.4, 2.24]} size={[2.3, 0.12]} />
          <group position-x={side * 7.6}>
            {[-1.45, 1.45].map((z) => <Box key={z} at={[0, 0.7, z]} size={[0.14, 1.3, 0.14]} color={cream} />)}
            <Box at={[0, 1.33, 0]} size={[0.14, 0.14, 3.04]} color={cream} />
            <mesh position={[side * 0.45, 0.68, 0]}>
              <boxGeometry args={[0.9, 1.3, 2.9]} />
              <meshStandardMaterial color="#ffffff" transparent opacity={0.28} depthWrite={false} />
            </mesh>
          </group>
          {[-1, 1].map((end) => <Flag key={end} at={[side * 7.5, 0.1, end * 4.85]} color={color} height={0.95} />)}
        </group>
      ))}
      <mesh position={[1.3, 0.38, 0.9]} castShadow><icosahedronGeometry args={[0.24, 1]} /><meshStandardMaterial color="#ffffff" flatShading /></mesh>
      <Bench at={[-3, 0, 6.3]} rotation={Math.PI} />
      <Bench at={[3, 0, 6.3]} rotation={Math.PI} />
      {[-2.3, 2.3].map((x) => <Box key={x} at={[x, 1, -6.3]} size={[0.14, 2, 0.14]} color={ink} />)}
      <SignText text={name.toUpperCase()} at={[0, 2.1, -6.3]} width={4.8} color={color} textColor={cream} />
    </group>
  )
}

export function TennisCourt({ name, color = '#3f8fd6' }: { name: string; color?: string }) {
  return (
    <group>
      <Box at={[0, 0.03, 0]} size={[12, 0.1, 7.6]} color="#efe6cf" />
      <Box at={[0, 0.07, 0]} size={[11.2, 0.12, 6.8]} color="#5aa36a" />
      <Box at={[0, 0.1, 0]} size={[9.4, 0.12, 4.8]} color={color} />
      <Line at={[0, -2.2]} size={[8.8, 0.08]} />
      <Line at={[0, 2.2]} size={[8.8, 0.08]} />
      <Line at={[0, -1.65]} size={[8.8, 0.08]} />
      <Line at={[0, 1.65]} size={[8.8, 0.08]} />
      <Line at={[-4.4, 0]} size={[0.08, 4.48]} />
      <Line at={[4.4, 0]} size={[0.08, 4.48]} />
      <Line at={[-2.35, 0]} size={[0.08, 3.3]} />
      <Line at={[2.35, 0]} size={[0.08, 3.3]} />
      <Line at={[0, 0]} size={[4.7, 0.08]} />
      {[-2.6, 2.6].map((z) => <Box key={z} at={[0, 0.55, z]} size={[0.1, 1, 0.1]} color={ink} />)}
      <mesh position-y={0.5}>
        <boxGeometry args={[0.04, 0.72, 5.1]} />
        <meshStandardMaterial color={ink} transparent opacity={0.45} depthWrite={false} />
      </mesh>
      <Box at={[0, 0.9, 0]} size={[0.07, 0.08, 5.1]} color={line} />
      {[-1, 1].map((side) => (
        <mesh key={side} position={[side * 5.6, 0.8, 0]}>
          <boxGeometry args={[0.06, 1.5, 6.8]} />
          <meshStandardMaterial color="#2f6a4a" transparent opacity={0.75} />
        </mesh>
      ))}
      {[-1, 1].flatMap((x) => [-1, 1].map((z) => <Box key={x + '' + z} at={[x * 5.6, 0.85, z * 3.4]} size={[0.12, 1.7, 0.12]} color={ink} />))}
      <mesh position={[-2.1, 0.24, 1]}><sphereGeometry args={[0.11, 10, 8]} /><meshStandardMaterial color="#e6f24a" /></mesh>
      <Bench at={[0, 0, 4.4]} rotation={Math.PI} />
      <SignText text={name.toUpperCase()} at={[0, 1.95, -3.45]} width={3.6} color={color} textColor={cream} />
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

export function MarketStall({ name, color = '#f0703f' }: { name: string; color?: string }) {
  const fruit = ['#f0703f', '#e2554f', '#8fd14f', '#f2b632']
  return (
    <group>
      <Pad radius={3.6} color={color} />
      <Box at={[0, 0.5, 0.3]} size={[3, 1, 1.1]} color="#a87447" />
      <Box at={[0, 1.03, 0.3]} size={[3.1, 0.08, 1.2]} color={cream} />
      {[-1.45, 1.45].flatMap((x) => [-0.3, 0.8].map((z) => <Box key={x + '' + z} at={[x, 1.3, z]} size={[0.1, 2.6, 0.1]} color={ink} />))}
      {Array.from({ length: 6 }, (_, i) => (
        <Box key={i} at={[-1.33 + i * 0.53, 2.55, 0.3]} size={[0.53, 0.1, 1.7]} rotation={[0.22, 0, 0]} color={i % 2 ? '#fffaf0' : color} />
      ))}
      {[-0.95, 0, 0.95].map((x, i) => (
        <group key={x} position={[x, 1.07, 0.3]}>
          <Box at={[0, 0.12, 0]} size={[0.8, 0.24, 0.6]} color="#c99a63" />
          {Array.from({ length: 6 }, (_, j) => (
            <mesh key={j} position={[(j % 3 - 1) * 0.22, 0.32, (Math.floor(j / 3) - 0.5) * 0.22]}>
              <sphereGeometry args={[0.12, 10, 8]} /><meshStandardMaterial color={fruit[(i + j) % fruit.length]} />
            </mesh>
          ))}
        </group>
      ))}
      <Box at={[1.9, 0.3, 1.2]} size={[0.6, 0.6, 0.6]} color="#c99a63" />
      <Box at={[-1.9, 0.25, 1.4]} size={[0.5, 0.5, 0.5]} color="#c99a63" />
      <SignText text={name.toUpperCase()} at={[0, 3.05, 1.05]} width={2.6} color={color} textColor={cream} rotation={[-0.2, 0, 0]} />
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
