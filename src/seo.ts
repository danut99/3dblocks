import { expeditionPath, expeditions } from './expeditions/maps'
import { arenaChallenges } from './playground/arena'
import { lessons } from './playground/levels'

const site = 'https://blokvale.com'
const image = site + '/blokvale-logo.png'

type SearchPage = {
  title: string
  description: string
  heading: string
  intro: string
  links: [string, string][]
}

function page(heading: string, title: string, intro: string, links: [string, string][] = [['/', 'Back to Blokvale']]): SearchPage {
  return { heading, title: title + ' | Blokvale', description: intro, intro, links }
}

const courseLinks: [string, string][] = lessons.map(({ id, title }) => [`/meadow/lessons/${id}`, title])
const arenaLinks: [string, string][] = arenaChallenges.map(({ id, title }) => [`/arena/${id}`, title])
const expeditionLinks: [string, string][] = Object.values(expeditions).map(({ id, name }) => [expeditionPath(id), name])
const backToArena: [string, string][] = [['/arena', 'Back to Play Arena']]

export const searchPages: Record<string, SearchPage> = {
  '/': {
    title: 'Blokvale | 3D Block Coding Game',
    description: 'Learn to code in Blokvale, an interactive 3D game. Snap code blocks together to build an island, guide your explorer, and solve coding puzzles.',
    heading: 'Blokvale',
    intro: 'An interactive 3D coding game. Snap code blocks together to build an island and solve puzzles.',
    links: [
      ['/arena', 'Play Arena'],
      ['/meadow', 'Start coding lessons'],
      ['/atelier/new', 'Create your own island'],
      ['/atelier', 'My Projects'],
      ['/showcase', 'Showcase Park'],
      ['/spaces', 'Space Studio'],
      ['/expeditions', 'Island templates and stories'],
      ['/privacy', 'Privacy Policy'],
      ['/terms', 'Terms of Service'],
    ],
  },
  '/meadow': {
    title: 'Block Coding Lessons for Beginners | Blokvale',
    description: 'Learn block coding in interactive 3D lessons. Guide your explorer through seven worlds, practice loops and logic, and see how blocks translate into JavaScript.',
    heading: 'Coding Foundations',
    intro: 'Learn block coding across seven 3D worlds, from your first code blocks to reading JavaScript.',
    links: [
      ['/', 'Back to the island'],
      ...courseLinks,
    ],
  },
  '/arena': {
    title: 'Interactive 3D Coding Puzzles | Blokvale Play Arena',
    description: 'Play interactive 3D coding puzzles in Blokvale. Use drag-and-drop code blocks to build bridges, jump through portals, and light crystals.',
    heading: 'Play Arena',
    intro: 'Solve 3D coding puzzles with code blocks. Build bridges, jump through portals and light crystals.',
    links: [
      ['/', 'Back to the island'],
      ['/arena/friends/broken-bridge', 'Try Broken Bridge'],
      ['/arena/friends/practice', 'Try Skybridge Rescue'],
      ['/arena/friends/create', 'Create a Friend Challenge'],
      ['/arena/build', 'Browse Build Challenges'],
      ...arenaLinks,
    ],
  },
  '/arena/build': page('Build Challenges', '3D Island Build Challenges', 'Choose a brief, build a playable 3D island and submit it for feedback.', [['/arena', 'Back to Play Arena'], ['/atelier/new', 'Create an island']]),
  '/arena/friends/create': page('Create a Friend Challenge', 'Create a Block Coding Puzzle', 'Design a 3D coding puzzle with a starter program and a goal, then share it with a friend.', backToArena),
  '/arena/friends/broken-bridge': page('Broken Bridge', 'Broken Bridge Coding Puzzle', 'Add one code block to repair the bridge and guide your explorer to the flag in this 3D warm-up.', backToArena),
  '/arena/friends/practice': page('Skybridge Rescue', 'Skybridge Rescue Coding Puzzle', 'Use movement, turns and bridge blocks to cross two gaps and reach the beacon.', backToArena),
  '/atelier': page('My Projects', 'Atelier 3D Island Editor', 'Build and revisit 3D projects in the Atelier. Create islands, add characters and program how they respond.', [['/atelier/new', 'Create a project'], ['/expeditions', 'Browse island templates']]),
  '/atelier/new': page('New project', 'Create a 3D Island Project', 'Start a blank 3D island or use a story template. Shape the terrain, place characters and build with blocks.', [['/atelier', 'My Projects'], ['/expeditions', 'Preview island templates']]),
  '/showcase': page('Showcase Park', 'Showcase Park Community Projects', 'Play 3D projects made by Blokvale builders and remix them in the Atelier.', [['/atelier', 'Open the Atelier']]),
  '/spaces': page('Space Studio', 'Space Studio 3D Builder', 'Shape the land, build with blocks and walk through your space.', [['/atelier', 'My Projects']]),
  '/expeditions': page('Island templates', '3D Island Stories and Templates', 'Play an interactive island story, then make an editable copy in the Atelier.', expeditionLinks),
  '/privacy': page('Privacy Policy', 'Privacy Policy', 'Read how Blokvale handles account information, saved work and playtest data.', [['/', 'Back to Blokvale'], ['/terms', 'Terms of Service']]),
  '/terms': page('Terms of Service', 'Terms of Service', 'Read the terms for playing Blokvale, using an account and sharing your creations.', [['/', 'Back to Blokvale'], ['/privacy', 'Privacy Policy']]),
  ...Object.fromEntries(lessons.map(({ id, title, concept, intro }) => [
    `/meadow/lessons/${id}`, page(title, `${title} – Block Coding Lesson`, `${concept}. ${intro.join(' ')}`, [['/meadow', 'Coding Foundations']]),
  ])),
  ...Object.fromEntries(arenaChallenges.map(({ id, title, intro }) => [
    `/arena/${id}`, page(title, `${title} – 3D Coding Puzzle`, intro.join(' '), backToArena),
  ])),
  ...Object.fromEntries(Object.values(expeditions).map(({ id, name, invitation }) => [
    expeditionPath(id), page(name, `${name} – 3D Island Story`, invitation, [['/expeditions', 'Browse island stories']]),
  ])),
}

