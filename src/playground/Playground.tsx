import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import * as Blockly from 'blockly/core'
import {
  ArrowLeft, ArrowRight, Award, Box, Carrot, Check, Code2, Droplets, Eraser, Flag, Gauge, Hammer, Lightbulb, Lock,
  FolderOpen, Link2, Mountain, Navigation, Play, Plus, Puzzle, Recycle, Redo2, RotateCcw, Snowflake, Sparkles, Sprout, Square, Star, TreeDeciduous, Undo2,
  UserRound, Volume2, VolumeX, WandSparkles, X, Zap, ZoomIn, ZoomOut, Apple as AppleIcon, Flower2,
} from 'lucide-react'
import { CompostBin } from '../landing/compost'
import type { CompostState } from '../landing/compost'
import { navigate } from '../router'
import { searchPath } from '../seo'
import { savePlaytestCharacterName, trackPlaytest, trackPuzzle } from '../playtest'
import { defaultLook } from '../world/Avatar'
import type { Look } from '../world/Avatar'
import AvatarCreator from '../world/AvatarCreator'
import { loadFonts } from '../world/labels'
import { isMuted, setMuted, sfx } from '../world/sfx'
import { arenaBestKey } from './arena'
import { characterLooks } from '../expeditions/islandProject'
import { bridgeWorkspace } from './bridgeChallenge'
import type { BridgeCommand, ChallengeDetails, ChallengeGuide, ChallengeWorld } from './bridgeChallenge'
import type { ArenaChallenge } from './arena'
import { codeTheme, looseBlocks, offerConditions, registerCodeBlocks, startState, toProgram, toJavaScript, toolboxFor } from './codeBlocks'
import LessonSignIn from './LessonSignIn'
import { courseRank, isLessonUnlocked, lessonKey, requiresLessonAccount } from './courseProgress'
import { countBlocks, createWorld, execute } from './interpreter'
import type { Event, Outcome, Program } from './interpreter'
import { collectibles, courses, GRID, key, lessonById, lessons, sandboxLesson, starsFor } from './levels'
import type { Cell, Course, Goals, Heading, MapDef, WorldId } from './levels'
import { createDraft, updateDraft } from './projects'
import type { Draft, GridSharedProject, ProjectMap } from './projects'
import ProjectShare from './ProjectShare'
import Scene from './Scene'
import type { Actor, Orbit } from './Scene'
import { arenaPuzzleThemes, stormlightTheme, themes } from './themes'
import '../landing/landing.css'
import './playground.css'

const coderLookKey = 'sprout.pg.look'
const challengeLookKey = 'blokvale.challenges.look'
const codeKey = (id: string) => `sprout.pg.code.${id}`
const confettiColors = ['#c5ef5a', '#ff8a5b', '#4f8ff0', '#f2b632', '#a58bff', '#fbf6e9']
const burstColors: Partial<Record<Cell, string>> = { apple: '#ff4d4d', shell: '#ffb3c7', battery: '#4fd1a5', firefly: '#fff27a', gift: '#e2554f', star: '#ffd84d' }
const arenaTileLabels: Partial<Record<Cell, string>> = {
  apple: 'Apple', tree: 'Tree', water: 'Water',
  gap: 'Gap', bridge: 'Deployed bridge', portalA: 'Violet warp pad', portalB: 'Teal warp pad',
  crystal: 'Unlit crystal', litCrystal: 'Lit crystal', flag: 'Finish flag', rock: 'Rock',
  switchA: 'Amber switch · off', switchB: 'Teal switch · off', activeSwitchA: 'Amber switch · on', activeSwitchB: 'Teal switch · on',
  gateA: 'Amber gate · closed', gateB: 'Teal gate · closed', openGateA: 'Amber gate · open', openGateB: 'Teal gate · open',
  mirrorSlash: 'Mirror angled /', mirrorBack: 'Mirror angled \\',
}

type Tool = Cell | 'start' | 'erase'
type Result = { success: boolean; title: string; message: string; stars: number; blocks: number; first: boolean; worldDone?: Course; nextCourse?: Course; solution?: Program }
type Props = { activity: 'course'; lessonId: string; lessonProgress: Record<string, number>; onLessonProgress: (stars: Record<string, number>) => void; lessonProgressError: string; registered: boolean } | { activity: 'arena'; challenge: ArenaChallenge<ChallengeWorld>; onNextChallenge?: () => void; friend?: { practice?: boolean; challengeId?: string; details?: ChallengeDetails; replay: boolean; commands: BridgeCommand[]; finish?: (program: Program) => ReactNode; backToBuilder?: () => void } }
  | { activity: 'atelier'; project: Draft } | { activity: 'shared'; project: GridSharedProject }

const toolsByWorld: Record<WorldId, { id: Tool; label: string; icon: typeof Flag }[]> = {
  meadow: [{ id: 'apple', label: 'Apple', icon: AppleIcon }, { id: 'rock', label: 'Rock', icon: Mountain }, { id: 'tree', label: 'Tree', icon: TreeDeciduous }, { id: 'water', label: 'Water', icon: Droplets }],
  beach: [{ id: 'shell', label: 'Shell', icon: Sparkles }, { id: 'spot', label: 'Plant spot', icon: Flower2 }, { id: 'tree', label: 'Palm', icon: TreeDeciduous }, { id: 'water', label: 'Water', icon: Droplets }],
  lab: [{ id: 'battery', label: 'Battery', icon: Zap }, { id: 'crate', label: 'Crate', icon: Box }, { id: 'laser', label: 'Laser', icon: Zap }, { id: 'water', label: 'Coolant', icon: Droplets }],
  night: [{ id: 'firefly', label: 'Firefly', icon: Sparkles }, { id: 'mushroom', label: 'Mushroom', icon: TreeDeciduous }, { id: 'tree', label: 'Pine', icon: TreeDeciduous }, { id: 'water', label: 'Pond', icon: Droplets }],
  farm: [{ id: 'apple', label: 'Apple', icon: AppleIcon }, { id: 'carrot', label: 'Carrot', icon: Carrot }, { id: 'rock', label: 'Rock', icon: Mountain }, { id: 'water', label: 'Water', icon: Droplets }],
  snow: [{ id: 'gift', label: 'Gift', icon: Sparkles }, { id: 'ice', label: 'Ice', icon: Snowflake }, { id: 'snowman', label: 'Snowman', icon: UserRound }, { id: 'tree', label: 'Pine', icon: TreeDeciduous }],
  space: [{ id: 'star', label: 'Star', icon: Star }, { id: 'asteroid', label: 'Asteroid', icon: Mountain }, { id: 'water', label: 'Void', icon: Droplets }, { id: 'crate', label: 'Crate', icon: Box }],
}
const commonTools: { id: Tool; label: string; icon: typeof Flag }[] = [
  { id: 'flag', label: 'Flag', icon: Flag }, { id: 'start', label: 'Start', icon: Navigation }, { id: 'erase', label: 'Erase', icon: Eraser },
]

