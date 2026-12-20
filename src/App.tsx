import { useEffect, useMemo, useRef, useState } from 'react'
import type { KeyboardEvent as ReactKeyboardEvent, PointerEvent as ReactPointerEvent } from 'react'
import {
  Apple, ArrowUpRight, Bot, ChevronDown, CircleHelp, Eye, Footprints, Gem, GripVertical, Hand,
  Layers, Leaf, Maximize, Minus, MousePointer2, Plus, RotateCcw, RotateCw, Sprout, Trash2, TreeDeciduous, X,
} from 'lucide-react'
import { MathUtils, Plane, Raycaster, Sphere, Vector2, Vector3 } from 'three'
import type { OrthographicCamera } from 'three'
import Scene from './Scene'
import type { Pose, SceneHandles, ScenePreview, View } from './Scene'
import { blocks, clampPoint, isAbility, isPlayable } from './playground'
import type { Ability, Block, BlockKind, ObjectKind, PlaygroundObject, Point } from './playground'

const icons = { robot: Bot, apple: Apple, tree: TreeDeciduous, rock: Gem, movement: Footprints, vision: Eye }
const blockDetails = Object.fromEntries(blocks.map((block) => [block.kind, block])) as Record<BlockKind, Block>
const hitZones: Record<ObjectKind, [number, number]> = {
  robot: [0.86, 0.69], apple: [0.29, 0.37], tree: [1.13, 0.63], rock: [0.29, 0.56],
}
const initialView = { zoom: 1, x: 0, y: 0 }
const ground = new Plane(new Vector3(0, 1, 0), 0)
const ray = new Raycaster()
const sphere = new Sphere()
const intersection = new Vector3()

type Session = { pointerId: number; x: number; y: number; moved: boolean } & (
  | { type: 'block'; kind: BlockKind }
  | { type: 'object'; object: PlaygroundObject; offset: Point }
  | { type: 'stage'; view: View; tap: boolean }
)

function label(kind: BlockKind) {
  return blockDetails[kind].label
}

function BlockIcon({ kind }: { kind: BlockKind }) {
  const Icon = icons[kind]
  return <span className={`block-icon ${blockDetails[kind].color}`}><Icon aria-hidden="true" /></span>
}

function PaletteBlock({ block, active, onPointerDown, onActivate }: {
  block: Block; active: boolean;
  onPointerDown: (event: ReactPointerEvent<HTMLButtonElement>, kind: BlockKind) => void;
  onActivate: (kind: BlockKind) => void
}) {
  return (
    <button
      type="button" className={`palette-block ${block.color}${active ? ' active' : ''}`}
      aria-pressed={active} onPointerDown={(event) => onPointerDown(event, block.kind)}
      onClick={(event) => { if (event.detail === 0) onActivate(block.kind) }}
      onKeyDown={(event) => {
        if (event.key !== 'Enter' && event.key !== ' ') return
        event.preventDefault()
        if (!event.repeat) onActivate(block.kind)
      }}
    >
      <BlockIcon kind={block.kind} />
      <span className="block-copy"><strong>{block.label}</strong><small>{block.detail}</small></span>
      <GripVertical className="block-grip" size={17} aria-hidden="true" />
    </button>
  )
}