export const searchAliases = {
  '/playground': '/meadow',
  '/meadow/courses': '/meadow',
  '/arena/friends': '/arena',
  '/challenges': '/arena',
  '/challenges/create': '/arena/friends/create',
  '/challenges/broken-bridge': '/arena/friends/broken-bridge',
  '/challenges/practice': '/arena/friends/practice',
}

export function searchPath(path: string): string | undefined {
  const cleanPath = path.replace(/\/+$/, '') || '/'
  if (Object.hasOwn(searchAliases, cleanPath)) return searchAliases[cleanPath as keyof typeof searchAliases]
  if (Object.hasOwn(searchPages, cleanPath)) return cleanPath
}

export const searchPaths = Object.keys(searchPages)
export const canonicalUrl = (path: string) => site + path

export function escapeHtml(text: string) {
  return text.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
}

export function searchHead(path: string) {
  const { title, description } = searchPages[path]
  const url = canonicalUrl(path)
  const structuredData = {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'WebSite', '@id': url + '#website', name: 'Blokvale', url, inLanguage: 'en' },
      {
        '@type': 'VideoGame', name: 'Blokvale', url, description, image,
        genre: ['Educational game', 'Puzzle game'],
        gamePlatform: 'Web browser', inLanguage: 'en',
      },
    ],
  }
  return `<meta data-search name="description" content="${escapeHtml(description)}" />
    <link data-search rel="canonical" href="${url}" />
    <meta data-search property="og:type" content="website" />
    <meta data-search property="og:site_name" content="Blokvale" />
    <meta data-search property="og:title" content="${escapeHtml(title)}" />
    <meta data-search property="og:description" content="${escapeHtml(description)}" />
    <meta data-search property="og:url" content="${url}" />
    <meta data-search property="og:image" content="${image}" />
    <meta data-search property="og:image:alt" content="Blokvale logo" />
    <meta data-search name="twitter:card" content="summary" />
    ${path === '/' ? `<script data-search type="application/ld+json">${JSON.stringify(structuredData).replaceAll('<', '\\u003c')}</script>` : ''}`
}

export function searchContent(path: string) {
  const { heading, intro, links } = searchPages[path]
  return `<main>
      <h1>${escapeHtml(heading)}</h1>
      <p>${escapeHtml(intro)}</p>
      <nav aria-label="Explore Blokvale"><ul>
        ${links.map(([href, label]) => `<li><a href="${escapeHtml(href)}">${escapeHtml(label)}</a></li>`).join('\n        ')}
      </ul></nav>
    </main>`
}
