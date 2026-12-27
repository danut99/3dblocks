import { useEffect, useRef, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { cloud, signInWithGoogle } from '../cloud'
import { bridgeProgramCommands, bridgePuzzles, customBridgeLesson, isBridgeBoard, isBridgeProgram } from './bridgeChallenge'
import type { BridgeCommand } from './bridgeChallenge'
import type { Program } from './interpreter'
import Playground from './Playground'
import './friendChallenges.css'

type Layout = { title: string; layout_version: 1 | 2 } | { title: string; layout_version: 3; board: string[] }
type Solve = { id: string; solver_name: string; solved_at: string }
type Challenge = { id: string; title: string; blokvale_challenge_solves: Solve[] }
const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i

function Page({ title, children }: { title: string; children: ReactNode }) {
  return <div className="lp-app"><main className="reader project-page">
    <nav className="reader-bar"><a className="toy-btn small" href="/">Back to the island</a></nav>
    <div className="project-content friend-challenges"><h1>{title}</h1>{children}</div>
  </main></div>
}

function useChallengeSession() {
  const [session, setSession] = useState<Session | null>()
  useEffect(() => {
    const subscription = cloud?.auth.onAuthStateChange((_event, next) => setSession(next)).data.subscription
    return () => subscription?.unsubscribe()
  }, [])
  return session
}

function ChallengeLink({ id }: { id: string }) {
  const [copied, setCopied] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const path = '/challenges/' + id
  const url = new URL(path, location.origin).href
  return <>
    <label>Share link <input ref={input} value={url} readOnly onFocus={(event) => event.target.select()} /></label>
    <div className="card-ctas">
      <button type="button" className="toy-btn small" onClick={async () => {
        try { await navigator.clipboard.writeText(url); setCopied(true) }
        catch { input.current?.focus(); input.current?.select() }
      }}>{copied ? 'Link copied' : 'Copy link'}</button>
      <a className="toy-btn small" href={path}>Open challenge</a>
    </div>
  </>
}

function Dashboard() {
  const session = useChallengeSession()
  const [rows, setRows] = useState<{ owner: string; items: Challenge[] }>()
  const [title, setTitle] = useState('Skybridge Rescue')
  const [error, setError] = useState('')
  const [refresh, setRefresh] = useState(0)
  const [busy, setBusy] = useState(false)
  const pending = useRef(false)
  const owner = session?.user.is_anonymous ? undefined : session?.user.id
  useEffect(() => {
    const client = cloud
    if (!client || !owner) return
    const controller = new AbortController()
    const load = async () => {
      const result = await client.from('blokvale_challenges').select('id,title,blokvale_challenge_solves(id,solver_name,solved_at)')
        .eq('owner_id', owner).order('created_at', { ascending: false }).abortSignal(controller.signal)
      if (controller.signal.aborted) return
      if (result.error) setError('Could not load challenges.')
      else setRows({ owner, items: result.data ?? [] })
    }
    void load()
    const timer = window.setInterval(() => { if (!document.hidden) void load() }, 30000)
    return () => { controller.abort(); window.clearInterval(timer) }
  }, [owner, refresh])
  const create = async (event: FormEvent) => {
    event.preventDefault()
    if (!cloud || !owner || pending.current || !title.trim()) return
    pending.current = true
    setBusy(true)
    setError('')
    try {
      const { error } = await cloud.from('blokvale_challenges').insert({ title: title.trim() })
      if (error) throw error
      setRefresh(current => current + 1)
    } catch { setError('Could not create the challenge. Try again.') }
    finally { pending.current = false; setBusy(false) }
  }
  return <Page title="Friend Challenges">
    <p>Build a puzzle for a friend and send them the link. When they solve it, you can replay their program here.</p>
    <div className="project-actions">
      {owner && <a className="toy-btn small lime" href="/challenges/create">Create a challenge</a>}
      <a className="toy-btn small" href="/challenges/practice">Try Skybridge Rescue</a>
      {cloud && session !== undefined && !owner && <button className="toy-btn small lime" type="button"
        onClick={() => void signInWithGoogle('/challenges').catch(() => setError('Google sign-in is unavailable. Try again.'))}>Sign in with Google</button>}
    </div>
    {owner && <>
      <details>
        <summary>Share the Skybridge Rescue puzzle</summary>
        <form className="friend-create" onSubmit={(event) => void create(event)}>
          <label>Challenge title <input value={title} required maxLength={60} onChange={(event) => setTitle(event.target.value)} /></label>
          <button className="toy-btn small" type="submit" disabled={busy || !title.trim()}>Create share link</button>
        </form>
      </details>
      <h2>Your challenges</h2>
      <button className="toy-btn small" onClick={() => { setError(''); setRefresh(current => current + 1) }}>Refresh results</button>
      <div className="friend-list">{rows?.owner === owner && rows.items.map(item => {
        const path = '/challenges/' + item.id
        return <article className="friend-card" key={item.id}>
          <h3>{item.title}</h3>
          <ChallengeLink id={item.id} />
          {item.blokvale_challenge_solves.length ? <ul>
            {[...item.blokvale_challenge_solves].sort((a,b) => b.solved_at.localeCompare(a.solved_at)).map(solve =>
              <li key={solve.id}>{solve.solver_name} solved it <a href={path + '/solutions/' + solve.id}>Replay solution</a></li>)}
          </ul> : <p>No solves yet.</p>}
        </article>
      })}</div>
    </>}
    {error && <p role="alert">{error}</p>}
  </Page>
}

const headings = ['^', '>', 'v', '<'] as const
const tiles = {
  '.': { name: 'Path', icon: '·', style: 'path' },
  '~': { name: 'Gap', icon: '≈', style: 'gap' },
  R: { name: 'Rock', icon: '◆', style: 'rock' },
  F: { name: 'Flag', icon: '⚑', style: 'flag' },
  '^': { name: 'Start facing north', icon: '↑', style: 'start' },
  '>': { name: 'Start facing east', icon: '→', style: 'start' },
  v: { name: 'Start facing south', icon: '↓', style: 'start' },
  '<': { name: 'Start facing west', icon: '←', style: 'start' },
}
type Tile = keyof typeof tiles
const tools: { tile: Tile; label: string }[] = [
  { tile: '.', label: 'Path' }, { tile: '~', label: 'Gap' }, { tile: 'R', label: 'Rock' },
  { tile: '^', label: 'Start' }, { tile: 'F', label: 'Flag' },
]
const startingBoard = ['.......', '.......', '.......', '.>...F.', '.......', '.......', '.......']
const emptyProgram: BridgeCommand[] = []

function ChallengeBuilder({ owner }: { owner: string }) {
  const [title, setTitle] = useState('')
  const [board, setBoard] = useState(startingBoard)
  const [tool, setTool] = useState<Tile>('~')
  const [heading, setHeading] = useState<(typeof headings)[number]>('>')
  const [proof, setProof] = useState<BridgeCommand[] | null>(null)
  const [testing, setTesting] = useState(false)
  const [published, setPublished] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [id, setId] = useState(() => crypto.randomUUID())
  const pending = useRef(false)
  const valid = isBridgeBoard(board)

  const place = (x: number, y: number) => {
    const tile = tool === '^' ? heading : tool
    if (board[y][x] === tile) return
    setBoard(board.map((row, rowIndex) => [...row].map((cell, column) => {
      if (rowIndex === y && column === x) return tile
      if ((tool === '^' && /[\^>v<]/.test(cell)) || (tool === 'F' && cell === 'F')) return '.'
      return cell
    }).join('')))
    setProof(null)
    setId(crypto.randomUUID())
    setError('')
  }

  const publish = async () => {
    if (!cloud || !proof || pending.current || !title.trim()) return
    pending.current = true
    setBusy(true)
    setError('')
    try {
      const { error } = await cloud.rpc('blokvale_create_custom_challenge', {
        expected_owner: owner, challenge_id: id, challenge_title: title.trim(), challenge_board: board, proof,
      })
      if (error) throw error
      setPublished(true)
    } catch { setError('Could not create the share link. Try again.') }
    finally { pending.current = false; setBusy(false) }
  }

  if (testing) return <Playground activity="arena" challenge={customBridgeLesson(board, title.trim() || 'Untitled challenge')} friend={{
    replay: false, commands: proof ?? emptyProgram, backToBuilder: () => setTesting(false),
    finish: program => <button type="button" className="toy-btn small lime" onClick={() => {
      const commands = bridgeProgramCommands(program)
      if (!commands) return
      setProof(commands)
      setTesting(false)
    }}>Finish playtest</button>,
  }} />

  if (published) return <Page title="Challenge ready">
    <p>Anyone with this link can play {title.trim()} and send you their solve.</p>
    <article className="friend-card"><ChallengeLink id={id} /></article>
    <div className="project-actions"><a className="toy-btn small" href="/challenges">Back to Friend Challenges</a></div>
  </Page>

  return <Page title="Create a challenge">
    <div className="project-actions"><a className="toy-btn small" href="/challenges">Back to Friend Challenges</a></div>
    <div className="friend-builder">
      <section className="friend-board-panel" aria-label="Build your board">
        <p>Pick a block, then place it on the board.</p>
        <div className="friend-palette" role="group" aria-label="Board blocks">{tools.map(piece =>
          <button type="button" key={piece.tile} className={'toy-btn small' + (tool === piece.tile ? ' lime' : '')}
            aria-pressed={tool === piece.tile} disabled={busy} onClick={() => setTool(piece.tile)}>{piece.label}</button>
        )}</div>
        {tool === '^' && <label className="friend-heading">Start direction <select value={heading} disabled={busy}
          onChange={event => {
            const next = headings.find(direction => direction === event.target.value)
            if (next) setHeading(next)
          }}>{headings.map(direction => <option key={direction} value={direction}>{tiles[direction].name}</option>)}</select></label>}
        <div className="friend-board">{board.map((row, y) => [...row].map((value, x) => {
          const tile = tiles[value as Tile]
          return <button type="button" key={y * row.length + x} className={'friend-tile ' + tile.style} disabled={busy}
            aria-label={`Row ${y + 1}, column ${x + 1}: ${tile.name}`} onClick={() => place(x, y)}>{tile.icon}</button>
        }))}</div>
      </section>
      <section className="friend-card friend-builder-controls" aria-label="Playtest and share">
        <form className="friend-create" onSubmit={event => { event.preventDefault(); void publish() }}>
          <label>Challenge title <input value={title} required maxLength={60} disabled={busy} onChange={event => {
            setTitle(event.target.value)
            setId(crypto.randomUUID())
          }} /></label>
          <p role="status">{!valid ? 'Place a start and a flag to playtest.' : proof
            ? 'Playtest passed. Your challenge is ready to share.' : 'Playtest with coding blocks and reach the flag to unlock sharing.'}</p>
          <button type="button" className="toy-btn small" disabled={!valid || busy} onClick={() => setTesting(true)}>{proof ? 'Playtest again' : 'Playtest'}</button>
          <p>Anyone with the link can play and send you their solve.</p>
          <button type="submit" className="toy-btn small lime" disabled={!proof || !title.trim() || busy}>{busy ? 'Creating link…' : 'Create share link'}</button>
          {error && <p role="alert">{error}</p>}
        </form>
      </section>
    </div>
  </Page>
}

function CreateChallenge() {
  const session = useChallengeSession()
  if (session && !session.user.is_anonymous) return <ChallengeBuilder key={session.user.id} owner={session.user.id} />
  return <Page title="Create a challenge">
    <p>{cloud && session === undefined ? 'Checking your account…' : 'Sign in from Friend Challenges to create a challenge.'}</p>
    <a className="toy-btn small" href="/challenges">Back to Friend Challenges</a>
  </Page>
}

function SendSolve({ id, program, submission }: { id: string; program: Program; submission: string }) {
  const [name, setName] = useState('')
  const [status, setStatus] = useState('')
  const pending = useRef(false)
  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (!cloud || pending.current || !name.trim()) return
    pending.current = true
    setStatus('Sending...')
    try {
      const commands = bridgeProgramCommands(program)
      if (!commands) throw new Error('Invalid challenge program')
      const { error } = await cloud.rpc('blokvale_submit_bridge_solve', {
        challenge_id: id, solve_id: submission, solver_name: name.trim(),
        commands,
      })
      if (error) throw error
      setStatus('Your solve was sent.')
    } catch { setStatus('Could not send your solve. Try again.') }
    finally { pending.current = false }
  }
  return status === 'Your solve was sent.' ? <p role="status">{status}</p> :
    <form className="friend-create" onSubmit={(event) => void submit(event)}>
      <p>The person who shared this challenge will see the name you enter.</p>
      <label>Your name <input required maxLength={30} autoComplete="nickname" value={name} onChange={(event) => setName(event.target.value)} /></label>
      <button className="toy-btn small lime" type="submit" disabled={!name.trim() || status === 'Sending...'}>Send my solve</button>
      {status && <p role="status">{status}</p>}
    </form>
}

