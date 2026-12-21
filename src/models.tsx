import { useMemo } from 'react'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import {
  BoxGeometry, CanvasTexture, CylinderGeometry, ExtrudeGeometry, IcosahedronGeometry,
  Shape, ShapeGeometry, SphereGeometry, SRGBColorSpace, Vector3,
} from 'three'
export type ObjectKind = 'robot' | 'apple' | 'tree' | 'rock'

const sphere = new SphereGeometry(1, 16, 12)
const poly = new IcosahedronGeometry(1, 1)
const box = new BoxGeometry(1, 1, 1)
const rounded = new RoundedBoxGeometry(1, 1, 1, 3, 0.19)
const trunk = new CylinderGeometry(0.75, 1, 1, 8)

type Triple = [number, number, number]

function Blob({ at, size, color, faceted = false, rotation = [0, 0, 0] }: {
  at: Triple; size: Triple; color: string; faceted?: boolean; rotation?: Triple
}) {
  return (
    <mesh geometry={faceted ? poly : sphere} position={at} scale={size} rotation={rotation} castShadow receiveShadow>
      <meshStandardMaterial color={color} roughness={0.88} flatShading={faceted} />
    </mesh>
  )
}

function Rounded({ at, size, color, rotation = [0, 0, 0], metalness = 0 }: {
  at: Triple; size: Triple; color: string; rotation?: Triple; metalness?: number
}) {
  return (
    <mesh geometry={rounded} position={at} scale={size} rotation={rotation} castShadow receiveShadow>
      <meshStandardMaterial color={color} metalness={metalness} roughness={0.55} />
    </mesh>
  )
}

function Branch({ from, to, width, color = '#94613a' }: {
  from: Triple; to: Triple; width: number; color?: string
}) {
  const start = new Vector3(...from)
  const end = new Vector3(...to)
  const direction = end.clone().sub(start)
  return (
    <mesh
      geometry={trunk}
      position={start.addScaledVector(direction, 0.5)}
      scale={[width, direction.length(), width]}
      onUpdate={(mesh) => mesh.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), direction.normalize())}
      castShadow receiveShadow
    >
      <meshStandardMaterial color={color} roughness={0.94} />
    </mesh>
  )
}

const crowns: Triple[] = [
  [-0.38, 1.57, 0.08], [0.35, 1.62, 0.23], [0.05, 1.72, -0.36],
  [-0.27, 1.95, -0.13], [0.26, 2.02, -0.02], [0.02, 2.22, 0.07], [0, 1.83, 0.42],
]
const leafSizes: Triple[] = [
  [0.60, 0.53, 0.53], [0.52, 0.52, 0.56], [0.59, 0.54, 0.49],
  [0.56, 0.56, 0.52], [0.57, 0.52, 0.51], [0.48, 0.43, 0.48], [0.48, 0.45, 0.48],
]
const foliage = [
  ['#659b3c', '#74a545', '#79a849', '#86b64c', '#79ad43', '#9ac55e', '#81ad46'],
  ['#4d884d', '#619c54', '#69a653', '#77ac56', '#70a95b', '#8ebc61', '#73a855'],
  ['#81a83d', '#90b145', '#8eb746', '#a0bf4f', '#99b949', '#b2ca63', '#98b74e'],
]

export function Tree({ at = [0, 0, 0], scale = 1, variant = 0, rotation = 0 }: {
  at?: Triple; scale?: number; variant?: number; rotation?: number
}) {
  return (
    <group position={at} scale={scale} rotation-y={rotation}>
      <Branch from={[0, -0.025, 0]} to={[0.01, 1.78, 0.02]} width={0.185} />
      <Branch from={[0, 0.74, 0]} to={[-0.50, 1.61, 0.05]} width={0.103} color="#a16e42" />
      <Branch from={[0.015, 0.89, 0.03]} to={[0.52, 1.66, 0.18]} width={0.105} color="#96653c" />
      <Branch from={[0.01, 0.09, 0]} to={[0.29, -0.025, 0.18]} width={0.095} />
      <Branch from={[0, 0.10, 0]} to={[-0.26, -0.03, 0.16]} width={0.087} />
      {crowns.map((point, index) => (
        <Blob key={index} at={point} size={leafSizes[index]} color={foliage[variant][index]} faceted rotation={[0.13 * index, 0.7 * index, 0.12]} />
      ))}
      <Blob at={[-0.48, 1.85, 0.36]} size={[0.28, 0.25, 0.25]} color={foliage[variant][4]} faceted />
      <Blob at={[0.43, 1.93, 0.35]} size={[0.28, 0.26, 0.24]} color={foliage[variant][5]} faceted />
    </group>
  )
}

