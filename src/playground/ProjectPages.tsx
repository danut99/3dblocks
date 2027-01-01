import { Component, lazy, useEffect, useMemo, useRef, useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import { ArrowLeft, ArrowRight, Check, Compass, Lock, Trophy, Users, Copy, Flame, FolderOpen, Grid2X2, Plus, RotateCcw, Sprout, Trash2, Wind } from 'lucide-react'
import { firstBuildPath, navigate } from '../router'
import { searchPages, searchPath } from '../seo'
import { cloud } from '../cloud'
import { IslandPlay } from '../expeditions/Expedition'
import { characterLooks, islandTemplate, islandTemplates, isIslandTemplate, playableIsland } from '../expeditions/islandProject'
import type { IslandTemplateId } from '../expeditions/islandProject'
import IslandThumb from '../expeditions/IslandThumb'
import { expeditions } from '../expeditions/maps'
import Playground, { loadArenaLook } from './Playground'
import Scene from './Scene'
import type { Actor } from './Scene'
import { FriendDashboard } from './FriendChallenges'
import ArenaSignIn, { arenaCreateChallengePath, arenaReturnKey } from './ArenaSignIn'
import { bridgePuzzles } from './bridgeChallenge'
import { briefs } from './buildBriefs'
import friendCover from './assets/play-with-friends-panorama.webp'
import pancakeBanner from './assets/pancake-run.jpg'
import CloudProjects from './CloudProjects'
import { getJamProject } from './IslandJam'
import { arenaBestKey, arenaChallenges, canPlayArenaChallenge } from './arena'
import type { ArenaChallenge } from './arena'
import { courses, GRID } from './levels'
import skyPreview from './assets/arena-sky.webp'
import mirrorPreview from './assets/arena-mirror.webp'
import crystalPreview from './assets/arena-crystal.webp'
import meadowPreview from './assets/arena-meadow.webp'
import { createDraft, createIslandDraft, deleteDraft, duplicateDraft, getDrafts, getSharedProject, getShowcase, openBuildDraft } from './projects'
import type { IslandSharedProject, SharedProject, ShowcaseEntry } from './projects'
import { arenaPuzzleThemes, themes } from './themes'
import '../expeditions/islandEditor.css'

const IslandEditor = lazy(() => import('../expeditions/IslandEditor'))
const BuildChallengeInbox = lazy(() => import('./BuildChallengeInbox'))

function ProjectPage({ title, children, scene }: {
  title: string; children: ReactNode; scene?: { background: string; preview: ReactNode }
}) {
  useEffect(() => {
    if (!searchPath(location.pathname)) document.title = `Blokvale — ${title}`
  }, [title])
  return (
    <div className="lp-app">
      <main className={`reader project-page${scene ? ' puzzle-entry-page' : ''}`} style={scene && { background: scene.background }}>
        <nav className="reader-bar"><a className="toy-btn small" href="/" onClick={(event) => { event.preventDefault(); navigate('/') }}><ArrowLeft size={15} /> Back to the island</a><Sprout size={24} /></nav>
        {scene && <div className="puzzle-entry-scene" aria-hidden="true"><div>{scene.preview}</div></div>}
        <div className={scene ? 'project-content puzzle-entry' : 'project-content'}>
          {!scene && <h1>{title}</h1>}
          {children}
        </div>
      </main>
    </div>
  )
}

const timeAgo = (time?: number) => {
  if (!time) return 'Saved in this browser'
  const minutes = Math.max(0, Math.round((Date.now() - time) / 60000))
  if (minutes < 1) return 'Edited just now'
  if (minutes < 60) return `Edited ${minutes} min ago`
  const hours = Math.round(minutes / 60)
  if (hours < 24) return `Edited ${hours} h ago`
  return `Edited ${Math.round(hours / 24)} d ago`
}

const templateIcons = { 'blank-island': Sprout, 'lantern-marsh': Flame, cloudgarden: Wind } as const

export function Atelier({ id, reviews, firstBuild }: { id?: string; reviews?: boolean; firstBuild?: boolean }) {
  const [drafts, setDrafts] = useState(() => [...getDrafts()].sort((a, b) => (b.updatedAt ?? 0) - (a.updatedAt ?? 0)))
  const [error, setError] = useState('')
  const [confirming, setConfirming] = useState<string | null>(null)
  const created = useRef(false)
  const templates = useMemo(() => islandTemplates.flatMap((entry) => isIslandTemplate(entry.id) ? [{ ...entry, id: entry.id, map: islandTemplate(entry.id) }] : []), [])
  const openNew = (template?: IslandTemplateId, replace = false) => {
    try {
      const name = islandTemplates.find((entry) => entry.id === template)?.name
      const draft = template ? createIslandDraft(template === 'blank-island' ? 'Untitled island' : name!, islandTemplate(template)) : createDraft()
      navigate(`/atelier/${draft.id}`, replace)
    }
    catch { setError('This browser could not save the new project.') }
  }
  const remove = (projectId: string) => {
    try { deleteDraft(projectId); setDrafts((list) => list.filter((entry) => entry.id !== projectId)); setConfirming(null) }
    catch { setError('This browser could not delete the project.') }
  }
  const copy = (projectId: string) => {
    try { const duplicate = duplicateDraft(projectId); setDrafts((list) => [{ ...duplicate }, ...list]) }
    catch { setError('This browser could not copy the project.') }
  }
  useEffect(() => {
    if (firstBuild && !created.current) {
      created.current = true
      try {
        const draft = openBuildDraft(briefs[0])
        navigate('/atelier/' + draft.id, true)
      } catch {
        setError('This browser could not save your build. Check that browser storage is available and try again.')
      }
    }
    if (!reviews && isIslandTemplate(id) && !created.current) {
      created.current = true
      openNew(id, true)
    }
  }, [firstBuild, id, reviews])

  const draft = drafts.find((entry) => entry.id === id)
  if (firstBuild) return <ProjectPage title={briefs[0].title}>
    <p role={error ? 'alert' : 'status'}>{error || 'Opening your build…'}</p>
    {error && <div className="card-ctas">
      <a className="toy-btn lime" href={firstBuildPath}>Try again</a>
      <a className="toy-btn" href="/arena/build">Browse Build Challenges</a>
    </div>}
  </ProjectPage>
  if (reviews) return draft?.version === 2 && draft.challenge
    ? <BuildChallengeInbox title={draft.title} challenge={draft.challenge} />
    : <ProjectPage title="Submissions"><p role="alert">This challenge draft is unavailable in this browser.</p>
      <a className="toy-btn small" href="/arena/build">Build Challenges</a>
    </ProjectPage>
  if (draft?.version === 2) return <IslandEditor draft={draft} />
  if (draft?.version === 1) return <Playground activity="atelier" project={draft} />
  if (id === 'new') return (
    <ProjectPage title="New project">
      <p className="project-lead">Pick a starting point. You can reshape everything later: islands, bridges, characters, and rules.</p>
      {error && <p role="alert">{error}</p>}
      <ul className="project-grid island-template-grid" aria-label="Starting points">
        {templates.map(({ id, name, description, map }) => {
          const Icon = templateIcons[id]
          return (
            <li className="project-card start-card" key={id}>
              <button type="button" className="start-card-button" onClick={() => openNew(id)} aria-label={id === 'blank-island' ? 'Start with an empty island' : `Start from ${name}`}>
                <div className="project-preview"><IslandThumb map={map} /><span className="start-badge"><Icon size={18} /></span></div>
                <div className="project-card-body">
                  <div><h2>{name}</h2><p>{description}</p></div>
                  <span className="toy-btn small lime">{id === 'blank-island' ? 'Start building' : 'Remix story'} <ArrowRight size={14} /></span>
                </div>
              </button>
            </li>
          )
        })}
      </ul>
      <div className="project-actions">
        <a className="toy-btn small" href="/atelier" onClick={(event) => { event.preventDefault(); navigate('/atelier') }}><ArrowLeft size={16} /> My Projects</a>
        <button className="toy-btn small" type="button" onClick={() => openNew()}><Grid2X2 size={16} /> Make a top-down grid level instead</button>
      </div>
    </ProjectPage>
  )
  if (isIslandTemplate(id)) return (
    <ProjectPage title="Atelier">
      <p role={error ? 'alert' : 'status'}>{error || 'Opening a new island…'}</p>
      <button className="toy-btn" type="button" onClick={() => navigate('/atelier', true)}><FolderOpen size={16} /> My Projects</button>
    </ProjectPage>
  )
  if (id) return (
    <ProjectPage title="This project isn’t on this device">
      <p className="project-lead">Atelier drafts are saved in the browser where you build them. Reopen this link there, or ask the creator for a share link.</p>
      <section className="project-card atelier-recovery" aria-labelledby="atelier-recovery-title">
        <img src={pancakeBanner} alt="" width={960} height={540} />
        <div className="project-card-body">
          <h2 id="atelier-recovery-title">{briefs[0].title}</h2>
          <p>Help Pip get flour for breakfast. Build his cottage, a market stall, and a road that connects them.</p>
          <div className="card-ctas">
            <a className="toy-btn lime" href={firstBuildPath}>Try the build challenge <ArrowRight size={16} /></a>
            <a className="toy-btn" href="/arena/build">Browse Build Challenges</a>
          </div>
        </div>
      </section>
      <a className="toy-btn small" href="/atelier"><FolderOpen size={16} /> My Projects</a>
    </ProjectPage>
  )
  return (
    <ProjectPage title="My Projects">
      <p className="project-lead">Projects save as you build in this browser.{cloud ? ' Save a cloud copy to open it on another device.' : ''}</p>
      <CloudProjects drafts={drafts} />
      {error && <p role="alert">{error}</p>}
      <ul className="project-grid">
        <li className="project-card new-card">
          <button type="button" className="new-card-button" onClick={() => navigate('/atelier/new')}>
            <span className="new-card-plus"><Plus size={28} strokeWidth={3} /></span>
            <strong>New project</strong>
            <span>Island, story, or grid level</span>
          </button>
        </li>
        {drafts.map((entry) => {
          const href = `/atelier/${entry.id}`
          const island = entry.version === 2
          const theme = island ? expeditions[entry.map.theme] : themes[entry.map.world]
          const sky = 'palette' in theme ? theme.palette.sky : theme.sky
          const details = island
            ? entry.challenge ? 'Build challenge' : `${entry.map.land.length} island${entry.map.land.length === 1 ? '' : 's'} · ${entry.map.objects.length} place${entry.map.objects.length === 1 ? '' : 's'}`
            : `Grid level · ${theme.name}`
          return (
            <li className="project-card" key={entry.id}>
              <a className="project-preview" href={href} style={{ background: sky }} aria-label={`Open ${entry.title}`}
                onClick={(event) => { event.preventDefault(); navigate(href) }}>
                {island ? <IslandThumb map={entry.map} /> : <span className="project-emoji">{courses.find(({ world }) => world === entry.map.world)?.emoji ?? '🛠️'}</span>}
              </a>
              <div className="project-card-body">
                <div>
                  <h2>{entry.title}</h2>
                  <p>{details}</p>
                  <p className="project-edited">{timeAgo(entry.updatedAt)}</p>
                </div>
                {confirming === entry.id ? (
                  <div className="project-confirm" role="group" aria-label={`Delete ${entry.title}?`}>
                    <span>Delete?</span>
                    <button type="button" className="toy-btn small coral" onClick={() => remove(entry.id)}>Delete</button>
                    <button type="button" className="toy-btn small" onClick={() => setConfirming(null)}>Keep</button>
                  </div>
                ) : (
                  <div className="project-tools">
                    <a className="toy-btn small lime" href={href} onClick={(event) => { event.preventDefault(); navigate(href) }}>Open <ArrowRight size={14} /></a>
                    <button type="button" className="toy-btn small icon" title="Duplicate" aria-label={`Duplicate ${entry.title}`} onClick={() => copy(entry.id)}><Copy size={15} /></button>
                    <button type="button" className="toy-btn small icon" title="Delete" aria-label={`Delete ${entry.title}`} onClick={() => setConfirming(entry.id)}><Trash2 size={15} /></button>
                  </div>
                )}
              </div>
            </li>
          )
        })}
      </ul>
    </ProjectPage>
  )
}

function ProjectCard({ entry, path, label }: { entry: ShowcaseEntry; path: string; label: string }) {
  const href = `${path}/${entry.id}`
  const theme = entry.island === true ? expeditions[entry.world] : themes[entry.world]
  const sky = 'palette' in theme ? theme.palette.sky : theme.sky
  return (
    <li className="project-card">
      <div className="project-preview" style={{ background: sky }} aria-hidden="true">{entry.island ? <Sprout size={38} /> : courses.find(({ world }) => world === entry.world)?.emoji ?? '🛠️'}</div>
      <div className="project-card-body">
        <div><h2>{entry.title}</h2><p>{entry.island ? '3D island · ' : ''}{theme.name}</p></div>
        <a className="toy-btn small" href={href} onClick={(event) => { event.preventDefault(); navigate(href) }} aria-label={`${label} ${entry.title}`}>{label} <ArrowRight size={14} /></a>
      </div>
    </li>
  )
}

export function Showcase() {
  const [entries, setEntries] = useState<ShowcaseEntry[]>([])
  const [next, setNext] = useState<string | null>(null)
  const [before, setBefore] = useState<string | null>(null)
  const [retry, setRetry] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  useEffect(() => {
    const request = new AbortController()
    getShowcase(before, request.signal).then(({ projects, next }) => {
      setEntries((previous) => before ? [...previous, ...projects] : projects)
      setNext(next)
    }).catch(() => {
      if (!request.signal.aborted) setError('Showcase could not load.')
    }).finally(() => {
      if (!request.signal.aborted) setLoading(false)
    })
    return () => request.abort()
  }, [before, retry])
  return (
    <ProjectPage title="Showcase Park">
      <p>Play a project from another Blokvale builder, or remix it in the Atelier.</p>
      <ul className="project-grid">
        {entries.map((entry) => <ProjectCard key={entry.id} entry={entry} path="/projects" label="Play" />)}
      </ul>
      {loading && <p role="status">Loading projects…</p>}
      {error && <p role="alert">{error}</p>}
      {!loading && !error && entries.length === 0 && <p>No projects have been published yet. <a href="/atelier" onClick={(event) => { event.preventDefault(); navigate('/atelier') }}>Build one in the Atelier.</a></p>}
      {error ? <button className="toy-btn" type="button" onClick={() => { setError(''); setLoading(true); setRetry(retry + 1) }}>Try again</button>
        : next && <button className="toy-btn" type="button" disabled={loading} onClick={() => { setLoading(true); setBefore(next) }}>Load more</button>}
    </ProjectPage>
  )
}

const arenaPreviews = {
  'sky-foundry': skyPreview,
  'mirror-observatory': mirrorPreview,
  'prism-caverns': crystalPreview,
  meadow: meadowPreview,
}

const BuildChallenges = lazy(() => import('./BuildChallenges'))

const arenaSections = {
  puzzles: { title: 'Puzzles', path: '/arena', icon: Grid2X2 },
  build: { title: 'Build Challenges', path: '/arena/build', icon: Compass },
}

export function Arena({ section, challenge }: { section: keyof typeof arenaSections; challenge?: ArenaChallenge }) {
  const [registered, setRegistered] = useState<boolean | undefined>(cloud ? undefined : false)
  useEffect(() => {
    const subscription = cloud?.auth.onAuthStateChange((_event, session) => {
      setRegistered(!!session && !session.user.is_anonymous)
    }).data.subscription
    return () => subscription?.unsubscribe()
  }, [])
  useEffect(() => {
    if (!registered || section !== 'puzzles' || challenge) return
    const id = sessionStorage.getItem(arenaReturnKey)
    sessionStorage.removeItem(arenaReturnKey)
    if (id === arenaCreateChallengePath) navigate(arenaCreateChallengePath, true)
    else if (arenaChallenges.some(entry => entry.id === id)) navigate(`/arena/${id}`, true)
  }, [registered, section, challenge])

  if (challenge) {
    if (canPlayArenaChallenge(challenge.id, registered)) {
      return <ArenaChallengePlay key={challenge.id} challenge={challenge} registered={registered} />
    }
    return <ArenaChallengeEntry key={challenge.id} challenge={challenge} checkingAccount={registered === undefined} />
  }

  return <ArenaHome section={section} registered={registered} />
}

class ArenaSceneBoundary extends Component<{ children: ReactNode; fallback: ReactNode }> {
  state = { failed: false }

  static getDerivedStateFromError() { return { failed: true } }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children
  }
}

