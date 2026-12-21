import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import * as Blockly from 'blockly/core'
import {
  ArrowLeft, ArrowRight, Award, BookOpen, Box, Carrot, Check, Code2, Droplets, Eraser, Flag, Gauge, Hammer, Lightbulb, Lock,
  Mountain, Navigation, Play, Puzzle, Recycle, Redo2, RotateCcw, Snowflake, Sparkles, Sprout, Square, Star, TreeDeciduous, Undo2,
  UserRound, Volume2, VolumeX, WandSparkles, X, Zap, ZoomIn, ZoomOut, Apple as AppleIcon, Flower2,
} from 'lucide-react'
import { CompostBin } from '../landing/compost'
import type { CompostState } from '../landing/compost'
import { navigate } from '../router'
import { defaultLook } from '../world/Avatar'
import type { Look } from '../world/Avatar'
import AvatarCreator from '../world/AvatarCreator'
import { loadFonts } from '../world/labels'
import { isMuted, setMuted, sfx } from '../world/sfx'
import { codeTheme, looseBlocks, offerConditions, registerCodeBlocks, startState, toProgram, toPython, toolboxFor } from './codeBlocks'
import CourseMap from './CourseMap'
import { countBlocks, createWorld, execute } from './interpreter'
import type { Event, Outcome, Program } from './interpreter'
import { collectibles, courseOf, courses, key, lessonById, lessons, SANDBOX, starsFor } from './levels'
import type { Cell, Course, Goals, Heading, MapDef, WorldId } from './levels'
import Scene from './Scene'
import type { Actor, Orbit } from './Scene'
import { themes } from './themes'
import '../landing/landing.css'
import './playground.css'

const lookKey = 'sprout.pg.look'
const lessonKey = 'sprout.pg.lesson'
const starsKey = 'sprout.pg.stars'
const sandboxKey = 'sprout.pg.sandbox.v2'
const codeKey = (id: string) => `sprout.pg.code.${id}`
const ranks = ['Seedling', 'Sprout', 'Coder', 'Builder', 'Inventor', 'Wizard', 'Legend']
const confettiColors = ['#c5ef5a', '#ff8a5b', '#4f8ff0', '#f2b632', '#a58bff', '#fbf6e9']
const burstColors: Partial<Record<Cell, string>> = { apple: '#ff4d4d', shell: '#ffb3c7', battery: '#4fd1a5', firefly: '#fff27a', gift: '#e2554f', star: '#ffd84d' }

type Tool = Cell | 'start' | 'erase'
type Sandbox = MapDef & { world: WorldId }
type Result = { success: boolean; title: string; message: string; stars: number; blocks: number; first: boolean; worldDone?: Course; nextCourse?: Course }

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
  return list
}

