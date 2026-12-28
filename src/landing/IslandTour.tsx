import { useEffect, useRef, useState } from 'react'
import type { RefObject } from 'react'
import { ArrowRight, BookOpen, Compass, Flag, Footprints, Puzzle, Sprout } from 'lucide-react'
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
  phase: 'walk' | 'arrive' | 'build' | 'built' | 'enter'
  position: Point & { heading: number }
  fields?: BlockFields
}

export function nextStop(model: IslandModel): Stop | undefined {
  for (const { id } of places) if (id !== 'gate' && !model.places[id]) return id
}

const tips: Record<Stop, [string, string, string?]> = {
  workshop: ['Let’s give our builders a colourful place to work.', 'Drag the Workshop block into the gap. Then we can paint the roof!'],
  lab: ['This is where you can make your own playable worlds.', 'Set the number of prototypes in the block, then snap it into the gap.', 'Open My Projects to build an island of your own, or keep going with Pip.'],
  arena: ['Let’s give our explorers a place to try coding challenges.', 'Choose a flag colour in the block, then snap it into the gap.', 'Browse challenges to try a coding puzzle, or keep building your island.'],
  school: ['Let’s build a meeting place for friends and coding clubs.', 'Use the checkbox to choose whether the bell swings, then snap in the block.', 'The checkbox on your Clubhouse block controls whether the bell swings.'],
  cafe: ['Our village could use a shady spot to sit and chat.', 'Choose the awning colour in the block, then snap it into the gap.', 'The awning uses the colour from your Café block.'],
  park: ['Let’s give everyone a place to discover new creations.', 'Use the checkbox to choose whether the fountain runs, then snap in the block.', 'The checkbox on your Park block turns the fountain on or off.'],
  portal: ['Snap in one block to open Coding Foundations. Your first challenge is to get your explorer to the flag.', 'Drag the Portal block into the gap to light up the arch.'],
}

export default function IslandTour({ tour, model, practice, flag, walk, advance, edit, snap, changePaint, next, activity, leave }: {
  tour: Tour; model: IslandModel; practice: boolean; flag: RefObject<HTMLButtonElement | null>; walk: () => void
  advance: (phase: Tour['phase']) => void; edit: (fields: BlockFields) => void; snap: (fields: BlockFields) => void
  changePaint: ChangeField; next: () => void; activity: (cta: Cta) => void; leave: () => void
}) {
  const { site, phase } = tour
  const place = placeById[site]
  const [intro, instruction, completeHint] = tips[site]
  const following = nextStop(model)
  const nextLabel = following ? 'Walk to ' + placeById[following].title : 'Bring the island to life'
  const heading = useRef<HTMLHeadingElement>(null)
  const [hint, setHint] = useState(false)
  const entering = phase === 'enter'
  const portal = site === 'portal'
  const walkHint = portal ? (entering ? 'Coding Foundations is just through the arch.' : 'Build the portal to unlock Coding Foundations.')
    : hint ? 'Click the yellow flag and I’ll show you the way.' : 'Follow the golden trail. Then build it with a block.'
  useEffect(() => {
    heading.current?.focus({ preventScroll: true })
    setHint(false)
    if (portal || phase !== 'walk') return
    const id = window.setTimeout(() => setHint(true), 12000)
    return () => window.clearTimeout(id)
  }, [site, phase, portal])

  const badge = <div className="gate-speaker"><Sprout size={18} /> Pip · Stop {places.indexOf(place) + 1} of {places.length}</div>
  if (phase === 'walk' || entering) return <>
    <section className="tour-mission" aria-labelledby="tour-title">
      {badge}
      <h2 id="tour-title" ref={heading} tabIndex={-1}>{entering ? 'Step into the Meadow' : 'Walk to ' + place.title}</h2>
      <p>{walkHint}</p>
      <div className="tour-progress" aria-hidden="true">{places.map(p => <i key={p.id} style={{ background: model.places[p.id] ? p.color : undefined }} />)}</div>
    </section>
    <button className={portal ? 'tour-flag tour-flag-labeled' : 'tour-flag'} ref={flag} type="button"
      onPointerDown={event => event.currentTarget.setPointerCapture(event.pointerId)} onClick={walk}
      aria-label={entering ? 'Walk through the portal' : 'Walk to ' + place.title}>
      <Flag size={portal ? 18 : 25} fill="currentColor" aria-hidden="true" />
      {portal && <>
        <span>{place.title}</span><span className="tour-flag-ahead" aria-hidden="true">{place.title} ahead</span>
      </>}
    </button>
    {portal ? (
      <div className="tour-controls portal-walk-controls">
        <button type="button" className="toy-btn yellow" onClick={walk}>
          <Footprints size={19} aria-hidden="true" /> {entering ? 'Walk through the portal' : 'Follow the golden trail'}
        </button>
        <span className="tour-keyboard">Or walk with <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> or the arrow keys</span>
      </div>
    ) : <div className="tour-controls">
      <Footprints size={20} />
      <span className="tour-keyboard"><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> or arrow keys to walk</span>
      <span>Choose the <button type="button" onClick={walk}><Flag size={15} fill="#f2b632" /> flag</button> to follow the trail</span>
    </div>}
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
      {portal ? (
        <div className="portal-choices">
          <p>Walk through the arch to try Coding Foundations now, or come back for lessons after the tour.</p>
          <button type="button" className="toy-btn lime" onClick={next}>
            {following ? 'Keep building' : nextLabel} <ArrowRight size={17} />
          </button>
          {following && <p className="portal-next">Next stop · <strong>{placeById[following].title}</strong>{following === 'workshop' && '. Build it and repaint its roof.'}</p>}
          <button type="button" className="toy-btn" onClick={() => advance('enter')}><BookOpen size={17} /> Try coding lessons</button>
        </div>
      ) : <>
        {completeHint && <p>{completeHint}</p>}
        <button type="button" className="toy-btn lime" onClick={next}>{nextLabel} <ArrowRight size={17} /></button>
      </>}
      <div className="tour-options">
        {place.ctas?.filter(cta => cta.action !== 'blocks' && cta.action !== 'meadow').map(cta =>
          <button type="button" key={cta.label} onClick={() => activity(cta)}>{cta.label}</button>)}
        {site === 'lab' && !practice && <button type="button" onClick={leave}><Compass size={15} /> Explore freely</button>}
      </div>
    </>}
  </section>
}
