import type { ReactNode } from 'react'
import { Ball, Box } from './Decor'
import type { BusinessRoomKind } from './businessRooms'
import { SignText } from '../world/Buildings'

const cream = '#fff5dd'
const green = '#4f914f'
const timber = '#a86e4e'
type NamedRoom = { name: string }

function Plant({ x, z }: { x: number; z: number }) {
  return <group position={[x, 0, z]}>
    <mesh position-y={0.22}><cylinderGeometry args={[0.29, 0.21, 0.44, 8]} /><meshStandardMaterial color="#c57861" /></mesh>
    <Ball at={[0, 0.66, 0]} size={[0.34, 0.42, 0.34]} color={green} detail={1} />
    <Ball at={[0.17, 0.83, 0.09]} size={[0.19, 0.23, 0.19]} color="#9bd16a" detail={1} />
  </group>
}

function Room({ name, wall, floor, trim, children }: NamedRoom & { wall: string; floor: string; trim: string; children: ReactNode }) {
  return <group>
    <Box at={[0, 0.08, 0]} size={[6, 0.16, 5.2]} color={timber} />
    {Array.from({ length: 20 }, (_, i) => <Box key={i} at={[(i % 5 - 2) * 1.16, 0.15, (Math.floor(i / 5) - 1.5) * 1.24]}
      size={[1.14, 0.024, 1.22]} color={(i + Math.floor(i / 5)) % 2 ? floor : cream} />)}
    <Box at={[0, 1.41, -2.47]} size={[6, 2.82, 0.24]} color={wall} />
    <Box at={[-2.88, 1.41, -0.85]} size={[0.24, 2.82, 3.2]} color={wall} />
    {[-2.89, 2.89].map((x) => <Box key={x} at={[x, 1.43, -2.39]} size={[0.23, 2.8, 0.39]} color={timber} />)}
    <Box at={[-2.88, 1.43, 0.72]} size={[0.35, 2.8, 0.23]} color={timber} />
    <Box at={[-2.88, 2.83, -0.79]} size={[0.38, 0.18, 3.2]} color={trim} />
    <Box at={[0, 0.22, -2.32]} size={[5.53, 0.13, 0.08]} color={cream} />
    <Box at={[0, 2.86, -2.42]} size={[6.32, 0.2, 0.29]} color={timber} />
    {[-1, 1].map((side) => <Box key={side} at={[side * 1.57, 3.16, -2.42]}
      size={[3.28, 0.22, 1.02]} rotation={[0, 0, -side * 0.19]} color={trim} />)}
    <Box at={[0, 3.49, -2.42]} size={[0.19, 0.12, 1.09]} color={cream} />
    {Array.from({ length: 9 }, (_, i) => <Box key={i} at={[(i - 4) * 0.66, 2.87, -1.99]} size={[0.65, 0.11, 0.73]}
      rotation={[0.19, 0, 0]} color={i % 2 ? cream : trim} />)}
    <SignText text={name.toUpperCase()} at={[0, 2.56, -1.59]} width={3.5} color={cream} />
    {[-2.33, 2.33].map((x) => <group key={x} position={[x, 2.39, -1.78]}>
      <Box at={[0, 0.25, 0]} size={[0.055, 0.36, 0.055]} color={timber} />
      <mesh><icosahedronGeometry args={[0.135, 1]} /><meshStandardMaterial color="#ffce6d" emissive="#ffb940" emissiveIntensity={0.45} /></mesh>
    </group>)}
    <Plant x={2.25} z={-1.82} />
    {children}
  </group>
}

