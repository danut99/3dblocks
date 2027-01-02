export type Cell =
  | 'rock' | 'tree' | 'water' | 'apple' | 'flag'
  | 'shell' | 'spot' | 'flower'
  | 'battery' | 'crate' | 'laser' | 'laserB'
  | 'firefly' | 'mushroom'
  | 'carrot'
  | 'gift' | 'snowman' | 'ice'
  | 'star' | 'asteroid' | 'gap' | 'bridge' | 'portalA' | 'portalB' | 'crystal' | 'litCrystal'
  | 'switchA' | 'switchB' | 'activeSwitchA' | 'activeSwitchB'
  | 'gateA' | 'gateB' | 'openGateA' | 'openGateB' | 'mirrorSlash' | 'mirrorBack'
export type Heading = 0 | 1 | 2 | 3
export type Pose = { x: number; y: number; heading: Heading }
export type MapDef = { start: Pose; cells: Record<string, Cell>; size?: number }
export type WorldId = 'meadow' | 'beach' | 'lab' | 'night' | 'farm' | 'snow' | 'space'
export type BlockKind =
  | 'move' | 'turn' | 'jump' | 'say' | 'wait' | 'plant' | 'harvest'
  | 'repeat' | 'until' | 'if' | 'ifelse'
  | 'onBump' | 'onCollect'
  | 'set' | 'change' | 'ifCount' | 'untilCount' | 'sayCount'
  | 'define' | 'call' | 'bridge' | 'warp' | 'beam' | 'flipSwitch' | 'rotateMirror'
export type Condition =
  | 'path_ahead' | 'blocked_ahead' | 'rock_ahead' | 'crate_ahead' | 'laser_ahead' | 'apple_ahead'
  | 'path_left' | 'path_right' | 'carrot_here' | 'gap_ahead' | 'switch_here' | 'mirror_ahead'
export type Goals = { flag?: boolean; collect?: boolean; plant?: boolean; harvest?: number | 'all'; sayCount?: boolean; crystals?: boolean; gates?: boolean }

export type Lesson = {
  id: string
  title: string
  concept: string
  intro: string[]
  goals: Goals
  /** Check success after the last instruction, even if the goals are met earlier. */
  finishProgram?: boolean
  map: MapDef
  /** Extra maps the same program must also solve — teaches that one program can handle many situations. */
  variants?: MapDef[]
  blocks: BlockKind[]
  conditions?: Condition[]
  par: number
  limit?: number
  hint: string
}

export type Course = {
  id: string
  world: WorldId
  title: string
  color: string
  learn: string
  emoji: string
  summary: string
  lessons: Lesson[]
}

export const GRID = 7
export const key = (x: number, y: number) => `${x},${y}`
/** Heading 0 faces "up" the grid (towards row 0), then clockwise. */
export const step = [[0, -1], [1, 0], [0, 1], [-1, 0]] as const

export const collectibles: Cell[] = ['apple', 'shell', 'battery', 'firefly', 'gift', 'star']
export const solid: Cell[] = ['rock', 'tree', 'water', 'crate', 'mushroom', 'snowman', 'asteroid', 'gap', 'crystal', 'litCrystal',
  'gateA', 'gateB', 'mirrorSlash', 'mirrorBack']
export const tooTall: Cell[] = ['tree', 'mushroom', 'snowman', 'crystal', 'litCrystal', 'gateA', 'gateB', 'mirrorSlash', 'mirrorBack']
/** Lasers blink: on for 2 steps, off for 2. "laserB" is out of phase with "laser". */
export const laserOn = (cell: Cell | undefined, tick: number) =>
  cell === 'laser' ? tick % 4 < 2 : cell === 'laserB' ? (tick + 2) % 4 < 2 : false

const symbols: Record<string, Cell> = {
  R: 'rock', T: 'tree', W: 'water', A: 'apple', F: 'flag', S: 'shell', P: 'spot', B: 'battery', C: 'crate', L: 'laser', l: 'laserB',
  Y: 'firefly', M: 'mushroom', K: 'carrot', G: 'gift', N: 'snowman', I: 'ice', '*': 'star', O: 'asteroid',
  '~': 'gap', o: 'portalA', u: 'portalB', X: 'crystal',
  a: 'switchA', b: 'switchB', H: 'gateA', J: 'gateB', m: 'mirrorSlash', n: 'mirrorBack',
}
const arrows: Record<string, Heading> = { '^': 0, '>': 1, v: 2, '<': 3 }

