import { lazy, Suspense, useLayoutEffect } from 'react'
import Preloader from './Preloader'
import { expeditionIds } from './expeditions/maps'
import { arenaChallenges } from './playground/arena'
import { firstBuildPath, usePath } from './router'
import { canonicalUrl, searchHead, searchPages, searchPath } from './seo'

const LandingBuilder = lazy(() => import('./landing/LandingBuilder'))
const FriendChallenges = lazy(() => import('./playground/FriendChallenges'))
const LegalPage = lazy(() => import('./legal/LegalPage'))
const Meadow = lazy(() => import('./playground/Meadow'))
const Atelier = lazy(() => import('./playground/ProjectPages').then(({ Atelier }) => ({ default: Atelier })))
const Showcase = lazy(() => import('./playground/ProjectPages').then(({ Showcase }) => ({ default: Showcase })))
const SharedProject = lazy(() => import('./playground/ProjectPages').then(({ SharedProjectPage }) => ({ default: SharedProjectPage })))
const Arena = lazy(() => import('./playground/ProjectPages').then(({ Arena }) => ({ default: Arena })))
const Expedition = lazy(() => import('./expeditions/Expedition'))
const SpaceStudio = lazy(() => import('./spaces/SpaceStudio'))
const ExpeditionChart = lazy(() => import('./expeditions/Expedition').then(({ ExpeditionChart }) => ({ default: ExpeditionChart })))

export default function Root() {
  const path = usePath().replace(/\/+$/, '')
  const search = searchPath(path)
  useLayoutEffect(() => {
    const currentCanonical = document.head.querySelector<HTMLLinkElement>('link[data-search][rel="canonical"]')
    if (search && currentCanonical?.href === canonicalUrl(search)) return

    document.head.querySelectorAll('[data-search]').forEach(node => node.remove())
    document.title = search ? searchPages[search].title : 'Blokvale'
    if (search) document.head.insertAdjacentHTML('beforeend', searchHead(search))
  }, [search])
  const legalPage = path === '/privacy' ? 'privacy' : path === '/terms' ? 'terms' : null
  const atelier = /^\/atelier(?:\/([\w-]+)(\/reviews)?)?$/.exec(path)
  const firstBuild = path === firstBuildPath
  const friend = /^\/(?:arena\/friends|challenges)(?:\/([\w-]+)(?:\/solutions\/([\w-]+))?)?$/.exec(path)
  const shared = /^\/projects\/([\w-]+)$/.exec(path)
  const arena = friend ? null : /^\/arena(?:\/([\w-]+))?$/.exec(path)
  const jamEntry = /^\/arena\/jam\/play\/([\w-]+)$/.exec(path)
  const challenge = arenaChallenges.find(({ id }) => id === arena?.[1])
  const expedition = expeditionIds.find((id) => path === '/expeditions/' + id)
  const chart = path === '/expeditions'
  const meadowLesson = /^\/meadow\/lessons\/([\w-]+)$/.exec(path)
  const meadow = path === '/meadow' || path === '/meadow/courses' || path === '/playground' || meadowLesson
  const landing = !legalPage && !friend && !meadow && !atelier && !firstBuild && !shared && !arena && !jamEntry &&
    !expedition && !chart && path !== '/showcase' && path !== '/spaces'
  return (
    <Suspense fallback={<Preloader />}>
      {landing && <LandingBuilder />}
      {legalPage && <LegalPage page={legalPage} />}
      {friend?.[1] && <FriendChallenges key={path} challengeId={friend[1]} solveId={friend[2]} />}
      {meadow && <Meadow key={path} lessonId={meadowLesson?.[1]} />}
      {(arena || (friend && !friend[1])) && <Arena section={arena?.[1] === 'build' ? 'build' : 'puzzles'} challenge={challenge} />}
      {(atelier || firstBuild) && <Atelier key={path} id={atelier?.[1]} reviews={!!atelier?.[2]} firstBuild={firstBuild} />}
      {path === '/showcase' && <Showcase />}
      {path === '/spaces' && <SpaceStudio />}
      {shared && <SharedProject key={path} id={shared[1]} />}
      {jamEntry && <SharedProject key={path} id={jamEntry[1]} jam />}
      {chart && <ExpeditionChart />}
      {expedition && <Expedition key={expedition} id={expedition} />}
    </Suspense>
  )
}
