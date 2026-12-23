import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import { createPortal } from 'react-dom'
import * as Blockly from 'blockly/core'
import {
  ArrowRight, Award, BookOpen, Check, Compass, GraduationCap, Leaf, List, Lock, LocateFixed, Map as MapIcon, PanelLeftClose, Play, Puzzle,
  Recycle, Redo2, RotateCcw, Sparkle, Sprout, Square, Undo2, Users, Volume2, VolumeX, WandSparkles, X, ZoomIn, ZoomOut,
} from 'lucide-react'
import {
  buildSequence, emptyIsland, goals, placeOfBlock, readModel, registerBlocks, sproutTheme, toolbox, typeOfPlace, workspaceState,
} from './blocks'
import type { CategoryId, IslandModel } from './blocks'
import { CompostBin } from './compost'
import type { CompostState } from './compost'
import { navigate } from '../router'
import { defaultLook } from '../world/Avatar'
import AvatarCreator from '../world/AvatarCreator'
import type { Look } from '../world/Avatar'
import { loadFonts } from '../world/labels'
import Minimap from '../world/Minimap'
import { facing, placeById, placeEntrance, places, spawn } from '../world/places'
import type { Cta, Place, PlaceId } from '../world/places'
import { isMuted, setMuted, sfx } from '../world/sfx'
import World, { isTyping } from '../world/World'
import type { Orbit, PlayerState, View, WalkTarget } from '../world/World'
import { canStand } from '../world/colliders'
import { closeFriendTalk, toggleNearbyFriend } from '../world/Life'
import { route } from '../world/terrain'
import './landing.css'

const storageKey = 'sprout.island.v1'
const lookKey = 'sprout.look'
const readKey = 'sprout.read'
const achievementKey = 'sprout.achievements'
const buildHold = 1000
const startScale = 0.85
const categories: { id: CategoryId; icon: typeof Leaf }[] = [{ id: 'learn', icon: GraduationCap }, { id: 'community', icon: Users }, { id: 'life', icon: Leaf }]
const levels = [{ at: 0, name: 'Seed' }, { at: 2, name: 'Sprout' }, { at: 4, name: 'Bloom' }, { at: 6, name: 'Grove' }, { at: 8, name: 'Gardener' }]
const confettiColors = ['#c5ef5a', '#ff8a5b', '#4f8ff0', '#f2b632', '#a58bff', '#fbf6e9']

type Mode = 'build' | 'watch'
type WatchBuild = { place: PlaceId; reveal: (() => void) | null; advance: () => void }
type Toast = { id: number; label: string; kind: 'built' | 'achievement' }

const levelOf = (built: number) => levels.reduce((index, level, i) => (built >= level.at ? i : index), 0)
function loadJson<T>(key: string, fallback: T): T {
  try { return (JSON.parse(localStorage.getItem(key) ?? 'null') as T) ?? fallback } catch { return fallback }
}

function PlaceInfo({ place, onCta }: { place: Place; onCta?: (cta: Cta) => void }) {
  return (
    <>
      <p className="card-eyebrow">{place.eyebrow}</p>
      <h2>{place.title}</h2>
      {place.body.map((paragraph) => <p key={paragraph} className="card-body">{paragraph}</p>)}
      <div className="card-chips">{place.chips.map((chip) => <span key={chip}>{chip}</span>)}</div>
      {onCta && place.ctas && (
        <div className="card-ctas">
          {place.ctas.map((cta) => (
            <button key={cta.label} type="button" className="toy-btn lime small" onClick={() => onCta(cta)}>{cta.label} <ArrowRight size={14} /></button>
          ))}
        </div>
      )}
    </>
  )
}

