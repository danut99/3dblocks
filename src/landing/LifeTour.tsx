import { useEffect, useRef } from 'react'
import { ArrowRight, Check, Sprout } from 'lucide-react'
import type { Point } from '../world/terrain'
import { GatePuzzle, type BlockFields } from './FirstGate'
import { lifeSteps } from './tutorial'

export type LifeTourState = {
  step: 'life'
  index: number
  applied: boolean
  position: Point & { heading: number }
  fields?: BlockFields
}

export default function LifeTour({ tour, practice, edit, snap, next }: {
  tour: LifeTourState
  practice: boolean
  edit: (fields: BlockFields) => void
  snap: (fields: BlockFields) => void
  next: () => void
}) {
  const step = lifeSteps[tour.index]
  const following = lifeSteps[tour.index + 1]
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => { heading.current?.focus({ preventScroll: true }) }, [tour.index, tour.applied])

  return <section className={'gate-guide tour-stop' + (tour.applied ? '' : ' gate-drag')} aria-labelledby="life-title">
    <div className="gate-speaker"><Sprout size={18} /> Pip · Island life</div>
    <h2 id="life-title" ref={heading} tabIndex={-1}>{step.title}</h2>
    {tour.applied ? <>
      <p className="live-result" role="status"><Check size={18} /> {practice ? 'Applied on the practice island' : 'Saved to your island'}</p>
      <button type="button" className="toy-btn lime" onClick={next}>
        {following ? 'Next · ' + following.title : practice ? 'Finish practice' : 'Explore my island'} <ArrowRight size={17} />
      </button>
    </> : <>
      <p>{step.prompt}</p>
      <GatePuzzle key={step.block} blockType={step.block} fields={tour.fields} onEdit={edit} onSnap={snap} />
    </>}
  </section>
}
