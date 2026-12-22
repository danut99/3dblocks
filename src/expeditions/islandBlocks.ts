import * as Blockly from 'blockly/core'
import * as En from 'blockly/msg/en'
import { makeTheme } from '../landing/blocks'
import type { Point } from '../world/terrain'
import { characterLooks, newObject, objectLabels } from './islandProject'
import type { IslandObject, IslandProjectMap, IslandRule } from './islandProject'
import { buildingKinds, islandLooks, radiusKinds } from './maps'
import type { Character, ExpeditionId, IslandShape, IslandStyle, IslandTerrain, SceneryAmount, Site } from './maps'

export const worldStart = 'island_world'
export const landBlock = 'island_land'
export const bridgeBlock = 'island_bridge'
export const riverBlock = 'island_river'
export const roadBlock = 'island_road'
const unlockBlock = 'island_unlock'
const finishBlock = 'island_finish'
const characters = Object.keys(characterLooks) as Character[]
const objectKinds = (Object.keys(objectLabels) as Site['kind'][]).filter((kind) => kind !== 'keeper')
const placeKinds = objectKinds.filter((kind) => !buildingKinds.has(kind))
const buildingList = objectKinds.filter((kind) => buildingKinds.has(kind))
/** Bridges and rivers join two points; the rest sit at one. */
export const isSpanBlock = (block: Blockly.Block) => block.type === bridgeBlock || block.type === riverBlock || block.type === roadBlock
const isPiece = (block: Blockly.Block) => isObjectBlock(block) || isSpanBlock(block)
const objectType = (kind: Site['kind']) => 'island_object_' + kind
const characterType = (kind: Character) => 'island_character_' + kind
const isType = (block: Blockly.Block, prefix: string) => block.type.startsWith(prefix)
export const isObjectBlock = (block: Blockly.Block) => isType(block, 'island_object_') || isType(block, 'island_character_')
export const isRuleBlock = (block: Blockly.Block) => block.type === unlockBlock || block.type === finishBlock
const textField = (name: string, text: string) => ({ type: 'field_input', name, text })
const labelField = (name: string, text: string) => ({ type: 'field_label_serializable', name, text })
const dropdown = (name: string, options: string[][]) => ({ type: 'field_dropdown', name, options })
const statement = (name: string, check: string) => ({ type: 'input_statement', name, check })
const numberField = (name: string, value: number, min = -100, max = 100) =>
  ({ type: 'field_number', name, value, min, max, precision: 0.1 })
const positionFields = [numberField('X', 0), numberField('Z', 0)]
const appearance = characters.map((id) => [characterLooks[id].name, id])
const shapes: [string, IslandShape][] = [['Organic', 'pebble'], ['Round', 'round'], ['Cove', 'cove'], ['Jagged', 'jagged']]
const styles: [string, string][] = [['same as world', 'auto'], ...(Object.entries(islandLooks) as [IslandStyle, (typeof islandLooks)[IslandStyle]][]).map(([id, { name }]): [string, string] => [name, id])]
const terrains: [string, IslandTerrain][] = [['Bare', 'plain'], ['Grass', 'grass'], ['Meadow', 'meadow'], ['Flowers', 'flowers'], ['Forest', 'forest'], ['Rocky', 'rocky']]