function loadJson<T>(storage: string, fallback: T): T {
  try { return (JSON.parse(localStorage.getItem(storage) ?? 'null') as T) ?? fallback } catch { return fallback }
}

export function loadArenaLook(): Look {
  return {
    ...defaultLook,
    ...loadJson<Partial<Look>>('sprout.look', {}),
    ...loadJson<Partial<Look>>(challengeLookKey, {}),
  }
}

const sandboxGoals = (map: MapDef): Goals => {
  const values = Object.values(map.cells)
  return {
    flag: values.includes('flag'), collect: values.some((cell) => collectibles.includes(cell)),
    plant: values.includes('spot'), harvest: values.includes('carrot') ? 'all' : undefined,
  }
}

function goalText(goals: Goals) {
  const list: string[] = []
  if (goals.collect) list.push('Collect every item')
  if (goals.plant) list.push('Plant a flower on every spot')
  if (typeof goals.harvest === 'number') list.push(`Harvest exactly ${goals.harvest} carrots`)
  if (goals.harvest === 'all') list.push('Harvest every carrot')
  if (goals.flag) list.push('Finish on the flag')
  if (goals.sayCount) list.push('Say how many carrots you harvested')
  if (goals.crystals) list.push('Light every crystal')
  if (goals.gates) list.push('Open every gate')
  return list
}

