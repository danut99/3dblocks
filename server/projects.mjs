import { randomUUID } from 'node:crypto'
import { mkdir, readFile, readdir, rename, rm, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { islandProjectMap } from './island-projects.mjs'

const api = '/api/projects'
const jamApi = `${api}/jam`
const idPattern = /^[a-z0-9]{8,10}-[a-f0-9-]{36}$/
const browserPattern = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/
const maxBytes = 96 * 1024
const pageSize = 24
const worlds = new Set(['meadow', 'beach', 'lab', 'night', 'farm', 'snow', 'space'])
const cells = new Set(['rock', 'tree', 'water', 'apple', 'flag', 'shell', 'spot', 'flower', 'battery', 'crate', 'laser', 'laserB',
  'firefly', 'mushroom', 'carrot', 'gift', 'snowman', 'ice', 'star', 'asteroid'])
const blocks = new Set(['pg_start', 'pg_move', 'pg_turn', 'pg_jump', 'pg_wait', 'pg_plant', 'pg_harvest', 'pg_say',
  'pg_repeat', 'pg_until', 'pg_if', 'pg_ifelse', 'pg_when_bump', 'pg_when_collect', 'pg_set', 'pg_change',
  'pg_say_count', 'pg_until_count', 'pg_if_count', 'pg_define', 'pg_call'])
const forbiddenKeys = new Set(['__proto__', 'constructor', 'prototype'])
const isRecord = (value) => value !== null && typeof value === 'object' && !Array.isArray(value)
const isTile = (value) => Number.isInteger(value) && value >= 0 && value <= 6
const directory = () => resolve(process.env.SPROUT_PROJECT_DIR || '.sprout-data')
const file = (id, listed) => join(directory(), `${listed ? 'public-' : 'link-'}${id}.json`)

const jam = {
  id: 'secret-bridge', title: 'The Secret Bridge Island',
  requirements: ['Build at least two small islands.', 'Leave a clue on the starting island.', 'Make the player use an object to unlock a bridge.'],
  judging: 'Vote for the island that makes the cleverest use of the secret bridge.',
  starts: '2026-12-21T21:00:00Z', submissionsClose: '2026-12-22T21:00:00Z', votingCloses: '2026-12-23T21:00:00Z',
}
const jamFile = () => join(directory(), `jam-${jam.id}.json`)
const jamCookie = 'sprout_jam_browser'
let jamWrites = Promise.resolve()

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

function snapshot(value) {
  if (!isRecord(value) || typeof value.title !== 'string' || typeof value.listed !== 'boolean') return null
  const title = value.title.trim()
  if (!title || title.length > 60) return null
  if (value.version === 2) {
    const map = islandProjectMap(value.map)
    return map && { version: 2, title, listed: value.listed, map }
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

function json(response, status, value) {
  response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' })
  response.end(JSON.stringify(value))
}

async function readJson(request) {
  if (request.headers['content-type']?.split(';')[0]?.trim() !== 'application/json') {
    request.resume()
    return { status: 415, error: 'Expected JSON' }
  }
  const body = []
  let size = 0
  for await (const chunk of request.iterator({ destroyOnReturn: false })) {
    size += chunk.length
    if (size > maxBytes) break
    body.push(chunk)
  }
  if (size > maxBytes) {
    request.resume()
    return { status: 413, error: 'Project too large' }
  }
  try { return { value: JSON.parse(Buffer.concat(body).toString('utf8')) } }
  catch { return { status: 400, error: 'Invalid JSON' } }
}

async function saveJson(target, value) {
  const pending = `${target}.${randomUUID()}.tmp`
  await mkdir(directory(), { recursive: true })
  try {
    await writeFile(pending, JSON.stringify(value), { flag: 'wx' })
    await rename(pending, target)
  } finally { await rm(pending, { force: true }) }
}

function jamPhase(now) {
  if (now < Date.parse(jam.starts)) return 'upcoming'
  if (now < Date.parse(jam.submissionsClose)) return 'submissions'
  if (now < Date.parse(jam.votingCloses)) return 'voting'
  return 'results'
}

async function readJam() {
  try { return JSON.parse(await readFile(jamFile(), 'utf8')) }
  catch (error) { if (error.code === 'ENOENT') return { entries: {}, votes: {} }; throw error }
}

function jamView(state, browser, phase) {
  const counts = new Map()
  if (phase === 'results') {
    for (const id of Object.values(state.votes)) counts.set(id, (counts.get(id) ?? 0) + 1)
  }
  const entries = phase === 'voting' || phase === 'results' ? Object.values(state.entries)
    .map(({ id, title, map }) => ({ id, title, world: map.theme, ...(phase === 'results' ? { votes: counts.get(id) ?? 0 } : {}) }))
    .sort((a, b) => (b.votes ?? 0) - (a.votes ?? 0) || a.id.localeCompare(b.id)) : []
  const own = state.entries[browser]
  return { ...jam, phase, entries, ownEntry: own ? { id: own.id, title: own.title } : null, vote: state.votes[browser] ?? null }
}

function jamWrite(change) {
  const result = jamWrites.then(async () => {
    const state = await readJam()
    const phase = jamPhase(Date.now())
    const updated = change(state, phase)
    if (updated.save) await saveJson(jamFile(), state)
    return updated
  })
  jamWrites = result.then(() => {}, () => {})
  return result
}

async function handleJam(request, response, path) {
  const cookie = (request.headers.cookie ?? '').split(';').map((part) => part.trim()).find((part) => part.startsWith(`${jamCookie}=`))
  let browser = cookie?.slice(jamCookie.length + 1)
  if (request.method === 'GET' && path === '') {
    if (!browserPattern.test(browser ?? '')) {
      browser = randomUUID()
      response.setHeader('Set-Cookie', `${jamCookie}=${browser}; Path=${jamApi}; HttpOnly; SameSite=Lax; Max-Age=2592000`)
    }
    return json(response, 200, jamView(await readJam(), browser, jamPhase(Date.now())))
  }
  if (request.method === 'GET' && path.startsWith('/entries/')) {
    const id = path.slice('/entries/'.length)
    const phase = jamPhase(Date.now())
    const entry = browserPattern.test(id) && (phase === 'voting' || phase === 'results') &&
      Object.values((await readJam()).entries).find((project) => project.id === id)
    return json(response, entry ? 200 : 404, entry || { error: 'This island is unavailable.' })
  }
  if (request.method !== 'POST' || (path !== '/entries' && path !== '/votes')) return json(response, 404, { error: 'Island Jam route not found.' })
  if (!browserPattern.test(browser ?? '')) return json(response, 409, { error: 'Open Island Jam with cookies enabled to participate.' })
  const body = await readJson(request)
  if (body.status) return json(response, body.status, { error: body.error })

  const result = await jamWrite((state, phase) => {
    if (path === '/entries') {
      if (state.entries[browser]) return { status: 200, value: jamView(state, browser, phase) }
      if (phase !== 'submissions') return { status: 409, value: { error: 'Submissions are closed.' } }
      const project = snapshot({ ...body.value, listed: false })
      if (project?.version !== 2) return { status: 400, value: { error: 'Choose a valid 3D island from Atelier.' } }
      const { land, rules, bridges } = project.map
      if (land.length < 2 || !bridges.some(({ id }) => rules.some((rule) => rule.kind === 'unlock' && rule.target === id))) {
        return { status: 400, value: { error: 'Use at least two islands and add an unlock rule for a bridge.' } }
      }
      state.entries[browser] = { ...project, id: randomUUID() }
    } else {
      const id = body.value?.id
      if (state.votes[browser] === id && typeof id === 'string') return { status: 200, value: jamView(state, browser, phase) }
      if (phase !== 'voting') return { status: 409, value: { error: 'Voting is closed.' } }
      if (state.votes[browser]) return { status: 409, value: { error: 'This browser has already voted.' } }
      if (!browserPattern.test(id ?? '') || !Object.values(state.entries).some((entry) => entry.id === id)) {
        return { status: 404, value: { error: 'This island is unavailable.' } }
      }
      if (state.entries[browser]?.id === id) return { status: 400, value: { error: 'Vote for an island by another builder.' } }
      state.votes[browser] = id
    }
    return { status: 201, value: jamView(state, browser, phase), save: true }
  })
  json(response, result.status, result.value)
}

async function readSnapshot(id, listed) {
  try { return JSON.parse(await readFile(file(id, listed), 'utf8')) }
  catch (error) { if (error.code === 'ENOENT') return null; throw error }
}

async function showcase(before) {
  let names
  try { names = await readdir(directory()) }
  catch (error) { if (error.code === 'ENOENT') return { projects: [], next: null }; throw error }
  const ids = names.filter((name) => name.startsWith('public-') && name.endsWith('.json'))
    .map((name) => name.slice(7, -5))
    .filter((id) => idPattern.test(id) && (!before || id < before))
    .sort().reverse().slice(0, pageSize + 1)
  const projects = await Promise.all(ids.slice(0, pageSize).map(async (id) => {
    const data = await readSnapshot(id, true)
    return data && (data.version === 2 ? { id, title: data.title, world: data.map.theme, island: true } : { id, title: data.title, world: data.map.world })
  }))
  return { projects: projects.filter(Boolean), next: ids.length > pageSize ? ids[pageSize - 1] : null }
}

export async function handleProjects(request, response) {
  const url = new URL(request.url, 'http://localhost')
  if (url.pathname !== api && !url.pathname.startsWith(`${api}/`)) return false

  try {
    if (url.pathname === jamApi || url.pathname.startsWith(`${jamApi}/`)) {
      await handleJam(request, response, url.pathname.slice(jamApi.length))
    } else if (request.method === 'POST' && url.pathname === api) {
      const body = await readJson(request)
      if (body.status) { json(response, body.status, { error: body.error }); return true }
      const data = snapshot(body.value)
      if (!data) { json(response, 400, { error: 'Invalid project' }); return true }

      const id = `${Date.now().toString(36)}-${randomUUID()}`
      await saveJson(file(id, data.listed), { ...data, id })
      json(response, 201, { id })
    } else if (request.method === 'GET' && url.pathname === api) {
      json(response, 200, await showcase(url.searchParams.get('before')))
    } else if (request.method === 'GET') {
      const id = url.pathname.slice(api.length + 1)
      const data = idPattern.test(id) ? await readSnapshot(id, true) ?? await readSnapshot(id, false) : null
      json(response, data ? 200 : 404, data ?? { error: 'Project not found' })
    } else {
      json(response, 405, { error: 'Method not allowed' })
    }
  } catch (error) {
    console.error('Blokvale project storage:', error)
    if (!response.headersSent) json(response, 500, { error: 'Project storage unavailable' })
    else response.end()
  }
  return true
}

export default function projectApiPlugin() {
  const attach = (server) => {
    server.middlewares.use((request, response, next) => {
      handleProjects(request, response).then((handled) => { if (!handled) next() }, next)
    })
  }
  return { name: 'blokvale-projects', configureServer: attach, configurePreviewServer: attach }
}
