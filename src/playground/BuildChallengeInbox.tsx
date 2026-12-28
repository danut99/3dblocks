import { useEffect, useMemo, useState } from 'react'
import { ArrowLeft } from 'lucide-react'
import { listBuildSubmissions, gradeBuildSubmission, openBuildSubmission } from './buildReviews'
import type { BuildFeedback, BuildSubmission } from './buildReviews'
import type { BuildChallengeDraft, IslandSnapshot } from './projects'
import { IslandPlay } from '../expeditions/Expedition'
import { characterLooks, playableIsland } from '../expeditions/islandProject'

function SubmissionPreview({ project, onBack }: { project: IslandSnapshot; onBack: () => void }) {
  const map = useMemo(() => playableIsland(project.title, project.map), [project])
  return <IslandPlay map={map} project={{
    look: characterLooks[project.map.player].look,
    controls: <button type="button" className="toy-btn small" onClick={onBack}><ArrowLeft size={16} /> Back to submissions</button>,
  }} />
}

function ReviewCard({ entry, reviewKey, onOpen, onSave }: {
  entry: BuildSubmission
  reviewKey?: string
  onOpen: (project: IslandSnapshot) => void
  onSave: (feedback: BuildFeedback) => void
}) {
  const [grade, setGrade] = useState(entry.grade ?? '')
  const [notes, setNotes] = useState(entry.notes)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [status, setStatus] = useState('')

  async function perform(action: () => Promise<void>) {
    setBusy(true)
    setError('')
    setStatus('')
    try { await action() }
    catch (error) { setError(error instanceof Error ? error.message : 'Something went wrong. Try again.') }
    finally { setBusy(false) }
  }

  return <li className="project-card project-card-body">
    <h2>{entry.title}</h2>
    <p>{entry.builder} · {new Date(entry.created_at).toLocaleDateString()}</p>
    <p>{entry.grade ? `Graded ${entry.grade}/5` : 'Awaiting review'}</p>
    <div><button type="button" className="toy-btn small" disabled={busy}
      onClick={() => void perform(async () => onOpen(await openBuildSubmission(entry, reviewKey)))}>Explore submission</button></div>
    <form className="build-form" onSubmit={event => {
      event.preventDefault()
      void perform(async () => {
        onSave(await gradeBuildSubmission(entry, { grade: Number(grade), notes: notes.trim() }, reviewKey))
        setStatus('Review saved. The builder can see it in their challenge.')
      })
    }}>
      <label>Grade out of 5
        <select required disabled={busy} value={grade} onChange={event => setGrade(event.target.value)}>
          <option value="">Choose a grade</option>
          {[1, 2, 3, 4, 5].map(score => <option key={score} value={score}>{score}</option>)}
        </select>
      </label>
      <label>Notes for the builder
        <textarea rows={3} maxLength={1000} disabled={busy} value={notes} onChange={event => setNotes(event.target.value)} />
      </label>
      <div><button className="toy-btn small lime" disabled={busy || grade === ''}>Save review</button></div>
    </form>
    {status && <p role="status">{status}</p>}
    {error && <p role="alert">{error}</p>}
  </li>
}

export default function BuildChallengeInbox({ title, challenge }: { title: string; challenge: BuildChallengeDraft }) {
  const [entries, setEntries] = useState<BuildSubmission[]>([])
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(true)
  const [refresh, setRefresh] = useState(0)
  const [preview, setPreview] = useState<IslandSnapshot>()

  useEffect(() => { if (!preview) document.title = 'Blokvale — ' + title + ' submissions' }, [title, preview])
  useEffect(() => {
    const controller = new AbortController()
    setBusy(true)
    setError('')
    void listBuildSubmissions(challenge, controller.signal).then(result => {
      if (!controller.signal.aborted) setEntries(result)
    }).catch(() => {
      if (!controller.signal.aborted) setError('Could not load submissions. Check your connection and creator account.')
    }).finally(() => {
      if (!controller.signal.aborted) setBusy(false)
    })
    return () => controller.abort()
  }, [challenge, refresh])

  const pending = entries.filter(entry => entry.grade === null).length
  return <>
    {preview && <SubmissionPreview project={preview} onBack={() => setPreview(undefined)} />}
    <div className="lp-app" style={preview ? { display: 'none' } : undefined}>
      <main className="reader project-page">
        <nav className="reader-bar"><a className="toy-btn small" href="/arena/build"><ArrowLeft size={15} /> Build Challenges</a></nav>
        <div className="project-content">
          <h1>{title} submissions</h1>
          <div className="card-ctas">
            <p role="status">{busy ? 'Loading submissions…' : error ? '' :
              entries.length ? `${pending} awaiting review · ${entries.length} total` : 'No submissions yet.'}</p>
            <button type="button" className="toy-btn small" disabled={busy} onClick={() => setRefresh(count => count + 1)}>Refresh</button>
          </div>
          {error && <p role="alert">{error}</p>}
          <ul className="project-grid build-saves">
            {entries.map(entry => <ReviewCard key={entry.id + entry.invite_id} entry={entry} reviewKey={challenge.reviewKey} onOpen={setPreview}
              onSave={feedback => setEntries(items => items.map(item => item.id === entry.id && item.invite_id === entry.invite_id ? { ...item, ...feedback } : item))} />)}
          </ul>
        </div>
      </main>
    </div>
  </>
}
