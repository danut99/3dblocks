import { lessons } from './levels'

export const lessonKey = 'sprout.pg.lesson'
export const starsKey = 'sprout.pg.stars'

const ranks = ['Seedling', 'Sprout', 'Coder', 'Builder', 'Inventor', 'Wizard', 'Legend']

export function loadStars(): Record<string, number> {
  try { return JSON.parse(localStorage.getItem(starsKey) ?? '{}') ?? {} } catch { return {} }
}

export function isLessonUnlocked(id: string, stars: Record<string, number>) {
  const index = lessons.findIndex((lesson) => lesson.id === id)
  return index === 0 || (index > 0 && (stars[lessons[index - 1].id] ?? 0) > 0)
}

export function courseRank(totalStars: number) {
  return ranks[Math.min(ranks.length - 1, Math.floor(totalStars / 8))]
}