function ArenaChallengeEntry({ challenge, checkingAccount }: { challenge: ArenaChallenge; checkingAccount: boolean }) {
  const theme = arenaPuzzleThemes[challenge.world]
  const { start, cells, size = GRID } = challenge.map
  const actor = useRef<Actor>({ ...start, action: 'idle', stamp: 0, duration: 0.01, cheer: false, scan: 0 })
  const [look] = useState(loadArenaLook)

  return <ProjectPage title={challenge.title} scene={{
    background: theme.sky,
    preview: <ArenaSceneBoundary fallback={<img src={arenaPreviews[challenge.world]} alt="" />}>
      <Scene theme={theme} cells={cells} actor={actor} look={look} start={start} size={size} />
    </ArenaSceneBoundary>,
  }}>
      <span className="card-eyebrow"><Lock size={15} /> {theme.name} · {challenge.concept}</span>
      <h1>{challenge.title}</h1>
      <p>{challenge.intro[0]}</p>
      {checkingAccount ? <p role="status">Checking your account…</p> : <>
        <p>Sign in to play this puzzle and unlock the rest of Play Arena.</p>
        <ArenaSignIn returnTo={challenge.id} />
      </>}
      <div className="project-actions">
        <a className="toy-btn small" href="/arena" onClick={event => { event.preventDefault(); navigate('/arena') }}>Back to Play Arena</a>
        <a className="toy-btn small" href={`/arena/${arenaChallenges[0].id}`}>Play {arenaChallenges[0].title}</a>
      </div>
  </ProjectPage>
}

