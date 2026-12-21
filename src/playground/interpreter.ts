import { collectibles, GRID, key, laserOn, solid, step, tooTall } from './levels'
import type { Cell, Condition, Goals, Heading, MapDef } from './levels'

export type UntilCondition = 'at_flag' | 'no_items'
export type Node =
  | { op: 'move' | 'jump' | 'wait' | 'plant' | 'harvest'; id: string }
  | { op: 'turn'; dir: 'left' | 'right'; id: string }
  | { op: 'say'; text: string; id: string }
  | { op: 'sayCount'; id: string }
  | { op: 'repeat'; times: number; body: Node[]; id: string }
  | { op: 'until'; cond: UntilCondition; body: Node[]; id: string }
  | { op: 'untilCount'; value: number; body: Node[]; id: string }
  | { op: 'if'; cond: Condition; then: Node[]; otherwise?: Node[]; id: string }
  | { op: 'ifCount'; value: number; then: Node[]; id: string }
  | { op: 'set'; value: number; id: string }
  | { op: 'change'; by: number; id: string }
  | { op: 'call'; name: string; id: string }

export type Program = {
  main: Node[]
  functions: Record<string, { id: string; body: Node[] }>
  onBump?: { id: string; body: Node[] }
  onCollect?: { id: string; body: Node[] }
}

export type World = {
  x: number; y: number; heading: Heading; cells: Map<string, Cell>
  total: number; collected: number; spots: number; planted: number; carrots: number; harvested: number
  count: number; said: string | null; atFlag: boolean; tick: number
}
export type Event =
  | { type: 'move' | 'jump' | 'slide'; id: string; x: number; y: number; tick: number }
  | { type: 'turn'; id: string; heading: Heading; tick: number }
  | { type: 'wait'; id: string; tick: number }
  | { type: 'collect'; id: string; x: number; y: number }
  | { type: 'plant' | 'harvest'; id: string; x: number; y: number }
  | { type: 'count'; id: string; value: number }
  | { type: 'say'; id: string; text: string }
  | { type: 'bonk'; id: string }
  | { type: 'bump'; id: string; message: string }
  | { type: 'check'; id: string }
  | { type: 'error'; message: string }

export type Outcome = { success: boolean; message: string }

const MAX_STEPS = 600
const TOO_LONG = 'Your program ran for too long — is there a loop that never ends?'

export function createWorld(map: MapDef): World {
  const cells = new Map(Object.entries(map.cells))
  const values = [...cells.values()]
  return {
    ...map.start, cells,
    total: values.filter((cell) => collectibles.includes(cell)).length, collected: 0,
    spots: values.filter((cell) => cell === 'spot').length, planted: 0,
    carrots: values.filter((cell) => cell === 'carrot').length, harvested: 0,
    count: 0, said: null, tick: 0,
    atFlag: cells.get(key(map.start.x, map.start.y)) === 'flag',
  }
}

const inside = (x: number, y: number) => x >= 0 && y >= 0 && x < GRID && y < GRID
const ahead = (world: World, turn = 0, distance = 1) => {
  const [dx, dy] = step[((world.heading + turn) % 4 + 4) % 4]
  return { x: world.x + dx * distance, y: world.y + dy * distance }
}
const cellAt = (world: World, x: number, y: number) => world.cells.get(key(x, y))
const free = (world: World, x: number, y: number) => {
  if (!inside(x, y)) return false
  const cell = cellAt(world, x, y)
  return !(cell && solid.includes(cell)) && !laserOn(cell, world.tick)
}

function sense(world: World, cond: Condition) {
  const front = ahead(world)
  const cell = cellAt(world, front.x, front.y)
  switch (cond) {
    case 'path_ahead': return free(world, front.x, front.y)
    case 'blocked_ahead': return !free(world, front.x, front.y)
    case 'rock_ahead': return cell === 'rock'
    case 'crate_ahead': return cell === 'crate'
    case 'laser_ahead': return laserOn(cell, world.tick)
    case 'apple_ahead': return !!cell && collectibles.includes(cell)
    case 'carrot_here': return cellAt(world, world.x, world.y) === 'carrot'
    case 'path_left': { const p = ahead(world, -1); return free(world, p.x, p.y) }
    case 'path_right': { const p = ahead(world, 1); return free(world, p.x, p.y) }
  }
}

