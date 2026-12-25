export const businessRoomKinds = ['space-reception', 'space-styling', 'space-treatment', 'space-counter', 'space-display', 'space-lounge'] as const
export type BusinessRoomKind = typeof businessRoomKinds[number]

export function isBusinessRoom(kind: string): kind is BusinessRoomKind {
  return (businessRoomKinds as readonly string[]).includes(kind)
}

type Rect = { x: number; z: number; w: number; d: number }
const rect = (x: number, z: number, w: number, d: number): Rect => ({ x, z, w, d })
const walls = [rect(0, -2.47, 6, 0.24), rect(-2.88, -0.85, 0.24, 3.2), rect(2.25, -1.82, 0.57, 0.57)]
export const businessFurniture: Record<BusinessRoomKind, Rect[]> = {
  'space-reception': [...walls, rect(0, -0.58, 2.84, 0.96), rect(-1.85, 1.39, 1.6, 0.71)],
  'space-styling': [...walls, rect(-1.4, -0.26, 0.82, 0.83), rect(0.62, -0.26, 0.82, 0.83), rect(2.1, 1.43, 0.57, 0.57)],
  'space-treatment': [...walls, rect(-0.4, 0.02, 1.34, 2.69), rect(-1.69, -1.93, 1.42, 0.8)],
  'space-counter': [...walls, rect(0, -0.02, 3.65, 1.05)],
  'space-display': [...walls, rect(-1.28, -1.78, 1.57, 0.7), rect(0.8, -1.78, 1.57, 0.7), rect(0.4, 0.67, 2, 1.23)],
  'space-lounge': [...walls, rect(0, -1.48, 3.11, 0.9), rect(0, 0.46, 1.48, 0.75), rect(-2.06, 0.92, 0.57, 0.57)],
}
