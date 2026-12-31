import type { CSSProperties } from 'react'
import { Lock, Star } from 'lucide-react'
import { courses } from './levels'
import type { Course } from './levels'
import { themes } from './themes'

const stops = [
  [11, 64], [23, 33], [37, 65], [50, 26], [63, 61], [76, 28], [89, 61],
]

export function CourseWorldArt({ index }: { index: number }) {
  return <span className="pg-map-world-art" aria-hidden="true"
    style={{ '--sprite-x': `${(index % 4) * 100 / 3}%`, '--sprite-y': index < 4 ? '0%' : '100%' } as CSSProperties} />
}

export default function CourseMap({ selected, current, stars, unlocked, onSelect }: {
  selected: string; current: string; stars: Record<string, number>; unlocked: (course: Course) => boolean; onSelect: (id: string) => void
}) {
  return (
    <section className="pg-map" aria-labelledby="pg-map-title">
      <header className="pg-map-head">
        <h2 id="pg-map-title">World map</h2>
        <p>Finish a world to unlock the next one.</p>
      </header>
      <div className="pg-map-journey">
        <svg className="pg-map-route" viewBox="0 0 100 48" preserveAspectRatio="none" aria-hidden="true">
          <path d="M11 31 C15 31 16 16 23 16 S31 31 37 31 S43 12.5 50 12.5 S57 29 63 29 S70 13.5 76 13.5 S83 29 89 29" />
        </svg>
        {courses.map((course, index) => {
          const [x, y] = stops[index]
          const open = unlocked(course)
          const got = course.lessons.reduce((sum, lesson) => sum + (stars[lesson.id] ?? 0), 0)
          const total = course.lessons.length * 3
          const name = themes[course.world].name
          const active = selected === course.id
          return (
            <button type="button" key={course.id} className="pg-map-world" aria-pressed={active}
              aria-current={current === course.id ? 'step' : undefined}
              aria-label={`${name}, ${open ? `${got} of ${total} stars` : 'locked'}`}
              style={{ '--world-x': `${x}%`, '--world-y': `${y}%` } as CSSProperties}
              onClick={() => onSelect(course.id)}>
              <CourseWorldArt index={index} />
              <span className="pg-map-world-label">
                <strong>{name}</strong>
                <small>{open ? <><Star size={12} /> {got}/{total}</> : <><Lock size={11} /> Locked</>}</small>
              </span>
            </button>
          )
        })}
      </div>
    </section>
  )
}
