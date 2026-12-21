import { useMemo, useRef } from 'react'
import type { RefObject } from 'react'
import { useFrame } from '@react-three/fiber'
import { DoubleSide, MathUtils, Vector3 } from 'three'
import type { Group } from 'three'
import Avatar, { bodyColors, faces, hats } from './Avatar'
import type { Motion } from './Avatar'
import { heightAt, main, S } from './terrain'
import type { Point } from './terrain'

function random(seed: number) {
  let state = seed
  return () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0
    return state / 4294967296
  }
}

// Each pair of waypoints reserves a stretch beside a path, away from junctions and bridges.
const islandFriends = [
  { name: 'Pip', message: 'Welcome to Sprout! Try snapping a block into the island and see what grows.', start: [1.1, 16.8], end: [1.7, 9.5] },
  { name: 'Mina', message: 'Have you tried repainting the Block Workshop? Pick a new color on its block.', start: [-7.8, 12.1], end: [-13.4, 12.6] },
  { name: 'Tavi', message: 'Hi, explorer! The village is just up this path.', start: [8.2, 12.1], end: [13.8, 12.4] },
  { name: 'Fern', message: 'I’m headed to Showcase Park. You can play worlds made by other builders there.', start: [5.4, -6.7], end: [11.4, -9.8] },
  { name: 'Kit', message: 'The Quest Arena is up ahead. See how few blocks you can solve a challenge with!', start: [-6.4, -6.1], end: [-12.4, -7.6] },
  { name: 'Sol', message: 'Follow this path to the sky bridge. The Meadow Portal is on the other side.', start: [0.9, -19.8], end: [0.9, -27.8] },
].map(({ name, message, start, end }, i) => {
  const next = random((i + 1) * 97 + 13)
  const look = {
    name, color: bodyColors[Math.floor(next() * bodyColors.length)], hat: hats[Math.floor(next() * hats.length)],
    face: faces[Math.floor(next() * faces.length)],
  }
  const from = { x: start[0] * S, z: start[1] * S }
  const to = { x: end[0] * S, z: end[1] * S }
  return { look, message, from, to, length: Math.hypot(to.x - from.x, to.z - from.z) }
})

type FriendBubbleRefs = RefObject<Map<string, HTMLDivElement>>
const bubbleAnchor = new Vector3()

function Friend({ friend, seed, player, bubbles, greet }: {
  friend: (typeof islandFriends)[number]; seed: number; player: RefObject<Point>; bubbles: FriendBubbleRefs; greet: boolean
}) {
  const { look, from, to, length } = friend
  const root = useRef<Group>(null)
  const motion = useRef<Motion>({ moving: false, wave: 0 })
  const state = useRef({ progress: 0.25, direction: 1, heading: Math.atan2(to.x - from.x, to.z - from.z), wait: 0, nearby: false })

  useFrame(({ camera, size }, delta) => {
    if (!root.current) return
    const dt = Math.min(delta, 0.05)
    const me = state.current
    const visitor = greet ? player.current : null
    let x = MathUtils.lerp(from.x, to.x, me.progress)
    let z = MathUtils.lerp(from.z, to.z, me.progress)
    // Keep an active greeting until the explorer takes another step away.
    const wasNearby = me.nearby
    me.nearby = !!visitor && Math.hypot(visitor.x - x, visitor.z - z) < (me.nearby ? 4 : 3.2)
    me.wait = Math.max(0, me.wait - dt)
    const moving = !me.nearby && me.wait === 0
    let heading = Math.atan2((to.x - from.x) * me.direction, (to.z - from.z) * me.direction)
    if (visitor && me.nearby) {
      heading = Math.atan2(visitor.x - x, visitor.z - z)
    } else if (moving) {
      me.progress = MathUtils.clamp(me.progress + me.direction * 1.5 * dt / length, 0, 1)
      x = MathUtils.lerp(from.x, to.x, me.progress)
      z = MathUtils.lerp(from.z, to.z, me.progress)
      if (me.progress === 0 || me.progress === 1) {
        me.direction *= -1
        me.wait = 1
      }
    }
    me.heading += Math.atan2(Math.sin(heading - me.heading), Math.cos(heading - me.heading)) * (1 - Math.exp(-8 * dt))
    motion.current.moving = moving
    motion.current.wave = me.nearby ? (wasNearby ? Math.max(0, motion.current.wave - dt) : 1.2) : 0

    const y = heightAt(x, z)
    root.current.position.set(x, y, z)
    root.current.rotation.y = me.heading

    const bubble = bubbles.current.get(look.name)
    if (!bubble) return
    let visible = false
    if (me.nearby) {
      camera.updateWorldMatrix(true, false)
      bubbleAnchor.set(x, y + 1.65, z).project(camera)
      visible = Math.abs(bubbleAnchor.x) < 1 && Math.abs(bubbleAnchor.y) < 1 && Math.abs(bubbleAnchor.z) < 1
      if (visible) {
        bubble.style.setProperty('--bubble-x', `${(bubbleAnchor.x * 0.5 + 0.5) * size.width}px`)
        bubble.style.top = `${(-bubbleAnchor.y * 0.5 + 0.5) * size.height}px`
      }
    }
    bubble.toggleAttribute('hidden', !visible)
  })

  return <group ref={root} scale={0.8}><Avatar look={look} motion={motion} seed={seed} /></group>
}

