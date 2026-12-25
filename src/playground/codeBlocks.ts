import * as Blockly from 'blockly/core'
import * as En from 'blockly/msg/en'
import { makeTheme } from '../landing/blocks'
import type { BlockKind, Condition } from './levels'
import type { Node, Program, UntilCondition } from './interpreter'

export const palette = {
  events: '#f2b632', motion: '#3f7fe0', actions: '#22a6b3', loops: '#4f9e2c', logic: '#8a6cf0', variables: '#e07b1a', functions: '#e0457b',
}
const outlines = {
  events: '#7a5600', motion: '#1d4a99', actions: '#0f5a61', loops: '#25600e', logic: '#4a2fb0', variables: '#7a3d00', functions: '#7a1438',
}

const conditionLabels: Record<Condition, string> = {
  path_ahead: 'path ahead', blocked_ahead: 'blocked ahead', rock_ahead: 'rock ahead', crate_ahead: 'crate ahead',
  laser_ahead: 'laser ahead', apple_ahead: 'item ahead', path_left: 'path to the left', path_right: 'path to the right', carrot_here: 'carrot here',
  gap_ahead: 'gap ahead',
  switch_here: 'switch here', mirror_ahead: 'mirror ahead',
}
const arenaConditions: Condition[] = ['gap_ahead', 'switch_here', 'mirror_ahead']
const allConditions = (Object.keys(conditionLabels) as Condition[]).filter((condition) => !arenaConditions.includes(condition))
const untils: [string, UntilCondition][] = [['at the flag', 'at_flag'], ['no items left', 'no_items']]
export const functionNames = ['step up', 'my move', 'zigzag']

/** The "if …" dropdown only offers what the current lesson needs; everything stays valid for saved work. */
let offered: Condition[] = allConditions
export const offerConditions = (list?: Condition[]) => { offered = list?.length ? list : allConditions }
function conditionMenu(this: Blockly.FieldDropdown): Blockly.MenuOption[] {
  const current = this.getValue?.() as Condition | null
  const list = current && !offered.includes(current) ? [...offered, current] : offered
  return list.map((cond) => [conditionLabels[cond] ?? cond, cond])
}

let registered = false

