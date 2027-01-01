import { places } from '../world/places'
import type { IslandModel } from './islandModel'
import type { Stop } from './IslandTour'

export const guideKey = 'sprout.firstGate.v1'

export function nextStop(model: IslandModel): Stop | undefined {
  for (const { id } of places) if (id !== 'gate' && !model.places[id]) return id
}

export const lifeSteps = [
  { block: 'lf_butterflies', title: 'Release butterflies', prompt: 'Snap in the block and watch butterflies flutter over the island.' },
  { block: 'lf_friends', title: 'Invite friends', prompt: 'Choose how many friends to invite, then snap in the block to see them arrive.' },
  { block: 'lf_time', title: 'Change the time of day', prompt: 'Choose sunset, night or day in the block. Snap it in and watch the sky change.' },
] as const
