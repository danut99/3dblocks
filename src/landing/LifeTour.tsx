import { useEffect, useRef } from 'react'
import { ArrowRight, Check, Sprout } from 'lucide-react'
import { GatePuzzle } from './FirstGate'
import type { BlockFields } from './FirstGate'
import type { Point } from '../world/terrain'

export const lifeSteps = [
  { block: 'lf_butterflies', title: 'Release butterflies', prompt: 'Snap in the block and watch butterflies flutter over the island.' },
  { block: 'lf_friends', title: 'Invite friends', prompt: 'Choose how many friends to invite, then snap in the block to see them arrive.' },
  { block: 'lf_time', title: 'Change the time of day', prompt: 'Choose sunset, night or day in the block. Snap it in and watch the sky change.' },
] as const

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
