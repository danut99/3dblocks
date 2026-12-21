import type { CSSProperties } from 'react'
import { Lock, Sparkles, Star } from 'lucide-react'
import { courses } from './levels'
import type { Course } from './levels'
import { themes } from './themes'

/** Where each world's island sits on the course map (viewBox 1000 × 600). */
const spots: Record<string, [number, number, number]> = {
  sequences: [130, 455, 1], loops: [300, 300, 1.05], decisions: [480, 440, 1], events: [640, 270, 0.95],
  variables: [800, 420, 1], functions: [870, 165, 1], python: [640, 95, 0.95], free: [300, 115, 0.85],
}
const route = ['sequences', 'loops', 'decisions', 'events', 'variables', 'functions', 'python']

function blob(cx: number, cy: number, r: number, seed: number) {
  const points = Array.from({ length: 14 }, (_, i) => {
    const a = (i / 14) * Math.PI * 2
    const wobble = 1 + 0.12 * Math.sin(a * 3 + seed) + 0.07 * Math.cos(a * 5 + seed * 2)
    return [cx + Math.cos(a) * r * 1.25 * wobble, cy + Math.sin(a) * r * 0.78 * wobble]
  })
  return points.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ') + 'Z'
}

export default function CourseMap({ selected, current, stars, unlocked, onSelect }: {
  selected: string; current: string; stars: Record<string, number>; unlocked: (course: Course) => boolean; onSelect: (id: string) => void
}) {
  const path = route.map((id, i) => `${i ? 'L' : 'M'}${spots[id][0]} ${spots[id][1]}`).join(' ')
  return (
    <div className="pg-map">
      <svg viewBox="0 0 1000 600" role="group" aria-label="Course map">
        <defs>
          <radialGradient id="pg-sea" cx="50%" cy="40%" r="75%"><stop offset="0" stopColor="#9fd8f7" /><stop offset="1" stopColor="#4f9fe0" /></radialGradient>
          <pattern id="pg-waves" width="60" height="30" patternUnits="userSpaceOnUse">
            <path d="M0 15 Q15 5 30 15 T60 15" fill="none" stroke="#ffffff" strokeOpacity=".25" strokeWidth="2" />
          </pattern>
        </defs>
        <rect width="1000" height="600" rx="30" fill="url(#pg-sea)" />
        <rect width="1000" height="600" rx="30" fill="url(#pg-waves)" />
        <path d={path} fill="none" stroke="#fbf6e9" strokeWidth="6" strokeDasharray="2 16" strokeLinecap="round" />
        {courses.map((course, index) => {
          const [x, y, scale] = spots[course.id]
          const open = unlocked(course)
          const total = course.lessons.length * 3
          const got = course.lessons.reduce((sum, lesson) => sum + (stars[lesson.id] ?? 0), 0)
          const theme = themes[course.world]
          const r = 62 * scale
          const done = course.lessons.length > 0 && course.lessons.every((lesson) => (stars[lesson.id] ?? 0) > 0)
          return (
            <g key={course.id} className={`pg-map-island${open ? '' : ' locked'}${selected === course.id ? ' selected' : ''}`}
              style={{ '--c': course.color } as CSSProperties} role="button" tabIndex={0} aria-label={`${course.title}${open ? '' : ' (locked)'}`}
              onClick={() => onSelect(course.id)} onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') onSelect(course.id) }}>
              <path d={blob(x, y + 14, r, index)} fill="#1b211d" opacity=".25" />
              <path d={blob(x, y + 8, r, index)} fill={theme.cliff[0]} stroke="#1b211d" strokeWidth="4" />
              <path d={blob(x, y, r, index)} fill={theme.ground} stroke="#1b211d" strokeWidth="4" />
              <text x={x} y={y + 14} textAnchor="middle" fontSize={44 * scale}>{course.emoji}</text>
              <g transform={`translate(${x} ${y + r * 0.78 + 26})`}>
                <rect x={-78} y={-18} width={156} height={36} rx={14} fill="#fbf6e9" stroke="#1b211d" strokeWidth="3" />
                <text className="pg-map-label" textAnchor="middle" y={6}>{course.title}</text>
              </g>
              <g transform={`translate(${x + r * 1.05} ${y - r * 0.6})`}>
                {open ? (
                  <>
                    <rect x={-30} y={-15} width={60} height={30} rx={15} fill={done ? '#c5ef5a' : '#ffffff'} stroke="#1b211d" strokeWidth="3" />
                    <text className="pg-map-stars" textAnchor="middle" y={6}>{course.id === 'free' ? '∞' : `${got}/${total}★`}</text>
                  </>
                ) : (
                  <>
                    <circle r={18} fill="#8a836f" stroke="#1b211d" strokeWidth="3" />
                    <foreignObject x={-9} y={-9} width={18} height={18}><Lock size={18} color="#fff" strokeWidth={3} /></foreignObject>
                  </>
                )}
              </g>
              {current === course.id && (
                <g className="pg-map-pin" transform={`translate(${x - r * 0.9} ${y - r * 0.55})`}>
                  <path d="M0 0 C-18 -18 -18 -42 0 -42 C18 -42 18 -18 0 0Z" fill="#ff3d6e" stroke="#1b211d" strokeWidth="3" />
                  <circle cy={-28} r={7} fill="#fff" />
                </g>
              )}
            </g>
          )
        })}
        <g transform="translate(860 545)">
          <rect x={-120} y={-20} width={240} height={40} rx={16} fill="#fbf6e9" stroke="#1b211d" strokeWidth="3" />
          <foreignObject x={-108} y={-10} width={20} height={20}><Sparkles size={20} /></foreignObject>
          <text className="pg-map-label" x={10} y={6} textAnchor="middle">New worlds unlock as you go</text>
        </g>
      </svg>
      <span className="pg-map-legend"><Star size={14} /> Earn stars to unlock the next island</span>
    </div>
  )
}
