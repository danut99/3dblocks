import { Check, Plus } from 'lucide-react'
import { useEffect, useState } from 'react'
import { briefs, buildInvitePath, exampleChecklist, readBrief } from './buildBriefs'
import type { BuildBrief } from './buildBriefs'
import { createIslandDraft, getDrafts, getSharedProject } from './projects'
import type { IslandDraft, IslandSharedProject } from './projects'
import { islandTemplate } from '../expeditions/islandProject'
import type { IslandProjectMap } from '../expeditions/islandProject'
import IslandThumb from '../expeditions/IslandThumb'
import { buildScoreKey, currentBrief, startBuild } from './buildBriefs'
import { navigate } from '../router'
import pancakeBanner from './assets/pancake-run.jpg'
import boatBanner from './assets/midnight-boat.jpg'
import birthdayBanner from './assets/birthday-for-two.jpg'

const storyBanners = [pancakeBanner, boatBanner, birthdayBanner]

function BuildCover({ title, banner, map, lazy }: { title: string; banner?: string; map?: IslandProjectMap; lazy?: boolean }) {
  return <header className="build-story-cover">
    {banner ? <img className="build-story-banner" src={banner} alt="" loading={lazy ? 'lazy' : 'eager'} width={960} height={540} />
      : map && <div className="build-story-banner"><IslandThumb map={map} /></div>}
    <h2>{title}</h2>
  </header>
}

export function LinkBox({ url }: { url: string }) {
  const [notice, setNotice] = useState('')
  return <div className="card-ctas">
    <input aria-label="Share link" readOnly value={url} onFocus={event => event.target.select()} />
    <button className="toy-btn small lime" onClick={async () => {
      try { await navigator.clipboard.writeText(url); setNotice('Copied!') }
      catch { setNotice('Select and copy the link above.') }
    }}>Copy link</button>
    <span role="status">{notice}</span>
  </div>
}