function ChallengePlayer({ challengeId, solveId }: { challengeId: string; solveId?: string }) {
  const practice = challengeId === 'practice' && !solveId
  const [game, setGame] = useState<{ layout: Layout; commands: BridgeCommand[] }>()
  const [error, setError] = useState('')
  const [submission] = useState(() => crypto.randomUUID())
  useEffect(() => {
    if (practice) return
    const client = cloud
    if (!client || !uuid.test(challengeId) || (solveId && !uuid.test(solveId))) {
      setError('This challenge link is unavailable.')
      return
    }
    const controller = new AbortController()
    void (async () => {
      if (solveId) {
        const { data } = await client.from('blokvale_challenge_solves').select('solver_name,commands,blokvale_challenges(title,layout_version,board)')
          .eq('challenge_id', challengeId).eq('id', solveId).abortSignal(controller.signal).maybeSingle()
        if (controller.signal.aborted) return
        const layout = readLayout(data?.blokvale_challenges)
        const commands = layout?.layout_version === 3 ? data?.commands : layout && bridgePuzzles[layout.layout_version].solved
        if (layout && data && isBridgeProgram(commands)) {
          setGame({ layout: { ...layout, title: data.solver_name + ' solved ' + layout.title }, commands })
        }
        else setError('Sign in with the creator account to replay this solution.')
      } else {
        const { data } = await client.rpc('blokvale_get_bridge_challenge', { challenge_id: challengeId }).abortSignal(controller.signal)
        if (controller.signal.aborted) return
        const layout = readLayout(data)
        if (layout) setGame({ layout, commands: layout.layout_version === 3 ? emptyProgram : bridgePuzzles[layout.layout_version].starter })
        else setError('This challenge link is unavailable.')
      }
    })()
    return () => controller.abort()
  }, [challengeId, practice, solveId])
  if (!practice && !game) return <Page title="Friend Challenge">
    <p role={error ? 'alert' : 'status'}>{error || 'Opening challenge...'}</p>
    <a href="/challenges">Friend Challenges</a>
  </Page>
  const layout = game?.layout
  const lesson = !layout ? bridgePuzzles[2].lesson
    : layout.layout_version === 3 ? customBridgeLesson(layout.board, layout.title)
    : { ...bridgePuzzles[layout.layout_version].lesson, title: layout.title }
  return <Playground activity="arena" challenge={lesson} friend={{
    replay: !!solveId, commands: game?.commands ?? bridgePuzzles[2].starter,
    finish: practice || solveId ? undefined : program => <SendSolve id={challengeId} program={program} submission={submission} />,
  }} />
}

function readLayout(data: unknown): Layout | undefined {
  if (!data || typeof data !== 'object' || !('title' in data) || typeof data.title !== 'string' || !('layout_version' in data)) return
  const { title, layout_version } = data
  if (layout_version === 1 || layout_version === 2) return { title, layout_version }
  if (layout_version === 3 && 'board' in data && isBridgeBoard(data.board)) return { title, layout_version, board: data.board }
}

export default function FriendChallenges({ challengeId, solveId }: { challengeId?: string; solveId?: string }) {
  if (challengeId === 'create' && !solveId) return <CreateChallenge />
  return challengeId ? <ChallengePlayer challengeId={challengeId} solveId={solveId} /> : <Dashboard />
}
