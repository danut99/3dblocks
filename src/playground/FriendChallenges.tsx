import { useEffect, useRef, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { cloud, signInWithGoogle } from '../cloud'
import { bridgePuzzles } from './bridgeChallenge'
import type { Program } from './interpreter'
import Playground from './Playground'
import './friendChallenges.css'

type Layout = { title: string; layout_version: 1 | 2 }
type Solve = { id: string; solver_name: string; solved_at: string }
type Challenge = { id: string; title: string; blokvale_challenge_solves: Solve[] }
const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i

function Page({ title, children }: { title: string; children: ReactNode }) {
  return <div className="lp-app"><main className="reader project-page">
    <nav className="reader-bar"><a className="toy-btn small" href="/">Back to the island</a></nav>
    <div className="project-content friend-challenges"><h1>{title}</h1>{children}</div>
  </main></div>
}

function Dashboard() {
  const [session, setSession] = useState<Session | null>()
  const [rows, setRows] = useState<{ owner: string; items: Challenge[] }>()
  const [title, setTitle] = useState('Skybridge Rescue')
  const [error, setError] = useState('')
  const [refresh, setRefresh] = useState(0)
  const [busy, setBusy] = useState(false)
  const pending = useRef(false)
  const owner = session?.user.is_anonymous ? undefined : session?.user.id
  useEffect(() => {
    const subscription = cloud?.auth.onAuthStateChange((_event, next) => setSession(next)).data.subscription
    return () => subscription?.unsubscribe()
  }, [])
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
    <p>Send a friend to the Stormlight Docks. When they fix the bridges, they can leave their name here.</p>
    <div className="project-actions">
      <a className="toy-btn small" href="/challenges/practice">Try the puzzle</a>
      {cloud && session !== undefined && !owner && <button className="toy-btn small lime" type="button"
        onClick={() => void signInWithGoogle('/challenges').catch(() => setError('Google sign-in is unavailable. Try again.'))}>Sign in with Google</button>}
    </div>
    {owner && <>
      <form className="friend-create" onSubmit={(event) => void create(event)}>
        <label>Challenge title <input value={title} required maxLength={60} onChange={(event) => setTitle(event.target.value)} /></label>
        <button className="toy-btn lime" type="submit" disabled={busy || !title.trim()}>Create share link</button>
      </form>
      <h2>Your challenges</h2>
      <button className="toy-btn small" onClick={() => { setError(''); setRefresh(current => current + 1) }}>Refresh results</button>
      <div className="friend-list">{rows?.owner === owner && rows.items.map(item => {
        const path = '/challenges/' + item.id
        const url = new URL(path, location.origin).href
        return <article className="friend-card" key={item.id}>
          <h3>{item.title}</h3>
          <label>Share link <input value={url} readOnly onFocus={(event) => event.target.select()} /></label>
          <div className="card-ctas">
            <button type="button" className="toy-btn small" onClick={async (event) => {
              const input = event.currentTarget.closest('article')?.querySelector('input')
              try { await navigator.clipboard.writeText(url) }
              catch { input?.focus(); input?.select() }
            }}>Copy link</button>
            <a className="toy-btn small" href={path}>Open challenge</a>
          </div>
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
      const { error } = await cloud.rpc('blokvale_submit_bridge_solve', {
        challenge_id: id, solve_id: submission, solver_name: name.trim(),
        commands: program.main.map(block => block.op === 'turn' ? 'turn-' + block.dir : block.op),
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
  const [layout, setLayout] = useState<Layout>()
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
        const { data } = await client.from('blokvale_challenge_solves').select('solver_name,blokvale_challenges(title,layout_version)')
          .eq('challenge_id', challengeId).eq('id', solveId).abortSignal(controller.signal).maybeSingle()
          .overrideTypes<{ solver_name: string; blokvale_challenges: Layout | null }, { merge: false }>()
        if (controller.signal.aborted) return
        const challenge = data?.blokvale_challenges
        if (challenge && data) setLayout({ ...challenge, title: data.solver_name + ' solved ' + challenge.title })
        else setError('Sign in with the creator account to replay this solution.')
      } else {
        const { data } = await client.rpc('blokvale_get_bridge_challenge', { challenge_id: challengeId }).abortSignal(controller.signal)
        if (controller.signal.aborted) return
        if (data && typeof data.title === 'string' && (data.layout_version === 1 || data.layout_version === 2)) setLayout(data)
        else setError('This challenge link is unavailable.')
      }
    })()
    return () => controller.abort()
  }, [challengeId, practice, solveId])
  if (!practice && !layout) return <Page title="Friend Challenge">
    <p role={error ? 'alert' : 'status'}>{error || 'Opening challenge...'}</p>
    <a href="/challenges">Friend Challenges</a>
  </Page>
  const puzzle = bridgePuzzles[layout?.layout_version ?? 2]
  return <Playground activity="arena" challenge={layout ? { ...puzzle.lesson, title: layout.title } : puzzle.lesson} friend={{
    replay: !!solveId, commands: solveId ? puzzle.solved : puzzle.starter,
    finish: practice || solveId ? undefined : program => <SendSolve id={challengeId} program={program} submission={submission} />,
  }} />
}

export default function FriendChallenges({ challengeId, solveId }: { challengeId?: string; solveId?: string }) {
  return challengeId ? <ChallengePlayer challengeId={challengeId} solveId={solveId} /> : <Dashboard />
}
