import { sandboxLesson } from './levels'
import type { MapDef, WorldId } from './levels'
import type { BuildBrief } from './buildBriefs'
import { currentBrief, startBuild } from './buildBriefs'
import type { IslandProjectMap } from '../expeditions/islandProject'
import type { ExpeditionId } from '../expeditions/maps'
import { cloud } from '../cloud'
import { snapshot } from '../../server/project-snapshot.mjs'

export type ProjectMap = MapDef & { world: WorldId }
export type ProjectSnapshot = { version: 1; title: string; map: ProjectMap; workspace: object | null }
export type Draft = ProjectSnapshot & { id: string; updatedAt?: number }
export type IslandSnapshot = { version: 2; title: string; map: IslandProjectMap; cover?: string; goals?: string[] }
export type BuildChallengeDraft = { instructions: string; goals?: string[]; shareId?: string; invites?: string[]; reviewKey?: string }
export type IslandDraft = IslandSnapshot & { id: string; brief?: BuildBrief; challenge?: BuildChallengeDraft; submissionId?: string; editor?: object; updatedAt?: number; space?: string; importedSpace?: boolean }
export type GridSharedProject = ProjectSnapshot & { id: string; listed: boolean }
export type IslandSharedProject = IslandSnapshot & { id: string; listed: boolean }
export type SharedProject = GridSharedProject | IslandSharedProject
export type ShowcaseEntry = { id: string; title: string } & ({ world: WorldId; island?: false } | { island: true; world: ExpeditionId })

const draftKey = 'sprout.atelier.drafts.v1'
const legacyMapKey = 'sprout.pg.sandbox.v2'
const legacyCodeKey = 'sprout.pg.code.sandbox'

function stored<T>(key: string, fallback: T): T {
  try { return (JSON.parse(localStorage.getItem(key) ?? 'null') as T | null) ?? fallback }
  catch { return fallback }
}

export function getDrafts() {
  const saved = stored<(Draft | IslandDraft)[] | null>(draftKey, null)
  if (saved) return saved
  const map = stored<ProjectMap | null>(legacyMapKey, null)
  const workspace = stored<object | null>(legacyCodeKey, null)
  if (!map && !workspace) return []
  const drafts: Draft[] = [{
    id: 'legacy', version: 1, title: 'Your own level',
    map: map ?? { world: 'meadow', ...sandboxLesson.map }, workspace,
  }]
  return drafts
}

function addDraft<T extends ProjectSnapshot | IslandSnapshot>(source: T): T & { id: string; updatedAt: number } {
  const draft = { ...source, updatedAt: Date.now(), id: Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) => byte.toString(16).padStart(2, '0')).join('') }
  localStorage.setItem(draftKey, JSON.stringify([draft, ...getDrafts()]))
  return draft
}

export function createDraft(source?: ProjectSnapshot) {
  return addDraft<ProjectSnapshot>({
    version: 1, title: source ? `${source.title.slice(0, 51)} (remix)` : 'Untitled project',
    map: source?.map ?? { world: 'meadow', start: { x: 3, y: 5, heading: 0 }, cells: {} },
    workspace: source?.workspace ?? null,
  })
}

export const createIslandDraft = (title: string, map: IslandProjectMap, options?: Pick<IslandDraft, 'space' | 'importedSpace' | 'brief' | 'challenge'>) =>
  addDraft({ version: 2 as const, title, map, ...options })

export function findBuildDraft(brief: BuildBrief, drafts = getDrafts()) {
  const key = JSON.stringify(brief)
  return drafts.find(item => item.version === 2 && item.brief && JSON.stringify(currentBrief(item.brief)) === key)
}

export function openBuildDraft(brief: BuildBrief) {
  return findBuildDraft(brief) ?? createIslandDraft(brief.title, startBuild(brief), { brief })
}

export function updateDraft(id: string, changes: Partial<Pick<Draft, 'title' | 'map' | 'workspace'>>) {
  const drafts = getDrafts()
  const draft = drafts.find((entry): entry is Draft => entry.id === id && entry.version === 1)
  if (!draft) throw new Error('Project not found.')
  localStorage.setItem(draftKey, JSON.stringify(drafts.map((entry) => entry === draft ? { ...draft, ...changes, updatedAt: Date.now() } : entry)))
}