export function registerCodeBlocks() {
  if (registered) return
  registered = true
  Blockly.setLocale(En as unknown as { [key: string]: string })
  Blockly.config.snapRadius = 48
  Blockly.config.connectingSnapRadius = 68
  const statement = { previousStatement: null, nextStatement: null }
  const cond = { type: 'field_dropdown', name: 'COND', options: conditionMenu }
  Blockly.common.defineBlocksWithJsonArray([
    { type: 'pg_start', message0: 'when ▶ Run is pressed %1 %2', args0: [{ type: 'input_dummy' }, { type: 'input_statement', name: 'DO' }], style: 'events_blocks', tooltip: 'Your program starts here.' },
    { type: 'pg_move', message0: 'move forward', ...statement, style: 'motion_blocks', tooltip: 'Walk one tile in the direction you face.' },
    { type: 'pg_turn', message0: 'turn %1', args0: [{ type: 'field_dropdown', name: 'DIR', options: [['right ↻', 'right'], ['left ↺', 'left']] }], ...statement, style: 'motion_blocks', tooltip: 'Turn on the spot — you don’t move.' },
    { type: 'pg_jump', message0: 'jump over', ...statement, style: 'motion_blocks', tooltip: 'Leap two tiles, over a rock, crate or water.' },
    { type: 'pg_wait', message0: 'wait a beat ⏱', ...statement, style: 'motion_blocks', tooltip: 'Stand still for one step — lasers may switch off.' },
    { type: 'pg_plant', message0: 'plant a flower 🌼', ...statement, style: 'actions_blocks', tooltip: 'Plant a flower on the tile you’re on.' },
    { type: 'pg_harvest', message0: 'harvest 🥕', ...statement, style: 'actions_blocks', tooltip: 'Pull up the carrot you’re standing on.' },
    { type: 'pg_bridge', message0: 'deploy bridge', ...statement, style: 'actions_blocks', tooltip: 'Bridge the gap directly ahead without moving.' },
    { type: 'pg_warp', message0: 'warp', ...statement, style: 'motion_blocks', tooltip: 'Travel from this warp pad to its matching partner.' },
    { type: 'pg_beam', message0: 'fire beam', ...statement, style: 'actions_blocks', tooltip: 'Light the first crystal in a straight line. The beam crosses gaps.' },
    { type: 'pg_flip_switch', message0: 'flip switch', ...statement, style: 'actions_blocks', tooltip: 'Toggle the switch under you and its matching gates.' },
    { type: 'pg_rotate_mirror', message0: 'rotate mirror', ...statement, style: 'actions_blocks', tooltip: 'Turn the mirror directly ahead by 90 degrees.' },
    { type: 'pg_say', message0: 'say %1', args0: [{ type: 'field_input', name: 'TEXT', text: 'Got one!' }], ...statement, style: 'actions_blocks', tooltip: 'Show a speech bubble.' },
    {
      type: 'pg_repeat', message0: 'repeat %1 times %2 %3',
      args0: [{ type: 'field_number', name: 'TIMES', value: 3, min: 1, max: 20, precision: 1 }, { type: 'input_dummy' }, { type: 'input_statement', name: 'DO' }],
      ...statement, style: 'loops_blocks', tooltip: 'Run the blocks inside again and again.',
    },
    {
      type: 'pg_until', message0: 'repeat until %1 %2 %3', args0: [{ type: 'field_dropdown', name: 'COND', options: untils }, { type: 'input_dummy' }, { type: 'input_statement', name: 'DO' }],
      ...statement, style: 'loops_blocks', tooltip: 'Keep repeating until the goal is reached.',
    },
    { type: 'pg_if', message0: 'if %1 %2 %3', args0: [cond, { type: 'input_dummy' }, { type: 'input_statement', name: 'DO' }], ...statement, style: 'logic_blocks', tooltip: 'Only run the blocks inside when this is true.' },
    {
      type: 'pg_ifelse', message0: 'if %1 %2 %3 else %4 %5',
      args0: [cond, { type: 'input_dummy' }, { type: 'input_statement', name: 'DO' }, { type: 'input_dummy' }, { type: 'input_statement', name: 'ELSE' }],
      ...statement, style: 'logic_blocks', tooltip: 'Choose between two paths.',
    },
    { type: 'pg_when_bump', message0: 'when I bump into something %1 %2', args0: [{ type: 'input_dummy' }, { type: 'input_statement', name: 'DO' }], style: 'events_blocks', tooltip: 'Runs by itself every time you hit something.' },
    { type: 'pg_when_collect', message0: 'when I collect something %1 %2', args0: [{ type: 'input_dummy' }, { type: 'input_statement', name: 'DO' }], style: 'events_blocks', tooltip: 'Runs by itself every time you pick something up.' },
    { type: 'pg_set', message0: 'set count to %1', args0: [{ type: 'field_number', name: 'VALUE', value: 0, precision: 1 }], ...statement, style: 'variables_blocks', tooltip: 'Put a number in the “count” box.' },
    { type: 'pg_change', message0: 'change count by %1', args0: [{ type: 'field_number', name: 'BY', value: 1, precision: 1 }], ...statement, style: 'variables_blocks', tooltip: 'Add to (or subtract from) count.' },
    { type: 'pg_say_count', message0: 'say count', ...statement, style: 'variables_blocks', tooltip: 'Say the number inside count.' },
    {
      type: 'pg_until_count', message0: 'repeat until count = %1 %2 %3',
      args0: [{ type: 'field_number', name: 'VALUE', value: 3, precision: 1 }, { type: 'input_dummy' }, { type: 'input_statement', name: 'DO' }],
      ...statement, style: 'loops_blocks', tooltip: 'Keep repeating until count reaches this number.',
    },
    {
      type: 'pg_if_count', message0: 'if count = %1 %2 %3', args0: [{ type: 'field_number', name: 'VALUE', value: 3, precision: 1 }, { type: 'input_dummy' }, { type: 'input_statement', name: 'DO' }],
      ...statement, style: 'logic_blocks', tooltip: 'Only run when count has this value.',
    },
    {
      type: 'pg_define', message0: 'define %1 %2 %3',
      args0: [{ type: 'field_dropdown', name: 'NAME', options: functionNames.map((name) => [name, name]) }, { type: 'input_dummy' }, { type: 'input_statement', name: 'DO' }],
      style: 'functions_blocks', tooltip: 'Teach your explorer a new move made of other blocks.',
    },
    { type: 'pg_call', message0: '%1', args0: [{ type: 'field_dropdown', name: 'NAME', options: functionNames.map((name) => [name, name]) }], ...statement, style: 'functions_blocks', tooltip: 'Do your own move.' },
  ])
}