/**
 * Maps use a 7×7 board unless the layout is larger. `.` ground · R rock · T tree · W water · A apple · F flag · S shell · P plant spot ·
 * B battery · C crate · L/l laser (two phases) · Y firefly · M mushroom · K carrot · G gift · N snowman ·
 * I ice · * star · O asteroid · ~ gap · o/u paired warp pads · X crystal · a/b switches · H/J gates · m/n mirrors · ^ > v < the explorer.
 */
export function parseMap(rows: string[]): MapDef {
  const cells: Record<string, Cell> = {}
  let start: Pose = { x: 3, y: 6, heading: 0 }
  rows.forEach((row, y) => [...row].forEach((char, x) => {
    if (symbols[char]) cells[key(x, y)] = symbols[char]
    if (char in arrows) start = { x, y, heading: arrows[char] }
  }))
  const size = Math.max(GRID, rows.length, ...rows.map((row) => row.length))
  return size > GRID ? { start, cells, size } : { start, cells }
}

export const courses: Course[] = [
  {
    id: 'sequences', world: 'meadow', title: 'First steps', color: '#3f7fe0', learn: 'Sequences', emoji: '🌿',
    summary: 'A program is a list of instructions. The computer follows them from top to bottom, one at a time — exactly as written.',
    lessons: [
      {
        id: 'hello', title: 'Hello, explorer', concept: 'Instructions',
        intro: ['Every program starts with the “on ▶ Run” block. Snap blocks under it and they run in order.', 'Your explorer needs three steps to reach the flag.'],
        goals: { flag: true }, finishProgram: true, blocks: ['move'], par: 3,
        hint: 'Snap three “move forward” blocks under the yellow start block, then press Run.',
        map: parseMap(['.T...T.', '.......', '...F...', '.......', 'R.....R', '...^...', '.......']),
      },
      {
        id: 'corner', title: 'Turn the corner', concept: 'Order matters',
        intro: ['Turning doesn’t move you — it just changes the way you face.', 'Walk up, turn right, then walk to the flag. Swap two blocks and see what happens!'],
        goals: { flag: true }, blocks: ['move', 'turn'], par: 7,
        hint: 'move ×3, turn right, move ×3.',
        map: parseMap(['.......', '.TTTTT.', '....F..', '..RR...', '..RR...', '.^.....', '.......']),
      },
      {
        id: 'snack', title: 'Apple snack', concept: 'Planning a path',
        intro: ['Collect every apple on your way to the flag. Walking onto an apple picks it up.', 'Plan the whole path before you press Run — that’s what programmers do.'],
        goals: { flag: true, collect: true }, blocks: ['move', 'turn'], par: 8,
        hint: 'Up 2, right 2, then up 2 again. Don’t forget to turn back left!',
        map: parseMap(['.......', '...F...', 'T.....T', '.A.A...', '.......', '.^...R.', '.......']),
      },
    ],
  },
  {
    id: 'loops', world: 'beach', title: 'Loops', color: '#22a6b3', learn: 'Repeat', emoji: '🏖️',
    summary: 'When you need the same steps again and again, wrap them in a loop. Less typing, fewer mistakes, and the program stays short.',
    lessons: [
      {
        id: 'road', title: 'The long boardwalk', concept: 'Repeat N times',
        intro: ['Six steps to the flag, two shells on the way — but you may only use 3 blocks!', 'Put “move forward” inside “repeat” and set how many times.'],
        goals: { flag: true, collect: true }, blocks: ['move', 'turn', 'repeat'], par: 2, limit: 3,
        hint: 'repeat 6 times → move forward.',
        map: parseMap(['...F...', '..WSW..', '..W.W..', '..WSW..', '..W.W..', '..W.W..', '..W^W..']),
      },
      {
        id: 'fence', title: 'Flower fence', concept: 'Repeating actions',
        intro: ['New block: “plant a flower” plants one on the tile you’re standing on.', 'Fill every sandy spot with a flower — step, plant, step, plant…'],
        goals: { plant: true }, blocks: ['move', 'turn', 'plant', 'repeat'], par: 3, limit: 4,
        hint: 'repeat 5 times → move forward, plant a flower.',
        map: parseMap(['.......', 'T.....T', '.......', '.......', '.......', '>PPPPP.', '.......']),
      },
      {
        id: 'stairs', title: 'Dune staircase', concept: 'Repeating a pattern',
        intro: ['Look for the pattern: step up, step right… again and again.', 'Put the whole pattern inside one loop and grab the shells.'],
        goals: { flag: true, collect: true }, blocks: ['move', 'turn', 'repeat'], par: 5, limit: 6,
        hint: 'repeat 5 times → move, turn right, move, turn left.',
        map: parseMap(['TT...TT', '.....F.', '....S..', 'R.....R', '..S....', '....R..', '^......']),
      },
      {
        id: 'lagoon', title: 'Lagoon garden', concept: 'Loops inside loops',
        intro: ['Plant a flower ring around the lagoon. Each side is 3 steps, and a square has 4 sides.', 'A loop can live inside another loop — that’s called nesting.'],
        goals: { plant: true }, blocks: ['move', 'turn', 'plant', 'repeat'], par: 5, limit: 7,
        hint: 'repeat 4 times → (repeat 3 times → move, plant), turn right.',
        map: parseMap(['.......', '.......', '.PPPP..', '.PWWP..', '.PWWP..', '.^PPP..', '.......']),
      },
    ],
  },
  {
    id: 'decisions', world: 'lab', title: 'Decisions', color: '#8a6cf0', learn: 'If / else', emoji: '🤖',
    summary: 'Programs can look around and choose. “If something is true, do this — otherwise, do that.” One program can solve many maps.',
    lessons: [
      {
        id: 'wall', title: 'Follow the cables', concept: 'If / else + repeat until',
        intro: ['Don’t count the steps — let your scanner decide.', 'Keep going until you reach the flag: if the path is clear, move; otherwise turn right.'],
        goals: { flag: true }, blocks: ['move', 'turn', 'until', 'ifelse'], conditions: ['path_ahead', 'blocked_ahead'], par: 4, limit: 6,
        hint: 'repeat until at the flag → if path ahead: move forward, else: turn right.',
        map: parseMap(['.......', '.C.....', '......C', '..WWW..', '..WWW..', '.....F.', '.^.....']),
      },
      {
        id: 'hop', title: 'Crate hopper', concept: 'Sensing',
        intro: ['Crates block the corridor, but you can jump over them — and grab the batteries.', 'Scan what’s ahead every step: a crate means jump, anything else means move.'],
        goals: { flag: true, collect: true }, blocks: ['move', 'jump', 'until', 'ifelse'], conditions: ['crate_ahead', 'path_ahead'], par: 4, limit: 6,
        hint: 'repeat until at the flag → if crate ahead: jump, else: move forward.',
        map: parseMap(['...F...', '..WCW..', '..WBW..', '..W.W..', '..WCW..', '..WBW..', '..W^W..']),
      },
      {
        id: 'lasers', title: 'Laser timing', concept: 'Waiting for the right moment',
        intro: ['Lasers blink on and off. Walk into one while it’s on and… zap!', 'New block: “wait” stands still for one beat. If a laser is ahead, wait — otherwise move.'],
        goals: { flag: true }, blocks: ['move', 'wait', 'until', 'ifelse'], conditions: ['laser_ahead', 'path_ahead'], par: 4, limit: 6,
        hint: 'repeat until at the flag → if laser ahead: wait, else: move forward.',
        map: parseMap(['...F...', '..WlW..', '..WLW..', '..W.W..', '..WLW..', '..W.W..', '..W^W..']),
      },
      {
        id: 'everywhere', title: 'One program, three labs', concept: 'Programs that adapt',
        intro: ['Your program will be tested on three different labs — it has to work on all of them!', 'Don’t write steps for one map. Write rules that work anywhere.'],
        goals: { flag: true, collect: true }, blocks: ['move', 'jump', 'until', 'ifelse'], conditions: ['crate_ahead', 'path_ahead'], par: 4, limit: 6,
        hint: 'The crate hopper rule still works: if crate ahead, jump — else move — until the flag.',
        map: parseMap(['...F...', '..WBW..', '..WCW..', '..W.W..', '..WBW..', '..WCW..', '..W^W..']),
        variants: [
          parseMap(['...F...', '..WCW..', '..WBW..', '..WCW..', '..W.W..', '..W.W..', '..W^W..']),
          parseMap(['...F...', '..W.W..', '..WBW..', '..WCW..', '..WBW..', '..WCW..', '..W^W..']),
        ],
      },
    ],
  },
  {
    id: 'events', world: 'night', title: 'Events', color: '#4c5fd5', learn: 'When… happens', emoji: '🌙',
    summary: 'Events are little programs that wait for something to happen — like bumping into a mushroom — and react straight away.',
    lessons: [
      {
        id: 'bounce', title: 'Bump and turn', concept: 'Event handlers',
        intro: ['It’s dark! Walk until every firefly is caught.', 'New block: “when I bump into something” runs on its own every time you hit a wall — use it to turn.'],
        goals: { collect: true }, blocks: ['move', 'turn', 'until', 'onBump'], par: 4, limit: 5,
        hint: 'Start: repeat until no items left → move forward. Event: when I bump into something → turn right.',
        map: parseMap(['...Y...', '.......', '.......', 'Y......', '......Y', '.......', '^..Y...']),
      },
      {
        id: 'garden', title: 'Firefly garden', concept: 'Two events at once',
        intro: ['The mushrooms guide your path. Bump → turn left.', 'Bonus: “when I collect something” lets you celebrate every firefly with a “say”.'],
        goals: { collect: true }, blocks: ['move', 'turn', 'until', 'say', 'onBump', 'onCollect'], par: 4, limit: 7,
        hint: 'Start: repeat until no items left → move. When I bump → turn left. (Optional: when I collect → say “Got one!”)',
        map: parseMap(['.......', '...M...', 'MY.....', '...Y...', '.......', '.Y.....', '...^...']),
      },
    ],
  },
  {
    id: 'variables', world: 'farm', title: 'Variables', color: '#d98a0b', learn: 'Counting & memory', emoji: '🌾',
    summary: 'A variable is a box with a name that remembers a value. Use it to count carrots, keep score or decide when to stop.',
    lessons: [
      {
        id: 'three', title: 'Exactly three', concept: 'Counting with a variable',
        intro: ['The market wants exactly 3 carrots — not 2, not 4. Carrots are in different places on every farm.', 'Use “count” to remember how many you’ve harvested, and stop when it reaches 3.'],
        goals: { harvest: 3 }, blocks: ['move', 'harvest', 'set', 'change', 'untilCount', 'if'], conditions: ['carrot_here'], par: 6, limit: 7,
        hint: 'set count to 0 → repeat until count = 3 → (move, if carrot here → (harvest, change count by 1)).',
        map: parseMap(['.......', '...K...', '...K...', '.......', '...K...', '...K...', '...^...']),
        variants: [
          parseMap(['...K...', '...K...', '.......', '...K...', '.......', '...K...', '...^...']),
          parseMap(['...K...', '...K...', '...K...', '...K...', '.......', '.......', '...^...']),
        ],
      },
      {
        id: 'market', title: 'Market report', concept: 'Remembering & reporting',
        intro: ['Harvest every carrot on the way to the flag, then tell the farmer how many you got.', 'The number changes on every farm — your variable will remember it for you.'],
        goals: { flag: true, harvest: 'all', sayCount: true }, blocks: ['move', 'harvest', 'set', 'change', 'until', 'if', 'sayCount'], conditions: ['carrot_here'], par: 7, limit: 8,
        hint: 'set count to 0 → repeat until at the flag → (move, if carrot here → (harvest, change count by 1)) → say count.',
        map: parseMap(['...F...', '...K...', '.......', '...K...', '...K...', '.......', '...^...']),
        variants: [
          parseMap(['...F...', '.......', '...K...', '.......', '.......', '...K...', '...^...']),
          parseMap(['...F...', '...K...', '...K...', '...K...', '...K...', '...K...', '...^...']),
        ],
      },
    ],
  },
  {
    id: 'functions', world: 'snow', title: 'Functions', color: '#2fb6a3', learn: 'Your own blocks', emoji: '🏔️',
    summary: 'Teach your explorer a brand-new move by giving a group of blocks a name. Then use it again and again with one block.',
    lessons: [
      {
        id: 'newmove', title: 'Teach a new move', concept: 'Defining a function',
        intro: ['No loops here! Climb the snowy stairs and collect the gifts.', 'Use “define” to make a move called “step up”, then use it as many times as you like.'],
        goals: { flag: true, collect: true }, blocks: ['move', 'turn', 'define', 'call'], par: 10, limit: 12,
        hint: 'define step up → move, turn right, move, turn left. Then: step up ×5 under the start block.',
        map: parseMap(['NN...NN', '.....F.', '....G..', 'N.....N', '..G....', '....N..', '^......']),
      },
      {
        id: 'ice', title: 'Slippery slope', concept: 'Thinking ahead',
        intro: ['Ice is slippery: step on it and you slide until you reach snow.', 'One step can take you a long way! Grab every gift around the frozen lake — and try wrapping your move in your own block.'],
        goals: { collect: true }, blocks: ['move', 'turn', 'repeat', 'define', 'call'], par: 3, limit: 6,
        hint: 'repeat 3 times → move forward, turn right. (Each “move” slides you to the next corner.)',
        map: parseMap(['.......', '.......', '.GIIG..', '.IWWI..', '.IWWI..', '.^IIG..', '.......']),
      },
    ],
  },
  {
    id: 'javascript', world: 'space', title: 'Blocks → JavaScript', color: '#2c3a6b', learn: 'Real code', emoji: '🚀',
    summary: 'See how your blocks translate into JavaScript, the language used to make websites interactive.',
    lessons: [
      {
        id: 'hellopy', title: 'Hello, JavaScript', concept: 'Blocks are code',
        intro: ['Open the JavaScript preview to see your movement blocks as function calls.', 'Collect the stars and dock at the beacon. Watch the highlighted line as your rover runs.'],
        goals: { flag: true, collect: true }, blocks: ['move', 'turn'], par: 6,
        hint: 'move, move, turn right, move, move, move.',
        map: parseMap(['.......', '..O....', '.......', '..*.*F.', '..*....', '..^....', '.......']),
      },
      {
        id: 'forloop', title: 'for loops', concept: 'repeat → for loop',
        intro: ['In JavaScript, “repeat 5 times” becomes “for (let i = 0; i < 5; i++)”.', 'The code inside the braces runs on each turn through the loop.'],
        goals: { flag: true, collect: true }, blocks: ['move', 'turn', 'repeat'], par: 2, limit: 3,
        hint: 'repeat 6 times → move forward.',
        map: parseMap(['...F...', '..O*O..', '..O.O..', '..O*O..', '..O.O..', '..O*O..', '..O^O..']),
      },
      {
        id: 'rover', title: 'Rover brain', concept: 'while + if / else',
        intro: ['In the JavaScript preview, “repeat until” becomes a while loop, and “if / else” works just like in blocks.', 'Steer the rover through the asteroid field using its sensors.'],
        goals: { flag: true }, blocks: ['move', 'turn', 'until', 'ifelse'], conditions: ['path_ahead', 'blocked_ahead'], par: 4, limit: 6,
        hint: 'repeat until at the flag → if path ahead: move, else: turn right.',
        map: parseMap(['.......', '.O.....', '......O', '..OOO..', '..OOO..', '.....F.', '.^.....']),
      },
    ],
  },
]

export const sandboxLesson: Lesson = {
  id: 'sandbox', title: 'Your own level', concept: 'Everything you learned',
  intro: ['Pick a world, switch to Build to design a level, then Code to solve it.'],
  goals: { flag: true, collect: true },
  blocks: ['move', 'turn', 'jump', 'wait', 'plant', 'harvest', 'say', 'repeat', 'until', 'if', 'ifelse', 'onBump', 'onCollect', 'set', 'change', 'ifCount', 'untilCount', 'sayCount', 'define', 'call'],
  par: 99,
  hint: 'Place a flag and some items first — then write a program that collects them all.',
  map: parseMap(['.......', '..A.F..', '.......', '..R.A..', '.......', '...^...', '.......']),
}

export const lessons = courses.flatMap((course) => course.lessons.map((lesson) => ({ ...lesson, course })))
export type LessonEntry = (typeof lessons)[number]
export const lessonById = (id: string) => lessons.find((lesson) => lesson.id === id) ?? lessons[0]

export function starsFor(lesson: Lesson, blocks: number) {
  if (lesson.id === sandboxLesson.id) return 3
  return blocks <= lesson.par ? 3 : blocks <= lesson.par + 2 ? 2 : 1
}