export function Rock({ at = [0, 0, 0], scale = 1, rotation = 0, light = false }: {
  at?: Triple; scale?: number; rotation?: number; light?: boolean
}) {
  return (
    <group position={at} scale={scale} rotation-y={rotation}>
      <Blob at={[0, 0.22, 0]} size={[0.42, 0.34, 0.36]} color={light ? '#b9b7a3' : '#969e91'} faceted rotation={[0.10, 0.25, -0.22]} />
      <Blob at={[0.31, 0.09, 0.17]} size={[0.19, 0.14, 0.17]} color={light ? '#c8c0ab' : '#adb0a0'} faceted />
    </group>
  )
}

function Apple() {
  return (
    <group>
      <Blob at={[-0.105, 0.28, 0]} size={[0.245, 0.266, 0.252]} color="#ec4949" rotation={[0, 0, -0.18]} />
      <Blob at={[0.105, 0.28, 0]} size={[0.245, 0.255, 0.252]} color="#dd353c" rotation={[0, 0, 0.20]} />
      <Blob at={[0, 0.215, 0.02]} size={[0.285, 0.22, 0.25]} color="#e44342" />
      <Branch from={[0, 0.44, 0]} to={[0.035, 0.64, -0.025]} width={0.031} color="#654334" />
      <Blob at={[0.14, 0.59, 0]} size={[0.16, 0.044, 0.072]} color="#5d9d3c" rotation={[0, 0.15, 0.4]} />
    </group>
  )
}

function Robot() {
  return (
    <group>
      {[-1, 1].map((side) => (
        <group key={side}>
          <Rounded at={[side * 0.223, 0.115, 0.085]} size={[0.38, 0.22, 0.48]} color="#378773" />
          <Rounded at={[side * 0.223, 0.19, 0.08]} size={[0.36, 0.18, 0.44]} color="#d9f6df" />
          <Blob at={[side * 0.22, 0.29, 0]} size={[0.092, 0.14, 0.10]} color="#3d5652" />
          <Rounded at={[side * 0.46, 0.53, 0.036]} size={[0.19, 0.34, 0.23]} color="#cfedda" rotation={[0, 0, side * 0.20]} />
          <Blob at={[side * 0.48, 0.42, 0.04]} size={[0.09, 0.10, 0.099]} color="#388675" />
          <Blob at={[side * 0.52, 1.063, -0.012]} size={[0.107, 0.165, 0.163]} color="#e8ab57" />
        </group>
      ))}
      <Rounded at={[0, 0.53, 0]} size={[0.69, 0.44, 0.48]} color="#e2f5df" />
      <Rounded at={[0, 0.54, 0.238]} size={[0.31, 0.19, 0.043]} color="#3e7972" />
      <Rounded at={[0, 0.54, 0.265]} size={[0.11, 0.052, 0.017]} color="#8df6cd" />
      <Blob at={[0, 0.76, 0]} size={[0.15, 0.085, 0.15]} color="#365953" />
      <Rounded at={[0, 1.075, 0]} size={[1.07, 0.66, 0.67]} color="#e7f5df" />
      <Rounded at={[0, 1.075, 0.305]} size={[0.92, 0.52, 0.12]} color="#223d3d" metalness={0.12} />
      {[-0.19, 0.19].map((x) => (
        <mesh key={x} geometry={rounded} position={[x, 1.098, 0.372]} scale={[0.112, 0.185, 0.024]}>
          <meshStandardMaterial color="#9bf8e1" emissive="#51e5c4" emissiveIntensity={0.7} />
        </mesh>
      ))}
      <Rounded at={[0, 0.987, 0.37]} size={[0.07, 0.023, 0.02]} color="#8debd0" />
      <Branch from={[0.04, 1.37, -0.04]} to={[0.10, 1.56, -0.045]} width={0.037} color="#4c655c" />
      <Blob at={[0.107, 1.585, -0.045]} size={[0.083, 0.082, 0.083]} color="#f6bc60" />
    </group>
  )
}

