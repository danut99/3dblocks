import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { memo, useEffect, useMemo, useRef } from 'react'
import type { RefObject } from 'react'
import {
  BufferGeometry, DoubleSide, Float32BufferAttribute, Group, MathUtils, OrthographicCamera,
  PCFShadowMap, Vector3,
} from 'three'
import { Island, ObjectModel } from './models'
import { clampPoint, visionAngle } from './playground'
import type { ObjectKind, PlaygroundObject, Point } from './playground'

export type Pose = Point & { heading: number }
export type View = { zoom: number; x: number; y: number }
export type ScenePreview = { point: Point; kind?: ObjectKind; objectId?: number }
export type SceneHandles = {
  camera: RefObject<OrthographicCamera | null>
  poses: RefObject<Map<number, Pose>>
  view: RefObject<View>
  invalidate: RefObject<(() => void) | null>
}

const cameraOrigin = new Vector3(10, 11.6, 14.5)
const center = new Vector3(0, 0.02, 0)
const cameraRight = new Vector3().crossVectors(new Vector3(0, 1, 0), cameraOrigin).normalize()
const cameraUp = new Vector3().crossVectors(cameraOrigin, cameraRight).normalize()
const defaultView = { zoom: 1, x: 0, y: 0 }
const StaticIsland = memo(Island)

function ViewControls({ handles }: { handles: SceneHandles }) {
  const { camera, size, invalidate } = useThree()
  const current = useRef({ ...defaultView })
  const offset = useMemo(() => new Vector3(), [])
  const target = useMemo(() => new Vector3(), [])

  useEffect(() => {
    handles.camera.current = camera as OrthographicCamera
    handles.invalidate.current = invalidate
    return () => { handles.camera.current = null; handles.invalidate.current = null }
  }, [camera, handles, invalidate])

  useFrame((_, delta) => {
    const orthographic = camera as OrthographicCamera
    const next = handles.view.current
    const t = 1 - Math.exp(-13 * Math.min(delta, 0.05))
    current.current.zoom = MathUtils.lerp(current.current.zoom, next.zoom, t)
    current.current.x = MathUtils.lerp(current.current.x, next.x, t)
    current.current.y = MathUtils.lerp(current.current.y, next.y, t)
    orthographic.zoom = Math.min(size.width / 15.55, size.height / 11.4) * current.current.zoom
    offset.copy(cameraRight).multiplyScalar(current.current.x).addScaledVector(cameraUp, current.current.y + 0.38)
    orthographic.position.copy(cameraOrigin).add(offset)
    orthographic.lookAt(target.copy(center).add(offset))
    orthographic.updateProjectionMatrix()
    orthographic.updateMatrixWorld()
    if (Math.abs(current.current.zoom - next.zoom) > 0.0004 ||
      Math.hypot(current.current.x - next.x, current.current.y - next.y) > 0.003) invalidate()
  }, -3)

  return null
}

function sectorGeometry() {
  const vertices = []
  const indexes = []
  const segments = 36
  for (let i = 0; i <= segments; i++) {
    const angle = (i / segments - 0.5) * visionAngle
    vertices.push(Math.sin(angle), 0.018, Math.cos(angle))
    if (i > 0) indexes.push(segments + 1, i - 1, i)
  }
  vertices.push(0, 0.018, 0)
  return new BufferGeometry().setAttribute('position', new Float32BufferAttribute(vertices, 3)).setIndex(indexes)
}

const sector = sectorGeometry()
const beam = sector.clone()
beam.getAttribute('position').setY(37, 1.07)
const sectorArc = (() => {
  const points = [new Vector3(0, 0.028, 0)]
  for (let i = 0; i <= 36; i++) {
    const angle = (i / 36 - 0.5) * visionAngle
    points.push(new Vector3(Math.sin(angle), 0.028, Math.cos(angle)))
  }
  points.push(points[0])
  return new BufferGeometry().setFromPoints(points)
})()

