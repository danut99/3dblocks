import { useEffect, useRef, useState } from 'react'
import type { CSSProperties, FormEvent, ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { cloud } from '../cloud'
import { navigate } from '../router'
import { characterLooks } from '../expeditions/islandProject'
import ArenaSignIn, { arenaCreateChallengePath } from './ArenaSignIn'
import {
  bridgeProgramCommands, bridgePuzzles, canPlaceChallengeGuide, challengeCharacters, challengeGuideLimit, challengeInstructionLength,
  challengeMaps, challengeMessageLength, customBridgeLesson,
  customBridgeLimit, isBridgeBoard, isBridgeProgram, isChallengeWorld, readChallengeDetails,
} from './bridgeChallenge'
import type { BridgeCommand, ChallengeDetails, ChallengeGuide, ChallengeWorld } from './bridgeChallenge'
import type { Program } from './interpreter'
import Playground from './Playground'
import { arenaThemes, themes } from './themes'
import './friendChallenges.css'

type Layout = { title: string; layout_version: 1 | 2 }
  | { title: string; layout_version: 3; board: string[] }
  | { title: string; layout_version: 4; board: string[]; map_world: ChallengeWorld; details: ChallengeDetails }
type Solve = { id: string; solver_name: string; solved_at: string }
type Challenge = { id: string; title: string; blokvale_challenge_solves: Solve[] }
const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i

function Page({ title, children }: { title: string; children: ReactNode }) {
  return <div className="lp-app"><main className="reader project-page">
    <nav className="reader-bar"><a className="toy-btn small" href="/arena/friends">Back to Puzzles</a></nav>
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
  const path = '/arena/friends/' + id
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

export function FriendDashboard() {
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
  return <div className="friend-challenges">
    {owner && <>
      <details className="friend-card">
        <summary>Create your own copy of Skybridge Rescue</summary>
        <form className="friend-create" onSubmit={(event) => void create(event)}>
          <label>Challenge title <input value={title} required maxLength={60} onChange={(event) => setTitle(event.target.value)} /></label>
          <button className="toy-btn small" type="submit" disabled={busy || !title.trim()}>Create share link</button>
        </form>
      </details>
      <h2>Your challenges</h2>
      <button className="toy-btn small" onClick={() => { setError(''); setRefresh(current => current + 1) }}>Refresh results</button>
      <div className="friend-list">{rows?.owner === owner && rows.items.map(item => {
        const path = '/arena/friends/' + item.id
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
  </div>
}

const headings = ['^', '>', 'v', '<'] as const
const tiles = {
  '.': { name: 'Path', icon: '·', style: 'path' },
  '~': { name: 'Gap', icon: '≈', style: 'gap' },
  R: { name: 'Rock', icon: '◆', style: 'rock' },
  o: { name: 'Violet warp pad', icon: '◎', style: 'warp-violet' },
  u: { name: 'Teal warp pad', icon: '◎', style: 'warp-teal' },
  X: { name: 'Crystal', icon: '◇', style: 'crystal' },
  m: { name: 'Mirror /', icon: '/', style: 'mirror' },
  n: { name: 'Mirror \\', icon: '\\', style: 'mirror' },
  F: { name: 'Flag', icon: '⚑', style: 'flag' },
  '^': { name: 'Start facing north', icon: '↑', style: 'start' },
  '>': { name: 'Start facing east', icon: '→', style: 'start' },
  v: { name: 'Start facing south', icon: '↓', style: 'start' },
  '<': { name: 'Start facing west', icon: '←', style: 'start' },
}
type Tile = keyof typeof tiles
type BuilderTool = Tile | 'character'
const tools: { tile: BuilderTool; label: string }[] = [
  { tile: '.', label: 'Path' }, { tile: '~', label: 'Gap' }, { tile: 'R', label: 'Rock' },
  { tile: '^', label: 'Start' }, { tile: 'F', label: 'Flag' },
  { tile: 'o', label: 'Violet pad' }, { tile: 'u', label: 'Teal pad' }, { tile: 'X', label: 'Crystal' },
  { tile: 'm', label: 'Mirror /' }, { tile: 'n', label: 'Mirror \\' },
  { tile: 'character', label: 'Character' },
]
const speakers = challengeCharacters.map(id => ({ id, label: characterLooks[id].name }))
const mapThemes = { meadow: themes.meadow, ...arenaThemes }
const emptyProgram: BridgeCommand[] = []
const blockLimits = [6, 12, 24] as const
type BoardDesign = { board: string[]; guides: ChallengeGuide[] }
const handoffKey = 'blokvale.friend-challenge.handoff'

function readChallengeHandoff() {
  try {
    const saved = JSON.parse(sessionStorage.getItem(handoffKey) ?? 'null') as Record<string, unknown> | null
    if (!saved) return
    const { id, title, world, board, proof } = saved
    if (typeof id !== 'string' || !uuid.test(id) || typeof title !== 'string' || title.length > 60
      || !isChallengeWorld(world) || !isBridgeBoard(board, true) || !isBridgeProgram(proof)) return
    const details = readChallengeDetails(saved, board)
    if (details) return { id, title, world, board, proof, ...details }
  } catch { return }
}

function ChallengeBuilder({ owner, checkingAccount }: { owner?: string; checkingAccount: boolean }) {
  const [handoff] = useState(readChallengeHandoff)
  const [title, setTitle] = useState(handoff?.title ?? '')
  const [instructions, setInstructions] = useState(handoff?.instructions ?? '')
  const [limit, setLimit] = useState(String(handoff?.block_limit ?? customBridgeLimit))
  const [selectedGuide, setSelectedGuide] = useState<{ x: number; y: number }>()
  const [boardStatus, setBoardStatus] = useState('')
  const [world, setWorld] = useState<ChallengeWorld>(handoff?.world ?? 'meadow')
  const [designs, setDesigns] = useState<Partial<Record<ChallengeWorld, BoardDesign[]>>>(() => handoff
    ? { [handoff.world]: [{ board: handoff.board, guides: handoff.guides }] } : {})
  const [tool, setTool] = useState<BuilderTool>('~')
  const [proof, setProof] = useState<BridgeCommand[] | null>(handoff?.proof ?? null)
  const [testing, setTesting] = useState(false)
  const [published, setPublished] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [id, setId] = useState(() => handoff?.id ?? crypto.randomUUID())
  const pending = useRef(false)
  const history = designs[world] ?? []
  const template = challengeMaps[world].board
  const openBoard = template.map(row => row.replace(/[^\^>v<F]/g, '.'))
  const { board, guides } = history.at(-1) ?? { board: template, guides: [] }
  const mapTheme = mapThemes[world]
  const defaultTitle = `${mapTheme.name} Challenge`
  const challengeTitle = title.trim() || defaultTitle
  const heading = headings.find(direction => board.some(row => row.includes(direction))) ?? '>'
  const valid = isBridgeBoard(board, true)
  const activeGuide = guides.find(guide => guide.x === selectedGuide?.x && guide.y === selectedGuide.y)
  const validLimit = Number.isInteger(Number(limit)) && Number(limit) >= 1 && Number(limit) <= customBridgeLimit
  const issue = !valid ? 'Place one start and one flag. Use either zero or two pads of each warp color.'
    : !validLimit ? `Choose a block limit from 1 to ${customBridgeLimit}.`
    : guides.some(guide => !guide.message.trim()) ? 'Give every character a message before playtesting.' : ''
  const details: ChallengeDetails = {
    instructions: instructions.trim(), block_limit: Number(limit),
    guides: guides.map(guide => ({ ...guide, message: guide.message.trim() })),
  }

  const resetPlaytest = () => {
    setProof(null)
    setId(crypto.randomUUID())
    setError('')
  }

  const editBoard = (next: BoardDesign) => {
    setDesigns({ ...designs, [world]: [...history.slice(-39), next] })
    setBoardStatus('')
    resetPlaytest()
  }

  const matchesBoard = (next: string[]) => !guides.length && board.every((row, index) => row === next[index])

  const useBoard = (next: string[], message: string) => {
    editBoard({ board: next, guides: [] })
    setSelectedGuide(undefined)
    setBoardStatus(message)
  }

  const place = (x: number, y: number) => {
    setBoardStatus('')
    const guide = guides.find(entry => entry.x === x && entry.y === y)
    if (tool === 'character') {
      if (!canPlaceChallengeGuide(board[y][x])) {
        setBoardStatus('Choose a path, warp pad, or flag for this message.')
        return
      }
      if (!guide) {
        if (guides.length >= challengeGuideLimit) {
          setBoardStatus(`This map can hold up to ${challengeGuideLimit} characters.`)
          return
        }
        editBoard({ board, guides: [...guides, { x, y, character: 'guide', message: '' }] })
      }
      setSelectedGuide({ x, y })
      return
    }
    const tile = tool === '^' ? heading : tool
    if (board[y][x] === tile) return
    if (guide && !canPlaceChallengeGuide(tile)) {
      setSelectedGuide({ x, y })
      setBoardStatus('Remove the character before replacing this tile.')
      return
    }
    const updated = board.map((row, rowIndex) => [...row].map((cell, column) => {
      if (rowIndex === y && column === x) return tile
      if ((tool === '^' && /[\^>v<]/.test(cell)) || (tool === 'F' && cell === 'F')) return '.'
      return cell
    }).join(''))
    editBoard({ board: updated, guides })
  }

  const updateGuide = (next: ChallengeGuide | null) => {
    if (!activeGuide) return
    const updated = guides.map(guide => guide === activeGuide ? next : guide).filter(guide => guide !== null)
    editBoard({ board, guides: updated })
    if (!next) setSelectedGuide(undefined)
    setBoardStatus('')
  }

  const advance = async (event: FormEvent) => {
    event.preventDefault()
    if (issue || pending.current) return
    if (!proof) {
      setTesting(true)
      return
    }
    if (!cloud) {
      setError('Sharing is unavailable. Try again when you’re connected.')
      return
    }
    if (!owner) return
    pending.current = true
    setBusy(true)
    setError('')
    try {
      const { error } = await cloud.rpc('blokvale_create_custom_challenge', {
        expected_owner: owner, challenge_id: id, challenge_title: challengeTitle, challenge_board: board, proof, challenge_world: world,
        challenge_details: details,
      })
      if (error?.code === 'PGRST202') {
        setError('Custom challenge sharing is unavailable on this server. Your board is still open.')
        return
      }
      if (error?.code === '42501') {
        setError('Your account could not publish this challenge. Sign in again and retry.')
        return
      }
      if (error) throw error
      setPublished(true)
      try { sessionStorage.removeItem(handoffKey) } catch { /* The challenge is already published. */ }
    } catch { setError('Could not create the share link. Try again.') }
    finally { pending.current = false; setBusy(false) }
  }

  if (testing) return <Playground activity="arena" challenge={customBridgeLesson(board, challengeTitle, world, details)} friend={{
    replay: false, commands: proof ?? emptyProgram, backToBuilder: () => setTesting(false),
    details,
    finish: program => <button type="button" className="toy-btn small lime" onClick={() => {
      const commands = bridgeProgramCommands(program)
      if (!commands) return
      setProof(commands)
      setTesting(false)
    }}>Finish playtest</button>,
  }} />

  if (published) return <Page title="Challenge ready">
    <p>Anyone with this link can play {challengeTitle} and send you their solve.</p>
    <article className="friend-card"><ChallengeLink id={id} /></article>
  </Page>

  return <Page title="Create a challenge">
    <div className="friend-builder">
      <section className="friend-board-panel" aria-label="Build your board">
        <label className="friend-heading">Map <select value={world} disabled={busy} onChange={event => {
          const next = event.target.value
          if (!isChallengeWorld(next)) return
          setWorld(next)
          setSelectedGuide(undefined)
          setBoardStatus('')
          resetPlaytest()
        }}>{Object.entries(mapThemes).map(([id, theme]) => <option key={id} value={id}>{theme.name}</option>)}</select></label>
        <p>{tool === 'character'
          ? 'Choose a path, warp pad, or flag. Your character speaks when the explorer lands there.'
          : 'Pick a tool and click a square to edit the route.'}</p>
        <div className="friend-palette" role="group" aria-label="Board blocks">{tools.map(piece =>
          <button type="button" key={piece.tile} className={'toy-btn small' + (tool === piece.tile ? ' lime' : '')}
            aria-pressed={tool === piece.tile} disabled={busy} onClick={() => setTool(piece.tile)}>{piece.label}</button>
        )}</div>
        <label className="friend-heading">Start direction <select value={heading} disabled={busy || !board.some(row => row.includes(heading))}
          onChange={event => {
            const next = headings.find(direction => direction === event.target.value)
            if (next) editBoard({ board: board.map(row => row.replace(heading, next)), guides })
          }}>{headings.map(direction => <option key={direction} value={direction}>{tiles[direction].name}</option>)}</select></label>
        <div className="friend-board" style={{ '--board-ground': mapTheme.tiles[0], '--board-rim': mapTheme.rim } as CSSProperties}>{board.map((row, y) => [...row].map((value, x) => {
          const tile = tiles[value as Tile]
          const guide = guides.find(entry => entry.x === x && entry.y === y)
          const speaker = guide && speakers.find(entry => entry.id === guide.character)?.label
          return <button type="button" key={y * row.length + x} className={`friend-tile ${tile.style}${guide === activeGuide && guide ? ' selected' : ''}`} disabled={busy}
            aria-label={`Row ${y + 1}, column ${x + 1}: ${tile.name}${speaker ? ', ' + speaker : ''}`} onClick={() => place(x, y)}>
            {tile.icon}{guide && <span className="friend-tile-note" aria-hidden="true">●</span>}
          </button>
        }))}</div>
        <div className="friend-board-actions" role="group" aria-label="Board layout">
          <button type="button" className="toy-btn small" disabled={busy || matchesBoard(openBoard)}
            onClick={() => useBoard(openBoard, 'Open board ready. Add your own obstacles and characters.')}>Start with open board</button>
          <button type="button" className="toy-btn small" disabled={busy || matchesBoard(template)}
            onClick={() => useBoard(template, 'Map template restored.')}>Restore template</button>
          <button type="button" className="toy-btn small" disabled={busy || !history.length} onClick={() => {
            setDesigns({ ...designs, [world]: history.slice(0, -1) })
            setSelectedGuide(undefined)
            setBoardStatus('Last edit undone.')
            resetPlaytest()
          }}>Undo edit</button>
        </div>
        {boardStatus && <p className="friend-board-status" role="status">{boardStatus}</p>}
      </section>
      <section className="friend-card friend-builder-controls" aria-label="Challenge setup">
        <form className="friend-create" onSubmit={event => void advance(event)}>
          <label>Challenge title <input value={title} placeholder={defaultTitle} maxLength={60} disabled={busy} onChange={event => {
            setTitle(event.target.value)
            setId(crypto.randomUUID())
            setError('')
          }} /></label>
          <label>Challenge goal (optional) <textarea rows={2} maxLength={challengeInstructionLength} value={instructions} disabled={busy}
            placeholder="Find a route to the flag." onChange={event => {
              setInstructions(event.target.value)
              setId(crypto.randomUUID())
              setError('')
            }} />
            <small>{board.some(row => row.includes('X')) ? 'Players must light every crystal and finish on the flag.' : 'Players must finish on the flag.'}</small>
          </label>
          <label>Maximum coding blocks <input type="number" min={1} max={customBridgeLimit} required value={limit} disabled={busy}
            onChange={event => { setLimit(event.target.value); resetPlaytest() }} />
            <small>1–{customBridgeLimit}. Each block inside a loop counts once.</small>
          </label>
          <div className="friend-limit-presets" role="group" aria-label="Block limit presets">
            {[...blockLimits, customBridgeLimit].map(count => <button key={count} type="button" className="toy-btn small"
              disabled={busy} aria-pressed={Number(limit) === count} onClick={() => {
                if (Number(limit) === count) return
                setLimit(String(count))
                resetPlaytest()
              }}>{count} blocks</button>)}
          </div>
          {activeGuide && <fieldset className="friend-guide-editor" disabled={busy}>
            <legend>Character · Row {activeGuide.y + 1}, column {activeGuide.x + 1}</legend>
            <label>Character role <select value={activeGuide.character} onChange={event => {
              const speaker = speakers.find(entry => entry.id === event.target.value)
              if (speaker) updateGuide({ ...activeGuide, character: speaker.id })
            }}>{speakers.map(speaker => <option key={speaker.id} value={speaker.id}>{speaker.label}</option>)}</select></label>
            <label>Clue or story <textarea placeholder="The old mine hides a secret." rows={2} maxLength={challengeMessageLength} required value={activeGuide.message}
              onChange={event => updateGuide({ ...activeGuide, message: event.target.value })} /></label>
            <button type="button" className="toy-btn small" onClick={() => updateGuide(null)}>Remove character</button>
          </fieldset>}
          <div className="friend-publish">
            <p role="status" id="friend-publish-status">{issue || (proof
              ? checkingAccount ? 'Checking your account…' : cloud && !owner
                ? 'Playtest passed. Sign in with Google to create your share link.'
                : 'Playtest passed. Anyone with your link can play and send you their solve.'
              : 'Solve your challenge within the block limit to unlock the share link.')}</p>
            {proof && cloud && !owner && !checkingAccount && !issue
              ? <ArenaSignIn label="Create share link" returnTo={arenaCreateChallengePath} beforeSignIn={() => {
                sessionStorage.setItem(handoffKey, JSON.stringify({ id, title, world, board, proof, ...details }))
              }} />
              : <button type="submit" className="toy-btn small lime" aria-describedby="friend-publish-status"
                disabled={!!issue || busy || (!!proof && checkingAccount)}>{busy ? 'Creating link…' : proof ? 'Create share link' : 'Playtest to share'}</button>}
            {proof && <button type="button" className="toy-btn small" disabled={busy} onClick={() => setTesting(true)}>Playtest again</button>}
          </div>
          {error && <p role="alert">{error}</p>}
        </form>
      </section>
    </div>
  </Page>
}

function CreateChallenge() {
  const session = useChallengeSession()
  const owner = session && !session.user.is_anonymous ? session.user.id : undefined
  return <ChallengeBuilder owner={owner} checkingAccount={!!cloud && session === undefined} />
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
  return <form className="friend-create" onSubmit={(event) => void submit(event)}>
    {status !== 'Your solve was sent.' && <>
      <p>The person who shared this challenge will see the name you enter.</p>
      <label>Your name <input required maxLength={30} autoComplete="nickname" value={name} onChange={(event) => setName(event.target.value)} /></label>
      <button className="toy-btn small lime" type="submit" disabled={!name.trim() || status === 'Sending...'}>Send my solve</button>
    </>}
    {status && <p role="status">{status}</p>}
    <a className="toy-btn small" href={arenaCreateChallengePath}>Make one back</a>
  </form>
}

function ChallengePlayer({ challengeId, solveId }: { challengeId: string; solveId?: string }) {
  const practice = !solveId && (challengeId === 'practice' || challengeId === 'broken-bridge')
  const puzzle = bridgePuzzles[challengeId === 'broken-bridge' ? 1 : 2]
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
        const { data } = await client.from('blokvale_challenge_solves').select('solver_name,commands,blokvale_challenges(title,layout_version,board,map_world,instructions,block_limit,guides)')
          .eq('challenge_id', challengeId).eq('id', solveId).abortSignal(controller.signal).maybeSingle()
        if (controller.signal.aborted) return
        const layout = readLayout(data?.blokvale_challenges)
        const commands = layout && ('board' in layout ? data?.commands : bridgePuzzles[layout.layout_version].solved)
        if (layout && data && isBridgeProgram(commands)) {
          setGame({ layout: { ...layout, title: data.solver_name + ' solved ' + layout.title }, commands })
        }
        else setError('Sign in with the creator account to replay this solution.')
      } else {
        const { data } = await client.rpc('blokvale_get_bridge_challenge', { challenge_id: challengeId }).abortSignal(controller.signal)
        if (controller.signal.aborted) return
        const layout = readLayout(data)
        if (layout) setGame({ layout, commands: 'board' in layout ? emptyProgram : bridgePuzzles[layout.layout_version].starter })
        else setError('This challenge link is unavailable.')
      }
    })()
    return () => controller.abort()
  }, [challengeId, practice, solveId])
  if (!practice && !game) return <Page title="Friend Challenge">
    <p role={error ? 'alert' : 'status'}>{error || 'Opening challenge...'}</p>
  </Page>
  const layout = game?.layout
  const details = layout?.layout_version === 4 ? layout.details : undefined
  const lesson = !layout ? puzzle.lesson
    : 'board' in layout ? customBridgeLesson(layout.board, layout.title, layout.layout_version === 4 ? layout.map_world : undefined, details)
    : { ...bridgePuzzles[layout.layout_version].lesson, title: layout.title }
  return <Playground activity="arena" challenge={lesson}
    onNextChallenge={practice && challengeId === 'broken-bridge' ? () => navigate('/arena/friends/practice') : undefined}
    friend={{
      practice, challengeId: practice ? undefined : challengeId, replay: !!solveId, commands: game?.commands ?? puzzle.starter, details,
      finish: practice || solveId ? undefined : program => <SendSolve id={challengeId} program={program} submission={submission} />,
    }} />
}

function readLayout(data: unknown): Layout | undefined {
  if (!data || typeof data !== 'object' || !('title' in data) || typeof data.title !== 'string' || !('layout_version' in data)) return
  const { title, layout_version } = data
  if (layout_version === 1 || layout_version === 2) return { title, layout_version }
  if (layout_version === 3 && 'board' in data && isBridgeBoard(data.board)) return { title, layout_version, board: data.board }
  if (layout_version === 4 && 'board' in data && isBridgeBoard(data.board, true) && 'map_world' in data && isChallengeWorld(data.map_world)) {
    const details = readChallengeDetails(data, data.board)
    if (details) return { title, layout_version, board: data.board, map_world: data.map_world, details }
  }
}

export default function FriendChallenges({ challengeId, solveId }: { challengeId: string; solveId?: string }) {
  if (challengeId === 'create' && !solveId) return <CreateChallenge />
  return <ChallengePlayer challengeId={challengeId} solveId={solveId} />
}