export function ObjectModel({ kind }: { kind: ObjectKind }) {
  switch (kind) {
    case 'robot': return <Robot />
    case 'apple': return <Apple />
    case 'tree': return <Tree scale={0.72} variant={2} />
    case 'rock': return <Rock scale={1.18} rotation={0.45} />
  }
}

function randomGenerator(seed: number) {
  let state = seed
  return () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0
    return state / 4294967296
  }
}

function terrainShape(width: number, height: number, radius: number) {
  const x = width / 2
  const y = height / 2
  const shape = new Shape()
  shape.moveTo(-x + radius, -y)
  shape.lineTo(x - radius, -y)
  shape.quadraticCurveTo(x, -y, x, -y + radius)
  shape.lineTo(x, y - radius)
  shape.quadraticCurveTo(x, y, x - radius, y)
  shape.lineTo(-x + radius, y)
  shape.quadraticCurveTo(-x, y, -x, y - radius)
  shape.lineTo(-x, -y + radius)
  shape.quadraticCurveTo(-x, -y, -x + radius, -y)
  return shape
}

const islandWidth = 11.45
const islandDepth = 8.95
const terrainTop = new ShapeGeometry(terrainShape(islandWidth, islandDepth, 1.02), 12)
const topUv = terrainTop.getAttribute('uv')
for (let i = 0; i < topUv.count; i++) {
  topUv.setXY(i, topUv.getX(i) / islandWidth + 0.5, topUv.getY(i) / islandDepth + 0.5)
}

function earthGeometry(width: number, depth: number, height: number, bevel: number) {
  return new ExtrudeGeometry(terrainShape(width, depth, 0.95), {
    depth: height, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel,
    bevelSegments: 3, curveSegments: 12, steps: 1,
  })
}

const grassEdge = earthGeometry(11.25, 8.75, 0.125, 0.11)
const topSoil = earthGeometry(11.17, 8.68, 0.36, 0.16)
const bottomSoil = earthGeometry(10.80, 8.32, 0.43, 0.20)

function grassTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = 1536
  canvas.height = 1200
  const ctx = canvas.getContext('2d')!
  const random = randomGenerator(3001)
  ctx.fillStyle = '#8eb459'
  ctx.fillRect(0, 0, canvas.width, canvas.height)

  for (let i = 0; i < 96; i++) {
    const x = random() * canvas.width
    const y = random() * canvas.height
    const radius = 30 + random() * 200
    const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius)
    gradient.addColorStop(0, i % 3 ? '#c5d47736' : '#628b424f')
    gradient.addColorStop(1, '#a2bc5100')
    ctx.fillStyle = gradient
    ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2)
  }

  const cell = 135
  for (let row = -3; row < 3; row++) {
    for (let col = -4; col < 4; col++) {
      const x = canvas.width / 2 + col * cell
      const y = canvas.height / 2 + row * cell
      ctx.fillStyle = (col + row) % 2 === 0 ? '#d9e99118' : '#597e3511'
      ctx.fillRect(x, y, cell, cell)
      ctx.strokeStyle = '#587c3823'
      ctx.lineWidth = 1.5
      ctx.strokeRect(x, y, cell, cell)
    }
  }

  const grain = ['#d3df8a54', '#648e423e', '#84a64e97', '#bbce7365', '#648d3b64']
  for (let i = 0; i < 35000; i++) {
    const x = random() * canvas.width
    const y = random() * canvas.height
    ctx.fillStyle = grain[i % grain.length]
    ctx.fillRect(x, y, 0.6 + random() * 2.4, 0.6 + random() * 3.1)
  }

  for (let i = 0; i < 300; i++) {
    const x = random() * canvas.width
    const y = random() * canvas.height
    const size = 1 + random() * 3
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.lineTo(x - size, y - size * 1.8)
    ctx.moveTo(x, y)
    ctx.lineTo(x + size * 0.24, y - size * 2.4)
    ctx.moveTo(x, y)
    ctx.lineTo(x + size, y - size * 1.65)
    ctx.strokeStyle = i % 2 ? '#527a3970' : '#e3e69584'
    ctx.lineWidth = 1.2
    ctx.stroke()
  }

  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 8
  return texture
}

