import { useMemo } from 'react'
import type { ReactNode } from 'react'
import { CanvasTexture, DoubleSide, RepeatWrapping, SRGBColorSpace, Shape, Vector2 } from 'three'
import { SignText } from '../world/Buildings'
import { canvasTexture } from '../world/labels'
import { Ball, Box, Glow, Lounger, Palm, Parasol, Rod } from './Decor'
import { asphalt } from './maps'
import type { Site } from './maps'

/* A resort set: lane pool, resort pool, modern clubhouse, cabana, courts, parking and palm rows. */

const ink = '#1b211d'
const sand = '#f1e3c2'
const coping = '#fbf6e9'
const water = '#3d9ee0'
const wood = '#c99a63'
const sunny = '#ffd23f'

function Water({ at, w, d, color = water }: { at: [number, number]; w: number; d: number; color?: string }) {
  return (
    <group position={[at[0], 0, at[1]]}>
      {[-1, 1].map((side) => <Box key={'x' + side} at={[side * (w / 2 + 0.12), 0.13, 0]} size={[0.24, 0.08, d + 0.48]} color={coping} />)}
      {[-1, 1].map((side) => <Box key={'z' + side} at={[0, 0.13, side * (d / 2 + 0.12)]} size={[w, 0.08, 0.24]} color={coping} />)}
      <mesh rotation-x={-Math.PI / 2} position-y={0.11}><planeGeometry args={[w, d]} /><meshStandardMaterial color={color} roughness={0.05} emissive="#1f6fa8" emissiveIntensity={0.18} /></mesh>
    </group>
  )
}

export function Floodlight() {
  return (
    <group>
      <Box at={[0, 0.1, 0]} size={[0.4, 0.2, 0.4]} color="#9a9e92" />
      <Rod at={[0, 2.3, 0]} length={4.4} radius={0.07} color="#2c4a6a" />
      <group position={[0, 4.5, 0.12]} rotation-x={0.45}>
        <Box at={[0, 0, 0]} size={[0.9, 0.55, 0.12]} color="#2c4a6a" />
        {[-1, 1].flatMap((x) => [-1, 1].map((y) => <mesh key={`${x}${y}`} position={[x * 0.2, y * 0.12, 0.07]}>
          <planeGeometry args={[0.3, 0.18]} /><meshStandardMaterial color="#fff8d8" emissive="#fff1b0" emissiveIntensity={1.2} />
        </mesh>))}
      </group>
    </group>
  )
}

/** Red-and-white floats, drawn as a striped texture along a thin rope. */
function useLaneRope() {
  return useMemo(() => {
    const texture = canvasTexture(64, 8, (ctx, w, h) => {
      ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, w, h)
      ctx.fillStyle = '#e8304a'; ctx.fillRect(0, 0, w / 2, h)
    })
    texture.wrapS = RepeatWrapping
    texture.repeat.set(20, 1)
    return texture
  }, [])
}

