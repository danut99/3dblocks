import { lazy, useEffect, useState } from 'react'
import type { CSSProperties } from 'react'
import { ArrowLeft, ArrowRight, Lock, Star } from 'lucide-react'
import Preloader from '../Preloader'
import { navigate } from '../router'
import { searchPages } from '../seo'
import { sfx } from '../world/sfx'
import CourseMap, { CourseWorldArt } from './CourseMap'
import LessonSignIn from './LessonSignIn'
import { courseRank, guestLessonCount, isLessonUnlocked, lessonKey, requiresLessonAccount } from './courseProgress'
import { useLessonProgress } from './useLessonProgress'
import { courses, lessons } from './levels'
import type { Course } from './levels'
import { themes } from './themes'
import '../landing/landing.css'
import './playground.css'

const Playground = lazy(() => import('./Playground'))
const curriculumTitle = searchPages['/meadow'].heading
const nextUnfinishedLesson = (stars: Record<string, number>, registered: boolean) =>
  lessons.find(({ id }) => !stars[id] && isLessonUnlocked(id, stars, registered))

export default function Meadow({ lessonId }: { lessonId?: string }) {
  const { stars, registered, loading, error, record } = useLessonProgress()
  const lessonIndex = lessons.findIndex(({ id }) => id === lessonId)
  const lesson = lessons[lessonIndex]

  useEffect(() => {
    if (!loading && lessonId && !lesson) navigate('/meadow', true)
  }, [lessonId, lesson, loading])

  if (loading) return <Preloader />
  if (!lesson) return <CourseOverview stars={stars} error={error} registered={registered} />
  if (isLessonUnlocked(lesson.id, stars, registered)) {
    return <Playground activity="course" lessonId={lesson.id} lessonProgress={stars} onLessonProgress={record} lessonProgressError={error} registered={registered} />
  }
  const signInRequired = requiresLessonAccount(lesson.id, registered)
  const next = nextUnfinishedLesson(stars, registered)
  const previous = lessons[lessonIndex - 1]
  const theme = themes[lesson.course.world]
  return <div className="lp-app">
    <main className="reader pg-lesson-preview" aria-labelledby="locked-lesson-title">
      <nav className="reader-bar" aria-label="Course navigation">
        <a className="toy-btn small" href="/meadow"><ArrowLeft size={15} /> Coding Foundations</a>
      </nav>
      <article className="pg-lesson-preview-card">
        <div className="pg-lesson-preview-copy">
          <p className="pg-course-meta">{theme.name} · Lesson {lessonIndex + 1} of {lessons.length}</p>
          <h1 id="locked-lesson-title">{lesson.title}</h1>
          <p className="pg-lesson-preview-concept">{lesson.concept}</p>
          <div className="pg-lesson-preview-description">
            {lesson.intro.map(line => <p key={line}>{line}</p>)}
          </div>
          <section className="pg-lesson-unlock" aria-labelledby="lesson-unlock-title">
            <Lock className="pg-lesson-unlock-icon" size={18} aria-hidden="true" />
            <div>
              <h2 id="lesson-unlock-title">Lesson locked</h2>
              {signInRequired ? (
                <p>{next ? 'The first two lessons are playable as a guest. Sign in to continue from lesson 3.'
                  : 'Sign in to keep your stars and continue from lesson 3.'}</p>
              ) : (
                <p>Finish <strong>{previous.title}</strong> to unlock this lesson.</p>
              )}
              <div className="pg-lesson-unlock-actions">
                {next && <a className="toy-btn lime" href={`/meadow/lessons/${next.id}`}>
                  Play {next.title} <ArrowRight size={17} aria-hidden="true" />
                </a>}
                {signInRequired && <LessonSignIn primary={!next} />}
              </div>
              {error && <p role="status">{error}</p>}
            </div>
          </section>
        </div>
        <div className="pg-lesson-preview-art" style={{ background: theme.sky }} aria-hidden="true">
          <CourseWorldArt index={courses.indexOf(lesson.course)} />
        </div>
      </article>
    </main>
  </div>
}

