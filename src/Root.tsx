import { lazy, Suspense } from 'react'
import LandingBuilder from './landing/LandingBuilder'
import { usePath } from './router'

const Playground = lazy(() => import('./playground/Playground'))

export default function Root() {
  const path = usePath().replace(/\/+$/, '')
  if (path !== '/meadow' && path !== '/playground') return <LandingBuilder />
  return (
    <Suspense fallback={<div className="lp-loading">Growing the playground…</div>}>
      <Playground />
    </Suspense>
  )
}