function LapPool() {
  const rope = useLaneRope()
  const lanes = 5
  const w = 12
  const d = 6
  return (
    <group>
      <Box at={[0, 0.05, 0]} size={[15.5, 0.1, 9.5]} color={sand} />
      <Water at={[0, 0]} w={w} d={d} />
      {Array.from({ length: lanes }, (_, i) => <Box key={'lane' + i} at={[0, 0.115, -d / 2 + (i + 0.5) * d / lanes]} size={[w - 1, 0.005, 0.1]} color="#1f5f9a" />)}
      {Array.from({ length: lanes - 1 }, (_, i) => (
        <mesh key={'rope' + i} position={[0, 0.14, -d / 2 + (i + 1) * d / lanes]}><boxGeometry args={[w, 0.06, 0.06]} /><meshStandardMaterial map={rope} /></mesh>
      ))}
      {Array.from({ length: lanes }, (_, i) => (
        <group key={'block' + i} position={[-w / 2 - 0.45, 0, -d / 2 + (i + 0.5) * d / lanes]}>
          <Box at={[0, 0.3, 0]} size={[0.45, 0.4, 0.5]} color={coping} />
          <Box at={[0.06, 0.52, 0]} size={[0.4, 0.05, 0.45]} color="#3f8fd6" />
        </group>
      ))}
      {[-1, 1].map((side) => <group key={'ladder' + side} position={[w / 2 - 1, 0, side * (d / 2 + 0.05)]}>
        {[-0.2, 0.2].map((x) => <mesh key={x} position={[x, 0.35, 0]} rotation-y={Math.PI / 2}><torusGeometry args={[0.22, 0.03, 6, 10, Math.PI]} /><meshStandardMaterial color="#d9d2bd" metalness={0.6} roughness={0.3} /></mesh>)}
      </group>)}
      {/* Lifeguard chair */}
      <group position={[1.5, 0, -d / 2 - 1.2]}>
        {[-1, 1].flatMap((x) => [-1, 1].map((z) => <Rod key={`${x}${z}`} at={[x * 0.3, 0.75, z * 0.25]} length={1.5} radius={0.04} color={coping} />))}
        <Box at={[0, 1.5, 0]} size={[0.7, 0.08, 0.6]} color="#e8304a" />
        <Box at={[0, 1.85, -0.28]} size={[0.7, 0.6, 0.06]} color="#e8304a" />
      </group>
      <mesh position={[-3, 0.14, -d / 2 - 0.8]} rotation-x={-Math.PI / 2}><torusGeometry args={[0.28, 0.1, 8, 16]} /><meshStandardMaterial color="#ff6f61" /></mesh>
      {[-1, 1].map((x) => <group key={'light' + x} position={[x * 7.2, 0, -4.2]} rotation-y={x * -0.6}><Floodlight /></group>)}
      {[-6, -3, 0, 3, 6].map((x, i) => <group key={'palm' + x} position={[x, 0, 4.3]} scale={0.75 + (i % 2) * 0.1}><Palm /></group>)}
    </group>
  )
}


/** The L-shaped outline of both basins together, as (x, z) corners; `grow` pushes it outwards for the edge. */
const resortOutline = (grow: number) => [
  [-5.5 - grow, -3.5 - grow], [2.5 + grow, -3.5 - grow], [2.5 + grow, 4.6 + grow],
  [-0.5 - grow, 4.6 + grow], [-0.5 - grow, 0.5 + grow], [-5.5 - grow, 0.5 + grow],
]
// Shapes are drawn in x/y and laid flat, so the shape's y is the world's -z.
const outlineShape = (corners: number[][]) => new Shape(corners.map(([x, z]) => new Vector2(x, -z)))

function ResortPool() {
  const { basin, rim } = useMemo(() => {
    const rim = outlineShape(resortOutline(0.28))
    rim.holes.push(outlineShape(resortOutline(0)))
    return { basin: outlineShape(resortOutline(0)), rim }
  }, [])
  return (
    <group>
      <Box at={[0, 0.05, 0]} size={[13, 0.1, 11.5]} color={wood} />
      {Array.from({ length: 22 }, (_, i) => <Box key={i} at={[-6.5 + i * 0.6 + 0.3, 0.102, 0]} size={[0.02, 0.005, 11.5]} color="#a87447" />)}
      <mesh rotation-x={-Math.PI / 2} position-y={0.11}><shapeGeometry args={[basin]} />
        <meshStandardMaterial color="#4fb8e8" roughness={0.05} emissive="#1f6fa8" emissiveIntensity={0.18} /></mesh>
      <mesh rotation-x={-Math.PI / 2} position-y={0.113}><shapeGeometry args={[outlineShape(resortOutline(-0.6))]} />
        <meshStandardMaterial color="#2f8fd0" roughness={0.05} transparent opacity={0.35} depthWrite={false} /></mesh>
      <mesh rotation-x={-Math.PI / 2} position-y={0.15}><shapeGeometry args={[rim]} /><meshStandardMaterial color={coping} /></mesh>
      {/* Steps down into the shallow end */}
      {[0, 1, 2].map((i) => <Box key={'step' + i} at={[1, 0.115, 4.3 - i * 0.3]} size={[3, 0.01, 0.08]} color="#ffffff" />)}
      {[[-3, -2], [0.5, -0.5], [1.4, 3]].map(([x, z]) => <mesh key={x} position={[x, 0.15, z]} rotation-x={-Math.PI / 2}>
        <torusGeometry args={[0.22, 0.08, 8, 14]} /><meshStandardMaterial color="#ff6f61" />
      </mesh>)}
      {/* Rows of sun loungers under yellow parasols */}
      {[-5.2, -3.6, -2, -0.4, 1.2].map((x, i) => <group key={'back' + x}>
        <group position={[x, 0.1, -4.85]}><Lounger color={sunny} /></group>
        {i % 2 === 0 && <group position={[x + 0.8, 0.1, -5.2]} scale={0.8}><Parasol color={sunny} stripes={false} /></group>}
      </group>)}
      {[-0.8, 0.8, 2.4].map((z) => <group key={'side' + z} position={[4.6, 0.1, z]} rotation-y={-Math.PI / 2}><Lounger color={sunny} /></group>)}
      <group position={[4.6, 0.1, -2.2]} scale={0.8}><Parasol color={sunny} stripes={false} /></group>
      {/* Palms in planters at the corners */}
      {[[-6, 5], [5.8, 4.8], [-6, -5.2], [5.8, -5.2], [-3.5, 2.5]].map(([x, z], i) => <group key={'palm' + i} position={[x, 0.1, z]}>
        <mesh position-y={0.2}><cylinderGeometry args={[0.45, 0.4, 0.4, 10]} /><meshStandardMaterial color={coping} /></mesh>
        <group position-y={0.35} scale={0.7 + (i % 2) * 0.12}><Palm /></group>
      </group>)}
    </group>
  )
}

