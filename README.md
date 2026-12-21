# Sprout 🌱 — learn to code by building a world

Sprout is a playful, game-like way to learn programming. Instead of typing code, people snap colourful
blocks together and watch them come alive in a 3D world. It is for everyone who is curious — beginners,
kids, parents, teachers and teams.

The product has two parts:

| Route | What it is |
|---|---|
| `/` | **Sprout Island** — the landing page. A walkable 3D island that explains what Sprout is. Visitors build the island themselves with blocks. |
| `/meadow` (alias `/playground`) | **The Playground** — interactive coding courses. You program your own explorer on a grid island, and there is a free-play mode with Build and Code. |

---

## Quick start

```bash
npm install
npm run dev       # http://localhost:5173
npm run build     # type-check (tsc) + production build into dist/
npm run preview   # serve the production build
```

Tech stack: **React 19**, **TypeScript**, **Vite 6**, **three.js** through **@react-three/fiber**
for the 3D, **Blockly 13** for the block editors, and **lucide-react** for icons. Fonts are
Bricolage Grotesque (display), DM Sans (body) and JetBrains Mono (labels).

---

## 1. Sprout Island — the landing page (`/`)

The landing page *is* the map, inspired by game-like sites such as kodeclubs.com and alessiobiscotto.com.
There is no separate "classic" landing page: every piece of information lives in a place on the island.

### Visitor flow

1. **Intro screen.** A slowly rotating aerial view of the island, with *“Welcome to Sprout island.”* and three ways in:
   - **Press to start exploring**: leads to the avatar creator, then the island.
   - **Just watch it build**: the island builds itself, block by block.
   - **See all places**: a plain, readable list of everything (for people who prefer reading).
2. **Create your explorer.** Name, colour, hat (none, cap, beanie, sprout, crown, headphones) and face (happy, cool, wink).
   The camera is a close-up in the world. Anything between the camera and the character is clipped away, and the ground is never clipped.
3. **Explore.** Walk around, click the floating labels to read about each place, and build the island with blocks.

### Places (the content)

The island text and course list live in `src/world/places.ts`.

| # | Place | Area | Explains |
|---|---|---|---|
| 1 | Welcome Gate | Arrival Beach | What Sprout is, and that it is for everyone |
| 2 | Block Workshop | Learning Quarter | How blocks work (sequences, events) |
| 3 | Robot Lab | Learning Quarter | What you learn: logic, loops, sensors, debugging |
| 4 | Quest Arena | Arena Hill | Interactive courses, XP, levels and badges, with a course list |
| 5 | School House | The Village | For teachers and teams |
| 6 | Parents’ Café | The Village | Safety, progress reports and pricing |
| 7 | Showcase Park | North-east | Community: share and remix |
| 8 | Meadow Portal | Sky islet | Start building, which leads to the Playground |

Each place starts as a **construction site** (dashed ring, cones, floating block, 🔒 label). Snapping its block
into **“when the island wakes up”** builds it with a pop and dust puff. Its full **compound** appears too:
plaza pad, flower beds, sports courts, crane, swings and so on. Building a place also unlocks its info card.

Label states: 🔒 construction site, **!** built but not yet read, ✓ read.

### Island blocks

The editor slides in from the left (**B** key or the *Blocks* button). Toolbox categories:

- **Learn**: Welcome Gate, Block Workshop, Robot Lab, Quest Arena.
- **Community**: School House, Parents’ Café, Showcase Park, Meadow Portal.
- **Life**: invite friends (wandering islanders), release butterflies, set the time (day / sunset / night).

Most place blocks have an option that changes the building: the gate sign text, the workshop paint colour,
the number of robots, the arena flag colour, the school bell, the café awning, the park fountain and the portal glow.

Custom (non-Blockly-looking) UI: an icon rail with progress badges and a "next" sparkle, a **compost bin**
instead of the trash can, and a **garden-tools dock** with undo, redo, zoom, find-start and tidy.

### Geography (`src/world/terrain.ts`)

All island geography is pure math, shared by the 3D scene, the minimap and the characters:

- Irregular coastline with a rocky underside, plus a separate **portal islet** reached by a rope **sky bridge**.
- A **river** across the island with waterfalls off both edges. **Bridges** are generated automatically wherever a path crosses it.
- **Arena Hill** with pine trees, a **lily pond** with a duck, a **beach** with palms, a lighthouse, a windmill, a hot-air balloon, signposts, three plazas (block statue, gazebo, clock tower), a lamp-lit avenue and a running trail.
- `S` (default `1.3`) scales the whole island.
- `walkable()`, `heightAt()` and `route()` handle walking. Click-to-walk follows the paths and bridges and never crosses water.

### Controls

| Input | Action |
|---|---|
| **W A S D** / arrows | Walk (relative to the camera) |
| Click the grass | Walk there (routed along paths and bridges) |
| Click a label or place | Walk there and open its info card |
| **E** | Read the nearby place, or enter the portal |
| **Right-drag** / **wheel** | Orbit the camera / zoom |
| **M** | Open or close the large island map (click a place to travel there) |
| **B** | Show or hide the blocks |
| **Esc** | Close the map, list, card or blocks |