export default function Playground() {
  const host = useRef<HTMLDivElement>(null)
  const drawer = useRef<HTMLElement>(null)
  const binRef = useRef<HTMLButtonElement>(null)
  const bubbleRef = useRef<HTMLDivElement>(null)
  const workspace = useRef<Blockly.WorkspaceSvg | null>(null)
  const runToken = useRef(0)
  const burstId = useRef(0)
  const orbit = useRef<Orbit>({ yaw: 0, pitch: 0, zoom: 1 })
  const [fontsReady, setFontsReady] = useState(false)
  const [lessonId, setLessonId] = useState(() => lessonById(localStorage.getItem(lessonKey) ?? 'hello').id)
  const [stars, setStars] = useState<Record<string, number>>(() => loadJson(starsKey, {}))
  const [look, setLook] = useState<Look>(() => ({ ...defaultLook, color: '#ff8a5b', hat: 'cap', ...loadJson<Partial<Look>>(lookKey, {}) }))
  const [creating, setCreating] = useState(() => !localStorage.getItem(lookKey))
  const [coursesOpen, setCoursesOpen] = useState(false)
  const [mapCourse, setMapCourse] = useState(() => courseOf(lessonId).id)
  const [sandbox, setSandbox] = useState<Sandbox>(() => loadJson(sandboxKey, { world: 'meadow', ...lessonById(SANDBOX).map }))
  const [mode, setMode] = useState<'code' | 'build'>('code')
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
  const [count, setCount] = useState<number | null>(null)
  const [activeId, setActiveId] = useState<string | null>(null)
  const [bursts, setBursts] = useState<{ id: number; x: number; y: number; color: string }[]>([])
  const [bubble, setBubble] = useState<string | null>(null)
  const [compost, setCompost] = useState<CompostState>('idle')
  const [drawerWidth, setDrawerWidth] = useState(0)
  const [muted, setMutedState] = useState(isMuted)
  const [confetti, setConfetti] = useState(0)
  const [pythonOpen, setPythonOpen] = useState(false)
  // Keeps the latest cells reachable from the async runner without re-running it.
  const cellsRef = useRef(cells)
  cellsRef.current = cells

  const lesson = lessonById(lessonId)
  const course = lesson.course
  const isSandbox = lesson.id === SANDBOX
  const theme = themes[isSandbox ? sandbox.world : course.world]
  const maps = useMemo(() => (isSandbox ? [sandbox] : [lesson.map, ...(lesson.variants ?? [])]), [isSandbox, sandbox, lesson])
  const map = maps[Math.min(variant, maps.length - 1)]
  const goals = isSandbox ? sandboxGoals(sandbox) : lesson.goals
  const actor = useRef<Actor>({ ...map.start, action: 'idle', stamp: 0, duration: 0.01, cheer: false, scan: 0 })
  const index = lessons.findIndex((entry) => entry.id === lesson.id)
  const blockCount = countBlocks(program)
  const usesCount = lesson.blocks.includes('set')
  const hasLasers = Object.values(maps[testing ?? variant]?.cells ?? map.cells).some((cell) => cell === 'laser' || cell === 'laserB')
  const python = useMemo(() => toPython(program), [program])

  const unlockedLesson = useCallback((id: string) => {
    if (id === SANDBOX) return true
    const i = lessons.findIndex((entry) => entry.id === id)
    return i <= 0 || (stars[lessons[i - 1].id] ?? 0) > 0
  }, [stars])
  const unlockedCourse = useCallback((entry: Course) => entry.lessons.length > 0 && unlockedLesson(entry.lessons[0].id), [unlockedLesson])
  const totalStars = Object.values(stars).reduce((sum, value) => sum + value, 0)
  const rank = ranks[Math.min(ranks.length - 1, Math.floor(totalStars / 8))]
  const inCourse = course.lessons.findIndex((entry) => entry.id === lesson.id)
  const building = isSandbox && mode === 'build'
  const overLimit = !!lesson.limit && blockCount > lesson.limit

  useEffect(() => { loadFonts().then(() => setFontsReady(true)) }, [])
  useEffect(() => { document.title = `Sprout — ${theme.name}` }, [theme.name])
  useEffect(() => { localStorage.setItem(lessonKey, lessonId) }, [lessonId])
  useEffect(() => { setPythonOpen(course.id === 'python') }, [course.id])

  // Lasers keep blinking while you plan, so you can see their rhythm.
  useEffect(() => {
    if (running || !hasLasers) return
    const id = window.setInterval(() => setTick((value) => value + 1), 800)
    return () => window.clearInterval(id)
  }, [running, hasLasers])

  const stop = () => {
    runToken.current++
    setRunning(false)
    setTesting(null)
    setActiveId(null)
    workspace.current?.highlightBlock(null)
  }

  const resetWorld = useCallback((which = map) => {
    runToken.current++
    setRunning(false)
    setCells({ ...which.cells })
    setBubble(null)
    setTick(0)
    setCount(usesCount ? 0 : null)
    setActiveId(null)
    actor.current = { ...which.start, action: 'idle', stamp: actor.current.stamp + 1, duration: 0.01, cheer: false, scan: actor.current.scan }
    workspace.current?.highlightBlock(null)
  }, [map, usesCount])

  useEffect(() => { resetWorld(); setResult(null) }, [resetWorld])
  useEffect(() => { setVariant(0); setHint(false) }, [lessonId])

  // A fresh workspace for every lesson, offering only the blocks and conditions it teaches.
  useEffect(() => {
    if (!fontsReady || !host.current) return
    registerCodeBlocks()
    offerConditions(lesson.conditions)
    const ws = Blockly.inject(host.current, {
      toolbox: toolboxFor(lesson.blocks, lesson.goals.flag ? 'at_flag' : 'no_items'), theme: codeTheme(), renderer: 'zelos', sounds: false, trashcan: false,
      grid: { spacing: 28, length: 2, colour: '#e3d9bd', snap: true },
      zoom: { controls: false, wheel: true, startScale: 0.88, maxScale: 1.6, minScale: 0.4, scaleSpeed: 1.15 },
      move: { scrollbars: true, drag: true, wheel: false },
    })
    workspace.current = ws
    const bin = new CompostBin(binRef.current!, setCompost)
    ws.getComponentManager().addComponent({
      component: bin, weight: 1,
      capabilities: [Blockly.ComponentManager.Capability.DELETE_AREA, Blockly.ComponentManager.Capability.DRAG_TARGET],
    })
    try {
      Blockly.serialization.workspaces.load(loadJson<object | null>(codeKey(lesson.id), null) ?? startState(), ws)
      if (!ws.getBlocksByType('pg_start', false).length) throw new Error('missing start')
    } catch {
      Blockly.serialization.workspaces.load(startState(), ws)
    }
    const measure = () => {
      setProgram(toProgram(ws))
      setLoose(looseBlocks(ws))
    }
    measure()
    ws.addChangeListener((event) => {
      if (event.isUiEvent) return
      measure()
      localStorage.setItem(codeKey(lesson.id), JSON.stringify(Blockly.serialization.workspaces.save(ws)))
    })
    const resize = new ResizeObserver(() => Blockly.svgResize(ws))
    resize.observe(host.current)
    return () => {
      runToken.current++
      resize.disconnect()
      bin.dispose()
      ws.dispose()
      workspace.current = null
    }
  }, [fontsReady, lesson.id, lesson.blocks, lesson.conditions, lesson.goals.flag])

  useEffect(() => {
    const element = drawer.current
    if (!element) return
    const measure = () => setDrawerWidth(building || window.matchMedia('(max-width: 760px)').matches ? 0 : element.getBoundingClientRect().width + 16)
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    window.addEventListener('resize', measure)
    return () => { observer.disconnect(); window.removeEventListener('resize', measure) }
  }, [building])

  useEffect(() => {
    if (!confetti) return
    const id = window.setTimeout(() => setConfetti(0), 3600)
    return () => window.clearTimeout(id)
  }, [confetti])

  const wait = (ms: number) => new Promise((resolve) => window.setTimeout(resolve, ms / speed))

  const succeed = (blocks: number) => {
    const earned = starsFor(lesson, blocks)
    const first = !stars[lesson.id]
    const next = { ...stars, [lesson.id]: Math.max(stars[lesson.id] ?? 0, earned) }
    setStars(next)
    localStorage.setItem(starsKey, JSON.stringify(next))
    actor.current = { ...actor.current, action: 'idle', stamp: actor.current.stamp + 1, cheer: true }
    sfx.achievement()
    setConfetti(Date.now())
    const wasDone = course.lessons.every((entry) => (stars[entry.id] ?? 0) > 0)
    const nowDone = course.lessons.every((entry) => (next[entry.id] ?? 0) > 0)
    const courseIndex = courses.indexOf(course)
    const nextCourse = courses.slice(courseIndex + 1).find((entry) => entry.lessons.length && entry.id !== 'free')
    const tip = isSandbox ? 'Your level works! Build a harder one?'
      : earned === 3 ? `Perfect — you used ${blocks} block${blocks === 1 ? '' : 's'}.`
      : `Solved with ${blocks} blocks. Can you do it in ${lesson.par} for 3 stars?`
    setResult({
      success: true, title: maps.length > 1 ? 'Works on every map!' : 'You did it!', message: tip, stars: earned, blocks, first,
      worldDone: !isSandbox && nowDone && !wasDone ? course : undefined, nextCourse,
    })
  }

  const fail = (message: string, blocks: number) => {
    sfx.fail()
    setResult({ success: false, title: 'Not quite…', message, stars: 0, blocks, first: false })
  }

  const run = async () => {
    const ws = workspace.current
    if (!ws || running) return
    sfx.click()
    setResult(null)
    const current = toProgram(ws)
    const blocks = countBlocks(current)
    if (!current.main.length) {
      setResult({ success: false, title: 'Nothing to run yet', message: 'Drag blocks from the left and snap them under “when ▶ Run is pressed”.', stars: 0, blocks: 0, first: false })
      return
    }
    if (lesson.limit && blocks > lesson.limit) {
      setResult({ success: false, title: 'Too many blocks', message: `This lesson allows at most ${lesson.limit} blocks — you used ${blocks}.`, stars: 0, blocks, first: false })
      return
    }
    const token = ++runToken.current
    setRunning(true)
    for (let m = 0; m < maps.length; m++) {
      const testMap = maps[m]
      setTesting(m)
      setCells({ ...testMap.cells })
      setTick(0)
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
        fail(maps.length > 1 ? `Map ${m + 1} of ${maps.length}: ${outcome.message}` : outcome.message, blocks)
        return
      }
      if (m < maps.length - 1) { sfx.achievement(); await wait(700) }
    }
    ws.highlightBlock(null)
    setActiveId(null)
    setRunning(false)
    setTesting(null)
    succeed(blocks)
  }

  const play = async (current: Program, testMap: MapDef, token: number): Promise<Outcome> => {
    const ws = workspace.current!
    const steps = execute(current, createWorld(testMap), goals)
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
          failure = event.message
          await wait(600)
          break
        case 'error':
          failure = event.message
          break
      }
    }
  }

  const openLesson = (id: string) => {
    if (!unlockedLesson(id)) return
    sfx.click()
    stop()
    setLessonId(id)
    setMode('code')
    setCoursesOpen(false)
    setLessonOpen(true)
    setResult(null)
  }

  const nextLesson = index >= 0 && index < lessons.length - 1 && lessons[index + 1].id !== SANDBOX ? lessons[index + 1] : null

  const editCell = (x: number, y: number) => {
    const cellKey = key(x, y)
    const next: Sandbox = { ...sandbox, start: { ...sandbox.start }, cells: { ...sandbox.cells } }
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
    localStorage.setItem(sandboxKey, JSON.stringify(next))
  }

  const pickWorld = (world: WorldId) => {
    sfx.click()
    const next = { ...sandbox, world }
    setSandbox(next)
    localStorage.setItem(sandboxKey, JSON.stringify(next))
    setTool('flag')
  }

  const finishCreating = () => {
    localStorage.setItem(lookKey, JSON.stringify(look))
    setCreating(false)
  }

  const goalItems = goalText(goals)
  if (lesson.limit) goalItems.push(`Use at most ${lesson.limit} blocks`)
  const mapSelected = courses.find((entry) => entry.id === mapCourse) ?? course

  return (
    <div className={`lp-app pg-app world-${theme.id}${building ? ' building' : ''}${pythonOpen ? ' python-open' : ''}`}
      style={{ '--drawer': `${drawerWidth}px`, '--course': course.color } as CSSProperties}>
      <div className="lp-stage" style={{ background: theme.sky }}>
        {fontsReady && (
          <Scene theme={theme} cells={cells} actor={actor} look={look} orbit={orbit} drawerWidth={drawerWidth} building={building}
            start={map.start} flagGlow={result?.success ?? false} bursts={bursts} bubble={bubbleRef} tick={tick} onCell={editCell} />
        )}
      </div>

      <div ref={bubbleRef} className={`pg-bubble${bubble ? ' on' : ''}`} aria-live="polite"><span>{bubble}</span></div>

      <header className="hud-top">
        <div className="hud-left">
          <a className="toy-btn brand-pill" href="/" onClick={(event) => { event.preventDefault(); navigate('/') }} title="Back to the island">
            <span className="brand-dot"><Sprout size={16} strokeWidth={2.6} /></span>sprout<b>.</b>
          </a>
          <button type="button" className="toy-btn yellow" onClick={() => { sfx.click(); setMapCourse(course.id); setCoursesOpen(true) }}><BookOpen size={16} /> Worlds</button>
        </div>
        <div className="quest pg-quest">
          <div className="quest-level" style={{ background: course.color }}>
            <span className="pg-world-emoji">{isSandbox ? '🛠️' : course.emoji}</span>
            <small>{isSandbox ? 'FREE' : `${inCourse + 1}/${course.lessons.length}`}</small>
          </div>
          <div className="quest-body">
            <p className="quest-title">{isSandbox ? `${theme.name} · Your own level` : `${theme.name} · ${lesson.title}`}</p>
            <p className="quest-hint">{course.learn} — {goalItems.join(' · ')}</p>
            <div className="pg-stars" aria-label={`${stars[lesson.id] ?? 0} of 3 stars`}>
              {[1, 2, 3].map((n) => <Star key={n} size={16} className={(stars[lesson.id] ?? 0) >= n ? 'on' : ''} />)}
              <span>{rank} · {totalStars} ★</span>
            </div>
          </div>
        </div>
        <div className="hud-right">
          {isSandbox && (
            <div className="pg-modes" role="group" aria-label="Mode">
              <button type="button" className={mode === 'build' ? 'on' : ''} onClick={() => { stop(); resetWorld(); setMode('build') }}><Hammer size={15} /> Build</button>
              <button type="button" className={mode === 'code' ? 'on' : ''} onClick={() => setMode('code')}><Code2 size={15} /> Code</button>
            </div>
          )}
          <button type="button" className="toy-btn icon" onClick={() => setCreating(true)} aria-label="Edit your coder" title="Edit your coder"><UserRound size={17} /></button>
          <button type="button" className="toy-btn icon" onClick={() => { setMuted(!muted); setMutedState(!muted) }} aria-label={muted ? 'Sound on' : 'Sound off'}>
            {muted ? <VolumeX size={17} /> : <Volume2 size={17} />}
          </button>
        </div>
      </header>

      <section ref={drawer} className="lp-drawer pg-drawer" aria-label="Code" aria-hidden={building} inert={building}>
        <div className="drawer-head">
          <span className="drawer-title"><Puzzle size={17} /> Your program</span>
          <span className={`pg-count${overLimit ? ' over' : ''}`}>{blockCount}{lesson.limit ? ` / ${lesson.limit}` : ''} blocks</span>
          <button type="button" className={`toy-btn small${pythonOpen ? ' pressed' : ''}`} onClick={() => setPythonOpen((open) => !open)} title="See your program as Python">
            <Code2 size={14} /> Python
          </button>
        </div>
        <div className="lp-blockly-wrap">
          <div ref={host} className="lp-blockly pg-blockly" />
          {loose > 0 && !running && <p className="pg-loose">Loose blocks don’t run — snap them under a start, event or “define” block.</p>}
          <div className="lp-dock" role="toolbar" aria-label="Editor tools">
            <button type="button" title="Undo" aria-label="Undo" onClick={() => workspace.current?.undo(false)}><Undo2 size={16} /></button>
            <button type="button" title="Redo" aria-label="Redo" onClick={() => workspace.current?.undo(true)}><Redo2 size={16} /></button>
            <i />
            <button type="button" title="Zoom out" aria-label="Zoom out" onClick={() => workspace.current?.zoomCenter(-1)}><ZoomOut size={16} /></button>
            <button type="button" title="Zoom in" aria-label="Zoom in" onClick={() => workspace.current?.zoomCenter(1)}><ZoomIn size={16} /></button>
            <button type="button" title="Tidy up" aria-label="Tidy up" onClick={() => workspace.current?.cleanUp()}><WandSparkles size={16} /></button>
          </div>
          <button ref={binRef} type="button" className={`lp-compost ${compost}`} tabIndex={-1} title="Drop blocks here to remove them" aria-label="Compost bin">
            <Recycle size={19} /><span>{compost === 'hover' ? 'Drop to compost' : compost === 'munch' ? 'Composted!' : 'Compost'}</span>
          </button>
          {running && <div className="lp-watch-veil" />}
        </div>
      </section>

      {pythonOpen && !building && (
        <section className="pg-python" aria-label="Your program in Python">
          <header><Code2 size={15} /> <strong>main.py</strong><span>{course.id === 'python' ? 'This is real Python!' : 'Your blocks as Python'}</span>
            <button type="button" className="card-close" aria-label="Close Python" onClick={() => setPythonOpen(false)}><X size={14} /></button>
          </header>
          <pre>{python.map((line, i) => (
            <code key={i} className={`${line.kind ?? ''}${line.id && line.id === activeId ? ' active' : ''}`}><i>{i + 1}</i>{line.text || ' '}</code>
          ))}</pre>
        </section>
      )}

      {lessonOpen ? (
        <aside className="pg-lesson" aria-label="Lesson">
          <button type="button" className="card-close" aria-label="Hide lesson" onClick={() => setLessonOpen(false)}><X size={16} /></button>
          <p className="card-eyebrow">{course.emoji} {course.learn} · {lesson.concept}</p>
          <h2>{isSandbox ? 'Your own level' : lesson.title}</h2>
          {lesson.intro.map((line) => <p key={line} className="card-body">{line}</p>)}
          <ul className="pg-goals">{goalItems.map((goal) => <li key={goal}><Check size={13} strokeWidth={3} /> {goal}</li>)}</ul>
          {maps.length > 1 && (
            <div className="pg-variants" role="group" aria-label="Test maps">
              <span>Test maps</span>
              {maps.map((_, i) => (
                <button key={i} type="button" className={(testing ?? variant) === i ? 'on' : ''} disabled={running} onClick={() => { setVariant(i); setResult(null) }}>{i + 1}</button>
              ))}
            </div>
          )}
          {isSandbox && (
            <div className="pg-worlds" role="group" aria-label="World">
              {courses.filter((entry) => entry.id !== 'free').map((entry) => {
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
      ) : (
        <button type="button" className="toy-btn pg-lesson-toggle" onClick={() => setLessonOpen(true)}><Lightbulb size={16} /> Lesson</button>
      )}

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
        <div className="pg-controls">
          <button type="button" className="toy-btn icon" onClick={() => { stop(); resetWorld(); setResult(null) }} aria-label="Reset" title="Reset"><RotateCcw size={18} /></button>
          {running ? (
            <button type="button" className="toy-btn huge pg-run stop" onClick={stop}><span className="huge-icon"><Square size={18} fill="currentColor" /></span>Stop</button>
          ) : (
            <button type="button" className="toy-btn huge lime pg-run" onClick={run} disabled={overLimit}><span className="huge-icon"><Play size={20} fill="currentColor" /></span>Run</button>
          )}
          <button type="button" className="toy-btn pg-speed" onClick={() => setSpeed(speed === 1 ? 2 : speed === 2 ? 0.5 : 1)} title="Speed">
            <Gauge size={16} /> {speed === 0.5 ? '½×' : `${speed}×`}
          </button>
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
          {result.success && (
            <div className="pg-result-stars">
              {[1, 2, 3].map((n) => <Star key={n} size={40} className={result.stars >= n ? 'on' : ''} style={{ animationDelay: `${n * 0.15}s` }} />)}
            </div>
          )}
          <h2>{result.title}</h2>
          <p>{result.message}</p>
          {result.success && result.first && !isSandbox && <p className="pg-xp"><Award size={15} /> Lesson complete · +{result.stars * 10} XP</p>}
          {result.success && nextLesson && !isSandbox && nextLesson.course.id === course.id && (
            <p className="pg-teaser">Up next: <b>{nextLesson.title}</b> — {nextLesson.concept.toLowerCase()}</p>
          )}
          <div className="card-ctas">
            {result.success ? (
              <>
                <button type="button" className="toy-btn small" onClick={() => { resetWorld(); setResult(null) }}><RotateCcw size={14} /> Play again</button>
                {nextLesson && !isSandbox && (
                  <button type="button" className="toy-btn lime small" onClick={() => openLesson(nextLesson.id)}>Next: {nextLesson.title} <ArrowRight size={14} /></button>
                )}
                {isSandbox && <button type="button" className="toy-btn lime small" onClick={() => { resetWorld(); setResult(null); setMode('build') }}><Hammer size={14} /> Build more</button>}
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

      {coursesOpen && (
        <div className="reader pg-courses" role="dialog" aria-label="Worlds">
          <div className="reader-bar">
            <button type="button" className="toy-btn small" onClick={() => setCoursesOpen(false)}><ArrowLeft size={15} /> Back to {theme.name}</button>
            <span className="reader-note">{totalStars} ★ collected · rank: {rank}</span>
          </div>
          <div className="pg-world-screen">
            <header className="places-hero">
              <p className="intro-sticker">● Interactive courses</p>
              <h1>Seven worlds. One coder: you.</h1>
              <p>Every world teaches one big idea of programming with its own puzzles. Earn stars to sail to the next island.</p>
            </header>
            <CourseMap selected={mapSelected.id} current={course.id} stars={stars} unlocked={unlockedCourse} onSelect={(id) => { sfx.click(); setMapCourse(id) }} />
            <section className="pg-course" style={{ '--c': mapSelected.color } as CSSProperties}>
              <div className="pg-course-head">
                <span className="pg-course-num">{mapSelected.emoji}</span>
                <div>
                  <p className="card-eyebrow">{mapSelected.learn} · {themes[mapSelected.world].name}</p>
                  <h2>{mapSelected.title}</h2>
                </div>
                {!unlockedCourse(mapSelected) && <span className="pg-soon"><Lock size={11} /> Locked</span>}
              </div>
              <p className="card-body">{mapSelected.summary}</p>
              <div className="pg-lessons">
                {mapSelected.lessons.map((entry, i) => {
                  const open = unlockedLesson(entry.id)
                  const got = stars[entry.id] ?? 0
                  return (
                    <button key={entry.id} type="button" className={`pg-lesson-pill${entry.id === lesson.id ? ' current' : ''}${got ? ' done' : ''}`}
                      disabled={!open} onClick={() => openLesson(entry.id)}>
                      <b>{open ? (mapSelected.id === 'free' ? <Sparkles size={14} /> : i + 1) : <Lock size={13} />}</b>
                      <span>{entry.title}<small>{entry.concept}</small></span>
                      <em>{[1, 2, 3].map((n) => <Star key={n} size={11} className={got >= n ? 'on' : ''} />)}</em>
                    </button>
                  )
                })}
              </div>
              {!unlockedCourse(mapSelected) && <p className="pg-locked-note">Finish the lessons before this world to sail here.</p>}
            </section>
          </div>
        </div>
      )}

      {creating && (
        <AvatarCreator look={look} onChange={setLook} onDone={finishCreating} eyebrow="Welcome to the Playground" title="Make your coder" />
      )}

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