function bumpMessage(world: World, x: number, y: number) {
  if (!inside(x, y)) return 'Whoa — that’s the edge of the island!'
  const cell = cellAt(world, x, y)
  if (cell === 'laser' || cell === 'laserB') return 'Zap! The laser was on. Wait for it to switch off.'
  if (cell === 'water') return 'Splash! Explorers can’t swim. Try another way.'
  if (cell === 'tree' || cell === 'mushroom' || cell === 'snowman') return 'Bonk! Something tall is in the way.'
  if (cell === 'crate') return 'Clunk! A crate is in the way — try jumping.'
  if (cell === 'asteroid') return 'Crash! An asteroid is in the way.'
  return 'Ouch! A rock is in the way.'
}

export function goalsMet(world: World, goals: Goals) {
  const checks: boolean[] = []
  if (goals.flag) checks.push(world.atFlag)
  if (goals.collect) checks.push(world.collected === world.total)
  if (goals.plant) checks.push(world.planted === world.spots)
  if (goals.harvest === 'all') checks.push(world.harvested === world.carrots)
  else if (typeof goals.harvest === 'number') checks.push(world.harvested === goals.harvest)
  if (goals.sayCount) checks.push(world.said === String(world.harvested))
  return checks.length > 0 && checks.every(Boolean)
}

/**
 * Runs a program step by step. Every action changes `world` and yields what happened so the caller can animate it.
 * Stops early on a crash, as soon as the goals are met, or when it runs for too long.
 */
