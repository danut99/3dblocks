import { GRID, parseMap } from './levels'
import type { ArenaChallenge, ArenaWorld } from './arena'
import { startState } from './codeBlocks'
import type { Node, Program } from './interpreter'
import type { Character } from '../expeditions/maps'

const bridgeCommands = ['bridge', 'move', 'turn-left', 'turn-right', 'jump', 'warp', 'beam', 'rotateMirror'] as const
const challengeConditions = ['path_ahead', 'blocked_ahead', 'gap_ahead', 'rock_ahead', 'mirror_ahead', 'path_left', 'path_right'] as const
export type BridgeCommand = typeof bridgeCommands[number] | `repeat:${number}` | `if:${typeof challengeConditions[number]}` | 'end-repeat' | 'else' | 'end-if'
const repeatCommand = /^repeat:([1-9]|1[0-9]|20)$/
const ifCommand = new RegExp(`^if:(${challengeConditions.join('|')})$`)
export type ChallengeWorld = ArenaWorld | 'meadow'
export const challengeMaps = {
  meadow: { board: ['.......', '..R....', '.......', '.>R..F.', '.......', '....R..', '.......'], hint: 'Jump two tiles to clear the rock.' },
  'sky-foundry': { board: ['~~~~~~~', '~~~~~~~', '~~~~..F', '~~~~.~~', '~>~..~~', '~~~~~~~', '~~~~~~~'], hint: 'Jump or bridge a gap. Turn north on the middle platform.' },
  'mirror-observatory': { board: ['~~~~~~~', '~~~~~~~', '~>o~~~~', '~~~~~~~', '~~~~oF~', '~~~~~~~', '~~~~~~~'], hint: 'Stand on a warp pad, then use Warp to reach its matching pad.' },
  'prism-caverns': { board: ['~~~~~~~', '~~~~~X~', '~~~~~~~', '~>..Fm~', '~~~~~~~', '~~~~~~~', '~~~~~~~'], hint: 'Fire a beam east. The angled mirror reflects it north toward the crystal.' },
} satisfies Record<ChallengeWorld, { board: string[]; hint: string }>

export function isChallengeWorld(value: unknown): value is ChallengeWorld {
  return typeof value === 'string' && Object.hasOwn(challengeMaps, value)
}
export const customBridgeLimit = 32
export const challengeGuideLimit = 6
export const challengeInstructionLength = 400
export const challengeMessageLength = 240
export type ChallengeGuide = { x: number; y: number; character: Character; message: string }
export type ChallengeDetails = { instructions: string; block_limit: number; guides: ChallengeGuide[] }
export const challengeCharacters = ['guide', 'gardener', 'mechanic', 'traveler'] as const
export const canPlaceChallengeGuide = (tile: string) => tile === '.' || tile === 'F' || tile === 'o' || tile === 'u'

export function readChallengeDetails(data: Record<string, unknown>, board: string[]): ChallengeDetails | undefined {
  const { instructions = '', block_limit = customBridgeLimit, guides = [] } = data
  if (typeof instructions !== 'string' || [...instructions].length > challengeInstructionLength
      || typeof block_limit !== 'number' || !Number.isInteger(block_limit) || block_limit < 1 || block_limit > customBridgeLimit
      || !Array.isArray(guides) || guides.length > challengeGuideLimit) return
  const visited = new Set<number>()
  for (const guide of guides) {
    if (!guide || typeof guide !== 'object') return
    const { x, y, character, message } = guide
    if (!Number.isInteger(x) || !Number.isInteger(y) || x < 0 || x >= GRID || y < 0 || y >= GRID
        || !canPlaceChallengeGuide(board[y][x]) || !challengeCharacters.some(value => value === character)
        || typeof message !== 'string' || !message.trim() || [...message].length > challengeMessageLength) return
    const position = y * GRID + x
    if (visited.has(position)) return
    visited.add(position)
  }
  return { instructions, block_limit, guides }
}

export function isBridgeProgram(value: unknown): value is BridgeCommand[] {
  if (!Array.isArray(value) || !value.length || value.length > customBridgeLimit * 3) return false
  const stack: ('repeat' | 'if' | 'else')[] = []
  let blocks = 0
  for (const command of value) {
    if (command === 'else') {
      if (stack.pop() !== 'if') return false
      stack.push('else')
    } else if (command === 'end-repeat' || command === 'end-if') {
      const start = stack.pop()
      if (command === 'end-repeat' ? start !== 'repeat' : start !== 'if' && start !== 'else') return false
    } else {
      if (++blocks > customBridgeLimit) return false
      if (typeof command === 'string' && repeatCommand.test(command)) stack.push('repeat')
      else if (typeof command === 'string' && ifCommand.test(command)) stack.push('if')
      else if (!bridgeCommands.some(allowed => allowed === command)) return false
    }
  }
  return stack.length === 0
}