function Fence({ at, rotation = 0, spans = 2 }: { at: Triple; rotation?: number; spans?: number }) {
  const gap = 1.12
  return (
    <group position={at} rotation-y={rotation}>
      {Array.from({ length: spans + 1 }, (_, index) => (
        <group key={index} position-x={index * gap}>
          <Rounded at={[0, 0.36, 0]} size={[0.16, 0.77, 0.18]} color="#b9824e" rotation={[0, 0, (index % 2 - 0.5) * 0.04]} />
          <Rounded at={[0, 0.738, 0]} size={[0.192, 0.11, 0.21]} color="#d4a36a" />
          <mesh geometry={box} position={[0, 0.49, 0.098]} scale={[0.04, 0.045, 0.012]} rotation-z={0.4}>
            <meshStandardMaterial color="#8c5d3d" />
          </mesh>
        </group>
      ))}
      {Array.from({ length: spans }, (_, index) => (
        <group key={index} position-x={(index + 0.5) * gap}>
          <Rounded at={[0, 0.47, 0]} size={[1.14, 0.125, 0.12]} color="#c18d54" rotation={[0, 0, (index % 2 - 0.5) * 0.07]} />
          <Rounded at={[0, 0.245, 0]} size={[1.14, 0.105, 0.11]} color="#a97144" />
        </group>
      ))}
    </group>
  )
}

function MeadowSign() {
  return (
    <group position={[3.56, 0, 3.79]} rotation={[0, -0.18, -0.085]}>
      <Rounded at={[0, 0.30, 0]} size={[0.115, 0.63, 0.14]} color="#a57249" />
      <Rounded at={[0, 0.53, 0.045]} size={[0.66, 0.33, 0.105]} color="#d6aa70" />
      <Branch from={[-0.08, 0.44, 0.11]} to={[0.016, 0.58, 0.112]} width={0.016} color="#507447" />
      <Blob at={[0.044, 0.563, 0.108]} size={[0.104, 0.049, 0.025]} color="#628b4a" rotation={[0, 0, 0.54]} />
    </group>
  )
}

function Bench() {
  return (
    <group position={[-2.35, 0, -3.57]} rotation-y={0.19}>
      {[-0.52, 0.52].map((x) => (
        <group key={x} position-x={x}>
          <Rounded at={[0, 0.18, 0.18]} size={[0.10, 0.38, 0.12]} color="#986746" />
          <Rounded at={[0, 0.35, -0.18]} size={[0.10, 0.71, 0.11]} color="#986746" rotation={[-0.12, 0, 0]} />
        </group>
      ))}
      <Rounded at={[0, 0.36, 0.14]} size={[1.28, 0.095, 0.21]} color="#d4a46b" />
      <Rounded at={[0, 0.36, -0.074]} size={[1.28, 0.095, 0.20]} color="#ce985e" />
      <Rounded at={[0, 0.60, -0.18]} size={[1.25, 0.12, 0.095]} color="#d09b64" />
      <Rounded at={[0, 0.46, -0.16]} size={[1.25, 0.10, 0.095]} color="#bf8652" />
    </group>
  )
}

