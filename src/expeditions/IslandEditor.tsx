import { useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode, RefObject } from 'react'
import * as Blockly from 'blockly/core'
import { ArrowLeft, Crosshair, LocateFixed, Play, Plus, Redo2, Share2, Undo2 } from 'lucide-react'
import { navigate } from '../router'
import ProjectShare from '../playground/ProjectShare'
import { updateIslandDraft } from '../playground/projects'
import type { IslandDraft } from '../playground/projects'
import type { Point } from '../world/terrain'
import { IslandPlay } from './Expedition'
import { IslandPreview } from './ExpeditionScene'
import { blockPoint, bridgeBlock, islandBlockLibrary, islandTheme, islandToolbox, islandWorkspaceState, isObjectBlock, isRuleBlock, landBlock,
  objectFromBlock, readIsland, registerIslandBlocks, ruleFromBlock, ruleLabels, setBlockPoint, worldStart } from './islandBlocks'
import { characterLooks, islandProblem, objectLabels, playableIsland } from './islandProject'
import type { IslandObject, IslandProjectMap, IslandRule } from './islandProject'
import { interactive } from './maps'
import './islandEditor.css'

type Props = {
  title: string
  map: IslandProjectMap
  editor?: object
  capture: RefObject<(() => IslandProjectMap) | null>
  onChange: (map: IslandProjectMap, editor: object) => void
}

function EditText({ label, value, onChange, limit = 600, multiline = false }: {
  label: string; value: string; onChange: (value: string) => void; limit?: number; multiline?: boolean
}) {
  return <label>{label}{multiline
    ? <textarea maxLength={limit} value={value} onChange={(event) => onChange(event.target.value)} />
    : <input maxLength={limit} value={value} onChange={(event) => onChange(event.target.value)} />}</label>
}