function ModernClubhouse({ name }: { name: string }) {
  const glass = '#2f5f8a'
  return (
    <group>
      <Box at={[0, 0.06, 0]} size={[12, 0.12, 9.5]} color={sand} />
      {/* Main white block with a glass band and vertical fins */}
      <Box at={[-1, 1.65, -1.6]} size={[7, 3.1, 4.4]} color="#fbfaf5" />
      <mesh position={[-1, 1.25, 0.62]}><boxGeometry args={[6.6, 1.5, 0.04]} /><meshStandardMaterial color={glass} roughness={0.1} metalness={0.3} /></mesh>
      {Array.from({ length: 14 }, (_, i) => <Box key={'fin' + i} at={[-4.25 + i * 0.5, 2.55, 0.66]} size={[0.06, 1.1, 0.12]} color="#e4e2da" />)}
      <Box at={[-1, 3.3, -1.4]} size={[7.6, 0.2, 5.2]} color="#e4e2da" />
      {/* Rooftop pergola */}
      {Array.from({ length: 9 }, (_, i) => <Box key={'slat' + i} at={[0.4 + i * 0.32, 4.05, -1.4]} size={[0.08, 0.08, 3.6]} color="#a87447" />)}
      {[-1, 1].flatMap((z) => [0.4, 3].map((x) => <Box key={`${x}${z}`} at={[x, 3.7, -1.4 + z * 1.7]} size={[0.1, 0.7, 0.1]} color="#a87447" />))}
      {/* Lower wing */}
      <Box at={[4.1, 1.1, -2]} size={[3.2, 2.2, 3.6]} color="#e9dfc8" />
      <Box at={[4.1, 2.28, -2]} size={[3.5, 0.16, 3.9]} color="#8d8f88" />
      <mesh position={[4.1, 1, -0.18]}><boxGeometry args={[2.6, 1.3, 0.04]} /><meshStandardMaterial color={glass} roughness={0.1} metalness={0.3} /></mesh>
      <Box at={[-3.4, 0.75, 0.66]} size={[1, 1.5, 0.06]} color="#1b2b3a" />
      <SignText text={(name || 'Club house').toUpperCase()} at={[-1, 2.95, 0.72]} width={3.2} color="#1d2a7a" textColor="#ffffff" />
      {/* Terrace with yellow parasols */}
      <Box at={[0, 0.17, 2.6]} size={[11, 0.12, 3.6]} color={wood} />
      {[-4, -1.3, 1.4, 4.1].map((x) => <group key={'table' + x} position={[x, 0.22, 2.6]}>
        <group scale={0.85}><Parasol color={sunny} stripes={false} /></group>
        <mesh position-y={0.6}><cylinderGeometry args={[0.35, 0.35, 0.05, 12]} /><meshStandardMaterial color="#ffffff" /></mesh>
        <Rod at={[0, 0.3, 0]} length={0.6} radius={0.03} color="#ffffff" />
        {[0, Math.PI].map((a) => <Box key={a} at={[Math.cos(a) * 0.6, 0.25, Math.sin(a) * 0.6]} size={[0.32, 0.5, 0.32]} color="#ffffff" />)}
      </group>)}
      {/* Low planters along the terrace edge */}
      {[-1, 1].map((side) => <Box key={side} at={[side * 3.3, 0.35, 4.55]} size={[4.2, 0.45, 0.5]} color="#5fae5a" />)}
    </group>
  )
}

