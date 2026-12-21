import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { ArrowRight, Flag, Play, Trophy } from 'lucide-react'
import { navigate } from '../router'
import { islandProblem, playableIsland } from '../expeditions/islandProject'
import { expeditions } from '../expeditions/maps'
import type { ExpeditionId } from '../expeditions/maps'
import { getDrafts } from './projects'
import type { IslandDraft, IslandSharedProject } from './projects'

type Entry = { id: string; title: string; world: ExpeditionId; votes?: number }
type Jam = {
  title: string
  requirements: string[]
  judging: string
  starts: string
  submissionsClose: string
  votingCloses: string
  phase: 'upcoming' | 'submissions' | 'voting' | 'results'
  entries: Entry[]
  ownEntry: Pick<Entry, 'id' | 'title'> | null
  vote: string | null
}

const labels: Record<Jam['phase'], string> = {
  upcoming: 'Starts soon', submissions: 'Submissions open', voting: 'Voting open', results: 'Results',
}
const formatDate = (date: string) => new Date(date).toLocaleString('en', { dateStyle: 'medium', timeStyle: 'short' })

async function request<T>(path = '', options?: RequestInit): Promise<T> {
  const response = await fetch(`/api/projects/jam${path}`, options)
  if (!response.headers.get('content-type')?.includes('application/json')) throw new Error('Island Jam is unavailable. Try again in a moment.')
  const result = await response.json()
  if (!response.ok) throw new Error(result.error || 'Island Jam is unavailable. Try again in a moment.')
  return result
}

export const getJamProject = (id: string, signal: AbortSignal) =>
  request<IslandSharedProject>(`/entries/${encodeURIComponent(id)}`, { signal })