export const codeTheme = () => makeTheme('blokvale-code', palette, outlines)

const toolboxEntries: Record<BlockKind, object[]> = {
  move: [{ kind: 'block', type: 'pg_move' }],
  turn: [{ kind: 'block', type: 'pg_turn', fields: { DIR: 'right' } }, { kind: 'block', type: 'pg_turn', fields: { DIR: 'left' } }],
  jump: [{ kind: 'block', type: 'pg_jump' }],
  wait: [{ kind: 'block', type: 'pg_wait' }],
  plant: [{ kind: 'block', type: 'pg_plant' }],
  harvest: [{ kind: 'block', type: 'pg_harvest' }],
  bridge: [{ kind: 'block', type: 'pg_bridge' }],
  warp: [{ kind: 'block', type: 'pg_warp' }],
  beam: [{ kind: 'block', type: 'pg_beam' }],
  flipSwitch: [{ kind: 'block', type: 'pg_flip_switch' }],
  rotateMirror: [{ kind: 'block', type: 'pg_rotate_mirror' }],
  say: [{ kind: 'block', type: 'pg_say' }],
  repeat: [{ kind: 'block', type: 'pg_repeat' }],
  until: [{ kind: 'block', type: 'pg_until' }],
  untilCount: [{ kind: 'block', type: 'pg_until_count' }],
  if: [{ kind: 'block', type: 'pg_if' }],
  ifelse: [{ kind: 'block', type: 'pg_ifelse' }],
  ifCount: [{ kind: 'block', type: 'pg_if_count' }],
  onBump: [{ kind: 'block', type: 'pg_when_bump' }],
  onCollect: [{ kind: 'block', type: 'pg_when_collect' }],
  set: [{ kind: 'block', type: 'pg_set' }],
  change: [{ kind: 'block', type: 'pg_change' }],
  sayCount: [{ kind: 'block', type: 'pg_say_count' }],
  define: [{ kind: 'block', type: 'pg_define', fields: { NAME: functionNames[0] } }],
  call: [{ kind: 'block', type: 'pg_call', fields: { NAME: functionNames[0] } }],
}
const groups: [string, BlockKind[]][] = [
  ['Move', ['move', 'turn', 'jump', 'wait', 'warp']], ['Actions', ['plant', 'harvest', 'say', 'bridge', 'beam', 'flipSwitch', 'rotateMirror']], ['Events', ['onBump', 'onCollect']],
  ['Variables', ['set', 'change', 'sayCount']], ['Loops', ['repeat', 'until', 'untilCount']], ['Decisions', ['if', 'ifelse', 'ifCount']],
  ['My moves', ['define', 'call']],
]

/** An always-open flyout with only the blocks this lesson teaches. */
export function toolboxFor(allowed: BlockKind[], until: UntilCondition = 'at_flag') {
  const contents: object[] = []
  for (const [label, kinds] of groups) {
    const entries = kinds.filter((kind) => allowed.includes(kind))
      .flatMap((kind) => kind === 'until' ? [{ kind: 'block', type: 'pg_until', fields: { COND: until } }] : toolboxEntries[kind])
    if (!entries.length) continue
    contents.push({ kind: 'label', text: label }, ...entries)
  }
  return { kind: 'flyoutToolbox', contents } as Blockly.utils.toolbox.ToolboxDefinition
}