function ArenaHome({ section, registered }: { section: keyof typeof arenaSections; registered?: boolean }) {
  const bests = new Map(arenaChallenges.map(entry => [entry.id, Number(localStorage.getItem(arenaBestKey(entry.id)))]))
  const completed = arenaChallenges.filter(entry => (bests.get(entry.id) ?? 0) > 0)
  const next = arenaChallenges.find(entry => canPlayArenaChallenge(entry.id, registered) && !completed.includes(entry))
  const starter = next ?? arenaChallenges[0]
  const puzzles = section === 'puzzles'
  const name = arenaSections[section].title
  useEffect(() => {
    if (puzzles && (location.hash === '#share' || location.pathname.startsWith('/arena/friends') || location.pathname.startsWith('/challenges'))) {
      document.getElementById('share')?.scrollIntoView()
    }
  }, [puzzles])

  return <div className="lp-app">
    <main className="reader pg-courses" aria-labelledby="arena-title">
      <div className="reader-bar">
        <a className="toy-btn small" href="/" onClick={event => { event.preventDefault(); navigate('/') }}><ArrowLeft size={15} /> Back to the island</a>
        <span className="reader-note pg-course-rank"><Trophy size={15} /> {completed.length} solved</span>
      </div>
      <div className={`arena-home arena-home-${section}`}>
        <header className="pg-course-cover">
          <div className="arena-cover-art" aria-hidden="true" />
          <div className="pg-course-cover-copy">
            <p className="pg-course-meta">{puzzles ? `${Object.keys(arenaPuzzleThemes).length} worlds · ${arenaChallenges.length} puzzles + 2 warm-ups` : name}</p>
            <h1 id="arena-title">{searchPages['/arena'].heading}</h1>
            <p className="pg-course-description">{puzzles
              ? searchPages['/arena'].intro
              : 'Choose a brief, build an island and submit it for feedback.'}</p>
            <div className="pg-course-cover-actions">
              {puzzles && <>
                <a className="toy-btn lime" href={`/arena/${starter.id}`}>{next && completed.length ? 'Continue' : completed.length ? 'Replay' : 'Play'} {starter.title} <ArrowRight size={16} /></a>
                <a className="toy-btn small" href="#share"><Users size={16} /> Play with friends</a>
                <label className="pg-course-progress"><span>{completed.length} / {arenaChallenges.length} world puzzles complete</span>
                  <progress value={completed.length} max={arenaChallenges.length} />
                </label>
              </>}
            </div>
          </div>
        </header>
        <nav className="arena-nav" aria-label="Play Arena">
          {Object.entries(arenaSections).map(([id, { title, path, icon: Icon }]) => (
            <a key={id} href={path} aria-current={section === id ? 'page' : undefined}
              className={'toy-btn small' + (section === id ? ' lime' : '')}
              onClick={event => {
                if (path === location.pathname && location.hash) return
                event.preventDefault()
                navigate(path)
              }}><Icon size={16} /> {title}</a>
          ))}
        </nav>
        {puzzles ? <ArenaPuzzles registered={registered} bests={bests} /> : <BuildChallenges />}
      </div>
    </main>
  </div>
}

