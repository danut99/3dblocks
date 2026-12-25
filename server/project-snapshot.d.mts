import type { IslandSnapshot, ProjectSnapshot } from '../src/playground/projects'

export function snapshot(value: unknown): ((IslandSnapshot | ProjectSnapshot) & { listed: boolean }) | null