export const startState = () => ({ blocks: { languageVersion: 0, blocks: [{ id: 'start', type: 'pg_start', x: 40, y: 40, deletable: false }] } })

const hats = ['pg_start', 'pg_define', 'pg_when_bump', 'pg_when_collect']

function list(first: Blockly.Block | null): Node[] {
  const nodes: Node[] = []
  for (let block = first; block; block = block.getNextBlock()) {
    if (!block.isEnabled() || block.isInsertionMarker()) continue
    const id = block.id
    const body = (name = 'DO') => list(block.getInputTargetBlock(name))
    const num = (name: string) => Number(block.getFieldValue(name)) || 0
    switch (block.type) {
      case 'pg_move': nodes.push({ op: 'move', id }); break
      case 'pg_jump': nodes.push({ op: 'jump', id }); break
      case 'pg_wait': nodes.push({ op: 'wait', id }); break
      case 'pg_plant': nodes.push({ op: 'plant', id }); break
      case 'pg_harvest': nodes.push({ op: 'harvest', id }); break
      case 'pg_bridge': nodes.push({ op: 'bridge', id }); break
      case 'pg_warp': nodes.push({ op: 'warp', id }); break
      case 'pg_beam': nodes.push({ op: 'beam', id }); break
      case 'pg_flip_switch': nodes.push({ op: 'flipSwitch', id }); break
      case 'pg_rotate_mirror': nodes.push({ op: 'rotateMirror', id }); break
      case 'pg_turn': nodes.push({ op: 'turn', dir: block.getFieldValue('DIR'), id }); break
      case 'pg_say': nodes.push({ op: 'say', text: String(block.getFieldValue('TEXT') ?? ''), id }); break
      case 'pg_say_count': nodes.push({ op: 'sayCount', id }); break
      case 'pg_set': nodes.push({ op: 'set', value: num('VALUE'), id }); break
      case 'pg_change': nodes.push({ op: 'change', by: num('BY'), id }); break
      case 'pg_repeat': nodes.push({ op: 'repeat', times: Math.max(1, num('TIMES')), body: body(), id }); break
      case 'pg_until': nodes.push({ op: 'until', cond: block.getFieldValue('COND'), body: body(), id }); break
      case 'pg_until_count': nodes.push({ op: 'untilCount', value: num('VALUE'), body: body(), id }); break
      case 'pg_if': nodes.push({ op: 'if', cond: block.getFieldValue('COND'), then: body(), id }); break
      case 'pg_ifelse': nodes.push({ op: 'if', cond: block.getFieldValue('COND'), then: body(), otherwise: body('ELSE'), id }); break
      case 'pg_if_count': nodes.push({ op: 'ifCount', value: num('VALUE'), then: body(), id }); break
      case 'pg_call': nodes.push({ op: 'call', name: block.getFieldValue('NAME'), id }); break
    }
  }
  return nodes
}

/** Turns the workspace into a plain program for the interpreter: the start stack, your own moves and event handlers. */
export function toProgram(workspace: Blockly.Workspace): Program {
  const program: Program = { main: [], functions: {} }
  for (const top of workspace.getTopBlocks(true)) {
    if (top.isInsertionMarker() || !top.isEnabled()) continue
    const body = list(top.getInputTargetBlock('DO'))
    if (top.type === 'pg_start') program.main = body
    else if (top.type === 'pg_define') program.functions[top.getFieldValue('NAME')] ??= { id: top.id, body }
    else if (top.type === 'pg_when_bump') program.onBump ??= { id: top.id, body }
    else if (top.type === 'pg_when_collect') program.onCollect ??= { id: top.id, body }
  }
  return program
}

export const looseBlocks = (workspace: Blockly.Workspace) =>
  workspace.getTopBlocks(false).filter((block) => !hats.includes(block.type) && !block.isInsertionMarker()).length

/* ---------- Blocks → Python ---------- */

