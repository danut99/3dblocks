import * as Blockly from 'blockly/core'

export type CompostState = 'idle' | 'hover' | 'munch'

/** Our own delete area: a compost bin that blocks can be dropped into. */
export class CompostBin extends Blockly.DeleteArea {
  override id = 'sprout-compost'
  private timer = 0

  constructor(private element: HTMLElement, private onState: (state: CompostState) => void) {
    super()
  }

  override getClientRect() {
    const rect = this.element.getBoundingClientRect()
    if (!rect.width) return null
    const pad = 10
    return new Blockly.utils.Rect(rect.top - pad, rect.bottom + pad, rect.left - pad, rect.right + pad)
  }

  override onDragEnter() { this.onState('hover') }
  override onDragExit() { this.onState('idle') }
  override onDrop() {
    this.onState('munch')
    window.clearTimeout(this.timer)
    this.timer = window.setTimeout(() => this.onState('idle'), 650)
  }

  dispose() { window.clearTimeout(this.timer) }
}
