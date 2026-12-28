import { useEffect, useMemo, useRef, useState } from 'react'
import type { CSSProperties, MouseEvent, ReactNode } from 'react'
import { ArrowLeft, ArrowRight, BookOpen, CalendarDays, Check, Compass, Flame, Footprints, Lock, Map as MapIcon, MapPin, Sparkles, Sprout, Wind, X, ZoomIn, ZoomOut } from 'lucide-react'
import { navigate } from '../router'
import { defaultLook } from '../world/Avatar'
import type { Look } from '../world/Avatar'
import { sfx } from '../world/sfx'
import type { Point } from '../world/terrain'
import ExpeditionScene, { walkKeys, zoomPlayView } from './ExpeditionScene'
import type { Walker } from './ExpeditionScene'
import { buildingKinds, complete, distance, usedOnOpen, expeditionIds, expeditionPath, expeditions, interactive, interactionPoint, loadDiscoveries, makeGround, onIslandMap, reachOf, siteFootprint, walkRoute } from './maps'
import type { Expedition as ExpeditionMap, ExpeditionId, Site } from './maps'
import { roadRouter, spawnHeading } from './maps'
import { walkToSite } from './islandProject'
import { isBusinessRoom } from './businessRooms'
import './expedition.css'

function Link({ href, children, className = 'toy-btn small' }: { href: string; children: ReactNode; className?: string }) {
  const follow = (event: MouseEvent<HTMLAnchorElement>) => {
    if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return
    event.preventDefault()
    navigate(href)
  }
  return <a className={className} href={href} onClick={follow}>{children}</a>
}

function mapStyle(map: ExpeditionMap): CSSProperties {
  return { '--quest-accent': map.accent, '--quest-sky': map.palette.sky } as CSSProperties
}

export function ExpeditionChart() {
  useEffect(() => { document.title = 'Blokvale — Expeditions' }, [])
  return (
    <div className="lp-app">
      <main className="expedition-chart">
        <nav className="expedition-chart-nav"><Link href="/"><ArrowLeft size={16} /> Blokvale Island</Link><Sprout size={24} /></nav>
        <div className="expedition-chart-content">
          <h1>Island templates</h1>
          <p>Try a story, then make an editable copy in the Atelier.</p>
          <div className="expedition-chart-grid">
            {expeditionIds.map((id) => {
              const map = expeditions[id]
              const found = loadDiscoveries(map)
              const finished = map.goals.every((goal) => complete(goal.sites, found))
              const Icon = id === 'lantern-marsh' ? Flame : Wind
              return (
                <article key={id} className="expedition-card" data-world={id} style={mapStyle(map)}>
                  <div className="expedition-cover" aria-hidden="true"><div><Icon size={44} strokeWidth={1.7} /></div></div>
                  <div className="expedition-card-body">
                    <h2>{map.name}</h2>
                    <p>{map.invitation}</p>
                    {finished && <p className="expedition-finished"><Check size={16} /> Story complete</p>}
                    <Link href={'/atelier/' + id} className="toy-btn expedition-primary">Use as a template <ArrowRight size={16} /></Link>
                    <Link href={expeditionPath(id)}>{finished ? 'Revisit demo' : found.length ? 'Continue demo' : 'Play demo'}</Link>
                  </div>
                </article>
              )
            })}
          </div>
        </div>
      </main>
    </div>
  )
}

function loadLook(): Look {
  try { return { ...defaultLook, ...JSON.parse(localStorage.getItem('sprout.look') ?? '{}') } } catch { return defaultLook }
}

function StoryDialog({ title, children, onClose }: { title: string; children: ReactNode; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current
    dialog?.showModal()
    return () => dialog?.close()
  }, [])
  return (
    <dialog ref={ref} className="expedition-dialog" aria-label={title} onCancel={(event) => { event.preventDefault(); onClose() }}>
      <header><h2>{title}</h2><button className="toy-btn icon small" type="button" onClick={onClose} aria-label="Close"><X size={17} /></button></header>
      {children}
    </dialog>
  )
}

