import * as Blockly from 'blockly/core'
import * as En from 'blockly/msg/en'
import { makeTheme } from '../landing/blocks'
import type { Point } from '../world/terrain'
import { characterLooks, newObject, objectLabels } from './islandProject'
import type { IslandObject, IslandProjectMap, IslandRule } from './islandProject'
import { buildingKinds, decorKinds, defaultSpawnTurn, groupCountRange, groupGap, groupLayouts, groupName, groupTypes, isGroupKind, islandLooks, lakeDepth, lakeShapes, lakeWidth, radiusKinds, radiusMax, radiusMin } from './maps'
import type { BridgeStyle, Character, ExpeditionId, Group, GroupKind, GroupLayout, IslandShape, IslandStyle, IslandTerrain, PathStyle, SceneryAmount, Site } from './maps'

export const worldStart = 'island_world'
export const landBlock = 'island_land'
export const bridgeBlock = 'island_bridge'
export const riverBlock = 'island_river'
export const roadBlock = 'island_road'
const unlockBlock = 'island_unlock'
const finishBlock = 'island_finish'
const sitBlock = 'island_sit'
const jumpBlock = 'island_jump'
const ruleKinds: Record<string, IslandRule['kind']> = { [unlockBlock]: 'unlock', [finishBlock]: 'finish', [sitBlock]: 'sit', [jumpBlock]: 'jump' }
const ruleTypes = Object.fromEntries(Object.entries(ruleKinds).map(([type, kind]) => [kind, type])) as Record<IslandRule['kind'], string>
const characters = Object.keys(characterLooks) as Character[]
const objectKinds = (Object.keys(objectLabels) as Site['kind'][]).filter((kind) => kind !== 'keeper' && !isGroupKind(kind))
const groupKinds = Object.keys(groupTypes) as GroupKind[]
/** Single pieces that groups now cover (a group of 1 is one piece). Their blocks still load in older islands, but the menus offer groups. */
const groupedKinds = new Set<string>(['tree', 'pine', 'palm', 'willow', 'cherry', 'grove', 'flowers', 'blossoms', 'bush', 'flowerbush', 'lilies', 'rocks', 'boulders',
  'fence', 'wall', 'hedge', 'posts', 'lamppost', 'groundlamp', 'torch'])
