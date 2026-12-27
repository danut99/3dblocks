import { Check } from 'lucide-react'
import { useState } from 'react'
import { briefs, readBrief } from './buildBriefs'
import type { BuildBrief } from './buildBriefs'
import { createIslandDraft, getDrafts } from './projects'
import { buildScoreKey, currentBrief, startBuild } from './buildBriefs'
import { navigate } from '../router'
import pancakeBanner from './assets/pancake-run.jpg'
import boatBanner from './assets/midnight-boat.jpg'
import birthdayBanner from './assets/birthday-for-two.jpg'

const storyBanners = [pancakeBanner, boatBanner, birthdayBanner]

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
  const invite = readBrief(location.hash)
  const [link, setLink] = useState('')
  const [error, setError] = useState('')
  const drafts = getDrafts()
  function open(brief: BuildBrief) {
    try {
      const existing = drafts.find(item => item.version === 2 && item.brief && JSON.stringify(currentBrief(item.brief)) === JSON.stringify(brief))
      const draft = existing ?? createIslandDraft(brief.title, startBuild(brief), { brief })
      navigate('/atelier/' + draft.id)
    } catch { setError('Could not save your challenge. Free up browser storage and try again.') }
  }
  return <>
    {location.hash && !invite && <p role="alert">This brief link is incomplete. Ask for a new link.</p>}
    {error && <p role="alert">{error}</p>}
    <ul className={invite ? "project-grid" : "project-grid build-story-list"}>
      {(invite ? [invite] : briefs).map((brief, index) => {
        const draft = drafts.find(item => item.version === 2 && item.brief && JSON.stringify(currentBrief(item.brief)) === JSON.stringify(brief))
        const best = draft && Number(localStorage.getItem(buildScoreKey(draft.id, brief)))
        const solved = !invite && Number.isFinite(best) && Number(best) > 0
        return <li className={invite ? "project-card" : "project-card build-story-card"} key={brief.title}>
          {!invite && <header className="build-story-cover">
            <img className="build-story-banner" src={storyBanners[index]} alt="" loading={index ? "lazy" : "eager"} width={960} height={540} />
            <h2>{brief.title}</h2>
          </header>}
          <div className="project-card-body">
            {invite && <><span className="project-edited">Friend brief ? Creator review</span><h2>{brief.title}</h2></>}
            <p>{brief.description}</p>
            <div className="build-story-actions">
              <button className="toy-btn lime" onClick={() => open(brief)}>{solved ? 'Edit build' : draft ? 'Resume build' : invite ? 'Start building' : 'Start story'}</button>
              {solved && <div className="build-card-status">
                <span className="build-solved"><Check size={14} aria-hidden="true" /> Solved</span>
                <span className="project-edited">{best}/3 stars</span>
              </div>}
            </div>
            {invite ? <ul>{brief.checklist.map((item, i) => <li key={i}>{item}</li>)}</ul> : <details className="build-story-goals">
              <summary>Build goals</summary>
              <ul>{brief.checklist.map((item, i) => <li key={i}>{item}</li>)}</ul>
            </details>}
          </div>
        </li>
      })}
    </ul>
    <details className="project-card project-card-body">
      <summary style={{ cursor: 'pointer', fontWeight: 900 }}>Create a build challenge</summary>
      <form className="build-form" onChange={() => setLink('')} onSubmit={event => {
        event.preventDefault()
        const data = new FormData(event.currentTarget)
        const brief = { title: String(data.get('title')).trim(), description: String(data.get('description')).trim(),
          checklist: String(data.get('goals')).split(/\r?\n/).map(line => line.trim()).filter(Boolean) }
        const hash = '#' + encodeURIComponent(JSON.stringify(brief))
        setLink(readBrief(hash) ? location.origin + '/arena/build' + hash : 'invalid')
      }}>
        <label>Title<input required name="title" maxLength={60} /></label>
        <label>Describe the world<textarea required name="description" maxLength={300} /></label>
        <label>Checklist · one requirement per line<textarea required name="goals" rows={4} /></label>
        <button className="toy-btn yellow">Make invitation link</button>
      </form>
      {link === 'invalid' ? <p role="alert">Enter a title, description and 1-5 requirements of up to 80 characters each.</p> :
        link && <><p>Send this link to your builder. They can send a playable link back for your review.</p><LinkBox key={link} url={link} /></>}
    </details>
  </>
}