export default function BuildChallenges() {
  const [hash, setHash] = useState(location.hash)
  const [error, setError] = useState('')
  const [example, setExample] = useState<IslandSharedProject>()
  const [inviteError, setInviteError] = useState('')
  const exampleId = /^#example=([\w-]{1,80})$/.exec(hash)?.[1]
  useEffect(() => {
    const update = () => setHash(location.hash)
    window.addEventListener('hashchange', update)
    return () => window.removeEventListener('hashchange', update)
  }, [])
  useEffect(() => {
    setExample(undefined)
    setInviteError('')
    if (!exampleId) return
    const controller = new AbortController()
    void getSharedProject(exampleId, controller.signal).then(project => {
      if (controller.signal.aborted) return
      if (project.version !== 2 || !exampleChecklist(project.map).length) throw new Error('Invalid example')
      setExample(project)
    }).catch(() => {
      if (!controller.signal.aborted) setInviteError('This challenge could not be opened. Check the link or ask the creator for a new one.')
    })
    return () => controller.abort()
  }, [exampleId])
  const reference = example?.id === exampleId ? example : undefined
  const invite: BuildBrief | undefined = reference ? {
    title: reference.title,
    description: reference.map.intro || 'Use the example and its pieces to create your own island.',
    checklist: reference.goals ?? exampleChecklist(reference.map),
    exampleId: reference.id,
  } : readBrief(hash)
  const drafts = getDrafts()
  const challenges = drafts.filter((item): item is IslandDraft => item.version === 2 && !!item.challenge)
    .sort((a, b) => (b.updatedAt ?? 0) - (a.updatedAt ?? 0))
  function create() {
    try {
      const draft = createIslandDraft('Untitled challenge', islandTemplate('blank-island'), { challenge: { instructions: '' } })
      navigate('/atelier/' + draft.id)
    } catch { setError('This browser could not save the new challenge.') }
  }
  function open(brief: BuildBrief) {
    try {
      const existing = drafts.find(item => item.version === 2 && item.brief && JSON.stringify(currentBrief(item.brief)) === JSON.stringify(brief))
      const draft = existing ?? createIslandDraft(brief.title, startBuild(brief), { brief })
      navigate('/atelier/' + draft.id)
    } catch { setError('Could not save your challenge. Free up browser storage and try again.') }
  }
  if (exampleId && !invite) return <p role={inviteError ? 'alert' : 'status'}>{inviteError || 'Opening the build challenge…'}</p>
  return <>
    {hash && !invite && <p role="alert">This brief link is incomplete. Ask for a new link.</p>}
    {error && <p role="alert">{error}</p>}
    {!invite && <section className="build-creator project-card project-card-body" aria-labelledby="create-build-title">
      <div>
        <h2 id="create-build-title">Create a build challenge</h2>
        <p>Build an example island, then invite a friend to make their own version.</p>
      </div>
      <button type="button" className="toy-btn lime" onClick={create}><Plus size={18} /> Build an example</button>
    </section>}
    {!invite && challenges.length > 0 && <section className="build-saves" aria-labelledby="saved-build-title">
      <h2 id="saved-build-title">My build challenges</h2>
      <ul className="project-grid build-story-list">
        {challenges.map(draft => {
          const goals = draft.challenge?.goals ?? exampleChecklist(draft.map)
          return <li className="project-card build-story-card" key={draft.id}>
          <BuildCover title={draft.title} banner={draft.cover} map={draft.map} lazy />
          <div className="project-card-body">
            <p>{draft.challenge?.instructions || 'Build an example and invite a friend to make their own version.'}</p>
            <div className="build-story-actions">
              <a className="toy-btn small lime" href={'/atelier/' + draft.id}>Edit challenge</a>
              {draft.challenge?.shareId && <>
                <a className="toy-btn small" href={'/atelier/' + draft.id + '/reviews'}>Submissions</a>
                <a className="toy-btn small" href={buildInvitePath(draft.challenge.shareId)}>Open last invite</a>
              </>}
            </div>
            <details className="build-story-goals">
              <summary>Build goals</summary>
              {goals.length ? <ul>{goals.map((goal, index) => <li key={index}>{goal}</li>)}</ul>
                : <p>Add pieces or set goals in the editor.</p>}
            </details>
          </div>
          </li>
        })}
      </ul>
    </section>}
    <ul className={invite && !reference ? "project-grid" : "project-grid build-story-list"}>
      {(invite ? [invite] : briefs).map((brief, index) => {
        const draft = drafts.find(item => item.version === 2 && item.brief && JSON.stringify(currentBrief(item.brief)) === JSON.stringify(brief))
        const best = draft && Number(localStorage.getItem(buildScoreKey(draft.id, brief)))
        const solved = !invite && Number.isFinite(best) && Number(best) > 0
        return <li className={invite && !reference ? "project-card" : "project-card build-story-card"} key={brief.title}>
          {(!invite || reference) && <BuildCover title={brief.title} banner={reference ? reference.cover : storyBanners[index]} map={reference?.map} lazy={index > 0} />}
          <div className="project-card-body">
            {invite && !reference && <h2>{brief.title}</h2>}
            <p>{brief.description}</p>
            <div className="build-story-actions">
              <button className="toy-btn lime" onClick={() => open(brief)}>{solved ? 'Edit build' : draft ? 'Resume build' : invite ? 'Start building' : 'Start story'}</button>
              {reference && <a className="toy-btn small" href={'/projects/' + reference.id} target="_blank" rel="noopener">Explore the example</a>}
              {solved && <div className="build-card-status">
                <span className="build-solved"><Check size={14} aria-hidden="true" /> Solved</span>
                <span className="project-edited">{best}/3 stars</span>
              </div>}
            </div>
            {invite && !reference ? <ul>{brief.checklist.map((item, i) => <li key={i}>{item}</li>)}</ul> : <details className="build-story-goals">
              <summary>Build goals</summary>
              <p className="pg-short-copy">{brief.description}</p>
              <ul>{brief.checklist.map((item, i) => <li key={i}>{item}</li>)}</ul>
            </details>}
          </div>
        </li>
      })}
    </ul>
  </>
}
