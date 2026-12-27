import { defaultGateSign } from '../brand'
import { useEffect, useRef } from 'react'
import * as Blockly from 'blockly/core'
import { ArrowRight, BookOpen, Hand, Sprout } from 'lucide-react'
import { emptyIsland, blokvaleTheme, typeOfPlace } from './blocks'
import type { Place, PlaceId } from '../world/places'
import './firstGate.css'

export const guideKey = 'sprout.firstGate.v1'
export type Guide = {
  step: 'welcome' | 'drag' | 'name'
  replay: boolean
  name: string
}

export function practiceIsland(guide: Guide) {
  const island = emptyIsland()
  if (guide.step !== 'welcome' && guide.step !== 'drag') {
    island.places.gate = { blockId: 'practice', options: { text: guide.name.trim(), color: '', count: 0, flag: false } }
  }
  return island
}

// The practice board has no autosave. Only a connected block is passed to the island editor.
export type BlockFields = Record<string, string | boolean>
export function GatePuzzle({ place = 'gate', blockType = typeOfPlace(place), fields, onSnap, onEdit }: {
  place?: PlaceId; blockType?: string; fields?: BlockFields; onSnap: (fields: BlockFields) => void; onEdit?: (fields: BlockFields) => void
}) {
  const host = useRef<HTMLDivElement>(null)
  const connect = useRef<() => void>(null)
  const completed = useRef(onSnap)
  completed.current = onSnap
  const edit = useRef(onEdit)
  edit.current = onEdit

  useEffect(() => {
    const element = host.current!
    const ws = Blockly.inject(element, {
      theme: blokvaleTheme(), renderer: 'zelos', sounds: false, trashcan: false, maxBlocks: 3,
      grid: { spacing: 22, length: 2, colour: '#e3d9bd' },
      move: { scrollbars: false, drag: false, wheel: false }, zoom: { startScale: 0.94 },
    })
    const home = { x: 28, y: 24 }
    Blockly.serialization.workspaces.load({ blocks: { languageVersion: 0, blocks: [
      { type: blockType, fields, id: 'first-gate', ...home, editable: blockType !== 'pl_gate', deletable: false },
      { type: 'is_island', id: 'first-start', x: 12, y: 132, deletable: false, movable: false,
        inputs: { PLACES: { shadow: { type: blockType === 'pl_gate' ? 'guide_slot' : 'tour_slot' } } } },
    ] } }, ws)
    const start = ws.getBlockById('first-start')!
    const gate = ws.getBlockById('first-gate') as Blockly.BlockSvg
    const slot = start.getInputTargetBlock('PLACES') as Blockly.BlockSvg
    slot.getSvgRoot().classList.add('guide-slot')
    connect.current = () => start.getInput('PLACES')!.connection!.connect(gate.previousConnection!)
    const values = () => Blockly.serialization.blocks.save(gate, { addNextBlocks: false })?.fields ?? {}
    let done = false
    ws.addChangeListener((event) => {
      if (done || ws.isDragging()) return
      if (start.getInputTargetBlock('PLACES') === gate) {
        done = true
        completed.current(values())
      } else if (event.type === Blockly.Events.BLOCK_CHANGE) {
        edit.current?.(values())
      } else if (event.type === Blockly.Events.BLOCK_DRAG && !(event as Blockly.Events.BlockDrag).isStart) {
        // Keep the block reachable after a missed drop, and the hint aligned with it.
        gate.moveTo(new Blockly.utils.Coordinate(home.x, home.y))
      }
    })
    return () => { connect.current = null; ws.dispose() }
  }, [blockType])

  return (
    <div className="gate-board">
      <div ref={host} className="lp-blockly" />
      <Hand className="gate-hand" size={34} fill="white" aria-hidden="true" />
      <button type="button" className="gate-assist" onClick={() => connect.current?.()}>Snap it for me</button>
    </div>
  )
}

export default function FirstGate({ guide, explorer, nextPlace, advance, onSnap, onName, onFinish }: {
  guide: Guide; explorer: string; nextPlace?: Place; advance: (step: Guide['step']) => void
  onSnap: () => void; onName: (name: string) => void; onFinish: () => void
}) {
  const heading = useRef<HTMLHeadingElement>(null)
  const field = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (guide.step === 'name') {
      field.current?.focus({ preventScroll: true })
      field.current?.select()
    } else heading.current?.focus({ preventScroll: true })
  }, [guide.step])

  const finishLabel = guide.replay ? 'Back to my island'
    : nextPlace ? 'Walk to ' + nextPlace.title : 'Bring the island to life'

  const gateBuilt = guide.step === 'name'
  return (
    <section className={`gate-guide gate-${guide.step}`} aria-labelledby="gate-heading">
      <div className="gate-speaker"><Sprout size={19} strokeWidth={2.6} /> Pip · {guide.replay ? 'Practice island' : 'Island guide'}</div>
      {guide.step === 'welcome' && <>
        <h2 tabIndex={-1} ref={heading} id="gate-heading">Hey, {explorer.trim() || 'explorer'}!</h2>
        <p>Let’s build the Welcome Gate together. We only need one block!</p>
        {guide.replay && <p className="gate-note">Your saved island stays just as you left it.</p>}
        <button type="button" className="toy-btn yellow" onClick={() => advance('drag')}>Let’s build! <ArrowRight size={18} /></button>
      </>}
      {guide.step !== 'welcome' && <>
        <h2 tabIndex={-1} ref={heading} id="gate-heading">Build and name your gate</h2>
        <p>{gateBuilt ? 'Your gate is built. The sign changes as you type.' : 'Give your gate a name, then snap the blue block into the green slot.'}</p>
        <form onSubmit={(event) => { event.preventDefault(); if (gateBuilt) onFinish() }}>
          <label htmlFor="gate-sign">Gate sign</label>
          <input ref={field} id="gate-sign" value={guide.name} maxLength={14} placeholder={defaultGateSign} autoComplete="off"
            onChange={(event) => onName(event.target.value)} />
          {gateBuilt ? <>
            {!guide.replay && nextPlace?.id === 'portal' && <div className="gate-next">
              <BookOpen size={22} aria-hidden="true" />
              <div><strong>Next stop · Meadow Portal</strong><span>Build it to unlock Coding Foundations.</span></div>
            </div>}
            <button className="toy-btn lime" type="submit">{finishLabel} <ArrowRight size={18} /></button>
          </> : <GatePuzzle onSnap={onSnap} />}
        </form>
      </>}
    </section>
  )
}
