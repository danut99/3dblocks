import { useEffect, useMemo, useRef } from 'react'
import type { RefObject } from 'react'
import { useFrame } from '@react-three/fiber'
import { DoubleSide } from 'three'
import type { Group } from 'three'
import Avatar, { bodyColors, faces, hats } from './Avatar'
import type { Look, Motion } from './Avatar'
import { heightAt, main, pathGraph } from './terrain'

function random(seed: number) {
  let state = seed
  return () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0
    return state / 4294967296
  }
}

type Spot = { x: number; z: number }

/** Where every islander is right now, so they can keep a polite distance from each other. */
const crowd = new Map<number, Spot>()

/** An islander strolling the paths (and over the bridges), pausing to wave when the visitor comes close. */
function Friend({ seed, player }: { seed: number; player: RefObject<Spot> }) {
  const next = useMemo(() => random(seed * 97 + 13), [seed])
  const look = useMemo<Look>(() => ({
    color: bodyColors[Math.floor(next() * bodyColors.length)], hat: hats[Math.floor(next() * hats.length)],
    face: faces[Math.floor(next() * faces.length)], name: '',
  }), [next])
  const root = useRef<Group>(null)
  const motion = useRef<Motion>({ moving: false, wave: 0 })
  const state = useRef((() => {
    const node = Math.floor(((seed * 0.618) % 1) * pathGraph.nodes.length)
    return { node, previous: -1, x: pathGraph.nodes[node].x, z: pathGraph.nodes[node].z, heading: 0, wait: next() * 2, steps: 0 }
  })())
  const lane = useMemo(() => (next() - 0.5) * 1.6, [next])
  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05)
    const me = state.current
    if (!root.current) return
    // Personal space: drift apart from other islanders and from the visitor.
    for (const [id, other] of crowd) {
      if (id === seed) continue
      const dx = me.x - other.x
      const dz = me.z - other.z
      const d = Math.hypot(dx, dz)
      if (d < 1.4 && d > 0.001) { me.x += (dx / d) * (1.4 - d) * 0.5; me.z += (dz / d) * (1.4 - d) * 0.5 }
    }
    if (player.current) {
      const dx = me.x - player.current.x
      const dz = me.z - player.current.z
      const d = Math.hypot(dx, dz)
      if (d < 1.5 && d > 0.001) { me.x += (dx / d) * (1.5 - d) * 0.6; me.z += (dz / d) * (1.5 - d) * 0.6 }
    }
    const visitor = player.current
    const near = visitor ? Math.hypot(visitor.x - me.x, visitor.z - me.z) : 99
    const waiting = me.wait > 0 || near < 2.6
    if (waiting) {
      me.wait -= dt
      if (visitor && near < 4) {
        const heading = Math.atan2(visitor.x - me.x, visitor.z - me.z)
        me.heading += Math.atan2(Math.sin(heading - me.heading), Math.cos(heading - me.heading)) * (1 - Math.exp(-6 * dt))
      }
    } else {
      const target = pathGraph.nodes[me.node]
      const dx = target.x - me.x
      const dz = target.z - me.z
      const distance = Math.hypot(dx, dz)
      if (distance < 0.1) {
        const options = pathGraph.edges[me.node].filter((n) => n !== me.previous)
        const choices = options.length ? options : pathGraph.edges[me.node]
        me.previous = me.node
        me.node = choices[Math.floor(next() * choices.length)]
        if (++me.steps % 25 === 0) me.wait = 2 + next() * 3
      } else {
        me.x += (dx / distance) * Math.min(distance, 1.5 * dt)
        me.z += (dz / distance) * Math.min(distance, 1.5 * dt)
        const heading = Math.atan2(dx, dz)
        me.heading += Math.atan2(Math.sin(heading - me.heading), Math.cos(heading - me.heading)) * (1 - Math.exp(-8 * dt))
      }
    }
    motion.current.moving = !waiting
    motion.current.wave = near < 3.2 ? 1 : 0
    crowd.set(seed, { x: me.x, z: me.z })
    const x = me.x + Math.cos(me.heading) * lane
    const z = me.z - Math.sin(me.heading) * lane
    root.current.position.set(x, heightAt(x, z), z)
    root.current.rotation.y = me.heading
  })
  useEffect(() => () => { crowd.delete(seed) }, [seed])
  return <group ref={root} scale={0.8}><Avatar look={look} motion={motion} seed={seed} /></group>
}

export function Friends({ count, player }: { count: number; player: RefObject<Spot> }) {
  return <>{Array.from({ length: count }, (_, i) => <Friend key={i} seed={i + 1} player={player} />)}</>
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