function CourseOverview({ stars, error, registered }: { stars: Record<string, number>; error: string; registered: boolean }) {
  const unlockedLesson = (id: string) => isLessonUnlocked(id, stars, registered)
  const unlockedCourse = (course: Course) => unlockedLesson(course.lessons[0]?.id ?? '')
  const totalStars = Object.values(stars).reduce((sum, value) => sum + value, 0)
  const completedLessons = lessons.filter(({ id }) => (stars[id] ?? 0) > 0).length
  const trialComplete = !registered && lessons.slice(0, guestLessonCount).every(({ id }) => stars[id] > 0)
  const resumeLesson = nextUnfinishedLesson(stars, registered) ?? lessons[0]
  const [lastLesson] = useState(() => {
    const saved = localStorage.getItem(lessonKey)
    return lessons.find(({ id }) => id === saved && unlockedLesson(id)) ?? resumeLesson
  })
  const [mapCourse, setMapCourse] = useState(lastLesson.course.id)
  const mapSelected = courses.find((entry) => entry.id === mapCourse) ?? lastLesson.course
  const mapWorldNumber = courses.indexOf(mapSelected) + 1

  const openLesson = (id: string) => {
    sfx.click()
    navigate(`/meadow/lessons/${id}`)
  }

  return (
    <div className="lp-app">
      <main className="reader pg-courses" aria-labelledby="pg-curriculum-title">
        {error && <p role="status">{error}</p>}
        <nav className="reader-bar">
          <a className="toy-btn small" href="/" onClick={(event) => { event.preventDefault(); navigate('/') }}><ArrowLeft size={15} /> Back to the island</a>
          <span className="reader-note pg-course-rank"><Star size={14} /> {totalStars} · {courseRank(totalStars)}</span>
        </nav>
        <div className="pg-world-screen">
          <header className="pg-course-cover">
            <div className="pg-course-cover-art" aria-hidden="true" />
            <div className="pg-course-cover-copy">
              <p className="pg-course-meta">Beginner · {courses.length} worlds · {lessons.length} lessons</p>
              <h1 id="pg-curriculum-title">{curriculumTitle}</h1>
              <p className="pg-course-description">{searchPages['/meadow'].intro}</p>
              {!registered && <>
                <p className="pg-course-description pg-wide-copy">
                  {trialComplete ? 'You finished the first two lessons! Sign in to keep your stars and start Apple Snack.' : 'Play the first two lessons as a guest. Sign in to continue from lesson 3.'}
                </p>
                <p className="pg-short-copy">{trialComplete ? 'Sign in for lesson 3.' : 'Try two lessons as a guest.'}</p>
              </>}
              <div className="pg-course-cover-actions">
                {!trialComplete && <button type="button" className="toy-btn lime" onClick={() => openLesson(resumeLesson.id)}>
                  {completedLessons === 0 ? 'Start course' : completedLessons === lessons.length ? 'Replay course' : 'Continue course'} <ArrowRight size={17} />
                </button>}
                {!registered && <LessonSignIn primary={trialComplete} />}
                <label className="pg-course-progress">
                  <span>{completedLessons} / {lessons.length} lessons complete</span>
                  <progress value={completedLessons} max={lessons.length} />
                </label>
              </div>
            </div>
          </header>
          <label className="pg-world-picker">
            World
            <select value={mapSelected.id} onChange={(event) => setMapCourse(event.target.value)}>
              {courses.map((entry) => <option key={entry.id} value={entry.id}>
                {themes[entry.world].name} · {entry.title}{unlockedCourse(entry) ? '' : ' (locked)'}
              </option>)}
            </select>
          </label>
          <section className="pg-course" aria-labelledby="pg-course-title" style={{ '--c': mapSelected.color } as CSSProperties}>
            <div className="pg-course-head">
              <span className="pg-course-num" aria-hidden="true">{mapSelected.emoji}</span>
              <div>
                <p className="card-eyebrow">World {mapWorldNumber} · {themes[mapSelected.world].name}</p>
                <h2 id="pg-course-title">{mapSelected.title}</h2>
              </div>
              {!unlockedCourse(mapSelected) && <span className="pg-soon"><Lock size={11} /> Locked</span>}
            </div>
            <p className="card-body">{mapSelected.summary}</p>
            {!unlockedCourse(mapSelected) && <p className="pg-locked-note">
              {requiresLessonAccount(mapSelected.lessons[0]?.id ?? '', registered)
                ? 'Sign in and finish the previous world to unlock these lessons.'
                : 'Finish the previous world to unlock these lessons.'}
            </p>}
            <h3 className="pg-lessons-heading">Lessons <span>{mapSelected.lessons.length}</span></h3>
            <div className="pg-lessons">
              {mapSelected.lessons.map((entry, i) => {
                const open = unlockedLesson(entry.id)
                const got = stars[entry.id] ?? 0
                return (
                  <button key={entry.id} type="button" className={`pg-lesson-pill${entry.id === lastLesson.id ? ' current' : ''}${got ? ' done' : ''}`}
                    disabled={!open} onClick={() => openLesson(entry.id)}>
                    <b>{open ? i + 1 : <Lock size={13} />}</b>
                    <span>{entry.title}<small>{entry.concept}</small></span>
                    {open && (got > 0
                      ? <span className="pg-lesson-rating" role="img" aria-label={`${got} of 3 stars`}>
                        {[1, 2, 3].map((n) => <Star key={n} size={12} className={got >= n ? 'on' : ''} />)}
                      </span>
                      : <span className="pg-lesson-start">Start <ArrowRight size={14} /></span>)}
                    {requiresLessonAccount(entry.id, registered) && <small>Sign-in required</small>}
                  </button>
                )
              })}
            </div>
          </section>
          <CourseMap selected={mapSelected.id} current={lastLesson.course.id} stars={stars} unlocked={unlockedCourse} onSelect={(id) => { sfx.click(); setMapCourse(id) }} />
        </div>
      </main>
    </div>
  )
}