const py = (name: string) => name.replace(/\W+/g, '_').toLowerCase()
const pyCondition: Record<Condition, string> = {
  path_ahead: 'path_ahead()', blocked_ahead: 'blocked_ahead()', rock_ahead: 'rock_ahead()', crate_ahead: 'crate_ahead()',
  laser_ahead: 'laser_ahead()', apple_ahead: 'item_ahead()', path_left: 'path_left()', path_right: 'path_right()', carrot_here: 'carrot_here()',
  gap_ahead: 'gap_ahead()',
  switch_here: 'switch_here()', mirror_ahead: 'mirror_ahead()',
}

export type PythonLine = { text: string; id?: string; kind?: 'comment' | 'keyword' }

/** Translates a program into beginner-friendly Python, remembering which block made each line. */
export function toPython(program: Program): PythonLine[] {
  const lines: PythonLine[] = []
  const emit = (depth: number, text: string, id?: string, kind?: PythonLine['kind']) => lines.push({ text: '    '.repeat(depth) + text, id, kind })
  const block = (nodes: Node[], depth: number) => {
    if (!nodes.length) { emit(depth, 'pass'); return }
    for (const node of nodes) {
      switch (node.op) {
        case 'move': emit(depth, 'move()', node.id); break
        case 'jump': emit(depth, 'jump()', node.id); break
        case 'wait': emit(depth, 'wait()', node.id); break
        case 'plant': emit(depth, 'plant()', node.id); break
        case 'harvest': emit(depth, 'harvest()', node.id); break
        case 'bridge': emit(depth, 'deploy_bridge()', node.id); break
        case 'warp': emit(depth, 'warp()', node.id); break
        case 'beam': emit(depth, 'fire_beam()', node.id); break
        case 'flipSwitch': emit(depth, 'flip_switch()', node.id); break
        case 'rotateMirror': emit(depth, 'rotate_mirror()', node.id); break
        case 'turn': emit(depth, `turn_${node.dir}()`, node.id); break
        case 'say': emit(depth, `say(${JSON.stringify(node.text)})`, node.id); break
        case 'sayCount': emit(depth, 'say(count)', node.id); break
        case 'set': emit(depth, `count = ${node.value}`, node.id); break
        case 'change': emit(depth, node.by >= 0 ? `count += ${node.by}` : `count -= ${-node.by}`, node.id); break
        case 'call': emit(depth, `${py(node.name)}()`, node.id); break
        case 'repeat': emit(depth, `for i in range(${node.times}):`, node.id, 'keyword'); block(node.body, depth + 1); break
        case 'until': emit(depth, node.cond === 'at_flag' ? 'while not at_flag():' : 'while items_left():', node.id, 'keyword'); block(node.body, depth + 1); break
        case 'untilCount': emit(depth, `while count != ${node.value}:`, node.id, 'keyword'); block(node.body, depth + 1); break
        case 'ifCount': emit(depth, `if count == ${node.value}:`, node.id, 'keyword'); block(node.then, depth + 1); break
        case 'if':
          emit(depth, `if ${pyCondition[node.cond]}:`, node.id, 'keyword')
          block(node.then, depth + 1)
          if (node.otherwise) { emit(depth, 'else:', undefined, 'keyword'); block(node.otherwise, depth + 1) }
          break
      }
    }
  }
  emit(0, '# Blokvale Python', undefined, 'comment')
  for (const [name, fn] of Object.entries(program.functions)) {
    emit(0, `def ${py(name)}():`, fn.id, 'keyword')
    block(fn.body, 1)
    emit(0, '')
  }
  if (program.onBump) { emit(0, '@on_bump', undefined, 'comment'); emit(0, 'def bumped():', program.onBump.id, 'keyword'); block(program.onBump.body, 1); emit(0, '') }
  if (program.onCollect) { emit(0, '@on_collect', undefined, 'comment'); emit(0, 'def collected():', program.onCollect.id, 'keyword'); block(program.onCollect.body, 1); emit(0, '') }
  emit(0, '# when ▶ Run is pressed', undefined, 'comment')
  if (program.main.length) block(program.main, 0)
  else emit(0, '# (snap blocks under the start block)', undefined, 'comment')
  return lines
}
