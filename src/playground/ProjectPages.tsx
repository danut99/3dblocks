import { lazy, useEffect, useMemo, useRef, useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import { ArrowLeft, ArrowRight, Compass, Copy, Flag, Flame, FolderOpen, Grid2X2, Plus, RotateCcw, Sprout, Trash2, Wind } from 'lucide-react'
import { navigate } from '../router'
import { cloud, signInWithGoogle } from '../cloud'
import { IslandPlay } from '../expeditions/Expedition'
import { characterLooks, islandTemplate, islandTemplates, isIslandTemplate, playableIsland } from '../expeditions/islandProject'
import type { IslandTemplateId } from '../expeditions/islandProject'
import IslandThumb from '../expeditions/IslandThumb'
import { expeditions } from '../expeditions/maps'
import Playground from './Playground'
import CloudProjects from './CloudProjects'
import IslandJam, { getJamProject } from './IslandJam'
import { arenaBestKey, arenaChallenges, guestArenaChallengeId } from './arena'
import type { ArenaChallenge } from './arena'
import { courses, GRID, key } from './levels'
import type { Cell, MapDef } from './levels'
import { createDraft, createIslandDraft, deleteDraft, duplicateDraft, getDrafts, getSharedProject, getShowcase } from './projects'
import type { IslandSharedProject, SharedProject, ShowcaseEntry } from './projects'
import { arenaThemes, themes } from './themes'
import '../expeditions/islandEditor.css'

const IslandEditor = lazy(() => import('../expeditions/IslandEditor'))

function ProjectPage({ title, children }: { title: string; children: ReactNode }) {
  useEffect(() => { document.title = `Blokvale — ${title}` }, [title])
  return (
    <div className="lp-app">
      <main className="reader project-page">
        <nav className="reader-bar"><a className="toy-btn small" href="/" onClick={(event) => { event.preventDefault(); navigate('/') }}><ArrowLeft size={15} /> Back to the island</a><Sprout size={24} /></nav>
        <div className="project-content">
          <h1>{title}</h1>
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

export function Atelier({ id }: { id?: string }) {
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
    if (isIslandTemplate(id) && !created.current) {
      created.current = true
      openNew(id, true)
    }
  }, [id])

  const draft = drafts.find((entry) => entry.id === id)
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
  if (id) return (
    <ProjectPage title="Atelier">
      <p role={error || !isIslandTemplate(id) ? 'alert' : 'status'}>{error || (isIslandTemplate(id) ? 'Opening a new island…' : 'This project is unavailable on this device.')}</p>
      <button className="toy-btn" type="button" onClick={() => navigate('/atelier', true)}><FolderOpen size={16} /> My Projects</button>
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
            ? `${entry.map.land.length} island${entry.map.land.length === 1 ? '' : 's'} · ${entry.map.objects.length} place${entry.map.objects.length === 1 ? '' : 's'}`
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

const mapMarks: Partial<Record<Cell, string>> = { portalA: '○', portalB: '⬡', crystal: '◆', flag: '⚑',
  switchA: '■', switchB: '⬢', gateA: '━', gateB: '━', mirrorSlash: '╱', mirrorBack: '╲' }

function ArenaMap({ map }: { map: MapDef }) {
  const size = map.size ?? GRID
  return (
    <div className="arena-map" aria-hidden="true" style={{ '--board-size': size } as CSSProperties}>
      {Array.from({ length: size * size }, (_, index) => {
        const x = index % size
        const y = Math.floor(index / size)
        const start = x === map.start.x && y === map.start.y
        const cell = map.cells[key(x, y)]
        return <span key={index} data-tile={start ? 'start' : cell ?? 'floor'}>{start ? ['↑', '→', '↓', '←'][map.start.heading] : cell && mapMarks[cell]}</span>
      })}
    </div>
  )
}

const arenaReturnKey = 'blokvale.arena.return'

export function Arena({ jam, challenge }: { jam: boolean; challenge?: ArenaChallenge }) {
  const [registered, setRegistered] = useState<boolean | undefined>(cloud ? undefined : false)
  useEffect(() => {
    const subscription = cloud?.auth.onAuthStateChange((_event, session) => {
      setRegistered(!!session && !session.user.is_anonymous)
    }).data.subscription
    return () => subscription?.unsubscribe()
  }, [])
  useEffect(() => {
    if (!registered || jam || challenge) return
    const id = sessionStorage.getItem(arenaReturnKey)
    sessionStorage.removeItem(arenaReturnKey)
    if (arenaChallenges.some(entry => entry.id === id)) navigate(`/arena/${id}`, true)
  }, [registered, jam, challenge])

  if (challenge) {
    if (registered || challenge.id === guestArenaChallengeId) {
      return <ArenaChallengePlay key={challenge.id} challenge={challenge} registered={registered} />
    }
    return <ProjectPage title={challenge.title}>
      {registered === undefined ? <p role="status">Checking your account…</p> : <>
        <p>Sign in to play this puzzle and unlock the rest of Quest Arena.</p>
        <ArenaSignIn key={challenge.id} challengeId={challenge.id} />
      </>}
      <div className="project-actions">
        <a className="toy-btn small" href="/arena" onClick={event => { event.preventDefault(); navigate('/arena') }}>Back to Quest Arena</a>
        <a className="toy-btn small" href={`/arena/${guestArenaChallengeId}`}>Play Cargo Crossing</a>
      </div>
    </ProjectPage>
  }

  return (
    <ProjectPage title="Quest Arena">
      <nav className="project-actions arena-nav" aria-label="Quest Arena">
        <a className={`toy-btn small${jam ? '' : ' lime'}`} href="/arena" aria-current={jam ? undefined : 'page'}
          onClick={(event) => { event.preventDefault(); navigate('/arena') }}><Grid2X2 size={16} /> Puzzles</a>
        <a className={`toy-btn small${jam ? ' lime' : ''}`} href="/arena/jam" aria-current={jam ? 'page' : undefined}
          onClick={(event) => { event.preventDefault(); navigate('/arena/jam') }}><Flag size={16} /> Island Jam</a>
      </nav>
      {jam ? <IslandJam /> : <ArenaPuzzles registered={registered === true} />}
    </ProjectPage>
  )
}

function ArenaChallengePlay({ challenge, registered }: { challenge: ArenaChallenge; registered?: boolean }) {
  const index = arenaChallenges.findIndex(entry => entry.id === challenge.id)
  const next = index >= 0 ? arenaChallenges[index + 1] : undefined
  const [wantsNext, setWantsNext] = useState(false)
  const dialog = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    if (!wantsNext || !next) return
    if (registered) navigate(`/arena/${next.id}`)
    else if (!dialog.current?.open) dialog.current?.showModal()
  }, [wantsNext, next, registered])

  return <>
    <Playground activity="arena" challenge={challenge} onNextChallenge={next ? () => {
      if (registered) navigate(`/arena/${next.id}`)
      else setWantsNext(true)
    } : undefined} />
    {wantsNext && next && <dialog ref={dialog} className="arena-sign-in-dialog" aria-labelledby="arena-next-title"
      aria-describedby="arena-next-info" onClose={() => setWantsNext(false)}>
      <h2 id="arena-next-title">{next.title}</h2>
      <p id="arena-next-info">Sign in to play the next challenge.</p>
      <div className="card-ctas">
        <button type="button" className="toy-btn small" autoFocus onClick={() => dialog.current?.close()}>Back to result</button>
        {registered === undefined ? <p role="status">Checking your account…</p> : <ArenaSignIn challengeId={next.id} />}
      </div>
    </dialog>}
  </>
}

function ArenaSignIn({ challengeId }: { challengeId?: string }) {
  const [status, setStatus] = useState<'idle' | 'pending' | 'error'>('idle')
  if (!cloud) return <p>Google sign-in is unavailable.</p>
  return <>
    <button className="toy-btn small lime" type="button" disabled={status === 'pending'} onClick={async () => {
      setStatus('pending')
      if (challengeId) sessionStorage.setItem(arenaReturnKey, challengeId)
      else sessionStorage.removeItem(arenaReturnKey)
      try { await signInWithGoogle('/arena') }
      catch {
        sessionStorage.removeItem(arenaReturnKey)
        setStatus('error')
      }
    }}>{status === 'pending' ? 'Opening Google…' : 'Sign in with Google'}</button>
    {status === 'error' && <p role="alert">Google sign-in is unavailable. Try again.</p>}
  </>
}

function ArenaPuzzles({ registered }: { registered: boolean }) {
  return (
    <>
      <p>Explore three worlds with their own tools and puzzles. When you’re ready, tackle an advanced map that combines several mechanics.</p>
      {!registered && <p>Try Cargo Crossing as a guest. Sign in to play the other eight puzzles.</p>}
      <div className="project-actions">
        {!registered && <ArenaSignIn />}
        <a className="toy-btn small" href="/atelier/new"
          onClick={(event) => { event.preventDefault(); navigate('/atelier/new') }}><Compass size={16} /> Build an island</a>
      </div>
      {Object.values(arenaThemes).map((theme) => (
        <section className="arena-world" key={theme.id} aria-labelledby={`arena-${theme.id}`}>
          <div className="arena-world-heading" style={{ background: theme.accent }}>
            <h2 id={`arena-${theme.id}`}>{theme.name}</h2>
            <p>{theme.tagline}</p>
          </div>
          <ul className="project-grid arena-grid">
            {arenaChallenges.filter(({ world }) => world === theme.id).map((challenge) => {
              const href = `/arena/${challenge.id}`
              const locked = !registered && challenge.id !== guestArenaChallengeId
              const best = Number(localStorage.getItem(arenaBestKey(challenge.id)))
              const details = [challenge.map.size && `${challenge.map.size}×${challenge.map.size} board`,
                challenge.variants && `${challenge.variants.length + 1} maps`, challenge.limit && `${challenge.limit} blocks max`,
                best > 0 && `Best: ${best} blocks`].filter(Boolean).join(' · ')
              return (
                <li className="project-card arena-card" key={challenge.id}>
                  <div className="project-preview arena-preview" style={{ background: theme.sky, color: theme.accent }}><ArenaMap map={challenge.map} /></div>
                  <div className="project-card-body">
                    <p className="card-eyebrow">{challenge.advanced ? 'Advanced · ' : ''}{challenge.concept}</p>
                    <h3>{challenge.title}</h3>
                    <p>{challenge.intro[0]}</p>
                    {details && <p className="arena-limit">{details}</p>}
                    <a className="toy-btn small" href={href} onClick={(event) => { event.preventDefault(); navigate(href) }}
                      style={{ background: theme.accent }} aria-label={`${locked ? 'Sign in to play' : 'Play'} ${challenge.title}`}>
                      {locked ? 'Sign in to play' : 'Play challenge'} <ArrowRight size={14} />
                    </a>
                  </div>
                </li>
              )
            })}
          </ul>
        </section>
      ))}
    </>
  )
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
  return <ProjectPage title={jam ? 'Island Jam' : 'Shared project'}>
    <p role={error ? 'alert' : 'status'}>{error || 'Opening project…'}</p>
    {jam && error && <a className="toy-btn small" href="/arena/jam">Back to Island Jam</a>}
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
    <a className={`toy-btn small${jam ? '' : ' icon'}`} href={jam ? '/arena/jam' : '/showcase'} aria-label={jam ? 'Back to Island Jam' : 'Showcase Park'}
      onClick={(event) => { event.preventDefault(); navigate(jam ? '/arena/jam' : '/showcase') }}><ArrowLeft size={16} />{jam && 'Island Jam'}</a>
    <button className="toy-btn small" type="button" onClick={remix}><Plus size={16} /> Remix island</button>
    <button className="toy-btn small icon" type="button" aria-label="Restart" onClick={() => setReset((count) => count + 1)}><RotateCcw size={16} /></button>
    {error && <p className="expedition-status" role="alert">{error}</p>}
  </> }} />
}