export default function Playground(props: Props) {
  const isCourse = props.activity === 'course'
  const isArena = props.activity === 'arena'
  const canEdit = props.activity === 'atelier'
  const friend = isArena ? props.friend : undefined
  const friendCommands = friend?.commands
  const readOnly = props.activity === 'shared' || !!friend?.replay
  const project = 'project' in props ? props.project : null
  const projectWorkspace = project?.workspace
  const draftId = canEdit ? props.project.id : null
  const host = useRef<HTMLDivElement>(null)
  const hud = useRef<HTMLElement>(null)
  const drawer = useRef<HTMLElement>(null)
  const details = useRef<HTMLElement>(null)
  const binRef = useRef<HTMLButtonElement>(null)
  const bubbleRef = useRef<HTMLDivElement>(null)
  const workspace = useRef<Blockly.WorkspaceSvg | null>(null)
  const runToken = useRef(0)
  const openedPuzzle = useRef<string | null>(null)
  const burstId = useRef(0)
  const orbit = useRef<Orbit>({ yaw: 0, pitch: 0, zoom: 1 })
  const [fontsReady, setFontsReady] = useState(false)
  const lessonId = isCourse ? props.lessonId : lessons[0].id
  const stars = isCourse ? props.lessonProgress : {}
  const [look, setLook] = useState<Look>(() => {
    if (isArena) return loadArenaLook()
    const explorer = isCourse ? loadJson<Partial<Look> | null>('sprout.look', null) : null
    if (explorer) return { ...defaultLook, ...explorer }
    return { ...defaultLook, color: '#ff8a5b', hat: 'cap', ...loadJson<Partial<Look>>(coderLookKey, {}) }
  })
  const [creating, setCreating] = useState(false)
  const [sandbox, setSandbox] = useState<ProjectMap>(() => project?.map ?? { world: 'meadow', ...sandboxLesson.map })
  const [mode, setMode] = useState<'code' | 'build'>(() => canEdit ? 'build' : 'code')
  const [title, setTitle] = useState(project?.title ?? '')
  const [saveError, setSaveError] = useState('')
  const [shareOpen, setShareOpen] = useState(false)
  const [arenaBest, setArenaBest] = useState(() => isArena ? loadJson<number | null>(arenaBestKey(props.challenge.id), null) : null)
  const [tool, setTool] = useState<Tool>('flag')
  const [running, setRunning] = useState(false)
  const [result, setResult] = useState<Result | null>(null)
  const [speed, setSpeed] = useState(1)
  const [lessonOpen, setLessonOpen] = useState(true)
  const [hint, setHint] = useState(false)
  const [program, setProgram] = useState<Program>({ main: [], functions: {} })
  const [loose, setLoose] = useState(0)
  const [cells, setCells] = useState<Record<string, Cell>>({})
  const [variant, setVariant] = useState(0)
  const [testing, setTesting] = useState<number | null>(null)
  const [tick, setTick] = useState(0)
  const [beam, setBeam] = useState<{ x: number; y: number }[] | null>(null)
  const [inspected, setInspected] = useState<{ x: number; y: number } | null>(null)
  const [count, setCount] = useState<number | null>(null)
  const [activeId, setActiveId] = useState<string | null>(null)
  const [bursts, setBursts] = useState<{ id: number; x: number; y: number; color: string }[]>([])
  const [speaker, setSpeaker] = useState<ChallengeGuide | null>(null)
  const resumeGuide = useRef<(() => void) | null>(null)
  const closeGuide = useCallback(() => {
    resumeGuide.current?.()
    resumeGuide.current = null
    setSpeaker(null)
  }, [])
  const [bubble, setBubble] = useState<string | null>(null)
  const [compost, setCompost] = useState<CompostState>('idle')
  const [hudInset, setHudInset] = useState(104)
  const [drawerWidth, setDrawerWidth] = useState(0)
  const [detailsWidth, setDetailsWidth] = useState(0)
  const [muted, setMutedState] = useState(isMuted)
  const [confetti, setConfetti] = useState(0)
  const [codeOpen, setCodeOpen] = useState(false)
  // Keeps the latest cells reachable from the async runner without re-running it.
  const cellsRef = useRef(cells)
  cellsRef.current = cells

  const courseLesson = lessonById(lessonId)
  const isSandbox = project !== null
  const lesson = isArena ? props.challenge : isSandbox ? sandboxLesson : courseLesson
  const puzzleSource = !isArena || readOnly ? null
    : !friend ? 'arena' : friend.practice ? 'warmup' : friend.challengeId ? 'friend' : null
  const puzzleId = friend?.challengeId ?? lesson.id
  useEffect(() => {
    if (!puzzleSource) return
    const key = `${puzzleSource}:${puzzleId}`
    if (openedPuzzle.current === key) return
    openedPuzzle.current = key
    trackPuzzle(puzzleSource, puzzleId, 'opened')
  }, [puzzleSource, puzzleId])
  const course = courseLesson.course
  const firstLesson = isCourse && lesson.id === 'hello'
  const skybridge = !!friend && lesson.id === 'skybridge-rescue'
  const brokenBridge = !!friend && lesson.id === 'friend-bridge'
  const arenaTheme = isArena ? (skybridge ? stormlightTheme : arenaPuzzleThemes[props.challenge.world]) : null
  const theme = arenaTheme ?? themes[isArena ? 'meadow' : isSandbox ? sandbox.world : course.world]
  const accent = arenaTheme?.accent ?? (isSandbox ? '#f0703f' : course.color)
  const maps = useMemo(() => (isSandbox ? [sandbox] : [lesson.map, ...(lesson.variants ?? [])]), [isSandbox, sandbox, lesson])
  const map = maps[Math.min(variant, maps.length - 1)]
  const goals = isSandbox ? sandboxGoals(sandbox) : lesson.goals
  const actor = useRef<Actor>({ ...map.start, action: 'idle', stamp: 0, duration: 0.01, cheer: false, scan: 0 })
  const index = lessons.findIndex((entry) => entry.id === lesson.id)
  const blockCount = countBlocks(program)
  const usesCount = isSandbox ? sandbox.world === 'farm' : lesson.blocks.includes('set')
  const hasLasers = Object.values(maps[testing ?? variant]?.cells ?? map.cells).some((cell) => cell === 'laser' || cell === 'laserB')
  const javaScript = useMemo(() => toJavaScript(program), [program])

  const registered = isCourse && props.registered
  const unlockedCourse = (entry: Course) => isLessonUnlocked(entry.lessons[0]?.id ?? '', stars, registered)
  const totalStars = Object.values(stars).reduce((sum, value) => sum + value, 0)
  const rank = courseRank(totalStars)
  const inCourse = course.lessons.findIndex((entry) => entry.id === lesson.id)
  const building = canEdit && mode === 'build'
  const overLimit = !!lesson.limit && blockCount > lesson.limit
  const [startScale] = useState(() => {
    if (isArena && props.challenge.advanced) return 0.68
    return (isCourse || isArena) && window.innerWidth <= 360 ? 0.72 : 0.88
  })
  const projectTitle = title.trim() || 'Untitled project'
  const screenTitle = project ? projectTitle : isArena ? 'Quest Arena' : theme.name
  const saveDraft = useCallback((changes: Partial<Pick<Draft, 'title' | 'map' | 'workspace'>>) => {
    if (!draftId) return
    try { updateDraft(draftId, changes); setSaveError('') }
    catch { setSaveError('Your changes could not be saved in this browser.') }
  }, [draftId])

  useEffect(() => { loadFonts().then(() => setFontsReady(true)) }, [])
  useEffect(() => {
    if (!searchPath(location.pathname)) document.title = `Blokvale — ${screenTitle}`
  }, [screenTitle])
  useEffect(() => {
    if (!isCourse) return
    localStorage.setItem(lessonKey, lessonId)
    trackPlaytest('lesson_opened', lessonId)
  }, [isCourse, lessonId])
  useEffect(() => { setCodeOpen(isCourse && course.world === 'space') }, [isCourse, course.id])

  // Lasers keep blinking while you plan, so you can see their rhythm.
  useEffect(() => {
    if (running || !hasLasers) return
    const id = window.setInterval(() => setTick((value) => value + 1), 800)
    return () => window.clearInterval(id)
  }, [running, hasLasers])

  const stop = () => {
    closeGuide()
    runToken.current++
    setRunning(false)
    setTesting(null)
    setActiveId(null)
    setBeam(null)
    workspace.current?.highlightBlock(null)
  }

  const resetWorld = useCallback((which = map) => {
    closeGuide()
    runToken.current++
    setRunning(false)
    setCells({ ...which.cells })
    setBubble(null)
    setTick(0)
    setBeam(null)
    setCount(usesCount ? 0 : null)
    setActiveId(null)
    actor.current = { ...which.start, action: 'idle', stamp: actor.current.stamp + 1, duration: 0.01, cheer: false, scan: actor.current.scan }
    workspace.current?.highlightBlock(null)
  }, [map, usesCount, closeGuide])

  useEffect(() => { resetWorld(); setResult(null) }, [resetWorld])

  // A fresh workspace for every lesson, offering only the blocks and conditions it teaches.
  useEffect(() => {
    if (!fontsReady || !host.current) return
    registerCodeBlocks()
    offerConditions(lesson.conditions)
    const ws = Blockly.inject(host.current, {
      readOnly, toolbox: readOnly ? undefined : toolboxFor(lesson.blocks, lesson.goals.flag ? 'at_flag' : 'no_items'),
      theme: codeTheme(), renderer: 'zelos', sounds: false, trashcan: false,
      grid: { spacing: 28, length: 2, colour: '#e3d9bd', snap: true },
      zoom: { controls: false, wheel: true, startScale, maxScale: 1.6, minScale: 0.4, scaleSpeed: 1.15 },
      move: { scrollbars: true, drag: true, wheel: false },
    })
    workspace.current = ws
    const bin = binRef.current ? new CompostBin(binRef.current, setCompost) : null
    if (bin) ws.getComponentManager().addComponent({
      component: bin, weight: 1,
      capabilities: [Blockly.ComponentManager.Capability.DELETE_AREA, Blockly.ComponentManager.Capability.DRAG_TARGET],
    })
    try {
      const saved = friendCommands ? bridgeWorkspace(friendCommands) : isSandbox ? projectWorkspace : loadJson<object | null>(codeKey(lesson.id), null)
      Blockly.serialization.workspaces.load(saved ?? startState(), ws)
      if (!ws.getBlocksByType('pg_start', false).length) throw new Error('missing start')
    } catch {
      Blockly.serialization.workspaces.load(startState(), ws)
    }
    const measure = () => {
      setProgram(toProgram(ws))
      setLoose(looseBlocks(ws))
    }
    measure()
    if (!readOnly) ws.addChangeListener((event) => {
      if (event.isUiEvent) return
      measure()
      const saved = Blockly.serialization.workspaces.save(ws)
      if (isSandbox) saveDraft({ workspace: saved })
      else if (!friendCommands) localStorage.setItem(codeKey(lesson.id), JSON.stringify(saved))
    })
    const resize = new ResizeObserver(() => Blockly.svgResize(ws))
    resize.observe(host.current)
    return () => {
      runToken.current++
      resumeGuide.current?.()
      resize.disconnect()
      bin?.dispose()
      ws.dispose()
      workspace.current = null
    }
  }, [fontsReady, friendCommands, isSandbox, lesson.id, lesson.blocks, lesson.conditions, lesson.goals.flag, projectWorkspace, readOnly, saveDraft, startScale])

  useEffect(() => {
    const element = drawer.current
    if (!element) return
    const header = hud.current
    const sidePanel = isArena ? details.current : null
    const measure = () => {
      const compact = window.matchMedia('(max-width: 760px), (pointer: coarse) and (max-height: 540px)').matches
      if (header) setHudInset(header.offsetTop + header.offsetHeight + 14)
      setDrawerWidth(building || compact ? 0 : element.getBoundingClientRect().width + 16)
      setDetailsWidth(sidePanel && window.innerWidth > 1100 ? sidePanel.getBoundingClientRect().width + 16 : 0)
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    if (header) observer.observe(header)
    if (sidePanel) observer.observe(sidePanel)
    window.addEventListener('resize', measure)
    return () => { observer.disconnect(); window.removeEventListener('resize', measure) }
  }, [building, isArena, lessonOpen])

  useEffect(() => {
    if (!confetti) return
    const id = window.setTimeout(() => setConfetti(0), 3600)
    return () => window.clearTimeout(id)
  }, [confetti])

  const wait = (ms: number) => new Promise((resolve) => window.setTimeout(resolve, ms / speed))

  const succeed = (blocks: number, solution: Program) => {
    const earned = starsFor(lesson, blocks)
    actor.current = { ...actor.current, action: 'idle', stamp: actor.current.stamp + 1, cheer: true }
    sfx.achievement()
    setConfetti(Date.now())
    if (!isCourse) {
      const record = isArena && !friend && (arenaBest === null || blocks < arenaBest)
      if (record) {
        setArenaBest(blocks)
        localStorage.setItem(arenaBestKey(lesson.id), JSON.stringify(blocks))
      }
      const message = isArena
        ? `${record ? 'New personal best: ' : 'Solved in '}${blocks} blocks.`
        : canEdit ? 'Your project works!' : 'You made it through this project!'
      setResult({ success: true, title: isArena ? 'Challenge complete!' : 'You did it!', message, stars: isArena ? earned : 0, blocks, first: false, solution: friend?.finish ? solution : undefined })
      return
    }
    const first = !stars[lesson.id]
    const next = { ...stars, [lesson.id]: Math.max(stars[lesson.id] ?? 0, earned) }
    props.onLessonProgress(next)
    const wasDone = course.lessons.every((entry) => (stars[entry.id] ?? 0) > 0)
    const nowDone = course.lessons.every((entry) => (next[entry.id] ?? 0) > 0)
    const courseIndex = courses.indexOf(course)
    const nextCourse = courses[courseIndex + 1]
    const tip = earned === 3 ? `Perfect — you used ${blocks} block${blocks === 1 ? '' : 's'}.`
      : `Solved with ${blocks} blocks. Can you do it in ${lesson.par} for 3 stars?`
    setResult({
      success: true, title: maps.length > 1 ? 'Works on every map!' : 'You did it!', message: tip, stars: earned, blocks, first,
      worldDone: nowDone && !wasDone ? course : undefined, nextCourse,
    })
  }

  const fail = (message: string, blocks: number) => {
    sfx.fail()
    setResult({ success: false, title: 'Not quite…', message, stars: 0, blocks, first: false })
  }

  const run = async () => {
    const ws = workspace.current
    if (!ws || running) return
    if ((isCourse || isArena) && window.matchMedia('(max-width: 760px), (pointer: coarse) and (max-height: 540px)').matches) {
      setLessonOpen(false)
      setCodeOpen(false)
    }
    sfx.click()
    setResult(null)
    const current = toProgram(ws)
    const blocks = countBlocks(current)
    if (!current.main.length) {
      setResult({ success: false, title: 'Nothing to run yet', message: 'Drag blocks from the left and snap them under “on ▶ Run”.', stars: 0, blocks: 0, first: false })
      return
    }
    if (lesson.limit && blocks > lesson.limit) {
      setResult({ success: false, title: 'Too many blocks', message: `Use at most ${lesson.limit} blocks. Your program uses ${blocks}.`, stars: 0, blocks, first: false })
      return
    }
    const token = ++runToken.current
    if (isCourse) trackPlaytest('lesson_run', lesson.id)
    if (puzzleSource) trackPuzzle(puzzleSource, puzzleId, 'run', blocks)
    setRunning(true)
    for (let m = 0; m < maps.length; m++) {
      const testMap = maps[m]
      setTesting(m)
      setCells({ ...testMap.cells })
      setTick(0)
      setBeam(null)
      setCount(usesCount ? 0 : null)
      actor.current = { ...testMap.start, action: 'idle', stamp: actor.current.stamp + 1, duration: 0.01, cheer: false, scan: actor.current.scan }
      await wait(maps.length > 1 ? 450 : 250)
      if (runToken.current !== token) return
      const outcome = await play(current, testMap, token)
      if (runToken.current !== token) return
      if (!outcome.success) {
        ws.highlightBlock(null)
        setActiveId(null)
        setRunning(false)
        setTesting(null)
        const oneMove = firstLesson && blocks === 1 && current.main[0]?.op === 'move' && actor.current.y === testMap.start.y - 1
        const message = oneMove ? 'You moved one square. How many more to reach the flag?' : outcome.message
        fail(maps.length > 1 ? `Map ${m + 1} of ${maps.length}: ${message}` : message, blocks)
        return
      }
      if (m < maps.length - 1) { sfx.achievement(); await wait(700) }
    }
    ws.highlightBlock(null)
    setActiveId(null)
    setRunning(false)
    setTesting(null)
    if (isCourse) trackPlaytest('lesson_solved', lesson.id)
    if (puzzleSource) trackPuzzle(puzzleSource, puzzleId, 'solved', blocks)
    succeed(blocks, current)
  }

  const play = async (current: Program, testMap: MapDef, token: number): Promise<Outcome> => {
    const ws = workspace.current!
    const guides = new Set(friend?.details?.guides)
    const steps = execute(current, createWorld(testMap), goals, lesson.finishProgram)
    let failure = ''
    for (;;) {
      if (runToken.current !== token) return { success: false, message: '' }
      const next = steps.next()
      if (next.done) return next.value.success ? next.value : { success: false, message: failure || next.value.message }
      const event: Event = next.value
      if ('id' in event) { ws.highlightBlock(event.id); setActiveId(event.id) }
      const duration = 0.42 / speed
      const a = actor.current
      switch (event.type) {
        case 'move':
        case 'jump':
        case 'slide':
          setTick(event.tick)
          actor.current = {
            ...a, x: event.x, y: event.y, action: event.type, stamp: a.stamp + 1,
            duration: event.type === 'jump' ? duration * 1.5 : event.type === 'slide' ? duration * 0.6 : duration,
          }
          if (event.type === 'jump') sfx.jump(); else sfx.step()
          await wait(event.type === 'jump' ? 640 : event.type === 'slide' ? 260 : 440)
          break
        case 'bridge':
          setTick(event.tick)
          setCells((list) => ({ ...list, [key(event.x, event.y)]: 'bridge' }))
          sfx.build()
          await wait(380)
          break
        case 'warp': {
          setTick(event.tick)
          const color = cellsRef.current[key(a.x, a.y)] === 'portalB' ? '#9bf3df' : '#bda3ff'
          const origin = { id: ++burstId.current, x: a.x, y: a.y, color }
          const destination = { id: ++burstId.current, x: event.x, y: event.y, color }
          setBursts((list) => [...list.slice(-4), origin, destination])
          actor.current = { ...a, x: event.x, y: event.y, action: 'idle', stamp: a.stamp + 1, duration, cheer: false }
          sfx.portal()
          await wait(520)
          break
        }
        case 'beam':
          setTick(event.tick)
          setBeam(event.path)
          if (event.lit) {
            setCells((list) => ({ ...list, [key(event.x, event.y)]: 'litCrystal' }))
            sfx.collect()
          } else sfx.click()
          await wait(500)
          if (runToken.current === token) setBeam(null)
          break
        case 'tiles':
          setTick(event.tick)
          setCells((list) => ({ ...list, ...event.changes }))
          sfx.build()
          await wait(380)
          break
        case 'turn':
          setTick(event.tick)
          actor.current = { ...a, heading: event.heading, action: 'turn', stamp: a.stamp + 1, duration: duration * 0.8 }
          sfx.turn()
          await wait(360)
          break
        case 'wait':
          setTick(event.tick)
          actor.current = { ...a, action: 'wait', stamp: a.stamp + 1, duration }
          await wait(440)
          break
        case 'collect': {
          sfx.collect()
          const cell = cellsRef.current[key(event.x, event.y)]
          setCells((list) => { const copy = { ...list }; delete copy[key(event.x, event.y)]; return copy })
          setBursts((list) => [...list.slice(-4), { id: ++burstId.current, x: event.x, y: event.y, color: burstColors[cell] ?? '#c5ef5a' }])
          break
        }
        case 'plant':
          sfx.build()
          setCells((list) => ({ ...list, [key(event.x, event.y)]: 'flower' }))
          await wait(380)
          break
        case 'harvest':
          sfx.collect()
          setCells((list) => { const copy = { ...list }; delete copy[key(event.x, event.y)]; return copy })
          setBursts((list) => [...list.slice(-4), { id: ++burstId.current, x: event.x, y: event.y, color: '#ff8a2a' }])
          await wait(380)
          break
        case 'count':
          setCount(event.value)
          await wait(260)
          break
        case 'say':
          setBubble(event.text || '…')
          await wait(1200)
          setBubble(null)
          break
        case 'check':
          actor.current = { ...a, scan: a.scan + 1 }
          await wait(180)
          break
        case 'bonk':
          actor.current = { ...a, action: 'bump', stamp: a.stamp + 1, duration: duration * 1.1 }
          sfx.bump()
          await wait(480)
          break
        case 'bump':
          actor.current = { ...a, action: 'bump', stamp: a.stamp + 1, duration: duration * 1.2 }
          sfx.bump()
          failure = brokenBridge && event.obstacle === 'gap'
            ? 'The explorer stopped at the gap. What needs to happen before stepping onto that tile?'
            : event.message
          await wait(600)
          break
        case 'error':
          failure = event.message
          break
      }
      if (guides.size && runToken.current === token &&
          (event.type === 'move' || event.type === 'jump' || event.type === 'slide' || event.type === 'warp')) {
        for (const guide of guides) {
          if (guide.x !== event.x || guide.y !== event.y) continue
          guides.delete(guide)
          await new Promise<void>(resolve => {
            resumeGuide.current = resolve
            setSpeaker(guide)
          })
          break
        }
      }
    }
  }

  const openLesson = (id: string) => {
    if (!isLessonUnlocked(id, stars, registered)) return
    sfx.click()
    stop()
    navigate(`/meadow/lessons/${id}`)
  }

  const nextLesson = index >= 0 ? lessons[index + 1] : undefined
  const nextNeedsAccount = isCourse && nextLesson && requiresLessonAccount(nextLesson.id, registered)

  const editCell = (x: number, y: number) => {
    const cellKey = key(x, y)
    const next: ProjectMap = { ...sandbox, start: { ...sandbox.start }, cells: { ...sandbox.cells } }
    const isStart = next.start.x === x && next.start.y === y
    if (tool === 'start') {
      if (isStart) next.start.heading = ((next.start.heading + 1) % 4) as Heading
      else { next.start = { x, y, heading: next.start.heading }; delete next.cells[cellKey] }
    } else if (tool === 'erase') delete next.cells[cellKey]
    else {
      if (isStart) return
      if (tool === 'flag') for (const [k, cell] of Object.entries(next.cells)) if (cell === 'flag') delete next.cells[k]
      if (next.cells[cellKey] === tool) delete next.cells[cellKey]
      else next.cells[cellKey] = tool
    }
    sfx.build()
    setSandbox(next)
    saveDraft({ map: next })
  }

  const pickWorld = (world: WorldId) => {
    sfx.click()
    const next = { ...sandbox, world }
    setSandbox(next)
    saveDraft({ map: next })
    setTool('flag')
  }

  const finishCreating = () => {
    localStorage.setItem(isArena ? challengeLookKey : coderLookKey, JSON.stringify(look))
    savePlaytestCharacterName(look.name)
    setCreating(false)
  }

  const goalItems = skybridge ? ['Reach the beacon'] : goalText(goals)
  const blockLimitGoal = lesson.limit ? `Use at most ${lesson.limit} blocks` : null
  if (blockLimitGoal) goalItems.push(blockLimitGoal)
  const inspectedName = inspected && (arenaTileLabels[cells[key(inspected.x, inspected.y)]] ?? 'Walkway')

  const remix = () => {
    if (!project) return
    try { navigate(`/atelier/${createDraft(project).id}`) }
    catch { setSaveError('This browser could not save the remix.') }
  }

  return (
    <div className={`lp-app pg-app world-${theme.id}${isCourse || isArena ? ' pg-activity' : ''}${building ? ' building' : ''}`}
      style={{ '--hud-inset': hudInset + 'px', '--drawer': `${drawerWidth}px`, '--course': accent } as CSSProperties}>
      <div className="lp-stage" style={{ background: theme.sky }}>
        {fontsReady && (
          <Scene guides={friend?.details?.guides} theme={theme} cells={cells} actor={actor} look={look} orbit={orbit} touchControls={isCourse || isArena} drawerWidth={drawerWidth} detailsWidth={detailsWidth} building={building}
            start={map.start} stormlight={skybridge} flagGlow={result?.success ?? false} bursts={bursts} beam={beam} bubble={bubbleRef} tick={tick} onCell={editCell}
            size={(maps[testing ?? variant] ?? map).size ?? GRID} inspect={isArena ? (x, y) => { setInspected({ x, y }); setLessonOpen(true) } : undefined} />
        )}
      </div>

      {(isCourse || isArena) && <p className="pg-touch-camera"><RotateCcw size={15} aria-hidden="true" /> Drag to rotate · Pinch to zoom</p>}
      {isArena && inspectedName && <p className="pg-touch-inspect" role="status">{inspectedName}</p>}
      {speaker && <section className="pg-result friend-dialogue" role="dialog" aria-labelledby="friend-speaker" aria-describedby="friend-message">
        <h2 id="friend-speaker">{characterLooks[speaker.character].name}</h2>
        <p id="friend-message">{speaker.message}</p>
        <button type="button" className="toy-btn small lime" autoFocus onClick={closeGuide}>Continue</button>
      </section>}
      <div ref={bubbleRef} className={`pg-bubble${bubble ? ' on' : ''}`} aria-live="polite"><span>{bubble}</span></div>

      <header ref={hud} className="hud-top">
        <div className="hud-left">
          <a className="toy-btn brand-pill" href="/" onClick={(event) => { event.preventDefault(); navigate('/') }} title="Back to the island">
            <span className="brand-dot"><Sprout size={16} strokeWidth={2.6} /></span>Blokvale<b>.</b>
          </a>
          {isCourse && <button type="button" className="toy-btn yellow" onClick={() => { sfx.click(); stop(); navigate('/meadow') }}><ArrowLeft size={16} /> Back to Meadow</button>}
          {isArena && <button type="button" className="toy-btn yellow" onClick={() => {
            if (friend?.backToBuilder) friend.backToBuilder()
            else navigate(friend && !friend.practice ? '/arena/friends' : '/arena')
          }}><ArrowLeft size={16} /> {friend?.backToBuilder ? 'Back to builder' : 'Challenges'}</button>}
          {canEdit && <button type="button" className="toy-btn yellow" onClick={() => navigate('/atelier')}><FolderOpen size={16} /> My Projects</button>}
          {props.activity === 'shared' && <button type="button" className="toy-btn yellow" onClick={() => navigate('/showcase')}><ArrowLeft size={16} /> Showcase</button>}
        </div>
        <div className="quest pg-quest">
          <div className="quest-level" style={{ background: accent }}>
            <span className="pg-world-emoji">{isArena ? '🏁' : isSandbox ? '🛠️' : course.emoji}</span>
            <small>{isSandbox ? (readOnly ? 'PLAY' : 'MAKE') : isArena ? 'QUEST' : `${inCourse + 1}/${course.lessons.length}`}</small>
          </div>
          <div className="quest-body">
            <p className="quest-title">{isSandbox ? projectTitle : `${theme.name} · ${lesson.title}`}</p>
            <p className="quest-hint">{goalItems.length > 0 ? goalItems.join(' · ') : `${theme.name} · ${readOnly ? 'Shared project' : 'Build and code'}`}</p>
            {isCourse && <div className="pg-stars" aria-label={`${stars[lesson.id] ?? 0} of 3 stars`}>
              {[1, 2, 3].map((n) => <Star key={n} size={16} className={(stars[lesson.id] ?? 0) >= n ? 'on' : ''} />)}
              <span>{rank} · {totalStars} ★</span>
            </div>}
            {isArena && arenaBest !== null && <p className="quest-hint">Best: {arenaBest} blocks</p>}
          </div>
        </div>
        <div className="hud-right">
          {canEdit && (
            <div className="pg-modes" role="group" aria-label="Mode">
              <button type="button" className={mode === 'build' ? 'on' : ''} onClick={() => { stop(); resetWorld(); setMode('build') }}><Hammer size={15} /> Build</button>
              <button type="button" className={mode === 'code' ? 'on' : ''} onClick={() => setMode('code')}><Code2 size={15} /> Code</button>
            </div>
          )}
          {canEdit && <button type="button" className="toy-btn lime" onClick={() => setShareOpen(true)} disabled={running}><Link2 size={16} /> Share</button>}
          {props.activity === 'shared' && <button type="button" className="toy-btn lime" onClick={remix}><Plus size={16} /> Remix</button>}
          {!isCourse && <button type="button" className="toy-btn icon" onClick={() => setCreating(true)} aria-label={isArena ? 'Edit your explorer' : 'Edit your coder'} title={isArena ? 'Edit your explorer' : 'Edit your coder'}><UserRound size={17} /></button>}
          <button type="button" className="toy-btn icon" onClick={() => { setMuted(!muted); setMutedState(!muted) }} aria-label={muted ? 'Sound on' : 'Sound off'}>
            {muted ? <VolumeX size={17} /> : <Volume2 size={17} />}
          </button>
        </div>
      </header>

      <section ref={drawer} className="lp-drawer pg-drawer" aria-label="Code" aria-hidden={building} inert={building}>
        <div className="drawer-head">
          <span className="drawer-title"><Puzzle size={17} /> {readOnly ? 'Project program' : 'Your program'}</span>
          <span className={`pg-count${overLimit ? ' over' : ''}`}>{blockCount}{lesson.limit ? ` / ${lesson.limit}` : ''} blocks</span>
          <button type="button" className={`toy-btn small pg-code-toggle${codeOpen ? ' pressed' : ''}`} onClick={() => setCodeOpen((open) => !open)} title="See your program as JavaScript" aria-pressed={codeOpen}>
            <Code2 size={14} /> JavaScript
          </button>
        </div>
        <div className="lp-blockly-wrap">
          <div ref={host} className="lp-blockly pg-blockly" />
          {loose > 0 && !running && <p className="pg-loose">Loose blocks don’t run. Snap them under a start, event or “define” block.</p>}
          <div className="lp-dock" role="toolbar" aria-label="Editor tools">
            {!readOnly && <><button type="button" title="Undo" aria-label="Undo" onClick={() => workspace.current?.undo(false)}><Undo2 size={16} /></button>
              <button type="button" title="Redo" aria-label="Redo" onClick={() => workspace.current?.undo(true)}><Redo2 size={16} /></button><i /></>}
            <button type="button" title="Zoom out" aria-label="Zoom out" onClick={() => workspace.current?.zoomCenter(-1)}><ZoomOut size={16} /></button>
            <button type="button" title="Zoom in" aria-label="Zoom in" onClick={() => workspace.current?.zoomCenter(1)}><ZoomIn size={16} /></button>
            {!readOnly && <button type="button" title="Tidy up" aria-label="Tidy up" onClick={() => workspace.current?.cleanUp()}><WandSparkles size={16} /></button>}
          </div>
          {!readOnly && <button ref={binRef} type="button" className={`lp-compost ${compost}`} tabIndex={-1} title="Drop blocks here to remove them" aria-label="Compost bin">
            <Recycle size={19} /><span>{compost === 'hover' ? 'Drop to compost' : compost === 'munch' ? 'Composted!' : 'Compost'}</span>
          </button>}
          {running && <div className="lp-watch-veil" />}
        </div>
      </section>

      {codeOpen && !building && (
        <section className="pg-code" aria-label="Your program in JavaScript">
          <header><Code2 size={15} aria-hidden="true" /> <strong>main.js</strong>
            <button type="button" className="pg-code-close" aria-label="Close JavaScript preview" onClick={() => setCodeOpen(false)}><X size={14} /></button>
          </header>
          <pre>{javaScript.map((line, i) => (
            <code key={i} className={`${line.kind ?? ''}${line.id && line.id === activeId ? ' active' : ''}`}><i>{i + 1}</i>{line.text || ' '}</code>
          ))}</pre>
        </section>
      )}

      {lessonOpen ? (
        <aside ref={details} className="pg-lesson" id="pg-activity-details" aria-label={isSandbox ? 'Project details' : isArena ? 'Challenge details' : 'Lesson'}>
          <button type="button" className="card-close" aria-label="Hide details" onClick={() => setLessonOpen(false)}><X size={16} /></button>
          <p className="card-eyebrow">{isSandbox ? (readOnly ? 'Shared project' : 'Atelier') : `${isArena ? theme.name : `${course.emoji} ${course.learn}`} · ${lesson.concept}`}</p>
          {canEdit ? (
            <label className="project-name">Project name
              <input value={title} maxLength={60} onChange={(event) => setTitle(event.target.value)}
                onKeyDown={(event) => { if (event.key === 'Enter') event.currentTarget.blur() }} onBlur={(event) => {
                  const name = event.currentTarget.value.trim() || 'Untitled project'
                  setTitle(name)
                  saveDraft({ title: name })
                }} />
            </label>
          ) : <h2>{isSandbox ? projectTitle : lesson.title}</h2>}
          {friend?.replay && <p className="card-body">Press Run to replay the solution.</p>}
          {(!readOnly || friend?.replay) && lesson.intro.map((line, index) => (
            <p key={index} className={firstLesson ? 'card-body pg-wide-copy' : friend ? 'card-body friend-intro' : 'card-body'}>{line}</p>
          ))}
          {firstLesson && <>
            <p className="pg-short-copy">Add three moves, then tap Run.</p>
            <p className="card-body pg-keyboard-hint">Using a keyboard? On the toolbox block, press <kbd>Enter</kbd>, <kbd>↑</kbd>, then <kbd>Enter</kbd> to snap it in. You can also press <kbd>Enter</kbd> on <strong>Add move forward</strong> each time you want another block.</p>
            <button type="button" className="toy-btn small" disabled={!fontsReady} onClick={() => {
              const ws = workspace.current
              const start = ws?.getBlocksByType('pg_start', false)[0]
              let connection = start?.getInput('DO')?.connection
              while (connection?.targetBlock()) connection = connection.targetBlock()?.nextConnection
              if (!ws || !connection) return
              const group = Blockly.Events.getGroup()
              Blockly.Events.setGroup(true)
              try {
                const block = ws.newBlock('pg_move')
                block.initSvg()
                block.render()
                connection.connect(block.previousConnection!)
              } finally {
                Blockly.Events.setGroup(group)
              }
            }}>Add move forward</button>
          </>}
          <ul className="pg-goals">{goalItems.map((goal) => {
            const complete = goal === blockLimitGoal ? blockCount > 0 && !overLimit : !!result?.success
            return <li key={goal}>
              <span className={`pg-goal-marker${complete ? ' complete' : ''}`} role="img" aria-label={complete ? 'Complete' : 'Incomplete'}>
                {complete && <Check size={13} strokeWidth={3} aria-hidden="true" />}
              </span>
              {goal}
            </li>
          })}</ul>
          {isArena && <p className="pg-inspect" aria-live="polite">{inspectedName || 'Select a tile to inspect it.'}</p>}
          {brokenBridge && !readOnly && <button type="button" className="toy-btn small" disabled={running || !fontsReady}
            onClick={() => {
              const ws = workspace.current
              if (!ws) return
              stop()
              resetWorld()
              setResult(null)
              setHint(false)
              Blockly.serialization.workspaces.load(bridgeWorkspace(friend.commands), ws)
            }}>Restore starter blocks</button>}
          {maps.length > 1 && (
            <div className="pg-variants" role="group" aria-label="Test maps">
              <span>Test maps</span>
              {maps.map((_, i) => (
                <button key={i} type="button" className={(testing ?? variant) === i ? 'on' : ''} disabled={running}
                  onClick={() => { setVariant(i); setResult(null); setInspected(null) }}>{i + 1}</button>
              ))}
            </div>
          )}
          {canEdit && (
            <div className="pg-worlds" role="group" aria-label="World">
              {courses.map((entry) => {
                const open = unlockedCourse(entry)
                return (
                  <button key={entry.id} type="button" className={sandbox.world === entry.world ? 'on' : ''} disabled={!open}
                    title={open ? themes[entry.world].name : 'Unlock this world in the courses'} onClick={() => pickWorld(entry.world)}>
                    {open ? entry.emoji : <Lock size={12} />}
                  </button>
                )
              })}
            </div>
          )}
          {!isSandbox && (hint ? <p className="pg-hint"><Lightbulb size={15} /> {lesson.hint}</p>
            : <button type="button" className="toy-btn small" onClick={() => setHint(true)}><Lightbulb size={14} /> Show a hint</button>)}
        </aside>
      ) : null}
      <button type="button" className={'toy-btn pg-lesson-toggle' + (lessonOpen ? ' lime pg-show-blocks' : '')}
        aria-expanded={lessonOpen} aria-controls={lessonOpen ? 'pg-activity-details' : undefined}
        onClick={() => {
          setCodeOpen(false)
          setLessonOpen(!lessonOpen)
        }}>
        {lessonOpen ? <><Puzzle size={16} /> {readOnly ? 'View code' : 'Open blocks'}</>
          : <><Lightbulb size={16} /> {isCourse ? 'Lesson' : 'Details'}</>}
      </button>

      {testing !== null && maps.length > 1 && (
        <div className="pg-testing" aria-live="polite">Testing map {testing + 1} of {maps.length}</div>
      )}

      {count !== null && (
        <div className="pg-variable" aria-live="polite"><span>count</span><b key={count}>{count}</b></div>
      )}

      {building ? (
        <div className="pg-tools" role="toolbar" aria-label="Build tools">
          {[...toolsByWorld[sandbox.world], ...commonTools].map(({ id, label, icon: Icon }) => (
            <button key={id} type="button" className={tool === id ? 'on' : ''} onClick={() => { sfx.click(); setTool(id) }}><Icon size={18} /><span>{label}</span></button>
          ))}
          <p>Click a tile to place · click the start again to turn it</p>
        </div>
      ) : (
        <div className={isCourse || isArena ? 'pg-controls pg-controls-with-hint' : 'pg-controls'}>
          <button type="button" className="toy-btn icon" onClick={() => { stop(); resetWorld(); setResult(null) }} aria-label="Reset" title="Reset"><RotateCcw size={18} /></button>
          {running ? (
            <button type="button" className="toy-btn huge pg-run stop" onClick={stop}><span className="huge-icon"><Square size={18} fill="currentColor" /></span>Stop</button>
          ) : (
            <button type="button" className="toy-btn huge lime pg-run" onClick={run} disabled={overLimit}><span className="huge-icon"><Play size={20} fill="currentColor" /></span>Run</button>
          )}
          <button type="button" className="toy-btn pg-speed" onClick={() => setSpeed(speed === 1 ? 2 : speed === 2 ? 0.5 : 1)} title="Speed">
            <Gauge size={16} /> {speed === 0.5 ? '½×' : `${speed}×`}
          </button>
          {(isCourse || isArena) && <p className="pg-camera-hint">
            <RotateCcw size={18} aria-hidden="true" />
            <span><strong>Rotate the camera</strong> · Right-click and drag · Scroll to zoom</span>
          </p>}
        </div>
      )}

      {result && !running && (result.worldDone ? (
        <div className="pg-result win world" role="dialog" aria-label="World complete">
          <p className="intro-sticker">● World complete</p>
          <div className="pg-world-badge" style={{ '--c': result.worldDone.color } as CSSProperties}>{result.worldDone.emoji}</div>
          <h2>{themes[result.worldDone.world].name} conquered!</h2>
          <p>You’ve mastered <b>{result.worldDone.learn}</b>. That’s a real programming skill — the same idea professional coders use every day.</p>
          {result.nextCourse && (
            <div className="pg-next-world" style={{ '--c': result.nextCourse.color, background: themes[result.nextCourse.world].sky } as CSSProperties}>
              <span>{result.nextCourse.emoji}</span>
              <div><small>New world unlocked</small><strong>{themes[result.nextCourse.world].name}</strong><em>{themes[result.nextCourse.world].tagline}</em></div>
            </div>
          )}
          <div className="card-ctas">
            <button type="button" className="toy-btn small" onClick={() => { resetWorld(); setResult(null) }}><RotateCcw size={14} /> Stay here</button>
            {result.nextCourse && (
              <button type="button" className="toy-btn lime small" onClick={() => openLesson(result.nextCourse!.lessons[0].id)}>Travel to {themes[result.nextCourse.world].name} <ArrowRight size={14} /></button>
            )}
          </div>
        </div>
      ) : (
        <div className={`pg-result ${result.success ? 'win' : 'lose'}`} role="dialog" aria-label={result.title}>
          {result.success && !isSandbox && (
            <div className="pg-result-stars">
              {[1, 2, 3].map((n) => <Star key={n} size={40} className={result.stars >= n ? 'on' : ''} style={{ animationDelay: `${n * 0.15}s` }} />)}
            </div>
          )}
          <h2>{result.title}</h2>
          <p>{result.message}</p>
          {result.solution && friend?.finish?.(result.solution)}
          {result.success && result.first && !isSandbox && <p className="pg-xp"><Award size={15} /> Lesson complete · +{result.stars * 10} XP</p>}
          {result.success && nextNeedsAccount && (
            <p className="pg-teaser">You finished the first two lessons! Sign in to keep your stars and start <b>{nextLesson.title}</b>.</p>
          )}
          {result.success && nextLesson && !isSandbox && !nextNeedsAccount && nextLesson.course.id === course.id && (
            <p className="pg-teaser">Up next: <b>{nextLesson.title}</b> — {nextLesson.concept.toLowerCase()}</p>
          )}
          <div className="card-ctas">
            {result.success ? (
              <>
                <button type="button" className="toy-btn small" onClick={() => { resetWorld(); setResult(null) }}><RotateCcw size={14} /> Play again</button>
                {nextNeedsAccount && <LessonSignIn primary />}
                {nextLesson && !isSandbox && !nextNeedsAccount && (
                  <button type="button" className="toy-btn lime small" onClick={() => openLesson(nextLesson.id)}>Next: {nextLesson.title} <ArrowRight size={14} /></button>
                )}
                {canEdit && <button type="button" className="toy-btn lime small" onClick={() => { resetWorld(); setResult(null); setMode('build') }}><Hammer size={14} /> Build more</button>}
                {isArena && props.onNextChallenge && (
                  <button type="button" className="toy-btn lime small" onClick={props.onNextChallenge}>Next challenge <ArrowRight size={14} /></button>
                )}
                {isArena && !props.onNextChallenge && !friend?.backToBuilder && <button type="button" className="toy-btn lime small" onClick={() => navigate(friend && !friend.practice ? '/arena/friends' : '/arena')}>More challenges <ArrowRight size={14} /></button>}
              </>
            ) : (
              <>
                <button type="button" className="toy-btn lime small" onClick={() => { resetWorld(); setResult(null) }}><RotateCcw size={14} /> Try again</button>
                {!hint && !isSandbox && <button type="button" className="toy-btn small" onClick={() => { setHint(true); setLessonOpen(true); setResult(null) }}><Lightbulb size={14} /> Hint</button>}
              </>
            )}
          </div>
        </div>
      ))}

      {creating && (
        <AvatarCreator look={look} onChange={setLook} onDone={finishCreating} eyebrow="Welcome to the Playground" title={isArena ? 'Edit your explorer' : 'Make your coder'} />
      )}

      {isCourse && props.lessonProgressError && <p className="project-save-error" role="status">{props.lessonProgressError}</p>}
      {saveError && <p className="project-save-error" role="alert">{saveError}</p>}
      {shareOpen && <ProjectShare onClose={() => setShareOpen(false)} snapshot={() => {
        const ws = workspace.current
        if (!ws || !toProgram(ws).main.length) throw new Error('Add a program under the Run block before sharing.')
        return { version: 1, title: projectTitle, map: sandbox, workspace: Blockly.serialization.workspaces.save(ws) }
      }} />}

      {confetti > 0 && (
        <div key={confetti} className="confetti" aria-hidden="true">
          {Array.from({ length: 60 }, (_, i) => (
            <i key={i} style={{
              '--x': `${(Math.random() - 0.5) * 120}vw`, '--r': `${Math.random() * 900 - 450}deg`, '--d': `${Math.random() * 0.5}s`,
              '--c': confettiColors[i % confettiColors.length], left: `${50 + (Math.random() - 0.5) * 30}%`,
            } as CSSProperties} />
          ))}
        </div>
      )}
    </div>
  )
}
