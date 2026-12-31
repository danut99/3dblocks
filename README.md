# Blokvale 🌱 — learn to code by building a world

Track open improvements and verified fixes in the [Blokvale improvement checklist](SPROUT-CHECKLIST.md).

Blokvale is a playful, game-like way to learn programming. Instead of typing code, people snap colourful
blocks together and watch them come alive in a 3D world. It is for everyone who is curious — beginners,
kids, parents, teachers and teams.

The product has two parts:

| Route | What it is |
|---|---|
| `/` | **Blokvale Island** — the landing page. A walkable 3D island that explains what Blokvale is. Visitors build the island themselves with blocks. |
| `/meadow` (aliases `/meadow/courses` and `/playground`) | **Meadow** — browse coding courses and select a lesson. |
| `/meadow/lessons/:id` | **The Playground** — program your explorer on a grid island. |
| `/atelier` | **Atelier** — create your own maps and program them with blocks. |

---

## Quick start

Use Node.js 22 or later.

```bash
npm install
npm run dev       # http://localhost:5173
npm run build     # type-check (tsc) + production build into dist/
npm run preview   # preview the production build locally
npm start         # serve the built app and project API (default port 4173)
```

Tech stack: **React 19**, **TypeScript**, **Vite 6**, **three.js** through **@react-three/fiber**
for the 3D, **Blockly 13** for the block editors, and **lucide-react** for icons. Fonts are
Bricolage Grotesque (display), DM Sans (body) and JetBrains Mono (labels).

---

## Accounts and playtest tracking

Run `npm run dev:mock-auth` and open `http://127.0.0.1:5289` to try sign-in with a local test account. Click **Sign in with Google**, then open **Account**. Reload to check the session persists, then choose **Sign out** and check that the sign-in button returns. You can also start from a locked Arena puzzle to check that sign-in returns you to the puzzle. The mock uses a fake account and empty cloud lists. Testing real Google OAuth or cloud saves requires a Supabase project.

Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` in the development and production build environments. See `.env.example`.

Run [the account and events migration](supabase/migrations/202612270005_keep_accounts_and_guest_events.sql) in the Supabase SQL Editor. The same file sets up a new project or upgrades a project with the earlier schema. On upgrade it preserves Auth accounts, character names, playtest events, cloud projects, share links and challenge solves. It renames the old feature tables and removes the separate playtest player table after migrating character names. It replaces the older account migration files in this repo. Then apply [the custom Friend Challenges migration](supabase/migrations/202612270006_custom_friend_challenges.sql) to enable custom boards and stored replay programs. Apply [the Friend Challenge maps migration](supabase/migrations/202612270007_friend_challenge_maps.sql) next for the four map templates and the expanded coding toolbox. Then apply [the Friend Challenge details migration](supabase/migrations/202612270008_friend_challenge_details.sql) for custom goals, block limits and character messages.

Configure [Google sign-in](https://supabase.com/docs/guides/auth/social-sign-in/auth-google). Use the Supabase callback URL as the redirect URI in Google Cloud. In Supabase Auth, set the Site URL to `https://blokvale.com` and allow the site root, `/meadow`, `/arena`, `/atelier` and `/challenges` on your deployed origin and on your local origin if testing sign-in locally.

Guests can play the first two Meadow lessons. Signing in with Google from Meadow adds those lesson stars to the account and opens the rest of the course in order.

Enable **Allow anonymous sign-ins** in Supabase Auth to associate playtest events with guest accounts. See all accounts in **Authentication → Users**, or query the private `public.blokvale_users` view for account details and character names. `public.blokvale_playtest_events` is the event table. Its optional `player_id` references the Auth account, and `session_id` groups activity from a playtest visit.

My Projects saves editable drafts in the browser and offers an explicit cloud save for signed-in accounts. `blokvale_projects` holds private saves. `blokvale_project_shares` holds snapshots playable by link. Friend Challenges uses `blokvale_challenges` for puzzle links and `blokvale_challenge_solves` for private creator results. `blokvale_lesson_progress` stores a registered account's best stars for each lesson. Guests keep lesson progress in their browser.

### Arena and Friend Challenge events

In the deployed project's Supabase SQL Editor, check `public.blokvale_puzzle_events` for puzzle opens, runs and solves. A signed-out visitor has a `session_id` and can have a null `player_id`. An Indie Hackers comment supplies no in-game identity. `blokvale_challenge_solves` gets a row only when someone uses **Send my solve** on a shared challenge.

