import { islandProjectMap } from './island-projects.mjs'

const worlds = new Set(['meadow', 'beach', 'lab', 'night', 'farm', 'snow', 'space'])
const cells = new Set(['rock', 'tree', 'water', 'apple', 'flag', 'shell', 'spot', 'flower', 'battery', 'crate', 'laser', 'laserB',
  'firefly', 'mushroom', 'carrot', 'gift', 'snowman', 'ice', 'star', 'asteroid'])
const blocks = new Set(['pg_start', 'pg_move', 'pg_turn', 'pg_jump', 'pg_wait', 'pg_plant', 'pg_harvest', 'pg_say',
  'pg_repeat', 'pg_until', 'pg_if', 'pg_ifelse', 'pg_when_bump', 'pg_when_collect', 'pg_set', 'pg_change',
  'pg_say_count', 'pg_until_count', 'pg_if_count', 'pg_define', 'pg_call'])
const forbiddenKeys = new Set(['__proto__', 'constructor', 'prototype'])
const isRecord = (value) => value !== null && typeof value === 'object' && !Array.isArray(value)
const isTile = (value) => Number.isInteger(value) && value >= 0 && value <= 6

function validWorkspace(workspace) {
  const top = workspace?.blocks?.blocks
  if (!Array.isArray(top) || !top.some((block) => block?.type === 'pg_start')) return false
  const stack = [[workspace, 0]]
  let items = 0
  while (stack.length) {
    const [value, depth] = stack.pop()
    if (++items > 4000 || depth > 256) return false
    if (typeof value === 'number' && !Number.isFinite(value)) return false
    if (typeof value === 'string' && value.length > 2000) return false
    if (isRecord(value) && Object.hasOwn(value, 'type') && !blocks.has(value.type)) return false
    if (value !== null && typeof value === 'object') {
      for (const [key, child] of Object.entries(value)) {
        if (forbiddenKeys.has(key)) return false
        stack.push([child, depth + 1])
      }
    }
  }
  return true
}

export function snapshot(value) {
  if (!isRecord(value) || typeof value.title !== 'string' || typeof value.listed !== 'boolean') return null
  const title = value.title.trim()
  if (!title || title.length > 60) return null
  if (value.version === 2) {
    const map = islandProjectMap(value.map)
    const cover = typeof value.cover === 'string' && value.cover.length <= 36000 &&
      /^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(value.cover) ? { cover: value.cover } : {}
    const goals = Array.isArray(value.goals) && value.goals.length > 0 && value.goals.length <= 12 &&
      value.goals.every(goal => typeof goal === 'string' && goal.trim() && goal.length <= 120)
      ? { goals: value.goals.map(goal => goal.trim()) } : {}
    return map && { version: 2, title, listed: value.listed, map, ...cover, ...goals }
  }
  if (value.version !== 1) return null
  const map = value.map
  if (!isRecord(map) || !worlds.has(map.world) || !isRecord(map.cells)) return null
  const start = map.start
  if (!isRecord(start) || !isTile(start.x) || !isTile(start.y) || !Number.isInteger(start.heading) || start.heading < 0 || start.heading > 3) return null
  const entries = Object.entries(map.cells)
  if (entries.length > 49 || entries.some(([key, cell]) => !/^[0-6],[0-6]$/.test(key) || !cells.has(cell))) return null
  if (!validWorkspace(value.workspace)) return null
  return { version: 1, title, listed: value.listed, workspace: { blocks: value.workspace.blocks },
    map: { world: map.world, start: { x: start.x, y: start.y, heading: start.heading }, cells: Object.fromEntries(entries) } }
}