function Pergola() {
  return (
    <group>
      <Box at={[0, 0.08, 0]} size={[4, 0.16, 3.2]} color={wood} />
      {[-1, 1].flatMap((x) => [-1, 1].map((z) => <Box key={`${x}${z}`} at={[x * 1.8, 1.35, z * 1.4]} size={[0.16, 2.5, 0.16]} color="#8a5a3a" />))}
      {[-1, 1].map((z) => <Box key={'beam' + z} at={[0, 2.62, z * 1.4]} size={[4.1, 0.16, 0.16]} color="#8a5a3a" />)}
      {Array.from({ length: 11 }, (_, i) => <Box key={'slat' + i} at={[-1.9 + i * 0.38, 2.75, 0]} size={[0.1, 0.1, 3.3]} color="#a87447" />)}
      {[-0.9, 0.9].map((x) => <group key={x} position={[x, 0.16, 0]}>
        <Box at={[0, 0.2, 0]} size={[1.4, 0.3, 2.2]} color="#f4efe0" />
        <Box at={[0, 0.42, 0]} size={[1.3, 0.14, 2.1]} color="#ffffff" />
        <Box at={[0, 0.58, -0.85]} size={[1.1, 0.25, 0.3]} color={x < 0 ? '#4fb3e3' : sunny} />
      </group>)}
      {[-1, 1].map((x) => <mesh key={'curtain' + x} position={[x * 1.8, 1.3, 1.25]}>
        <boxGeometry args={[0.35, 2.3, 0.05]} /><meshStandardMaterial color="#ffffff" transparent opacity={0.85} side={DoubleSide} />
      </mesh>)}
    </group>
  )
}

let basketballTexture: CanvasTexture | null = null
/** Orange leather with the black seams: two crossing great circles and the two curved side seams. */
function basketballSkin() {
  if (basketballTexture) return basketballTexture
  const w = 512
  const h = 256
  const canvas = document.createElement('canvas')
  canvas.width = w; canvas.height = h
  const ctx = canvas.getContext('2d')!
  const image = ctx.createImageData(w, h)
  for (let py = 0; py < h; py++) {
    const lat = (0.5 - (py + 0.5) / h) * Math.PI
    for (let px = 0; px < w; px++) {
      const lon = ((px + 0.5) / w) * Math.PI * 2
      const x = Math.cos(lat) * Math.cos(lon)
      const y = Math.sin(lat)
      const z = Math.cos(lat) * Math.sin(lon)
      const seam = Math.abs(y) < 0.028 || Math.abs(z) < 0.028 || Math.abs(Math.abs(x) - 0.62) < 0.026
      const grain = ((px * 7 + py * 13) % 5) * 3
      const i = (py * w + px) * 4
      if (seam) { image.data[i] = 34; image.data[i + 1] = 22; image.data[i + 2] = 16 }
      else { image.data[i] = 226 - grain; image.data[i + 1] = 110 - grain; image.data[i + 2] = 40 }
      image.data[i + 3] = 255
    }
  }
  ctx.putImageData(image, 0, 0)
  basketballTexture = new CanvasTexture(canvas)
  basketballTexture.colorSpace = SRGBColorSpace
  return basketballTexture
}

function Basketball({ at }: { at: [number, number, number] }) {
  const skin = useMemo(basketballSkin, [])
  return <mesh position={at} rotation={[0.4, 0.8, 0.2]}><sphereGeometry args={[1, 32, 24]} /><meshStandardMaterial map={skin} roughness={0.75} /></mesh>
}