function Pick({ label, value, choices, onChange, placeholder = 'Choose an object' }: {
  label: string; value: string; choices: { id: string; name: string }[]; onChange: (id: string) => void; placeholder?: string
}) {
  return (
    <label>{label}<select aria-label={label} value={value} onChange={(event) => onChange(event.target.value)}>
      <option value="">{placeholder}</option>
      {value && !choices.some(({ id }) => id === value) && <option value={value}>Removed object</option>}
      {choices.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
    </select></label>
  )
}

function ObjectDetails({ object, onName, onDetails }: {
  object: IslandObject
  onName: (name: string) => void
  onDetails: (changes: Partial<IslandObject>) => void
}) {
  const choices = object.choices
  const changeOption = (index: number, value: string) => {
    if (choices) onDetails({ choices: { ...choices, options: choices.options.map((option, i) => i === index ? value : option) } })
  }
  return (
    <>
      <EditText label="Name" value={object.name} onChange={onName} limit={60} />
      {interactive(object) && <>
        <EditText label={object.kind === 'keeper' ? 'Dialogue' : 'Message'} value={object.text} onChange={(text) => onDetails({ text })} multiline />
        <EditText label="Action button" value={object.action} onChange={(action) => onDetails({ action })} limit={80} />
        <EditText label="After interacting" value={object.result} onChange={(result) => onDetails({ result })} multiline />
        <EditText label="Hint while locked" value={object.locked ?? ''} onChange={(locked) => onDetails({ locked })} />
        <label className="island-check"><input type="checkbox" checked={!!choices}
          onChange={(event) => onDetails({ choices: event.target.checked ? { options: ['First choice', 'Second choice', 'Third choice'], answer: 0 } : undefined })} /> Give the player a choice</label>
        {choices && <>
          {choices.options.map((value, i) => <EditText key={i} label={'Choice ' + (i + 1)} value={value} limit={80} onChange={(text) => changeOption(i, text)} />)}
          <Pick label="Correct choice" value={String(choices.answer)} choices={choices.options.map((option, i) => ({ id: String(i), name: option || 'Choice ' + (i + 1) }))}
            placeholder="Choose an answer" onChange={(answer) => { if (answer !== '') onDetails({ choices: { ...choices, answer: Number(answer) } }) }} />
        </>}
      </>}
    </>
  )
}

function RuleDetails({ rule, map, onChange }: { rule: IslandRule; map: IslandProjectMap; onChange: (rule: IslandRule) => void }) {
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

function BlockWorkspace({ title, map, editor, capture, onChange }: Props) {
  const host = useRef<HTMLDivElement>(null)
  const ws = useRef<Blockly.WorkspaceSvg | null>(null)
  const initial = useRef({ map, editor })
  const onChangeRef = useRef(onChange)
  onChangeRef.current = onChange
  const [selectedId, setSelectedId] = useState('island')
  const [ready, setReady] = useState(false)
  const [placing, setPlacing] = useState<'start' | 'end' | null>(null)
  const [adding, setAdding] = useState(false)
  const [newType, setNewType] = useState(landBlock)
  const sceneMap = useMemo(() => playableIsland(title, map), [title, map])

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
    registerIslandBlocks()
    const workspace = Blockly.inject(host.current!, {
      toolbox: islandToolbox, theme: islandTheme(), renderer: 'zelos', sounds: false, trashcan: true,
      grid: { spacing: 24, length: 2, colour: '#ddd6be', snap: true }, move: { scrollbars: true, drag: true, wheel: false },
      zoom: { controls: true, wheel: true, startScale: 0.81, minScale: 0.35, maxScale: 1.5 },
    })
    ws.current = workspace
    const fallback = islandWorkspaceState(initial.current.map)
    try {
      Blockly.serialization.workspaces.load(initial.current.editor ?? fallback, workspace)
      if (!workspace.getBlockById('island')) throw new Error('Missing island block')
    } catch { Blockly.serialization.workspaces.load(fallback, workspace) }
    workspace.clearUndo()
    const observer = new ResizeObserver(() => Blockly.svgResize(workspace))
    observer.observe(host.current!)
    const listener = (event: Blockly.Events.Abstract) => {
      if (event.type === Blockly.Events.SELECTED) {
        const id = (event as Blockly.Events.Selected).newElementId
        if (id && workspace.getBlockById(id)) { setSelectedId(id); setPlacing(null) }
      }
      if (!event.isUiEvent && !workspace.isDragging()) sync(workspace)
    }
    workspace.addChangeListener(listener)
    capture.current = () => sync(workspace)
    setReady(true)
    return () => { capture.current = null; observer.disconnect(); workspace.dispose(); ws.current = null }
  }, [])

  const selected = ready && ws.current ? ws.current.getBlockById(selectedId) ?? ws.current.getBlockById('island') : null
  const positionable = selected && !isRuleBlock(selected)
  const selectedPoint = positionable ? blockPoint(selected, placing === 'end' ? 'TX' : 'X', placing === 'end' ? 'TZ' : 'Z') : null
  const pieces = [{ id: 'island', name: 'Island settings' }, ...map.land.map(({ id }, index) => ({ id, name: 'Land ' + (index + 1) })),
    ...map.bridges, ...map.objects, ...map.rules.map((rule, index) => ({ id: rule.id, name: (rule.kind === 'finish' ? 'Finish rule ' : 'Unlock rule ') + (index + 1) }))]
  const attached = !!selected && pieces.some(({ id }) => id === selected.id)

  function select(id: string) {
    if (!id) return
    setSelectedId(id)
    setPlacing(null)
    const block = ws.current?.getBlockById(id)
    if (block instanceof Blockly.BlockSvg) ws.current?.centerOnBlock(id, true)
  }

  function addBlock() {
    const workspace = ws.current
    const root = workspace?.getBlockById('island')
    const entry = islandBlockLibrary.flatMap(({ blocks }) => blocks).find(({ type }) => type === newType)
    if (!workspace || !root || !entry) return
    let tail = root.getInputTargetBlock(entry.section)
    while (tail?.getNextBlock()) tail = tail.getNextBlock()
    const connection = tail ? tail.nextConnection : root.getInput(entry.section)?.connection
    if (!connection) return
    Blockly.Events.setGroup(true)
    let block: Blockly.BlockSvg
    try {
      block = workspace.newBlock(entry.type)
      block.initSvg()
      block.render()
      connection.connect(block.previousConnection!)
    } finally { Blockly.Events.setGroup(false) }
    workspace.hideChaff()
    workspace.centerOnBlock(block.id, true)
    setSelectedId(block.id)
    setPlacing(isRuleBlock(block) ? null : 'start')
    setAdding(false)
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
    setPlacing(block.type === bridgeBlock && placing === 'start' ? 'end' : null)
  }

  function saveData(data: object) {
    if (!selected || !ws.current) return
    selected.data = JSON.stringify(data)
    sync(ws.current)
  }

  let inspector: ReactNode = null
  if (selected?.type === worldStart) inspector = <>
    <EditText label="Story introduction" value={map.intro} onChange={(intro) => saveData({ intro, ending: map.ending })} multiline />
    <EditText label="Story ending" value={map.ending} onChange={(ending) => saveData({ intro: map.intro, ending })} limit={100} />
  </>
  else if (selected?.type === bridgeBlock) inspector = <EditText label="Bridge name" limit={60}
    value={String(selected.getFieldValue('NAME'))} onChange={(name) => selected.setFieldValue(name, 'NAME')} />
  else if (selected && isObjectBlock(selected)) {
    const object = objectFromBlock(selected)
    const { id, name, kind, character, x, z, ...details } = object
    inspector = <ObjectDetails key={id} object={{ ...object, name: String(selected.getFieldValue('NAME')) }} onName={(value) => selected.setFieldValue(value, 'NAME')}
      onDetails={(changes) => saveData({ ...details, ...changes })} />
  } else if (selected && isRuleBlock(selected)) inspector =
    <RuleDetails rule={ruleFromBlock(selected)} map={map} onChange={({ target, after }) => saveData({ target, after })} />

  return (
    <div className="island-editor-layout">
      <section className="island-block-panel" aria-label="Island blocks">
        <div className="island-panel-bar">
          <h2>Island blocks</h2>
          <button type="button" className="toy-btn small" aria-expanded={adding} onClick={() => setAdding(!adding)}><Plus size={16} /> Add block</button>
          <button type="button" className="toy-btn small icon" title="Undo" aria-label="Undo" onClick={() => ws.current?.undo(false)}><Undo2 size={16} /></button>
          <button type="button" className="toy-btn small icon" title="Redo" aria-label="Redo" onClick={() => ws.current?.undo(true)}><Redo2 size={16} /></button>
          <button type="button" className="toy-btn small icon" title="Find the island block" aria-label="Find the island block" onClick={() => select('island')}><LocateFixed size={16} /></button>
        </div>
        {adding && <div className="island-add-block">
          <select aria-label="Block to add" value={newType} onChange={(event) => setNewType(event.target.value)}>
            {islandBlockLibrary.map(({ name, blocks }) => <optgroup key={name} label={name}>
              {blocks.map(({ type, label }) => <option key={type} value={type}>{label}</option>)}
            </optgroup>)}
          </select>
          <button className="toy-btn small lime" type="button" onClick={addBlock}>Add to island</button>
        </div>}
        <div ref={host} className="island-blockly" />
      </section>
      <section className="island-preview-panel" aria-label="Island preview">
        <div className={'island-preview-frame' + (placing ? ' placing' : '')}>
          <IslandPreview map={sceneMap} selected={selectedPoint} placing={!!placing} onPlace={place} />
          {placing && <p className="island-placement" role="status">{selected?.type === bridgeBlock
            ? (placing === 'start' ? 'Click the start of the bridge' : 'Click the end of the bridge') : 'Click where this block should go'}</p>}
        </div>
        <div className="island-inspector">
          <div className="island-inspector-head">
            <Pick label="Selected block" value={selected?.id ?? 'island'} choices={attached || !selected ? pieces : [...pieces, { id: selected.id, name: 'Loose block' }]}
              onChange={select} placeholder="Choose a block" />
            {positionable && <button className="toy-btn small" type="button" aria-pressed={!!placing}
              onClick={() => setPlacing(placing ? null : 'start')}><Crosshair size={16} /> {placing ? 'Cancel placement' : 'Place on map'}</button>}
          </div>
          {selected && !attached && <p role="status">Snap this block into its section on the island block to build it.</p>}
          {selected?.type === landBlock && <p>Set the size on the land block, or move it with Place on map.</p>}
          {inspector}
        </div>
      </section>
    </div>
  )
}

