import { cloud } from '../cloud'
import { snapshot } from '../../server/project-snapshot.mjs'
import { request } from './projects'
import type { BuildChallengeDraft, IslandSnapshot } from './projects'

export type BuildFeedback = { grade: number | null; notes: string }
export type BuildSubmission = BuildFeedback & { id: string; invite_id: string; builder: string; created_at: string; title: string }

const isCloud = (id: string) => id.startsWith('s-')
const local = <T>(path: string, body: object, signal?: AbortSignal) =>
  request<T>('/build/' + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal })
const validBuild = (value: IslandSnapshot) => {
  const project = snapshot({ ...value, listed: false })
  if (project?.version !== 2) throw new Error('This island could not be shared. Check the build and try again.')
  return project
}

export async function publishBuildInvite(value: IslandSnapshot, key: string): Promise<string> {
  const project = validBuild(value)
  if (!cloud) return (await local<{ id: string }>('publish', { project, key })).id
  const { data: { session } } = await cloud.auth.getSession()
  if (!session || session.user.is_anonymous) throw new Error('Sign in with Google from Play Arena to create an invitation.')
  const { data, error } = await cloud.rpc('blokvale_publish_build_invite', { build: project })
  if (error || typeof data !== 'string') throw new Error('Could not create an invitation. Try again.')
  return 's-' + data
}

export async function submitIslandBuild(invite: string, id: string, builder: string, value: IslandSnapshot) {
  const project = validBuild(value)
  if (!isCloud(invite)) return local<BuildFeedback>('submit', { invite, id, builder, project })
  const { data, error } = await cloud!.rpc('blokvale_submit_island_build', { invite: invite.slice(2), receipt: id, builder_name: builder, build: project })
  if (error || !data) throw new Error('Could not send your build. Try again.')
  return data as BuildFeedback
}

export async function readBuildFeedback(invite: string, id: string, signal: AbortSignal) {
  if (!isCloud(invite)) return local<BuildFeedback | null>('feedback', { invite, id }, signal)
  const { data, error } = await cloud!.rpc('blokvale_read_build_feedback', { invite: invite.slice(2), receipt: id }).abortSignal(signal)
  if (error) throw new Error('Could not load your submission.')
  return data as BuildFeedback | null
}

export async function listBuildSubmissions(challenge: BuildChallengeDraft, signal: AbortSignal) {
  const invites = challenge.invites ?? (challenge.shareId ? [challenge.shareId] : [])
  if (!invites.length) return []
  if (!isCloud(invites[0])) return local<BuildSubmission[]>('inbox', { invites, key: challenge.reviewKey }, signal)
  const { data, error } = await cloud!.rpc('blokvale_build_inbox', { invites: invites.map(id => id.slice(2)) }).abortSignal(signal)
  if (error) throw new Error('Sign in as the creator to load submissions.')
  return data as BuildSubmission[]
}

export async function openBuildSubmission(entry: BuildSubmission, key?: string) {
  const invite = entry.invite_id
  const value = isCloud(invite)
    ? (await cloud!.rpc('blokvale_open_island_build', { invite: invite.slice(2), receipt: entry.id })).data
    : await local('open', { invite, id: entry.id, key })
  const project = snapshot(value)
  if (project?.version !== 2) throw new Error('Could not open this build.')
  return project
}

export async function gradeBuildSubmission(entry: BuildSubmission, feedback: BuildFeedback, key?: string) {
  const invite = entry.invite_id
  if (!isCloud(invite)) return local<BuildFeedback>('grade', { invite, id: entry.id, key, ...feedback })
  const { data, error } = await cloud!.rpc('blokvale_grade_island_build', { invite: invite.slice(2), receipt: entry.id, score: feedback.grade, review_notes: feedback.notes })
  if (error || !data) throw new Error('Could not save your review.')
  return data as BuildFeedback
}