/** A hoop on the baseline, facing +z (towards the court): white pole and arm behind, backboard, rim and net. */
function Hoop() {
  const white = '#f2f5f8'
  const boardY = 3.05
  return (
    <group>
      <Box at={[0, 0.05, -1.0]} size={[0.6, 0.1, 0.6]} color="#174a6b" />
      <Rod at={[0, 1.3, -1.0]} length={2.6} radius={0.1} color={white} />
      <Box at={[0, 0.7, -1.0]} size={[0.26, 1.2, 0.26]} color="#174a6b" />
      <Rod at={[0, 2.8, -0.575]} length={0.94} radius={0.07} color={white} rotation={[Math.atan2(0.85, 0.4), 0, 0]} />
      <Box at={[0, boardY, -0.1]} size={[1.5, 0.95, 0.06]} color="#ffffff" />
      {[-1, 1].flatMap((face) => {
        const z = -0.1 + face * 0.035
        return [
          <Box key={'t' + face} at={[0, boardY + 0.45, z]} size={[1.5, 0.04, 0.01]} color="#3a4652" />,
          <Box key={'b' + face} at={[0, boardY - 0.45, z]} size={[1.5, 0.04, 0.01]} color="#3a4652" />,
          <Box key={'l' + face} at={[-0.73, boardY, z]} size={[0.04, 0.95, 0.01]} color="#3a4652" />,
          <Box key={'r' + face} at={[0.73, boardY, z]} size={[0.04, 0.95, 0.01]} color="#3a4652" />,
          <Box key={'st' + face} at={[0, boardY + 0.04, z]} size={[0.56, 0.04, 0.01]} color={ink} />,
          <Box key={'sb' + face} at={[0, boardY - 0.32, z]} size={[0.56, 0.04, 0.01]} color={ink} />,
          <Box key={'sl' + face} at={[-0.26, boardY - 0.14, z]} size={[0.04, 0.4, 0.01]} color={ink} />,
          <Box key={'sr' + face} at={[0.26, boardY - 0.14, z]} size={[0.04, 0.4, 0.01]} color={ink} />,
        ]
      })}
      <Box at={[0, 2.62, 0.03]} size={[0.14, 0.04, 0.22]} color="#f06a2a" />
      <mesh position={[0, 2.62, 0.35]} rotation-x={Math.PI / 2}><torusGeometry args={[0.23, 0.024, 8, 24]} /><meshStandardMaterial color="#f06a2a" /></mesh>
      <mesh position={[0, 2.42, 0.35]}>
        <cylinderGeometry args={[0.23, 0.15, 0.4, 12, 3, true]} />
        <meshBasicMaterial color="#ffffff" wireframe />
      </mesh>
    </group>
  )
}

/** A flat coloured polygon on the court, from [x, z] corners. */
function Patch({ points, color, y }: { points: [number, number][]; color: string; y: number }) {
  const shape = useMemo(() => new Shape(points.map(([x, z]) => new Vector2(x, -z))), [points])
  return <mesh rotation-x={-Math.PI / 2} position-y={y}><shapeGeometry args={[shape]} /><meshStandardMaterial color={color} /></mesh>
}

function Stripe({ at, size }: { at: [number, number]; size: [number, number] }) {
  return <mesh rotation-x={-Math.PI / 2} position={[at[0], 0.04, at[1]]}><planeGeometry args={size} /><meshBasicMaterial color="#ffffff" /></mesh>
}

function Curve({ at, radius, start = 0, length = Math.PI * 2, width = 0.07 }: { at: [number, number]; radius: number; start?: number; length?: number; width?: number }) {
  return (
    <mesh rotation-x={-Math.PI / 2} position={[at[0], 0.041, at[1]]}>
      <ringGeometry args={[radius - width / 2, radius + width / 2, 40, 1, start, length]} /><meshBasicMaterial color="#ffffff" />
    </mesh>
  )
}

function Disc({ at, radius, color, y, start = 0, length = Math.PI * 2 }: { at: [number, number]; radius: number; color: string; y: number; start?: number; length?: number }) {
  return <mesh rotation-x={-Math.PI / 2} position={[at[0], y, at[1]]}><circleGeometry args={[radius, 40, start, length]} /><meshStandardMaterial color={color} /></mesh>
}

const court = { blue: '#1aa6ef', cyan: '#5fe6ff', pink: '#ff8fd0', yellow: '#fff200', rim: '#1d5d7c' }
const courtHalf = { x: 5.8, z: 3.4 }
const pinkBand: [number, number][] = [[-4.1, -3.4], [-2.2, -3.4], [-2.2, 3.4], [-4.1, 3.4]]
const pinkCorner: [number, number][] = [[0.6, 3.4], [5.8, 3.4], [5.8, 0.9]]
const cyanWedge: [number, number][] = [[-1.4, -3.4], [5.8, -3.4], [5.8, -1.4], [0.4, 0.3]]
const balls: [number, number, number][] = [[-1.5, 1.2, 0.3], [0.9, -0.7, 1.4], [1.7, 0.8, 2.2], [-0.5, 2.3, 0.9], [-4.9, 2.7, 1.8]]

