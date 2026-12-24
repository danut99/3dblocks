import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode, RefObject } from 'react'
import { Group, MathUtils, Mesh, PCFShadowMap, PerspectiveCamera, Plane, Vector3 } from 'three'
import type { IslandModel } from '../landing/blocks'
import { navigate } from '../router'
import Avatar from './Avatar'
import type { Look, Motion } from './Avatar'
import { PlaceSite } from './Buildings'
import { Butterflies, FriendBubbles, Friends } from './Life'
import { facing, placeById, placeEntrance, places } from './places'
import { walkRoute } from './tourRoute'
import TourTrail from './TourTrail'
import type { Trail } from './TourTrail'
import type { PlaceId } from './places'
import IslandTerrain from './IslandTerrain'
import { blocked, canStand, setBuiltPlaces } from './colliders'
import { groundHeight, heightAt, main, walkable } from './terrain'
import type { Point } from './terrain'

export type PlayerState = { x: number; z: number; heading: number; moving: boolean }
export type WalkTarget = Point[] | null
export type View = 'intro' | 'avatar' | 'overview' | 'play' | 'guide'
/** Right-drag orbit and wheel zoom, shared with the controls so W always means "away from the camera". */
export type Orbit = { yaw: number; pitch: number; zoom: number }

const keyMap: Record<string, [number, number]> = {
  KeyW: [0, -1], ArrowUp: [0, -1], KeyS: [0, 1], ArrowDown: [0, 1],
  KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0],
}
const held = new Set<string>()
const lifePreviewCenter = { x: 0, z: 13 }
export const pinHeights: Record<PlaceId, number> = { gate: 4.7, workshop: 4.4, lab: 4.5, arena: 3.8, school: 5, cafe: 3.6, park: 3.2, portal: 3.9 }
export const placeY = (id: PlaceId) => (id === 'portal' ? 0 : groundHeight(placeById[id].x, placeById[id].z))

export function isTyping(target: EventTarget | null) {
  const element = target as HTMLElement | null
  return !!element?.closest?.('input, textarea, select, [contenteditable="true"], .lp-drawer, .blocklyWidgetDiv, .blocklyDropDownDiv')
}

function random(seed: number) {
  let state = seed
  return () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0
    return state / 4294967296
  }
}

function IslandFrameLoop() {
  const advance = useThree((state) => state.advance)

  useEffect(() => {
    let frame: number | null = null
    let previousFrame: number | null = null
    let elapsed = 0

    const renderFrame = (now: number) => {
      frame = null
      if (document.hidden) return
      if (previousFrame !== null) elapsed += (now - previousFrame) / 1000
      previousFrame = now
      advance(elapsed, false)
      frame = requestAnimationFrame(renderFrame)
    }

    const stop = () => {
      if (frame !== null) cancelAnimationFrame(frame)
      frame = null
      previousFrame = null
    }

    const onVisibilityChange = () => {
      stop()
      if (!document.hidden) frame = requestAnimationFrame(renderFrame)
    }

    document.addEventListener('visibilitychange', onVisibilityChange)
    onVisibilityChange()
    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange)
      stop()
    }
  }, [advance])

  return null
}