function VisionCone({ range }: { range: number }) {
  return (
    <group scale={[range, 1, range]}>
      <mesh geometry={sector} renderOrder={2}>
        <meshBasicMaterial color="#62dbff" transparent opacity={0.28} side={DoubleSide} depthWrite={false} toneMapped={false} />
      </mesh>
      <mesh geometry={beam} renderOrder={2}>
        <meshBasicMaterial color="#51c7ff" transparent opacity={0.21} side={DoubleSide} depthWrite={false} toneMapped={false} />
      </mesh>
      <lineLoop geometry={sectorArc} renderOrder={3}>
        <lineBasicMaterial color="#b4f7ff" transparent opacity={0.92} depthWrite={false} toneMapped={false} />
      </lineLoop>
    </group>
  )
}

function Marker({ radius, color, ring = false }: { radius: number; color: string; ring?: boolean }) {
  return (
    <group rotation-x={-Math.PI / 2} position-y={0.036}>
      <mesh renderOrder={3}>
        <ringGeometry args={[radius - 0.034, radius, 48]} />
        <meshBasicMaterial color={color} transparent opacity={0.91} depthWrite={false} toneMapped={false} />
      </mesh>
      {!ring && (
        <mesh>
          <circleGeometry args={[radius - 0.035, 48]} />
          <meshBasicMaterial color={color} transparent opacity={0.19} depthWrite={false} toneMapped={false} />
        </mesh>
      )}
    </group>
  )
}

function Entity({ entity, selected, target, preview, handles, objects }: {
  entity: PlaygroundObject; selected: boolean; target: boolean; preview: ScenePreview | null;
  handles: SceneHandles; objects: PlaygroundObject[]
}) {
  const root = useRef<Group>(null)
  const model = useRef<Group>(null)
  const vision = useRef<Group>(null)
  const detection = useRef<Group>(null)
  const phase = useRef(0)
  const spawn = useRef(0)
  const pose = useRef<Pose>({ x: entity.x, z: entity.z, heading: entity.heading })
  const anchor = useRef<Point>({ x: entity.x, z: entity.z })
  const restPoint = useRef<Point>({ x: entity.x, z: entity.z })
  const dragging = preview?.objectId === entity.id
  const radius = entity.kind === 'apple' ? 0.47 : entity.kind === 'tree' ? 0.68 : 0.72

  useEffect(() => {
    const poses = handles.poses.current
    poses.set(entity.id, pose.current)
    return () => { poses.delete(entity.id) }
  }, [entity.id, handles])

  useFrame(({ invalidate }, delta) => {
    if (!root.current || !model.current || !vision.current) return
    const current = pose.current
    const dt = Math.min(0.05, delta)
    let heading = entity.heading
    let moving = false

    if (anchor.current.x !== entity.x || anchor.current.z !== entity.z) {
      anchor.current = { x: entity.x, z: entity.z }
      phase.current = 0
    }

    if (dragging) {
      current.x = preview.point.x
      current.z = preview.point.z
    } else if (entity.movement && entity.walking) {
      moving = true
      phase.current += dt * entity.speed * 0.96
      const step = phase.current
      const xDirection = entity.x > 0 ? -1 : 1
      const zDirection = entity.z > 0 ? -1 : 1
      const goal = clampPoint({
        x: entity.x + xDirection * (1 - Math.cos(step)) * 0.84,
        z: entity.z + zDirection * Math.sin(step) * 0.85,
      })
      if (Math.hypot(goal.x - current.x, goal.z - current.z) > 0.008) {
        heading = Math.atan2(goal.x - current.x, goal.z - current.z)
      } else {
        heading = current.heading
      }
      const t = 1 - Math.exp(-11 * dt)
      current.x = MathUtils.lerp(current.x, goal.x, t)
      current.z = MathUtils.lerp(current.z, goal.z, t)
      restPoint.current.x = current.x
      restPoint.current.z = current.z
    } else {
      const goal = !entity.movement || phase.current === 0 ? entity : restPoint.current
      moving = Math.hypot(goal.x - current.x, goal.z - current.z) > 0.004
      current.x = MathUtils.lerp(current.x, goal.x, 1 - Math.exp(-18 * dt))
      current.z = MathUtils.lerp(current.z, goal.z, 1 - Math.exp(-18 * dt))
    }

    const turn = Math.atan2(Math.sin(heading - current.heading), Math.cos(heading - current.heading))
    current.heading += turn * (1 - Math.exp(-10 * dt))
    root.current.position.set(current.x, 0, current.z)
    model.current.rotation.y = current.heading
    vision.current.rotation.y = current.heading
    spawn.current = Math.min(1, spawn.current + dt * 3.8)
    const grow = 1 - (1 - spawn.current) ** 3
    const hop = dragging ? 0.17 : entity.movement && entity.walking ? Math.abs(Math.sin(phase.current * 8)) * 0.075 : 0
    model.current.position.y = MathUtils.lerp(model.current.position.y, hop, 1 - Math.exp(-18 * dt))
    model.current.scale.setScalar(Math.max(0.03, grow + 0.33 * Math.sin(grow * Math.PI) * (1 - grow)))
    if (moving || spawn.current < 1 || Math.abs(turn) > 0.005 || Math.abs(hop - model.current.position.y) > 0.003) invalidate()
  }, -2)

  useFrame(() => {
    if (!detection.current) return
    detection.current.visible = objects.some((observer) => {
      if (!observer.vision || observer.id === entity.id) return false
      const origin = handles.poses.current.get(observer.id)
      if (!origin) return false
      const dx = pose.current.x - origin.x
      const dz = pose.current.z - origin.z
      const distance = Math.hypot(dx, dz)
      return distance > 0.22 && distance <= observer.range &&
        (dx * Math.sin(origin.heading) + dz * Math.cos(origin.heading)) / distance >= Math.cos(visionAngle / 2)
    })
  }, -1)

  return (
    <group ref={root} position={[entity.x, 0, entity.z]}>
      <group ref={vision}>{entity.vision && !dragging && <VisionCone range={entity.range} />}</group>
      <group ref={model}><ObjectModel kind={entity.kind} /></group>
      <group ref={detection} visible={false}>
        <Marker radius={radius + 0.12} color="#7fe9ff" />
        <Marker radius={radius + 0.20} color="#b1f1ff" ring />
      </group>
      {(selected || target) && <Marker radius={radius} color={target ? '#9aebff' : '#f9f7cf'} />}
    </group>
  )
}