function Reception({ name }: NamedRoom) {
  return <Room name={name} wall="#f0ac86" floor="#edc3a3" trim="#e87764">
    <group position-y={0.04} scale={[1, 0.75, 1]}>
      <Box at={[0, 0.64, -0.58]} size={[2.7, 0.98, 0.85]} color="#c88058" />
      <Box at={[0, 1.15, -0.58]} size={[2.84, 0.12, 0.96]} color={cream} />
      {[-1, -0.6, -0.2, 0.2, 0.6, 1].map((x) => <Box key={x} at={[x, 0.64, -0.137]} size={[0.09, 0.8, 0.04]} color="#d69c80" />)}
      <Box at={[0.58, 1.34, -0.63]} size={[0.61, 0.31, 0.08]} color="#515063" />
      <Box at={[0.58, 1.34, -0.676]} size={[0.51, 0.22, 0.025]} color="#9fd8ff" />
      <Box at={[-1.02, 1.29, -0.39]} size={[0.34, 0.16, 0.31]} color="#db8772" />
      {[-1.14, -1.02, -0.9].map((x, i) => <Ball key={x} at={[x, 1.46 + (i % 2) * 0.08, -0.4]}
        size={[0.095, 0.14, 0.09]} color={i % 2 ? '#f2b632' : '#f57f9b'} detail={1} />)}
    </group>
    <Box at={[-1.85, 0.42, 1.39]} size={[1.57, 0.51, 0.71]} color="#8c9a70" />
    <Box at={[-1.85, 0.7, 1.68]} size={[1.6, 0.49, 0.22]} color="#a6af82" />
    <Box at={[0.6, 0.175, 1.56]} size={[1.9, 0.03, 1.02]} color="#f0be82" />
  </Room>
}

function Styling({ name }: NamedRoom) {
  return <Room name={name} wall="#cab7f0" floor="#e7d9f4" trim="#9580df">
    {[-1.4, 0.62].map((x) => <group key={x} position-x={x}>
      <mesh position={[0, 1.81, -2.28]} scale={[0.62, 0.8, 1]}>
        <circleGeometry args={[1, 28]} /><meshStandardMaterial color="#fff4e6" />
      </mesh>
      <mesh position={[0, 1.81, -2.27]} scale={[0.52, 0.69, 1]}>
        <circleGeometry args={[1, 28]} /><meshStandardMaterial color="#bce0dd" />
      </mesh>
      <Box at={[0, 1, -2.02]} size={[1.45, 0.15, 0.61]} color={cream} />
      <Box at={[0.47, 1.19, -1.97]} size={[0.13, 0.24, 0.15]} color="#4db9a0" />
      <Box at={[-0.42, 1.21, -2]} size={[0.12, 0.27, 0.14]} color="#ff8a80" />
      <Box at={[0, 0.23, -0.26]} size={[0.67, 0.16, 0.67]} color="#655776" />
      <Box at={[0, 0.46, -0.26]} size={[0.16, 0.38, 0.16]} color="#836c8e" />
      <Box at={[0, 0.72, -0.26]} size={[0.81, 0.23, 0.83]} color="#6e5883" />
      <Box at={[0, 1.01, 0.12]} size={[0.81, 0.53, 0.21]} color="#806895" />
    </group>)}
    <Plant x={2.1} z={1.43} />
    <Box at={[0, 0.175, 1.58]} size={[2.75, 0.03, 0.71]} color="#ceb5df" />
  </Room>
}

function Treatment({ name }: NamedRoom) {
  return <Room name={name} wall="#acd6ad" floor="#d5e8ca" trim="#5dab86">
    <Box at={[-0.4, 0.65, 0.02]} size={[1.12, 0.77, 2.46]} color="#ac8267" />
    <Box at={[-0.4, 1.07, 0.02]} size={[1.34, 0.25, 2.69]} color={cream} />
    <Box at={[-0.4, 1.22, -0.82]} size={[0.8, 0.13, 0.64]} color="#aabf88" />
    <Box at={[-0.4, 1.2, 0.51]} size={[1.36, 0.07, 1.16]} color="#91ab85" />
    <Box at={[-1.69, 0.58, -1.93]} size={[1.31, 0.84, 0.73]} color="#c29b79" />
    <Box at={[-1.69, 1.05, -1.93]} size={[1.42, 0.13, 0.8]} color={cream} />
    <Box at={[0.32, 1.85, -2.32]} size={[1.34, 0.9, 0.11]} color="#879e77" />
    <Box at={[0.32, 1.85, -2.24]} size={[1.16, 0.73, 0.06]} color="#f6edcc" />
    <Ball at={[0.32, 1.85, -2.19]} size={[0.23, 0.23, 0.03]} color="#d6b983" detail={1} />
  </Room>
}