export function bridgeProgramCommands(program: Program) {
  const encode = (nodes: Node[]): string[] => nodes.flatMap(block => {
    if (block.op === 'repeat') return [`repeat:${block.times}`, ...encode(block.body), 'end-repeat']
    if (block.op === 'if') return [`if:${block.cond}`, ...encode(block.then), ...(block.otherwise ? ['else', ...encode(block.otherwise)] : []), 'end-if']
    return block.op === 'turn' ? 'turn-' + block.dir : block.op
  })
  const commands = encode(program.main)
  return isBridgeProgram(commands) ? commands : null
}

export function isBridgeBoard(value: unknown, expanded = false): value is string[] {
  if (!Array.isArray(value) || value.length !== GRID) return false
  const invalid = expanded ? /[^.~RF^>v<ouXmn]/ : /[^.~RF^>v<]/
  if (!value.every(row => typeof row === 'string' && row.length === GRID && !invalid.test(row))) return false
  const tiles = value.join('')
  return tiles.match(/[\^>v<]/g)?.length === 1 && tiles.match(/F/g)?.length === 1
    && [tiles.match(/o/g)?.length ?? 0, tiles.match(/u/g)?.length ?? 0].every(count => count === 0 || count === 2)
}

export function customBridgeLesson(board: string[], title: string, world?: ChallengeWorld, details?: ChallengeDetails): ArenaChallenge<ChallengeWorld> {
  const crystals = board.some(row => row.includes('X'))
  const objective = crystals ? 'Light every crystal with a beam, then finish on the flag.' : 'Connect coding blocks to guide the explorer to the flag.'
  const limit = details?.block_limit ?? customBridgeLimit
  return {
    id: 'custom-friend-bridge', world: world ?? 'sky-foundry', title, concept: crystals ? 'Light crystals and reach the flag' : 'Reach the flag',
    intro: details?.instructions ? [details.instructions, objective] : [objective],
    goals: { flag: true, crystals }, finishProgram: true,
    blocks: world ? ['move', 'turn', 'bridge', 'jump', 'warp', 'beam', 'rotateMirror', 'repeat', 'if', 'ifelse'] : ['move', 'turn', 'bridge'],
    conditions: world ? [...challengeConditions] : undefined,
    map: parseMap(board), par: limit, limit,
    hint: world
      ? 'Jump lands two tiles ahead. Warp needs a matching pad. A beam lights crystals and bounces off mirrors.'
      : 'Check which way the explorer is facing. Face a gap before deploying a bridge.',
  }
}

const original: ArenaChallenge = {
  id: 'friend-bridge', world: 'sky-foundry', title: 'Broken Bridge', concept: 'Order matters',
  intro: ['The flag is two steps away, but the bridge is out. Can you get across by adding just one block?', 'Press Run to see what happens. Drag a block into the program and try again.'],
  goals: { flag: true }, finishProgram: true, blocks: ['move', 'bridge'], par: 3, limit: 3,
  hint: 'Deploy bridge fills the gap directly ahead. It leaves the explorer standing in place.',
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
  type BlockState = { block: { type: string; fields?: object; inputs?: { DO?: BlockState; ELSE?: BlockState }; next?: BlockState } }
  const frames: { next?: BlockState; otherwise?: BlockState }[] = []
  let block: BlockState | undefined
  for (const command of [...commands].reverse()) {
    const repeat = repeatCommand.exec(command)
    const condition = ifCommand.exec(command)
    if (command === 'end-repeat' || command === 'end-if') {
      frames.push({ next: block })
      block = undefined
    } else if (command === 'else') {
      frames[frames.length - 1].otherwise = block
      block = undefined
    } else if (repeat || condition) {
      const frame = frames.pop()
      if (!frame) return startState()
      block = { block: {
        type: repeat ? 'pg_repeat' : 'otherwise' in frame ? 'pg_ifelse' : 'pg_if',
        fields: repeat ? { TIMES: Number(repeat[1]) } : { COND: condition?.[1] },
        inputs: { ...(block ? { DO: block } : {}), ...(frame.otherwise ? { ELSE: frame.otherwise } : {}) },
        ...(frame.next ? { next: frame.next } : {}),
      } }
    } else {
      const [action, direction] = command.split('-')
      block = { block: { type: action === 'rotateMirror' ? 'pg_rotate_mirror' : 'pg_' + action, ...(direction ? { fields: { DIR: direction } } : {}), ...(block ? { next: block } : {}) } }
    }
  }
  const { blocks } = startState()
  return { blocks: { ...blocks, blocks: [{ ...blocks.blocks[0], inputs: { DO: block } }] } }
}