```sql
select recorded_at, puzzle_source, puzzle_id, event_name, block_count,
       session_id, player_id
from public.blokvale_puzzle_events
where recorded_at >= now() - interval '7 days'
order by recorded_at desc, id desc
limit 100;
```

Broken Bridge is `warmup` / `friend-bridge`. Shared Friend Challenges use `friend` and the UUID from the link. Timestamps are stored as `timestamptz`.

### Main island and lesson events

Use the Supabase SQL Editor to compare distinct playtest sessions by milestone and see total runs per lesson.

```sql
select event_name, lesson_id,
       count(distinct session_id) as sessions,
       count(*) as events
from public.blokvale_playtest_events
group by event_name, lesson_id
order by event_name, lesson_id;
```

To see how many of the eight main-island buildings testers constructed, group sessions by the number of distinct buildings built. A building taken down and rebuilt counts once in that session. For a playtest of the full island, filter to events collected after deploying the all-building tracking.

```sql
with island_sessions as (
  select session_id,
         count(distinct event_name) filter (where event_name like '%\_built') as buildings_built
  from public.blokvale_playtest_events
  where event_name = 'exploration_started' or event_name like '%\_built'
  group by session_id
)
select buildings_built, count(*) as sessions
from island_sessions
group by buildings_built
order by buildings_built;
```

For the first Meadow lesson, count each player's runs through their first successful run.

```sql
with first_solve as (
  select session_id, min(id) as solve_id
  from public.blokvale_playtest_events
  where lesson_id = 'hello' and event_name = 'lesson_solved'
  group by session_id
)
select count(run.id) as runs_to_solve
from first_solve solve
left join public.blokvale_playtest_events run
  on run.session_id = solve.session_id and run.id < solve.solve_id
  and run.lesson_id = 'hello' and run.event_name = 'lesson_run'
group by solve.session_id;
```

## 1. Blokvale Island — the landing page (`/`)

The landing page *is* the map, inspired by game-like sites such as kodeclubs.com and alessiobiscotto.com.
There is no separate "classic" landing page: every piece of information lives in a place on the island.

### Visitor flow

1. **Intro screen.** “Welcome to Blokvale.” appears above the rotating island.
   - **Start exploring** opens the avatar creator for new players. Returning players can continue exploring their island.
   - **Start coding lessons** opens Coding Foundations in Meadow.
   - **Create your own island** opens the new project templates in Atelier.
   - **Menu** contains **Watch it build** and **See all places**. The read-only demo returns to your island automatically. Choose **Stop** or **Back to my island** to return early. The directory lists all eight places and their activities.
2. **Create your explorer.** Name, colour, hat (none, cap, beanie, sprout, crown, headphones) and face (happy, cool, wink).
   The camera is a close-up in the world. Anything between the camera and the character is clipped away, and the ground is never clipped.
3. **Build your first gate.** After **Let’s go!**, Pip meets new players on an empty island. Drag the blue Welcome Gate block into the green start block or choose **Snap it for me**. Enter the gate’s name in the same panel before you snap the block, or edit the name afterward and watch the sign update.
4. **Walk to the Meadow Portal.** Confirm the island name with **Walk to Meadow Portal**. Follow the golden trail with WASD or the arrow keys, click the ground or click the yellow flag to follow the road to the entrance.
5. **Open the coding lessons and keep building.** Snap in the Meadow Portal block, then choose **Keep building** to walk to the Block Workshop or **Try coding lessons** to enter Meadow. Returning from Meadow resumes the tour at the next unfinished stop. Repaint the Workshop roof, then visit the Atelier for projects and free exploration before building the rest of the island.
6. **Bring the island to life.** After the last building, Pip shows how to release butterflies, invite friends and change the time of day. Each block takes effect as soon as it snaps in. If the island is already built, open **Menu → Island life tour**.

The tutorial saves each step in this browser. **Skip tutorial** returns to the island and keeps anything already built. With a saved gate and unfinished stops, choose **Menu → Resume island tour** on the welcome screen. **Menu → Replay tutorial** lets you practice the first gate on a separate island. The practice gate and its name never replace the saved island.

### Places (the content)

The island text and course list live in `src/world/places.ts`.

