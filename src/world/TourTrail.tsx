import { useMemo, useRef } from 'react'
import type { RefObject } from 'react'
import { useFrame } from '@react-three/fiber'
import { InstancedMesh, MathUtils, Object3D, Vector3 } from 'three'
import { heightAt } from './terrain'
import type { Point } from './terrain'
import { clearWalk, walkRoute } from './tourRoute'
import type { PlayerState, WalkTarget } from './World'

export type Trail = {
  goal: Point
  flag: RefObject<HTMLButtonElement | null>
  onArrival?: () => void
}

const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z)

export default function TourTrail({ trail, player, walkTo }: {
  trail: Trail; player: RefObject<PlayerState>; walkTo: RefObject<WalkTarget>
}) {
  const beads = useRef<InstancedMesh>(null)
  const path = useRef<Point[]>([])
  const plannedFrom = useRef<Point | null>(null)
  const marker = useMemo(() => new Object3D(), [])
  const screen = useMemo(() => new Vector3(), [])
  const reduced = useMemo(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches, [])

  useFrame(({ camera, size, clock }) => {
    const p = player.current
    const dots = beads.current
    if (!p || !dots) return
    const { goal, flag, onArrival } = trail
    if (onArrival && distance(p, goal) < (walkTo.current?.at(-1) === goal ? 0.3 : 1.15)) {
      onArrival()
      return
    }
    // Keep the flag usable even when the next stop is beyond the camera.
    if (flag.current) {
      screen.set(goal.x, heightAt(goal.x, goal.z) + 1.45, goal.z).project(camera)
      const behind = screen.z > 1
      const labeled = flag.current.classList.contains('tour-flag-labeled')
      const inset = labeled ? 95 : 55
      let x = MathUtils.clamp((1 + (behind ? -screen.x : screen.x)) * size.width / 2, inset, size.width - inset)
      const top = Math.abs(x - size.width / 2) < 265 ? 200 : 109
      const projectedY = behind ? size.height : (1 - screen.y) * size.height / 2
      // Keep the off-screen portal cue clear of the gate sign.
      const ahead = labeled && projectedY < top && Math.abs(x - size.width / 2) < 145
      flag.current.toggleAttribute('data-ahead', ahead)
      if (ahead) x = Math.min(size.width - inset, size.width / 2 + 235)
      const y = MathUtils.clamp(projectedY, top, size.height - 122)
      flag.current.style.transform = 'translate(' + Math.round(x) + 'px,' + Math.round(y) + 'px) translate(-50%,-50%)'
    }

    // Follow the active waypoints, or replan if the explorer leaves the trail.
    const active = walkTo.current
    if (active?.at(-1) === goal) {
      path.current = active
      plannedFrom.current = null
    } else {
      const points = path.current
      while (points.length > 1 && distance(p, points[0]) < 0.65) points.shift()
      const moved = !plannedFrom.current || distance(p, plannedFrom.current) > 1
      if (moved && (points.at(-1) !== goal || distance(p, points[0]) > 3 || !clearWalk(p, points[0]))) {
        path.current = walkRoute(p, goal)
        plannedFrom.current = { x: p.x, z: p.z }
      }
    }
    let count = 0, offset = 0.75
    let a: Point = p
    for (const b of path.current) {
      const length = distance(a, b)
      while (offset < length && count < 90) {
        const x = MathUtils.lerp(a.x, b.x, offset / length)
        const z = MathUtils.lerp(a.z, b.z, offset / length)
        const pulse = reduced ? 0.5 : Math.max(0, Math.cos(clock.elapsedTime * 4 - count * 0.85))
        marker.position.set(x, heightAt(x, z) + 0.17, z)
        marker.scale.setScalar(0.115 + pulse * 0.065)
        marker.updateMatrix()
        dots.setMatrixAt(count++, marker.matrix)
        offset += 0.86
      }
      offset -= length
      a = b
    }
    dots.count = count
    dots.instanceMatrix.needsUpdate = true
  })
  return <>
    <instancedMesh ref={beads} args={[undefined, undefined, 90]} frustumCulled={false}>
      <icosahedronGeometry args={[1, 1]} />
      <meshBasicMaterial color="#ffdc39" toneMapped={false} />
    </instancedMesh>
    <mesh position={[trail.goal.x, heightAt(trail.goal.x, trail.goal.z) + 0.12, trail.goal.z]} rotation-x={-Math.PI / 2}>
      <ringGeometry args={[0.74, 0.91, 40]} />
      <meshBasicMaterial color="#ffd21f" toneMapped={false} />
    </mesh>
  </>
}
