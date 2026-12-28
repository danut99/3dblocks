import { useEffect, useState } from 'react'
import { readBuildFeedback, submitIslandBuild } from './buildReviews'
import type { BuildFeedback } from './buildReviews'
import { updateIslandDraft } from './projects'
import type { IslandDraft, IslandSnapshot } from './projects'

export default function BuildSubmissionForm({ draft, invite, snapshot }: {
  draft: IslandDraft
  invite: string
  snapshot: () => { value: IslandSnapshot; problem: string }
}) {
  const [receipt, setReceipt] = useState(draft.submissionId)
  const [builder, setBuilder] = useState('')
  const [feedback, setFeedback] = useState<BuildFeedback | null>(null)
  const [checking, setChecking] = useState(!!receipt)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [loadError, setLoadError] = useState(false)
  const [lookup, setLookup] = useState(() => ({ receipt: draft.submissionId }))
  const checkFeedback = () => setLookup({ receipt })

  useEffect(() => {
    if (!lookup.receipt) return
    const controller = new AbortController()
    setChecking(true)
    setLoadError(false)
    setError('')
    void readBuildFeedback(invite, lookup.receipt, controller.signal).then(result => {
      if (!controller.signal.aborted) setFeedback(result)
    }).catch(() => {
      if (!controller.signal.aborted) {
        setLoadError(true)
        setError('Could not check for feedback. Try again.')
      }
    }).finally(() => {
      if (!controller.signal.aborted) setChecking(false)
    })
    return () => controller.abort()
  }, [invite, lookup])

  async function send() {
    if (busy || !builder.trim()) return
    const { value, problem } = snapshot()
    setError(problem)
    if (problem) return
    setBusy(true)
    const id = receipt ?? crypto.randomUUID()
    try {
      updateIslandDraft(draft.id, { submissionId: id })
      setReceipt(id)
      setFeedback(await submitIslandBuild(invite, id, builder.trim(), value))
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Could not send your build. Try again.')
    } finally { setBusy(false) }
  }

  return <div>
    {error && <p role="alert">{error}</p>}
    {checking ? <p role="status">Checking for creator feedback…</p> : feedback ? <>
      <p role="status">{feedback.grade ? `Grade from the creator: ${feedback.grade}/5` : 'Build sent. Check here for the creator’s feedback.'}</p>
      {feedback.notes && <p className="build-feedback-notes">{feedback.notes}</p>}
      <button className="toy-btn small" type="button" onClick={checkFeedback}>Check for feedback</button>
    </> : loadError ? <button className="toy-btn small" type="button" onClick={checkFeedback}>Check for feedback</button> :
      <form className="build-form" onSubmit={event => { event.preventDefault(); void send() }}>
        <label>Your name<input value={builder} onChange={event => setBuilder(event.target.value)} maxLength={40} required /></label>
        <p>Send your island and the name you enter to the creator for a grade and notes.</p>
        <div><button className="toy-btn small lime" disabled={busy || !builder.trim()}>{busy ? 'Sending…' : 'Submit build'}</button></div>
      </form>}
  </div>
}