export function Friends({ count, player, bubbles, greet }: { count: number; player: RefObject<Point>; bubbles: FriendBubbleRefs; greet: boolean }) {
  return <>{islandFriends.slice(0, count).map((friend, i) => <Friend key={friend.look.name} friend={friend} seed={i + 1} player={player} bubbles={bubbles} greet={greet} />)}</>
}

export function FriendBubbles({ count, bubbles }: { count: number; bubbles: FriendBubbleRefs }) {
  return islandFriends.slice(0, count).map(({ look, message }) => (
    <div key={look.name} className="friend-bubble" hidden
      ref={(element) => { if (element) bubbles.current.set(look.name, element); else bubbles.current.delete(look.name) }}>
      <strong>{look.name}</strong>
      <p>{message}</p>
    </div>
  ))
}

const wingColors = ['#ff8a5b', '#f2b632', '#a58bff', '#4f8ff0', '#ff6fa5', '#fbf6e9']

export function Butterflies({ count = 16 }: { count?: number }) {
  const group = useRef<Group>(null)
  const seeds = useMemo(() => {
    const next = random(42)
    return Array.from({ length: count }, () => ({
      radius: 8 + next() * 28, speed: 0.08 + next() * 0.12, phase: next() * 6, height: 0.8 + next() * 1.8, wobble: 1 + next() * 2,
    }))
  }, [count])
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    group.current?.children.forEach((butterfly, i) => {
      const s = seeds[i]
      const a = t * s.speed + s.phase
      const x = main.x + Math.cos(a) * s.radius + Math.sin(a * 3) * s.wobble
      const z = main.z + Math.sin(a) * s.radius * 0.85
      butterfly.position.set(x, heightAt(x, z) + s.height + Math.sin(t * 2 + i) * 0.3, z)
      butterfly.rotation.y = -a
      const flap = Math.sin(t * 18 + i) * 0.9
      butterfly.children[0].rotation.z = flap
      butterfly.children[1].rotation.z = -flap
    })
  })
  return (
    <group ref={group}>
      {seeds.map((_, i) => (
        <group key={i} scale={0.22}>
          {[-1, 1].map((side) => (
            <group key={side}>
              <mesh position-x={side * 0.5} rotation-x={-Math.PI / 2}>
                <circleGeometry args={[0.55, 6]} />
                <meshStandardMaterial color={wingColors[i % wingColors.length]} side={DoubleSide} />
              </mesh>
            </group>
          ))}
        </group>
      ))}
    </group>
  )
}