export default function IslandJam() {
  const [drafts] = useState(() => getDrafts().filter((draft): draft is IslandDraft => draft.version === 2))
  const [projectId, setProjectId] = useState(drafts[0]?.id ?? '')
  const [jam, setJam] = useState<Jam | null>(null)
  const [error, setError] = useState('')
  const [loadError, setLoadError] = useState(false)
  const [retry, setRetry] = useState(0)
  const [busy, setBusy] = useState(false)
  const requestId = useRef(0)

  useEffect(() => {
    let active: AbortController | undefined
    async function refresh() {
      active?.abort()
      const controller = new AbortController()
      active = controller
      const sequence = ++requestId.current
      try {
        const upcoming = await request<Jam>('', { signal: controller.signal })
        if (controller.signal.aborted || sequence !== requestId.current) return
        setJam(upcoming)
        setLoadError(false)
      } catch {
        if (!controller.signal.aborted && sequence === requestId.current) setLoadError(true)
      }
    }
    void refresh()
    const timer = window.setInterval(refresh, 30000)
    return () => { active?.abort(); window.clearInterval(timer) }
  }, [retry])

  async function send(path: '/entries' | '/votes', body: object) {
    if (busy) return
    setBusy(true)
    setError('')
    requestId.current++
    try {
      const updated = await request<Jam>(path, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
      })
      requestId.current++
      setJam(updated)
      setLoadError(false)
    } catch (reason) {
      setError(reason instanceof TypeError ? 'Island Jam could not connect. Try again.' : (reason as Error).message)
    } finally { setBusy(false) }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const draft = getDrafts().find((entry): entry is IslandDraft => entry.id === projectId && entry.version === 2)
    if (!draft) { setError('Choose a 3D island from your projects.'); return }
    const problem = islandProblem(playableIsland(draft.title, draft.map))
    if (problem) { setError(problem); return }
    const { version, title, map } = draft
    void send('/entries', { version, title, map })
  }

  const retryButton = <button className="toy-btn small" type="button" onClick={() => { setLoadError(false); setRetry(retry + 1) }}>Try again</button>
  if (!jam) return loadError ? <><p role="alert">Island Jam could not load.</p>{retryButton}</> : <p role="status">Loading Island Jam…</p>

  const winningVotes = jam.phase === 'results' ? jam.entries[0]?.votes ?? 0 : 0
  return (
    <>
      <section className="island-jam-brief" aria-labelledby="jam-title">
        <div>
          <p className="card-eyebrow"><Flag size={14} /> {labels[jam.phase]}</p>
          <h2 id="jam-title">{jam.title}</h2>
          <ul>{jam.requirements.map((requirement) => <li key={requirement}>{requirement}</li>)}</ul>
        </div>
        <dl>
          {jam.phase === 'upcoming' && <><dt>Opens</dt><dd><time dateTime={jam.starts}>{formatDate(jam.starts)}</time></dd></>}
          <dt>Submissions close</dt><dd><time dateTime={jam.submissionsClose}>{formatDate(jam.submissionsClose)}</time></dd>
          <dt>Voting closes</dt><dd><time dateTime={jam.votingCloses}>{formatDate(jam.votingCloses)}</time></dd>
        </dl>
      </section>
      {jam.phase === 'submissions' && (
        <section className="island-jam-entries" aria-labelledby="jam-submit">
          <h2 id="jam-submit">Submit an island</h2>
          {jam.ownEntry ? <p role="status"><strong>{jam.ownEntry.title}</strong> is entered. Come back after submissions close to play and vote.</p> : (
            <>
              <p>Pick a 3D island from Atelier. Each browser can enter one island. The submitted version will be playable here when voting opens.</p>
              <a className="toy-btn small" href="/atelier/new" onClick={(event) => { event.preventDefault(); navigate('/atelier/new') }}>Build in Atelier <ArrowRight size={14} /></a>
              {drafts.length > 0 && <form className="island-jam-submit" onSubmit={submit}>
                <label>Island draft <select value={projectId} onChange={(event) => { setProjectId(event.target.value); setError('') }}>
                  {drafts.map((draft) => <option key={draft.id} value={draft.id}>{draft.title}</option>)}
                </select></label>
                <button className="toy-btn small lime" type="submit" disabled={busy}>{busy ? 'Submitting…' : 'Submit island'}</button>
              </form>}
            </>
          )}
        </section>
      )}
      {(jam.phase === 'voting' || jam.phase === 'results') && (
        <section className="island-jam-entries" aria-labelledby="jam-entries">
          <h2 id="jam-entries">{jam.phase === 'voting' ? 'Play and vote' : 'Community results'}</h2>
          {jam.entries.length === 0 && <p>No islands were submitted.</p>}
          {jam.phase === 'voting' && jam.entries.length > 0 && <p>{jam.judging} Each browser can vote once.</p>}
          {jam.phase === 'voting' && jam.vote && <p role="status">Your vote has been counted.</p>}
          {jam.phase === 'results' && jam.entries.length > 0 && !winningVotes && <p>No votes were cast.</p>}
          <ul className="project-grid">
            {jam.entries.map((entry) => {
              const href = `/arena/jam/play/${entry.id}`
              const winner = winningVotes > 0 && entry.votes === winningVotes
              return <li className="project-card island-jam-entry" key={entry.id}>
                <div className="project-preview" style={{ background: expeditions[entry.world].palette.sky }} aria-hidden="true"><Flag size={36} /></div>
                <div className="project-card-body">
                  <h3>{entry.title}</h3>
                  {winner && <p className="card-eyebrow"><Trophy size={14} /> Community winner</p>}
                  {entry.votes !== undefined && <p>{entry.votes} {entry.votes === 1 ? 'vote' : 'votes'}</p>}
                  {jam.vote === entry.id && <p>Your vote</p>}
                  <div className="card-ctas">
                    <a className="toy-btn small" href={href} onClick={(event) => { event.preventDefault(); navigate(href) }} aria-label={`Play ${entry.title}`}><Play size={14} /> Play</a>
                    {jam.phase === 'voting' && !jam.vote && entry.id !== jam.ownEntry?.id &&
                      <button className="toy-btn small lime" type="button" disabled={busy} onClick={() => void send('/votes', { id: entry.id })} aria-label={`Vote for ${entry.title}`}>Vote</button>}
                  </div>
                </div>
              </li>
            })}
          </ul>
        </section>
      )}
      {error && <p role="alert">{error}</p>}
      {loadError && <p role="status">Could not refresh Island Jam. {retryButton}</p>}
    </>
  )
}
