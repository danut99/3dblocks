import { randomUUID } from 'node:crypto'
import { mkdir, readFile, readdir, rename, rm, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { snapshot } from './project-snapshot.mjs'

const api = '/api/projects'
const jamApi = `${api}/jam`
const buildApi = `${api}/build/`
const idPattern = /^[a-z0-9]{8,10}-[a-f0-9-]{36}$/
const browserPattern = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/
const maxBytes = 96 * 1024
const pageSize = 24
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
let buildWrites = Promise.resolve()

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

async function handleBuild(request, response, action) {
  if (request.method !== 'POST') return json(response, 405, { error: 'Method not allowed' })
  const body = await readJson(request)
  if (body.status) return json(response, body.status, { error: body.error })
  const { invite, invites, id, key, builder, project, grade, notes } = body.value ?? {}
  const read = async (name) => {
    try { return JSON.parse(await readFile(join(directory(), name), 'utf8')) }
    catch (error) { if (error.code === 'ENOENT') return null; throw error }
  }
  const invitation = (value) => typeof value === 'string' && idPattern.test(value) ? read(`build-invite-${value}.json`) : null
  const unavailable = () => json(response, 404, { error: 'Build challenge or submission not found' })
  const feedback = ({ grade, notes }) => ({ grade, notes })
  const privateReview = (challenge) => challenge && typeof key === 'string' && challenge.key === key
  const write = (change) => {
    const result = buildWrites.then(change)
    buildWrites = result.then(() => {}, () => {})
    return result
  }

  if (action === 'publish') {
    const data = snapshot(project)
    if (data?.version !== 2 || data.listed || typeof key !== 'string' || !browserPattern.test(key)) {
      return json(response, 400, { error: 'Invalid build challenge' })
    }
    const id = `${Date.now().toString(36)}-${randomUUID()}`
    await saveJson(file(id, false), { ...data, id })
    await saveJson(join(directory(), `build-invite-${id}.json`), { key })
    return json(response, 201, { id })
  }
  if (action === 'inbox') {
    if (!Array.isArray(invites) || invites.some(value => typeof value !== 'string' || !idPattern.test(value))) return unavailable()
    const owned = new Set((await Promise.all(invites.map(async id => privateReview(await invitation(id)) ? id : null))).filter(Boolean))
    if (!owned.size) return unavailable()
    const names = await readdir(directory())
    const entries = await Promise.all(names.filter(name => /^build-entry-[a-z0-9-]+\.json$/.test(name) &&
      owned.has(name.slice('build-entry-'.length, -42))).map(read))
    return json(response, 200, entries.filter(Boolean).sort((a, b) => b.created_at.localeCompare(a.created_at))
      .map(({ project, ...entry }) => ({ ...entry, title: project.title })))
  }
  const challenge = await invitation(invite)
  if (!challenge || typeof id !== 'string' || !browserPattern.test(id)) return unavailable()
  const entryFile = `build-entry-${invite}-${id}.json`
  if (action === 'submit') {
    const data = snapshot(project)
    const name = typeof builder === 'string' ? builder.trim() : ''
    if (data?.version !== 2 || data.listed || !name || name.length > 40) return json(response, 400, { error: 'Invalid submission' })
    return write(async () => {
      const existing = await read(entryFile)
      if (existing) return json(response, 200, feedback(existing))
      const entry = { id, invite_id: invite, builder: name, created_at: new Date().toISOString(), grade: null, notes: '', project: data }
      await saveJson(join(directory(), entryFile), entry)
      return json(response, 201, feedback(entry))
    })
  }
  if (action === 'feedback') {
    const entry = await read(entryFile)
    return json(response, 200, entry ? feedback(entry) : null)
  }
  if (!privateReview(challenge)) return unavailable()
  if (action === 'open') {
    const entry = await read(entryFile)
    return entry ? json(response, 200, entry.project) : unavailable()
  }
  if (action !== 'grade') return unavailable()
  if (!Number.isInteger(grade) || grade < 1 || grade > 5 || typeof notes !== 'string' || notes.length > 1000) {
    return json(response, 400, { error: 'Invalid review' })
  }
  return write(async () => {
    const entry = await read(entryFile)
    if (!entry) return unavailable()
    const next = { ...entry, grade, notes: notes.trim() }
    await saveJson(join(directory(), entryFile), next)
    return json(response, 200, feedback(next))
  })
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
    if (url.pathname.startsWith(buildApi)) {
      await handleBuild(request, response, url.pathname.slice(buildApi.length))
    } else if (url.pathname === jamApi || url.pathname.startsWith(`${jamApi}/`)) {
      await handleJam(request, response, url.pathname.slice(jamApi.length))
    } else if (request.method === 'POST' && url.pathname === api) {
      const body = await readJson(request)
      if (body.status) { json(response, body.status, { error: body.error }); return true }
      const data = snapshot({ ...body.value, listed: false })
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