export default function LandingBuilder() {
  const host = useRef<HTMLDivElement>(null)
  const drawer = useRef<HTMLElement>(null)
  const binRef = useRef<HTMLButtonElement>(null)
  const cardRef = useRef<HTMLElement | null>(null)
  const pins = useRef(new Map<string, HTMLElement>())
  const workspace = useRef<Blockly.WorkspaceSvg | null>(null)
  const timer = useRef<number | undefined>(undefined)
  const watchBuild = useRef<WatchBuild | null>(null)
  const welcomeTimer = useRef<number | undefined>(undefined)
  const hasEnteredIsland = useRef(false)
  const previous = useRef<IslandModel | null>(null)
  const toastId = useRef(0)
  const autoWalk = useRef(false)
  const visited = useRef(new Set<PlaceId>())
  const player = useRef<PlayerState>({ x: spawn.x, z: spawn.z, heading: Math.PI, moving: false })
  const walkTo = useRef<WalkTarget>(null)
  const orbit = useRef<Orbit>({ yaw: 0, pitch: 0, zoom: 1 })
  const [mapOpen, setMapOpen] = useState(false)
  const [teleportCount, setTeleportCount] = useState(0)
  const [fontsReady, setFontsReady] = useState(false)
  const [model, setModel] = useState<IslandModel>(emptyIsland)
  const [mode, setMode] = useState<Mode>('build')
  const [view, setView] = useState<View>('intro')
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [drawerWidth, setDrawerWidth] = useState(0)
  const [blockTarget, setBlockTarget] = useState<PlaceId | null>(null)
  const [compost, setCompost] = useState<CompostState>('idle')
  const [railHosts, setRailHosts] = useState<Partial<Record<CategoryId, HTMLElement>>>({})
  const [toasts, setToasts] = useState<Toast[]>([])
  const [near, setNear] = useState<PlaceId | null>(null)
  const [focus, setFocus] = useState<PlaceId | null>(null)
  const [watchPlace, setWatchPlace] = useState<PlaceId | null>(null)
  const [openCard, setOpenCard] = useState<PlaceId | null>(null)
  const [listOpen, setListOpen] = useState(false)
  const [confetti, setConfetti] = useState(0)
  const [leaving, setLeaving] = useState(false)
  const [muted, setMutedState] = useState(isMuted)
  const [look, setLook] = useState<Look>(() => ({ ...defaultLook, ...loadJson<Partial<Look>>(lookKey, {}) }))
  const [read, setRead] = useState<Set<PlaceId>>(() => new Set(loadJson<PlaceId[]>(readKey, [])))
  const [, setAchieved] = useState<Set<string>>(() => new Set(loadJson<string[]>(achievementKey, [])))

  const checklist = useMemo(() => goals(model), [model])
  const builtCount = checklist.filter((goal) => goal.done).length
  const complete = builtCount === places.length
  const next = checklist.find((goal) => !goal.done)
  const level = levelOf(builtCount)
  const perCategory = useMemo(() => {
    const totals: Partial<Record<CategoryId, { done: number; total: number }>> = {}
    for (const goal of checklist) {
      const entry = (totals[goal.category] ??= { done: 0, total: 0 })
      entry.total++
      if (goal.done) entry.done++
    }
    totals.life = { done: model.life.used ? 1 : 0, total: 1 }
    return totals
  }, [checklist, model.life.used])

  useEffect(() => { loadFonts().then(() => setFontsReady(true)) }, [])
  useEffect(() => { document.title = 'Sprout — Learn to code by building a world' }, [])
  useEffect(() => () => window.clearTimeout(welcomeTimer.current), [])
  useEffect(() => {
    if (teleportCount) cardRef.current?.focus({ preventScroll: true })
  }, [teleportCount])

  const pushToast = useCallback((label: string, kind: Toast['kind']) => {
    const toast = { id: ++toastId.current, label, kind }
    setToasts((list) => [...list, toast].slice(-3))
    window.setTimeout(() => setToasts((list) => list.filter((item) => item !== toast)), 2800)
  }, [])

  const unlock = useCallback((id: string, label: string) => {
    setAchieved((current) => {
      if (current.has(id)) return current
      const nextSet = new Set(current).add(id)
      localStorage.setItem(achievementKey, JSON.stringify([...nextSet]))
      window.setTimeout(() => { pushToast(label, 'achievement'); sfx.achievement() }, 350)
      return nextSet
    })
  }, [pushToast])

  useEffect(() => {
    if (!fontsReady) return
    registerBlocks()
    const ws = Blockly.inject(host.current!, {
      toolbox, theme: sproutTheme(), renderer: 'zelos', sounds: false, trashcan: false,
      grid: { spacing: 28, length: 2, colour: '#e3d9bd', snap: true },
      zoom: { controls: false, wheel: true, startScale, maxScale: 1.6, minScale: 0.35, scaleSpeed: 1.15 },
      move: { scrollbars: true, drag: true, wheel: false },
    })
    workspace.current = ws

    const box = ws.getToolbox() as Blockly.Toolbox
    const hosts: Partial<Record<CategoryId, HTMLElement>> = {}
    for (const { id } of categories) {
      const div = (box.getToolboxItemById(id) as Blockly.ToolboxCategory | null)?.getDiv()
      const row = div?.querySelector('.blocklyToolboxCategory')
      if (!div || !row) continue
      div.classList.add('lp-cat', `lp-cat-${id}`)
      const tile = document.createElement('span')
      tile.className = 'lp-cat-tile'
      row.prepend(tile)
      hosts[id] = tile
    }
    setRailHosts(hosts)

    const bin = new CompostBin(binRef.current!, setCompost)
    ws.getComponentManager().addComponent({
      component: bin, weight: 1,
      capabilities: [Blockly.ComponentManager.Capability.DELETE_AREA, Blockly.ComponentManager.Capability.DRAG_TARGET],
    })

    try {
      Blockly.serialization.workspaces.load(loadJson<object | null>(storageKey, null) ?? workspaceState([]), ws)
      if (!ws.getBlocksByType('is_island', false).length) throw new Error('missing root block')
    } catch {
      Blockly.serialization.workspaces.load(workspaceState([]), ws)
    }
    const initial = readModel(ws)
    previous.current = initial
    setModel(initial)

    let frame = 0
    ws.addChangeListener((event) => {
      if (event.type === Blockly.Events.SELECTED) {
        const place = placeOfBlock(ws, (event as Blockly.Events.Selected).newElementId ?? null)
        if (place) setFocus(place)
        return
      }
      if (event.isUiEvent) return
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        const current = readModel(ws)
        if (ws.isDragging()) current.loose = 0
        setModel(current)
        localStorage.setItem(storageKey, JSON.stringify(Blockly.serialization.workspaces.save(ws)))
      })
    })

    const resize = new ResizeObserver(() => Blockly.svgResize(ws))
    resize.observe(host.current!)
    return () => {
      cancelAnimationFrame(frame)
      window.clearTimeout(timer.current)
      watchBuild.current = null
      resize.disconnect()
      bin.dispose()
      ws.dispose()
      workspace.current = null
    }
  }, [fontsReady])

  useEffect(() => {
    const ws = workspace.current
    if (!ws || !blockTarget) return
    const box = ws.getToolbox() as Blockly.Toolbox
    const type = typeOfPlace(blockTarget)
    const built = readModel(ws).places[blockTarget]
    const existing = built ? ws.getBlockById(built.blockId) : ws.getBlocksByType(type, false)[0]
    box.clearSelection()
    if (existing instanceof Blockly.BlockSvg) {
      Blockly.getFocusManager().focusNode(existing)
      ws.centerOnBlock(existing.id, true)
    } else {
      box.setSelectedItem(box.getToolboxItemById(placeById[blockTarget].group))
      const template = box.getFlyout()?.getWorkspace().getBlocksByType(type, false)[0]
      if (template instanceof Blockly.BlockSvg) Blockly.getFocusManager().focusNode(template)
    }
    setBlockTarget(null)
  }, [blockTarget, fontsReady])

  useEffect(() => {
    const element = drawer.current
    if (!element) return
    const measure = () => {
      const sheet = window.matchMedia('(max-width: 760px)').matches
      setDrawerWidth(drawerOpen && !sheet ? element.getBoundingClientRect().width + 16 : 0)
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    window.addEventListener('resize', measure)
    return () => { observer.disconnect(); window.removeEventListener('resize', measure) }
  }, [drawerOpen])

  useEffect(() => {
    const box = workspace.current?.getToolbox() as Blockly.Toolbox | null
    if (!box) return
    for (const { id } of categories) {
      const div = (box.getToolboxItemById(id) as Blockly.ToolboxCategory | null)?.getDiv()
      div?.classList.toggle('lp-hint', mode === 'build' && next?.category === id)
    }
  }, [next?.category, mode, railHosts])

  // React to what the blocks just changed: celebrate new places, unlock achievements.
  useEffect(() => {
    const before = previous.current
    previous.current = model
    if (!before || before === model) return
    const fresh = places.filter((place) => model.places[place.id] && !before.places[place.id])
    if (fresh.length > 2) return
    for (const place of fresh) {
      sfx.build()
      if (mode !== 'build') continue
      pushToast(`Built: ${place.title}`, 'built')
      setFocus(place.id)
      setOpenCard(place.id)
    }
    if (mode !== 'build') return
    const count = Object.keys(model.places).length
    if (count >= 1) unlock('first', 'Achievement unlocked: First brick')
    if (count >= 4) unlock('architect', 'Achievement unlocked: Architect')
    if (count === places.length) {
      unlock('complete', 'Achievement unlocked: Island complete')
      if (fresh.length) setConfetti(Date.now())
    }
    if (model.life.used && !before.life.used) unlock('alive', 'Achievement unlocked: It’s alive!')
  }, [model, mode, pushToast, unlock])

  useEffect(() => {
    if (!confetti) return
    const id = window.setTimeout(() => setConfetti(0), 3600)
    return () => window.clearTimeout(id)
  }, [confetti])

  useEffect(() => {
    if (!openCard || !model.places[openCard] || read.has(openCard)) return
    const nextRead = new Set(read).add(openCard)
    setRead(nextRead)
    localStorage.setItem(readKey, JSON.stringify([...nextRead]))
    if (nextRead.size >= 3) unlock('curious', 'Achievement unlocked: Curious mind')
  }, [openCard, model.places, read, unlock])

  const load = (state: object) => {
    const ws = workspace.current
    if (!ws) return
    Blockly.serialization.workspaces.load(state, ws)
    setModel(readModel(ws))
  }

  const stopWatching = () => {
    window.clearTimeout(timer.current)
    watchBuild.current = null
    setWatchPlace(null)
    setMode('build')
  }

  const openDrawer = (open: boolean) => {
    if (!open) workspace.current?.hideChaff()
    setDrawerOpen(open)
  }

  const showPlace = (id: PlaceId) => {
    if (view !== 'play') setView('play')
    sfx.open()
    orbit.current.yaw = 0
    orbit.current.pitch = 0
    setOpenCard(id)
    setFocus(id)
  }

  const activate = (id: PlaceId) => {
    if (mode === 'watch') stopWatching()
    showPlace(id)
    const place = placeById[id]
    if (Math.hypot(player.current.x - place.x, player.current.z - place.z) > place.radius + 3) {
      autoWalk.current = true
      walkTo.current = route(player.current, placeEntrance(place), canStand)
    }
  }

  const travelToPlace = (id: PlaceId) => {
    window.clearTimeout(welcomeTimer.current)
    if (mode === 'watch') stopWatching()
    openDrawer(false)
    setMapOpen(false)
    autoWalk.current = false
    walkTo.current = null
    const place = placeById[id]
    Object.assign(player.current, placeEntrance(place), { heading: facing(place) + Math.PI, moving: false })
    showPlace(id)
    setTeleportCount((count) => count + 1)
  }

  const showPlaceBlock = (id: PlaceId) => {
    window.clearTimeout(welcomeTimer.current)
    if (mode === 'watch') stopWatching()
    if (view === 'intro' || view === 'avatar') setView('play')
    setOpenCard(null)
    openDrawer(true)
    setFocus(id)
    setBlockTarget(id)
  }

  const runCta = (cta: Cta) => {
    if (cta.action === 'meadow') {
      enterMeadow()
      return
    }
    sfx.click()
    if (cta.action === 'blocks') { showPlaceBlock(cta.place); return }
    navigate({ arena: '/arena', islandJam: '/arena/jam', atelier: '/atelier', newProject: '/atelier/new', showcase: '/showcase' }[cta.action])
  }

  const watch = () => {
    const ws = workspace.current
    if (!ws) return
    if (mode === 'watch') return stopWatching()
    const frames = buildSequence()
    window.clearTimeout(welcomeTimer.current)
    autoWalk.current = false
    walkTo.current = null
    setView('play')
    setOpenCard(null)
    setListOpen(false)
    openDrawer(true)
    setMode('watch')
    load(workspaceState([]))
    let index = 0
    const step = () => {
      if (index === frames.length) {
        stopWatching()
        openDrawer(false)
        setView('overview')
        setFocus(null)
        return
      }
      const frame = frames[index++]
      const reveal = () => {
        load(workspaceState(frame.blocks))
        const block = ws.getBlockById(frame.added) as Blockly.BlockSvg | null
        if (block) ws.scrollBoundsIntoView(block.getBoundingRectangle(), 60)
      }
      if (frame.place) {
        watchBuild.current = { place: frame.place, reveal, advance: step }
        setFocus(frame.place)
        setWatchPlace(frame.place)
      } else {
        reveal()
        timer.current = window.setTimeout(step, buildHold)
      }
    }
    timer.current = window.setTimeout(step, 600)
  }

  const onWatchCameraReady = (place: PlaceId) => {
    const build = watchBuild.current
    if (build?.place !== place || !build.reveal) return
    const reveal = build.reveal
    build.reveal = null
    reveal()
  }

  const onWatchBuildComplete = (place: PlaceId) => {
    const build = watchBuild.current
    if (build?.place !== place || build.reveal) return
    watchBuild.current = null
    timer.current = window.setTimeout(build.advance, buildHold)
  }

  const reset = () => {
    stopWatching()
    load(workspaceState([]))
    workspace.current?.setScale(startScale)
    workspace.current?.scrollCenter()
    Object.assign(player.current, { x: spawn.x, z: spawn.z, heading: Math.PI })
    walkTo.current = null
    setFocus(null)
    setOpenCard(null)
  }

  const enterMeadow = () => {
    if (leaving) return
    sfx.portal()
    setLeaving(true)
    window.setTimeout(() => navigate('/meadow'), 750)
  }

  const enterIsland = () => {
    orbit.current.zoom = 1
    setFocus(null)
    setView('play')
    if (!hasEnteredIsland.current && !builtCount) {
      welcomeTimer.current = window.setTimeout(() => activate('gate'), 500)
    }
    hasEnteredIsland.current = true
  }

  const start = () => {
    sfx.click()
    player.current.heading = Math.PI
    if (loadJson<Partial<Look> | null>(lookKey, null)) enterIsland()
    else setView('avatar')
  }

  const finishAvatar = () => {
    localStorage.setItem(lookKey, JSON.stringify(look))
    unlock('style', 'Achievement unlocked: Looking sharp')
    enterIsland()
  }

  const onNear = (id: PlaceId | null) => {
    setNear(id)
    if (!id || mode !== 'build' || view !== 'play') return
    visited.current.add(id)
    if (visited.current.size === places.length) unlock('explorer', 'Achievement unlocked: Explorer')
  }

  const onWalkStart = () => {
    if (autoWalk.current) { autoWalk.current = false; return }
    setFocus(null)
    setOpenCard(null)
    if (view === 'overview') setView('play')
  }

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (isTyping(event.target) || event.metaKey || event.ctrlKey || event.altKey) return
      if (view === 'intro') {
        if (event.key === 'Enter') { event.preventDefault(); start() }
        return
      }
      if (view === 'avatar') return
      if (event.key === 'Escape') {
        if (closeFriendTalk()) return
        if (mapOpen) setMapOpen(false)
        else if (listOpen) setListOpen(false)
        else if (openCard) setOpenCard(null)
        else if (drawerOpen) openDrawer(false)
      } else if (event.code === 'KeyB') openDrawer(!drawerOpen)
      else if (event.code === 'KeyM') setMapOpen((open) => !open)
      else if (event.code === 'KeyE' && view === 'play' && toggleNearbyFriend()) return
      else if (event.code === 'KeyE' && near) {
        if (near === 'portal' && model.places.portal) enterMeadow()
        else activate(near)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const message = mode === 'watch' ? 'Watch the island grow — every block builds a place.'
    : complete ? 'The island is complete! Click any label to read, or walk into the portal.'
    : model.loose > 0 ? 'Some blocks are floating. Snap them inside “when the island wakes up”.'
    : next ? next.hint : ''
  const card = openCard ? placeById[openCard] : null
  const cardBuilt = openCard ? !!model.places[openCard] : false
  const nearPlace = near ? placeById[near] : null
  const playing = view === 'play' || view === 'overview'

  return (
    <div className={`lp-app view-${view}${drawerOpen ? ' drawer-open' : ''}${leaving ? ' leaving' : ''}`}
      style={{ '--drawer': `${drawerWidth}px` } as CSSProperties}>
      <div className="lp-stage" data-time={model.life.time}>
        {fontsReady && (
          <World model={model} focus={watchPlace ?? focus} near={near} drawerWidth={drawerWidth} view={view} look={look} player={player} walkTo={walkTo} orbit={orbit}
            teleportCount={teleportCount} inputEnabled={playing && !listOpen && !mapOpen && mode === 'build'} pins={pins}
            onNear={onNear} onActivate={activate} onWalkStart={onWalkStart} onPortal={() => enterMeadow()}
            watchPlace={watchPlace} onWatchCameraReady={onWatchCameraReady} onWatchBuildComplete={onWatchBuildComplete}
            fallback={<PlacesList onCta={runCta} />} />
        )}
      </div>

      <div className="pins" aria-label="Places on the island">
        {playing && places.map((place) => {
          const built = !!model.places[place.id]
          const state = !built ? 'site' : read.has(place.id) ? 'read' : 'new'
          return (
            <div key={place.id} className={`pin pin-${state}${openCard === place.id ? ' open' : ''}`}
              ref={(element) => { if (element) pins.current.set(place.id, element); else pins.current.delete(place.id) }}>
              <button type="button" onClick={() => activate(place.id)} style={{ '--c': place.color } as CSSProperties}>
                {place.title}
                <i aria-hidden="true">{state === 'site' ? <Lock size={11} strokeWidth={3} /> : state === 'new' ? '!' : <Check size={11} strokeWidth={3.5} />}</i>
              </button>
            </div>
          )
        })}
        {playing && look.name && (
          <div className="pin pin-name" ref={(element) => { if (element) pins.current.set('player', element); else pins.current.delete('player') }}>
            <span>{look.name}</span>
          </div>
        )}
      </div>

      {card && playing && (
        <article ref={cardRef} tabIndex={-1} className={`place-card${cardBuilt ? '' : ' locked'}`} style={{ '--c': card.color } as CSSProperties} aria-label={card.title}>
          <button type="button" className="card-close" aria-label="Close" onClick={() => setOpenCard(null)}><X size={16} /></button>
          {cardBuilt ? <PlaceInfo place={card} onCta={runCta} /> : (
            <>
              <p className="card-eyebrow">{card.eyebrow}</p>
              <h2>{card.title}</h2>
              <p className="card-body">{card.teaser}</p>
              <div className="card-lock">
                <Lock size={18} />
                <span>This place is still a construction site. Snap its block into the island to build it and unlock what’s inside.</span>
              </div>
              <div className="card-ctas">
                <button type="button" className="toy-btn lime small" onClick={() => showPlaceBlock(card.id)}><Puzzle size={15} /> Build it with blocks</button>
              </div>
            </>
          )}
        </article>
      )}

      <header className="hud-top">
        <div className="hud-left">
          <a className="toy-btn brand-pill" href="/" onClick={(event) => {
            event.preventDefault()
            window.clearTimeout(welcomeTimer.current)
            if (mode === 'watch') stopWatching()
            setView('intro')
            setOpenCard(null)
            setMapOpen(false)
            openDrawer(false)
          }}>
            <span className="brand-dot"><Sprout size={16} strokeWidth={2.6} /></span>sprout<b>.</b>
          </a>
        </div>
        {playing && (
          <div className={`quest${complete ? ' done' : ''}${model.loose > 0 && mode === 'build' && !complete ? ' warn' : ''}`}>
            <div className="quest-level"><small>LV {level + 1}</small><strong>{levels[level].name}</strong></div>
            <div className="quest-body">
              <p className="quest-title">{complete ? 'You built the Sprout island!' : `Quest · Build the island · ${builtCount}/${places.length}`}</p>
              <p className="quest-hint" role="status" aria-live="polite">{message}</p>
              <div className="quest-xp" aria-label={`${builtCount} of ${places.length} places built`}>
                {checklist.map((goal) => <i key={goal.id} className={goal.done ? 'on' : ''} style={{ '--c': placeById[goal.id].color } as CSSProperties} />)}
              </div>
            </div>
          </div>
        )}
        <div className="hud-right">
          {playing && (
            <>
              <button type="button" className={`toy-btn blue${mode === 'watch' ? ' pressed' : ''}`} onClick={watch}>
                {mode === 'watch' ? <><Square size={14} /> Stop</> : <><Play size={15} /> Watch it build</>}
              </button>
              <button type="button" className={`toy-btn${mapOpen ? ' pressed' : ''}`} onClick={() => setMapOpen((open) => !open)} title="Island map (M)">
                <MapIcon size={16} /> Map
              </button>
            </>
          )}
          <button type="button" className="toy-btn yellow" onClick={() => setListOpen(true)}><List size={16} /> All places</button>
          <button type="button" className="toy-btn icon" onClick={() => { setMuted(!muted); setMutedState(!muted); if (muted) sfx.click() }}
            aria-label={muted ? 'Sound on' : 'Sound off'} title={muted ? 'Sound on' : 'Sound off'}>
            {muted ? <VolumeX size={17} /> : <Volume2 size={17} />}
          </button>
          {playing && <button type="button" className="toy-btn icon" onClick={reset} aria-label="Reset" title="Reset"><RotateCcw size={17} /></button>}
        </div>
      </header>

      <div className="hud-toasts" aria-live="polite">
        {toasts.map((toast) => (
          <span key={toast.id} className={`hud-toast ${toast.kind}`}>
            {toast.kind === 'achievement' ? <Award size={16} /> : <Sprout size={15} />} {toast.label}{toast.kind === 'built' && <b>+1</b>}
          </span>
        ))}
      </div>

      <section ref={drawer} className="lp-drawer" aria-label="Block editor" aria-hidden={!drawerOpen} inert={!drawerOpen}>
        <div className="drawer-head">
          <span className="drawer-title"><Puzzle size={17} /> Island blocks</span>
          {focus && <span className="drawer-focus" style={{ '--c': placeById[focus].color } as CSSProperties}>{placeById[focus].title}</span>}
          <button type="button" className="toy-btn small icon" onClick={() => openDrawer(false)} aria-label="Hide blocks" title="Hide blocks (B)">
            <PanelLeftClose size={16} />
          </button>
        </div>
        <div className="lp-blockly-wrap">
          <div ref={host} className="lp-blockly" />
          <div className="lp-dock" role="toolbar" aria-label="Garden tools">
            <button type="button" title="Undo" aria-label="Undo" onClick={() => workspace.current?.undo(false)}><Undo2 size={16} /></button>
            <button type="button" title="Redo" aria-label="Redo" onClick={() => workspace.current?.undo(true)}><Redo2 size={16} /></button>
            <i />
            <button type="button" title="Zoom out" aria-label="Zoom out" onClick={() => workspace.current?.zoomCenter(-1)}><ZoomOut size={16} /></button>
            <button type="button" title="Zoom in" aria-label="Zoom in" onClick={() => workspace.current?.zoomCenter(1)}><ZoomIn size={16} /></button>
            <button type="button" title="Find the start block" aria-label="Find the start block" onClick={() => {
              const root = workspace.current?.getBlocksByType('is_island', false)[0] as Blockly.BlockSvg | undefined
              if (root) { workspace.current!.setScale(startScale); workspace.current!.scrollBoundsIntoView(root.getBoundingRectangle(), 40) }
            }}><LocateFixed size={16} /></button>
            <button type="button" title="Tidy up" aria-label="Tidy up" onClick={() => workspace.current?.cleanUp()}><WandSparkles size={16} /></button>
          </div>
          <button ref={binRef} type="button" className={`lp-compost ${compost}`} tabIndex={-1} title="Compost bin — drop blocks here to remove them" aria-label="Compost bin">
            <Recycle size={19} />
            <span>{compost === 'hover' ? 'Drop to compost' : compost === 'munch' ? 'Composted!' : 'Compost'}</span>
          </button>
          {mode === 'watch' && <div className="lp-watch-veil"><button type="button" className="toy-btn" onClick={stopWatching}><Square size={12} /> Take over</button></div>}
        </div>
      </section>

      {playing && !drawerOpen && (
        <button type="button" className="toy-btn lime blocks-toggle" onClick={() => openDrawer(true)}><Puzzle size={18} /> Blocks <kbd>B</kbd></button>
      )}

      {playing && nearPlace && !listOpen && openCard !== near && (
        <div className="hud-prompt" style={{ '--c': nearPlace.color } as CSSProperties}>
          <span className="prompt-dot" />
          <strong>{nearPlace.title}</strong>
          {near === 'portal' && model.places.portal ? <span><kbd>E</kbd> or walk in to enter the Meadow</span>
            : <button type="button" onClick={() => activate(near!)}><kbd>E</kbd> {model.places[near!] ? 'Read about it' : 'See what’s coming'}</button>}
        </div>
      )}

      {playing && (
        <div className="hud-keys" aria-hidden="true">
          <span><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> walk</span>
          <span>click the grass</span>
          <span><kbd>E</kbd> read</span>
          <span><kbd>M</kbd> map</span>
          <span>right-drag look around</span>
        </div>
      )}

      {playing && <Minimap player={player} model={model} expanded={mapOpen} onExpand={setMapOpen} onTravel={travelToPlace} />}

      {view === 'intro' && (
        <div className="intro">
          <p className="intro-sticker">● Learn to code by building a world</p>
          <h1 className="intro-title">Welcome to<br /><span>Sprout</span> island.</h1>
          <p className="intro-lead">Walk around, visit every place to see what we do — and build the island yourself, one block at a time.</p>
          <button type="button" className="toy-btn yellow huge" onClick={start}>
            <span className="huge-icon"><Play size={22} fill="currentColor" /></span>
            {builtCount > 0 ? `Continue exploring · ${builtCount}/${places.length}` : 'Press to start exploring'}
          </button>
          <div className="intro-alt">
            <button type="button" className="toy-btn" onClick={() => { setView('play'); watch() }}><Play size={15} /> Just watch it build</button>
            <a className="toy-btn" href="/atelier/new" onClick={(event) => { event.preventDefault(); navigate('/atelier/new') }}><Compass size={16} /> Build an island</a>
            <span>Prefer reading? <button type="button" className="link" onClick={() => setListOpen(true)}>See all places</button></span>
          </div>
        </div>
      )}

      {view === 'avatar' && (
        <AvatarCreator look={look} onChange={setLook} onDone={finishAvatar} />
      )}

      {listOpen && (
        <div className="reader" role="dialog" aria-label="All places">
          <div className="reader-bar">
            <button type="button" className="toy-btn small" onClick={() => setListOpen(false)}><X size={15} /> Back to the island</button>
            <span className="reader-note">Sprout · learn to code by building a world</span>
          </div>
          <PlacesList onCta={(cta) => { setListOpen(false); runCta(cta) }} />
        </div>
      )}

      {confetti > 0 && (
        <div key={confetti} className="confetti" aria-hidden="true">
          {Array.from({ length: 70 }, (_, i) => (
            <i key={i} style={{
              '--x': `${(Math.random() - 0.5) * 120}vw`, '--r': `${Math.random() * 900 - 450}deg`, '--d': `${Math.random() * 0.5}s`,
              '--c': confettiColors[i % confettiColors.length], left: `${50 + (Math.random() - 0.5) * 30}%`,
            } as CSSProperties} />
          ))}
        </div>
      )}

      {leaving && <div className="portal-flash" aria-hidden="true" />}

      {categories.map(({ id, icon: Icon }) => {
        const target = railHosts[id]
        const progress = perCategory[id]
        if (!target) return null
        return createPortal(
          <>
            <Icon size={19} strokeWidth={2.3} />
            {progress && progress.done === progress.total
              ? <em className="lp-cat-badge full"><Check size={9} strokeWidth={4} /></em>
              : progress && <em className="lp-cat-badge">{progress.done}/{progress.total}</em>}
            {mode === 'build' && next?.category === id && <Sparkle className="lp-cat-spark" size={13} fill="currentColor" />}
          </>,
          target,
          id,
        )
      })}
    </div>
  )
}

/** The plain, readable version of the island — for people who prefer reading, and for search engines. */
function PlacesList({ onCta }: { onCta: (cta: Cta) => void }) {
  return (
    <div className="places-list">
      <header className="places-hero">
        <p className="intro-sticker">● For everyone who’s curious</p>
        <h1>Learn to code by building a world.</h1>
        <p>Sprout turns programming into play: snap colourful blocks together and watch them come alive in a 3D world. Here’s everything on the island.</p>
        <button type="button" className="toy-btn lime" onClick={() => onCta({ label: 'New project', action: 'newProject' })}>Start building free <ArrowRight size={16} /></button>
      </header>
      <ol className="places-grid">
        {places.map((place, index) => (
          <li key={place.id} className="places-item" style={{ '--c': place.color } as CSSProperties}>
            <span className="places-num">{String(index + 1).padStart(2, '0')}</span>
            <PlaceInfo place={place} onCta={onCta} />
          </li>
        ))}
      </ol>
      <footer className="places-footer"><BookOpen size={14} /> © 2026 Sprout · Made with blocks</footer>
    </div>
  )
}