const groupTypeOptions = (kind: GroupKind) => [...groupTypes[kind].types.map(([label, id]) => [label, id]), ...(groupTypes[kind].mixed ? [['mixed', 'mixed']] : [])]
/** Buildings and outdoor decor can be turned to face any way. */
export const turnable = (kind: string) => kind === 'keeper' || buildingKinds.has(kind) || decorKinds.has(kind)
export const pathStyles: [string, PathStyle][] = [['lamp-lit avenue', 'avenue'], ['dirt path', 'dirt'], ['gravel', 'gravel'], ['stone pavers', 'pavers'], ['wooden deck', 'deck'], ['stepping stones', 'stepping'], ['asphalt', 'asphalt']]
export const bridgeStyles: [string, BridgeStyle][] = [['boardwalk', 'boardwalk'], ['arched wood', 'arch'], ['rope bridge', 'rope'], ['stone', 'stone']]
/** Bridges and rivers join two points; the rest sit at one. */
export const isSpanBlock = (block: Blockly.Block) => block.type === bridgeBlock || block.type === riverBlock || block.type === roadBlock
const isPiece = (block: Blockly.Block) => isObjectBlock(block) || isSpanBlock(block)
const objectType = (kind: Site['kind']) => 'island_object_' + kind
const characterType = (kind: Character) => 'island_character_' + kind
const isType = (block: Blockly.Block, prefix: string) => block.type.startsWith(prefix)
export const isObjectBlock = (block: Blockly.Block) => isType(block, 'island_object_') || isType(block, 'island_character_')
export const isRuleBlock = (block: Blockly.Block) => block.type in ruleKinds
const textField = (name: string, text: string) => ({ type: 'field_input', name, text })
const labelField = (name: string, text: string) => ({ type: 'field_label_serializable', name, text })
const dropdown = (name: string, options: string[][]) => ({ type: 'field_dropdown', name, options })
const statement = (name: string, check: string) => ({ type: 'input_statement', name, check })
const numberField = (name: string, value: number, min = -200, max = 200) =>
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
      message1: 'start at x %1 z %2 facing %3 °', args1: [numberField('X', 0), numberField('Z', 3), numberField('TURN', defaultSpawnTurn, 0, 360)],
      message2: 'Islands %1', args2: [statement('TERRAIN', 'terrain')],
      message3: 'Between islands %1', args3: [statement('OBJECTS', 'object')],
      message4: 'Rules %1', args4: [statement('RULES', 'rule')],
    },
    { ...item(landBlock, 'terrain', 'terrain', 'land at x %1 z %2', positionFields),
      message1: 'width %1 depth %2', args1: [numberField('WIDTH', 36, 4, 160), numberField('DEPTH', 28, 4, 160)],
      message2: 'shape %1 terrain %2', args2: [dropdown('SHAPE', shapes), dropdown('TERRAIN', terrains)],
      message3: 'style %1 shore %2', args3: [dropdown('STYLE', styles), dropdown('TRACK', [['plain', 'none'], ['running track', 'track']])],
      message4: 'scenery %1 variation %2', args4: [dropdown('AMOUNT', [['normal', 'normal'], ['none', 'none'], ['few', 'few'], ['lots', 'lots']]), numberField('SEED', 0, 0, 99)],
      message5: 'on this island %1', args5: [statement('ITEMS', 'object')] },
    { ...item(bridgeBlock, 'objects', ['object', 'terrain'], 'bridge %1', [textField('NAME', 'Boardwalk')]),
      message1: 'from x %1 z %2', args1: positionFields, message2: 'to x %1 z %2', args2: [numberField('TX', 0), numberField('TZ', -5)],
      message3: 'style %1', args3: [dropdown('STYLE', bridgeStyles)] },
    { ...item(riverBlock, 'terrain', ['object', 'terrain'], 'river %1', [textField('NAME', 'River')]),
      message1: 'from x %1 z %2', args1: positionFields, message2: 'to x %1 z %2', args2: [numberField('TX', 0), numberField('TZ', -8)],
      message3: 'width %1', args3: [numberField('WIDTH', 2.4, 1, 8)] },
    { ...item(roadBlock, 'terrain', ['object', 'terrain'], 'road %1', [textField('NAME', 'Road')]),
      message1: 'from x %1 z %2', args1: positionFields, message2: 'to x %1 z %2', args2: [numberField('TX', 0), numberField('TZ', 8)],
      message3: 'width %1', args3: [numberField('WIDTH', 1.8, 0.8, 4)], message4: 'style %1', args4: [dropdown('STYLE', pathStyles)] },
    ...characters.map((id) => ({ ...item(characterType(id), 'characters', 'object', characterLooks[id].name + ' %1',
      [textField('NAME', characterLooks[id].name)]), message1: 'at x %1 z %2', args1: positionFields,
      message2: 'turn %1 \u00b0', args2: [numberField('TURN', 0, 0, 360)] })),
    // One compact block per group: what, how many and how they are laid out; the name comes from what it holds.
    ...groupKinds.map((kind) => ({ ...item(objectType(kind), 'objects', 'object', '%1 × %2 %3', [dropdown('TYPE', groupTypeOptions(kind)),
      { type: 'field_number', name: 'COUNT', value: 1, min: groupCountRange[0], max: groupCountRange[1], precision: 1 }, dropdown('LAYOUT', groupLayouts)]),
      message1: 'at x %1 z %2 turn %3 °', args1: [...positionFields, numberField('TURN', 0, 0, 360)],
      message2: 'gap %1 variation %2', args2: [numberField('GAP', groupTypes[kind].types[0][3], 0, 10), { type: 'field_number', name: 'SEED', value: 0, min: 0, max: 99, precision: 1 }] })),
    ...objectKinds.map((kind) => ({ ...item(objectType(kind), buildingKinds.has(kind) ? 'buildings' : 'objects', 'object', objectLabels[kind] + ' %1',
      [textField('NAME', objectLabels[kind])]), message1: 'at x %1 z %2', args1: positionFields,
      ...(kind === 'lake' ? {
        message2: 'shape %1', args2: [dropdown('SHAPE', lakeShapes)],
        message3: 'width %1 depth %2', args3: [numberField('WIDTH', 16, 2, 80), numberField('DEPTH', 16, 2, 80)],
      } : turnable(kind) ? { message2: 'turn %1 °', args2: [numberField('TURN', 0, 0, 360)] }
        : radiusKinds[kind] ? { message2: 'radius %1', args2: [numberField('SIZE', radiusKinds[kind], radiusMin(kind), radiusMax(kind))] } : {}) })),
    item(unlockBlock, 'rules', 'rule', 'unlock %1 after using %2 %3',
      [labelField('TARGET', 'choose target'), labelField('FIRST', 'choose trigger'), labelField('SECOND', '')]),
    item(finishBlock, 'rules', 'rule', 'finish the story after using %1 %2',
      [labelField('FIRST', 'choose trigger'), labelField('SECOND', '')]),
    item(sitBlock, 'rules', 'rule', 'explorer can sit on %1', [labelField('TARGET', 'choose seat')]),
    item(jumpBlock, 'rules', 'rule', 'explorer can jump', []),
  ])
}