/** A street court in bold colour blocks; `scale` is its x/z stretch, which upright props undo to keep their shape. */
function BasketballCourt({ name, scale = 1 }: { name: string; scale?: number }) {
  const upright = [1 / scale, 1, 1 / scale] as const
  const { x: hx, z: hz } = courtHalf
  const hoopX = 5.45
  const rimX = hoopX - 0.35 / scale
  const arc = 2.7
  const keyEnd = 3.5
  return (
    <group>
      <Box at={[0, 0.01, 0]} size={[13.4, 0.02, 8.4]} color={court.rim} />
      <Box at={[0, 0.024, 0]} size={[hx * 2, 0.01, hz * 2]} color={court.blue} />
      <Patch points={pinkBand} color={court.pink} y={0.031} />
      <Patch points={pinkCorner} color={court.pink} y={0.031} />
      <Patch points={cyanWedge} color={court.cyan} y={0.032} />
      {[-1, 1].map((side) => {
        const toward = side > 0 ? Math.PI / 2 : -Math.PI / 2
        const fill = side > 0 ? court.cyan : court.blue
        return <group key={side}>
          <Disc at={[side * rimX, 0]} radius={arc} color={fill} y={0.033} start={toward} length={Math.PI} />
          <Box at={[side * (rimX + hx) / 2, 0.0335, 0]} size={[hx - rimX, 0.001, arc * 2]} color={fill} />
          <Box at={[side * (hx + keyEnd) / 2, 0.035, 0]} size={[hx - keyEnd, 0.002, 2.1]} color={court.yellow} />
          <Disc at={[side * keyEnd, 0]} radius={0.95} color={court.yellow} y={0.036} start={toward} length={Math.PI} />
          <Curve at={[side * rimX, 0]} radius={arc} start={toward} length={Math.PI} />
          {[-1, 1].map((z) => <Stripe key={'3' + z} at={[side * (rimX + hx) / 2, z * arc]} size={[hx - rimX, 0.07]} />)}
          {[-1, 1].map((z) => <Stripe key={'k' + z} at={[side * (hx + keyEnd) / 2, z * 1.05]} size={[hx - keyEnd, 0.07]} />)}
          {[-1, 1].map((z) => <Stripe key={'lane' + z} at={[side * (hx + keyEnd) / 2, z * 0.4]} size={[hx - keyEnd, 0.05]} />)}
          <Stripe at={[side * keyEnd, 0]} size={[0.07, 2.1]} />
          <Curve at={[side * keyEnd, 0]} radius={0.95} />
          <group position-x={side * hoopX} scale={upright}>
            <group rotation-y={side > 0 ? -Math.PI / 2 : Math.PI / 2}><Hoop /></group>
          </group>
        </group>
      })}
      <Disc at={[0, 0]} radius={1.05} color={court.yellow} y={0.037} />
      <Curve at={[0, 0]} radius={1.05} />
      <Stripe at={[0, 0]} size={[0.07, hz * 2]} />
      <Stripe at={[0, 0]} size={[2.1, 0.06]} />
      {[-1, 1].map((side) => <Stripe key={'side' + side} at={[0, side * hz]} size={[hx * 2 + 0.07, 0.08]} />)}
      {[-1, 1].map((side) => <Stripe key={'base' + side} at={[side * hx, 0]} size={[0.08, hz * 2]} />)}

      {[0, 1, 2].map((step) => <Box key={step} at={[0, 0.1 + step * 0.1, -3.62 - step * 0.2]} size={[6, 0.2 + step * 0.2, 0.2]} color="#eef2f5" />)}
      {[-1, 1].map((x) => <group key={'bench' + x} position={[x * 2.8, 0, 3.85]} scale={upright}>
        <Box at={[0, 0.42, 0]} size={[2.2, 0.08, 0.42]} color="#f4f6f8" />
        {[-0.95, 0.95].map((leg) => <Box key={leg} at={[leg, 0.2, 0]} size={[0.08, 0.4, 0.36]} color="#f4f6f8" />)}
      </group>)}
      {[[-6.45, -3.95], [6.45, -3.95], [-6.45, 3.95], [6.45, 3.95], [0, 4.0]].map(([x, z], i) => <group key={'post' + i} position={[x, 0, z]} scale={upright}>
        <Rod at={[0, 2.6, 0]} length={5.2} radius={0.09} color="#174a6b" />
        <group position-y={5.2}>
          <mesh position-y={0.03}><cylinderGeometry args={[0.34, 0.34, 0.08, 16]} /><meshStandardMaterial color="#174a6b" /></mesh>
          <mesh position-y={-0.03}><cylinderGeometry args={[0.3, 0.3, 0.04, 16]} /><meshStandardMaterial color="#fff8dc" emissive="#fff1b0" emissiveIntensity={0.9} /></mesh>
        </group>
      </group>)}
      {balls.map(([x, z, turn]) => <group key={x} position={[x, 0, z]} scale={upright}>
        <group rotation-y={turn} scale={0.2}><Basketball at={[0, 1.15, 0]} /></group>
      </group>)}
      <group position-z={-4.25} scale={upright}>
        {[-1.6, 1.6].map((x) => <Rod key={x} at={[x, 1, 0]} length={2} radius={0.05} color="#174a6b" />)}
        <SignText text={(name || 'The courts').toUpperCase()} at={[0, 1.75, 0]} width={3.6} color={court.pink} textColor="#ffffff" />
      </group>
    </group>
  )
}