function Inspector({ object, onChange, onClose, onDelete, onTurn }: {
  object: PlaygroundObject; onChange: (id: number, patch: Partial<PlaygroundObject>) => void;
  onClose: () => void; onDelete: (id: number) => void; onTurn: () => void
}) {
  const update = (patch: Partial<PlaygroundObject>) => onChange(object.id, patch)
  return (
    <aside className="inspector" aria-label={`${label(object.kind)} properties`}>
      <div className="inspector-title">
        <BlockIcon kind={object.kind} />
        <div><h2>{label(object.kind)} settings</h2><p>Selected object</p></div>
        <button type="button" className="icon-button" onClick={onClose} aria-label="Close settings"><X size={16} /></button>
      </div>
      <label className="property-label">Name
        <input value={object.name} maxLength={25} onChange={(event) => update({ name: event.target.value })} />
      </label>
      {object.kind === 'robot' && (
        <div className="robot-properties">
          {object.movement ? (
            <section className="ability-settings">
              <div className="ability-title"><Footprints size={15} /><strong>Movement</strong>
                <button type="button" className="icon-button" aria-label="Remove Movement" onClick={() => update({ movement: false, walking: false })}><X size={14} /></button>
              </div>
              <button type="button" className="toggle-row" role="switch" aria-checked={object.walking}
                aria-label="Walk automatically" onClick={() => update({ walking: !object.walking })}>
                Walk automatically <span className={`toggle${object.walking ? ' on' : ''}`} />
              </button>
              <label className="range-label"><span>Speed</span><output>{object.speed.toFixed(1)}×</output>
                <input type="range" min="0.4" max="2" step="0.1" value={object.speed} onChange={(event) => update({ speed: Number(event.target.value) })} />
              </label>
            </section>
          ) : null}
          {object.vision ? (
            <section className="ability-settings vision-settings">
              <div className="ability-title"><Eye size={16} /><strong>Vision</strong>
                <button type="button" className="icon-button" aria-label="Remove Vision" onClick={() => update({ vision: false })}><X size={14} /></button>
              </div>
              <label className="range-label"><span>Range</span><output>{object.range.toFixed(1)}</output>
                <input type="range" min="1.5" max="5.5" step="0.1" value={object.range} onChange={(event) => update({ range: Number(event.target.value) })} />
              </label>
            </section>
          ) : null}
          {!object.movement && !object.vision && <p className="inspector-tip">Drag an ability onto this robot to add it.</p>}
          <button type="button" className="inspector-button" onClick={onTurn}>
            <RotateCw size={15} /> Turn 45°
          </button>
        </div>
      )}
      <button type="button" className="inspector-button delete-button" onClick={() => onDelete(object.id)}><Trash2 size={15} /> Delete object</button>
    </aside>
  )
}

