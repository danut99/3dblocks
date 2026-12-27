import { lessons } from './levels'

export const lessonKey = 'sprout.pg.lesson'
export const starsKey = 'sprout.pg.stars'
export const guestLessonCount = 2

const ranks = ['Seedling', 'Sprout', 'Coder', 'Builder', 'Inventor', 'Wizard', 'Legend']
const guestLessons = lessons.slice(0, guestLessonCount)

export function loadStars(): Record<string, number> {
  try { return JSON.parse(localStorage.getItem(starsKey) ?? '{}') ?? {} } catch { return {} }
}

export function guestStars(stars: Record<string, number>) {
  const progress: Record<string, number> = {}
  for (const { id } of guestLessons) {
    if ([1, 2, 3].includes(stars[id])) progress[id] = stars[id]
  }
  return progress
}

export function requiresLessonAccount(id: string, registered: boolean) {
  return !registered && !guestLessons.some((lesson) => lesson.id === id)
}

export function isLessonUnlocked(id: string, stars: Record<string, number>, registered: boolean) {
  const index = lessons.findIndex((lesson) => lesson.id === id)
  return !requiresLessonAccount(id, registered) && (index === 0 || (index > 0 && (stars[lessons[index - 1].id] ?? 0) > 0))
}

export function courseRank(totalStars: number) {
  return ranks[Math.min(ranks.length - 1, Math.floor(totalStars / 8))]
}
