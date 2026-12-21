import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { Link2 } from 'lucide-react'
import { shareProject } from './projects'
import type { IslandSnapshot, ProjectSnapshot } from './projects'

export default function ProjectShare({ snapshot, onClose }: { snapshot: () => ProjectSnapshot | IslandSnapshot; onClose: () => void }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [link, setLink] = useState('')
  const [copied, setCopied] = useState(false)
  const [published, setPublished] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const dialogRef = useRef<HTMLDialogElement>(null)
  useEffect(() => { dialogRef.current?.showModal() }, [])

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (busy) return
    const listed = (event.nativeEvent as SubmitEvent).submitter?.getAttribute('value') === 'public'
    setBusy(true)
    setError('')
    try {
      const { id } = await shareProject(snapshot(), listed)
      setLink(new URL(`/projects/${id}`, window.location.origin).href)
      setPublished(listed)
    } catch (reason) {
      setError(reason instanceof TypeError ? 'Sharing could not connect. Try again.' : (reason as Error).message)
    } finally { setBusy(false) }
  }

  const copy = async () => {
    try { await navigator.clipboard.writeText(link); setCopied(true) }
    catch { inputRef.current?.focus(); inputRef.current?.select() }
  }
  return (
    <dialog ref={dialogRef} className="project-share" aria-labelledby="share-title" onCancel={onClose}>
      <button type="button" className="card-close" aria-label="Close sharing" onClick={onClose}>×</button>
      <h2 id="share-title"><Link2 size={20} /> Share project</h2>
      {link ? (
        <>
          <p role="status">{published ? 'Published in Showcase Park.' : 'Anyone with the link can play this version.'}</p>
          <input ref={inputRef} aria-label="Project link" readOnly value={link} onFocus={(event) => event.target.select()} />
          <div className="card-ctas">
            <button type="button" className="toy-btn lime small" onClick={copy}>{copied ? 'Copied' : 'Copy link'}</button>
            <a className="toy-btn small" href={link} target="_blank" rel="noreferrer">Play shared version</a>
          </div>
        </>
      ) : (
        <form onSubmit={submit}>
          <p>Create a playable link, or make this version discoverable in Showcase Park.</p>
          <div className="card-ctas">
            <button className="toy-btn lime small" type="submit" value="link" disabled={busy}>Create link</button>
            <button className="toy-btn small" type="submit" value="public" disabled={busy}>Publish to Showcase</button>
          </div>
          {busy && <p role="status">Saving a playable copy…</p>}
        </form>
      )}
      {error && <p role="alert">{error}</p>}
    </dialog>
  )
}