### Game layer

- Quest card with levels Seed → Sprout → Bloom → Grove → Gardener, and an 8-segment progress bar.
- Toasts: *Built: …*, plus achievements (*First brick*, *Architect*, *Curious mind*, *Explorer*, *Looking sharp*, *It’s alive!*, *Island complete*).
- Confetti when the island is complete. Walking into the glowing portal leads to the Playground.
- Synthesized sound effects with a mute toggle. No audio files are downloaded.

---

## 2. The Playground — interactive courses (`/meadow`)

A small floating island with a **7×7 grid**. You create a *new* coder (saved separately from the island
explorer) and program them with blocks. Every course takes place in its **own world**, with its own look,
gear for your coder, and a new mechanic, so each step feels new.

### The seven worlds

| # | World | Course (big idea) | Gear | What’s new there |
|---|---|---|---|---|
| 1 | 🌿 Meadow | First steps: **sequences** | — | walk, turn, collect apples, reach the flag |
| 2 | 🏖️ Sunny Beach | **Loops**: repeat | sun hat | `plant a flower` on sandy spots, shells, nested loops |
| 3 | 🤖 Robot Lab | **Decisions**: if / else | goggles | vision-cone **scanning**, crates to jump, **blinking lasers** + `wait`, one program tested on **3 different maps** |
| 4 | 🌙 Night Forest | **Events**: when … happens | lantern | `when I bump into something`, `when I collect something`, glowing fireflies and mushrooms |
| 5 | 🌾 Harvest Farm | **Variables**: counting & memory | straw hat | `set` / `change count`, `harvest`, `say count`, a live **count** box on screen |
| 6 | 🏔️ Snowy Peaks | **Functions**: your own blocks | scarf | `define step up` + call it, **slippery ice** that slides you |
| 7 | 🚀 Space Station | **Blocks → Python** | space helmet | a live **Python panel** (`main.py`) that highlights the running line |
| ✦ | 🛠️ Free play | Build + code | — | design your own level in any unlocked world |

The **Worlds** button opens a course map: an archipelago with one island per world, star totals and locks.
Finishing a world shows a **“World complete”** screen with the next world as a teaser (“New world unlocked”).

### Modes

- **Code**: drag blocks from the always-open flyout and snap them under **“when ▶ Run is pressed”**, then press **Run**.
  - The coder walks, turns, jumps, slides, waits, plants, harvests, scans, bumps and talks.
  - The block being run is highlighted, and so is the matching line in the Python panel.
  - Controls: Stop, Reset, and speed (1×, 2×, ½×).
- **Build** (Free play only): pick a world, then place that world’s items (apples, shells, plant spots, batteries, crates, lasers, fireflies, mushrooms, carrots, gifts, ice, snowmen, stars, asteroids) plus a flag and the start tile.

### Blocks

| Group | Blocks |
|---|---|
| Move | move forward, turn right / left, jump over, wait a beat |
| Actions | plant a flower, harvest, say “…” |
| Events | when I bump into something, when I collect something |
| Variables | set count to N, change count by N, say count |
| Loops | repeat N times, repeat until (at the flag / no items left), repeat until count = N |
| Decisions | if …, if … else …, if count = N. Conditions are offered per lesson: path / blocked / rock / crate / laser / item ahead, path left / right, carrot here |
| My moves | define *step up / my move / zigzag*, then use it as a block |

Each lesson only shows the blocks it teaches.

### Courses & lessons (20 + free play)

| World | Lessons |
|---|---|
| Meadow | Hello explorer · Turn the corner · Apple snack |
| Beach | The long boardwalk · Flower fence · Dune staircase · Lagoon garden |
| Robot Lab | Follow the cables · Crate hopper · Laser timing · One program, three labs |
| Night Forest | Bump and turn · Firefly garden |
| Farm | Exactly three (3 maps) · Market report (3 maps) |
| Snowy Peaks | Teach a new move · Slippery slope |
| Space | Hello, Python · for loops · Rover brain |

Each lesson has:
- a card with *what you’ll learn*, the goals and a hint;
- **stars**: 3 for solving it in the target number of blocks, 2 for up to 2 blocks more, 1 otherwise;
- in some lessons, a **block limit** that pushes towards loops, events and functions.

Lessons unlock one by one; Free play is always open. Total stars give a rank: Seedling → Sprout → Coder → Builder → Inventor → Wizard → Legend.

### Adding a lesson

Add an entry to a course in `src/playground/levels.ts`. Maps are drawn as 7 lines of text:

```ts
map: parseMap([
  '...F...',   // .  ground   R rock    T tree     W water    A apple   F flag
  '..WlW..',   // S  shell    P plant spot          B battery  C crate   L / l laser (two phases)
  '..WLW..',   // Y  firefly  M mushroom            K carrot   G gift    N snowman
  '..W.W..',   // I  ice      *  star   O asteroid
  '..WLW..',   // ^ > v <  the coder’s start and direction
  '..W.W..',
  '..W^W..',
]),
```