function ArenaChallengePlay({ challenge, registered }: { challenge: ArenaChallenge; registered?: boolean }) {
  const index = arenaChallenges.findIndex(entry => entry.id === challenge.id)
  const next = index >= 0 ? arenaChallenges[index + 1] : undefined
  const canPlayNext = !!next && canPlayArenaChallenge(next.id, registered)
  const [wantsNext, setWantsNext] = useState(false)
  const dialog = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    if (!wantsNext || !next) return
    if (canPlayNext) navigate(`/arena/${next.id}`)
    else if (!dialog.current?.open) dialog.current?.showModal()
  }, [wantsNext, next, canPlayNext])

  return <>
    <Playground activity="arena" challenge={challenge} onNextChallenge={next ? () => {
      if (canPlayNext) navigate(`/arena/${next.id}`)
      else setWantsNext(true)
    } : undefined} />
    {wantsNext && next && <dialog ref={dialog} className="arena-sign-in-dialog" aria-labelledby="arena-next-title"
      aria-describedby="arena-next-info" onClose={() => setWantsNext(false)}>
      <h2 id="arena-next-title">{next.title}</h2>
      <p id="arena-next-info">Sign in to play the next challenge.</p>
      <div className="card-ctas">
        <button type="button" className="toy-btn small" autoFocus onClick={() => dialog.current?.close()}>Back to result</button>
        {registered === undefined ? <p role="status">Checking your account…</p> : <ArenaSignIn returnTo={next.id} />}
      </div>
    </dialog>}
  </>
}

