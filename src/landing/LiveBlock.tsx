import { useEffect, useRef, useState } from 'react'
import * as Blockly from 'blockly/core'
import { Check } from 'lucide-react'
import { paintChoices, blokvaleTheme } from './blocks'
import { paints } from './islandModel'
import type { PlaceOptions } from './blocks'

export type ChangeField = (field: string, value: string) => void

/** A single editable Blockly block, connected to the fields of the saved island block. */
export default function LiveBlock({ options, change }: {
  options: PlaceOptions; change: ChangeField
}) {
  const host = useRef<HTMLDivElement>(null)
  const block = useRef<Blockly.BlockSvg | null>(null)
  const onChange = useRef(change)
  onChange.current = change
  const [tried, setTried] = useState(false)
  const value = options.color
  const label = 'Workshop paint'

  useEffect(() => {
    const ws = Blockly.inject(host.current!, {
      theme: blokvaleTheme(), renderer: 'zelos', sounds: false, trashcan: false, maxBlocks: 1,
      move: { scrollbars: false, drag: false, wheel: false }, zoom: { startScale: 0.88 },
    })
    const piece = ws.newBlock('pl_workshop')
    piece.setMovable(false)
    piece.setDeletable(false)
    piece.setFieldValue(value, 'COLOR')
    piece.initSvg()
    piece.render()
    piece.moveBy(10, 10)
    block.current = piece
    let previous = value
    ws.addChangeListener(event => {
      if (event.type !== Blockly.Events.BLOCK_CHANGE) return
      const current = piece.getFieldValue('COLOR')
      if (current === previous) return
      previous = current
      onChange.current('COLOR', current)
      setTried(true)
    })
    return () => { block.current = null; ws.dispose() }
  }, [])

  return <>
    <p>Pick a colour below or in the block. The Workshop roof and bricks change as you edit.</p>
    <div className="live-block">
      <div className="lp-blockly" ref={host} />
      <div className="live-options" role="group" aria-label={label}>
        {paintChoices.workshop.map(choice => <button key={choice} type="button" aria-pressed={choice === value}
          onClick={() => block.current?.setFieldValue(choice, 'COLOR')}>
          <span className={'paint-dot ' + choice} style={{ backgroundColor: paints[choice] }}>
            {choice === value && <Check size={15} strokeWidth={3} />}
          </span>
          {choice}
        </button>)}
      </div>
    </div>
    <div className="live-result" aria-live="polite">
      {tried && <Check size={16} strokeWidth={3} />}
      {tried ? 'Saved · ' + label + ' · ' + value : 'Try a change or keep it as it is.'}
    </div>
  </>
}
