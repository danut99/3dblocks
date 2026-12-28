import { useEffect, useState } from 'react'
import { ArrowRight, FolderOpen, Sprout } from 'lucide-react'
import { navigate } from '../router'
import IslandThumb from '../expeditions/IslandThumb'
import { createIslandDraft, getDrafts } from '../playground/projects'
import { availableSpaceTemplateIds, legacySpaces, spaceTemplate, spaceTemplates } from './spaceTemplates'
import type { SpaceTemplate } from './spaceTemplates'
import './spaceStudio.css'

function latestSpaceDraft(drafts: ReturnType<typeof getDrafts>, id: SpaceTemplate) {
  return drafts.filter((draft) => draft.version === 2 && draft.space === id)
    .sort((a, b) => (b.updatedAt ?? 0) - (a.updatedAt ?? 0))[0]
}

export default function SpaceStudio() {
  const drafts = getDrafts()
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

  function open(id: SpaceTemplate) {
    const saved = latestSpaceDraft(getDrafts(), id)
    if (saved) {
      navigate('/atelier/' + saved.id)
    } else {
      start(id, !!legacy[id])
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
      <ul className="space-templates" aria-label="Space templates">
        {availableSpaceTemplateIds.map((id) => {
          const template = spaceTemplates[id]
          const previous = legacy[id]
          const saved = latestSpaceDraft(drafts, id)
          const canRestore = previous && !drafts.some((draft) => draft.version === 2 && draft.space === id && draft.importedSpace)
          const action = saved || previous ? 'Continue' : 'Create'
          return <li key={id} className="space-template-card">
            <button type="button" className="space-template-open" onClick={() => open(id)} aria-label={`${action} ${template.label}`}>
              <IslandThumb map={spaceTemplate(id)} />
              <div>
                <h2>{template.label}</h2>
                <p>{saved ? `Continue ${saved.title}` : previous ? `Continue ${previous.name || template.label}` : template.description}</p>
                {!saved && !previous && <p><strong>Create project</strong></p>}
              </div>
              <ArrowRight size={18} />
            </button>
            {(saved || previous) && <button type="button" className="space-secondary" onClick={() => start(id)}>Create fresh copy</button>}
            {saved && canRestore && <button type="button" className="space-secondary" onClick={() => start(id, true)}>Restore {previous.name || template.label}</button>}
          </li>
        })}
      </ul>
    </div>
  </main>
}
