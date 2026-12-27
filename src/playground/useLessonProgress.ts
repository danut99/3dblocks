import { useEffect, useState } from 'react'
import { cloud, signInWithGoogle } from '../cloud'
import { lessons } from './levels'
import { guestStars, loadStars, starsKey } from './courseProgress'

type Stars = Record<string, number>
type Progress = { key: string; stars: Stars }
const transferKey = 'sprout.pg.transfer-guest-progress'

function readAccountStars(key: string): Stars {
  try { return JSON.parse(localStorage.getItem(key) ?? '{}') ?? {} }
  catch { return {} }
}

function persist(key: string, stars: Stars) {
  try { localStorage.setItem(key, JSON.stringify(stars)); return true } catch { return false }
}

export async function signInForLessons() {
  sessionStorage.setItem(transferKey, 'true')
  try {
    await signInWithGoogle('/meadow')
  } catch (error) {
    sessionStorage.removeItem(transferKey)
    throw error
  }
}

export function useLessonProgress() {
  const [progress, setProgress] = useState<Progress>(() => ({ key: starsKey, stars: guestStars(loadStars()) }))
  const [owner, setOwner] = useState<string | null | undefined>(cloud ? undefined : null)
  const [loadedOwner, setLoadedOwner] = useState<string | null>(null)
  const [error, setError] = useState('')
  useEffect(() => {
    const subscription = cloud?.auth.onAuthStateChange((_event, session) => {
      setOwner(session?.user && !session.user.is_anonymous ? session.user.id : null)
    }).data.subscription
    return () => subscription?.unsubscribe()
  }, [])
  useEffect(() => {
    if (owner === undefined) return
    setError('')
    if (!cloud || !owner) {
      setProgress({ key: starsKey, stars: guestStars(loadStars()) })
      setLoadedOwner(null)
      return
    }
    const client = cloud
    const key = starsKey + '.' + owner
    const cached = readAccountStars(key)
    if (sessionStorage.getItem(transferKey)) {
      for (const [id, stars] of Object.entries(guestStars(loadStars()))) {
        cached[id] = Math.max(cached[id] ?? 0, stars)
      }
      if (persist(key, cached)) sessionStorage.removeItem(transferKey)
    }
    setProgress({ key, stars: cached })
    const controller = new AbortController()
    void (async () => {
      const result = await client.from('blokvale_lesson_progress').select('lesson_id,stars')
        .eq('user_id', owner).abortSignal(controller.signal)
      if (controller.signal.aborted) return
      if (result.error) {
        setError('Cloud lesson progress could not load.')
      } else {
        const merged = { ...cached }
        for (const { lesson_id, stars } of result.data ?? []) {
          if (lessons.some(lesson => lesson.id === lesson_id)) merged[lesson_id] = Math.max(merged[lesson_id] ?? 0, stars)
        }
        persist(key, merged)
        setProgress({ key, stars: merged })
        if (Object.keys(cached).some(id => cached[id] > (result.data?.find(row => row.lesson_id === id)?.stars ?? 0))) {
          const { error } = await client.rpc('blokvale_save_lesson_progress', { expected_user_id: owner, progress: cached }).abortSignal(controller.signal)
          if (error && !controller.signal.aborted) setError('Lesson progress is saved in this browser. Cloud sync will retry next time.')
        }
      }
      if (!controller.signal.aborted) setLoadedOwner(owner)
    })()
    return () => controller.abort()
  }, [owner])

  const key = owner ? starsKey + '.' + owner : starsKey
  const loading = owner === undefined || progress.key !== key || (!!owner && loadedOwner !== owner)
  const record = (next: Stars) => {
    if (loading) return
    const saved = owner ? next : { ...loadStars(), ...guestStars(next) }
    persist(key, saved)
    setProgress({ key, stars: owner ? next : guestStars(saved) })
    if (owner && cloud) {
      void cloud.rpc('blokvale_save_lesson_progress', { expected_user_id: owner, progress: next }).then(({ error }) => {
        setError(error ? 'Lesson progress is saved in this browser. Cloud sync will retry next time.' : '')
      })
    }
  }
  return { stars: progress.stars, registered: !!owner, loading, error, record }
}
