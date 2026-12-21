import { useEffect, useMemo, useRef } from 'react'
import type { RefObject } from 'react'
import { Compass, X } from 'lucide-react'
import { navigate } from '../router'
import type { IslandModel } from '../landing/blocks'
import { places } from './places'
import type { PlaceId } from './places'
import { bridges, islet, main, outline, pond, river } from './terrain'
import { pathPoints } from './terrain'
import type { PlayerState } from './World'

/** Corner map; press M (or click it) to unfold it into a big map you can travel from. */
export default function Minimap({ player, model, expanded, onExpand, onTravel }: {
  player: RefObject<PlayerState>; model: IslandModel; expanded: boolean; onExpand: (open: boolean) => void; onTravel: (id: PlaceId) => void
}) {
  const arrow = useRef<SVGGElement>(null)
  useEffect(() => {
    let frame = 0
    const tick = () => {
      const state = player.current
      if (state && arrow.current) arrow.current.setAttribute('transform', `translate(${state.x} ${state.z}) rotate(${(-state.heading * 180) / Math.PI})`)
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [player])

  const shape = useMemo(() => Array.from({ length: 96 }, (_, i) => {
    const a = (i / 96) * Math.PI * 2
    const r = outline(a)
    return `${(main.x + Math.cos(a) * r).toFixed(1)},${(main.z + Math.sin(a) * r).toFixed(1)}`
  }).join(' '), [])
  const water = useMemo(() => river.filter((_, i) => i % 3 === 0).map((p) => `${p.x.toFixed(1)},${p.z.toFixed(1)}`).join(' '), [])
  const half = main.rx + 4
  const top = main.z - main.rz - 22
  const height = main.rz + 4 - top

  return (
    <nav className={`hud-map${expanded ? ' expanded' : ''}`} aria-label="Island map">
      <svg viewBox={`${-half} ${top} ${half * 2} ${height}`} onClick={() => { if (!expanded) onExpand(true) }}>
        <polygon points={shape} className="map-land" />
        <circle cx={islet.x} cy={islet.z} r={islet.radius} className="map-land" />
        <polyline points={water} className="map-river" />
        <circle cx={pond.x} cy={pond.z} r={pond.radius} className="map-water" />
        {pathPoints.map((points, i) => <polyline key={i} points={points.map(([x, z]) => `${x},${z}`).join(' ')} className="map-path" />)}
        {bridges.map((bridge, i) => (
          <rect key={i} x={bridge.x - bridge.width / 2} y={bridge.z - bridge.length / 2} width={bridge.width} height={bridge.length}
            transform={`rotate(${(-bridge.angle * 180) / Math.PI} ${bridge.x} ${bridge.z})`} className="map-bridge" />
        ))}
        {places.map((place) => {
          const built = !!model.places[place.id]
          return (
            <g key={place.id} className={`map-plot${built ? ' built' : ''}`} role="button" aria-label={`Go to ${place.title}`} tabIndex={expanded ? 0 : -1}
              onClick={() => { if (expanded) onTravel(place.id) }}
              onKeyDown={(event) => {
                if (!expanded || (event.key !== 'Enter' && event.key !== ' ')) return
                event.preventDefault()
                onTravel(place.id)
              }}>
              <circle cx={place.x} cy={place.z} r={expanded ? 2.6 : 3.4} style={{ fill: built ? place.color : undefined }} />
              {expanded && <text x={place.x} y={place.id === 'gate' ? place.z + 6.5 : place.z - 4} className="map-label">{place.title}</text>}
              <title>{place.title}</title>
            </g>
          )
        })}
        <g ref={arrow} pointerEvents="none"><path d="M0 3.2 L-2.4 -2.2 L0 -1 L2.4 -2.2 Z" className="map-player" /></g>
      </svg>
      <span>{expanded ? 'Island map · select a place to teleport' : 'Map · M'}</span>
      {expanded && <>
        <button type="button" className="map-close" aria-label="Close map" onClick={() => onExpand(false)}><X size={18} /></button>
        <a className="toy-btn small map-expeditions" href="/atelier/new"
          onClick={(event) => { event.preventDefault(); navigate('/atelier/new') }}><Compass size={16} /> Build an island</a>
      </>}
    </nav>
  )
}