| # | Place | Area | Explains |
|---|---|---|---|
| 1 | Welcome Gate | Arrival Beach | What Blokvale is, and that it is for everyone |
| 2 | Block Workshop | Learning Quarter | How blocks work (sequences, events) |
| 3 | Atelier | Learning Quarter | Build, save, and play test your own projects |
| 4 | Meadow Portal | Sky islet | Browse and resume guided coding courses |
| 5 | Quest Arena | Arena Hill | Replayable coding puzzles with personal bests |
| 6 | Clubhouse | The Village | Planned private groups and shared challenges for friends, clubs and classes |
| 7 | Village Café | The Village | Planned public discussions for coding questions, hints and tips |
| 8 | Showcase Park | North-east | Visit the fountain and little gallery |

Each place starts as a **construction site** (dashed ring, cones, floating block, 🔒 label). Snapping its block
into **“when the island wakes up”** builds it with a pop and dust puff. Its full **compound** appears too:
plaza pad, flower beds, sports courts, crane, swings and so on. Building a place also unlocks its info card.

Label states: 🔒 construction site, **!** built but not yet read, ✓ read.

### Island blocks

The editor slides in from the left (**B** key or the *Blocks* button). Toolbox categories:

- **Learn**: Welcome Gate, Block Workshop, Atelier, Quest Arena.
- **Community**: Meadow Portal, Clubhouse, Village Café, Showcase Park.
- **Life**: invite friends (wandering islanders), release butterflies, set the time (day / sunset / night).

Most place blocks have an option that changes the building: the gate sign text, the workshop paint colour,
the number of prototypes, the arena flag colour, the Clubhouse bell, the café awning, the park fountain and the portal glow.

Custom (non-Blockly-looking) UI: an icon rail with progress badges and a "next" sparkle, a **compost bin**
instead of the trash can, and a **garden-tools dock** with undo, redo, zoom, find-start and tidy.

### Geography (`src/world/terrain.ts`)

All island geography is pure math, shared by the 3D scene, the minimap and the characters:

- Irregular coastline with a rocky underside, plus a separate **portal islet** reached by a rope **sky bridge**.
- A **river** crosses the island. **Bridges** are generated automatically wherever a path crosses it.
- **Arena Hill** with pine trees, a **lily pond** with a duck, a **beach** with palms, a lighthouse, a windmill, a hot-air balloon, signposts, three plazas (block statue, gazebo, clock tower), a lamp-lit avenue and a running trail.
- `S` (default `1.3`) scales the whole island.
- Clicking a building or its label follows the paths and bridges to the entrance. Short ground clicks can go directly across clear land. The expanded map offers instant travel.
- Run `node tests/island-walk.mjs` after changing roads, buildings or scenery. It checks road clearance, every pair of entrances, the guided route and approaches from beside lamps, seats and landmarks.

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

## 2. Meadow — interactive courses (`/meadow`)

Open Meadow to browse the world map, then start or continue a lesson in the Playground.

A small floating island with a **7×7 grid**. You program your Blokvale Island explorer with blocks.
If you open a course before creating an island explorer, it uses your saved Playground coder or a default explorer.
Every course takes place in its **own world**, with its own look, gear for your explorer, and a new mechanic.

### The seven worlds

| # | World | Course (big idea) | Gear | What’s new there |
|---|---|---|---|---|
| 1 | 🌿 Meadow | First steps: **sequences** | — | walk, turn, collect apples, reach the flag |
| 2 | 🏖️ Sunny Beach | **Loops**: repeat | sun hat | `plant a flower` on sandy spots, shells, nested loops |
| 3 | 🤖 Robot Lab | **Decisions**: if / else | goggles | vision-cone **scanning**, crates to jump, **blinking lasers** + `wait`, one program tested on **3 different maps** |
| 4 | 🌙 Night Forest | **Events**: when … happens | lantern | `when I bump into something`, `when I collect something`, glowing fireflies and mushrooms |
| 5 | 🌾 Harvest Farm | **Variables**: counting & memory | straw hat | `set` / `change count`, `harvest`, `say count`, a live **count** box on screen |
| 6 | 🏔️ Snowy Peaks | **Functions**: your own blocks | scarf | `define step up` + call it, **slippery ice** that slides you |
| 7 | 🚀 Space Station | **Blocks → JavaScript** | space helmet | a live **JavaScript panel** (`main.js`) that highlights the running line |