let registered = false
export function registerIslandBlocks() {
  if (registered) return
  registered = true
  Blockly.setLocale(En as unknown as Record<string, string>)
  const item = (type: string, style: string, check: string | string[], message0: string, args0: object[]) =>
    ({ type, style: style + '_blocks', previousStatement: check, nextStatement: check, message0, args0 })
  Blockly.common.defineBlocksWithJsonArray([
    {
      type: worldStart, style: 'world_blocks', message0: 'island %1 · explorer %2',
      args0: [dropdown('THEME', [['Cloudgarden', 'cloudgarden'], ['Lantern Marsh', 'lantern-marsh']]), dropdown('PLAYER', appearance)],
      message1: 'start at x %1 z %2', args1: [numberField('X', 0), numberField('Z', 3)],
      message2: 'Islands %1', args2: [statement('TERRAIN', 'terrain')],
      message3: 'Between islands %1', args3: [statement('OBJECTS', 'object')],
      message4: 'Rules %1', args4: [statement('RULES', 'rule')],
    },
    { ...item(landBlock, 'terrain', 'terrain', 'land at x %1 z %2', positionFields),
      message1: 'width %1 depth %2', args1: [numberField('WIDTH', 36, 4, 80), numberField('DEPTH', 28, 4, 80)],
      message2: 'shape %1 terrain %2', args2: [dropdown('SHAPE', shapes), dropdown('TERRAIN', terrains)],
      message3: 'style %1', args3: [dropdown('STYLE', styles)],
      message4: 'scenery %1 variation %2', args4: [dropdown('AMOUNT', [['normal', 'normal'], ['none', 'none'], ['few', 'few'], ['lots', 'lots']]), numberField('SEED', 0, 0, 99)],
      message5: 'on this island %1', args5: [statement('ITEMS', 'object')] },
    { ...item(bridgeBlock, 'objects', ['object', 'terrain'], 'bridge %1', [textField('NAME', 'Boardwalk')]),
      message1: 'from x %1 z %2', args1: positionFields, message2: 'to x %1 z %2', args2: [numberField('TX', 0), numberField('TZ', -5)] },
    { ...item(riverBlock, 'terrain', ['object', 'terrain'], 'river %1', [textField('NAME', 'River')]),
      message1: 'from x %1 z %2', args1: positionFields, message2: 'to x %1 z %2', args2: [numberField('TX', 0), numberField('TZ', -8)],
      message3: 'width %1', args3: [numberField('WIDTH', 2.4, 1, 8)] },
    { ...item(roadBlock, 'terrain', ['object', 'terrain'], 'road %1', [textField('NAME', 'Road')]),
      message1: 'from x %1 z %2', args1: positionFields, message2: 'to x %1 z %2', args2: [numberField('TX', 0), numberField('TZ', 8)],
      message3: 'width %1', args3: [numberField('WIDTH', 1.8, 0.8, 4)] },
    ...characters.map((id) => ({ ...item(characterType(id), 'characters', 'object', characterLooks[id].name + ' %1',
      [textField('NAME', characterLooks[id].name)]), message1: 'at x %1 z %2', args1: positionFields })),
    ...objectKinds.map((kind) => ({ ...item(objectType(kind), buildingKinds.has(kind) ? 'buildings' : 'objects', 'object', objectLabels[kind] + ' %1',
      [textField('NAME', objectLabels[kind])]), message1: 'at x %1 z %2', args1: positionFields,
      ...(buildingKinds.has(kind) ? { message2: 'turn %1 °', args2: [numberField('TURN', 0, 0, 360)] }
        : radiusKinds[kind] ? { message2: 'radius %1', args2: [numberField('SIZE', radiusKinds[kind], 2, 10)] } : {}) })),
    item(unlockBlock, 'rules', 'rule', 'unlock %1 after using %2 %3',
      [labelField('TARGET', 'choose target'), labelField('FIRST', 'choose trigger'), labelField('SECOND', '')]),
    item(finishBlock, 'rules', 'rule', 'finish the story after using %1 %2',
      [labelField('FIRST', 'choose trigger'), labelField('SECOND', '')]),
  ])
}

const natureKinds: Site['kind'][] = ['tree', 'flowers', 'rocks', 'grass', 'grove', 'blossoms', 'boulders', 'butterflies', 'clearing']
const sportKinds: Site['kind'][] = ['football', 'tennis', 'playground', 'park', 'bench', 'hedge', 'flowerbed']
const objectBlock = (kind: Site['kind']) => ({ type: objectType(kind), label: objectLabels[kind], section: 'OBJECTS' })