/** Entrance centres along the front side and the mesh panels between them, as [centre x, width]. */
const padelEntries = [-3.5, 3.5]
const padelFront: [number, number][] = [[-7.3, 5.5], [0, 4.8], [7.3, 5.5]]

function PadelCourt({ name }: { name: string }) {
  return (
    <group>
      <Box at={[0, 0.01, 0]} size={[21.2, 0.02, 11.4]} color="#5aa36a" />
      <Box at={[0, 0.024, 0]} size={[20, 0.01, 10]} color="#2f6fc0" />
      {[[0, 4.98, 20, 0.06], [0, -4.98, 20, 0.06], [-9.98, 0, 0.06, 10], [9.98, 0, 0.06, 10], [-6.5, 0, 0.06, 10], [6.5, 0, 0.06, 10], [0, 0, 13, 0.06]].map(([x, z, w, d], i) =>
        <Box key={i} at={[x, 0.034, z]} size={[w, 0.006, d]} color="#ffffff" />)}
      <mesh position-y={0.5}><boxGeometry args={[0.04, 0.8, 10]} /><meshStandardMaterial color={ink} transparent opacity={0.45} depthWrite={false} /></mesh>
      <Box at={[0, 0.92, 0]} size={[0.07, 0.06, 10]} color="#ffffff" />
      {/* Glass back walls and mesh sides */}
      {[-1, 1].map((side) => <mesh key={'glass' + side} position={[side * 10.05, 1.25, 0]}>
        <boxGeometry args={[0.05, 2.3, 10]} /><meshStandardMaterial color="#bfe6ff" transparent opacity={0.42} depthWrite={false} />
      </mesh>)}
      <mesh position={[0, 1.35, -5.05]}>
        <boxGeometry args={[20, 2.5, 0.03]} /><meshStandardMaterial color="#1d2a7a" transparent opacity={0.28} depthWrite={false} />
      </mesh>
      {/* Front mesh with an open entrance in each half, clear of the net */}
      {padelFront.map(([x, w]) => <mesh key={'front' + x} position={[x, 1.35, 5.05]}>
        <boxGeometry args={[w, 2.5, 0.03]} /><meshStandardMaterial color="#1d2a7a" transparent opacity={0.28} depthWrite={false} />
      </mesh>)}
      {[-10.05, -5, 0, 5, 10.05].flatMap((x) => [-1, 1].map((z) => <Box key={`${x}${z}`} at={[x, 1.4, z * 5.05]} size={[0.09, 2.8, 0.09]} color="#1d2a7a" />))}
      {padelEntries.flatMap((x) => [-1, 1].map((side) => <Box key={'entry' + x + side} at={[x + side * 1.1, 1.4, 5.05]} size={[0.12, 2.8, 0.12]} color="#1d2a7a" />))}
      {padelEntries.map((x) => <Box key={'lintel' + x} at={[x, 2.75, 5.05]} size={[2.32, 0.1, 0.1]} color="#1d2a7a" />)}
      <mesh position={[3.8, 0.22, -2]}><sphereGeometry args={[0.14, 10, 8]} /><meshStandardMaterial color="#e6f24a" /></mesh>
      <SignText text={(name || 'Padel').toUpperCase()} at={[-6.5, 3.1, -5.1]} width={5.2} color="#e8304a" textColor="#ffffff" />
    </group>
  )
}

