import { places } from '../world/places'
import type { PlaceId } from '../world/places'

export type CategoryId = 'learn' | 'community' | 'life'
export type TimeOfDay = 'day' | 'sunset' | 'night'
export type PlaceOptions = { text: string; color: string; count: number; flag: boolean }
export type IslandModel = {
  places: Partial<Record<PlaceId, { blockId: string; options: PlaceOptions }>>
  life: { friends: number; butterflies: boolean; time: TimeOfDay; used: boolean }
  loose: number
}

export const paints: Record<string, string> = {
  rainbow: '#f0703f', lime: '#8fd14f', coral: '#ff8a5b', sky: '#4f8ff0', sun: '#f2b632', lilac: '#a58bff',
}

export const emptyIsland = (): IslandModel => ({ places: {}, life: { friends: 0, butterflies: false, time: 'day', used: false }, loose: 0 })

export const goals = (model: IslandModel) => places.map((place) => ({
  id: place.id, label: place.title, done: !!model.places[place.id], category: place.group as CategoryId,
  hint: `Next stop: the ${place.title}. Snap its block from ${place.group === 'learn' ? 'Learn' : 'Community'} into the island.`,
}))
