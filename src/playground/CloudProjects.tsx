import { useEffect, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { cloud, signInWithGoogle } from '../cloud'
import { navigate } from '../router'
import { getDrafts, restoreCloudDraft } from './projects'
import type { Draft, IslandDraft } from './projects'

type Saved = { id: string; title: string; updated_at: string }

export default function CloudProjects({ drafts }: { drafts: (Draft | IslandDraft)[] }) {
  const [session, setSession] = useState<Session | null>()
  const [saved, setSaved] = useState<Saved[]>([])
  const [selected, setSelected] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const owner = session?.user.is_anonymous ? undefined : session?.user.id

  useEffect(() => {
    const subscription = cloud?.auth.onAuthStateChange((_event, next) => setSession(next)).data.subscription
    return () => subscription?.unsubscribe()
  }, [])

  useEffect(() => {
    setSaved([])
    if (!cloud || !owner) return
    const controller = new AbortController()
    void cloud.from('blokvale_projects').select('id,title,updated_at').eq('owner_id', owner)
      .order('updated_at', { ascending: false }).abortSignal(controller.signal).then(({ data, error }) => {
        if (controller.signal.aborted) return
        if (error) setError('Cloud saves could not load. Your browser projects are still available.')
        else setSaved(data ?? [])
      })
    return () => controller.abort()
  }, [owner])

  const perform = async (action: () => Promise<void>, failure: string) => {
    setBusy(true)
    setError('')
    setMessage('')
    try { await action() }
    catch { setError(failure) }
    finally { setBusy(false) }
  }

  const save = async () => {
    const draft = getDrafts().find(({ id }) => id === selected)
    if (!cloud || !owner || !draft) return
    const title = draft.title.trim() || 'Untitled project'
    const row = { id: draft.id, title, updated_at: new Date().toISOString() }
    if (saved.some(({ id }) => id === draft.id) && !window.confirm(`Replace the cloud copy of ${title}?`)) return
    const { error } = await cloud.from('blokvale_projects').upsert({ ...row, owner_id: owner, draft }, { onConflict: 'owner_id,id' })
    if (error) throw error
    setSaved((list) => [row, ...list.filter(({ id }) => id !== row.id)])
    setMessage(`Saved ${title} to your account.`)
  }

  const open = async (id: string) => {
    if (!cloud || !owner) return
    const { data, error } = await cloud.from('blokvale_projects').select('draft').eq('owner_id', owner).eq('id', id).single()
    if (error) throw error
    const draft = restoreCloudDraft(data.draft)
    navigate(`/atelier/${draft.id}`)
  }

  const client = cloud
  if (!client || session === undefined) return null
  return (
    <section className="cloud-projects" aria-label="Cloud saves">
      {owner ? (
        <>
          <div className="project-actions">
            <label>Project to save <select value={selected} onChange={(event) => setSelected(event.target.value)}>
              <option value="">Choose a project</option>
              {drafts.map(({ id, title }) => <option key={id} value={id}>{title}</option>)}
            </select></label>
            <button type="button" className="toy-btn small lime" disabled={!selected || busy} onClick={() => void perform(save, 'Could not save your project to the cloud.')}>Save to my account</button>
            <button type="button" className="toy-btn small" disabled={busy} onClick={() => void perform(async () => {
              const { error } = await client.auth.signOut({ scope: 'local' })
              if (error) throw error
            }, 'Could not sign out.')}>Sign out</button>
          </div>
          {saved.length > 0 && <ul aria-label="Projects saved to your account">{saved.map(({ id, title }) => (
            <li key={id}><button type="button" className="toy-btn small" disabled={busy}
              onClick={() => void perform(() => open(id), 'Could not open this cloud project.')}>Open cloud copy of {title}</button></li>
          ))}</ul>}
        </>
      ) : <button type="button" className="toy-btn small" disabled={busy}
        onClick={() => void perform(() => signInWithGoogle('/atelier'), 'Google sign-in is unavailable. Try again later.')}>Sign in with Google</button>}
      {message && <p role="status">{message}</p>}
      {error && <p role="alert">{error}</p>}
    </section>
  )
}
