import { useEffect, useRef, useState } from 'react'
import { LinkBox } from './BuildChallenges'
import { buildInvitePath, exampleChecklist } from './buildBriefs'
import { updateIslandDraft } from './projects'
import type { BuildChallengeDraft, IslandSnapshot } from './projects'
import { publishBuildInvite } from './buildReviews'
import { islandProblem, playableIsland } from '../expeditions/islandProject'
import { navigate } from '../router'

export default function BuildChallengeAuthor({ id, snapshot, challenge, onSave, onClose }: {
  id: string
  snapshot: IslandSnapshot
  challenge: BuildChallengeDraft
  onSave: (challenge: BuildChallengeDraft) => void
  onClose: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [instructions, setInstructions] = useState(challenge.instructions)
  const [goalText, setGoalText] = useState(challenge.goals?.join('\n') ?? '')
  const [saved, setSaved] = useState(challenge)
  const { shareId } = saved
  const [newLink, setNewLink] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const checklist = exampleChecklist(snapshot.map)
  const goals = goalText.split(/\r?\n/).map(line => line.trim()).filter(Boolean)
  const goalProblem = goals.length > 12 || goals.some(goal => goal.length > 120)
    ? 'Use up to 12 goals of 120 characters each.' : ''
  const problem = checklist.length
    ? islandProblem(playableIsland(snapshot.title, snapshot.map))
    : 'Add a piece to your example to unlock sharing.'

  useEffect(() => { dialog.current?.showModal() }, [])

  function save(next: BuildChallengeDraft) {
    updateIslandDraft(id, { title: snapshot.title, map: snapshot.map, cover: snapshot.cover, challenge: next })
    setSaved(next)
    onSave(next)
  }

  function finish(exit: boolean) {
    if (goalProblem) { setError(goalProblem); return }
    try {
      save({ ...saved, instructions: instructions.trim(), goals: goals.length ? goals : undefined })
      if (exit) navigate('/arena/build')
      else dialog.current?.close()
    } catch { setError('This browser could not save your challenge. Free up storage and try again.') }
  }

  async function share() {
    if (busy || problem || goalProblem) return
    const note = instructions.trim()
    const reviewKey = saved.reviewKey ?? crypto.randomUUID()
    const next = { ...saved, reviewKey, instructions: note, goals: goals.length ? goals : undefined }
    setBusy(true)
    setError('')
    try { save(next) }
    catch {
      setError('This browser could not save your challenge. Free up storage and try again.')
      setBusy(false)
      return
    }
    try {
      const shared = await publishBuildInvite({ ...snapshot, goals: next.goals, map: { ...snapshot.map, intro: note || snapshot.map.intro } }, reviewKey)
      const published = { ...next, shareId: shared, invites: [...(saved.invites ?? []), shared] }
      setSaved(published)
      setNewLink(true)
      try { save(published) }
      catch { setError('Copy your link now. This browser could not save it with your challenge.') }
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Could not make an invitation link. Try again.')
    } finally { setBusy(false) }
  }

  return <dialog ref={dialog} className="arena-sign-in-dialog build-review" aria-labelledby="build-author-title"
    onClose={onClose} onCancel={event => { if (busy) event.preventDefault() }}>
    <h2 id="build-author-title">Build goals</h2>
    <p>{snapshot.title}</p>
    <div className="build-form">
      <label>What should your friend build?
        <textarea rows={3} maxLength={1500} name="goals" disabled={busy} value={goalText} aria-describedby="build-goal-help"
          placeholder={'Put a bench between the trees.\nConnect the cottage to the shore with a path.'}
          onChange={event => { setGoalText(event.target.value); setNewLink(false); setError('') }} />
      </label>
      <small id="build-goal-help">Write one goal per line. Leave this empty to use the pieces in your example.</small>
      <label>Instructions for your friend (optional)
        <textarea rows={2} maxLength={300} name="instructions" disabled={busy} value={instructions}
          placeholder="Give them a goal or a detail to include."
          onChange={event => { setInstructions(event.target.value); setNewLink(false) }} />
      </label>
    </div>
    {checklist.length > 0 && <details>
      <summary>Pieces in the example</summary>
      <ul>{checklist.map(item => <li key={item}>{item}</li>)}</ul>
    </details>}
    {problem && <p>{problem}</p>}
    {(goalProblem || error) && <p role="alert">{goalProblem || error}</p>}
    {shareId && <div>
      <p role="status">{newLink ? 'Invitation ready. Send it to your friend.' : 'Last shared version'}</p>
      <LinkBox key={shareId} url={location.origin + buildInvitePath(shareId)} />
    </div>}
    <p>Your draft saves in this browser. Anyone with an invitation link can see that version of your example.</p>
    <div className="card-ctas">
      <button type="button" className="toy-btn small" disabled={busy || !!goalProblem} onClick={() => finish(false)}>Save &amp; keep building</button>
      <button type="button" className="toy-btn small lime" disabled={busy || !!goalProblem} onClick={() => finish(true)}>Save &amp; exit</button>
      <button type="button" className="toy-btn small yellow" disabled={busy || !!problem || !!goalProblem || newLink} onClick={share}>
        {busy ? 'Creating link…' : shareId ? 'Share this version' : 'Create invite link'}
      </button>
    </div>
  </dialog>
}