function DropPreview({ preview }: { preview: ScenePreview }) {
  if (!preview.kind) return null
  return (
    <group position={[preview.point.x, 0, preview.point.z]}>
      <Marker radius={preview.kind === 'apple' ? 0.46 : 0.72} color="#faffd9" />
      <group position-y={0.13} rotation-y={0.32} scale={0.89}><ObjectModel kind={preview.kind} /></group>
    </group>
  )
}

export default function Scene({ handles, objects, selected, target, preview }: {
  handles: SceneHandles; objects: PlaygroundObject[]; selected: number | null;
  target: number | null; preview: ScenePreview | null
}) {
  return (
    <Canvas
      orthographic
      frameloop="demand"
      camera={{ position: [10, 11.6, 14.5], near: 0.1, far: 100 }}
      dpr={[1, 1.65]}
      shadows={{ type: PCFShadowMap }}
      gl={{ antialias: true, alpha: true }}
      fallback={<div className="canvas-fallback">This playground needs a browser with WebGL enabled.</div>}
      aria-hidden="true"
    >
      <ViewControls handles={handles} />
      <hemisphereLight args={['#fff5dc', '#a8bd91', 1.65]} />
      <ambientLight intensity={0.43} />
      <directionalLight
        position={[-5, 13, 6]} intensity={2.75} color="#fff1d2" castShadow
        shadow-mapSize={[2048, 2048]} shadow-camera-left={-10} shadow-camera-right={10}
        shadow-camera-top={9} shadow-camera-bottom={-9} shadow-camera-near={0.5} shadow-camera-far={32}
        shadow-normalBias={0.027} shadow-bias={-0.00015} shadow-radius={3.25}
      />
      <directionalLight position={[5, 6, -6]} intensity={0.69} color="#e2f5ff" />
      <StaticIsland />
      {objects.map((entity) => (
        <Entity key={entity.id} entity={entity} selected={selected === entity.id} target={target === entity.id}
          preview={preview} handles={handles} objects={objects} />
      ))}
      {preview && <DropPreview preview={preview} />}
    </Canvas>
  )
}