The **Worlds** button opens **Coding Foundations**, with the course map and the selected world's lessons. On small screens, a world picker sits above the lessons.
Finishing a world shows a **“World complete”** screen with the next world as a teaser (“New world unlocked”).

### Modes

- **Code**: drag blocks from the always-open flyout and snap them under **“on ▶ Run”**, then press **Run**.
  - The coder walks, turns, jumps, slides, waits, plants, harvests, scans, bumps and talks.
  - The block being run is highlighted, and so is the matching line in the JavaScript panel.
  - Controls: Stop, Reset, and speed (1×, 2×, ½×).
- **Build** (Atelier projects): pick a world, then place that world’s items (apples, shells, plant spots, batteries, crates, lasers, fireflies, mushrooms, carrots, gifts, ice, snowmen, stars, asteroids) plus a flag and the start tile.

### Projects and challenges

- **Play Arena** (`/arena`) has coding puzzles across four worlds. Start with bridges, jumps, a two-block loop and an If / Else puzzle that tests the same program on two maps. Later puzzles combine warp pads, switches, gates and mirrors that bounce beams. Select a tile to read its current state. Personal bests are saved separately from course stars.
- **Island Jam** (`/arena/jam`) posts a build brief and keeps submissions open for a limited time. Enter a 3D island saved in Atelier. When voting opens, play the entries and cast one vote per browser. Results appear when voting closes.
- **Atelier** (`/atelier`) saves named maps and Blockly programs in this browser. My Projects shows a map thumbnail, last-edited time, and Duplicate/Delete for each project. The previous Free Play sandbox appears as a draft if it was saved.
- **Island editor** (`/atelier/<id>`) uses the lesson layout: the 3D map fills the stage, the blocks live in a floating drawer you can resize (drag the splitter), widen, or hide, and a details card edits whatever you select. Click any island, bridge, character, or object on the map to select it, drag its handle to move it (the block's coordinates update), scroll to zoom, and drag empty water to pan. Blocks are grouped by island: each place, bridge and river sits inside the island block it is on, and moves to another island when you move it on the map (or drop its block into a different island). Islands have a shape (Organic, Round, Cove, Jagged), a terrain (Meadow, Flowers, Forest, Rocky), and a type (Main island, Cloudgarden, Lantern Marsh, Meadow, Sand, Snow). Pieces are grouped in tabs (Land & water, Nature, Story, Buildings, Sports & parks, Rules) in both the Add menu, which also has a search box, and the block toolbox. Buildings adds the main island's gate, workshop, atelier, arena, clubhouse, café, and portal plus a cottage, market stall, lighthouse (with a turning beam), windmill (with turning sails), and gazebo; Sports & parks has a football field, tennis court, playground, the park and fountain, benches, hedges, and flower beds. A River (animated water with sandy banks) blocks walking until you add a bridge over it, and a Road lays stepping stones and lamp posts like the avenue on the main island. New islands start bare, with no trees or flowers; pick a terrain to dress them. The ground has the landing island's patchy grass; the Grass terrain adds grass tufts across the island (no trees), and the Grass patch piece places a tuft wherever you like. A Pond (with lily pads and a paddling duck) blocks walking, and Butterflies flutter around the spot you place them. Each building stands on a colored round plot like the main island's places, at the same size. New islands are 48 × 38 and can grow to 80 × 80, with scenery spreading inward on bigger islands. Add your own Grove of trees, Flower bunch, or Boulders (with a radius) anywhere, and use Clear ground to remove the automatic scenery inside a circle. Each island also has a Scenery setting (None, Few, Normal, Lots) and a Shuffle button to rearrange it. Trees, flowers, rocks and bunches can be recoloured with ready-made swatches or any colour you pick; otherwise they take the look of the island they stand on. Drag any piece on the map to move it (it slides live and the blocks update when you let go); moving an island carries everything on it. Right-drag turns the view, in the editor and in Play test, and the wheel zooms. Buildings can be turned in 15° steps, and give a building a message to let players walk up and read it, like the places on the main island.

The project API runs with `npm run dev`, `npm run preview`, and `npm start`. Project snapshots and Island Jam entries and votes are stored in `.sprout-data/` by default. In production, set `SPROUT_PROJECT_DIR` to a persistent writable directory. Use `PORT` or `HOST` to change the server address.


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

### Courses & lessons (20 lessons)

| World | Lessons |
|---|---|
| Meadow | Hello explorer · Turn the corner · Apple snack |
| Beach | The long boardwalk · Flower fence · Dune staircase · Lagoon garden |
| Robot Lab | Follow the cables · Crate hopper · Laser timing · One program, three labs |
| Night Forest | Bump and turn · Firefly garden |
| Farm | Exactly three (3 maps) · Market report (3 maps) |
| Snowy Peaks | Teach a new move · Slippery slope |
| Space | Hello, JavaScript · for loops · Rover brain |

Each lesson has:
- a card with *what you’ll learn*, the goals and a hint;
- **stars**: 3 for solving it in the target number of blocks, 2 for up to 2 blocks more, 1 otherwise;
- in some lessons, a **block limit** that pushes towards loops, events and functions.

Lessons unlock one by one. Total stars give a rank: Seedling → Sprout → Coder → Builder → Inventor → Wizard → Legend.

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
  Root.tsx              routes for the island, Meadow course overview, lesson editor, and other activities
  router.ts             navigate() + usePath() (History API)
  models.tsx            shared low-poly models: Robot, Apple, Tree, Rock
  styles.css            base/reset styles only

  landing/              Blokvale Island UI
    LandingBuilder.tsx  intro, avatar, HUD, pins, info cards, blocks drawer, map, achievements, list view
    blocks.ts           island block definitions, toolbox, read workspace → IslandModel, makeTheme()
    compost.ts          custom Blockly delete area (the compost bin)
    landing.css         the toy-style design system (.toy-btn, HUD, drawer, cards, pins…)

  world/                3D island
    World.tsx           canvas, player controller, camera rig, pins tracker, quality tiers, close-up clipping
    terrain.ts          island shape, river, hill, pond, paths, bridges, walkable/height/route
    IslandTerrain.tsx   ground mesh, water, bridges, scenery, landmarks, plazas
    Buildings.tsx       the 8 buildings, their compounds, and the construction sites
    places.ts           place content (texts, chips, courses, CTAs) and positions
    Avatar.tsx          the explorer character (hats, faces, walk / idle / blink / wave)
    AvatarCreator.tsx   shared “create your explorer” panel
    Life.tsx            wandering islanders + butterflies
    Minimap.tsx         corner map, expandable with M
    labels.ts           canvas-texture helpers for signs and fonts
    sfx.ts              synthesized sound effects + mute

  playground/           Interactive courses
    Playground.tsx      UI: lesson card, controls, results, world-complete, JavaScript panel, count box, build tools
    Scene.tsx           3D grid island per world: scenery, items, lasers, explorer animation + scan cone
    themes.ts           the 7 worlds: sky, colours, lighting, gear
    CourseMap.tsx       the archipelago course map
    codeBlocks.ts       Blockly blocks, per-lesson toolbox, workspace → program, program → JavaScript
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
| `sprout.firstGate.v1` | gate step and sign, practice status, walking tour stop, position and block settings, or a completion marker |
| `sprout.look` | explorer look used on the island and in courses |
| `sprout.read` | places already read |
| `sprout.achievements` | unlocked achievements |
| `sprout.muted` | sound on/off |
| `sprout.pg.look` | custom Playground coder look and course fallback |
| `sprout.pg.lesson` | last opened lesson |
| `sprout.pg.stars` | stars per lesson |
| `sprout.pg.sandbox.v2` | legacy Free Play map, imported into Atelier |
| `sprout.atelier.layout.v1` | island editor drawer width and open state |
| `sprout.pg.code.<lessonId>` | blocks workspace per lesson |

On Blokvale Island, **Reset** asks before clearing the island blocks. Choose **Keep my island** or press Escape to cancel. Confirming **Reset island** preserves your explorer, course progress and other projects.

---

## Known limitations & next steps

- Content can only be read inside the browser. A pre-rendered HTML version is needed so search engines can index the island.
- First load is about 540 KB of compressed JavaScript; Blockly is a separate chunk that the browser can cache.
- Very slow devices step down quality levels but never fall back to the plain page automatically.
- The phone layout (bottom-sheet drawers, tap to walk) exists but hasn't been fully tested on real devices.
- Suggested next steps:
  - More lessons per world, and typing JavaScript in the Space world.
  - Accounts, progress sync, private groups, and public community discussions.