export function* execute(program: Program, world: World, goals: Goals): Generator<Event, Outcome> {
  let steps = 0
  let done = false
  let depth = 0
  let inHandler = false
  let failure = ''

  const fail = (message: string) => { failure = message; return false }

  function* handler(body: Node[]): Generator<Event, boolean> {
    inHandler = true
    const ok = yield* run(body)
    inHandler = false
    return ok
  }

  function* arrive(id: string, x: number, y: number, type: 'move' | 'jump' | 'slide'): Generator<Event, boolean> {
    world.x = x
    world.y = y
    yield { type, id, x, y, tick: world.tick }
    const cell = cellAt(world, x, y)
    world.atFlag = cell === 'flag'
    if (cell && collectibles.includes(cell)) {
      world.cells.delete(key(x, y))
      world.collected++
      yield { type: 'collect', id, x, y }
      if (program.onCollect && !inHandler && !(yield* handler(program.onCollect.body))) return false
    }
    if (goalsMet(world, goals)) { done = true; return true }
    // Ice is slippery: keep sliding forward until you reach something that isn't ice.
    if (cell === 'ice') {
      const next = ahead(world)
      if (free(world, next.x, next.y)) return yield* arrive(id, next.x, next.y, 'slide')
    }
    return true
  }

  function* blocked(id: string, x: number, y: number): Generator<Event, boolean> {
    if (program.onBump && !inHandler) {
      yield { type: 'bonk', id }
      return yield* handler(program.onBump.body)
    }
    const message = bumpMessage(world, x, y)
    yield { type: 'bump', id, message }
    return fail(message)
  }

  function* run(nodes: Node[]): Generator<Event, boolean> {
    for (const node of nodes) {
      if (done) return true
      if (++steps > MAX_STEPS) { yield { type: 'error', message: TOO_LONG }; return fail(TOO_LONG) }
      switch (node.op) {
        case 'move': {
          const to = ahead(world)
          const ok = free(world, to.x, to.y)
          world.tick++
          if (!(yield* (ok ? arrive(node.id, to.x, to.y, 'move') : blocked(node.id, to.x, to.y)))) return false
          break
        }
        case 'jump': {
          const over = ahead(world)
          const to = ahead(world, 0, 2)
          const overCell = cellAt(world, over.x, over.y)
          if (overCell && tooTall.includes(overCell)) {
            yield { type: 'bump', id: node.id, message: 'That’s too tall to jump over!' }
            return fail('That’s too tall to jump over!')
          }
          const ok = free(world, to.x, to.y)
          world.tick++
          if (!(yield* (ok ? arrive(node.id, to.x, to.y, 'jump') : blocked(node.id, to.x, to.y)))) return false
          break
        }
        case 'turn':
          world.heading = ((world.heading + (node.dir === 'right' ? 1 : 3)) % 4) as Heading
          world.tick++
          yield { type: 'turn', id: node.id, heading: world.heading, tick: world.tick }
          break
        case 'wait':
          world.tick++
          yield { type: 'wait', id: node.id, tick: world.tick }
          break
        case 'plant': {
          world.tick++
          const here = key(world.x, world.y)
          const cell = world.cells.get(here)
          if (cell === 'spot') { world.cells.set(here, 'flower'); world.planted++ }
          else if (!cell) world.cells.set(here, 'flower')
          yield { type: 'plant', id: node.id, x: world.x, y: world.y }
          if (goalsMet(world, goals)) done = true
          break
        }
        case 'harvest': {
          world.tick++
          const here = key(world.x, world.y)
          if (world.cells.get(here) !== 'carrot') {
            yield { type: 'bump', id: node.id, message: 'There’s no carrot here.' }
            return fail('There’s no carrot to harvest here. Check with “if carrot here” first!')
          }
          world.cells.delete(here)
          world.harvested++
          yield { type: 'harvest', id: node.id, x: world.x, y: world.y }
          if (typeof goals.harvest === 'number' && world.harvested > goals.harvest) {
            return fail(`Too many! The market wanted exactly ${goals.harvest} carrots.`)
          }
          if (goalsMet(world, goals)) done = true
          break
        }
        case 'say':
          yield { type: 'say', id: node.id, text: node.text }
          break
        case 'sayCount':
          world.said = String(world.count)
          yield { type: 'say', id: node.id, text: world.said }
          if (goalsMet(world, goals)) done = true
          break
        case 'set':
          world.count = node.value
          yield { type: 'count', id: node.id, value: world.count }
          break
        case 'change':
          world.count += node.by
          yield { type: 'count', id: node.id, value: world.count }
          break
        case 'repeat':
          for (let i = 0; i < node.times && !done; i++) if (!(yield* run(node.body))) return false
          break
        case 'until':
        case 'untilCount': {
          const finished = () => node.op === 'untilCount' ? world.count === node.value
            : node.cond === 'at_flag' ? world.atFlag : world.collected === world.total
          while (!done && !finished()) {
            yield { type: 'check', id: node.id }
            if (++steps > MAX_STEPS) { yield { type: 'error', message: TOO_LONG }; return fail(TOO_LONG) }
            if (!(yield* run(node.body))) return false
          }
          break
        }
        case 'if':
          yield { type: 'check', id: node.id }
          if (!(yield* run(sense(world, node.cond) ? node.then : node.otherwise ?? []))) return false
          break
        case 'ifCount':
          yield { type: 'check', id: node.id }
          if (world.count === node.value && !(yield* run(node.then))) return false
          break
        case 'call': {
          const fn = program.functions[node.name]
          if (!fn) {
            yield { type: 'bump', id: node.id, message: `There’s no “${node.name}” move yet.` }
            return fail(`There’s no “${node.name}” move yet — use “define ${node.name}” first.`)
          }
          if (++depth > 20) return fail('Your move keeps calling itself forever!')
          const ok = yield* run(fn.body)
          depth--
          if (!ok) return false
          break
        }
      }
    }
    return true
  }

  const finished = yield* run(program.main)
  if (!finished) return { success: false, message: failure }
  if (goalsMet(world, goals)) return { success: true, message: 'You did it!' }
  const left = world.total - world.collected
  if (goals.collect && left > 0) return { success: false, message: `So close! ${left} item${left === 1 ? '' : 's'} still to collect.` }
  const unplanted = world.spots - world.planted
  if (goals.plant && unplanted > 0) return { success: false, message: `${unplanted} spot${unplanted === 1 ? '' : 's'} still need a flower.` }
  if (typeof goals.harvest === 'number' && world.harvested !== goals.harvest) {
    return { success: false, message: `The market wanted exactly ${goals.harvest} carrots — you harvested ${world.harvested}.` }
  }
  if (goals.harvest === 'all' && world.harvested < world.carrots) return { success: false, message: 'Some carrots are still in the ground.' }
  if (goals.flag && !world.atFlag) return { success: false, message: 'The program finished, but you’re not on the flag yet.' }
  if (goals.sayCount && world.said !== String(world.harvested)) {
    return { success: false, message: `Tell the farmer how many carrots you harvested — it was ${world.harvested}.` }
  }
  return { success: false, message: 'Add a flag or some items to make a goal.' }
}

const size = (nodes: Node[]): number => nodes.reduce((total, node) => total + 1 + (
  node.op === 'repeat' || node.op === 'until' || node.op === 'untilCount' ? size(node.body)
    : node.op === 'if' ? size(node.then) + size(node.otherwise ?? [])
    : node.op === 'ifCount' ? size(node.then) : 0
), 0)

/** Counts every block in the program — fewer blocks earn more stars. */
export const countBlocks = (program: Program) =>
  size(program.main)
  + Object.values(program.functions).reduce((total, fn) => total + 1 + size(fn.body), 0)
  + (program.onBump ? 1 + size(program.onBump.body) : 0)
  + (program.onCollect ? 1 + size(program.onCollect.body) : 0)