function ArenaPuzzles({ registered, bests }: { registered?: boolean; bests: Map<string, number> }) {
  const worlds = [...new Set(arenaChallenges.map(entry => entry.world))]
  return <>
    {registered === false && <div className="arena-guest">
      <span className="pg-wide-copy">Play both warm-ups and the first two world puzzles as a guest. Sign in to unlock all {arenaChallenges.length} world puzzles.</span>
      <span className="pg-short-copy">4 puzzles free to try</span>
      <ArenaSignIn />
    </div>}
    <section className="arena-warmups" aria-labelledby="warmup-title">
      <h2 id="warmup-title">Warm-up puzzles</h2>
      <ul className="pg-lessons">
        {([1, 2] as const).map(version => {
          const { lesson } = bridgePuzzles[version]
          const path = version === 1 ? 'broken-bridge' : 'practice'
          return <li key={lesson.id}>
            <a className="pg-lesson-pill" aria-label={`Play ${lesson.title}`} href={`/arena/friends/${path}`}>
              <b>{version}</b>
              <span>{lesson.title}<small>{lesson.concept} · Max {lesson.limit} blocks</small></span>
              <ArrowRight size={16} />
            </a>
          </li>
        })}
      </ul>
    </section>
    <div className="arena-worlds">
      {worlds.map(world => {
        const theme = arenaPuzzleThemes[world]
        const puzzles = arenaChallenges.filter(entry => entry.world === world)
        return <section className="arena-world" key={world} aria-labelledby={`arena-world-${world}`} style={{ '--c': theme.accent } as CSSProperties}>
          <header className="arena-world-head">
            <div>
              <p className="card-eyebrow">{puzzles.length} {puzzles.length === 1 ? 'puzzle' : 'puzzles'}</p>
              <h2 id={`arena-world-${world}`}>{theme.name}</h2>
              <p className="card-body">{theme.tagline}</p>
            </div>
            <img className="arena-preview" src={arenaPreviews[world]} alt="" width={840} height={300} />
          </header>
          <ul className="pg-lessons">
            {puzzles.map((challenge, position) => {
              const locked = !canPlayArenaChallenge(challenge.id, registered)
              const best = bests.get(challenge.id) ?? 0
              const details = [challenge.advanced ? 'Advanced' : challenge.concept, challenge.limit && `Max ${challenge.limit} blocks`,
                best > 0 && `Best: ${best} blocks`].filter(Boolean).join(' · ')
              return <li key={challenge.id}>
                <a className={`pg-lesson-pill${best > 0 ? ' done' : ''}`} href={`/arena/${challenge.id}`}
                  aria-label={`${locked ? 'Sign in to play' : 'Play'} ${challenge.title}`}>
                  <b>{best > 0 ? <Check size={16} /> : position + 1}</b>
                  <span>{challenge.title}<small>{details}</small></span>
                  {locked ? <Lock size={15} /> : <ArrowRight size={16} />}
                </a>
              </li>
            })}
          </ul>
        </section>
      })}
    </div>
    <section className="arena-share" id="share" aria-labelledby="share-title">
      {registered ? <>
        <div className="arena-share-head">
          <div>
            <h2 id="share-title">Play with friends</h2>
            <p>Create a puzzle, share the link and replay a friend’s solution.</p>
          </div>
          <a className="toy-btn lime small" href={arenaCreateChallengePath}><Plus size={16} /> Create a challenge</a>
        </div>
        <FriendDashboard />
      </> : <div className="arena-friend-banner">
        <div>
          <h2 id="share-title">Play with friends</h2>
          <p className="pg-wide-copy">Got a puzzle link from a friend? Open it to play and send back your solution. You can play without an account.</p>
          <p className="pg-wide-copy">Build and playtest your own puzzle. Sign in when you’re ready to share it.</p>
          <p className="pg-short-copy">Play or build a puzzle as a guest. Sign in to share.</p>
          <a className="toy-btn lime small" href={arenaCreateChallengePath}><Plus size={16} /> Create a challenge</a>
        </div>
        <img src={friendCover} alt="" width={1800} height={600} loading="lazy" />
      </div>}
    </section>
    <a className="toy-btn small" href="/atelier/new"><Compass size={16} /> Build an island</a>
  </>
}

