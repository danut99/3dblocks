import { useEffect, useMemo, useRef, useState } from 'react'
import type { CSSProperties, KeyboardEvent, PointerEvent, ReactNode, RefObject } from 'react'
import { createPortal } from 'react-dom'
import * as Blockly from 'blockly/core'
import { ClipboardCheck, ArrowLeft, Users, Building2, ChevronLeft, Crosshair, Flag, Flower2, Footprints, Shuffle, Maximize2, Minimize2, Mountain, PanelLeftOpen, Play, Plus, Puzzle, Recycle, Redo2, Scan,
  RotateCcw, RotateCw, Search, SlidersHorizontal, Sprout, Tent, Trash2, TreeDeciduous, TreePine, Trophy, Undo2, WandSparkles, Waves, Workflow, X, ZoomIn, ZoomOut } from 'lucide-react'
import { assess, buildInvitePath, buildScoreKey, currentBrief, isStarter, missionFor, missionRoadProgress } from '../playground/buildBriefs'
import { LinkBox } from '../playground/BuildChallenges'
import BuildChallengeAuthor from '../playground/BuildChallengeAuthor'
import BuildSubmissionForm from '../playground/BuildSubmissionForm'
import { shareProject } from '../playground/projects'
import ProjectShare from '../playground/ProjectShare'
import { navigate } from '../router'
import { getDrafts, updateIslandDraft } from '../playground/projects'
import type { IslandDraft, IslandSnapshot } from '../playground/projects'
import { fieldsideShelterUpdate, retiredFieldsidePlanterIds } from '../spaces/fieldside'
import { CompostBin } from '../landing/compost'
import type { CompostState } from '../landing/compost'
import { loadFonts } from '../world/labels'
import type { Point } from '../world/terrain'
import { IslandPlay } from './Expedition'
import { IslandPreview } from './ExpeditionScene'
import type { PreviewControls } from './ExpeditionScene'
import { blockDetails, blockPoint, bridgeBlock, bridgeStyles, focusIsland, pathStyles, turnable, isSpanBlock, riverBlock, roadBlock, islandBlockLibrary, openIslands, snapToIsland, islandTheme, islandToolbox, islandWorkspaceState, isObjectBlock, isRuleBlock, landBlock, migrateLakeBlocks,
  nearestLand, objectFromBlock, readIsland, regroupIsland, registerIslandBlocks, ruleFromBlock, ruleLabels, setBlockPoint, worldStart } from './islandBlocks'
import { characterLooks, islandProblem, objectLabels, playableIsland } from './islandProject'
import type { IslandObject, IslandProjectMap, IslandRule } from './islandProject'
import { buildingKinds, colourKinds, expeditions, heightScaleKinds, interactive, usedOnOpen, islandLooks, lakeDepth, lakeShapes, lakeWidth, radiusKinds, radiusMax, radiusMin, scaleRange, seatKinds, siteScale, sportScales, groupCountRange, groupGap, groupLayouts, groupTypes, isGroupKind } from './maps'
import type { BridgeStyle, IslandShape, IslandStyle, IslandTerrain, PathStyle, SceneryAmount } from './maps'
import './islandEditor.css'

type Props = {
  title: string
  map: IslandProjectMap
  editor?: object
  fieldside: boolean
  capture: RefObject<(() => IslandProjectMap) | null>
  captureCover: RefObject<(() => string | undefined) | null>
  onChange: (map: IslandProjectMap, editor: object) => void
}

const layoutKey = 'sprout.atelier.layout.v1'
const cardWidth = 340
const clampDrawer = (width: number, limit = 860) => Math.min(limit, Math.max(320, Math.round(width)))
function loadLayout() {
  try {
    const saved = JSON.parse(localStorage.getItem(layoutKey) ?? 'null') as { open?: boolean; width?: number } | null
    if (saved && typeof saved.width === 'number') return { open: saved.open !== false, width: clampDrawer(saved.width) }
  } catch { /* use the default layout */ }
  return { open: true, width: 440 }
}

const railIcons = { land: Mountain, water: Waves, paths: Footprints, trees: TreePine, plants: Flower2, outdoor: Tent, buildings: Building2, sports: Trophy, characters: Users, rules: Workflow }
const pathMarks: Record<PathStyle, string> = { avenue: '🛤️', dirt: '🟫', gravel: '🩶', pavers: '🧱', deck: '🪵', stepping: '🦶', asphalt: '🚘' }
const bridgeMarks: Record<BridgeStyle, string> = { boardwalk: '🛶', arch: '🌉', rope: '🪢', stone: '🪨' }
const shapeChoices: { id: IslandShape; label: string }[] = [
  { id: 'pebble', label: 'Organic' }, { id: 'round', label: 'Round' }, { id: 'cove', label: 'Cove' }, { id: 'jagged', label: 'Jagged' },
]
const radiusTips: Record<string, string> = {
  pond: "Players can't walk through water. Ducks and lily pads come with it.",
  lake: "A wide stretch of open water. Make it big for a sea; players can't walk through it. Add a pontoon or boats.",
  puddle: 'A shallow puddle players can splash through.',
  grove: 'A bunch of trees. Make it wider for a forest, or place several for a woodland.',
  blossoms: 'A bed of flowers. Place a few for a meadow in bloom.',
  boulders: 'A pile of boulders and pebbles.',
  clearing: "Removes the island's automatic trees, rocks and flowers inside the circle (shown in the editor only). Bunches you add yourself stay.",
}
const shoreChoices: { id: 'none' | 'track'; label: string }[] = [{ id: 'none', label: 'Plain' }, { id: 'track', label: 'Running track' }]
const amountChoices: { id: SceneryAmount; label: string }[] = [{ id: 'none', label: 'None' }, { id: 'few', label: 'Few' }, { id: 'normal', label: 'Normal' }, { id: 'lots', label: 'Lots' }]
const styleChoices: { id: IslandStyle | 'auto'; label: string; mark?: string }[] = [
  { id: 'auto', label: 'Same as world', mark: '🌍' },
  ...(Object.entries(islandLooks) as [IslandStyle, (typeof islandLooks)[IslandStyle]][]).map(([id, { name, mark }]) => ({ id, label: name, mark })),
]
const terrainChoices: { id: IslandTerrain; label: string; mark: string }[] = [
  { id: 'plain', label: 'Bare', mark: '⬜' }, { id: 'grass', label: 'Grass', mark: '🌾' }, { id: 'meadow', label: 'Meadow', mark: '🌱' }, { id: 'flowers', label: 'Flowers', mark: '🌸' },
  { id: 'forest', label: 'Forest', mark: '🌲' }, { id: 'rocky', label: 'Rocky', mark: '🪨' },
]

function Field({ label, hint, children }: { label: ReactNode; hint?: string; children: ReactNode }) {
  return <label className="island-field"><span>{label}</span>{children}{hint && <small>{hint}</small>}</label>
}

function EditText({ label, value, onChange, limit = 600, multiline = false }: {
  label: string; value: string; onChange: (value: string) => void; limit?: number; multiline?: boolean
}) {
  return <Field label={label}>{multiline
    ? <textarea rows={3} maxLength={limit} value={value} onChange={(event) => onChange(event.target.value)} />
    : <input maxLength={limit} value={value} onChange={(event) => onChange(event.target.value)} />}</Field>
}