function Clouds() {
  const group = useRef<Group>(null)
  const clouds = useMemo(() => {
    const next = random(3)
    return Array.from({ length: 12 }, (_, i) => {
      const angle = (i / 12) * Math.PI * 2 + next()
      const radius = 62 + next() * 16
      return { x: Math.cos(angle) * radius, y: 2 + next() * 12, z: main.z + Math.sin(angle) * radius, scale: 2 + next() * 2 }
    })
  }, [])
  useFrame((_, dt) => { if (group.current) group.current.rotation.y += dt * 0.006 })
  return (
    <group ref={group}>
      {clouds.map((cloud, i) => (
        <group key={i} position={[cloud.x, cloud.y, cloud.z]} scale={cloud.scale}>
          {[[0, 0, 0, 1.2], [1.2, -0.2, 0.2, 0.9], [-1.1, -0.25, -0.1, 0.85], [0.4, 0.5, -0.2, 0.8]].map(([x, y, z, s], j) => (
            <mesh key={j} position={[x, y, z]} scale={s}>
              <icosahedronGeometry args={[1, 1]} />
              <meshStandardMaterial color="#ffffff" flatShading roughness={1} />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  )
}

function Player({ state, walkTo, look, orbit, teleportCount, inputEnabled, portalOpen, greeting, onNear, onWalkStart, onPortal }: {
  state: RefObject<PlayerState>; walkTo: RefObject<WalkTarget>; look: Look; orbit: RefObject<Orbit>; inputEnabled: boolean; portalOpen: boolean
  teleportCount: number
  greeting: boolean; onNear: (id: PlaceId | null) => void; onWalkStart: () => void; onPortal: () => void
}) {
  const root = useRef<Group>(null)
  const motion = useRef<Motion>({ moving: false, wave: 0 })
  const marker = useRef<Mesh>(null)
  const near = useRef<PlaceId | null>(null)
  const inPortal = useRef(false)
  const waveTime = useRef(0)
  const lastTeleport = useRef(teleportCount)

  useEffect(() => {
    const down = (event: KeyboardEvent) => {
      if (!inputEnabled || !keyMap[event.code] || isTyping(event.target) || event.metaKey || event.ctrlKey) return
      event.preventDefault()
      held.add(event.code)
    }
    const up = (event: KeyboardEvent) => held.delete(event.code)
    const reset = () => held.clear()
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    window.addEventListener('blur', reset)
    return () => {
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
      window.removeEventListener('blur', reset)
      held.clear()
    }
  }, [inputEnabled])

  useFrame(({ clock }, delta) => {
    const player = state.current
    if (!root.current || !player) return
    const teleported = lastTeleport.current !== teleportCount
    lastTeleport.current = teleportCount
    const dt = Math.min(delta, 0.05)
    let ix = 0
    let iz = 0
    if (inputEnabled) for (const code of held) { ix += keyMap[code][0]; iz += keyMap[code][1] }
    let step = 5.6 * dt
    let dx = 0
    let dz = 0
    if (ix || iz) {
      walkTo.current = null
      const yaw = orbit.current?.yaw ?? 0
      dx = ix * Math.cos(yaw) + iz * Math.sin(yaw)
      dz = -ix * Math.sin(yaw) + iz * Math.cos(yaw)
    } else {
      // Round a bend without pausing the walk animation or stepping past the turn.
      while (walkTo.current?.length) {
        const target = walkTo.current[0]
        const vx = target.x - player.x
        const vz = target.z - player.z
        const distance = Math.hypot(vx, vz)
        if (distance > 1e-6) {
          dx = vx / distance
          dz = vz / distance
          step = Math.min(step, distance)
          break
        }
        walkTo.current.shift()
        if (!walkTo.current.length) walkTo.current = null
      }
    }
    const length = Math.hypot(dx, dz)
    const moving = length > 0
    if (moving && !player.moving) onWalkStart()
    player.moving = moving
    if (moving) {
      const nx = player.x + (dx / length) * step
      const nz = player.z + (dz / length) * step
      // Slide along water, cliffs, walls and trees instead of walking into them.
      // Someone caught inside a freshly built place may still walk out of it.
      const free = blocked(player.x, player.z) ? walkable : canStand
      if (free(nx, nz)) { player.x = nx; player.z = nz }
      else if (walkTo.current?.length) {
        // A newly built object may have changed the route during the walk.
        const dest = walkTo.current.at(-1)!
        walkTo.current = walkRoute(player, dest)
      }
      else if (free(nx, player.z)) { player.x = nx }
      else if (free(player.x, nz)) { player.z = nz }
      const heading = Math.atan2(dx, dz)
      player.heading += Math.atan2(Math.sin(heading - player.heading), Math.cos(heading - player.heading)) * (1 - Math.exp(-12 * dt))
    }
    motion.current.moving = moving
    waveTime.current = Math.max(0, waveTime.current - dt)
    motion.current.wave = greeting ? 1 : waveTime.current
    const height = heightAt(player.x, player.z)
    root.current.position.set(player.x, teleported ? height : MathUtils.lerp(root.current.position.y, height, 1 - Math.exp(-14 * dt)), player.z)
    root.current.rotation.y = player.heading

    if (marker.current) {
      const goal = walkTo.current?.[walkTo.current.length - 1]
      marker.current.visible = !!goal
      if (goal) {
        marker.current.position.set(goal.x, heightAt(goal.x, goal.z) + 0.08, goal.z)
        marker.current.scale.setScalar(1 + Math.sin(clock.elapsedTime / 0.16) * 0.12)
      }
    }

    let closest: PlaceId | null = null
    let best = Infinity
    for (const place of places) {
      const distance = Math.hypot(player.x - place.x, player.z - place.z) - place.radius
      if (distance < 1 && distance < best) { best = distance; closest = place.id }
    }
    if (closest !== near.current) {
      near.current = closest
      if (closest) waveTime.current = 1.4
      onNear(closest)
    }
    const portal = placeById.portal
    const entering = portalOpen && Math.hypot(player.x - portal.x, player.z - portal.z) < 1.4
    if (entering && !inPortal.current) onPortal()
    inPortal.current = entering
  })

  return (
    <>
      <group ref={root}><Avatar look={look} motion={motion} /></group>
      <mesh ref={marker} rotation-x={-Math.PI / 2} visible={false}>
        <ringGeometry args={[0.32, 0.48, 32]} />
        <meshBasicMaterial color="#1b211d" transparent opacity={0.7} depthWrite={false} />
      </mesh>
    </>
  )
}

const point = new Vector3()
const projected = new Vector3()
const forward = new Vector3()

/** Keeps the HTML labels glued to their spot in the world, shrinking with distance like map pins. */
function PinTracker({ pins, player, model }: {
  pins: RefObject<Map<string, HTMLElement>>; player: RefObject<PlayerState>; model: IslandModel
}) {
  const { camera, size } = useThree()
  const anchors = useMemo(() => places.map((place) => [place.id, place.x, placeY(place.id), place.z] as const), [])
  useFrame(() => {
    const map = pins.current
    if (!map) return
    camera.getWorldDirection(forward)
    const list: (readonly [string, number, number, number])[] = anchors.map(([id, x, y, z]) => [id, x, y + (model.places[id] ? pinHeights[id] : 3.9), z] as const)
    if (player.current) list.push(['player', player.current.x, heightAt(player.current.x, player.current.z) + 2.05, player.current.z])
    for (const [key, x, y, z] of list) {
      point.set(x, y, z)
      projected.copy(point).project(camera)
      const sx = (projected.x * 0.5 + 0.5) * size.width
      const sy = (-projected.y * 0.5 + 0.5) * size.height
      const distance = camera.position.distanceTo(point)
      const ahead = point.sub(camera.position).dot(forward) > 0
      const element = map.get(key)
      if (element) {
        element.style.transform = `translate(${sx.toFixed(1)}px, ${sy.toFixed(1)}px) scale(${MathUtils.clamp(26 / distance, 0.5, 1.05).toFixed(3)})`
        element.style.zIndex = String(1000 - Math.round(distance))
        element.style.visibility = ahead ? '' : 'hidden'
      }
    }
  })
  return null
}

function QualityGuard({ tier, onTier }: { tier: number; onTier: (tier: number) => void }) {
  const frames = useRef(0)
  const elapsed = useRef(0)
  const warmup = useRef(0)
  const strikes = useRef(0)
  useFrame((_, delta) => {
    // Skip the first frame after a pause and long stalls in the FPS measurement.
    if (delta <= 0 || delta > 0.25) return
    if (warmup.current < 1.5) { warmup.current += delta; return }
    frames.current++
    elapsed.current += delta
    if (elapsed.current < 2) return
    const fps = frames.current / elapsed.current
    frames.current = 0
    elapsed.current = 0
    document.querySelector('.lp-stage')?.setAttribute('data-fps', String(Math.round(fps)))
    strikes.current = fps < 30 ? strikes.current + 1 : 0
    if (strikes.current >= 2 && tier < 2) {
      strikes.current = 0
      warmup.current = 0
      onTier(tier + 1)
    }
  })
  return null
}

const clipPlane = new Plane()
const toPlayer = new Vector3()
const cutPoint = new Vector3()

/**
 * In the avatar close-up, anything standing between the camera and the explorer is cut away,
 * so only the character and what's behind it stay visible. Ground-like meshes are never cut.
 */
function CloseUpClip({ active, player }: { active: boolean; player: RefObject<PlayerState> }) {
  const { gl, scene, camera } = useThree()
  useEffect(() => { gl.localClippingEnabled = true }, [gl])
  useFrame(() => {
    const p = player.current
    if (active && p) {
      toPlayer.set(p.x, heightAt(p.x, p.z) + 1, p.z).sub(camera.position)
      toPlayer.y = 0
      toPlayer.normalize()
      cutPoint.set(p.x, 0, p.z).addScaledVector(toPlayer, -1.1)
      clipPlane.setFromNormalAndCoplanarPoint(toPlayer, cutPoint)
    }
    scene.traverse((object) => {
      const mesh = object as Mesh
      if (!mesh.isMesh || mesh.userData.ground) return
      const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
      for (const material of materials) {
        const want = active ? 1 : 0
        if ((material.clippingPlanes?.length ?? 0) === want) continue
        material.clippingPlanes = active ? [clipPlane] : null
        material.needsUpdate = true
      }
    })
  })
  return null
}

const lookTarget = new Vector3()
const desired = new Vector3()

/** Critically damped spring (ease-in-out, no overshoot); returns the new value and stores velocity in `v[i]`. */
function damp(current: number, target: number, v: number[], i: number, time: number, dt: number) {
  const omega = 2 / time
  const x = omega * dt
  const decay = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x)
  const change = current - target
  const temp = (v[i] + omega * change) * dt
  v[i] = (v[i] - omega * temp) * decay
  return target + (change + temp) * decay
}

type Rig = { x: number; y: number; z: number; yaw: number; elevation: number; distance: number; offset: number }

/** Follows the explorer; right-drag orbits around, the wheel zooms. */
function CameraRig({ state, focus, drawerWidth, view, orbit, teleportCount, inputEnabled, onSettled, previewBuild, previewLife }: {
  state: RefObject<PlayerState>; focus: PlaceId | null; drawerWidth: number; view: View; orbit: RefObject<Orbit>
  teleportCount: number; inputEnabled: boolean; onSettled?: () => void
  previewBuild?: boolean
  previewLife?: boolean
}) {
  const { camera, size, gl } = useThree()
  const rig = useRef<Rig | null>(null)
  const velocity = useRef([0, 0, 0, 0, 0, 0, 0])
  const offsetKey = useRef('')
  const lastTeleport = useRef(teleportCount)
  const previousView = useRef(view)

  useEffect(() => {
    const element = gl.domElement
    let drag: { x: number; y: number } | null = null
    const menu = (event: Event) => event.preventDefault()
    const down = (event: PointerEvent) => {
      if (event.button !== 2) return
      drag = { x: event.clientX, y: event.clientY }
      element.setPointerCapture(event.pointerId)
      element.style.cursor = 'grabbing'
    }
    const move = (event: PointerEvent) => {
      if (!drag || !orbit.current) return
      orbit.current.yaw -= (event.clientX - drag.x) * 0.006
      orbit.current.pitch = MathUtils.clamp(orbit.current.pitch + (event.clientY - drag.y) * 0.004, -0.45, 0.7)
      drag = { x: event.clientX, y: event.clientY }
    }
    const up = (event: PointerEvent) => {
      if (event.button !== 2 || !drag) return
      drag = null
      element.style.cursor = ''
    }
    const wheel = (event: WheelEvent) => {
      if (!orbit.current) return
      event.preventDefault()
      orbit.current.zoom = MathUtils.clamp(orbit.current.zoom * Math.exp(event.deltaY * 0.0012), 0.45, 2.6)
    }
    element.addEventListener('contextmenu', menu)
    element.addEventListener('pointerdown', down)
    element.addEventListener('pointermove', move)
    element.addEventListener('pointerup', up)
    element.addEventListener('wheel', wheel, { passive: false })
    return () => {
      element.removeEventListener('contextmenu', menu)
      element.removeEventListener('pointerdown', down)
      element.removeEventListener('pointermove', move)
      element.removeEventListener('pointerup', up)
      element.removeEventListener('wheel', wheel)
    }
  }, [gl, orbit])

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05)
    const player = state.current
    const o = orbit.current ?? { yaw: 0, pitch: 0, zoom: 1 }
    const perspective = camera as PerspectiveCamera
    let speed = 3
    let distance = 17
    let elevation = 0.72
    let yaw = o.yaw
    if (view === 'intro') {
      lookTarget.set(0, -5, -4)
      // Leave space for the headline and actions as the coastline rotates into view.
      distance = MathUtils.clamp(165 * size.height / size.width, 104, 124)
      elevation = 0.42
      yaw = clock.elapsedTime / 16
      speed = 1.2
    } else if (view === 'guide') {
      const gate = placeById.gate
      lookTarget.set(gate.x, placeY('gate') + 1.55, gate.z + 1.6)
      distance = 16.5
      elevation = 0.39
      yaw = 0
      speed = 3.5
    } else if (view === 'overview') {
      lookTarget.set(0, -2, -6)
      distance = 88 * o.zoom
      elevation = 0.95 + o.pitch * 0.5
      speed = 2
    } else if (view === 'avatar' && player) {
      lookTarget.set(player.x - 1.5, heightAt(player.x, player.z) + 1, player.z)
      desired.set(player.x - 0.8, heightAt(player.x, player.z) + 2.8, player.z - 8.5).sub(lookTarget)
      distance = desired.length()
      elevation = Math.asin(desired.y / distance)
      yaw = Math.atan2(desired.x, desired.z)
      speed = 2.6
    } else if (previewLife) {
      lookTarget.set(lifePreviewCenter.x, 1, lifePreviewCenter.z)
      distance = 33 * o.zoom
      elevation = 0.49 + o.pitch
    } else if (focus) {
      const place = placeById[focus]
      lookTarget.set(place.x, placeY(focus) + 2, place.z)
      distance = (previewBuild ? 19 : 25) * o.zoom
      elevation = (previewBuild ? 0.43 : 0.66) + o.pitch
      yaw = facing(place) + o.yaw
    } else if (player) {
      lookTarget.set(player.x, heightAt(player.x, player.z) + 1.2, player.z)
      distance = 24 * o.zoom
      elevation = 0.78 + o.pitch
    }

    const resumedExploring = previousView.current === 'intro' && view === 'play' && inputEnabled && !focus
    const teleported = lastTeleport.current !== teleportCount
    previousView.current = view
    lastTeleport.current = teleportCount
    if (teleported || resumedExploring) {
      rig.current = null
      velocity.current.fill(0)
    }

    // Ease the orbit itself (target, angle, height, distance) so moving between places glides
    // around the island in an arc instead of cutting straight through it.
    const r = (rig.current ??= { x: lookTarget.x, y: lookTarget.y, z: lookTarget.z, yaw, elevation, distance, offset: drawerWidth })
    const v = velocity.current
    const travel = Math.hypot(lookTarget.x - r.x, lookTarget.z - r.z)
    const time = 1 / speed + Math.min(travel / 45, 0.7)
    r.x = damp(r.x, lookTarget.x, v, 0, time, dt)
    r.y = damp(r.y, lookTarget.y, v, 1, time, dt)
    r.z = damp(r.z, lookTarget.z, v, 2, time, dt)
    r.yaw = damp(r.yaw, r.yaw + Math.atan2(Math.sin(yaw - r.yaw), Math.cos(yaw - r.yaw)), v, 3, time, dt)
    r.elevation = damp(r.elevation, elevation, v, 4, time, dt)
    r.distance = damp(r.distance, distance, v, 5, time, dt)
    r.offset = Math.abs(r.offset - drawerWidth) < 0.5 ? drawerWidth : damp(r.offset, drawerWidth, v, 6, 0.25, dt)

    const key = `${size.width}x${size.height}:${r.offset.toFixed(1)}`
    if (key !== offsetKey.current) {
      offsetKey.current = key
      if (r.offset > 0) perspective.setViewOffset(size.width, size.height, -r.offset / 2, 0, size.width, size.height)
      else perspective.clearViewOffset()
      perspective.updateProjectionMatrix()
    }
    camera.position.set(
      r.x + Math.sin(r.yaw) * Math.cos(r.elevation) * r.distance,
      r.y + Math.sin(r.elevation) * r.distance,
      r.z + Math.cos(r.yaw) * Math.cos(r.elevation) * r.distance,
    )
    camera.lookAt(r.x, r.y, r.z)

    if (onSettled && lookTarget.distanceTo(desired.set(r.x, r.y, r.z)) < 0.8 && Math.abs(r.distance - distance) < 1.2 &&
      Math.cos(yaw - r.yaw) > 0.995 && Math.abs(r.elevation - elevation) < 0.06 && Math.abs(r.offset - drawerWidth) < 8) {
      onSettled()
    }
  })
  return null
}

function IslandGuide({ site = 'gate' }: { site?: PlaceId }) {
  const motion = useRef<Motion>({ moving: false, wave: 1 })
  const place = placeById[site]
  const angle = facing(place)
  const door = placeEntrance(place)
  const side = site === 'lab' ? 2.1 : -2.1
  const x = site === 'gate' ? place.x - 2.2 : door.x + side * Math.cos(angle)
  const z = site === 'gate' ? place.z + 4 : door.z - side * Math.sin(angle)
  return (
    <group position={[x, heightAt(x, z), z]} rotation-y={angle + 0.4} scale={1.15}>
      <Avatar look={{ color: '#f2b632', face: 'happy', hat: 'sprout', name: 'Pip' }} seed={2} motion={motion} />
    </group>
  )
}

const skies = {
  day: { hemi: 1.55, sun: 2.6, sunColor: '#fff0d0', fog: '#dcebf2' },
  sunset: { hemi: 1.2, sun: 2.2, sunColor: '#ffb27a', fog: '#f7b98f' },
  night: { hemi: 0.55, sun: 0.7, sunColor: '#a9c4ff', fog: '#22304f' },
}

export default function World({
  model, focus, near, drawerWidth, view, look, player, walkTo, orbit, teleportCount, inputEnabled, pins, tourSite, trail,
  onNear, onActivate, onWalkStart, onPortal, watchPlace, onWatchCameraReady, onWatchBuildComplete, onTourBuilt, previewBuild, previewLife, fallback,
}: {
  model: IslandModel; focus: PlaceId | null; near: PlaceId | null; drawerWidth: number; view: View; look: Look
  player: RefObject<PlayerState>; walkTo: RefObject<WalkTarget>; orbit: RefObject<Orbit>; teleportCount: number; inputEnabled: boolean
  pins: RefObject<Map<string, HTMLElement>>
  tourSite?: PlaceId; trail?: Trail
  onTourBuilt?: () => void
  previewBuild?: boolean
  previewLife?: boolean
  onNear: (id: PlaceId | null) => void; onActivate: (id: PlaceId) => void; onWalkStart: () => void; onPortal: () => void
  watchPlace: PlaceId | null; onWatchCameraReady: (id: PlaceId) => void; onWatchBuildComplete: (id: PlaceId) => void
  fallback: ReactNode
}) {
  useLayoutEffect(() => setBuiltPlaces((id) => !!model.places[id]), [model.places])
  const walk = useMemo(() => (x: number, z: number) => {
    if (!inputEnabled || !player.current) return
    walkTo.current = walkRoute(player.current, { x, z }, false)
  }, [inputEnabled, walkTo, player])
  const forced = useMemo(() => {
    const params = new URLSearchParams(window.location.search)
    const value = Number(params.get('quality'))
    return params.has('quality') && [0, 1, 2].includes(value) ? value : null
  }, [])
  const [tier, setTier] = useState(() => forced ?? (window.matchMedia('(max-width: 760px)').matches ? 1 : 0))
  const friendBubbles = useRef(new Map<string, HTMLDivElement>())
  useEffect(() => { document.querySelector('.lp-stage')?.setAttribute('data-tier', String(tier)) }, [tier])
  const sky = skies[model.life.time]

  return <>
    <Canvas
      frameloop="never"
      shadows={{ type: PCFShadowMap }}
      camera={{ fov: 40, position: [0, 40, 90], near: 0.5, far: 320 }}
      dpr={tier === 0 ? [1, 1.75] : tier === 1 ? 1 : 0.75}
      gl={{ antialias: true, alpha: true }}
      fallback={fallback}
      onPointerMissed={() => { document.body.style.cursor = '' }}
    >
      <IslandFrameLoop />
      <fog attach="fog" args={[sky.fog, 130, 320]} />
      <hemisphereLight args={['#fff3dc', '#8fb46a', sky.hemi]} />
      <ambientLight intensity={0.35} />
      <directionalLight
        position={[-20, 34, 18]} intensity={sky.sun} color={sky.sunColor} castShadow={tier === 0}
        shadow-mapSize={[2048, 2048]} shadow-camera-left={-62} shadow-camera-right={62}
        shadow-camera-top={62} shadow-camera-bottom={-62} shadow-camera-near={1} shadow-camera-far={120}
        shadow-bias={-0.0005} shadow-normalBias={0.05}
      />
      <directionalLight position={[16, 10, -14]} intensity={0.6} color="#d8ecff" />
      <QualityGuard tier={tier} onTier={forced === null ? setTier : () => undefined} />
      <IslandTerrain onWalk={walk} detail={tier < 2} />
      {tier < 2 && <Clouds />}
      {places.map((place) => (
        <group key={place.id} position={[place.x, placeY(place.id), place.z]} rotation-y={facing(place)}
          onClick={(event) => { event.stopPropagation(); onActivate(place.id) }}
          onPointerOver={(event) => { event.stopPropagation(); document.body.style.cursor = 'pointer' }}
          onPointerOut={() => { document.body.style.cursor = '' }}>
          <PlaceSite place={place} options={model.places[place.id]?.options} blockId={model.places[place.id]?.blockId}
            highlighted={focus === place.id || near === place.id}
            onIslandJam={place.id === 'arena' && inputEnabled && !tourSite ? () => { document.body.style.cursor = ''; navigate('/arena/jam') } : undefined}
            onBuildComplete={watchPlace === place.id ? () => onWatchBuildComplete(place.id) : tourSite === place.id ? onTourBuilt : undefined} />
        </group>
      ))}
      {model.life.butterflies && (tier < 2 || previewLife) &&
        <Butterflies count={tier < 2 ? 16 : 8} previewCenter={previewLife ? lifePreviewCenter : undefined} />}
      {(view === 'guide' || tourSite) && <IslandGuide site={tourSite} />}
      {trail && <TourTrail trail={trail} player={player} walkTo={walkTo} />}
      <Player state={player} walkTo={walkTo} look={look} orbit={orbit} teleportCount={teleportCount} inputEnabled={inputEnabled} portalOpen={!!model.places.portal && !previewLife && (!tourSite || !!trail && tourSite === 'portal')}
        greeting={view === 'avatar'} onNear={onNear} onWalkStart={onWalkStart} onPortal={onPortal} />
      <CloseUpClip active={view === 'avatar'} player={player} />
      <CameraRig state={player} focus={focus} drawerWidth={drawerWidth} view={view} orbit={orbit}
        teleportCount={teleportCount} inputEnabled={inputEnabled} previewBuild={previewBuild} previewLife={previewLife}
        onSettled={watchPlace ? () => onWatchCameraReady(watchPlace) : undefined} />
      {model.life.friends > 0 && <Friends count={model.life.friends} player={player} bubbles={friendBubbles}
        greet={inputEnabled && view === 'play' && !focus} />}
      <PinTracker pins={pins} player={player} model={model} />
    </Canvas>
    {model.life.friends > 0 && <FriendBubbles count={model.life.friends} bubbles={friendBubbles} />}
  </>
}