type Entry = { type: string; label: string; icon: string; section: 'TERRAIN' | 'OBJECTS' | 'RULES'; group?: string; fields?: Record<string, string> }
const objectBlock = (kind: Site['kind'], icon: string, group?: string): Entry => ({ type: objectType(kind), label: objectLabels[kind], icon, section: 'OBJECTS', group })
const objects = (group: string | undefined, list: [Site['kind'], string][]) => list.map(([kind, icon]) => objectBlock(kind, icon, group))
const pathBlock = (style: PathStyle, label: string, icon: string): Entry => ({ type: roadBlock, label, icon, section: 'OBJECTS', fields: { STYLE: style, NAME: label } })
/** A group block, ready-made for one kind of piece: `count` 1 places a single one. */
const groupBlock = (kind: GroupKind, type: string, label: string, icon: string, group?: string): Entry =>
  ({ type: objectType(kind), label, icon, section: 'OBJECTS', group, fields: { TYPE: type, GAP: String(groupGap(kind, type)) } })
const bridge = (style: BridgeStyle, label: string, icon: string): Entry => ({ type: bridgeBlock, label, icon, section: 'OBJECTS', group: 'Crossings', fields: { STYLE: style, NAME: label } })

/** The pieces, grouped the same way in the Add menu and the block toolbox. `group` adds a small heading inside a tab. */
export const islandBlockLibrary: { id: string; name: string; short: string; colour: string; blocks: (Entry & { key: string })[] }[] = ([
  { id: 'land', name: 'Land', short: 'Land', colour: '#397257', blocks: [
    { type: landBlock, label: 'Land', icon: '🏝️', section: 'TERRAIN' },
    ...objects(undefined, [['clearing', '⭕'], ['grass', '🌱']]),
    groupBlock('stones', 'rocks', 'Rocks', '🪨')] },
  { id: 'water', name: 'Water', short: 'Water', colour: '#2f8fc8', blocks: [
    { type: riverBlock, label: 'River', icon: '🏞️', section: 'OBJECTS' },
    ...objects(undefined, [['lake', '🌊'], ['pond', '🦆'], ['puddle', '💧'], ['pool', '🛁'], ['lappool', '🏊'], ['resortpool', '🏖️']])] },
  { id: 'paths', name: 'Paths', short: 'Paths', colour: '#a8774c', blocks: [
    pathBlock('asphalt', 'Asphalt road', '🚘'),
    pathBlock('dirt', 'Dirt path', '🟫'), pathBlock('gravel', 'Gravel road', '🩶'), pathBlock('pavers', 'Stone pavers', '🧱'),
    pathBlock('deck', 'Wooden deck', '🪵'), pathBlock('stepping', 'Stepping stones', '🦶'), pathBlock('avenue', 'Lamp-lit avenue', '🛤️')] },
  { id: 'trees', name: 'Trees', short: 'Trees', colour: '#2f7d4a', blocks: [
    groupBlock('trees', 'tree', 'Trees', '🌳'),
    ...objects(undefined, [['palmrow', '🎋']])] },
  { id: 'plants', name: 'Plants & flowers', short: 'Plants', colour: '#4f9e2c', blocks: [
    groupBlock('plants', 'flowers', 'Flowers & bushes', '🌼'),
    ...objects(undefined, [['flowerbed', '🪴'], ['butterflies', '🦋']])] },
  { id: 'outdoor', name: 'Outdoor', short: 'Outdoor', colour: '#c0703a', blocks: [
    groupBlock('row', 'fence', 'Fences, walls & hedges', '🚧', 'Boundaries'), ...objects('Boundaries', [['gardengate', '🚪']]),
    bridge('arch', 'Arched bridge', '🌉'), bridge('rope', 'Rope bridge', '🪢'), bridge('stone', 'Stone bridge', '🪨'), bridge('boardwalk', 'Boardwalk', '🛶'),
    ...objects('Relax', [['hammock', '😴'], ['swing', '🎠'], ['parasol', '⛱️'], ['lounger', '🏖️'], ['table', '🍽️'], ['stool', '🪑'], ['bench', '🛋️'], ['beanbag', '🫘'], ['fountain', '⛲']]),
    groupBlock('row', 'lamppost', 'Lamps & torches', '💡', 'Light'), ...objects('Light', [['lantern', '🏮'], ['campfire', '🔥'], ['floodlight', '🔦']]),
    ...objects('On water', [['pontoon', '🛟'], ['rowboat', '🚣'], ['canoe', '🛶'], ['sailboat', '⛵']]),
    ...objects('Props', [['supply', '🧰'], ['secret', '💎'], ['sign', '🪧'], ['switch', '🎚️']]),
    ...objects('Town', [['parking', '🅿️']])] },
  { id: 'buildings', name: 'Buildings', short: 'Buildings', colour: '#b8791f', blocks: [
    ...objects('Business', [['space-reception', '🛎️'], ['space-styling', '✂️'], ['space-treatment', '🌿'], ['space-counter', '☕'],
      ['space-display', '🛍️'], ['space-lounge', '🛋️'], ['booking', '📅']]),
    ...objects('Home', [['house', '🏡'], ['gazebo', '⛩️'], ['shed', '🛖'], ['boathouse', '⚓']]),
    ...objects('Resort', [['clubmodern', '🏢'], ['pergola', '⛱️']]),
    ...objects('Landmarks', [['beacon', '🗼'], ['vane', '🌀'], ['observatory', '🔭'], ['greenhouse', '🪴']]),
    ...objects('Village', [['gate', '🚩'], ['workshop', '🔧'], ['atelier', '🎨'], ['arena', '🏆'], ['clubhouse', '🏫'], ['cafe', '☕'],
      ['park', '⛲'], ['shop', '🛒'], ['lighthouse', '🗼'], ['windmill', '🌬️'], ['portal', '🌀']])] },
  { id: 'sports', name: 'Sports', short: 'Sports', colour: '#e0603a', blocks: objects(undefined, [['football', '⚽'], ['tennis', '🎾'], ['basketball', '🏀'], ['padel', '🏓'], ['playground', '🛝']]) },
  { id: 'characters', name: 'Characters', short: 'Characters', colour: '#7553ab', blocks: [
    ...characters.map((id): Entry => ({ type: characterType(id), label: characterLooks[id].name, icon: '🧑', section: 'OBJECTS' })),
  ] },
  { id: 'rules', name: 'Rules', short: 'Rules', colour: '#3f6da5', blocks: [
    { type: unlockBlock, label: 'Unlock after interacting', icon: '🔓', section: 'RULES' },
    { type: finishBlock, label: 'Finish after interacting', icon: '🏁', section: 'RULES' },
    { type: sitBlock, label: 'Sit on a seat (F)', icon: '🪑', section: 'RULES' },
    { type: jumpBlock, label: 'Jump (Space)', icon: '🦘', section: 'RULES' },
  ] },
] satisfies { id: string; name: string; short: string; colour: string; blocks: Entry[] }[]).map((tab) => ({
  ...tab, blocks: tab.blocks.map((entry) => ({ ...entry, key: entry.type + (entry.fields?.STYLE ? '-' + entry.fields.STYLE : entry.fields?.TYPE ? '-' + entry.fields.TYPE : '') })),
}))
// Keep unlisted buildings and outdoor objects available in their respective categories.
{
  const listed = new Set(islandBlockLibrary.flatMap(({ blocks }) => blocks.map(({ type }) => type)))
  for (const kind of objectKinds) {
    if (listed.has(objectType(kind)) || groupedKinds.has(kind)) continue
    const category = buildingKinds.has(kind) ? 'buildings' : 'outdoor'
    islandBlockLibrary.find(({ id }) => id === category)!.blocks.push({ ...objectBlock(kind, '✨', 'More'), key: objectType(kind) })
  }
}
export const islandToolbox = {
  kind: 'categoryToolbox',
  contents: islandBlockLibrary.map(({ id, short, colour, blocks }) => ({
    kind: 'category', name: short, toolboxitemid: id, colour, contents: blocks.map(({ type, fields }) => ({ kind: 'block', type, ...(fields ? { fields } : {}) })),
  })),
}
export const islandTheme = () => makeTheme('blokvale-island-editor', {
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
  if (rule.kind === 'sit') return { TARGET: name(rule.target) ?? 'choose seat' }
  if (rule.kind === 'jump') return {}
  const second = name(rule.after[1])
  return { ...(rule.kind === 'unlock' ? { TARGET: name(rule.target) ?? 'choose target' } : {}),
    FIRST: name(rule.after[0]) ?? 'choose trigger', SECOND: second ? 'and ' + second : '' }
}

export function islandWorkspaceState(map: IslandProjectMap) {
  const terrain = chain(map.land.map(({ id, x, z, rx, rz, shape = 'pebble', terrain = 'meadow', style = 'auto', amount = 'normal', variation = 0, outline, track }) =>
    ({ type: landBlock, id, fields: { X: x, Z: z, WIDTH: 2 * rx, DEPTH: 2 * rz, SHAPE: shape, TERRAIN: terrain, STYLE: style, TRACK: track ? 'track' : 'none', AMOUNT: amount, SEED: variation },
      ...(outline ? { data: JSON.stringify({ outline }) } : {}) })))
  // Everything starts between islands; regroupIsland() moves each piece onto the island it sits on.
  const objects = chain([
    ...map.bridges.map(({ id, name, from, to, style = 'boardwalk' }) => ({ type: bridgeBlock, id, fields: { NAME: name, X: from.x, Z: from.z, TX: to.x, TZ: to.z, STYLE: style } })),
    ...(map.rivers ?? []).map(({ id, name, from, to, width, points }) => ({ type: riverBlock, id, fields: { NAME: name, X: from.x, Z: from.z, TX: to.x, TZ: to.z, WIDTH: width },
      ...(points?.length ? { data: JSON.stringify({ points }) } : {}) })),
    ...(map.roads ?? []).map(({ id, name, from, to, width, points, style = 'avenue' }) => ({ type: roadBlock, id, fields: { NAME: name, X: from.x, Z: from.z, TX: to.x, TZ: to.z, WIDTH: width, STYLE: style },
      ...(points?.length ? { data: JSON.stringify({ points }) } : {}) })),
    ...map.objects.map(({ id, kind, character, name, x, z, turn, size, width, depth, lakeShape, group, ...details }) => ({
      type: kind === 'keeper' ? characterType(character ?? 'guide') : objectType(kind),
      id, fields: {
        ...(group ? {} : { NAME: name }), X: x, Z: z,
        ...(turnable(kind) || group ? { TURN: turn ?? 0 } : {}),
        ...(group ? { TYPE: group.type, COUNT: group.count, LAYOUT: group.layout, GAP: group.gap, SEED: group.seed } : {}),
        ...(kind === 'lake' ? { SHAPE: lakeShape ?? 'round', WIDTH: width ?? lakeWidth({ size }), DEPTH: depth ?? lakeDepth({ size }) }
          : radiusKinds[kind] ? { SIZE: size ?? radiusKinds[kind] } : {}),
      }, data: JSON.stringify(details),
    })),
  ])
  const rules = chain(map.rules.map((rule) => ({
    type: ruleTypes[rule.kind], id: rule.id,
    fields: ruleLabels(rule, map), data: JSON.stringify({ target: rule.target, after: rule.after }),
  })))
  return { blocks: { languageVersion: 0, blocks: [{
    type: worldStart, id: 'island', x: 16, y: 20, deletable: false, movable: false,
    fields: { THEME: map.theme, PLAYER: map.player, X: map.spawn.x, Z: map.spawn.z, TURN: map.spawnTurn ?? defaultSpawnTurn },
    data: JSON.stringify({ intro: map.intro, ending: map.ending, startInMap: map.startInMap }),
    inputs: { ...(terrain && { TERRAIN: terrain }), ...(objects && { OBJECTS: objects }), ...(rules && { RULES: rules }) },
  }] } }
}

export function blockDetails<T>(block: Blockly.Block): Partial<T> {
  try { return JSON.parse(block.data ?? '{}') as Partial<T> } catch { return {} }
}
export const blockPoint = (block: Blockly.Block, x = 'X', z = 'Z'): Point => ({ x: Number(block.getFieldValue(x)), z: Number(block.getFieldValue(z)) })
export function setBlockPoint(block: Blockly.Block, point: Point, x = 'X', z = 'Z') {
  block.setFieldValue(point.x, x)
  block.setFieldValue(point.z, z)
}

function groupFromBlock(block: Blockly.Block): Group {
  return { type: String(block.getFieldValue('TYPE')), count: Number(block.getFieldValue('COUNT')), layout: block.getFieldValue('LAYOUT') as GroupLayout,
    gap: Number(block.getFieldValue('GAP')), seed: Number(block.getFieldValue('SEED')) }
}

export function objectFromBlock(block: Blockly.Block): IslandObject {
  const character = isType(block, 'island_character_') ? block.type.slice('island_character_'.length) as Character : undefined
  const kind = character ? 'keeper' : block.type.slice('island_object_'.length) as Site['kind']
  const name = block.getField('NAME') ? String(block.getFieldValue('NAME')).trim().slice(0, 60) : ''
  const object = newObject(kind, blockPoint(block), block.id, character)
  return { ...object, ...blockDetails<Pick<IslandObject, 'text' | 'action' | 'result' | 'locked' | 'choices' | 'services' | 'colour' | 'width' | 'depth' | 'lakeShape' | 'outline' | 'scale' | 'marker' | 'arrival' | 'heightScale'>>(block), name: name || object.name,
    ...(block.getField('TURN') ? { turn: Number(block.getFieldValue('TURN')) } : {}),
    ...(block.getField('SIZE') ? { size: Number(block.getFieldValue('SIZE')) } : {}),
    ...(block.getField('LAYOUT') && !character ? (() => { const group = groupFromBlock(block); return { group, name: groupName(kind as GroupKind, group) } })() : {}),
    ...(kind === 'lake' && block.getField('SHAPE') ? { lakeShape: String(block.getFieldValue('SHAPE')) as IslandShape } : {}),
    ...(kind === 'lake' && block.getField('WIDTH') ? { width: Number(block.getFieldValue('WIDTH')) } : {}),
    ...(kind === 'lake' && block.getField('DEPTH') ? { depth: Number(block.getFieldValue('DEPTH')) } : {}) }
}

/** Convert older lake radius fields into the new independent width/depth fields. */
export function migrateLakeBlocks<T extends object>(workspace: T): T {
  const migrated = structuredClone(workspace)
  const visit = (value: unknown) => {
    if (Array.isArray(value)) { value.forEach(visit); return }
    if (!value || typeof value !== 'object') return
    const node = value as Record<string, unknown>
    if (node.type === objectType('lake') && node.fields && typeof node.fields === 'object') {
      const fields = node.fields as Record<string, unknown>
      if (fields.WIDTH === undefined && fields.DEPTH === undefined) {
        const radius = Number(fields.SIZE)
        const diameter = Number.isFinite(radius) && radius > 0 ? radius * 2 : 16
        fields.WIDTH = diameter
        fields.DEPTH = diameter
        fields.SHAPE = 'round'
      } else {
        fields.WIDTH ??= fields.DEPTH ?? 16
        fields.DEPTH ??= fields.WIDTH ?? 16
        fields.SHAPE ??= 'round'
      }
      delete fields.SIZE
    }
    Object.values(node).forEach(visit)
  }
  visit(migrated)
  return migrated
}

export function ruleFromBlock(block: Blockly.Block): IslandRule {
  const { target = '', after = [] } = blockDetails<IslandRule>(block)
  const kind = ruleKinds[block.type]
  return { id: block.id, kind, target: kind === 'jump' ? '' : target, after: kind === 'sit' || kind === 'jump' ? [] : after }
}

export function readIsland(workspace: Blockly.Workspace, fallback: IslandProjectMap): IslandProjectMap {
  const root = workspace.getBlocksByType(worldStart, false)[0]
  if (!root) return fallback
  const { intro = '', ending = 'Adventure complete', startInMap } = blockDetails<IslandProjectMap>(root)
  const spawnTurn = Number(root.getFieldValue('TURN'))
  const map: IslandProjectMap = {
    theme: root.getFieldValue('THEME') as ExpeditionId, player: root.getFieldValue('PLAYER') as Character,
    intro, ending, startInMap, spawn: blockPoint(root), ...(spawnTurn !== defaultSpawnTurn && { spawnTurn }),
    land: [], bridges: [], rivers: [], roads: [], objects: [], rules: [],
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
      from: blockPoint(block), to: blockPoint(block, 'TX', 'TZ'), style: (block.getFieldValue('STYLE') ?? 'boardwalk') as BridgeStyle })
    else if (block.type === riverBlock) map.rivers!.push({ id: block.id, name: String(block.getFieldValue('NAME')).trim().slice(0, 60) || 'River',
      from: blockPoint(block), to: blockPoint(block, 'TX', 'TZ'), width: Number(block.getFieldValue('WIDTH')), ...blockDetails<{ points?: Point[] }>(block) })
    else if (block.type === roadBlock) map.roads!.push({ id: block.id, name: String(block.getFieldValue('NAME')).trim().slice(0, 60) || 'Road',
      from: blockPoint(block), to: blockPoint(block, 'TX', 'TZ'), width: Number(block.getFieldValue('WIDTH')), style: (block.getFieldValue('STYLE') ?? 'avenue') as PathStyle,
      ...blockDetails<{ points?: Point[] }>(block) })
    else if (isObjectBlock(block)) map.objects.push(objectFromBlock(block))
  }
  for (const block of attached('TERRAIN')) {
    if (block.type !== landBlock) { take(block); continue }
    const { outline } = blockDetails<{ outline?: number[] }>(block)
    map.land.push({ id: block.id, ...blockPoint(block),
      rx: Number(block.getFieldValue('WIDTH')) / 2, rz: Number(block.getFieldValue('DEPTH')) / 2,
      shape: block.getFieldValue('SHAPE') as IslandShape, terrain: block.getFieldValue('TERRAIN') as IslandTerrain,
      ...(block.getFieldValue('STYLE') && block.getFieldValue('STYLE') !== 'auto' ? { style: block.getFieldValue('STYLE') as IslandStyle } : {}),
      ...(block.getFieldValue('AMOUNT') && block.getFieldValue('AMOUNT') !== 'normal' ? { amount: block.getFieldValue('AMOUNT') as SceneryAmount } : {}),
      ...(Number(block.getFieldValue('SEED')) ? { variation: Number(block.getFieldValue('SEED')) } : {}), ...(outline ? { outline } : {}),
      ...(block.getFieldValue('TRACK') === 'track' ? { track: true } : {}) })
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
