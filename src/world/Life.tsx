import { useMemo, useRef } from 'react'
import type { MouseEvent, RefObject } from 'react'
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
  { name: 'Pip', message: 'Welcome to Blokvale! Try snapping a block into the island and see what grows.', start: [1.1, 16.8], end: [1.7, 9.5] },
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
/** Friends within this distance show a speech icon the explorer can click to hear them. */
const talkRange = 14

function setTalk(talk: Element, open: boolean) {
  talk.toggleAttribute('data-open', open)
  if (open) talk.classList.add('read')
  talk.querySelector('button')?.setAttribute('aria-expanded', String(open))
}

/** E next to a friend opens or closes what they have to say. Returns false when nobody is close enough. */
export function toggleNearbyFriend() {
  const talk = document.querySelector('.friend-talk[data-near]:not([hidden])')
  if (!talk) return false
  setTalk(talk, !talk.hasAttribute('data-open'))
  return true
}

/** Escape closes any open friend message. Returns false when none was open. */
export function closeFriendTalk() {
  const open = document.querySelectorAll('.friend-talk[data-open]')
  open.forEach((talk) => setTalk(talk, false))
  return open.length > 0
}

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
    const bubble = bubbles.current.get(look.name)
    const talking = !!bubble?.hasAttribute('data-open')
    const distance = visitor ? Math.hypot(visitor.x - x, visitor.z - z) : Infinity
    // Keep an active greeting until the explorer takes another step away.
    const wasNearby = me.nearby
    me.nearby = distance < (me.nearby ? 4 : 3.2) || (talking && distance < talkRange)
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

    if (!bubble) return
    let visible = false
    if (distance < talkRange) {
      camera.updateWorldMatrix(true, false)
      bubbleAnchor.set(x, y + 1.75, z).project(camera)
      visible = Math.abs(bubbleAnchor.x) < 1 && Math.abs(bubbleAnchor.y) < 1 && Math.abs(bubbleAnchor.z) < 1
      if (visible) {
        bubble.style.setProperty('--bubble-x', `${(bubbleAnchor.x * 0.5 + 0.5) * size.width}px`)
        bubble.style.setProperty('--bubble-y', `${(-bubbleAnchor.y * 0.5 + 0.5) * size.height}px`)
      }
    }
    if (!visible && talking) setTalk(bubble, false)
    bubble.toggleAttribute('hidden', !visible)
    bubble.toggleAttribute('data-near', visible && me.nearby)
  })

  return <group ref={root} scale={0.8}><Avatar look={look} motion={motion} seed={seed} /></group>
}

export function Friends({ count, player, bubbles, greet }: { count: number; player: RefObject<Point>; bubbles: FriendBubbleRefs; greet: boolean }) {
  return <>{islandFriends.slice(0, count).map((friend, i) => <Friend key={friend.look.name} friend={friend} seed={i + 1} player={player} bubbles={bubbles} greet={greet} />)}</>
}

export function FriendBubbles({ count, bubbles }: { count: number; bubbles: FriendBubbleRefs }) {
  const toggle = (event: MouseEvent<HTMLButtonElement>) => {
    const talk = event.currentTarget.closest('.friend-talk')
    if (talk) setTalk(talk, !talk.hasAttribute('data-open'))
  }
  return islandFriends.slice(0, count).map(({ look, message }) => (
    <div key={look.name} className="friend-talk" hidden
      ref={(element) => { if (element) bubbles.current.set(look.name, element); else bubbles.current.delete(look.name) }}>
      <div className="friend-bubble" role="status">
        <strong>{look.name}</strong>
        <p>{message}</p>
      </div>
      <button type="button" className="friend-talk-icon" aria-label={`Talk to ${look.name}`} aria-expanded="false" onClick={toggle}>
        <span className="friend-talk-dots" aria-hidden="true"><i /><i /><i /></span>
        <span className="friend-talk-badge" aria-hidden="true">!</span>
      </button>
    </div>
  ))
}

const wingColors = ['#ff8a5b', '#f2b632', '#a58bff', '#4f8ff0', '#ff6fa5', '#fbf6e9']

export function Butterflies({ count = 16, previewCenter }: { count?: number; previewCenter?: Point }) {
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
      const center = previewCenter ?? main
      const radius = previewCenter ? 2 + s.radius * 0.13 : s.radius
      const x = center.x + Math.cos(a) * radius + Math.sin(a * 3) * s.wobble
      const z = center.z + Math.sin(a) * radius * 0.85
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
        <group key={i} scale={previewCenter ? 0.36 : 0.22}>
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