export default function App() {
  const [objects, setObjects] = useState<PlaygroundObject[]>([])
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [armed, setArmed] = useState<BlockKind | null>(null)
  const [target, setTarget] = useState<number | null>(null)
  const [preview, setPreview] = useState<ScenePreview | null>(null)
  const [ghost, setGhost] = useState<{ kind: BlockKind; x: number; y: number } | null>(null)
  const [panning, setPanning] = useState(false)
  const [panMode, setPanMode] = useState(false)
  const [objectList, setObjectList] = useState(false)
  const [notice, setNotice] = useState('')
  const [zoom, setZoom] = useState(1)
  const count = useRef(0)
  const camera = useRef<OrthographicCamera | null>(null)
  const poses = useRef(new Map<number, Pose>())
  const view = useRef<View>({ ...initialView })
  const invalidate = useRef<(() => void) | null>(null)
  const stage = useRef<HTMLDivElement>(null)
  const session = useRef<Session | null>(null)
  const spacePressed = useRef(false)
  const noticeTimer = useRef<number | undefined>(undefined)
  const help = useRef<HTMLDialogElement>(null)
  const handles = useMemo<SceneHandles>(() => ({ camera, poses, view, invalidate }), [])
  const selected = objects.find((object) => object.id === selectedId)

  function announce(message: string) {
    window.clearTimeout(noticeTimer.current)
    setNotice(message)
    noticeTimer.current = window.setTimeout(() => setNotice(''), 2600)
  }

  function changeZoom(next: number) {
    view.current.zoom = MathUtils.clamp(next, 0.6, 2.45)
    setZoom(view.current.zoom)
    invalidate.current?.()
  }

  function fit() {
    view.current = { ...initialView }
    setZoom(1)
    invalidate.current?.()
  }

  function updateObject(id: number, patch: Partial<PlaygroundObject>) {
    const pose = poses.current.get(id)
    const currentPose = pose ? { ...pose } : null
    setObjects((current) => current.map((object) => {
      if (object.id !== id) return object
      if (currentPose && patch.movement === false) return { ...object, ...currentPose, ...patch }
      if (currentPose && patch.walking === false) return { ...object, heading: currentPose.heading, ...patch }
      return { ...object, ...patch }
    }))
  }

  function removeObject(id: number) {
    const object = objects.find((item) => item.id === id)
    if (!object) return
    setObjects((current) => current.filter((item) => item.id !== id))
    setSelectedId((current) => current === id ? null : current)
    setObjectList(false)
    announce(`${object.name || label(object.kind)} removed`)
  }

  function spawn(kind: ObjectKind, point: Point) {
    const id = ++count.current
    const object: PlaygroundObject = {
      ...point, id, kind, name: label(kind), movement: false, walking: false, vision: false,
      speed: 1, range: 3.8, heading: 0.35,
    }
    setObjects((current) => [...current, object])
    setSelectedId(null)
    setArmed(null)
    announce(`${label(kind)} placed`)
  }

  function giveAbility(kind: Ability, robot: PlaygroundObject) {
    if (!robot[kind]) updateObject(robot.id, kind === 'movement' ? { movement: true, walking: true } : { vision: true })
    setArmed(null)
    setSelectedId(robot.id)
    announce(robot[kind] ? `${robot.name || 'Robot'} already has ${label(kind)}` : `${label(kind)} added to ${robot.name || 'Robot'}`)
  }

  function chooseBlock(kind: BlockKind) {
    if (armed === kind) { setArmed(null); return }
    if (isAbility(kind) && selected?.kind === 'robot') {
      giveAbility(kind, selected)
      return
    }
    setArmed(kind)
    setPanMode(false)
    setObjectList(false)
    if (!isAbility(kind)) setSelectedId(null)
    stage.current?.focus({ preventScroll: true })
  }

  function reset() {
    setObjects([])
    setSelectedId(null)
    setArmed(null)
    setObjectList(false)
    setPanMode(false)
    clearDrag()
    fit()
    announce('Meadow reset')
  }

  function sample(x: number, y: number, robotsOnly = false) {
    const rect = stage.current?.getBoundingClientRect()
    if (!rect || !camera.current || x < rect.left || x > rect.right || y < rect.top || y > rect.bottom) {
      return { point: null, object: undefined }
    }
    ray.setFromCamera(new Vector2(((x - rect.left) / rect.width) * 2 - 1, 1 - ((y - rect.top) / rect.height) * 2), camera.current)
    const groundPoint = ray.ray.intersectPlane(ground, intersection)
    const point = groundPoint ? { x: groundPoint.x, z: groundPoint.z } : null
    let nearest = Infinity
    let hit: PlaygroundObject | undefined
    for (const object of objects) {
      if (robotsOnly && object.kind !== 'robot') continue
      const pose = poses.current.get(object.id) ?? object
      const [height, radius] = hitZones[object.kind]
      sphere.center.set(pose.x, height, pose.z)
      sphere.radius = radius + (robotsOnly ? 0.16 : 0)
      const impact = ray.ray.intersectSphere(sphere, intersection)
      if (!impact) continue
      const distance = impact.distanceToSquared(ray.ray.origin)
      if (distance < nearest) { nearest = distance; hit = object }
    }
    return { point, object: hit }
  }

  function beginBlock(event: ReactPointerEvent<HTMLButtonElement>, kind: BlockKind) {
    if (event.button !== 0 || session.current) return
    event.currentTarget.setPointerCapture(event.pointerId)
    session.current = { type: 'block', kind, pointerId: event.pointerId, x: event.clientX, y: event.clientY, moved: false }
    setObjectList(false)
  }

  function beginStage(event: ReactPointerEvent<HTMLDivElement>) {
    if (event.button > 2 || session.current) return
    const { point, object } = sample(event.clientX, event.clientY)
    const canPick = !panMode && !spacePressed.current && !armed && event.button === 0
    const start = { pointerId: event.pointerId, x: event.clientX, y: event.clientY, moved: false }
    event.currentTarget.setPointerCapture(event.pointerId)
    event.currentTarget.focus({ preventScroll: true })
    setObjectList(false)
    if (canPick && object && point) {
      const pose = poses.current.get(object.id) ?? object
      session.current = { ...start, type: 'object', object, offset: { x: pose.x - point.x, z: pose.z - point.z } }
      setSelectedId(object.id)
    } else {
      session.current = { ...start, type: 'stage', view: { ...view.current }, tap: !panMode && !spacePressed.current && event.button === 0 }
    }
  }

  function movePointer(event: ReactPointerEvent) {
    const active = session.current
    if (!active || active.pointerId !== event.pointerId) return
    const { clientX: x, clientY: y } = event
    const dx = x - active.x
    const dy = y - active.y
    if (!active.moved) {
      if (Math.hypot(dx, dy) < 5) return
      setNotice('')
    }
    active.moved = true

    if (active.type === 'stage') {
      setPanning(true)
      const scale = camera.current?.zoom ?? 50
      view.current.x = MathUtils.clamp(active.view.x - dx / scale, -9, 9)
      view.current.y = MathUtils.clamp(active.view.y + dy / scale, -6, 6)
      invalidate.current?.()
      return
    }

    if (active.type === 'object') {
      const { point } = sample(x, y)
      if (point) setPreview({ point: clampPoint({ x: point.x + active.offset.x, z: point.z + active.offset.z }), objectId: active.object.id })
      else setPreview(null)
      return
    }

    setGhost({ kind: active.kind, x, y })
    const { point, object } = sample(x, y, isAbility(active.kind))
    if (isAbility(active.kind)) {
      setTarget(object?.id ?? null)
      setPreview(null)
    } else {
      setPreview(point && isPlayable(point) ? { point, kind: active.kind } : null)
      setTarget(null)
    }
  }

  function clearDrag() {
    session.current = null
    setGhost(null)
    setPreview(null)
    setTarget(null)
    setPanning(false)
  }

  function releasePointer(event: ReactPointerEvent) {
    const active = session.current
    if (!active || active.pointerId !== event.pointerId) return
    clearDrag()
    const ability = active.type === 'block' ? isAbility(active.kind) : armed !== null && isAbility(armed)
    const { point, object } = sample(event.clientX, event.clientY, ability)

    if (active.type === 'block') {
      if (!active.moved) { chooseBlock(active.kind); return }
      setArmed(null)
      if (isAbility(active.kind)) {
        if (object) giveAbility(active.kind, object)
        else if (point) announce('Drop the ability onto a robot')
      } else if (point && isPlayable(point)) {
        spawn(active.kind, point)
      } else if (point) {
        announce('Place blocks on the open grass')
      }
    } else if (active.type === 'object' && active.moved && point) {
      updateObject(active.object.id, clampPoint({ x: point.x + active.offset.x, z: point.z + active.offset.z }))
      announce(`${active.object.name || label(active.object.kind)} moved`)
    } else if (active.type === 'stage' && !active.moved && active.tap) {
      if (!armed) { setSelectedId(null); return }
      if (isAbility(armed)) {
        if (object) giveAbility(armed, object)
        else announce('Choose a robot to add this ability')
      } else if (point && isPlayable(point)) {
        spawn(armed, point)
      } else {
        announce('Place blocks on the open grass')
      }
    }
  }

  function stageKey(event: ReactKeyboardEvent<HTMLDivElement>) {
    if (event.key === 'Enter' && armed) {
      event.preventDefault()
      if (isAbility(armed)) {
        const robot = selected?.kind === 'robot' ? selected : objects.find((object) => object.kind === 'robot')
        if (robot) giveAbility(armed, robot)
        else announce('Add a robot first')
      } else {
        const candidates = Array.from({ length: 40 }, (_, index) => ({
          x: [0, -1.05, 1.05, -2.1, 2.1, -3.15, 3.15, 4.12][index % 8],
          z: [0, -1.1, 1.1, -2.2, 2.2][Math.floor(index / 8)],
        }))
        const point = candidates.find((candidate) => objects.every((object) => {
          const current = poses.current.get(object.id) ?? object
          return Math.hypot(current.x - candidate.x, current.z - candidate.z) >= 0.91
        }))
        if (point) spawn(armed, point)
        else announce('Drag the block to a spot on the meadow')
      }
    }
    if (event.key === '+' || event.key === '=') { event.preventDefault(); changeZoom(view.current.zoom * 1.18) }
    if (event.key === '-') { event.preventDefault(); changeZoom(view.current.zoom / 1.18) }
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight' || event.key === 'ArrowUp' || event.key === 'ArrowDown') {
      event.preventDefault()
      if (event.key === 'ArrowLeft') view.current.x = MathUtils.clamp(view.current.x - 0.48, -9, 9)
      if (event.key === 'ArrowRight') view.current.x = MathUtils.clamp(view.current.x + 0.48, -9, 9)
      if (event.key === 'ArrowUp') view.current.y = MathUtils.clamp(view.current.y + 0.48, -6, 6)
      if (event.key === 'ArrowDown') view.current.y = MathUtils.clamp(view.current.y - 0.48, -6, 6)
      invalidate.current?.()
    }
    if (event.key === ' ') { event.preventDefault(); spacePressed.current = true }
  }

  useEffect(() => {
    const surface = stage.current
    const onWheel = (event: WheelEvent) => {
      event.preventDefault()
      const delta = event.deltaY * (event.deltaMode === 1 ? 18 : event.deltaMode === 2 ? 110 : 1)
      changeZoom(view.current.zoom * Math.exp(-delta * 0.00155))
    }
    surface?.addEventListener('wheel', onWheel, { passive: false })
    return () => surface?.removeEventListener('wheel', onWheel)
  }, [])

  useEffect(() => {
    const onKeyUp = (event: KeyboardEvent) => { if (event.key === ' ') spacePressed.current = false }
    const onBlur = () => { spacePressed.current = false; clearDrag() }
    window.addEventListener('keyup', onKeyUp)
    window.addEventListener('blur', onBlur)
    return () => {
      window.removeEventListener('keyup', onKeyUp)
      window.removeEventListener('blur', onBlur)
      window.clearTimeout(noticeTimer.current)
    }
  }, [])

  useEffect(() => {
    function appKey(event: KeyboardEvent) {
      if (help.current?.open) return
      if (event.key === 'Escape') {
        clearDrag()
        setArmed(null)
        setSelectedId(null)
        setObjectList(false)
      }
      if (event.key === 'Delete' && selected && !(event.target instanceof HTMLInputElement)) removeObject(selected.id)
    }
    window.addEventListener('keydown', appKey)
    return () => window.removeEventListener('keydown', appKey)
  }, [selected, objects])

  const instruction = ghost && isAbility(ghost.kind) ? target ? 'Release to add ability' : 'Drop onto a robot'
    : armed ? isAbility(armed) ? `Select a robot for ${label(armed)}` : `Choose a spot for ${label(armed)}`
    : objects.length === 0 ? 'Drag a block onto the grass' : ''

  return (
    <div className="app" onPointerMove={movePointer} onPointerUp={releasePointer}
      onPointerCancel={(event) => { if (event.pointerId === session.current?.pointerId) clearDrag() }}>
      <header className="topbar">
        <div className="brand"><span className="brand-mark"><Sprout size={24} strokeWidth={2.5} /></span><span>sprout<span className="brand-period">.</span></span></div>
        <span className="top-divider" />
        <div className="nav-current"><Layers size={15} /> Playground</div>
        <div className="top-actions">
          <button type="button" className="help-button" onClick={() => help.current?.showModal()}><CircleHelp size={17} /> <span>How to play</span></button>
          <button type="button" className="reset-button" onClick={reset}><RotateCcw size={16} /> Reset</button>
        </div>
      </header>

      <div className="layout">
        <aside className="sidebar" aria-label="Block library">
          <div className="sidebar-intro"><h2>Block library</h2><p>Drag blocks into the meadow.</p></div>
          <div className="block-groups">
            <section className="block-section"><h3>Objects</h3>
              {blocks.slice(0, 4).map((block) => <PaletteBlock key={block.kind} block={block} active={armed === block.kind} onPointerDown={beginBlock} onActivate={chooseBlock} />)}
            </section>
            <section className="block-section abilities"><h3>Abilities</h3>
              {blocks.slice(4).map((block) => <PaletteBlock key={block.kind} block={block} active={armed === block.kind} onPointerDown={beginBlock} onActivate={chooseBlock} />)}
            </section>
          </div>
          <div className="sidebar-tip">
            <span className="tip-icon"><Leaf size={17} /></span>
            <div><strong>Give a robot an ability</strong><p>Drop Movement or Vision right onto it.</p></div>
          </div>
        </aside>

        <main className="workspace">
          <div className="workspace-heading">
            <span className="meadow-icon"><Sprout size={23} strokeWidth={2.2} /></span>
            <div><h1>The Meadow</h1><p>Place objects and give your robots abilities.</p></div>
          </div>
          <section className="viewport" aria-label="3D meadow">
            <div className="atmosphere" aria-hidden="true"><i /><i /><i /></div>
            <div
              ref={stage} className={`scene-surface${armed ? ' armed' : ''}${panning || preview?.objectId !== undefined ? ' grabbing' : ''}`}
              tabIndex={0} role="region" aria-label="3D play area. Drag empty space to pan. After choosing a block, press Enter to place it."
              onPointerDown={beginStage} onContextMenu={(event) => event.preventDefault()} onKeyDown={stageKey}
            >
              <Scene handles={handles} objects={objects} selected={selectedId} target={target} preview={preview} />
            </div>

            <div className="stage-top">
              <div className="view-label"><span /> Isometric <strong className="view-zoom">{Math.round(zoom * 100)}%</strong></div>
              <div className="object-counter">
                <button type="button" className="object-count" aria-expanded={objectList} onClick={() => setObjectList((value) => !value)}>
                  <Layers size={15} /><span>{objects.length} {objects.length === 1 ? 'object' : 'objects'}</span><ChevronDown size={13} />
                </button>
                {objectList && (
                  <div className="object-list" aria-label="Objects in the meadow">
                    {objects.length === 0 ? <p>Drag in a block to get started.</p> : objects.map((object) => (
                      <button key={object.id} type="button" onClick={() => { setSelectedId(object.id); setObjectList(false) }}>
                        <BlockIcon kind={object.kind} />{object.name || label(object.kind)}<ArrowUpRight size={14} />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {selected && !objectList && <Inspector key={selected.id} object={selected} onChange={updateObject}
              onClose={() => setSelectedId(null)} onDelete={removeObject}
              onTurn={() => updateObject(selected.id, {
                heading: (poses.current.get(selected.id)?.heading ?? selected.heading) + Math.PI / 4,
                walking: false,
              })} />}

            <div className="camera-controls" aria-label="Camera controls">
              <button type="button" className={panMode ? 'tool-active' : ''} title="Pan camera" aria-label="Pan camera" aria-pressed={panMode}
                onClick={() => { setPanMode((value) => !value); setArmed(null) }}><Hand size={17} /></button>
              <span />
              <button type="button" title="Zoom out" aria-label="Zoom out" disabled={zoom <= 0.6} onClick={() => changeZoom(zoom / 1.2)}><Minus size={17} /></button>
              <button type="button" title="Zoom in" aria-label="Zoom in" disabled={zoom >= 2.45} onClick={() => changeZoom(zoom * 1.2)}><Plus size={18} /></button>
              <span />
              <button type="button" title="Fit to view" aria-label="Fit to view" onClick={fit}><Maximize size={16} /></button>
            </div>
            <div className="stage-message" role="status" aria-live="polite">
              {(notice || instruction) && <span className={notice ? 'notice' : ''}><MousePointer2 size={16} />{notice || instruction}</span>}
            </div>
          </section>
          <div className="workspace-footer"><MousePointer2 size={13} /><span>Drag to pan</span><i /><span>Scroll to zoom</span></div>
        </main>
      </div>

      {ghost && <div className={`drag-ghost ${blockDetails[ghost.kind].color}`} style={{ left: ghost.x + 13, top: ghost.y + 14 }} aria-hidden="true">
        <BlockIcon kind={ghost.kind} /><strong>{label(ghost.kind)}</strong>
      </div>}

      <dialog ref={help} className="help-dialog" onClick={(event) => { if (event.target === event.currentTarget) help.current?.close() }}>
        <div className="help-content">
          <div className="help-heading"><span className="meadow-icon"><Sprout size={23} /></span><h2>How to play</h2><button type="button" className="icon-button" aria-label="Close help" onClick={() => help.current?.close()}><X size={19} /></button></div>
          <div className="help-step"><MousePointer2 size={19} /><div><strong>Build your meadow</strong><p>Drag an object block onto the open grass, or choose a block and tap a spot. Drag placed objects to move them.</p></div></div>
          <div className="help-step"><Bot size={20} /><div><strong>Give a robot abilities</strong><p>Drop Movement or Vision onto a robot. Select the robot to turn it, change its settings, or delete it.</p></div></div>
          <div className="help-step"><Hand size={19} /><div><strong>Look around</strong><p>Drag empty space to pan and scroll to zoom. Use the camera controls to fit the meadow back into view.</p></div></div>
          <p className="help-keys">With a keyboard, choose a block, focus the meadow, and press <kbd>Enter</kbd> to place it. Use the arrow keys to pan.</p>
          <button type="button" className="help-done" onClick={() => help.current?.close()}>Start playing</button>
        </div>
      </dialog>
    </div>
  )
}
