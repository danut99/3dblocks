import { ArrowRight } from 'lucide-react'
import { bodyColors, faces, hats } from './Avatar'
import type { Look } from './Avatar'
import { sfx } from './sfx'

const hatLabels: Record<string, string> = { none: 'None', cap: 'Cap', beanie: 'Beanie', sprout: 'Sprout', crown: 'Crown', headphones: 'Phones' }

/** The "create your explorer" panel, shared by the island and the Playground. */
export default function AvatarCreator({ look, onChange, onDone, eyebrow = 'Before you set off', title = 'Create your explorer' }: {
  look: Look; onChange: (look: Look) => void; onDone: () => void; eyebrow?: string; title?: string
}) {
  const set = (patch: Partial<Look>) => { sfx.click(); onChange({ ...look, ...patch }) }
  return (
    <div className="avatar-panel" role="dialog" aria-label={title}>
      <p className="card-eyebrow">{eyebrow}</p>
      <h2>{title}</h2>
      <label className="avatar-name">Name
        <input value={look.name} maxLength={14} placeholder="Your name" onChange={(event) => onChange({ ...look, name: event.target.value })} />
      </label>
      <p className="avatar-label">Colour</p>
      <div className="avatar-swatches">
        {bodyColors.map((swatch) => (
          <button key={swatch} type="button" className={look.color === swatch ? 'on' : ''} style={{ background: swatch }} aria-label={`Colour ${swatch}`}
            onClick={() => set({ color: swatch })} />
        ))}
      </div>
      <p className="avatar-label">Hat</p>
      <div className="avatar-options">
        {hats.map((hat) => <button key={hat} type="button" className={look.hat === hat ? 'on' : ''} onClick={() => set({ hat })}>{hatLabels[hat]}</button>)}
      </div>
      <p className="avatar-label">Face</p>
      <div className="avatar-options">
        {faces.map((face) => <button key={face} type="button" className={look.face === face ? 'on' : ''} onClick={() => set({ face })}>{face[0].toUpperCase() + face.slice(1)}</button>)}
      </div>
      <button type="button" className="toy-btn yellow avatar-go" onClick={onDone}>Let’s go! <ArrowRight size={17} /></button>
    </div>
  )
}