function Car({ color }: { color: string }) {
  return (
    <group>
      <Box at={[0, 0.38, 0]} size={[0.95, 0.42, 2]} color={color} />
      <Box at={[0, 0.75, -0.1]} size={[0.85, 0.36, 1.1]} color="#cfe8f5" />
      <Box at={[0, 0.95, -0.1]} size={[0.87, 0.05, 1.12]} color={color} />
      {[-1, 1].flatMap((x) => [-1, 1].map((z) => <mesh key={`${x}${z}`} position={[x * 0.47, 0.2, z * 0.65]} rotation-z={Math.PI / 2}>
        <cylinderGeometry args={[0.18, 0.18, 0.14, 10]} /><meshStandardMaterial color={ink} />
      </mesh>))}
      {[-0.3, 0.3].map((x) => <Glow key={x} at={[x, 0.45, 1.01]} size={0.07} />)}
    </group>
  )
}

function Parking() {
  const colors = ['#e8304a', '#ffffff', '#3f7fe0', '#2f3a48', '#f2b632', '#8fd14f', '#c9c5b8', '#ff8fb0']
  const stalls = [-4.4, -2.2, 0, 2.2, 4.4]
  const taken = [[1, 1, 0, 1, 1], [1, 0, 1, 1, 0]]
  return (
    <group>
      <Box at={[0, 0.04, 0]} size={[12.6, 0.08, 9]} color="#c9c5b8" />
      <Box at={[0, 0.07, 0]} size={[12, 0.06, 8.4]} color={asphalt} />
      {[-1, 1].map((side) => <Box key={side} at={[side * 6.15, 0.05, 0]} size={[0.5, 0.08, 3.2]} color={asphalt} />)}
      {[-1, 1].map((row) => <group key={row}>
        {[...stalls.map((x) => x - 1.1), stalls[4] + 1.1].map((x) => <Box key={'line' + x} at={[x, 0.105, row * 2.6]} size={[0.07, 0.01, 2.6]} color="#ffffff" />)}
        {stalls.map((x, i) => taken[row > 0 ? 1 : 0][i] ? <group key={'car' + x} position={[x, 0.1, row * 2.6]} rotation-y={row > 0 ? Math.PI : 0}>
          <Car color={colors[(i * 3 + (row > 0 ? 2 : 0)) % colors.length]} />
        </group> : null)}
      </group>)}
      {[-3, 0, 3].map((x) => <Box key={'arrow' + x} at={[x, 0.105, 0]} size={[1, 0.01, 0.12]} color="#ffffff" />)}
      <group position={[-6.4, 0, -4.2]}>
        <Rod at={[0, 1, 0]} length={2} radius={0.05} color="#9a9e92" />
        <Box at={[0, 2.1, 0]} size={[0.6, 0.6, 0.06]} color="#3f7fe0" />
        <Box at={[-0.08, 2.1, 0.04]} size={[0.08, 0.4, 0.02]} color="#ffffff" />
        <Ball at={[0.04, 2.2, 0.04]} size={[0.14, 0.11, 0.02]} color="#ffffff" />
      </group>
    </group>
  )
}

function PalmRow({ palmCovered }: { palmCovered?: (x: number) => boolean }) {
  return <group>{[-3.3, -1.1, 1.1, 3.3].map((x, i) => !palmCovered?.(x) &&
    <group key={x} position-x={x} rotation-y={i * 1.3} scale={0.8 + (i % 2) * 0.15}><Palm /></group>)}</group>
}

/** Resort pieces, keyed by site kind. Buildings and courts show their name on a sign. */
export const resortModels: Partial<Record<Site['kind'], (props: { name: string; scale?: number; palmCovered?: (x: number) => boolean }) => ReactNode>> = {
  lappool: LapPool, resortpool: ResortPool, clubmodern: ModernClubhouse, pergola: Pergola,
  basketball: BasketballCourt, padel: PadelCourt, parking: Parking, palmrow: PalmRow, floodlight: Floodlight,
}
