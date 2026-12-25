import { useEffect, useState } from 'react'
import { ArrowRight, FolderOpen, Sprout } from 'lucide-react'
import { navigate } from '../router'
import IslandThumb from '../expeditions/IslandThumb'
import { createIslandDraft, getDrafts } from '../playground/projects'
import { availableSpaceTemplateIds, legacySpaces, spaceTemplate, spaceTemplates } from './spaceTemplates'
import type { SpaceTemplate } from './spaceTemplates'
import './spaceStudio.css'

export default function SpaceStudio() {
  const [drafts] = useState(() => getDrafts().flatMap((draft) =>
    draft.version === 2 && availableSpaceTemplateIds.some((id) => id === draft.space) ? [draft] : []))
  const [legacy] = useState(legacySpaces)
  const [error, setError] = useState('')

  useEffect(() => { document.title = 'Blokvale — Space Studio' }, [])

  function start(id: SpaceTemplate, restore = false) {
    try {
      const source = restore ? legacy[id] : undefined
      const draft = createIslandDraft(source?.name.trim() || spaceTemplates[id].name, spaceTemplate(id, source),
        { space: id, importedSpace: !!source })
      navigate('/atelier/' + draft.id)
    } catch {
      setError('This browser could not save the new space.')
    }
  }

  return <main className="space-studio">
    <header className="space-header">
      <a href="/" className="space-home" onClick={(event) => {
        if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
        event.preventDefault()
        navigate('/')
      }}><span><Sprout size={19} /></span> Blokvale</a>
      <a className="space-projects" href="/atelier" onClick={(event) => {
        if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
        event.preventDefault()
        navigate('/atelier')
      }}><FolderOpen size={17} /> My Projects</a>
    </header>
    <div className="space-page">
      <h1>Space Studio</h1>
      <p className="space-lead">Shape the land, build with blocks and walk through your space.</p>
      {error && <p role="alert">{error}</p>}
      {drafts.length > 0 && <section className="space-drafts" aria-labelledby="space-drafts-title">
        <h2 id="space-drafts-title">Your spaces</h2>
        <ul>{drafts.map((draft) => <li key={draft.id}><a href={`/atelier/${draft.id}`} onClick={(event) => {
          if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
          event.preventDefault()
          navigate('/atelier/' + draft.id)
        }}>{draft.title} <ArrowRight size={16} /></a></li>)}</ul>
      </section>}
      <ul className="space-templates" aria-label="Space templates">
        {availableSpaceTemplateIds.map((id) => {
          const template = spaceTemplates[id]
          const previous = legacy[id]
          const canRestore = previous && !drafts.some((draft) => draft.space === id && draft.importedSpace)
          return <li key={id} className="space-template-card">
            <button type="button" className="space-template-create" onClick={() => start(id)} aria-label={`Create ${template.label}`}>
              <IslandThumb map={spaceTemplate(id)} />
              <div><h2>{template.label}</h2><p>{template.description}</p></div>
              <ArrowRight size={18} />
            </button>
            {canRestore && <button type="button" className="space-continue" onClick={() => start(id, true)}>Continue {previous.name || template.label}</button>}
          </li>
        })}
      </ul>
    </div>
  </main>
}