export default function IslandEditor({ draft }: { draft: IslandDraft }) {
  const [title, setTitle] = useState(draft.title)
  const [map, setMap] = useState(draft.map)
  const editor = useRef(draft.editor)
  const capture = useRef<(() => IslandProjectMap) | null>(null)
  const [play, setPlay] = useState(false)
  const [share, setShare] = useState(false)
  const [message, setMessage] = useState('')
  const [saveError, setSaveError] = useState(false)
  const projectTitle = title.trim() || 'Untitled island'
  const preview = useMemo(() => playableIsland(projectTitle, map), [projectTitle, map])

  useEffect(() => { if (!play) document.title = 'Sprout — ' + projectTitle }, [projectTitle, play])
  function save(change: Parameters<typeof updateIslandDraft>[1]) {
    try { updateIslandDraft(draft.id, change); setSaveError(false) }
    catch { setSaveError(true) }
  }

  function start(action: 'play' | 'share') {
    const current = capture.current?.() ?? map
    const triggers = new Set(current.objects.filter(interactive).map(({ id }) => id))
    const targets = new Set([...triggers, ...current.bridges.map(({ id }) => id)])
    const incomplete = current.rules.some(({ kind, target, after }) => (kind === 'unlock' && !targets.has(target)) ||
      !after.length || after.some((id) => !triggers.has(id) || id === target))
    const problem = incomplete && action === 'share' ? 'Finish setting up your attached rules before sharing.' : islandProblem(playableIsland(projectTitle, current))
    setMessage(problem)
    if (problem) return
    if (action === 'share') setShare(true)
    else setPlay(true)
  }

  if (play) return <IslandPlay map={preview} project={{ look: characterLooks[map.player].look, controls:
    <button className="toy-btn small" type="button" onClick={() => setPlay(false)}><ArrowLeft size={16} /> Back to editor</button> }} />

  return (
    <main className="lp-app island-editor">
      <header className="island-editor-top">
        <a href="/atelier" className="toy-btn small" onClick={(event) => { event.preventDefault(); navigate('/atelier') }}><ArrowLeft size={16} /> My Projects</a>
        <label><span>Project name</span><input value={title} aria-label="Project name" maxLength={60}
          onChange={(event) => { setTitle(event.target.value); save({ title: event.target.value.trim() || 'Untitled island' }) }} /></label>
        <button type="button" className="toy-btn small lime" onClick={() => start('play')}><Play size={16} /> Play test</button>
        <button type="button" className="toy-btn small" onClick={() => start('share')}><Share2 size={16} /> Share</button>
        <a className="toy-btn small" href="/arena/jam" onClick={(event) => { event.preventDefault(); navigate('/arena/jam') }}>Island Jam</a>
      </header>
      {(message || saveError) && <p className="island-editor-status" role="status">{saveError ? 'This browser could not save your edits.' : message}</p>}
    <BlockWorkspace title={projectTitle} map={map} editor={editor.current} capture={capture} onChange={(next, state) => {
        editor.current = state
        setMap(next)
        setMessage('')
        save({ map: next, editor: state })
      }} />
      {share && <ProjectShare onClose={() => setShare(false)} snapshot={() => ({ version: 2, title: projectTitle, map })} />}
    </main>
  )
}