/** The pieces, grouped the same way in the Add menu tabs and the block toolbox. Anything not listed elsewhere lands in Story. */
export const islandBlockLibrary = [
  { id: 'land', name: 'Land & water', short: 'Land', colour: '#397257', blocks: [
    { type: landBlock, label: 'Land', section: 'TERRAIN' }, { type: riverBlock, label: 'River', section: 'OBJECTS' },
    { type: roadBlock, label: 'Road', section: 'OBJECTS' }, { type: bridgeBlock, label: 'Bridge', section: 'OBJECTS' }, objectBlock('pond')] },
  { id: 'nature', name: 'Nature', short: 'Nature', colour: '#4f9e2c', blocks: natureKinds.map(objectBlock) },
  { id: 'story', name: 'Story', short: 'Story', colour: '#7553ab', blocks: [
    ...characters.map((id) => ({ type: characterType(id), label: characterLooks[id].name, section: 'OBJECTS' })),
    ...placeKinds.filter((kind) => kind !== 'pond' && !natureKinds.includes(kind)).map(objectBlock)] },
  { id: 'buildings', name: 'Buildings', short: 'Buildings', colour: '#b8791f', blocks: buildingList.filter((kind) => !sportKinds.includes(kind)).map(objectBlock) },
  { id: 'sports', name: 'Sports & parks', short: 'Sports', colour: '#e0603a', blocks: sportKinds.map(objectBlock) },
  { id: 'rules', name: 'Rules', short: 'Rules', colour: '#3f6da5', blocks: [
    { type: unlockBlock, label: 'Unlock after interacting', section: 'RULES' },
    { type: finishBlock, label: 'Finish after interacting', section: 'RULES' },
  ] },
]
export const islandToolbox = {
  kind: 'categoryToolbox',
  contents: islandBlockLibrary.map(({ id, short, colour, blocks }) => ({
    kind: 'category', name: short, toolboxitemid: id, colour, contents: blocks.map(({ type }) => ({ kind: 'block', type })),
  })),
}
export const islandTheme = () => makeTheme('sprout-island-editor', {
  world: '#397257', terrain: '#397257', characters: '#7553ab', objects: '#a35f32', buildings: '#b8791f', rules: '#3f6da5',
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
  const terrain = chain(map.land.map(({ id, x, z, rx, rz, shape = 'pebble', terrain = 'meadow', style = 'auto', amount = 'normal', variation = 0 }) =>
    ({ type: landBlock, id, fields: { X: x, Z: z, WIDTH: 2 * rx, DEPTH: 2 * rz, SHAPE: shape, TERRAIN: terrain, STYLE: style, AMOUNT: amount, SEED: variation } })))
  // Everything starts between islands; regroupIsland() moves each piece onto the island it sits on.
  const objects = chain([
    ...map.bridges.map(({ id, name, from, to }) => ({ type: bridgeBlock, id, fields: { NAME: name, X: from.x, Z: from.z, TX: to.x, TZ: to.z } })),
    ...(map.rivers ?? []).map(({ id, name, from, to, width }) => ({ type: riverBlock, id, fields: { NAME: name, X: from.x, Z: from.z, TX: to.x, TZ: to.z, WIDTH: width } })),
    ...(map.roads ?? []).map(({ id, name, from, to, width }) => ({ type: roadBlock, id, fields: { NAME: name, X: from.x, Z: from.z, TX: to.x, TZ: to.z, WIDTH: width } })),
    ...map.objects.map(({ id, kind, character, name, x, z, turn, size, ...details }) => ({
      type: kind === 'keeper' ? characterType(character ?? 'guide') : objectType(kind),
      id, fields: { NAME: name, X: x, Z: z, ...(buildingKinds.has(kind) ? { TURN: turn ?? 0 } : {}), ...(radiusKinds[kind] ? { SIZE: size ?? radiusKinds[kind] } : {}) }, data: JSON.stringify(details),
    })),
  ])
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
  return { ...object, ...details<Pick<IslandObject, 'text' | 'action' | 'result' | 'locked' | 'choices' | 'colour'>>(block), name: name || object.name,
    ...(block.getField('TURN') ? { turn: Number(block.getFieldValue('TURN')) } : {}),
    ...(block.getField('SIZE') ? { size: Number(block.getFieldValue('SIZE')) } : {}) }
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
    intro, ending, spawn: blockPoint(root), land: [], bridges: [], rivers: [], roads: [], objects: [], rules: [],
  }
  const usable = (block: Blockly.Block | null) => {
    const blocks: Blockly.Block[] = []
    for (let next = block; next; next = next.getNextBlock()) {
      if (next.isEnabled() && !next.isInsertionMarker()) blocks.push(next)
    }
    return blocks
  }
  const attached = (input: string) => usable(root.getInputTargetBlock(input))
  const take = (block: Blockly.Block) => {
    if (block.type === bridgeBlock) map.bridges.push({ id: block.id, name: String(block.getFieldValue('NAME')).trim().slice(0, 60) || 'Bridge',
      from: blockPoint(block), to: blockPoint(block, 'TX', 'TZ') })
    else if (block.type === riverBlock) map.rivers!.push({ id: block.id, name: String(block.getFieldValue('NAME')).trim().slice(0, 60) || 'River',
      from: blockPoint(block), to: blockPoint(block, 'TX', 'TZ'), width: Number(block.getFieldValue('WIDTH')) })
    else if (block.type === roadBlock) map.roads!.push({ id: block.id, name: String(block.getFieldValue('NAME')).trim().slice(0, 60) || 'Road',
      from: blockPoint(block), to: blockPoint(block, 'TX', 'TZ'), width: Number(block.getFieldValue('WIDTH')) })
    else if (isObjectBlock(block)) map.objects.push(objectFromBlock(block))
  }
  for (const block of attached('TERRAIN')) {
    if (block.type !== landBlock) { take(block); continue }
    map.land.push({ id: block.id, ...blockPoint(block),
      rx: Number(block.getFieldValue('WIDTH')) / 2, rz: Number(block.getFieldValue('DEPTH')) / 2,
      shape: block.getFieldValue('SHAPE') as IslandShape, terrain: block.getFieldValue('TERRAIN') as IslandTerrain,
      ...(block.getFieldValue('STYLE') && block.getFieldValue('STYLE') !== 'auto' ? { style: block.getFieldValue('STYLE') as IslandStyle } : {}),
      ...(block.getFieldValue('AMOUNT') && block.getFieldValue('AMOUNT') !== 'normal' ? { amount: block.getFieldValue('AMOUNT') as SceneryAmount } : {}),
      ...(Number(block.getFieldValue('SEED')) ? { variation: Number(block.getFieldValue('SEED')) } : {}) })
    usable(block.getInputTargetBlock('ITEMS')).forEach(take)
  }
  attached('OBJECTS').forEach(take)
  map.rules = attached('RULES').filter(isRuleBlock).map(ruleFromBlock)
  return map
}