export function updateIslandDraft(id: string, changes: Partial<Pick<IslandDraft, 'title' | 'map' | 'editor' | 'challenge' | 'cover' | 'submissionId'>>) {
  const drafts = getDrafts()
  const draft = drafts.find((entry): entry is IslandDraft => entry.id === id && entry.version === 2)
  if (!draft) throw new Error('Island project not found.')
  localStorage.setItem(draftKey, JSON.stringify(drafts.map((entry) => entry === draft ? { ...draft, ...changes, updatedAt: Date.now() } : entry)))
}

export function deleteDraft(id: string) {
  localStorage.setItem(draftKey, JSON.stringify(getDrafts().filter((entry) => entry.id !== id)))
}

export function duplicateDraft(id: string) {
  const source = getDrafts().find((entry) => entry.id === id)
  if (!source) throw new Error('Project not found.')
  const title = `${source.title.slice(0, 48)} (copy)`
  if (source.version === 1) return addDraft<ProjectSnapshot>(structuredClone({ version: 1, title, map: source.map, workspace: source.workspace }))
  const challenge = source.challenge && { instructions: source.challenge.instructions, goals: source.challenge.goals }
  return addDraft(structuredClone({ version: 2 as const, title, map: source.map, space: source.space, challenge, cover: source.cover }))
}

export function restoreCloudDraft(draft: Draft | IslandDraft) {
  if (!draft || !/^(legacy|[0-9a-f]{32})$/.test(draft.id) || !draft.map ||
    (draft.version !== 1 && draft.version !== 2)) throw new Error('Invalid cloud draft.')
  const drafts = getDrafts()
  const local = drafts.find(({ id }) => id === draft.id)
  if (local && draft.updatedAt && local.updatedAt === draft.updatedAt) return local
  if (local) return addDraft(draft)
  localStorage.setItem(draftKey, JSON.stringify([draft, ...drafts.filter(({ id }) => id !== draft.id)]))
  return draft
}

export async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const response = await fetch(`/api/projects${path}`, options)
  if (response.status === 404) throw new Error('Project not found.')
  if (response.status === 413) throw new Error('This project is too large to share.')
  if (response.status === 400) throw new Error('This project could not be shared. Try simplifying its program.')
  if (!response.ok || !response.headers.get('content-type')?.includes('application/json')) {
    throw new Error('Project sharing is unavailable. Try again in a moment.')
  }
  return response.json()
}

export async function shareProject(project: ProjectSnapshot | IslandSnapshot) {
  const { version, title, map } = project
  const input = { version, title, map, ...(project.version === 1 ? { workspace: project.workspace } : {}), listed: false }
  if (cloud) {
    const data = snapshot(input)
    if (!data) throw new Error('This project could not be shared. Try simplifying its program.')
    const { data: { session } } = await cloud.auth.getSession()
    if (!session || session.user.is_anonymous) throw new Error('Sign in with Google from the homepage or My Projects to create a link.')
    const { data: row, error } = await cloud.from('blokvale_project_shares').insert({ snapshot: data }).select('id').single()
    if (error) throw new Error('Could not create the share link. Check that the project fits and try again.')
    return { id: `s-${row.id}` }
  }
  return request<{ id: string }>('', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  })
}

export async function getSharedProject(id: string, signal: AbortSignal): Promise<SharedProject> {
  if (!id.startsWith('s-')) return request<SharedProject>(`/${encodeURIComponent(id)}`, { signal })
  if (!cloud) throw new Error('Project sharing is unavailable.')
  const { data, error } = await cloud.rpc('blokvale_read_share', { share_id: id.slice(2) }).abortSignal(signal)
  if (error) throw new Error('Could not open this share link.')
  const project = snapshot(data)
  if (!project) throw new Error('Project not found.')
  return { ...project, id, listed: false }
}

export const getShowcase = (before: string | null, signal: AbortSignal) =>
  request<{ projects: ShowcaseEntry[]; next: string | null }>(before ? `?before=${encodeURIComponent(before)}` : '', { signal })
