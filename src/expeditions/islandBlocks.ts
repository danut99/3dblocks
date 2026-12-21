import * as Blockly from 'blockly/core'
import * as En from 'blockly/msg/en'
import { makeTheme } from '../landing/blocks'
import type { Point } from '../world/terrain'
import { characterLooks, newObject, objectLabels } from './islandProject'
import type { IslandObject, IslandProjectMap, IslandRule } from './islandProject'
import type { Character, ExpeditionId, Site } from './maps'

export const worldStart = 'island_world'
export const landBlock = 'island_land'
export const bridgeBlock = 'island_bridge'
const unlockBlock = 'island_unlock'
const finishBlock = 'island_finish'
const characters = Object.keys(characterLooks) as Character[]
const objectKinds = (Object.keys(objectLabels) as Site['kind'][]).filter((kind) => kind !== 'keeper')
const objectType = (kind: Site['kind']) => 'island_object_' + kind
const characterType = (kind: Character) => 'island_character_' + kind
const isType = (block: Blockly.Block, prefix: string) => block.type.startsWith(prefix)
export const isObjectBlock = (block: Blockly.Block) => isType(block, 'island_object_') || isType(block, 'island_character_')
export const isRuleBlock = (block: Blockly.Block) => block.type === unlockBlock || block.type === finishBlock
const textField = (name: string, text: string) => ({ type: 'field_input', name, text })
const labelField = (name: string, text: string) => ({ type: 'field_label_serializable', name, text })
const dropdown = (name: string, options: string[][]) => ({ type: 'field_dropdown', name, options })
const statement = (name: string, check: string) => ({ type: 'input_statement', name, check })
const numberField = (name: string, value: number, min = -42, max = 42) =>
  ({ type: 'field_number', name, value, min, max, precision: 0.1 })
const positionFields = [numberField('X', 0), numberField('Z', 0)]
const appearance = characters.map((id) => [characterLooks[id].name, id])

let registered = false
export function registerIslandBlocks() {
  if (registered) return
  registered = true
  Blockly.setLocale(En as unknown as Record<string, string>)
  const item = (type: string, style: string, check: string, message0: string, args0: object[]) =>
    ({ type, style: style + '_blocks', previousStatement: check, nextStatement: check, message0, args0 })
  Blockly.common.defineBlocksWithJsonArray([
    {
      type: worldStart, style: 'world_blocks', message0: 'island %1 · explorer %2',
      args0: [dropdown('THEME', [['Cloudgarden', 'cloudgarden'], ['Lantern Marsh', 'lantern-marsh']]), dropdown('PLAYER', appearance)],
      message1: 'start at x %1 z %2', args1: [numberField('X', 0), numberField('Z', 3)],
      message2: 'Terrain %1', args2: [statement('TERRAIN', 'terrain')],
      message3: 'Characters and objects %1', args3: [statement('OBJECTS', 'object')],
      message4: 'Rules %1', args4: [statement('RULES', 'rule')],
    },
    { ...item(landBlock, 'terrain', 'terrain', 'land at x %1 z %2', positionFields),
      message1: 'width %1 depth %2', args1: [numberField('WIDTH', 14, 4, 40), numberField('DEPTH', 12, 4, 40)] },
    { ...item(bridgeBlock, 'objects', 'terrain', 'bridge %1', [textField('NAME', 'Boardwalk')]),
      message1: 'from x %1 z %2', args1: positionFields, message2: 'to x %1 z %2', args2: [numberField('TX', 0), numberField('TZ', -5)] },
    ...characters.map((id) => ({ ...item(characterType(id), 'characters', 'object', characterLooks[id].name + ' %1',
      [textField('NAME', characterLooks[id].name)]), message1: 'at x %1 z %2', args1: positionFields })),
    ...objectKinds.map((kind) => ({ ...item(objectType(kind), 'objects', 'object', objectLabels[kind] + ' %1',
      [textField('NAME', objectLabels[kind])]), message1: 'at x %1 z %2', args1: positionFields })),
    item(unlockBlock, 'rules', 'rule', 'unlock %1 after using %2 %3',
      [labelField('TARGET', 'choose target'), labelField('FIRST', 'choose trigger'), labelField('SECOND', '')]),
    item(finishBlock, 'rules', 'rule', 'finish the story after using %1 %2',
      [labelField('FIRST', 'choose trigger'), labelField('SECOND', '')]),
  ])
}

export const islandBlockLibrary = [
  { name: 'Terrain', colour: '#397257', blocks: [{ type: landBlock, label: 'Land', section: 'TERRAIN' }] },
  { name: 'Characters', colour: '#7553ab', blocks: characters.map((id) =>
    ({ type: characterType(id), label: characterLooks[id].name, section: 'OBJECTS' })) },
  { name: 'Objects', colour: '#ad683b', blocks: [{ type: bridgeBlock, label: 'Bridge', section: 'TERRAIN' },
    ...objectKinds.map((kind) => ({ type: objectType(kind), label: objectLabels[kind], section: 'OBJECTS' }))] },
  { name: 'Rules', colour: '#3f6da5', blocks: [
    { type: unlockBlock, label: 'Unlock after interacting', section: 'RULES' },
    { type: finishBlock, label: 'Finish after interacting', section: 'RULES' },
  ] },
]
export const islandToolbox = {
  kind: 'categoryToolbox',
  contents: islandBlockLibrary.map(({ name, colour, blocks }) => ({
    kind: 'category', name, colour, contents: blocks.map(({ type }) => ({ kind: 'block', type })),
  })),
}
export const islandTheme = () => makeTheme('sprout-island-editor', {
  world: '#397257', terrain: '#397257', characters: '#7553ab', objects: '#a35f32', rules: '#3f6da5',
}, {})