export default function Expedition({ id }: { id: ExpeditionId }) {
  return <IslandPlay map={expeditions[id]} />
}

function TrialBooking({ site, startedAt, initialService = '', onConfirm }: {
  site: Site; startedAt: number; initialService?: string; onConfirm?: () => void
}) {
  const [service, setService] = useState(initialService)
  const [time, setTime] = useState('')
  const [elapsed, setElapsed] = useState<number | null>(null)
  if (elapsed !== null) return <p role="status">{service} at {time}. Trial booking complete in {elapsed} {elapsed === 1 ? 'second' : 'seconds'}.</p>
  return <form className="expedition-booking" onSubmit={(event) => {
    event.preventDefault()
    if (!service || !time) return
    setElapsed(Math.max(1, Math.round((performance.now() - startedAt) / 1000)))
    onConfirm?.()
  }}>
    <label>Service<select value={service} onChange={(event) => setService(event.target.value)} required>
      <option value="">Choose a service</option>
      {(site.services?.length ? site.services : ['Visit']).map((option) => <option key={option}>{option}</option>)}
    </select></label>
    <label>Time<select value={time} onChange={(event) => setTime(event.target.value)} required>
      <option value="">Choose a time</option>
      {['10:00 AM', '11:30 AM', '2:00 PM'].map((option) => <option key={option}>{option}</option>)}
    </select></label>
    <button className="toy-btn expedition-primary" type="submit">Confirm trial booking</button>
  </form>
}

function ReceptionOptions({ host, rooms, startedAt, onVisit }: {
  host: Site; rooms: Site[]; startedAt: number; onVisit: (room: Site) => void
}) {
  const [panel, setPanel] = useState<'options' | 'services' | 'rooms' | 'booking'>('options')
  const [service, setService] = useState('')
  function book(next = '') {
    setService(next)
    setPanel('booking')
  }

  if (panel === 'options') return <div className="expedition-reception">
    <button className="toy-btn small" type="button" onClick={() => setPanel('services')}><BookOpen size={16} /> See services</button>
    <button className="toy-btn expedition-primary" type="button" onClick={() => book()}><CalendarDays size={16} /> Book a visit</button>
    {rooms.length > 0 && <button className="toy-btn small" type="button" onClick={() => setPanel('rooms')}><MapPin size={16} /> Show me around</button>}
  </div>

  return <div className="expedition-reception-detail">
    <button className="toy-btn small" type="button" onClick={() => setPanel('options')}><ArrowLeft size={15} /> Back to options</button>
    {panel === 'booking' ? <TrialBooking site={host} startedAt={startedAt} initialService={service} />
      : <div className="expedition-reception">
        {panel === 'services' ? host.services?.map((option) => (
          <button key={option} type="button" className="toy-btn small" onClick={() => book(option)}>{option} <ArrowRight size={15} /></button>
        )) : rooms.map((room) => (
          <button key={room.id} type="button" className="toy-btn small" onClick={() => onVisit(room)}><Footprints size={15} /> Walk to {room.name}</button>
        ))}
      </div>}
  </div>
}

