import { useEffect, useRef, useState } from 'react'
import type { RefObject } from 'react'
import { ArrowRight, Check, Compass, Flag, Footprints, Puzzle, Sprout } from 'lucide-react'
import { placeById, places } from '../world/places'
import type { Cta, PlaceId } from '../world/places'
import type { Point } from '../world/terrain'
import type { IslandModel } from './blocks'
import { GatePuzzle } from './FirstGate'
import type { BlockFields } from './FirstGate'
import LiveBlock from './LiveBlock'
import type { ChangeField } from './LiveBlock'
import './islandTour.css'

export type Stop = Exclude<PlaceId, 'gate'>
export type Tour = {
  step: 'tour'
  site: Stop
  phase: 'walk' | 'arrive' | 'build' | 'reveal' | 'built' | 'enter'
  position: Point & { heading: number }
  fields?: BlockFields
}

export function nextStop(model: IslandModel): Stop | undefined {
  for (const { id } of places) if (id !== 'gate' && !model.places[id]) return id
}

const tips: Record<Stop, [string, string]> = {
  workshop: ['Let’s give our builders a colourful place to work.', 'Drag the Workshop block into the gap. Then we can paint the roof!'],
  lab: ['This is where you can make your own playable worlds.', 'Snap in the Atelier block to bring out the little robots.'],
  arena: ['Let’s give our explorers a place to try coding challenges.', 'Drag the Arena block into the gap to raise the flags.'],
  school: ['Let’s build a meeting place for friends and coding clubs.', 'Snap in the block and look for the bell on the roof.'],
  cafe: ['Our village could use a shady spot to sit and chat.', 'Drag the Café block into the gap to set up the tables.'],
  park: ['Let’s give everyone a place to discover new creations.', 'Snap in the Park block to build a fountain and a tiny gallery.'],
  portal: ['The Meadow Portal leads to coding lessons in the Meadow.', 'Drag the Portal block into the gap to light up the arch.'],
}

export default function IslandTour({ tour, model, flag, walk, advance, edit, snap, changePaint, next, activity, leave }: {
  tour: Tour; model: IslandModel; flag: RefObject<HTMLButtonElement | null>; walk: () => void
  advance: (phase: Tour['phase']) => void; edit: (fields: BlockFields) => void; snap: (fields: BlockFields) => void
  changePaint: ChangeField; next: () => void; activity: (cta: Cta) => void; leave: () => void
}) {
  const { site, phase } = tour
  const place = placeById[site]
  const [intro, instruction] = tips[site]
  const following = nextStop(model)
  const heading = useRef<HTMLHeadingElement>(null)
  const [hint, setHint] = useState(false)
  const entering = phase === 'enter'
  useEffect(() => {
    heading.current?.focus({ preventScroll: true })
    setHint(false)
    if (phase !== 'walk') return
    const id = window.setTimeout(() => setHint(true), 12000)
    return () => window.clearTimeout(id)
  }, [site, phase])

  if (phase === 'reveal') return <div className="gate-built" role="status"><Check /> {place.title} built!</div>
  const badge = <div className="gate-speaker"><Sprout size={18} /> Pip · Stop {places.indexOf(place) + 1} of {places.length}</div>
  if (phase === 'walk' || entering) return <>
    <section className="tour-mission" aria-labelledby="tour-title">
      {badge}
      <h2 id="tour-title" ref={heading} tabIndex={-1}>{entering ? 'Step into the Meadow' : 'Walk to ' + place.title}</h2>
      <p>{entering ? 'Walk through the portal to start coding lessons in the Meadow.' : hint ? 'Click the yellow flag and I’ll show you the way.' : 'Follow the golden trail. Then build it with a block.'}</p>
      <div className="tour-progress" aria-hidden="true">{places.map(p => <i key={p.id} style={{ background: model.places[p.id] ? p.color : undefined }} />)}</div>
    </section>
    <button className="tour-flag" ref={flag} type="button" onPointerDown={event => event.currentTarget.setPointerCapture(event.pointerId)} onClick={walk} aria-label={entering ? 'Walk through the portal' : 'Walk to ' + place.title}>
      <Flag size={25} fill="currentColor" />
    </button>
    <div className="tour-controls">
      <Footprints size={20} />
      <span><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> or arrow keys to walk</span>
      <span>Click the ground or the <button type="button" onClick={walk}><Flag size={15} fill="#f2b632" /> flag</button></span>
    </div>
  </>
  return <section className={'gate-guide tour-stop' + (phase === 'build' ? ' gate-drag' : '')} aria-labelledby="tour-title">
    {badge}
    <h2 id="tour-title" tabIndex={-1} ref={heading}>{place.title}{phase === 'built' ? ' built!' : ''}</h2>
    {phase === 'arrive' && <>
      <p>{intro}</p>
      <button type="button" className="toy-btn yellow" onClick={() => advance('build')}><Puzzle size={18} /> Build {place.title}</button>
    </>}
    {phase === 'build' && <>
      <p>{instruction}</p>
      <GatePuzzle place={site} fields={tour.fields} onEdit={edit} onSnap={snap} />
    </>}
    {phase === 'built' && <>
      {site === 'workshop' && <LiveBlock options={model.places.workshop!.options} change={changePaint} />}
      {!following && <p>All eight places are built. Let’s bring the island to life!</p>}
      <button type="button" className="toy-btn lime" onClick={next}>
        {following ? 'Next · ' + placeById[following].title : 'Bring the island to life'} <ArrowRight size={17} />
      </button>
      <div className="tour-options">
        {site === 'portal' && <button type="button" onClick={() => advance('enter')}>Walk through for coding lessons <ArrowRight size={15} /></button>}
        {place.ctas?.filter(cta => cta.action !== 'blocks' && cta.action !== 'meadow').map(cta =>
          <button type="button" key={cta.label} onClick={() => activity(cta)}>{cta.label}</button>)}
        {site === 'lab' && <button type="button" onClick={leave}><Compass size={15} /> Explore freely</button>}
      </div>
    </>}
  </section>
}