type State = { type: string; id: string; fields?: Record<string, string | number>; data?: string; disabledReasons?: string[]; next?: { block: State } }
function chain(states: State[]) {
  let next: { block: State } | undefined
  for (const state of [...states].reverse()) next = { block: { ...state, ...(next ? { next } : {}) } }
  return next
}

export function ruleLabels(rule: IslandRule, map: IslandProjectMap): Record<string, string> {
  const name = (id: string) => map.objects.find((object) => object.id === id)?.name ?? map.bridges.find((bridge) => bridge.id === id)?.name
  const second = name(rule.after[1])
  return { ...(rule.kind === 'unlock' ? { TARGET: name(rule.target) ?? 'choose target' } : {}),
    FIRST: name(rule.after[0]) ?? 'choose trigger', SECOND: second ? 'and ' + second : '' }
}

export function islandWorkspaceState(map: IslandProjectMap) {
  const terrain = chain([
    ...map.land.map(({ id, x, z, rx, rz }) => ({ type: landBlock, id, fields: { X: x, Z: z, WIDTH: 2 * rx, DEPTH: 2 * rz } })),
    ...map.bridges.map(({ id, name, from, to }) => ({ type: bridgeBlock, id, fields: { NAME: name, X: from.x, Z: from.z, TX: to.x, TZ: to.z } })),
  ])
  const objects = chain(map.objects.map(({ id, kind, character, name, x, z, ...details }) => ({
    type: kind === 'keeper' ? characterType(character ?? 'guide') : objectType(kind),
    id, fields: { NAME: name, X: x, Z: z }, data: JSON.stringify(details),
  })))
  const rules = chain(map.rules.map((rule) => ({
    type: rule.kind === 'finish' ? finishBlock : unlockBlock, id: rule.id,
    fields: ruleLabels(rule, map), data: JSON.stringify({ target: rule.target, after: rule.after }),
  })))
  return { blocks: { languageVersion: 0, blocks: [{
    type: worldStart, id: 'island', x: 16, y: 20, deletable: false, movable: false,
    fields: { THEME: map.theme, PLAYER: map.player, X: map.spawn.x, Z: map.spawn.z },
    data: JSON.stringify({ intro: map.intro, ending: map.ending }),
    inputs: { ...(terrain && { TERRAIN: terrain }), ...(objects && { OBJECTS: objects }), ...(rules && { RULES: rules }) },
  }] } }
}

function details<T>(block: Blockly.Block): Partial<T> {
  try { return JSON.parse(block.data ?? '{}') as Partial<T> } catch { return {} }
}
export const blockPoint = (block: Blockly.Block, x = 'X', z = 'Z'): Point => ({ x: Number(block.getFieldValue(x)), z: Number(block.getFieldValue(z)) })
export function setBlockPoint(block: Blockly.Block, point: Point, x = 'X', z = 'Z') {
  block.setFieldValue(point.x, x)
  block.setFieldValue(point.z, z)
}

export function objectFromBlock(block: Blockly.Block): IslandObject {
  const character = isType(block, 'island_character_') ? block.type.slice('island_character_'.length) as Character : undefined
  const kind = character ? 'keeper' : block.type.slice('island_object_'.length) as Site['kind']
  const name = String(block.getFieldValue('NAME')).trim().slice(0, 60)
  const object = newObject(kind, blockPoint(block), block.id, character)
  return { ...object, ...details<Pick<IslandObject, 'text' | 'action' | 'result' | 'locked' | 'choices'>>(block), name: name || object.name }
}

export function ruleFromBlock(block: Blockly.Block): IslandRule {
  const { target = '', after = [] } = details<IslandRule>(block)
  return { id: block.id, kind: block.type === finishBlock ? 'finish' : 'unlock', target, after }
}

export function readIsland(workspace: Blockly.Workspace, fallback: IslandProjectMap): IslandProjectMap {
  const root = workspace.getBlocksByType(worldStart, false)[0]
  if (!root) return fallback
  const { intro = '', ending = 'Adventure complete' } = details<IslandProjectMap>(root)
  const map: IslandProjectMap = {
    theme: root.getFieldValue('THEME') as ExpeditionId, player: root.getFieldValue('PLAYER') as Character,
    intro, ending, spawn: blockPoint(root), land: [], bridges: [], objects: [], rules: [],
  }
  const attached = (input: string) => {
    const blocks: Blockly.Block[] = []
    for (let block = root.getInputTargetBlock(input); block; block = block.getNextBlock()) {
      if (block.isEnabled() && !block.isInsertionMarker()) blocks.push(block)
    }
    return blocks
  }
  for (const block of attached('TERRAIN')) {
    if (block.type === landBlock) map.land.push({ id: block.id, ...blockPoint(block), rx: Number(block.getFieldValue('WIDTH')) / 2, rz: Number(block.getFieldValue('DEPTH')) / 2 })
    else if (block.type === bridgeBlock) map.bridges.push({ id: block.id, name: String(block.getFieldValue('NAME')).trim().slice(0, 60) || 'Bridge',
      from: blockPoint(block), to: blockPoint(block, 'TX', 'TZ') })
  }
  map.objects = attached('OBJECTS').filter(isObjectBlock).map(objectFromBlock)
  map.rules = attached('RULES').filter(isRuleBlock).map(ruleFromBlock)
  return map
}
