import { expeditionPath, expeditions } from './expeditions/maps'
import { arenaChallenges } from './playground/arena'
import { requiresLessonAccount } from './playground/courseProgress'
import { lessons } from './playground/levels'

const site = 'https://blokvale.com'
const image = site + '/blokvale-logo.png'

type SearchPage = {
  title: string
  description: string
  heading: string
  intro: string
  access?: string
  links: [string, string][]
}

function page(heading: string, title: string, intro: string, links: [string, string][] = [['/', 'Back to Blokvale']]): SearchPage {
  return { heading, title: title + ' | Blokvale', description: intro, intro, links }
}

const lessonSearchCopy: Partial<Record<string, [string, string]>> = {
  hello: ['First Block Coding Activity for Beginners', 'Snap movement blocks together to guide an explorer three squares to the flag. An introduction to coding instructions with no account required.'],
  corner: ['Coding Sequences Activity', 'Arrange move and turn blocks to reach the flag and see why the order of instructions matters. Play as a guest after the first lesson.'],
  snack: ['Path Planning With Code Blocks', 'Plan a sequence of moves and turns to collect every apple before reaching the flag in this beginner block coding activity.'],
  road: ['Loops Coding Activity for Beginners', 'Use a repeat block to move six steps, collect two shells and reach the flag. This 3D block coding puzzle introduces loops through a single repeated action.'],
  fence: ['Repeat Loops Activity With Two Actions', 'Put a move block and a plant block inside one loop to fill a row with flowers. Practice repeating a sequence of actions with code blocks.'],
  stairs: ['Repeating Patterns With Code Loops', 'Use a loop to repeat a pattern of moves and turns, collect shells and reach the flag in this block coding puzzle.'],
  lagoon: ['Nested Loops Coding Activity', 'Plant flowers around a square lagoon using one loop for the steps along a side and another for the four sides.'],
  wall: ['If Else Coding Activity for Beginners', 'Use if and else blocks to move when the path is clear and turn when it is blocked. Repeat the check until the explorer reaches the flag.'],
  hop: ['Coding Conditionals With Sensors', 'Check for a crate ahead and choose whether to jump or move. Practice using a sensor as the condition in an if else block.'],
  lasers: ['If Else Practice With a Wait Block', 'Use an if else block to decide when to wait and when to move through a corridor of blinking lasers.'],
  everywhere: ['Test If Else Rules Across Three Maps', 'Write one block coding program that uses if and else to jump over crates and collect batteries across three different maps.'],
  bounce: ['Coding Events and Event Handlers Activity', 'Write a block program that turns the explorer whenever it bumps into something, then use that event handler to collect fireflies.'],
  garden: ['Practice Two Coding Events', 'Handle bumps to navigate a mushroom garden and add a second event that makes the explorer speak when it collects a firefly.'],
  three: ['Counting With Variables Coding Activity', 'Use a variable to count harvested carrots and stop at exactly three, even when the carrots are in different places.'],
  market: ['Store and Report a Count With Variables', 'Use a variable to count carrots while moving through a farm, then report the total at the flag.'],
  newmove: ['Coding Functions Activity for Beginners', 'Define a function from movement and turn blocks, then call it repeatedly to climb snowy stairs and collect gifts.'],
  ice: ['Practice Reusable Functions With Code Blocks', 'Guide an explorer across slippery ice, collect gifts and try grouping moves into a reusable function.'],
  hellopy: ['JavaScript Function Calls From Code Blocks', 'Guide a rover to a beacon and watch the JavaScript preview highlight the function calls that match your movement blocks.'],
  forloop: ['JavaScript For Loops Activity for Beginners', 'Program a rover with a repeat block, then open the JavaScript preview to see how that block becomes a for loop.'],
  rover: ['JavaScript While Loops and If Else Activity', 'Guide a rover through asteroids with a repeat-until block and if else decisions, then see the matching while loop in JavaScript.'],
}

const courseLinks: [string, string][] = lessons.map(({ id, title }) => [`/meadow/lessons/${id}`, lessonSearchCopy[id]?.[0] ?? title])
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
    description: 'Find beginner coding activities for sequences, loops, if else, events, variables, functions and JavaScript. Try the first two lessons without an account.',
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
  ...Object.fromEntries(lessons.map(({ id, title, course, intro }, index) => {
    const [topic, description] = lessonSearchCopy[id] ?? [`${title} – Block Coding Lesson`, intro.join(' ')]
    const previous = lessons[index - 1]
    const access = requiresLessonAccount(id, false)
      ? `Sign in and complete the preceding lesson, ${previous.title}, to play.`
      : previous ? `No account required. Complete ${previous.title} first.` : 'No account or previous lesson required.'
    const related = course.lessons
      .filter(lesson => lesson.id !== id)
      .map(({ id: relatedId, title: relatedTitle }): [string, string] => [
        `/meadow/lessons/${relatedId}`, lessonSearchCopy[relatedId]?.[0] ?? relatedTitle,
      ])
    return [`/meadow/lessons/${id}`, {
      ...page(`${topic} – ${title}`, topic, description, [['/meadow', 'All beginner coding activities'], ...related]),
      access,
    }]
  })),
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
  const { heading, intro, access, links } = searchPages[path]
  return `<main>
      <h1>${escapeHtml(heading)}</h1>
      <p>${escapeHtml(intro)}</p>
      ${access ? `<p>${escapeHtml(access)}</p>` : ''}
      <nav aria-label="Explore Blokvale"><ul>
        ${links.map(([href, label]) => `<li><a href="${escapeHtml(href)}">${escapeHtml(label)}</a></li>`).join('\n        ')}
      </ul></nav>
    </main>`
}