function BorderPlants() {
  const patches = useMemo(() => {
    const random = randomGenerator(9346)
    const layers = new Map<string, SphereGeometry[]>()
    function petal(color: string, x: number, y: number, z: number, size: Triple, rotation = 0) {
      const geometry = new SphereGeometry(1, 6, 4)
      geometry.scale(...size).rotateY(rotation).translate(x, y, z)
      const layer = layers.get(color) ?? []
      layer.push(geometry)
      layers.set(color, layer)
    }

    const beds = [
      [-4.45, 3.45, '#fff3d4'], [-3.88, 3.79, '#f4bc64'], [-2.87, 3.67, '#e58db6'],
      [-1.76, 3.72, '#fff3d4'], [1.62, 3.77, '#f9c365'], [2.67, 3.93, '#e798bd'],
      [3.65, 3.53, '#fff3d4'], [4.46, 3.11, '#b8a0ec'], [4.83, 2.05, '#fff3d4'],
      [4.83, -0.06, '#f6c469'], [4.65, -1.32, '#c5a6ed'], [4.67, -2.58, '#fff3d4'],
      [2.93, -3.35, '#f9c769'], [1.40, -3.67, '#d6a5e3'], [0.24, -3.70, '#fff3d4'],
      [-1.10, -3.65, '#ef9dbe'], [-3.36, -3.10, '#edc171'], [-4.74, -1.53, '#b6a1e5'],
      [-4.69, -0.48, '#fff3d4'], [-4.71, 0.86, '#ef9dbe'], [-4.48, 2.37, '#f6ca75'],
    ] as const

    for (const [px, pz, color] of beds) {
      for (let i = 0; i < 5; i++) {
        const x = px + (random() - 0.5) * 0.63
        const z = pz + (random() - 0.5) * 0.59
        const height = 0.12 + random() * 0.18
      const size = 0.050 + random() * 0.042
        petal('#5a863e', x, height * 0.47, z, [0.012, height * 0.55, 0.012])
        petal('#eeb14c', x, height + 0.012, z, [size * 0.54, 0.021, size * 0.54])

        for (let j = 0; j < 5; j++) {
          const angle = j * Math.PI * 0.4
          petal(color, x + Math.cos(angle) * size * 0.66, height, z + Math.sin(angle) * size * 0.66,
            [size * 0.58, 0.019, size * 0.40], -angle)
        }
      }
    }

    for (let i = 0; i < 216; i++) {
      const side = i % 4
      const x = side < 2 ? (side === 0 ? -1 : 1) * (4.38 + random() * 0.74) : (random() - 0.5) * 9.55
      const z = side < 2 ? (random() - 0.5) * 7.70 : (side === 2 ? -1 : 1) * (3.17 + random() * 0.80)
      if (z > 0 && Math.abs(x) < 1.20) continue
      const height = 0.055 + random() * 0.15
      for (let j = 0; j < 3; j++) {
        const blade = new SphereGeometry(1, 5, 3)
        blade.scale(0.017, height, 0.035).rotateZ((j - 1) * 0.43).rotateY(i * 0.88)
        blade.translate(x, height * 0.62, z)
        const color = ['#729d40', '#819f46', '#8bb14d'][j]
        const layer = layers.get(color) ?? []
        layer.push(blade)
        layers.set(color, layer)
      }
    }

    return [...layers].map(([color, geometries]) => {
      const geometry = mergeGeometries(geometries)
      geometries.forEach((part) => part.dispose())
      return { geometry, color }
    })
  }, [])

  return patches.map(({ geometry, color }) => (
    <mesh key={color} geometry={geometry} receiveShadow>
      <meshStandardMaterial color={color} roughness={0.94} />
    </mesh>
  ))
}

const landscaping: [number, number, number][] = [
  [-4.65, 3.33, 0.83], [-4.79, 2.97, 0.59], [-4.85, 1.20, 0.80], [-4.88, -2.83, 0.91],
  [-3.13, -3.66, 0.76], [-1.37, -3.93, 0.44], [1.19, -3.81, 0.62], [1.69, -3.79, 0.45],
  [3.03, -3.55, 0.94], [4.63, -3.0, 0.75], [4.86, -1.58, 0.64], [4.75, 1.88, 0.82],
  [4.78, 2.61, 0.62], [4.55, 3.45, 0.84], [2.22, 3.63, 0.42], [-2.87, 3.89, 0.57],
]

function shadowTexture() {
  const canvas = document.createElement('canvas')
  const size = 256
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')!
  const image = ctx.createImageData(size, size)
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = Math.max(0, Math.abs(x / size - 0.5) - 0.32)
      const dy = Math.max(0, Math.abs(y / size - 0.5) - 0.31)
      const fade = Math.max(0, 1 - Math.hypot(dx, dy) / 0.15)
      const index = (y * size + x) * 4
      image.data.set([62, 78, 50, Math.round(88 * fade * fade)], index)
    }
  }
  ctx.putImageData(image, 0, 0)
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  return texture
}

