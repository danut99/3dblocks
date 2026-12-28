import { useId, useMemo } from 'react'
import { asphalt, clearCoveredTrees, expeditions, groupMembers, interactive, islandLook, siteScale, lakeDepth, lakeShoreline, lakeWidth, radiusKinds, riverPoints, shoreline } from './maps'
import type { Island, IslandTerrain } from './maps'
import type { IslandProjectMap } from './islandProject'

const terrainTint: Record<IslandTerrain, string> = { plain: '#7fb26f', grass: '#7fb26f', meadow: '#7fb26f', flowers: '#98c77a', forest: '#4f8a63', rocky: '#8d9692' }

const fields: Record<string, [number, number, string]> = { football: [16, 10.4, '#62b14c'], tennis: [20.4, 10.4, '#dd5a43'], pool: [5.8, 3.8, '#2fd0d6'],
  lappool: [15.5, 9.5, '#3d9ee0'], resortpool: [13, 11.5, '#c99a63'], basketball: [13.4, 8.4, '#ff6fa5'], padel: [21.2, 11.4, '#2f6fc0'], parking: [12.6, 9, '#4a4f57'], clubmodern: [12, 9.5, '#fbfaf5'] }
const bunchTint: Record<string, string> = { pond: '#4fb3e3', lake: '#3f9ad6', puddle: '#8cc4dc', grove: '#2f7d5b', blossoms: '#f0a3b1', boulders: '#8d9692' }
const water = new Set(['pond', 'lake', 'puddle'])
const roadTint: Record<string, string> = { avenue: '#efe3bf', dirt: '#b8946a', gravel: '#c4c6bd', pavers: '#b9b6ab', deck: '#a8774c', stepping: '#c9c5b8', asphalt }

function outline({ x, z, rx, rz, shape, terrain, id, outline: profile }: Island) {
  const island = { x, z, rx, rz, shape, terrain, id, outline: profile }
  return Array.from({ length: 40 }, (_, i) => {
    const angle = i / 40 * Math.PI * 2
    const radius = shoreline(island, angle)
    return `${(x + Math.cos(angle) * rx * radius).toFixed(2)},${(z + Math.sin(angle) * rz * radius).toFixed(2)}`
  }).join(' ')
}

function lakeOutline(lake: IslandProjectMap['objects'][number]) {
  const rx = lakeWidth(lake) / 2
  const rz = lakeDepth(lake) / 2
  return Array.from({ length: 40 }, (_, i) => {
    const angle = i / 40 * Math.PI * 2
    const radius = lakeShoreline(lake.lakeShape ?? 'round', angle, lake.outline)
    return `${(lake.x + Math.cos(angle) * rx * radius).toFixed(2)},${(lake.z + Math.sin(angle) * rz * radius).toFixed(2)}`
  }).join(' ')
}

function profileExtent(profile?: number[]) {
  return Math.max(1.2, ...(profile ?? []))
}