function Counter({ name }: NamedRoom) {
  return <Room name={name} wall="#edbc8c" floor="#f5e1c4" trim="#d99056">
    <Box at={[0, 0.66, -0.02]} size={[3.5, 1, 0.92]} color="#ab7253" />
    <Box at={[0, 1.21, -0.02]} size={[3.65, 0.13, 1.05]} color={cream} />
    <Box at={[-0.95, 1.52, -0.02]} size={[1.11, 0.47, 0.65]} color="#788775" />
    <Box at={[-0.95, 1.52, 0.32]} size={[0.77, 0.17, 0.04]} color="#ede2cb" />
    <Box at={[0, 1.93, -2.32]} size={[2.12, 0.8, 0.12]} color="#5f7060" />
    {[-0.56, 0, 0.56].map((x) => <Box key={x} at={[x, 1.93, -2.24]} size={[0.29, 0.08, 0.02]} color={cream} />)}
    {[0.25, 0.65, 1.05].map((x) => <Ball key={x} at={[x, 1.41, 0]} size={[0.13, 0.15, 0.13]} color="#d69362" detail={1} />)}
  </Room>
}

function Display({ name }: NamedRoom) {
  return <Room name={name} wall="#adcfd9" floor="#d6e8ed" trim="#639bc0">
    {[-1.28, 0.8].map((x) => <group key={x} position-x={x}>
      <Box at={[0, 1.24, -2.01]} size={[1.57, 2.12, 0.47]} color="#997758" />
      {[0.5, 1.09, 1.68].map((y) => <group key={y} position-y={y}>
        <Box at={[0, 0, -1.72]} size={[1.57, 0.09, 0.7]} color={cream} />
        {['#dc9a83', '#a8bb76', '#dcc17f'].map((color, i) => <Box key={color} at={[(i - 1) * 0.39, 0.21, -1.64]} size={[0.28, 0.33, 0.27]} color={color} />)}
      </group>)}
    </group>)}
    <Box at={[0.4, 0.44, 0.67]} size={[1.88, 0.55, 1.14]} color="#a8bdaf" />
    <Box at={[0.4, 0.76, 0.67]} size={[2, 0.13, 1.23]} color={cream} />
    <Box at={[0.5, 0.98, 0.67]} size={[0.58, 0.29, 0.56]} color="#c98c71" />
  </Room>
}

function Lounge({ name }: NamedRoom) {
  return <Room name={name} wall="#e5c694" floor="#f1e4c8" trim="#d6a858">
    <Box at={[0, 0.46, -1.48]} size={[3.11, 0.57, 0.9]} color="#c68070" />
    <Box at={[0, 0.82, -1.8]} size={[3.11, 0.57, 0.24]} color="#bc7568" />
    {[-1, 0, 1].map((x) => <Box key={x} at={[x, 0.78, -1.42]} size={[0.68, 0.23, 0.31]} color="#e5ac94" />)}
    <Box at={[0, 0.175, 0.53]} size={[2.98, 0.03, 1.81]} color="#d2b579" />
    <Box at={[0, 0.54, 0.46]} size={[1.48, 0.12, 0.75]} color={cream} />
    <Box at={[0, 0.34, 0.46]} size={[0.63, 0.29, 0.41]} color="#a7825d" />
    <Plant x={-2.06} z={0.92} />
  </Room>
}

export const businessModels: Record<BusinessRoomKind, (props: NamedRoom) => ReactNode> = {
  'space-reception': Reception,
  'space-styling': Styling,
  'space-treatment': Treatment,
  'space-counter': Counter,
  'space-display': Display,
  'space-lounge': Lounge,
}