export function IslandPlay({ map, project }: {
  map: ExpeditionMap
  project?: { look: Look; controls: ReactNode; autoPreview?: boolean; previewActor?: string; previewComplete?: ReactNode; onPreviewClose?: () => void }
}) {
  const { id } = map
  const autoPreview = project?.autoPreview
  const [look] = useState(() => project?.look ?? loadLook())
  const [startedAt] = useState(() => performance.now())
  const [found, setFound] = useState(() => project ? [] : loadDiscoveries(map))
  const [angles, setAngles] = useState<Record<string, number>>({})
  const [journal, setJournal] = useState(false)
  const [overview, setOverview] = useState(() => !!map.startInMap)
  const [reading, setReading] = useState<Site | null>(null)
  const [near, setNear] = useState<Site | null>(null)
  const [feedback, setFeedback] = useState('')
  const [status, setStatus] = useState('')
  const [saveError, setSaveError] = useState(false)
  const walker = useRef<Walker>({ ...map.spawn, heading: spawnHeading(map) })
  const waypoints = useRef<Point[]>([])
  const keys = useRef(new Set<string>())
  const pins = useRef(new Map<string, HTMLButtonElement>())
  const pending = useRef<Site | null>(null)
  const actions = useRef({ sit: false, jump: false })
  const [seat, setSeat] = useState<{ site: Site; seated: boolean } | null>(null)
  const ground = useMemo(() => makeGround(map, found), [map, found])
  const routeOnRoad = useMemo(() => roadRouter(map.roads ?? [], ground, map.crossings), [map.roads, ground, map.crossings])
  const paused = journal || !!reading
  const finished = map.goals.length > 0 && map.goals.every(({ sites }) => complete(sites, found))
  const nextGoal = map.goals.find(({ sites }) => !complete(sites, found))
  const previewDestination = autoPreview ? nextGoal?.sites.find(site => !found.includes(site)) : undefined
  const secret = map.sites.find((site) => site.kind === 'secret')
  const secretFound = map.sites.filter((site) => site.kind === 'secret').every((site) => found.includes(site.id))
  const nextMap = expeditions[map.next]

  useEffect(() => { document.title = 'Blokvale — ' + map.name }, [map.name])
  useEffect(() => {
    if (project) return
    try { localStorage.setItem('sprout.expedition.' + map.id, JSON.stringify(found)); setSaveError(false) }
    catch { setSaveError(true) }
  }, [map.id, found, project])

  useEffect(() => {
    if (!previewDestination || reading) return
    const site = map.sites.find(item => item.id === previewDestination)
    if (!site) return
    const timer = window.setTimeout(() => {
      const start = walker.current
      const path = routeOnRoad(start, interactionPoint(site))
      if (!path) {
        setStatus('The preview route is blocked. Go back to the editor to adjust it.')
        return
      }
      setOverview(false)
      pending.current = site
      waypoints.current = path
    }, found.length ? 120 : 450)
    return () => window.clearTimeout(timer)
  }, [map, previewDestination, reading, routeOnRoad, found.length])

  function examine(site: Site) {
    pending.current = null
    waypoints.current = []
    keys.current.clear()
    setStatus('')
    setFeedback('')
    setReading(site)
    sfx.open()
  }

  function move(target: Point, site?: Site) {
    setStatus('')
    pending.current = null
    if (site && interactive(site) && distance(walker.current, interactionPoint(site)) < reachOf(site)) return examine(site)
    const path = site?.followRoad ? routeOnRoad(walker.current, interactionPoint(site))
      : site ? walkToSite(walker.current, site, ground) : walkRoute(walker.current, target, ground)
    if (!path) {
      waypoints.current = []
      setStatus(ground(target) ? 'There’s no open crossing to that spot yet.' : '')
      return
    }
    pending.current = site && interactive(site) ? site : null
    waypoints.current = path
  }

  /** Jump straight to free ground beside a place, facing it, and open it if there's something to read. */
  function teleport(site: Site) {
    setStatus('')
    pending.current = null
    waypoints.current = []
    keys.current.clear()
    const here = walker.current
    if (site.arrival) {
      const arrival = interactionPoint(site)
      if (ground(arrival)) {
        setOverview(false)
        Object.assign(here, arrival, { heading: Math.atan2(site.x - arrival.x, site.z - arrival.z) })
        sfx.open()
        return
      }
      setStatus('This arrival point is blocked.')
      return
    }
    setOverview(false)
    const start = Math.atan2(here.x - site.x, here.z - site.z)
    const usable = interactive(site)
    // Usable places: within reach so they open at once. Others: as close to the middle as the ground allows (e.g. on a pitch).
    const rings = usable ? [reachOf(site) * 0.65, reachOf(site) * 0.95] : [1.5, 3]
    const edge = buildingKinds.has(site.kind) ? siteFootprint(site) : 1.2
    rings.push(edge + 0.6, edge + 1.6, edge + 3, edge + 5)
    for (const radius of rings) {
      for (let k = 0; k < 24; k++) {
        const angle = start + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * (Math.PI / 12)
        const spot = { x: site.x + Math.sin(angle) * radius, z: site.z + Math.cos(angle) * radius }
        if (!ground(spot)) continue
        Object.assign(here, spot, { heading: Math.atan2(site.x - spot.x, site.z - spot.z) })
        sfx.open()
        if (usable && distance(spot, site) < reachOf(site)) examine(site)
        return
      }
    }
    move(site, usable ? site : undefined)
  }

  function arrive(site: Site | null) {
    setNear(site)
    if (site && pending.current?.id === site.id) examine(site)
  }

  useEffect(() => {
    const held = keys.current
    function down(event: KeyboardEvent) {
      if (paused || event.ctrlKey || event.metaKey || event.altKey) return
      if (autoPreview && event.code !== 'KeyE') return
      if (walkKeys[event.code]) {
        event.preventDefault()
        setOverview(false)
        held.add(event.code)
        pending.current = null
        setStatus('')
      } else if (event.code === 'KeyE' && near && !event.repeat) {
        event.preventDefault()
        examine(near)
      } else if (event.code === 'KeyF' && !event.repeat) {
        event.preventDefault()
        actions.current.sit = true
      } else if (event.code === 'Space' && !event.repeat && map.jump !== false) {
        event.preventDefault()
        actions.current.jump = true
      } else if (event.code === 'KeyJ' && !event.repeat) {
        event.preventDefault()
        openJournal()
      } else if (event.code === 'KeyM' && !event.repeat) {
        event.preventDefault()
        setOverview((open) => !open)
      } else if (event.code === 'Escape') setOverview(false)
    }
    const up = (event: KeyboardEvent) => held.delete(event.code)
    const clear = () => held.clear()
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    window.addEventListener('blur', clear)
    return () => {
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
      window.removeEventListener('blur', clear)
    }
  }, [near, paused, map.jump, autoPreview])

  function openJournal() {
    keys.current.clear()
    pending.current = null
    waypoints.current = []
    setJournal(true)
    sfx.open()
  }

  function interact(site: Site, choice?: number) {
    if (!complete(site.requires, found) || found.includes(site.id)) return
    if (choice !== undefined) setAngles((current) => ({ ...current, [site.id]: choice * 0.95 - 0.7 }))
    if (site.choices && choice !== site.choices.answer) {
      sfx.bump()
      setFeedback('The vane turns, but the wind pulls away. Check the weather clue or try another direction.')
      return
    }
    const updated = [...found, site.id]
    setFound(updated)
    if (!finished && map.goals.length && map.goals.every(({ sites }) => complete(sites, updated))) sfx.achievement()
    else sfx.collect()
    setFeedback(map.crossings.some((bridge) => !complete(bridge.requires, found) && complete(bridge.requires, updated))
      ? 'The crossing to the north has opened.' : '')
  }

  // Opening a character, sign or building message counts as using it (after render, so `found` is current).
  useEffect(() => {
    if (reading && usedOnOpen(reading) && complete(reading.requires, found) && !found.includes(reading.id)) interact(reading)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reading])

  useEffect(() => {
    if (!autoPreview || !reading || finished) return
    const timer = window.setTimeout(() => setReading(null), 2200)
    return () => window.clearTimeout(timer)
  }, [autoPreview, reading, finished])

  const recorded = reading && found.includes(reading.id)
  const locked = reading && !complete(reading.requires, found)
  const assistant = reading?.kind === 'keeper' && !!reading.services?.length

  return (
    <main className="lp-app expedition-play" data-world={id} data-overview={overview} style={mapStyle(map)}>
      <div className="expedition-stage">
        <ExpeditionScene map={map} look={look} found={found} angles={angles} keys={keys} pins={pins} paused={paused} overview={overview}
          walker={walker} waypoints={waypoints} ground={ground} onArrive={arrive} onWalk={move}
          actions={actions} onSeat={(site, seated) => setSeat(site && { site, seated })} />
      </div>
      <header className="expedition-hud">
        {project ? <div className="expedition-play-actions">{project.controls}</div> : <Link href={expeditionPath()}><ArrowLeft size={16} /> Expeditions</Link>}
        <div className="expedition-goal">
          <h1>{map.name}</h1>
          <p role="status">{overview && map.startInMap ? 'Choose a venue to explore.' : finished ? map.finale + ' · Story complete' : (project && !found.length && map.introduction) || nextGoal?.text || 'Explore the island.'}</p>
          {map.goals.length > 0 && <div className="expedition-steps" aria-label="Story progress">
            {[...new Set(map.goals.flatMap((goal) => goal.sites))].map((site) => <span key={site} data-done={found.includes(site)} />)}
          </div>}
        </div>
        <button type="button" className="toy-btn small expedition-journal" onClick={openJournal}><BookOpen size={16} /> Journal</button>
      </header>
      <div className="expedition-pins" aria-label="Nearby landmarks">
        {map.sites.filter((site) => onIslandMap(site) && !(overview && map.startInMap && site.kind === 'keeper' && !site.arrival)).map((site) => (
          <button key={site.id} type="button" className="expedition-pin" onClick={() => overview ? teleport(site) : move(site, site)}
            ref={(element) => { if (element) pins.current.set(site.id, element); else pins.current.delete(site.id) }}>
            {found.includes(site.id) ? <Check size={14} /> : site.kind === 'secret' ? <Sparkles size={14} /> : <MapPin size={14} />}
            {site.kind === 'secret' && !found.includes(site.id) ? 'Something glimmers' : site.name}
            {!found.includes(site.id) && <span className="expedition-pin-badge" aria-hidden="true">!</span>}
          </button>
        ))}
      </div>
      <div className="expedition-zoom" role="group" aria-label="Zoom">
        <button type="button" className={'toy-btn small' + (overview ? ' pressed' : '')} aria-pressed={overview} aria-label="Island map" title="Island map (M)"
          onClick={() => setOverview(!overview)}><MapIcon size={18} /></button>
        <button type="button" className="toy-btn small" aria-label="Zoom in" title="Zoom in" onClick={() => zoomPlayView(0.8)}><ZoomIn size={18} /></button>
        <button type="button" className="toy-btn small" aria-label="Zoom out" title="Zoom out" onClick={() => zoomPlayView(1.25)}><ZoomOut size={18} /></button>
      </div>
      <div className="expedition-foot">
        {status && <p className="expedition-status" role="status">{status}</p>}
        {near && !paused && !overview && <button className="toy-btn expedition-primary" type="button" onClick={() => examine(near)}>
          <kbd>E</kbd> {near.kind === 'secret' && !found.includes(near.id) ? 'Investigate the glimmer'
            : near.kind === 'keeper' ? `Talk to ${near.name}` : near.name}
        </button>}
        {seat && !paused && !overview && <button className="toy-btn" type="button" onClick={() => { actions.current.sit = true }}>
          <kbd>F</kbd> {seat.seated ? 'Stand up' : 'Sit on ' + seat.site.name}
        </button>}
        <p className="expedition-controls"><Footprints size={15} /> <span>{autoPreview ? 'Route preview: watch ' + (project?.previewActor ?? 'the explorer') + ' follow the road you built.' : overview ? 'Select a landmark to visit · right-drag to turn · scroll to zoom · M or Esc to walk'
          : 'WASD, arrows, or tap the ground to walk' + (map.jump !== false ? ' · Space to jump' : '') + ' · right-drag to turn · scroll to zoom · M for the map'}</span></p>
      </div>
      {journal && (
        <StoryDialog title="Field journal" onClose={() => setJournal(false)}>
          {map.introduction && <p>{map.introduction}</p>}
          <ul className="expedition-checklist">
            {map.goals.map(({ text, sites }) => {
              const done = complete(sites, found)
              return <li key={text} data-done={done}>{done ? <Check size={17} /> : <Compass size={17} />}{text}</li>
            })}
          </ul>
          <h3>Discoveries</h3>
          {found.length > 0 ? <dl className="expedition-notes">
            {map.sites.filter((site) => found.includes(site.id)).map((site) => <div key={site.id}><dt>{site.name}</dt><dd>{site.result}</dd></div>)}
          </dl> : <p>There’s room for what you find along the way.</p>}
          {secret && <p className="expedition-secret"><Sparkles size={16} /> {secretFound ? 'Hidden discoveries found' : 'There are still hidden discoveries'}</p>}
          {saveError && <p role="status">This browser couldn’t save your journal.</p>}
          {finished && !project && <Link href={expeditionPath(nextMap.id)} className="toy-btn expedition-primary">Visit {nextMap.name} <ArrowRight size={16} /></Link>}
        </StoryDialog>
      )}
      {reading && (
        <StoryDialog key={reading.id} title={reading.name} onClose={() => {
          if (autoPreview && finished) project?.onPreviewClose?.()
          else setReading(null)
        }}>
          <p>{recorded && !usedOnOpen(reading) && reading.kind !== 'booking' ? reading.result : reading.text}</p>
          {locked && <p className="expedition-secret"><Lock size={16} /> {reading.locked || 'First use ' + map.sites
            .filter(({ id }) => reading.requires?.includes(id) && !found.includes(id)).map(({ name }) => name).join(' and ') + '.'}</p>}
          {feedback && <p className="expedition-feedback" role="status">{feedback}</p>}
          {recorded && reading.kind !== 'booking' && !assistant && <p className="expedition-secret"><Check size={16} /> {usedOnOpen(reading) && reading.result ? reading.result : 'In your field journal'}</p>}
          {!locked && assistant && <ReceptionOptions host={reading} startedAt={startedAt}
            rooms={map.sites.filter((room) => isBusinessRoom(room.kind) && room.kind !== 'space-reception' && interactive(room))}
            onVisit={(room) => { setReading(null); move(room, room) }} />}
          {!locked && reading.kind === 'booking' && <TrialBooking site={reading} startedAt={startedAt} onConfirm={() => interact(reading)} />}
          {!recorded && !locked && reading.kind !== 'booking' && !usedOnOpen(reading) && (
            <div className="expedition-actions">
              {reading.choices ? reading.choices.options.map((choice, index) => (
                <button className="toy-btn small" type="button" key={index} onClick={() => interact(reading, index)}>{choice || 'Choice ' + (index + 1)}</button>
              )) : <button className="toy-btn expedition-primary" type="button" onClick={() => interact(reading)}>{reading.action || 'Interact'}</button>}
            </div>
          )}
          {autoPreview && !finished && <div className="expedition-actions">
            <button type="button" className="toy-btn small" onClick={() => setReading(null)}>Continue the trip</button>
          </div>}
          {recorded && finished && map.goals.some((goal) => goal.sites.includes(reading.id)) && (
            <div className="expedition-ending">
              <strong>{map.finale} · Story complete</strong>
              {autoPreview && project?.previewComplete}
              {!project && <Link href={expeditionPath(nextMap.id)} className="toy-btn expedition-primary">Visit {nextMap.name} <ArrowRight size={16} /></Link>}
            </div>
          )}
        </StoryDialog>
      )}
    </main>
  )
}