export function SharedProjectPage({ id, jam = false }: { id: string; jam?: boolean }) {
  const [project, setProject] = useState<SharedProject | null>(null)
  const [error, setError] = useState('')
  useEffect(() => {
    const request = new AbortController()
    const loadProject = jam ? getJamProject : getSharedProject
    loadProject(id, request.signal).then(setProject).catch((reason: unknown) => {
      if (!request.signal.aborted) setError(reason instanceof TypeError ? 'The project could not load. Check your connection.' : (reason as Error).message)
    })
    return () => request.abort()
  }, [id, jam])
  if (project?.version === 2) return <SharedIsland project={project} jam={jam} />
  if (project?.version === 1) return <Playground activity="shared" project={project} />
  return <ProjectPage title={jam ? 'Shared island' : 'Shared project'}>
    <p role={error ? 'alert' : 'status'}>{error || 'Opening project…'}</p>
    {jam && error && <a className="toy-btn small" href="/arena">Back to Play Arena</a>}
  </ProjectPage>
}

function SharedIsland({ project, jam }: { project: IslandSharedProject; jam: boolean }) {
  const [reset, setReset] = useState(0)
  const [error, setError] = useState('')
  const map = useMemo(() => playableIsland(project.title, project.map), [project])
  const remix = () => {
    try { navigate('/atelier/' + createIslandDraft(project.title.slice(0, 51) + ' (remix)', project.map).id) }
    catch { setError('This browser could not save the remix.') }
  }
  return <IslandPlay key={reset} map={map} project={{ look: characterLooks[project.map.player].look, controls: <>
    <a className={`toy-btn small${jam ? '' : ' icon'}`} href={jam ? '/arena' : '/showcase'} aria-label={jam ? 'Back to Play Arena' : 'Showcase Park'}
      onClick={(event) => { event.preventDefault(); navigate(jam ? '/arena' : '/showcase') }}><ArrowLeft size={16} />{jam && 'Play Arena'}</a>
    <button className="toy-btn small" type="button" onClick={remix}><Plus size={16} /> Remix island</button>
    <button className="toy-btn small icon" type="button" aria-label="Restart" onClick={() => setReset((count) => count + 1)}><RotateCcw size={16} /></button>
    {error && <p className="expedition-status" role="alert">{error}</p>}
  </> }} />
}
