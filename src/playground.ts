export const blocks = [
  { kind: 'robot', label: 'Robot', detail: 'A little explorer', color: 'mint' },
  { kind: 'apple', label: 'Apple', detail: 'A sweet little target', color: 'peach' },
  { kind: 'tree', label: 'Tree', detail: 'A leafy companion', color: 'lime' },
  { kind: 'rock', label: 'Rock', detail: 'A sturdy obstacle', color: 'lilac' },
  { kind: 'movement', label: 'Movement', detail: 'Let a robot explore', color: 'yellow' },
  { kind: 'vision', label: 'Vision', detail: 'Let a robot see', color: 'blue' },
] as const

export type Block = (typeof blocks)[number]
export type BlockKind = Block['kind']
export type ObjectKind = 'robot' | 'apple' | 'tree' | 'rock'
export type Ability = 'movement' | 'vision'
export type Point = { x: number; z: number }
export type PlaygroundObject = Point & {
  id: number
  kind: ObjectKind
  name: string
  movement: boolean
  walking: boolean
  vision: boolean
  speed: number
  range: number
  heading: number
}

export const bounds = { minX: -4.12, maxX: 4.12, minZ: -2.75, maxZ: 2.83 }
export const visionAngle = Math.PI / 3

export function isAbility(kind: BlockKind): kind is Ability {
  return kind === 'movement' || kind === 'vision'
}

export function isPlayable({ x, z }: Point) {
  return x >= bounds.minX && x <= bounds.maxX && z >= bounds.minZ && z <= bounds.maxZ
}

export function clampPoint({ x, z }: Point): Point {
  return {
    x: Math.max(bounds.minX, Math.min(bounds.maxX, x)),
    z: Math.max(bounds.minZ, Math.min(bounds.maxZ, z)),
  }
}