/** The island a point belongs to: the nearest one, as long as the point is on or right beside it. */
export function nearestLand(lands: { x: number; z: number; rx: number; rz: number }[], point: Point) {
  let best = -1
  let bestDistance = 1.35
  lands.forEach(({ x, z, rx, rz }, index) => {
    const distance = Math.hypot((point.x - x) / rx, (point.z - z) / rz)
    if (distance <= bestDistance) { best = index; bestDistance = distance }
  })
  return best
}

const chainOf = (first: Blockly.Block | null) => {
  const blocks: Blockly.Block[] = []
  for (let block = first; block; block = block.getNextBlock()) blocks.push(block)
  return blocks
}
const islandBlocks = (root: Blockly.Block) => chainOf(root.getInputTargetBlock('TERRAIN')).filter((block) => block.type === landBlock)

/** Puts every bridge, character and object inside the island block it sits on. Returns true when something moved. */
export function regroupIsland(workspace: Blockly.Workspace) {
  const root = workspace.getBlocksByType(worldStart, false)[0]
  if (!root) return false
  const lands = islandBlocks(root)
  const geometry = lands.map((land) => ({ ...blockPoint(land), rx: Number(land.getFieldValue('WIDTH')) / 2, rz: Number(land.getFieldValue('DEPTH')) / 2 }))
  const legacy = chainOf(root.getInputTargetBlock('TERRAIN')).filter((block) => block.type === bridgeBlock)
  const pieces = [...legacy, ...lands.flatMap((land) => chainOf(land.getInputTargetBlock('ITEMS'))), ...chainOf(root.getInputTargetBlock('OBJECTS'))]
  let moved = false
  Blockly.Events.disable()
  try {
    for (const piece of pieces) {
      const index = nearestLand(geometry, blockPoint(piece))
      const owner = index >= 0 ? lands[index] : root
      if (piece.getSurroundParent() === owner && !legacy.includes(piece)) continue
      const input = owner === root ? 'OBJECTS' : 'ITEMS'
      piece.unplug(true)
      let tail = owner.getInputTargetBlock(input)
      while (tail?.getNextBlock()) tail = tail.getNextBlock()
      const connection = tail ? tail.nextConnection : owner.getInput(input)?.connection
      if (connection && piece.previousConnection) { connection.connect(piece.previousConnection); moved = true }
    }
  } finally { Blockly.Events.enable() }
  return moved
}

/** Keeps the island you are working on open and folds the others into one line. */
export function focusIsland(workspace: Blockly.Workspace, block: Blockly.Block | null) {
  const root = workspace.getBlocksByType(worldStart, false)[0]
  if (!root || !block) return
  const parent = block.getSurroundParent()
  const target = block.type === landBlock ? block : parent?.type === landBlock ? parent : null
  if (!target) return
  Blockly.Events.disable()
  try {
    for (const land of islandBlocks(root)) {
      const fold = land !== target
      if (land.isCollapsed() !== fold) land.setCollapsed(fold)
    }
  } finally { Blockly.Events.enable() }
}

/** Opens every island so a block can be dropped onto any of them. */
export function openIslands(workspace: Blockly.Workspace) {
  const root = workspace.getBlocksByType(worldStart, false)[0]
  if (!root) return
  Blockly.Events.disable()
  try { for (const land of islandBlocks(root)) if (land.isCollapsed()) land.setCollapsed(false) }
  finally { Blockly.Events.enable() }
}

/** A piece dropped into an island block moves to that island on the map. Returns true when it moved. */
export function snapToIsland(block: Blockly.Block) {
  const land = block.getSurroundParent()
  if (!land || land.type !== landBlock || !isPiece(block)) return false
  const center = blockPoint(land)
  const rx = Number(land.getFieldValue('WIDTH')) / 2
  const rz = Number(land.getFieldValue('DEPTH')) / 2
  if (nearestLand([{ ...center, rx, rz }], blockPoint(block)) === 0) return false
  // Spread several pieces around the island instead of stacking them.
  const angle = Math.max(0, chainOf(land.getInputTargetBlock('ITEMS')).indexOf(block)) * 1.3
  const at = { x: Math.round((center.x + Math.cos(angle) * rx * 0.45) * 2) / 2, z: Math.round((center.z + Math.sin(angle) * rz * 0.45) * 2) / 2 }
  setBlockPoint(block, at)
  if (isSpanBlock(block)) setBlockPoint(block, { x: at.x + 5, z: at.z }, 'TX', 'TZ')
  return true
}
