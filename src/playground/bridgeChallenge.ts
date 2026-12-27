import { parseMap } from './levels'
import type { ArenaChallenge } from './arena'
import { startState } from './codeBlocks'

export type BridgeCommand = 'bridge' | 'move' | 'turn-left' | 'turn-right'

const original: ArenaChallenge = {
  id: 'friend-bridge', world: 'sky-foundry', title: 'Broken Bridge', concept: 'Order matters',
  intro: ['Add the missing bridge block before the moves to cross the gap.'],
  goals: { flag: true }, finishProgram: true, blocks: ['move', 'bridge'], par: 3, limit: 3,
  hint: 'Deploy the bridge before the first move.',
  map: parseMap(['~~~~~~~', '~~~~~~~', '~~.~~~~', '~~>~F~~', '~~.~~~~', '~~~~~~~', '~~~~~~~']),
}

const rescue: ArenaChallenge = {
  id: 'skybridge-rescue', world: 'sky-foundry', title: 'Skybridge Rescue', concept: 'Bridges and turns',
  intro: ['The storm broke the skybridges. Run the starter to reach the middle platform, then repair the second gap and reach the beacon.'],
  goals: { flag: true }, finishProgram: true, blocks: ['move', 'turn', 'bridge'], par: 10, limit: 10,
  hint: 'After the first crossing, turn left and deploy a bridge. Move twice, turn right, then move twice.',
  map: parseMap(['~~~~~~~', '~~~~~~~', '~~~~C.R', '~~~..F.', '~~~~~C.', 'C>~..~~', 'R..~R~~']),
}

export const bridgePuzzles: Record<1 | 2, { lesson: ArenaChallenge; starter: BridgeCommand[]; solved: BridgeCommand[] }> = {
  1: { lesson: original, starter: ['move', 'move'], solved: ['bridge', 'move', 'move'] },
  2: { lesson: rescue, starter: ['bridge', 'move', 'move'],
    solved: ['bridge', 'move', 'move', 'turn-left', 'bridge', 'move', 'move', 'turn-right', 'move', 'move'] },
}

export function bridgeWorkspace(commands: BridgeCommand[]) {
  const block = commands.reduceRight<{ block: object } | undefined>((next, command) => {
    const [action, direction] = command.split('-')
    return { block: { type: 'pg_' + action, ...(direction ? { fields: { DIR: direction } } : {}), ...(next ? { next } : {}) } }
  }, undefined)
  const { blocks } = startState()
  return { blocks: { ...blocks, blocks: [{ ...blocks.blocks[0], inputs: { DO: block } }] } }
}