export function Island() {
  const texture = useMemo(grassTexture, [])
  const contactShadow = useMemo(shadowTexture, [])
  return (
    <group>
      <mesh geometry={bottomSoil} position-y={-0.93} rotation-x={-Math.PI / 2} castShadow receiveShadow>
        <meshStandardMaterial color="#986e50" roughness={0.95} />
      </mesh>
      <mesh geometry={topSoil} position-y={-0.56} rotation-x={-Math.PI / 2} castShadow receiveShadow>
        <meshStandardMaterial color="#bb9262" roughness={0.96} />
      </mesh>
      <mesh geometry={grassEdge} position-y={-0.236} rotation-x={-Math.PI / 2} castShadow receiveShadow>
        <meshStandardMaterial color="#7b9f4d" roughness={0.92} />
      </mesh>
      <mesh geometry={terrainTop} rotation-x={-Math.PI / 2} receiveShadow>
        <meshStandardMaterial map={texture} roughness={1} />
      </mesh>
      <Fence at={[-4.7, 0, -3.91]} spans={8} rotation={0} />
      <Fence at={[5.08, 0, -2.9]} spans={4} rotation={-Math.PI / 2} />
      <Fence at={[-4.68, 0, 3.81]} spans={3} />
      <Fence at={[1.0, 0, 3.81]} spans={2} />
      <Tree at={[-4.22, 0, -2.89]} scale={1.28} variant={1} rotation={-0.3} />
      <Tree at={[-3.20, 0, -3.49]} scale={0.83} variant={0} rotation={0.5} />
      <Tree at={[3.83, 0, -3.24]} scale={1.22} variant={0} rotation={0.28} />
      <Tree at={[4.68, 0, -2.66]} scale={0.72} variant={2} rotation={1.3} />
      <Tree at={[4.78, 0, 0.79]} scale={0.92} variant={1} rotation={0.8} />
      <Tree at={[-4.97, 0, 1.60]} scale={0.84} variant={2} rotation={-0.8} />
      <Bench />
      <MeadowSign />
      <BorderPlants />
      {landscaping.map(([x, z, scale], index) => (
        <group key={index} position={[x, 0, z]} scale={scale} rotation-y={index * 0.94}>
          <Blob at={[-0.12, 0.17, 0]} size={[0.32, 0.28, 0.27]} color={index % 2 ? '#779e45' : '#65934a'} faceted />
          <Blob at={[0.17, 0.12, 0.11]} size={[0.26, 0.21, 0.26]} color="#8bad53" faceted />
        </group>
      ))}
      <Rock at={[-4.15, 0, 3.28]} scale={1.38} rotation={0.45} />
      <Rock at={[4.54, 0, 2.73]} scale={1.29} rotation={0.90} light />
      <Rock at={[-4.50, 0, -1.41]} scale={0.91} rotation={1.9} light />
      <Rock at={[2.60, 0, -3.28]} scale={0.94} rotation={0.81} />
      <Rock at={[4.66, 0, -0.72]} scale={0.71} rotation={1.2} light />
      <Rock at={[-2.78, 0, 3.72]} scale={0.48} rotation={0.38} light />
      {[[0, 3.93, 0.34], [-0.14, 3.58, 0.29], [0.04, 3.22, 0.24], [0.08, 2.91, 0.19]].map(([x, z, size], i) => (
        <Blob key={i} at={[x, 0.015, z]} size={[size, 0.055, size * 0.76]} color={i % 2 ? '#bec4a2' : '#c9c4aa'} faceted rotation={[0, i * 0.36, 0]} />
      ))}
      {[[-3.63, 4.40], [-2.04, 4.41], [2.50, 4.40], [4.28, 4.36], [5.66, 1.66], [5.65, -1.46]].map(([x, z], i) => (
        <Blob key={i} at={[x, -0.52 - i % 2 * 0.22, z]} size={[0.21 + i % 3 * 0.07, 0.14, 0.10]} color={i % 2 ? '#bc9a75' : '#a87e58'} faceted rotation={[0.09, i * 0.72, 0.23]} />
      ))}
      <mesh rotation-x={-Math.PI / 2} position={[0.37, -1.17, -0.02]}>
        <planeGeometry args={[14.9, 12.30]} />
        <meshBasicMaterial map={contactShadow} transparent depthWrite={false} toneMapped={false} />
      </mesh>
    </group>
  )
}