function Pick({ label, value, choices, onChange, placeholder = 'Choose an object' }: {
  label: string; value: string; choices: { id: string; name: string }[]; onChange: (id: string) => void; placeholder?: string
}) {
  return (
    <Field label={label}><select aria-label={label} value={value} onChange={(event) => onChange(event.target.value)}>
      <option value="">{placeholder}</option>
      {value && !choices.some(({ id }) => id === value) && <option value={value}>Removed object</option>}
      {choices.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
    </select></Field>
  )
}

function Chips<T extends string>({ label, value, options, onChange }: {
  label: string; value: T; options: { id: T; label: string; mark?: string }[]; onChange: (id: T) => void
}) {
  return (
    <div className="island-field" role="radiogroup" aria-label={label}>
      <span>{label}</span>
      <div className="island-chips">
        {options.map((option) => (
          <button key={option.id} type="button" role="radio" aria-checked={value === option.id} className={value === option.id ? 'on' : ''}
            onClick={() => onChange(option.id)}>{option.mark && <i>{option.mark}</i>}{option.label}</button>
        ))}
      </div>
    </div>
  )
}

const swatches: Record<'trees' | 'flowers' | 'rocks' | 'fabric', { id: string; label: string }[]> = {
  trees: [{ id: '#4f8f5f', label: 'Green' }, { id: '#2f5f4f', label: 'Pine' }, { id: '#8cc152', label: 'Spring' }, { id: '#e07b39', label: 'Autumn' },
    { id: '#e5484d', label: 'Red' }, { id: '#f2c14e', label: 'Gold' }, { id: '#f29bb8', label: 'Blossom' }, { id: '#b48be0', label: 'Lilac' }, { id: '#eef3f5', label: 'Snow' }],
  flowers: [{ id: '#f29bb8', label: 'Pink' }, { id: '#e5484d', label: 'Red' }, { id: '#f6a04d', label: 'Orange' }, { id: '#ffe066', label: 'Yellow' },
    { id: '#fbf7ef', label: 'White' }, { id: '#b48be0', label: 'Lilac' }, { id: '#6fa8f5', label: 'Blue' }],
  rocks: [{ id: '#8d9692', label: 'Grey' }, { id: '#5f7a88', label: 'Slate' }, { id: '#d8c39a', label: 'Sand' }, { id: '#c4704f', label: 'Clay' },
    { id: '#4d4f55', label: 'Dark' }, { id: '#e8e6e1', label: 'Chalk' }],
  fabric: [{ id: '#4fc3f7', label: 'Sky' }, { id: '#f06ba8', label: 'Pink' }, { id: '#ffd43b', label: 'Yellow' }, { id: '#69db7c', label: 'Mint' },
    { id: '#ff922b', label: 'Orange' }, { id: '#b48be0', label: 'Lilac' }, { id: '#e5484d', label: 'Red' }, { id: '#495057', label: 'Charcoal' }],
}

/** Ready-made colours plus a picker for any other colour. Empty means the island's own colours. */
function ColourPicker({ set, value, onChange }: { set: keyof typeof swatches; value?: string; onChange: (colour: string | undefined) => void }) {
  const custom = value !== undefined && !swatches[set].some(({ id }) => id === value)
  return (
    <div className="island-field" role="radiogroup" aria-label="Colour">
      <span>Colour</span>
      <div className="island-swatches">
        <button type="button" role="radio" aria-checked={value === undefined} className={'island-swatch auto' + (value === undefined ? ' on' : '')}
          title="Island colours" aria-label="Island colours" onClick={() => onChange(undefined)} />
        {swatches[set].map(({ id, label }) => (
          <button key={id} type="button" role="radio" aria-checked={value === id} className={'island-swatch' + (value === id ? ' on' : '')}
            style={{ background: id }} title={label} aria-label={label} onClick={() => onChange(id)} />
        ))}
        <label className={'island-swatch any' + (custom ? ' on' : '')} title="Any colour" style={custom ? { background: value } : undefined}>
          <input type="color" aria-label="Any colour" value={value ?? swatches[set][0].id} onChange={(event) => onChange(event.target.value)} />
        </label>
      </div>
    </div>
  )
}

/** A slider that previews while you drag and only writes to the blocks when you let go. */
function Size({ label, value, min, max, step = 0.1, unit = '', onCommit }: {
  label: string; value: number; min: number; max: number; step?: number; unit?: string; onCommit: (value: number) => void
}) {
  const [draft, setDraft] = useState(value)
  useEffect(() => setDraft(value), [value])
  const commit = () => { if (draft !== value) onCommit(draft) }
  return (
    <Field label={<>{label}<b>{draft}{unit}</b></>}>
      <input type="range" min={min} max={max} step={step} value={draft} onChange={(event) => setDraft(Number(event.target.value))}
        onPointerUp={commit} onKeyUp={commit} onBlur={commit} />
    </Field>
  )
}

function Dimension({ label, value, onCommit }: { label: string; value: number; onCommit: (value: number) => void }) {
  const [draft, setDraft] = useState(String(value))
  useEffect(() => setDraft(String(value)), [value])
  const commit = () => {
    const parsed = Number(draft)
    if (!draft.trim() || !Number.isFinite(parsed)) { setDraft(String(value)); return }
    const next = Math.max(2, Math.min(80, parsed))
    setDraft(String(next))
    if (next !== value) onCommit(next)
  }
  return <Field label={label}>
    <input type="number" min={2} max={80} step={0.5} value={draft} onChange={(event) => setDraft(event.target.value)} onBlur={commit}
      onKeyDown={(event: KeyboardEvent<HTMLInputElement>) => { if (event.key === 'Enter') event.currentTarget.blur() }} />
  </Field>
}

const layoutMarks: Record<string, string> = { cluster: '🌳', row: '➖', circle: '⭕', grid: '▦' }

/** How many, what kind and how they are laid out, for a group block. Each control writes straight to the block's fields. */
function GroupDetails({ object, onField }: { object: IslandObject; onField: (name: string, value: string | number) => void }) {
  if (!object.group || !isGroupKind(object.kind)) return null
  const kind = object.kind
  const { type, count, layout, gap, seed } = object.group
  const { types, mixed } = groupTypes[kind]
  return <>
    {(types.length > 1 || mixed) && <Chips label="Type" value={type}
      options={[...types.map(([label, id]) => ({ id: id as string, label })), ...(mixed ? [{ id: 'mixed', label: 'Mixed', mark: '🎲' }] : [])]}
      onChange={(next) => { onField('TYPE', next); onField('GAP', groupGap(kind, next)) }} />}
    <Size label="How many" value={count} min={groupCountRange[0]} max={groupCountRange[1]} step={1} onCommit={(value) => onField('COUNT', value)} />
    {count > 1 && <>
      <Chips label="Layout" value={layout} options={groupLayouts.map(([label, id]) => ({ id, label, mark: layoutMarks[id] }))}
        onChange={(next) => onField('LAYOUT', next)} />
      <Size label="Gap" value={gap} min={0} max={10} step={0.2} onCommit={(value) => onField('GAP', value)} />
      {(layout === 'cluster' || type === 'mixed') && <button type="button" className="toy-btn small" onClick={() => onField('SEED', (seed + 1) % 100)}>🎲 Shuffle</button>}
    </>}
  </>
}

function ObjectDetails({ object, onName, onDetails, onTurn, onSize, onField }: {
  object: IslandObject
  onName: (name: string) => void
  onDetails: (changes: Partial<IslandObject>) => void
  onTurn: (degrees: number) => void
  onSize: (radius: number) => void
  onField: (name: string, value: string | number) => void
}) {
  const building = buildingKinds.has(object.kind)
  const choices = object.choices
  const changeOption = (index: number, value: string) => {
    if (choices) onDetails({ choices: { ...choices, options: choices.options.map((option, i) => i === index ? value : option) } })
  }
  return (
    <>
      {!object.group && <EditText label="Name" value={object.name} onChange={onName} limit={60} />}
      <GroupDetails object={object} onField={onField} />
      {object.kind === 'lake' && <>
        <Chips label="Lake shape" value={object.lakeShape ?? 'round'}
          options={lakeShapes.map(([label, id]) => ({ id, label }))} onChange={(lakeShape) => onDetails({ lakeShape, outline: undefined })} />
        <Dimension label="Width" value={lakeWidth(object)} onCommit={(width) => onDetails({ width })} />
        <Dimension label="Depth" value={lakeDepth(object)} onCommit={(depth) => onDetails({ depth })} />
        <p className="island-tip">Drag the dots around the shore to make a custom outline. Choose a shape above to reset it.</p>
      </>}
      {radiusKinds[object.kind] && object.kind !== 'lake' && <Size label="Radius" value={object.size ?? radiusKinds[object.kind]} min={radiusMin(object.kind)} max={radiusMax(object.kind)} onCommit={onSize} />}
      {radiusKinds[object.kind] && <p className="island-tip">{radiusTips[object.kind]}</p>}
      {sportScales[object.kind] !== undefined && <>
        <Size label="Field size" value={Math.round(siteScale(object) * 100)} min={scaleRange[0] * 100} max={scaleRange[1] * 100} step={10} unit="%"
          onCommit={(percent) => onDetails({ scale: percent / 100 })} />
        <p className="island-tip">Make the ground bigger so it feels roomy when you walk on it with your character.</p>
      </>}
      {heightScaleKinds.has(object.kind) && <Size label="Height" value={Math.round((object.heightScale ?? 1) * 100)}
        min={75} max={200} step={5} unit="%" onCommit={(percent) => onDetails({ heightScale: percent / 100 })} />}
      {colourKinds[object.kind] && <ColourPicker set={colourKinds[object.kind]} value={object.colour}
        onChange={(colour) => onDetails({ colour })} />}
      {(turnable(object.kind) || object.group) && <Size label="Turn" value={object.turn ?? 0} min={0} max={345} step={15} unit="°" onCommit={onTurn} />}
      {!interactive(object) && <label className="island-check"><input type="checkbox" checked={!!object.marker}
        onChange={(event) => onDetails({ marker: event.target.checked || undefined })} /> Show on the island map</label>}
      {!object.group && <details className="island-more">
        <summary>Map arrival</summary>
        <label className="island-check"><input type="checkbox" checked={!!object.arrival}
          onChange={(event) => onDetails({ arrival: event.target.checked ? { x: 0, z: 3 } : undefined })} /> Add a map destination</label>
        {object.arrival && <>
          <Size label="Arrival left / right" value={object.arrival.x} min={-30} max={30}
            onCommit={(x) => onDetails({ arrival: { x, z: object.arrival!.z } })} />
          <Size label="Arrival back / front" value={object.arrival.z} min={-30} max={30}
            onCommit={(z) => onDetails({ arrival: { x: object.arrival!.x, z } })} />
        </>}
      </details>}
      {building && <p className="island-tip">{object.kind === 'gate' ? 'The sign shows this name. ' : ''}Write a message and players can walk up and read it, like the places on the main island. Leave it empty and it is just scenery.</p>}
      {(interactive(object) || building || object.arrival) && <>
        <EditText label={object.kind === 'keeper' ? 'What they say' : building ? 'Message (optional)' : 'What the player reads'} value={object.text} onChange={(text) => onDetails({ text })} multiline />
        {(object.kind === 'booking' || object.kind === 'keeper') && <Field label={object.kind === 'keeper' ? 'Booking services (optional)' : 'Services (comma separated)'}>
          <input key={object.id} maxLength={240} defaultValue={(object.services ?? []).join(', ')} onBlur={(event) => {
            const services = [...new Set(event.target.value.split(',').map((option) => option.trim().slice(0, 60)).filter(Boolean))].slice(0, 8)
            event.target.value = services.join(', ')
            if (services.join(', ') !== (object.services ?? []).join(', ')) onDetails({ services })
          }} />
        </Field>}
        {object.kind !== 'booking' && (!building || object.text.trim() !== '') && !usedOnOpen(object) && <EditText label="Button label" value={object.action} onChange={(action) => onDetails({ action })} limit={80} />}
        {object.kind !== 'booking' && (!building || object.text.trim() !== '') && <details className="island-more">
          <summary>More options</summary>
          <EditText label="After using it" value={object.result} onChange={(result) => onDetails({ result })} multiline />
          <EditText label="Hint while locked" value={object.locked ?? ''} onChange={(locked) => onDetails({ locked })} />
          <label className="island-check"><input type="checkbox" checked={!!choices}
            onChange={(event) => onDetails({ choices: event.target.checked ? { options: ['First choice', 'Second choice', 'Third choice'], answer: 0 } : undefined })} /> Ask the player to choose</label>
          {choices && <>
            {choices.options.map((value, i) => <EditText key={i} label={'Choice ' + (i + 1)} value={value} limit={80} onChange={(text) => changeOption(i, text)} />)}
            <Pick label="Correct choice" value={String(choices.answer)} choices={choices.options.map((option, i) => ({ id: String(i), name: option || 'Choice ' + (i + 1) }))}
              placeholder="Choose an answer" onChange={(answer) => { if (answer !== '') onDetails({ choices: { ...choices, answer: Number(answer) } }) }} />
          </>}
        </details>}
      </>}
    </>
  )
}

function RuleDetails({ rule, map, onChange }: { rule: IslandRule; map: IslandProjectMap; onChange: (rule: IslandRule) => void }) {
  if (rule.kind === 'sit') return <>
    <Pick label="Seat" value={rule.target} choices={map.objects.filter(({ kind }) => seatKinds[kind])} placeholder="Choose a bench, bean bag…"
      onChange={(target) => onChange({ ...rule, target })} />
    <p className="island-tip">Walk up to this seat and press F to sit down; press F again or walk away to stand up.</p>
  </>
  if (rule.kind === 'jump') return <p className="island-tip">Press Space to jump while exploring this island.</p>
  const objects = map.objects.filter(interactive)
  const triggers = objects.filter((object) => object.id !== rule.target)
  return (
    <>
      {rule.kind === 'unlock' && <Pick label="Unlock" value={rule.target} choices={[...map.bridges, ...objects]}
        placeholder="Choose a bridge or object" onChange={(target) => onChange({ ...rule, target, after: rule.after.filter((id) => id !== target) })} />}
      <Pick label="After using" value={rule.after[0] ?? ''} choices={triggers}
        onChange={(id) => onChange({ ...rule, after: id ? [id, ...rule.after.slice(1).filter((other) => other !== id)] : [] })} />
      {rule.after[0] && <Pick label="And also using" value={rule.after[1] ?? ''} choices={triggers.filter(({ id }) => id !== rule.after[0])}
        placeholder="No second object" onChange={(id) => onChange({ ...rule, after: id ? [rule.after[0], id] : [rule.after[0]] })} />}
    </>
  )
}

const ruleNames: Record<IslandRule['kind'], string> = { unlock: 'Unlock rule', finish: 'Finish rule', sit: 'Sit rule', jump: 'Jump rule' }
const clampWorld = (value: number) => Math.max(-200, Math.min(200, value))
const islandOf = (workspace: Blockly.Workspace) => workspace.getBlocksByType(landBlock, true)[0] ?? null

function BlockWorkspace({ title, map, editor, fieldside, capture, captureCover, onChange }: Props) {
  const host = useRef<HTMLDivElement>(null)
  const binRef = useRef<HTMLButtonElement>(null)
  const ws = useRef<Blockly.WorkspaceSvg | null>(null)
  const controls = useRef<PreviewControls | null>(null)
  useEffect(() => {
    captureCover.current = () => controls.current?.cover()
    return () => { captureCover.current = null }
  }, [captureCover])
  const initial = useRef({ map, editor })
  const onChangeRef = useRef(onChange)
  onChangeRef.current = onChange
  const resizing = useRef<{ x: number; width: number } | null>(null)
  const regroupTimer = useRef(0)
  const selectedRef = useRef('island')
  const [fontsReady, setFontsReady] = useState(false)
  const [layout, setLayout] = useState(loadLayout)
  const [wide, setWide] = useState(false)
  const [cardOpen, setCardOpen] = useState(() => window.innerWidth >= 1100)
  const [viewport, setViewport] = useState(window.innerWidth)
  const [selectedId, setSelectedId] = useState('island')
  selectedRef.current = selectedId
  const [ready, setReady] = useState(false)
  const [placing, setPlacing] = useState<'start' | 'end' | null>(null)
  const [editingOutline, setEditingOutline] = useState(false)
  const [adding, setAdding] = useState(false)
  const [tab, setTab] = useState(islandBlockLibrary[0].id)
  const [query, setQuery] = useState('')
  const [compost, setCompost] = useState<CompostState>('idle')
  const [rail, setRail] = useState<Record<string, HTMLElement>>({})
  const sceneMap = useMemo(() => playableIsland(title, map, { ambientParticles: !fieldside }), [title, map, fieldside])
  // The drawer never takes the room the map needs.
  const limit = Math.max(320, Math.min(860, viewport - 28 - (cardOpen ? cardWidth + 28 : 0) - 340))
  const drawerWidth = clampDrawer(wide ? Math.max(layout.width, 720) : layout.width, limit)

  useEffect(() => {
    const onResize = () => setViewport(window.innerWidth)
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])
  useEffect(() => { loadFonts().then(() => setFontsReady(true)) }, [])
  useEffect(() => { try { localStorage.setItem(layoutKey, JSON.stringify(layout)) } catch { /* layout just won't be remembered */ } }, [layout])
  useEffect(() => { setEditingOutline(false) }, [selectedId])

  function sync(workspace: Blockly.WorkspaceSvg) {
    const snapshot = readIsland(workspace, initial.current.map)
    Blockly.Events.disable()
    try {
      for (const rule of snapshot.rules) {
        const block = workspace.getBlockById(rule.id)
        for (const [name, value] of Object.entries(ruleLabels(rule, snapshot))) {
          if (block?.getFieldValue(name) !== value) block?.setFieldValue(value, name)
        }
      }
    } finally { Blockly.Events.enable() }
    onChangeRef.current(snapshot, Blockly.serialization.workspaces.save(workspace))
    return snapshot
  }

  useEffect(() => {
    if (!fontsReady || !host.current) return
    registerIslandBlocks()
    const workspace = Blockly.inject(host.current, {
      toolbox: islandToolbox, theme: islandTheme(), renderer: 'zelos', sounds: false, trashcan: false,
      grid: { spacing: 28, length: 2, colour: '#e3d9bd', snap: true }, move: { scrollbars: true, drag: true, wheel: false },
      zoom: { controls: false, wheel: true, startScale: 0.78, minScale: 0.35, maxScale: 1.6, scaleSpeed: 1.15 },
    })
    ws.current = workspace
    const toolbox = workspace.getToolbox() as Blockly.Toolbox
    const hosts: Record<string, HTMLElement> = {}
    for (const id of Object.keys(railIcons)) {
      const div = (toolbox.getToolboxItemById(id) as Blockly.ToolboxCategory | null)?.getDiv()
      const row = div?.querySelector('.blocklyToolboxCategory')
      if (!div || !row) continue
      div.classList.add('lp-cat', `lp-cat-${id}`)
      const tile = document.createElement('span')
      tile.className = 'lp-cat-tile'
      row.prepend(tile)
      hosts[id] = tile
    }
    setRail(hosts)
    const bin = binRef.current ? new CompostBin(binRef.current, setCompost) : null
    if (bin) workspace.getComponentManager().addComponent({
      component: bin, weight: 1,
      capabilities: [Blockly.ComponentManager.Capability.DELETE_AREA, Blockly.ComponentManager.Capability.DRAG_TARGET],
    })
    const fallback = islandWorkspaceState(initial.current.map)
    try {
      Blockly.serialization.workspaces.load(initial.current.editor ? migrateLakeBlocks(initial.current.editor) : fallback, workspace)
      if (!workspace.getBlockById('island')) throw new Error('Missing island block')
    } catch { Blockly.serialization.workspaces.load(fallback, workspace) }
    let updatedFieldside = false
    if (fieldside) {
      Blockly.Events.disable()
      try {
        for (const id of retiredFieldsidePlanterIds) {
          const block = workspace.getBlockById(id)
          if (block?.type !== 'island_object_flowerbed') continue
          block.dispose(true)
          updatedFieldside = true
        }
        const shelter = workspace.getBlockById('green-gazebo')
        const position = shelter && fieldsideShelterUpdate(readIsland(workspace, initial.current.map))
        if (shelter && position) {
          setBlockPoint(shelter, position)
          updatedFieldside = true
        }
      } finally { Blockly.Events.enable() }
    }
    regroupIsland(workspace)
    focusIsland(workspace, workspace.getBlockById(selectedRef.current) ?? islandOf(workspace))
    workspace.clearUndo()
    const observer = new ResizeObserver(() => Blockly.svgResize(workspace))
    observer.observe(host.current)
    // A piece follows the island it sits on: after its position changes, move its block under that island.
    const regroupSoon = () => {
      window.clearTimeout(regroupTimer.current)
      regroupTimer.current = window.setTimeout(() => {
        if (workspace.isDragging() || Blockly.WidgetDiv.isVisible()) return regroupSoon()
        if (!regroupIsland(workspace)) return
        focusIsland(workspace, workspace.getBlockById(selectedRef.current))
        sync(workspace)
      }, 450)
    }
    const settle = () => window.setTimeout(() => {
      if (workspace.isDragging()) return
      focusIsland(workspace, workspace.getBlockById(selectedRef.current))
    }, 0)
    const listener = (event: Blockly.Events.Abstract) => {
      // Every island stays open while a block is being carried or picked, so any of them can take it.
      if (event.type === Blockly.Events.TOOLBOX_ITEM_SELECT) openIslands(workspace)
      if (event.type === Blockly.Events.BLOCK_DRAG) {
        if ((event as Blockly.Events.BlockDrag).isStart) openIslands(workspace)
        else settle()
      }
      if (event.type === Blockly.Events.BLOCK_MOVE) {
        const moved = (event as Blockly.Events.BlockMove).blockId
        window.setTimeout(() => {
          const block = moved ? workspace.getBlockById(moved) : null
          if (block && snapToIsland(block)) { focusIsland(workspace, block); sync(workspace) }
        }, 0)
      }
      if (event.type === Blockly.Events.BLOCK_CHANGE) {
        const change = event as Blockly.Events.BlockChange
        if (change.element === 'field' && change.name === 'SHAPE') {
          const block = change.blockId ? workspace.getBlockById(change.blockId) : null
          if (block) {
            const data = blockDetails<Record<string, unknown>>(block)
            if ('outline' in data) { delete data.outline; block.data = JSON.stringify(data) }
          }
        }
        if (change.element === 'field' && ['X', 'Z', 'WIDTH', 'DEPTH'].includes(change.name ?? '')) regroupSoon()
      }
      if (event.type === Blockly.Events.SELECTED) {
        const id = (event as Blockly.Events.Selected).newElementId
        if (id && workspace.getBlockById(id) && id !== selectedRef.current) { selectedRef.current = id; setSelectedId(id); setPlacing(null); setCardOpen(true) }
      }
      if (!event.isUiEvent && !workspace.isDragging()) sync(workspace)
    }
    workspace.addChangeListener(listener)
    capture.current = () => sync(workspace)
    if (updatedFieldside) sync(workspace)
    setReady(true)
    return () => { window.clearTimeout(regroupTimer.current); capture.current = null; observer.disconnect(); bin?.dispose(); workspace.dispose(); ws.current = null }
  }, [fontsReady])

  const selected = ready && ws.current ? ws.current.getBlockById(selectedId) ?? ws.current.getBlockById('island') : null
  const positionable = selected && !isRuleBlock(selected)
  const selectedPoint = positionable ? blockPoint(selected) : null
  const selectedEnd = selected && isSpanBlock(selected) ? blockPoint(selected, 'TX', 'TZ') : null
  const followers: string[] = []
  if (selected?.type === landBlock) {
    const index = map.land.findIndex(({ id }) => id === selected.id)
    if (index >= 0) {
      followers.push(...map.objects.filter((piece) => nearestLand(map.land, piece) === index).map(({ id }) => id))
      if (nearestLand(map.land, map.spawn) === index) followers.push('island')
    }
  }
  const owners = (point: Point) => nearestLand(map.land, point)
  const pieces = [{ id: 'island', name: 'Island settings', group: 'Story' },
    ...map.land.flatMap(({ id, terrain = 'meadow' }, index) => {
      const group = `Land ${index + 1} · ${terrain === 'plain' ? 'bare' : terrain}`
      return [{ id, name: 'Land ' + (index + 1), group },
        ...[...map.bridges, ...(map.rivers ?? []), ...(map.roads ?? [])].filter(({ from }) => owners(from) === index).map(({ id: bridge, name }) => ({ id: bridge, name, group })),
        ...map.objects.filter((object) => owners(object) === index).map(({ id: object, name }) => ({ id: object, name, group }))]
    }),
    ...[...[...map.bridges, ...(map.rivers ?? []), ...(map.roads ?? [])].filter(({ from }) => owners(from) < 0), ...map.objects.filter((object) => owners(object) < 0)]
      .map(({ id, name }) => ({ id, name, group: 'Between islands' })),
    ...map.rules.map((rule, index) => ({ id: rule.id, name: ruleNames[rule.kind] + ' ' + (index + 1), group: 'Rules' }))]
  const attached = !!selected && pieces.some(({ id }) => id === selected.id)

  function select(id: string) {
    if (!id) return
    selectedRef.current = id
    setSelectedId(id)
    setPlacing(null)
    setCardOpen(true)
    const block = ws.current?.getBlockById(id)
    if (block instanceof Blockly.BlockSvg && ws.current) {
      focusIsland(ws.current, block)
      ws.current.centerOnBlock(id, true)
      block.select()
    }
  }

  function addBlock(key: string) {
    const workspace = ws.current
    const root = workspace?.getBlockById('island')
    const entry = islandBlockLibrary.flatMap(({ blocks }) => blocks).find((item) => item.key === key)
    if (!workspace || !root || !entry) return
    let tail = root.getInputTargetBlock(entry.section)
    while (tail?.getNextBlock()) tail = tail.getNextBlock()
    const connection = tail ? tail.nextConnection : root.getInput(entry.section)?.connection
    if (!connection) return
    const at = controls.current?.center() ?? { x: 0, z: 0 }
    Blockly.Events.setGroup(true)
    let block: Blockly.BlockSvg
    try {
      block = workspace.newBlock(entry.type)
      block.initSvg()
      block.render()
      connection.connect(block.previousConnection!)
      for (const [name, value] of Object.entries(entry.fields ?? {})) block.setFieldValue(value, name)
      if (isSpanBlock(block)) {
        setBlockPoint(block, { x: at.x - 3, z: at.z })
        setBlockPoint(block, { x: at.x + 3, z: at.z }, 'TX', 'TZ')
      } else if (!isRuleBlock(block)) setBlockPoint(block, at)
    } finally { Blockly.Events.setGroup(false) }
    regroupIsland(workspace)
    focusIsland(workspace, block)
    workspace.hideChaff()
    workspace.centerOnBlock(block.id, true)
    block.select()
    setSelectedId(block.id)
    setPlacing(null)
    setCardOpen(true)
    setAdding(false)
    sync(workspace)
  }

  function setStart() {
    select('island')
    setPlacing('start')
  }

  function remove() {
    const block = selected
    const workspace = ws.current
    if (!block || !workspace || block.id === 'island' || !block.isDeletable()) return
    block.dispose(true)
    setSelectedId('island')
    sync(workspace)
  }

  function place(point: Point) {
    const block = selected
    const workspace = ws.current
    if (!block || !workspace || !placing || !positionable) return
    Blockly.Events.setGroup(true)
    try {
      if (placing === 'end') setBlockPoint(block, point, 'TX', 'TZ')
      else setBlockPoint(block, point)
    } finally { Blockly.Events.setGroup(false) }
    sync(workspace)
    setPlacing(isSpanBlock(block) && placing === 'start' ? 'end' : null)
  }

  function finishDrag(point: Point, end: boolean, id: string) {
    const workspace = ws.current
    const block = workspace?.getBlockById(id)
    if (!block || !workspace || isRuleBlock(block)) return
    const before = blockPoint(block, end ? 'TX' : 'X', end ? 'TZ' : 'Z')
    Blockly.Events.setGroup(true)
    try {
      setBlockPoint(block, point, end ? 'TX' : 'X', end ? 'TZ' : 'Z')
      if (block.type === landBlock) carryWithIsland(workspace, block, { x: point.x - before.x, z: point.z - before.z })
    } finally { Blockly.Events.setGroup(false) }
    sync(workspace)
    if (placing) setPlacing(isSpanBlock(block) && !end ? 'end' : null)
  }

  /** Moving an island takes everything standing on it along, including the start flag and bridge ends. */
  function carryWithIsland(workspace: Blockly.WorkspaceSvg, land: Blockly.Block, delta: Point) {
    const index = map.land.findIndex(({ id }) => id === land.id)
    if (index < 0) return
    const on = (point: Point) => nearestLand(map.land, point) === index
    const shift = (block: Blockly.Block, x: string, z: string) => {
      const point = blockPoint(block, x, z)
      if (on(point)) setBlockPoint(block, { x: clampWorld(point.x + delta.x), z: clampWorld(point.z + delta.z) }, x, z)
    }
    for (const piece of workspace.getAllBlocks(false)) {
      if (isObjectBlock(piece)) shift(piece, 'X', 'Z')
      else if (isSpanBlock(piece)) { shift(piece, 'X', 'Z'); shift(piece, 'TX', 'TZ') }
    }
    const start = workspace.getBlockById('island')
    if (start) shift(start, 'X', 'Z')
  }

  function saveData(data: object) {
    if (!selected || !ws.current) return
    selected.data = JSON.stringify(data)
    sync(ws.current)
  }

  function setIslandShape(shape: IslandShape) {
    if (!selected || !ws.current) return
    const data = blockDetails<Record<string, unknown>>(selected)
    delete data.outline
    selected.data = JSON.stringify(data)
    selected.setFieldValue(shape, 'SHAPE')
    sync(ws.current)
  }

  function saveBlockDetails(id: string, changes: Record<string, unknown>) {
    const workspace = ws.current
    const block = workspace?.getBlockById(id)
    if (!workspace || !block) return
    block.data = JSON.stringify({ ...blockDetails<Record<string, unknown>>(block), ...changes })
    sync(workspace)
  }

  function toggleDrawer(open = !layout.open) { setLayout((current) => ({ ...current, open })) }
  function startResize(event: PointerEvent<HTMLDivElement>) {
    event.preventDefault()
    event.currentTarget.setPointerCapture(event.pointerId)
    resizing.current = { x: event.clientX, width: drawerWidth }
    setWide(false)
  }
  function resize(event: PointerEvent<HTMLDivElement>) {
    const start = resizing.current
    if (start) setLayout((current) => ({ ...current, width: clampDrawer(start.width + event.clientX - start.x, limit) }))
  }
  function resizeKey(event: KeyboardEvent<HTMLDivElement>) {
    const step = event.shiftKey ? 80 : 24
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault()
      setWide(false)
      setLayout((current) => ({ ...current, width: clampDrawer(drawerWidth + (event.key === 'ArrowRight' ? step : -step), limit) }))
    } else if (event.key === 'Enter') toggleDrawer(false)
  }

  const kind = selected?.type === worldStart ? 'Story & start' : selected?.type === landBlock ? 'Land' : selected?.type === bridgeBlock ? 'Bridge' : selected?.type === riverBlock ? 'River' : selected?.type === roadBlock ? 'Road'
    : selected && isObjectBlock(selected) ? (objectFromBlock(selected).kind === 'keeper' ? 'Character' : buildingKinds.has(objectFromBlock(selected).kind) ? 'Building · ' + objectLabels[objectFromBlock(selected).kind] : objectLabels[objectFromBlock(selected).kind])
      : selected && isRuleBlock(selected) ? 'Rule' : 'Piece'
  const heading = pieces.find(({ id }) => id === selected?.id)?.name ?? 'Loose block'

  let inspector: ReactNode = null
  if (selected?.type === worldStart) inspector = <>
    <Field label="World"><select aria-label="World" value={String(selected.getFieldValue('THEME'))}
      onChange={(event) => selected.setFieldValue(event.target.value, 'THEME')}>
      {Object.values(expeditions).map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
    </select></Field>
    <Field label="Explorer"><select aria-label="Explorer" value={String(selected.getFieldValue('PLAYER'))}
      onChange={(event) => selected.setFieldValue(event.target.value, 'PLAYER')}>
      {Object.entries(characterLooks).map(([id, { name }]) => <option key={id} value={id}>{name}</option>)}
    </select></Field>
    <Size label="Starting direction" value={Number(selected.getFieldValue('TURN'))} min={0} max={360} step={15} unit="°"
      onCommit={(degrees) => selected.setFieldValue(degrees, 'TURN')} />
    <label className="island-check"><input type="checkbox" checked={!!map.startInMap}
      onChange={(event) => saveData({ ...blockDetails<IslandProjectMap>(selected), startInMap: event.target.checked || undefined })} /> Open the map for visitors</label>
    <EditText label="Story introduction" value={map.intro} onChange={(intro) => saveData({ ...blockDetails<IslandProjectMap>(selected), intro })} multiline />
    <EditText label="Story ending" value={map.ending} onChange={(ending) => saveData({ ...blockDetails<IslandProjectMap>(selected), ending })} limit={100} />
  </>
  else if (selected?.type === landBlock) inspector = <>
    <Chips label="Island type" value={(String(selected.getFieldValue('STYLE')) || 'auto') as IslandStyle | 'auto'} options={styleChoices}
      onChange={(id) => selected.setFieldValue(id, 'STYLE')} />
    <Chips label="Shape" value={String(selected.getFieldValue('SHAPE')) as IslandShape} options={shapeChoices}
      onChange={setIslandShape} />
    <Chips label="Terrain" value={String(selected.getFieldValue('TERRAIN')) as IslandTerrain} options={terrainChoices}
      onChange={(id) => selected.setFieldValue(id, 'TERRAIN')} />
    <Chips label="Shore" value={selected.getFieldValue('TRACK') === 'track' ? 'track' : 'none'} options={shoreChoices}
      onChange={(id) => selected.setFieldValue(id, 'TRACK')} />
    {String(selected.getFieldValue('TERRAIN')) !== 'plain' && <>
      <Chips label="Scenery on this island" value={(String(selected.getFieldValue('AMOUNT')) || 'normal') as SceneryAmount} options={amountChoices}
        onChange={(id) => selected.setFieldValue(id, 'AMOUNT')} />
      <button type="button" className="toy-btn small island-shuffle"
        onClick={() => selected.setFieldValue((Number(selected.getFieldValue('SEED')) + 1) % 100, 'SEED')}><Shuffle size={14} /> Shuffle the scenery</button>
    </>}
    <Size label="Width" value={Number(selected.getFieldValue('WIDTH'))} min={4} max={160} onCommit={(value) => selected.setFieldValue(value, 'WIDTH')} />
    <Size label="Depth" value={Number(selected.getFieldValue('DEPTH'))} min={4} max={160} onCommit={(value) => selected.setFieldValue(value, 'DEPTH')} />
    <button type="button" className={'toy-btn small' + (editingOutline ? ' pressed' : '')} aria-pressed={editingOutline}
      onClick={() => setEditingOutline(!editingOutline)}><Maximize2 size={14} /> {editingOutline ? 'Done editing outline' : 'Edit island outline'}</button>
    <p className="island-tip">{editingOutline ? 'Drag the dots around the shore to make a custom outline. ' : ''}Leave water between islands, then join them with a bridge.</p>
  </>
  else if (selected?.type === riverBlock) inspector = <>
    <EditText label="River name" limit={60} value={String(selected.getFieldValue('NAME'))} onChange={(name) => selected.setFieldValue(name, 'NAME')} />
    <Size label="Width" value={Number(selected.getFieldValue('WIDTH'))} min={1} max={8} onCommit={(value) => selected.setFieldValue(value, 'WIDTH')} />
    <p className="island-tip">Drag the blue dots to bend the river, or drag the yellow source and orange mouth. Add a bridge to cross it.</p>
  </>
  else if (selected?.type === roadBlock) inspector = <>
    <EditText label="Road name" limit={60} value={String(selected.getFieldValue('NAME'))} onChange={(name) => selected.setFieldValue(name, 'NAME')} />
    <Chips label="Style" value={selected.getFieldValue('STYLE') as PathStyle} options={pathStyles.map(([label, id]) => ({ id, label, mark: pathMarks[id] }))}
      onChange={(style) => selected.setFieldValue(style, 'STYLE')} />
    <Size label="Width" value={Number(selected.getFieldValue('WIDTH'))} min={0.8} max={4} onCommit={(value) => selected.setFieldValue(value, 'WIDTH')} />
    <p className="island-tip">Drag the blue dots to bend the road, or drag the yellow start and orange finish.</p>
  </>
  else if (selected?.type === bridgeBlock) inspector = <>
    <EditText label="Bridge name" limit={60} value={String(selected.getFieldValue('NAME'))} onChange={(name) => selected.setFieldValue(name, 'NAME')} />
    <Chips label="Style" value={selected.getFieldValue('STYLE') as BridgeStyle} options={bridgeStyles.map(([label, id]) => ({ id, label, mark: bridgeMarks[id] }))}
      onChange={(style) => selected.setFieldValue(style, 'STYLE')} />
    <p className="island-tip">Drag the yellow end to move the start and the orange end to move the finish.</p>
  </>
  else if (selected && isObjectBlock(selected)) {
    const object = objectFromBlock(selected)
    const { id, name, kind: objectKind, character, x, z, turn, size, group, ...details } = object
    inspector = <ObjectDetails key={id} object={{ ...object, name: String(selected.getFieldValue('NAME')) }} onName={(value) => selected.setFieldValue(value, 'NAME')}
      onDetails={(changes) => saveData({ ...details, ...changes })}
      onTurn={(degrees) => selected.setFieldValue(degrees, 'TURN')}
      onSize={(radius) => selected.setFieldValue(radius, 'SIZE')}
      onField={(name, value) => selected.setFieldValue(value, name)} />
  } else if (selected && isRuleBlock(selected)) inspector =
    <RuleDetails rule={ruleFromBlock(selected)} map={map} onChange={({ target, after }) => saveData({ target, after })} />

  const groups = [...new Set(pieces.map(({ group }) => group))]
  const spaces = { '--drawer-w': `${drawerWidth}px`, '--drawer-space': layout.open ? `${drawerWidth + 28}px` : '0px',
    '--card-space': cardOpen ? `${cardWidth + 28}px` : '0px' } as CSSProperties

  return (
    <div className={'island-shell' + (layout.open ? ' drawer-open' : '')} style={spaces}>
      <div className="island-stage-view">
        <div className={'island-preview-frame' + (placing ? ' placing' : '')}>
          <IslandPreview map={sceneMap} look={characterLooks[map.player].look} selected={selectedPoint} selectedId={selected?.id ?? 'island'} selectedEnd={selectedEnd} followers={followers} placing={!!placing} editingIslandOutline={editingOutline} controls={controls}
            onPlace={place} onDragEnd={finishDrag} onOutlineChange={(id, outline) => saveBlockDetails(id, { outline })}
            onPathChange={(id, points) => saveBlockDetails(id, { points })} onSelect={select} />
        </div>
        {placing && <p className="island-placement" role="status">{selected && isSpanBlock(selected)
          ? (placing === 'start' ? 'Click the start' : 'Click the end')
          : selected?.type === worldStart ? 'Click where the explorer starts' : 'Click where this should go'}</p>}
        <button type="button" className="toy-btn small island-start-btn" onClick={setStart}><Flag size={14} /> Set start point</button>
        <div className="lp-dock island-view-dock" role="toolbar" aria-label="Map view">
          <button type="button" title="Zoom out" aria-label="Zoom out the map" onClick={() => controls.current?.zoomBy(1 / 1.3)}><ZoomOut size={16} /></button>
          <button type="button" title="Zoom in" aria-label="Zoom in on the map" onClick={() => controls.current?.zoomBy(1.3)}><ZoomIn size={16} /></button>
          <i />
          <button type="button" title="Turn left" aria-label="Turn the map left" onClick={() => controls.current?.turn(-Math.PI / 4)}><RotateCcw size={16} /></button>
          <button type="button" title="Turn right" aria-label="Turn the map right" onClick={() => controls.current?.turn(Math.PI / 4)}><RotateCw size={16} /></button>
          <i />
          <button type="button" title="Fit the whole map and reset the view" aria-label="Fit the whole map" onClick={() => controls.current?.fit()}><Scan size={16} /></button>
        </div>
        <p className="island-hints"><b>Click</b> to select · <b>drag</b> a piece to move it · <b>right-drag</b> to turn · <b>scroll</b> to zoom · <b>drag</b> to pan</p>
      </div>

      {!layout.open && <button type="button" className="toy-btn island-open-blocks" onClick={() => toggleDrawer(true)}><PanelLeftOpen size={16} /> Blocks</button>}
      <section className="lp-drawer island-drawer" aria-label="Island blocks" aria-hidden={!layout.open} inert={!layout.open}>
        <div className="drawer-head">
          <span className="drawer-title"><Puzzle size={17} /> Blocks</span>
          <span className="pg-count">{pieces.length - 1} pieces</span>
          <button type="button" className={'toy-btn small' + (adding ? ' pressed' : '')} aria-expanded={adding} onClick={() => setAdding(!adding)}><Plus size={15} /> Add</button>
          <button type="button" className="toy-btn small icon" title={wide ? 'Make narrower' : 'Make wider'} aria-label={wide ? 'Make the blocks panel narrower' : 'Make the blocks panel wider'}
            onClick={() => setWide(!wide)}>{wide ? <Minimize2 size={15} /> : <Maximize2 size={15} />}</button>
          <button type="button" className="toy-btn small icon" title="Hide blocks" aria-label="Hide the blocks panel" onClick={() => toggleDrawer(false)}><ChevronLeft size={16} /></button>
        </div>
        {adding && (
          <div className="island-palette" aria-label="Add a block">
            <label className="island-search">
              <Search size={15} />
              <input type="search" placeholder="Search pieces…" aria-label="Search pieces" value={query} onChange={(event) => setQuery(event.target.value)} />
            </label>
            {!query.trim() && <div className="island-tabs" role="tablist" aria-label="Piece groups">
              {islandBlockLibrary.map(({ id, short }) => {
                const Icon = railIcons[id as keyof typeof railIcons]
                return <button key={id} type="button" role="tab" aria-selected={tab === id} className={`island-tab island-tab-${id}` + (tab === id ? ' on' : '')}
                  onClick={() => setTab(id)}><Icon size={16} strokeWidth={2.2} /><span>{short}</span></button>
              })}
            </div>}
            {(() => {
              const needle = query.trim().toLowerCase()
              const shown = needle
                ? islandBlockLibrary.flatMap(({ name, blocks }) => blocks.filter(({ label }) => label.toLowerCase().includes(needle)).map((entry) => ({ ...entry, group: name })))
                : islandBlockLibrary.find(({ id }) => id === tab)!.blocks
              if (!shown.length) return <span className="island-none">Nothing called “{query.trim()}”.</span>
              const headings = [...new Set(shown.map(({ group }) => group ?? ''))]
              return <div className="island-add-list" role={needle ? undefined : 'tabpanel'}>
                {headings.map((heading) => <section key={heading || 'all'} className="island-add-group">
                  {heading && <h4>{heading}</h4>}
                  <div className="island-add-grid">
                    {shown.filter(({ group }) => (group ?? '') === heading).map(({ key, label, icon }) => (
                      <button key={key} type="button" className="island-add-tile" onClick={() => addBlock(key)}>
                        <span className="island-add-icon" aria-hidden="true">{icon}</span><span>{label}</span>
                      </button>
                    ))}
                  </div>
                </section>)}
              </div>
            })()}
            <p>New pieces appear in the middle of your view. Drag them where you like.</p>
          </div>
        )}
        <div className="lp-blockly-wrap">
          <div ref={host} className="lp-blockly pg-blockly island-blockly" />
          <div className="lp-dock" role="toolbar" aria-label="Editor tools">
            <button type="button" title="Undo" aria-label="Undo" onClick={() => ws.current?.undo(false)}><Undo2 size={16} /></button>
            <button type="button" title="Redo" aria-label="Redo" onClick={() => ws.current?.undo(true)}><Redo2 size={16} /></button>
            <i />
            <button type="button" title="Zoom out" aria-label="Zoom out blocks" onClick={() => ws.current?.zoomCenter(-1)}><ZoomOut size={16} /></button>
            <button type="button" title="Zoom in" aria-label="Zoom in blocks" onClick={() => ws.current?.zoomCenter(1)}><ZoomIn size={16} /></button>
            <button type="button" title="Tidy up" aria-label="Tidy up blocks" onClick={() => ws.current?.cleanUp()}><WandSparkles size={16} /></button>
          </div>
          <button ref={binRef} type="button" className={`lp-compost ${compost}`} tabIndex={-1} title="Drop blocks here to remove them" aria-label="Compost bin">
            <Recycle size={19} /><span>{compost === 'hover' ? 'Drop to compost' : compost === 'munch' ? 'Composted!' : 'Compost'}</span>
          </button>
        </div>
        <div className="island-splitter" role="separator" aria-orientation="vertical" aria-label="Resize the blocks panel" aria-valuenow={drawerWidth}
          aria-valuemin={320} aria-valuemax={limit} tabIndex={0} onPointerDown={startResize} onPointerMove={resize}
          onPointerUp={() => { resizing.current = null }} onPointerCancel={() => { resizing.current = null }} onKeyDown={resizeKey}
          onDoubleClick={() => setWide(!wide)}><span /></div>
      </section>

      {cardOpen ? (
        <aside className="island-card" aria-label="Selected piece" style={{ '--course': expeditions[map.theme].accent } as CSSProperties}>
          <button type="button" className="card-close" aria-label="Hide details" onClick={() => { setCardOpen(false); setEditingOutline(false) }}><X size={16} /></button>
          <p className="card-eyebrow">{kind}</p>
          <h2>{heading}</h2>
          {positionable && selectedPoint && (
            <div className="island-where">
              <span>{selected && isSpanBlock(selected) && selectedEnd
                ? `from ${selectedPoint.x}, ${selectedPoint.z} → ${selectedEnd.x}, ${selectedEnd.z}`
                : `${selected?.type === worldStart ? 'start' : 'at'} ${selectedPoint.x}, ${selectedPoint.z}`}</span>
              <button className="toy-btn small" type="button" aria-pressed={!!placing} onClick={() => setPlacing(placing ? null : 'start')}>
                <Crosshair size={14} /> {placing ? 'Cancel' : 'Click to place'}</button>
            </div>
          )}
          {selected && !attached && <p className="island-tip" role="status">Snap this block into its section on the island block to build it.</p>}
          <div className="island-fields">{inspector}</div>
          <details className="island-pieces">
            <summary>All pieces ({pieces.length})</summary>
            {groups.map((group) => (
              <div key={group}>
                <h3>{group}</h3>
                <ul>{pieces.filter((piece) => piece.group === group).map((piece) => (
                  <li key={piece.id}><button type="button" aria-current={piece.id === selected?.id} onClick={() => select(piece.id)}>{piece.name}</button></li>
                ))}</ul>
              </div>
            ))}
          </details>
          {selected && selected.id !== 'island' && selected.isDeletable() && (
            <button type="button" className="toy-btn small island-remove" onClick={remove}><Trash2 size={14} /> Remove this piece</button>
          )}
        </aside>
      ) : (
        <button type="button" className="toy-btn island-open-card" onClick={() => setCardOpen(true)}><SlidersHorizontal size={16} /> Details</button>
      )}

      {Object.entries(rail).map(([id, target]) => {
        const Icon = railIcons[id as keyof typeof railIcons]
        return createPortal(<Icon size={22} strokeWidth={2.4} />, target, id)
      })}
    </div>
  )
}

export default function IslandEditor({ draft }: { draft: IslandDraft }) {
  const [title, setTitle] = useState(draft.title)
  const [map, setMap] = useState(draft.map)
  const editor = useRef(draft.editor)
  const capture = useRef<(() => IslandProjectMap) | null>(null)
  const captureCover = useRef<(() => string | undefined) | null>(null)
  const [play, setPlay] = useState(false)
  const [autoPreview, setAutoPreview] = useState(false)
  const [previewRun, setPreviewRun] = useState(0)
  const [share, setShare] = useState(false)
  const [challenge, setChallenge] = useState(draft.challenge)
  const [authorSnapshot, setAuthorSnapshot] = useState<IslandSnapshot>()
  const [submissionOpen, setSubmissionOpen] = useState(false)
  const [message, setMessage] = useState('')
  const brief = draft.brief && currentBrief(draft.brief)
  const review = useRef<HTMLDialogElement>(null)
  const mission = brief && missionFor(brief)
  const trackRoad = !!mission
  const [roadProgress, setRoadProgress] = useState<ReturnType<typeof missionRoadProgress>>()
  useEffect(() => {
    if (!mission || play) return
    const timer = window.setTimeout(() => setRoadProgress(missionRoadProgress(mission, map)), 180)
    return () => window.clearTimeout(timer)
  }, [map, play, mission])
  const [result, setResult] = useState<ReturnType<typeof assess>>()
  const [link, setLink] = useState('')
  const [sending, setSending] = useState(false)
  const [feedback, setFeedback] = useState('')
  const [saveError, setSaveError] = useState(false)
  const defaultTitle = challenge ? 'Untitled challenge' : 'Untitled island'
  const projectTitle = title.trim() || defaultTitle
  const backPath = challenge || brief?.exampleId
    ? (brief?.exampleId ? buildInvitePath(brief.exampleId) : '/arena/build')
    : draft.space ? '/spaces' : '/atelier'
  const backLabel = challenge || brief?.exampleId ? 'Build Challenges' : draft.space ? 'Space Studio' : 'My Projects'
  const fieldside = draft.space === 'club'
  const preview = useMemo(() => playableIsland(projectTitle, result?.previewMap ?? map, { ambientParticles: !fieldside }), [projectTitle, map, result?.previewMap, fieldside])
  const theme = expeditions[map.theme]

  useEffect(() => { if (!play) document.title = 'Blokvale — ' + projectTitle }, [projectTitle, play])
  function save(change: Parameters<typeof updateIslandDraft>[1]) {
    try { updateIslandDraft(draft.id, change); setSaveError(false) }
    catch { setSaveError(true) }
  }

  async function submitBuild() {
    if (!brief || sending) return
    const current = capture.current?.() ?? map
    const report = assess(brief, current)
    setResult(report)
    setFeedback('')
    setLink('')
    if (report.problem || (report.checks && !report.passed)) return
    if (report.passed) {
      try {
        const key = buildScoreKey(draft.id, brief)
        const best = Number(localStorage.getItem(key)) || 0
        localStorage.setItem(key, mission ? String(Math.max(best, report.stars)) : 'true')
      }
      catch { setFeedback('Completed, but this browser could not save your award.') }
      if (mission) {
        review.current?.close()
        setMap(current)
        setAutoPreview(true)
        setPlay(true)
      }
      return
    }
    setSending(true)
    try {
      const shared = await shareProject({ version: 2, title: projectTitle, map: current })
      setLink(location.origin + '/projects/' + shared.id)
    } catch (error) {
      setFeedback(error instanceof Error ? error.message : 'Sharing failed. Try again.')
    } finally { setSending(false) }
  }

  function start(action: 'play' | 'share') {
    const current = capture.current?.() ?? map
    const triggers = new Set(current.objects.filter(interactive).map(({ id }) => id))
    const targets = new Set([...triggers, ...current.bridges.map(({ id }) => id)])
    const seats = new Set(current.objects.filter(({ kind }) => seatKinds[kind]).map(({ id }) => id))
    const incomplete = current.rules.some(({ kind, target, after }) => kind === 'jump' ? false : kind === 'sit' ? !seats.has(target) : (kind === 'unlock' && !targets.has(target)) ||
      !after.length || after.some((id) => !triggers.has(id) || id === target))
    const problem = incomplete && action === 'share' ? 'Finish setting up your attached rules before sharing.' : islandProblem(playableIsland(projectTitle, current))
    setMessage(problem)
    if (problem) return
    if (action === 'share') setShare(true)
    else { setMap(current); setPlay(true) }
  }

  function backToEditor() {
    setPlay(false)
    setAutoPreview(false)
  }

  if (play) return <IslandPlay key={previewRun} map={preview} project={{
    look: characterLooks[map.player].look, autoPreview, previewActor: mission?.actor, onPreviewClose: backToEditor,
    controls: <button className="toy-btn small" type="button" onClick={backToEditor}><ArrowLeft size={16} /> Back to editor</button>,
    previewComplete: <div className="card-ctas">
      <a className="toy-btn small lime" href="/arena/build">Choose another challenge</a>
      <button type="button" className="toy-btn small" onClick={backToEditor}>Back to build</button>
      <button type="button" className="toy-btn small" onClick={() => setPreviewRun(run => run + 1)}>Replay preview</button>
    </div>,
  }} />

  const status = saveError ? 'This browser could not save your edits.' : message
  return (
    <main className={brief ? "lp-app island-editor build-editor" : "lp-app island-editor"}>
      <div className="lp-stage" />
      <BlockWorkspace title={projectTitle} map={map} editor={editor.current} fieldside={fieldside} capture={capture} captureCover={captureCover} onChange={(next, state) => {
        editor.current = state
        setMap(next)
        setMessage('')
        save({ map: next, editor: state })
      }} />
      <header className="hud-top">
        <div className="hud-left">
          <a className="toy-btn brand-pill" href="/" onClick={(event) => { event.preventDefault(); navigate('/') }} title="Back to the island">
            <span className="brand-dot"><Sprout size={16} strokeWidth={2.6} /></span>Blokvale<b>.</b>
          </a>
          <a className="toy-btn yellow" href={backPath} onClick={(event) => {
            event.preventDefault()
            navigate(backPath)
          }}><ArrowLeft size={16} /> {backLabel}</a>
        </div>
        <div className={'quest island-quest' + (status ? ' warn' : '')}>
          <div className="quest-level" style={{ background: theme.accent }}><span className="pg-world-emoji">🏝️</span><small>MAKE</small></div>
          <div className="quest-body">
            <input className="island-title" aria-label={challenge ? 'Challenge name' : 'Project name'} value={title} maxLength={60}
              onChange={(event) => { setTitle(event.target.value); save({ title: event.target.value.trim() || defaultTitle }) }} />
            {mission && roadProgress && <div className="build-road-progress">
              <strong>Road length {roadProgress.length} / {mission.minimumLength}</strong>
              <meter aria-label="Walkable road length" min={0} max={mission.minimumLength} value={Math.min(roadProgress.length, mission.minimumLength)} />
              <p>{!roadProgress.hasCottage || !roadProgress.hasMarket ? 'Place the ' + mission.startLabel + ' and ' + mission.destinationLabel + ' first.' :
                !roadProgress.length ? 'Connect both buildings with a path from Paths.' :
                roadProgress.length >= mission.minimumLength ? 'Road is long enough.' :
                'Add ' + (mission.minimumLength - roadProgress.length) + ' more. Move the ' + mission.destinationLabel + ' farther away or give the road a bend.'}</p>
            </div>}
            {(!trackRoad || status) && <p className="quest-hint" role="status">{status || (challenge
              ? 'Build your example, then set what your friend should build in Build goals.'
              : brief?.exampleId ? 'Build your own version, then send it to the creator.' : brief?.checklist.join(' ') || 'Saved automatically · click anything on the map to edit it')}</p>}
          </div>
        </div>
        <div className="hud-right">
          {brief && <button className="toy-btn yellow" aria-label="Brief & submit" title="Brief & submit" onClick={() => {
            if (!sending) setResult(undefined)
            setSubmissionOpen(true)
            review.current?.showModal()
          }}><ClipboardCheck size={16} /> Brief & submit</button>}
          <button type="button" className={challenge ? 'toy-btn' : 'toy-btn lime'} onClick={() => start('play')}><Play size={16} /> {challenge ? 'Try example' : mission ? 'Preview with controls' : draft.space ? 'Visit space' : 'Play test'}</button>
          {challenge && <button type="button" className="toy-btn lime" onClick={() => setAuthorSnapshot({
            version: 2, title: projectTitle, map: capture.current?.() ?? map, cover: captureCover.current?.(),
          })}><ClipboardCheck size={16} /> Build goals</button>}
          {!brief && !challenge && <button type="button" className="toy-btn" onClick={() => start('share')}>Share</button>}
        </div>
      </header>
      {brief && <dialog className="arena-sign-in-dialog build-review" ref={review} aria-labelledby="brief-name" onClose={() => setSubmissionOpen(false)}>
        <h2 id="brief-name">{brief.title}</h2>
        <p>{brief.description}</p>
        {brief.exampleId && <a className="toy-btn small" href={buildInvitePath(brief.exampleId)} target="_blank" rel="noopener">See example</a>}
        <ul>{brief.checklist.map((item, index) => {
          const check = result?.checks?.[index]
          return <li key={index}>{check ? (check.done ? 'Done · ' : 'Needed · ') + check.text : item}</li>
        })}</ul>
        {brief.exampleId ? <>
          {submissionOpen && <BuildSubmissionForm draft={getDrafts().find((item): item is IslandDraft => item.id === draft.id && item.version === 2) ?? draft}
            invite={brief.exampleId} snapshot={() => {
              const current = capture.current?.() ?? map
              return { value: { version: 2, title: projectTitle, map: current }, problem: assess(brief, current).problem }
            }} />}
          <button type="button" className="toy-btn small" onClick={() => review.current?.close()}>Back to build</button>
        </> : <>
        <div role="status">
          {result && <strong>{result.problem || (result.stars ? '\u2605'.repeat(result.stars) + '\u2606'.repeat(3 - result.stars) + ' Route ready!' : result.passed ? 'Challenge complete! Choose Play test to explore your story.' :
            result.hint || (result.checks ? 'Add the items marked Needed anywhere on land. Then submit again.' :
            link ? 'Island ready! Send this link to the creator for review.' : ''))}</strong>}
          {mission && !mission.returnHome && <p>Extra stars: put {mission.decorationLabel} on both sides, then {
            mission.requiredDecorations ? 'add ' + mission.count + ' in total.' : 'try three on each side.'}</p>}
          {feedback && <p>{feedback}</p>}
        </div>
        {link && <LinkBox url={link} />}
        <div className="card-ctas">
          <button className="toy-btn small" onClick={() => review.current?.close()}>Keep building</button>
          {result?.passed || link ? <a className="toy-btn small lime" href="/arena/build">More briefs</a> :
            <button disabled={sending} className="toy-btn small lime" onClick={submitBuild}>{sending ? 'Sharing...' : 'Submit build'}</button>}
        </div>
        {!result && <p>{!isStarter(brief) ? 'Submitting creates an unlisted project link for creator review.' : mission ? 'Submit to check the route and start the automatic preview.' : 'Submit for instant feedback. Your island stays private.'}</p>}
        </>}
      </dialog>}
      {share && <ProjectShare onClose={() => setShare(false)} snapshot={() => ({ version: 2, title: projectTitle, map })} />}
      {challenge && authorSnapshot && <BuildChallengeAuthor id={draft.id} snapshot={authorSnapshot}
        challenge={challenge} onSave={setChallenge} onClose={() => setAuthorSnapshot(undefined)} />}
    </main>
  )
}