Also set:
- `blocks`: the allowed blocks;
- `conditions` (optional): the “if” options to offer;
- `goals`: any of `flag`, `collect`, `plant`, `harvest: N | 'all'`, `sayCount`;
- `par`: blocks for 3 stars, and optionally a `limit`;
- `variants` (optional): extra maps the same program must also solve.

The interpreter (`src/playground/interpreter.ts`) is pure TypeScript with no Blockly, so solutions can be
checked headlessly. Every built-in lesson, including all its map variants, has been verified to be solvable at its `par`.

---

## Project structure

```
src/
  main.tsx              entry: fonts, global styles, <Root/>
  Root.tsx              tiny router: "/" → island, "/meadow" | "/playground" → Playground (lazy)
  router.ts             navigate() + usePath() (History API)
  models.tsx            shared low-poly models: Robot, Apple, Tree, Rock
  styles.css            base/reset styles only

  landing/              Sprout Island UI
    LandingBuilder.tsx  intro, avatar, HUD, pins, info cards, blocks drawer, map, achievements, list view
    blocks.ts           island block definitions, toolbox, read workspace → IslandModel, makeTheme()
    compost.ts          custom Blockly delete area (the compost bin)
    landing.css         the toy-style design system (.toy-btn, HUD, drawer, cards, pins…)

  world/                3D island
    World.tsx           canvas, player controller, camera rig, pins tracker, quality tiers, close-up clipping
    terrain.ts          island shape, river, hill, pond, paths, bridges, walkable/height/route
    Terrain.tsx         ground mesh, water, bridges, scenery, landmarks, plazas
    Buildings.tsx       the 8 buildings, their compounds, and the construction sites
    places.ts           place content (texts, chips, courses, CTAs) and positions
    Avatar.tsx          the explorer character (hats, faces, walk / idle / blink / wave)
    AvatarCreator.tsx   shared “create your explorer” panel
    Life.tsx            wandering islanders + butterflies
    Minimap.tsx         corner map, expandable with M
    labels.ts           canvas-texture helpers for signs and fonts
    sfx.ts              synthesized sound effects + mute

  playground/           Interactive courses
    Playground.tsx      UI: lesson card, controls, results, world-complete, Python panel, count box, build tools
    Scene.tsx           3D grid island per world: scenery, items, lasers, explorer animation + scan cone
    themes.ts           the 7 worlds: sky, colours, lighting, gear
    CourseMap.tsx       the archipelago course map
    codeBlocks.ts       Blockly blocks, per-lesson toolbox, workspace → program, program → Python
    interpreter.ts      pure step-by-step interpreter (events, ice, lasers, handlers, functions, loop guard)
    levels.ts           worlds, courses, lessons, ASCII maps, star rules
    playground.css      Playground-specific styles
```

---

## Design language

- **Toy / sticker UI:** thick dark outlines (`#1b211d`), hard drop shadows, buttons that press in, cream panels (`#fbf6e9`).
- **Palette:** lime `#c5ef5a`, blue `#3f7fe0` / `#4f8ff0`, yellow `#f2b632`, coral `#ff8a5b`, lilac `#a58bff`, green `#4f9e2c`.
- **3D:** low-poly, flat-shaded, a soft sky gradient and floating islands with rocky undersides.
- Blockly is themed with the same outlines and font (`makeTheme()` in `src/landing/blocks.ts`).

---

## Performance & accessibility

- Trees, flowers, path stones, lamps and dashed rings are **instanced meshes** to keep draw calls low.
- **Automatic quality levels**: if the frame rate stays under 30 fps, the island turns off shadows and lowers resolution, then hides flowers, rocks, clouds and butterflies. Force a level with `?quality=0|1|2`.
- *See all places* gives a plain, readable version of all the content, which is also the WebGL fallback.
- `prefers-reduced-motion` disables UI animations. Labels and buttons are real buttons with accessible names.

---

## Saved data (localStorage)

| Key | Contents |
|---|---|
| `sprout.island.v1` | island blocks workspace |
| `sprout.look` | island explorer look |
| `sprout.read` | places already read |
| `sprout.achievements` | unlocked achievements |
| `sprout.muted` | sound on/off |
| `sprout.pg.look` | Playground coder look |
| `sprout.pg.lesson` | last opened lesson |
| `sprout.pg.stars` | stars per lesson |
| `sprout.pg.sandbox.v2` | Free-play level design (world + map) |
| `sprout.pg.code.<lessonId>` | blocks workspace per lesson |

Reset everything with `localStorage.clear()` in the browser console, or use the in-app **Reset** buttons.

---

## Known limitations & next steps

- Content can only be read inside the browser. A pre-rendered HTML version is needed so search engines can index the island.
- First load is about 540 KB of compressed JavaScript; Blockly is a separate chunk that the browser can cache.
- Very slow devices step down quality levels but never fall back to the plain page automatically.
- The phone layout (bottom-sheet drawers, tap to walk) exists but hasn't been fully tested on real devices.
- Suggested next steps:
  - More lessons per world, and typing real Python in the Space world.
  - Share and remix Free-play levels.
  - Accounts and progress sync, a teacher dashboard and real pricing.