/** A flat, top-down picture of an island project, drawn from the same shapes the 3D map uses. */
export default function IslandThumb({ map }: { map: IslandProjectMap }) {
  const theme = expeditions[map.theme]
  const visibleSites = useMemo(() => clearCoveredTrees(map.objects, map.roads), [map.objects, map.roads])
  const clip = useId()
  const view = useMemo(() => {
    const xs = map.land.flatMap((land) => {
      const extent = profileExtent(land.outline)
      return [land.x - land.rx * extent, land.x + land.rx * extent]
    })
    const zs = map.land.flatMap((land) => {
      const extent = profileExtent(land.outline)
      return [land.z - land.rz * extent, land.z + land.rz * extent]
    })
    const lakes = map.objects.filter((object) => object.kind === 'lake')
    xs.push(map.spawn.x - 1, map.spawn.x + 1, ...map.bridges.flatMap(({ from, to }) => [from.x, to.x]),
      ...map.objects.filter(({ kind }) => kind !== 'lake').map(({ x }) => x),
      ...lakes.flatMap((lake) => {
        const radius = lakeWidth(lake) / 2 * profileExtent(lake.outline)
        return [lake.x - radius, lake.x + radius]
      }))
    zs.push(map.spawn.z - 1, map.spawn.z + 1, ...map.bridges.flatMap(({ from, to }) => [from.z, to.z]),
      ...map.objects.filter(({ kind }) => kind !== 'lake').map(({ z }) => z),
      ...lakes.flatMap((lake) => {
        const radius = lakeDepth(lake) / 2 * profileExtent(lake.outline)
        return [lake.z - radius, lake.z + radius]
      }))
    const minX = Math.min(...xs) - 2
    const minZ = Math.min(...zs) - 2
    const width = Math.max(...xs) + 2 - minX
    const depth = Math.max(...zs) + 2 - minZ
    // Keep the picture 16:10 so every card looks the same.
    const aspect = 1.6
    const w = Math.max(width, depth * aspect)
    const h = w / aspect
    return { x: minX - (w - width) / 2, z: minZ - (h - depth) / 2, w, h }
  }, [map])
  const dot = view.w / 60
  return (
    <svg className="island-thumb" viewBox={`${view.x} ${view.z} ${view.w} ${view.h}`} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <rect x={view.x - 1} y={view.z - 1} width={view.w + 2} height={view.h + 2} fill={theme.palette.sky} />
      <ellipse cx={view.x + view.w / 2} cy={view.z + view.h} rx={view.w * 0.7} ry={view.h * 0.35} fill="#ffffff22" />
      {map.land.map((land) => {
        const look = islandLook(land, map.theme)
        return (
          <g key={land.id}>
            <polygon points={outline(land)} transform={`translate(0 ${dot * 0.9})`} fill={look.stone} />
            <polygon points={outline(land)} fill={land.terrain && land.terrain !== 'meadow' && land.terrain !== 'plain' && land.terrain !== 'grass' ? terrainTint[land.terrain] : look.ground} stroke={look.edge} strokeWidth={dot * 0.55} strokeLinejoin="round" />
          </g>
        )
      })}
      <clipPath id={clip}>{map.land.map((land) => <polygon key={land.id} points={outline(land)} />)}</clipPath>
      <g clipPath={`url(#${clip})`}>
        {(map.roads ?? []).map((road) => (
          <polyline key={road.id} points={riverPoints(road, 16, 0.6).map(({ x, z }) => `${x.toFixed(2)},${z.toFixed(2)}`).join(' ')} fill="none"
            stroke={roadTint[road.style ?? 'avenue']} strokeWidth={road.width} strokeLinejoin="round" strokeDasharray={road.style === 'stepping' ? `${road.width * 0.5} ${road.width * 0.6}` : undefined} />
        ))}
        {(map.rivers ?? []).map((river) => (
          <polyline key={river.id} points={riverPoints(river, 16).map(({ x, z }) => `${x.toFixed(2)},${z.toFixed(2)}`).join(' ')} fill="none"
            stroke="#4fb3e3" strokeWidth={river.width} strokeLinejoin="round" />
        ))}
      </g>
      {map.objects.filter(({ kind }) => kind in bunchTint && kind !== 'lake').map((piece) => (
        <circle key={piece.id} cx={piece.x} cy={piece.z} r={piece.size ?? radiusKinds[piece.kind]} fill={piece.colour ?? bunchTint[piece.kind]} opacity={water.has(piece.kind) ? 1 : 0.75} />
      ))}
      {map.objects.filter(({ kind }) => kind === 'lake').map((lake) => (
        <polygon key={lake.id} points={lakeOutline(lake)} fill={lake.colour ?? bunchTint.lake} />
      ))}
      {map.bridges.map((bridge) => (
        <line key={bridge.id} x1={bridge.from.x} y1={bridge.from.z} x2={bridge.to.x} y2={bridge.to.z}
          stroke="#c99a63" strokeWidth={dot * 1.5} strokeLinecap="round" />
      ))}
      {map.objects.filter(({ kind }) => kind in fields).map((field) => {
        const [baseW, baseH, fill] = fields[field.kind]
        const w = baseW * siteScale(field)
        const h = baseH * siteScale(field)
        return <rect key={field.id} x={field.x - w / 2} y={field.z - h / 2} width={w} height={h} fill={fill} stroke="#fbfdf5" strokeWidth={dot * 0.5}
          transform={`rotate(${field.turn ?? 0} ${field.x} ${field.z})`} />
      })}
      {visibleSites.flatMap((object) => object.group ? groupMembers(object) : [object])
        .filter(({ kind }) => kind !== 'grass' && kind !== 'clearing' && !(kind in bunchTint) && !(kind in fields)).map((object) => (
        <circle key={object.id} cx={object.x} cy={object.z} r={dot * (interactive(object) ? 0.95 : 0.6)}
          fill={interactive(object) ? theme.accent : object.colour ?? '#2f6a4a'} stroke="#1b211d" strokeWidth={dot * 0.3} />
      ))}
      <circle cx={map.spawn.x} cy={map.spawn.z} r={dot * 0.8} fill="#fff" stroke="#1b211d" strokeWidth={dot * 0.3} />
    </svg>
  )
}
