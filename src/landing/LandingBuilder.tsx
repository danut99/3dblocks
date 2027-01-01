import { defaultGateSign } from '../brand'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import { createPortal } from 'react-dom'
import type * as Blockly from 'blockly/core'
import {
  ArrowRight, Award, BookOpen, Check, Compass, GraduationCap, Leaf, List, Lock, LocateFixed, Map as MapIcon, Menu, PanelLeftClose, Play, Puzzle,
  Recycle, Redo2, RotateCcw, Sparkle, Sprout, Square, Undo2, Users, Volume2, VolumeX, WandSparkles, X, ZoomIn, ZoomOut,
} from 'lucide-react'
import { emptyIsland, goals, type CategoryId, type IslandModel } from './islandModel'
import { guideKey, nextStop, lifeSteps } from './tutorial'
import HomeAccount from './HomeAccount'
import type { BlockFields, Guide } from './FirstGate'
import type { Tour } from './IslandTour'
import type { LifeTourState } from './LifeTour'
import type { CompostState } from './compost'
import { navigate } from '../router'
import { searchPages } from '../seo'
import { savePlaytestCharacterName, trackMainIslandBuilding, trackPlaytest } from '../playtest'
import { defaultLook } from '../world/Avatar'
import AvatarCreator from '../world/AvatarCreator'
import type { Look } from '../world/Avatar'
import { loadFonts, loadMonoFont } from '../world/labels'
import Minimap from '../world/Minimap'
import { facing, placeById, placeEntrance, places, spawn } from '../world/places'
import type { Cta, Place, PlaceId } from '../world/places'
import { isMuted, setMuted, sfx } from '../world/sfx'
import World, { isTyping } from '../world/World'
import type { Orbit, PlayerState, View, WalkTarget } from '../world/World'
import { canStand, setBuiltPlaces } from '../world/colliders'
import { walkRoute } from '../world/tourRoute'
import { closeFriendTalk, toggleNearbyFriend } from '../world/Life'
import './landing.css'

const storageKey = 'sprout.island.v1'
const practiceKey = 'sprout.practice.v1'
const lookKey = 'sprout.look'
const readKey = 'sprout.read'
const achievementKey = 'sprout.achievements'
const buildHold = 1000
const startScale = 0.85
const categories: { id: CategoryId; icon: typeof Leaf }[] = [{ id: 'learn', icon: GraduationCap }, { id: 'community', icon: Users }, { id: 'life', icon: Leaf }]
const levels = [{ at: 0, name: 'Seed' }, { at: 2, name: 'Sprout' }, { at: 4, name: 'Bloom' }, { at: 6, name: 'Grove' }, { at: 8, name: 'Gardener' }]
const confettiColors = ['#c5ef5a', '#ff8a5b', '#4f8ff0', '#f2b632', '#a58bff', '#fbf6e9']

type WorkspaceAction = 'watch' | 'replay' | 'start' | 'finish-avatar'

type Mode = 'build' | 'watch'
type Tutorial = Guide | Tour | LifeTourState | null
type SavedTutorial = (Omit<Guide, 'step'> & { step: Guide['step'] | 'choose' | 'built'; replay?: boolean })
  | Tour | LifeTourState | 'workshop' | 'building' | 'done' | null
type PracticeSave = { blocks: object; tutorial: NonNullable<Tutorial> }
const positionOf = ({ x, z, heading }: PlayerState) => ({ x, z, heading })
function startWalk(model: IslandModel, player: PlayerState): Tour | null {
  const site = nextStop(model)
  return site ? { step: 'tour', site, phase: 'walk', position: positionOf(player) } : null
}
function savePractice(serialization: typeof Blockly.serialization, ws: Blockly.Workspace, tutorial: NonNullable<Tutorial>) {
  localStorage.setItem(practiceKey, JSON.stringify({ blocks: serialization.workspaces.save(ws), tutorial }))
}

function restoreTutorial(saved: SavedTutorial, island: IslandModel, player: PlayerState): Tutorial {
  // Older saves can still point at the old choice screen or workshop step.
  if ((saved === 'workshop' || saved === 'building') && island.places.gate) return startWalk(island, player)
  if (!saved || typeof saved !== 'object') return null
  if (saved.step === 'tour' || saved.step === 'life') {
    if (!island.places.gate || !saved.position ||
      ![saved.position.x, saved.position.z, saved.position.heading].every(Number.isFinite)) return null
    if (saved.step === 'life') {
      if (!lifeSteps[saved.index]) return null
      Object.assign(player, saved.position, { moving: false })
      return saved
    }
    if (!places.some(p => p.id === saved.site)) return null
    // A scenery update can move an obstacle onto an older checkpoint.
    setBuiltPlaces(id => !!island.places[id])
    const position = canStand(saved.position.x, saved.position.z) ? saved.position
      : saved.phase === 'walk' ? spawn : placeEntrance(placeById[saved.site])
    Object.assign(player, position, { moving: false })
    const phase = island.places[saved.site]
      ? saved.site === 'portal' && saved.phase === 'enter' ? 'enter' : 'built'
      : saved.phase === 'build' || saved.phase === 'arrive' ? saved.phase : 'walk'
    return { ...saved, phase }
  }
  if (typeof saved.name !== 'string' || !['welcome', 'drag', 'built', 'name', 'choose'].includes(saved.step)) return null
  const needsGate = saved.step !== 'welcome' && saved.step !== 'drag'
  if (needsGate !== !!island.places.gate) return null
  player.heading = Math.PI
  return { name: saved.name, step: saved.step === 'choose' || saved.step === 'built' ? 'name' : saved.step }
}
type WatchBuild = { place: PlaceId; reveal: (() => void) | null; advance: () => void }
type Toast = { id: number; label: string; kind: 'built' | 'achievement' }

const levelOf = (built: number) => levels.reduce((index, level, i) => (built >= level.at ? i : index), 0)
function loadJson<T>(key: string, fallback: T): T {
  try { return (JSON.parse(localStorage.getItem(key) ?? 'null') as T) ?? fallback } catch { return fallback }
}

function PlaceInfo({ place, onCta, onExplore }: { place: Place; onCta: (cta: Cta) => void; onExplore?: () => void }) {
  return (
    <>
      <p className="card-eyebrow">{place.eyebrow}</p>
      <h2>{place.title}</h2>
      {place.body.map((paragraph) => <p key={paragraph} className="card-body">{paragraph}</p>)}
      <div className="card-chips">{place.chips.map((chip) => <span key={chip}>{chip}</span>)}</div>
      {place.ctas && (
        <div className="card-ctas">
          {place.ctas.map((cta) => (
            <button key={cta.label} type="button" className="toy-btn lime small" onClick={() => onCta(cta)}>{cta.label} <ArrowRight size={14} /></button>
          ))}
          {place.id === 'lab' && onExplore && (
            <button type="button" className="toy-btn small" onClick={onExplore}><Compass size={15} /> Explore freely</button>
          )}
        </div>
      )}
    </>
  )
}

export default function LandingBuilder() {
  const [workspaceRequested, setWorkspaceRequested] = useState(() => (
    [storageKey, practiceKey, guideKey].some(key => localStorage.getItem(key) !== null)
  ))
  const [tools, setTools] = useState<typeof import('./workspace') | null>(null)
  const [workspaceReady, setWorkspaceReady] = useState(false)
  const [workspaceError, setWorkspaceError] = useState(false)
  const [workspaceAction, setWorkspaceAction] = useState<WorkspaceAction | null>(null)
  const host = useRef<HTMLDivElement>(null)
  const demoHost = useRef<HTMLDivElement>(null)
  const demoWorkspace = useRef<Blockly.WorkspaceSvg | null>(null)
  const resetDialog = useRef<HTMLDialogElement>(null)
  const placesDialog = useRef<HTMLDialogElement>(null)
  const [resetOpen, setResetOpen] = useState(false)
  const drawer = useRef<HTMLElement>(null)
  const binRef = useRef<HTMLButtonElement>(null)
  const cardRef = useRef<HTMLElement | null>(null)
  const pins = useRef(new Map<string, HTMLElement>())
  const workspace = useRef<Blockly.WorkspaceSvg | null>(null)
  const practiceWorkspace = useRef<Blockly.Workspace | null>(null)
  const timer = useRef<number | undefined>(undefined)
  const watchBuild = useRef<WatchBuild | null>(null)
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
  const [playerModel, setPlayerModel] = useState<IslandModel>(emptyIsland)
  const [demoModel, setDemoModel] = useState<IslandModel | null>(null)
  const [tutorial, setTutorial] = useState<Tutorial>(null)
  const tour = tutorial?.step === 'tour' ? tutorial : null
  const lifeTour = tutorial?.step === 'life' ? tutorial : null
  const guide = tutorial?.step === 'tour' || tutorial?.step === 'life' ? null : tutorial
  const walking = tour?.phase === 'walk' || tour?.phase === 'enter'
  const flag = useRef<HTMLButtonElement>(null)
  const goal = useMemo(() => tour && (tour.phase === 'enter' ? placeById.portal : placeEntrance(placeById[tour.site])), [tour?.site, tour?.phase])
  const [practice, setPractice] = useState<IslandModel | null>(null)
  const mode: Mode = demoModel ? 'watch' : 'build'
  const model = practice ?? demoModel ?? playerModel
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

  useEffect(() => { loadFonts({ mono: false }).then(() => setFontsReady(true)) }, [])
  useEffect(() => {
    if (!workspaceRequested) return
    let active = true
    Promise.all([import('./workspace'), loadMonoFont()]).then(
      ([module]) => { if (active) setTools(module) },
      () => { if (active) setWorkspaceError(true) },
    )
    return () => { active = false }
  }, [workspaceRequested])
  useEffect(() => {
    if (listOpen) placesDialog.current?.showModal()
  }, [listOpen])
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
    if (!fontsReady || !tools) return
    const { Blockly, registerBlocks, toolbox, blokvaleTheme, CompostBin, workspaceState, readModel, typeOfPlace, placeOfBlock } = tools
    registerBlocks()
    const ws = Blockly.inject(host.current!, {
      toolbox, theme: blokvaleTheme(), renderer: 'zelos', sounds: false, trashcan: false,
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
    setPlayerModel(initial)
    const saved = loadJson<SavedTutorial>(guideKey, null)
    const replay = loadJson<PracticeSave | null>(practiceKey, null)
    const legacy = saved && typeof saved === 'object' && 'replay' in saved && saved.replay ? saved : null
    let restored: Tutorial = null
    if (replay || legacy) {
      const ws = new Blockly.Workspace()
      try {
        const gate = legacy && ['name', 'choose', 'built'].includes(legacy.step)
          ? [{ type: typeOfPlace('gate'), fields: { TEXT: legacy.name.trim() || defaultGateSign } }] : []
        Blockly.serialization.workspaces.load(replay?.blocks ?? workspaceState(gate), ws)
        const island = readModel(ws)
        restored = restoreTutorial(replay?.tutorial ?? legacy, island, player.current)
        if (restored && ws.getBlocksByType('is_island', false).length) {
          if (legacy) {
            savePractice(Blockly.serialization, ws, restored)
            localStorage.setItem(guideKey, JSON.stringify('done'))
          }
          practiceWorkspace.current = ws
          setPractice(island)
        } else restored = null
      } catch {
        restored = null
      }
      if (!restored) {
        ws.dispose()
        localStorage.removeItem(practiceKey)
      }
    }
    restored ??= legacy ? null : restoreTutorial(saved, initial, player.current)
    if (restored) {
      setTutorial(restored)
      setView(restored.step === 'tour' || restored.step === 'life' ? 'play' : 'guide')
    }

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
        setPlayerModel(current)
        localStorage.setItem(storageKey, JSON.stringify(Blockly.serialization.workspaces.save(ws)))
      })
    })

    const resize = new ResizeObserver(() => Blockly.svgResize(ws))
    resize.observe(host.current!)
    setWorkspaceReady(true)
    return () => {
      cancelAnimationFrame(frame)
      window.clearTimeout(timer.current)
      watchBuild.current = null
      demoWorkspace.current?.dispose()
      demoWorkspace.current = null
      practiceWorkspace.current?.dispose()
      practiceWorkspace.current = null
      resize.disconnect()
      bin.dispose()
      ws.dispose()
      workspace.current = null
    }
  }, [fontsReady, tools])

  useEffect(() => {
    const ws = workspace.current
    if (!ws || !blockTarget || !tools) return
    const { Blockly, typeOfPlace, readModel } = tools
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
  }, [blockTarget, workspaceReady, tools])

  useEffect(() => {
    const element = drawer.current
    if (!drawerOpen || !element) {
      setDrawerWidth(0)
      return
    }
    const sheet = window.matchMedia('(max-width: 760px)')
    const observer = new ResizeObserver(([entry]) => {
      setDrawerWidth(sheet.matches ? 0 : entry.borderBoxSize[0].inlineSize + 16)
    })
    observer.observe(element, { box: 'border-box' })
    return () => observer.disconnect()
  }, [drawerOpen])

  useEffect(() => {
    const box = workspace.current?.getToolbox() as Blockly.Toolbox | null
    if (!box) return
    for (const { id } of categories) {
      const div = (box.getToolboxItemById(id) as Blockly.ToolboxCategory | null)?.getDiv()
      div?.classList.toggle('lp-hint', mode === 'build' && next?.category === id)
    }
  }, [next?.category, mode, railHosts])

  const updateGuide = useCallback((next: Tutorial) => {
    const ws = practiceWorkspace.current
    if (!ws) localStorage.setItem(guideKey, JSON.stringify(next ?? 'done'))
    else if (next) {
      if (!tools) return
      savePractice(tools.Blockly.serialization, ws, next)
    } else {
      ws.dispose()
      practiceWorkspace.current = null
      localStorage.removeItem(practiceKey)
      setPractice(null)
    }
    setTutorial(next)
  }, [tools])

  useEffect(() => {
    if (!tour || !walking || !tools) return
    const ws = practiceWorkspace.current
    const checkpoint = () => {
      if (ws !== practiceWorkspace.current) return
      const next = { ...tour, position: positionOf(player.current) }
      if (ws) savePractice(tools.Blockly.serialization, ws, next)
      else localStorage.setItem(guideKey, JSON.stringify(next))
    }
    const interval = window.setInterval(() => { if (player.current.moving) checkpoint() }, 1000)
    window.addEventListener('pagehide', checkpoint)
    return () => {
      window.clearInterval(interval)
      window.removeEventListener('pagehide', checkpoint)
    }
  }, [tour, walking, tools])

  // React to what the blocks just changed: celebrate new places, unlock achievements.
  useEffect(() => {
    if (mode === 'watch' || practice) return
    const before = previous.current
    previous.current = model
    if (!before || before === model) return
    const fresh = places.filter((place) => model.places[place.id] && !before.places[place.id])
    for (const { id } of fresh) trackMainIslandBuilding(id)
    const destination = fresh.find((place) => place.id === 'lab' || place.id === 'portal')
    if (fresh.length > 2) return
    for (const place of fresh) {
      sfx.build()
      if (tutorial) continue
      if (place !== destination) pushToast(`Built: ${place.title}`, 'built')
      setFocus(place.id)
      setOpenCard(place.id)
    }
    const count = Object.keys(model.places).length
    if (count >= 1) unlock('first', 'Achievement unlocked: First brick')
    if (count >= 4) unlock('architect', 'Achievement unlocked: Architect')
    if (count === places.length) {
      unlock('complete', 'Achievement unlocked: Island complete')
      if (fresh.length) setConfetti(Date.now())
    }
    if (model.life.used && !before.life.used) unlock('alive', 'Achievement unlocked: It’s alive!')
  }, [model, mode, tutorial, practice, pushToast, unlock])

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

  const stopWatching = () => {
    window.clearTimeout(timer.current)
    watchBuild.current = null
    demoWorkspace.current?.dispose()
    demoWorkspace.current = null
    setDemoModel(null)
    setWatchPlace(null)
    setFocus(null)
    setView('play')
  }

  const openDrawer = (open: boolean) => {
    if (open) setWorkspaceRequested(true)
    else workspace.current?.hideChaff()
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

  const followTour = () => {
    if (goal && walking) walkTo.current = walkRoute(player.current, goal)
  }

  const activate = (id: PlaceId) => {
    if (lifeTour) return
    if (tour) {
      if (id === tour.site) followTour()
      return
    }
    if (mode === 'watch') stopWatching()
    showPlace(id)
    const door = placeEntrance(placeById[id])
    walkTo.current = null
    autoWalk.current = false
    if (Math.hypot(player.current.x - door.x, player.current.z - door.z) > 0.35) {
      autoWalk.current = true
      walkTo.current = walkRoute(player.current, door)
    }
  }

  const travelToPlace = (id: PlaceId) => {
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
    navigate({ arena: '/arena', atelier: '/atelier', newProject: '/atelier/new', showcase: '/showcase' }[cta.action])
  }

  const watch = () => {
    if (mode === 'watch') return stopWatching()
    if (!workspace.current || !demoHost.current || !tools) return
    const { Blockly, readModel, buildSequence, workspaceState } = tools
    // Keep playback out of the editable workspace, including its autosave and undo history.
    workspace.current.hideChaff()
    const ws = Blockly.inject(demoHost.current, {
      readOnly: true, theme: workspace.current.getTheme(), renderer: 'zelos', sounds: false,
      zoom: { startScale }, move: { scrollbars: true },
    })
    demoWorkspace.current = ws
    const showFrame = (state: object) => {
      Blockly.serialization.workspaces.load(state, ws)
      setDemoModel(readModel(ws))
    }
    const frames = buildSequence()
    autoWalk.current = false
    walkTo.current = null
    setView('play')
    setOpenCard(null)
    setListOpen(false)
    openDrawer(true)
    showFrame(workspaceState([]))
    let index = 0
    const step = () => {
      if (index === frames.length) {
        openDrawer(false)
        setView('overview')
        setFocus(null)
        timer.current = window.setTimeout(stopWatching, 3000)
        return
      }
      const frame = frames[index++]
      const reveal = () => {
        showFrame(workspaceState(frame.blocks))
        if (frame.place) sfx.build()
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
    const ws = workspace.current
    if (!ws || mode === 'watch' || !tools) return
    const { Blockly, workspaceState, readModel } = tools
    Blockly.serialization.workspaces.load(workspaceState([]), ws)
    ws.clearUndo()
    localStorage.setItem(storageKey, JSON.stringify(Blockly.serialization.workspaces.save(ws)))
    setPlayerModel(readModel(ws))
    ws.setScale(startScale)
    ws.scrollCenter()
    Object.assign(player.current, { x: spawn.x, z: spawn.z, heading: Math.PI })
    walkTo.current = null
    setFocus(null)
    setOpenCard(null)
  }

  const enterMeadow = () => {
    if (leaving || lifeTour || (tour && tour.phase !== 'enter')) return
    if (tour) {
      walkTo.current = null
      // Return to the bridge outside the portal, ready for the next walk.
      updateGuide(startWalk(model, { ...player.current, ...placeEntrance(placeById.portal), heading: 0 }))
    }
    sfx.portal()
    setLeaving(true)
    window.setTimeout(() => navigate('/meadow'), 750)
  }

  const beginGuide = (replay: boolean) => {
    if (replay) {
      if (!workspace.current || !tools) return
      const { Blockly, workspaceState, readModel } = tools
      const ws = new Blockly.Workspace()
      Blockly.serialization.workspaces.load(workspaceState([]), ws)
      practiceWorkspace.current = ws
      setPractice(readModel(ws))
    }
    walkTo.current = null
    autoWalk.current = false
    Object.assign(player.current, { x: spawn.x, z: spawn.z, heading: Math.PI, moving: false })
    Object.assign(orbit.current, { yaw: 0, pitch: 0, zoom: 1 })
    setFocus(null)
    setView('guide')
    updateGuide({ step: 'welcome', name: defaultGateSign })
  }

  const finishGuide = () => {
    walkTo.current = null
    updateGuide(null)
    setToasts([])
    setView('play')
    setFocus(null)
    openDrawer(false)
    if (practice) {
      Object.assign(player.current, spawn, { heading: Math.PI, moving: false })
      Object.assign(orbit.current, { yaw: 0, pitch: 0, zoom: 1 })
      resumeMainTutorial()
    }
  }

  const resumeMainTutorial = () => {
    const restored = restoreTutorial(loadJson<SavedTutorial>(guideKey, null), playerModel, player.current)
    if (restored) {
      setTutorial(restored)
      setView(restored.step === 'tour' || restored.step === 'life' ? 'play' : 'guide')
    }
  }

  const keepBuilding = () => {
    walkTo.current = null
    updateGuide(startWalk(model, player.current) ?? {
      step: 'life', index: 0, applied: false, position: positionOf(player.current),
    })
    setToasts([])
    setView('play')
    setFocus(null)
    Object.assign(orbit.current, { yaw: 0, pitch: 0, zoom: 1 })
  }

  const advanceTour = (phase: Tour['phase']) => {
    if (!tour) return
    if (phase === 'arrive') {
      walkTo.current = null
      player.current.heading = facing(placeById[tour.site]) + Math.PI
      Object.assign(orbit.current, { yaw: 0, pitch: 0, zoom: 1 })
    }
    updateGuide({ ...tour, phase, position: positionOf(player.current) })
  }

  const changeStop = (field: string, value: string) => {
    const ws = practiceWorkspace.current ?? workspace.current
    if (!ws || tour?.phase !== 'built') return
    const built = model.places[tour.site]
    const block = built && ws.getBlockById(built.blockId)
    if (!block) return
    block.setFieldValue(value, field)
    saveTutorialBlocks(ws, tour)
  }

  const saveTutorialBlocks = (ws: Blockly.Workspace, step?: NonNullable<Tutorial>) => {
    if (!tools) return
    const { Blockly, readModel } = tools
    const island = readModel(ws)
    if (ws === practiceWorkspace.current) {
      setPractice(island)
      if (step) savePractice(Blockly.serialization, ws, step)
    } else {
      setPlayerModel(island)
      localStorage.setItem(storageKey, JSON.stringify(Blockly.serialization.workspaces.save(ws)))
    }
  }

  const saveTourBlock = (ws: Blockly.Workspace, type: string, fields: BlockFields, reuse = false) => {
    if (!tools) return
    const { Blockly } = tools
    const root = ws.getBlocksByType('is_island', false)[0]
    let tail = root.getInput('PLACES')!.connection!
    let existing: Blockly.Block | undefined
    for (let block = tail.targetBlock(); block; block = block.getNextBlock()) {
      if (reuse && block.type === type && block.isEnabled()) existing = block
      tail = block.nextConnection!
    }
    if (existing) {
      for (const [field, value] of Object.entries(fields)) {
        existing.setFieldValue(typeof value === 'boolean' ? String(value).toUpperCase() : value, field)
      }
    } else {
      const block = Blockly.serialization.blocks.append({ type, fields }, ws)
      tail.connect(block.previousConnection!)
    }
    saveTutorialBlocks(ws)
  }

  const applyLife = (fields: BlockFields) => {
    const ws = practiceWorkspace.current ?? workspace.current
    if (!ws || !lifeTour || lifeTour.applied) return
    saveTourBlock(ws, lifeSteps[lifeTour.index].block, fields, true)
    updateGuide({ ...lifeTour, applied: true })
  }

  const buildStop = (fields: BlockFields) => {
    const ws = practiceWorkspace.current ?? workspace.current
    if (!tour || !ws || !tools || tour.phase !== 'build') return
    const { readModel, typeOfPlace } = tools
    if (!readModel(ws).places[tour.site]) {
      saveTourBlock(ws, typeOfPlace(tour.site), fields)
      if (practice) sfx.build()
    }
    advanceTour('built')
  }

  // Save synchronously so a reload immediately after a snap or keystroke is safe.
  const saveGate = (name: string) => {
    const ws = practiceWorkspace.current ?? workspace.current
    if (!ws || !tools) return
    const { Blockly, readModel } = tools
    const root = ws.getBlocksByType('is_island', false)[0]
    const current = readModel(ws).places.gate
    const gate = current ? ws.getBlockById(current.blockId)! : Blockly.serialization.blocks.append({ type: 'pl_gate' }, ws)
    if (!current) root.getInput('PLACES')!.connection!.connect(gate.previousConnection!)
    gate.setFieldValue(name.trim() || defaultGateSign, 'TEXT')
    saveTutorialBlocks(ws)
  }

  const enterIsland = () => {
    orbit.current.zoom = 1
    setFocus(null)
    setView('play')
  }

  const requestWorkspace = (action: WorkspaceAction) => {
    setWorkspaceRequested(true)
    setWorkspaceAction(action)
  }

  const start = () => {
    const savedLook = loadJson<Partial<Look> | null>(lookKey, null)
    if (!workspaceReady && workspaceRequested) {
      requestWorkspace('start')
      return
    }
    setWorkspaceRequested(true)
    trackPlaytest('exploration_started', undefined, savedLook?.name)
    sfx.click()
    player.current.heading = Math.PI
    if (savedLook) {
      enterIsland()
      resumeMainTutorial()
    } else setView('avatar')
  }

  const finishAvatar = () => {
    if (!workspaceReady) {
      requestWorkspace('finish-avatar')
      return
    }
    localStorage.setItem(lookKey, JSON.stringify(look))
    savePlaytestCharacterName(look.name)
    unlock('style', 'Achievement unlocked: Looking sharp')
    if (!localStorage.getItem(guideKey) && !builtCount && !model.loose && !model.life.used) beginGuide(false)
    else enterIsland()
  }

  useEffect(() => {
    if (!workspaceReady || !workspaceAction) return
    setWorkspaceAction(null)
    if (workspaceAction === 'watch') watch()
    if (workspaceAction === 'replay') beginGuide(true)
    if (workspaceAction === 'start' && view === 'intro') start()
    if (workspaceAction === 'finish-avatar' && view === 'avatar') finishAvatar()
  })

  const onNear = (id: PlaceId | null) => {
    setNear(id)
    if (!id || practice || mode !== 'build' || view !== 'play') return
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
      if (listOpen || resetDialog.current?.open || isTyping(event.target) || event.metaKey || event.ctrlKey || event.altKey) return
      if (view === 'intro') {
        if (event.key === 'Enter' && event.target === document.body) { event.preventDefault(); start() }
        return
      }
      if (view === 'avatar' || tutorial) return
      if (event.key === 'Escape') {
        if (closeFriendTalk()) return
        if (mapOpen) setMapOpen(false)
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

  const message = mode === 'watch' ? (view === 'overview' ? 'Demo complete! Returning to your island…' : 'Your own island stays saved while you watch.')
    : complete ? 'The island is complete! Click any label to read, or walk into the portal.'
    : model.loose > 0 ? 'Some blocks are floating. Snap them inside “when the island wakes up”.'
    : next ? next.hint : ''
  const card = openCard ? placeById[openCard] : null
  const cardBuilt = openCard ? !!model.places[openCard] : false
  const nearPlace = near ? placeById[near] : null
  const playing = !tutorial && (view === 'play' || view === 'overview')
  const cameraOffset = tour ? (walking ? 0 : 450) : guide || lifeTour ? 450 : drawerWidth

  return (
    <div className={`lp-app landing-world view-${view}${tour || lifeTour ? ' touring' : ''}${drawerOpen ? ' drawer-open' : ''}${leaving ? ' leaving' : ''}`}
      style={{ '--drawer': `${drawerWidth}px` } as CSSProperties}>
      <div className="lp-stage" data-time={model.life.time}>
        {fontsReady && (
          <World model={model} focus={guide ? 'gate' : tour ? (walking ? null : tour.site) : watchPlace ?? focus} near={near} drawerWidth={cameraOffset} view={view} look={look} player={player} walkTo={walkTo} orbit={orbit}
            tourSite={tour?.site} trail={goal && walking ? { goal, flag, onArrival: tour.phase === 'walk' ? () => advanceTour('arrive') : undefined } : undefined}
            teleportCount={teleportCount} inputEnabled={(playing || walking) && !leaving && !listOpen && !mapOpen && !resetOpen && mode === 'build'} pins={pins}
            onNear={onNear} onActivate={activate} onWalkStart={onWalkStart} onPortal={() => enterMeadow()}
            watchPlace={watchPlace} onWatchCameraReady={onWatchCameraReady} onWatchBuildComplete={onWatchBuildComplete}
            previewBuild={tour?.phase === 'built'}
            previewLife={!!lifeTour}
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
          {cardBuilt ? <PlaceInfo place={card} onCta={runCta} onExplore={() => {
            setOpenCard(null)
            setFocus(null)
            openDrawer(false)
          }} /> : (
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
          <a className="toy-btn brand-pill" href="/" aria-label="Blokvale" onClick={(event) => {
            event.preventDefault()
            walkTo.current = null
            if (tutorial) updateGuide(null)
            if (mode === 'watch') stopWatching()
            setView('intro')
            setOpenCard(null)
            setMapOpen(false)
            openDrawer(false)
          }}>
            <img className="brand-mark" src="/blokvale-mark.webp" alt="" width={30} height={30} />
            <span aria-hidden="true">lokvale</span>
          </a>
        </div>
        {playing && (
          <div className={`quest${complete ? ' done' : ''}${model.loose > 0 && mode === 'build' && !complete ? ' warn' : ''}`}>
            <div className="quest-level"><small>LV {level + 1}</small><strong>{levels[level].name}</strong></div>
            <div className="quest-body">
              <p className="quest-title">{mode === 'watch' ? `Island demo · ${builtCount}/${places.length}` : complete ? 'You built Blokvale Island!' : `Quest · Build the island · ${builtCount}/${places.length}`}</p>
              <p className="quest-hint" role="status" aria-live="polite">{message}</p>
              <div className="quest-xp" aria-label={`${builtCount} of ${places.length} places built`}>
                {checklist.map((goal) => <i key={goal.id} className={goal.done ? 'on' : ''} style={{ '--c': placeById[goal.id].color } as CSSProperties} />)}
              </div>
            </div>
          </div>
        )}
        <div className="hud-right">
          {tutorial && <button type="button" className="toy-btn" onClick={finishGuide}>{practice ? 'Back to my island' : 'Skip tutorial'} <X size={15} /></button>}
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
          {view === 'intro' && (
            <>
              <HomeAccount />
              <button type="button" className="toy-btn" popoverTarget="intro-menu" aria-label="Menu"><Menu size={18} /> Menu</button>
              <div id="intro-menu" className="intro-menu" popover="auto">
                <button type="button" popoverTarget="intro-menu" popoverTargetAction="hide" onClick={() => requestWorkspace('watch')}><Play size={17} /> Watch it build</button>
                <button type="button" onClick={() => navigate('/spaces')}><MapIcon size={17} /> Space Studio</button>
                {localStorage.getItem(lookKey) && <button type="button" popoverTarget="intro-menu" popoverTargetAction="hide" onClick={() => requestWorkspace('replay')}><RotateCcw size={17} /> Replay tutorial</button>}
                {playerModel.places.gate && !complete && <button type="button" onClick={keepBuilding}><Compass size={17} /> Resume island tour</button>}
                {complete && <button type="button" onClick={keepBuilding}><Leaf size={17} /> Island life tour</button>}
                <button type="button" popoverTarget="intro-menu" popoverTargetAction="hide" onClick={() => setListOpen(true)}>
                  <List size={17} /> See all places
                </button>
              </div>
            </>
          )}
          {playing && <button type="button" className="toy-btn yellow" onClick={() => setListOpen(true)}><List size={16} /> All places</button>}
          <button type="button" className="toy-btn icon" onClick={() => { setMuted(!muted); setMutedState(!muted); if (muted) sfx.click() }}
            aria-label={muted ? 'Sound on' : 'Sound off'} title={muted ? 'Sound on' : 'Sound off'}>
            {muted ? <VolumeX size={17} /> : <Volume2 size={17} />}
          </button>
          {playing && mode === 'build' && <button type="button" className="toy-btn icon" onClick={() => {
            resetDialog.current?.showModal()
            setResetOpen(true)
          }} aria-label="Reset" title="Reset island"><RotateCcw size={17} /></button>}
        </div>
      </header>

      <dialog ref={resetDialog} className="lp-reset" aria-labelledby="reset-title" aria-describedby="reset-info" onClose={() => setResetOpen(false)}>
        <h2 id="reset-title">Reset your island?</h2>
        <p id="reset-info">This will remove all the blocks on Blokvale Island. Your explorer, lessons and other projects will stay saved.</p>
        <div className="card-ctas">
          <button type="button" className="toy-btn lime" onClick={() => resetDialog.current?.close()}>Keep my island</button>
          <button type="button" className="toy-btn" onClick={() => { resetDialog.current?.close(); reset() }}>Reset island</button>
        </div>
      </dialog>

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
          <div className="lp-demo" inert={mode !== 'watch'}>
            <div ref={demoHost} className="lp-blockly" />
            <div className="lp-watch-veil"><button type="button" className="toy-btn" onClick={stopWatching}><Square size={12} /> Back to my island</button></div>
          </div>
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
        </div>
      </section>

      {playing && !drawerOpen && (
        <button type="button" className="toy-btn lime blocks-toggle" onClick={() => openDrawer(true)}><Puzzle size={18} /> Blocks <kbd>B</kbd></button>
      )}

      {playing && nearPlace && !listOpen && openCard !== near && (
        <div className="hud-prompt" style={{ '--c': nearPlace.color } as CSSProperties}>
          <span className="prompt-dot" />
          <strong>{nearPlace.title}</strong>
          {near === 'portal' && model.places.portal ? <button type="button" onClick={enterMeadow}><kbd>E</kbd> Enter the Meadow</button>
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
      {playing && !drawerOpen && <p className="hud-touch">Tap to walk · Drag to turn · Pinch to zoom</p>}

      {playing && <Minimap player={player} model={model} expanded={mapOpen} onExpand={setMapOpen} onTravel={travelToPlace} />}

      {view === 'intro' && (
        <main className="intro">
          <h1 className="intro-title" aria-label="Blokvale">
            <img className="brand-mark" src="/blokvale-mark.webp" alt="" width={80} height={80} />
            <span aria-hidden="true">lokvale</span>
          </h1>
          <p className="intro-lead">
            <span className="intro-lead-wide">{searchPages['/'].intro}</span>
            <span className="intro-lead-short">Build and code in a 3D game.</span>
          </p>
          <button type="button" className="toy-btn yellow huge" onClick={start}
            aria-describedby={builtCount === 0 ? 'intro-hint' : undefined}>
            <span className="huge-icon"><Play size={22} fill="currentColor" /></span>
            {builtCount > 0 ? `Continue exploring · ${builtCount}/${places.length}` : 'Start exploring'}
          </button>
          {builtCount === 0 && <p className="intro-hint" id="intro-hint">First time? Build your world, one block at a time.</p>}
          <nav className="intro-alt" aria-label="Challenges, lessons and projects">
            <a href="/arena" onClick={(event) => {
              if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
              event.preventDefault()
              navigate('/arena')
            }}><Puzzle size={19} /> Play Arena</a>
            <span aria-hidden="true">·</span>
            <a href="/meadow" onClick={(event) => { event.preventDefault(); navigate('/meadow') }}><BookOpen size={19} /> Start coding lessons</a>
            <span aria-hidden="true">·</span>
            <a href="/atelier/new" onClick={(event) => { event.preventDefault(); navigate('/atelier/new') }}><Compass size={19} /> Create your own island</a>
          </nav>
          <footer className="intro-legal">
            <a href="/privacy">Privacy Policy</a>
            <a href="/terms">Terms of Service</a>
          </footer>
        </main>
      )}

      {view === 'avatar' && (
        <AvatarCreator look={look} onChange={setLook} onDone={finishAvatar} />
      )}

      {tools && tour && <tools.IslandTour tour={tour} model={model} practice={!!practice} flag={flag} walk={followTour}
        advance={advanceTour} edit={fields => updateGuide({ ...tour, fields })} snap={buildStop}
        changePaint={changeStop} next={keepBuilding} activity={runCta} leave={finishGuide} />}
      {tools && lifeTour && <tools.LifeTour tour={lifeTour} practice={!!practice} edit={fields => updateGuide({ ...lifeTour, fields })} snap={applyLife}
        next={() => {
          if (lifeTour.index + 1 === lifeSteps.length) finishGuide()
          else updateGuide({ ...lifeTour, index: lifeTour.index + 1, applied: false, fields: undefined })
        }} />}
      {tools && guide && (
        <tools.FirstGate guide={guide} practice={!!practice} explorer={look.name} nextPlace={next && placeById[next.id]}
          advance={(step) => updateGuide({ ...guide, step })}
          onSnap={() => {
            saveGate(guide.name)
            if (practice) sfx.build()
            updateGuide({ ...guide, step: 'name' })
          }}
          onName={(name) => {
            if (guide.step === 'name') saveGate(name)
            updateGuide({ ...guide, name })
          }}
          onFinish={() => {
            if (!practice) trackPlaytest('gate_named')
            keepBuilding()
          }} />
      )}

      {listOpen && (
        <dialog ref={placesDialog} className="reader" aria-label="All places" onClose={() => setListOpen(false)}>
          <div className="reader-bar">
            <button type="button" className="toy-btn small" onClick={() => placesDialog.current?.close()}><X size={15} /> Back to the island</button>
            <span className="reader-note">Blokvale · learn to code by building a world</span>
          </div>
          <PlacesList onCta={(cta) => { placesDialog.current?.close(); runCta(cta) }} />
        </dialog>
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

      {workspaceError ? (
        <div className="workspace-loading" role="alert">
          Island blocks could not load. <button type="button" className="toy-btn small" onClick={() => location.reload()}>Reload</button>
        </div>
      ) : !workspaceReady && (workspaceAction || drawerOpen) ? (
        <p className="workspace-loading" role="status">Loading island blocks…</p>
      ) : null}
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
        <p>Blokvale turns programming into play: snap colourful blocks together and watch them come alive in a 3D world. Here’s everything on the island.</p>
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
      <footer className="places-footer"><BookOpen size={14} /> © 2026 Blokvale · Made with blocks</footer>
    </div>
  )
}

