# Blokvale improvement checklist

Desktop review · 24 December 2026 · Original test size 1366 × 768

Work down the list in priority order unless a task calls for a different focus. An unchecked item is open. Mark it `[x]` once the change works, then add a dated note beneath it describing what changed and how it was verified. For partial work, leave the box open and note what remains. Keep completed items here so we can track progress.

## Before inviting testers

### 1. Protect saved island progress

- [x] **1a. Keep the demo separate from the player's island.** Rename the Welcome Gate to SUNNY, run **Watch it build**, stop it and reload. The custom sign and the original blocks must survive. Repeat after letting the demo finish and after reloading mid-demo.
  - 24 December 2026 — Moved playback into a separate read-only Blockly workspace. Verified in desktop Chrome that Stop, Back to my island, full playback and mid-demo reload preserved the saved blocks. The full playback test included SUNNY, a sky-blue workshop, sunset and a loose block.
- [x] **1b. Protect Reset.** Let players cancel a reset or undo it without losing their work.
  - 24 December 2026 — Added a confirmation dialog with Keep my island focused by default. Verified in desktop Chrome that canceling with the button or Escape preserved the island after reload. Confirming cleared the island blocks and left the other saved data unchanged.

### 2. Make the first minute easy to understand

- [x] **2a. Give new players one clear task.** Keep character customization exactly as it is at the beginning. After the player clicks “Let’s go!”, guide them to build the Welcome Gate. Introduce the map, shortcuts and achievements gradually.
  - 24 December 2026 — Added Pip and a guided view after character creation. Checked in desktop Chrome that the first task hides extra controls, the workshop introduces quest progress, and normal controls return after building it or choosing free exploration.
  - 24 December 2026 — Extended the guided build through the Atelier. Verified at 1366 × 768 and 1024 × 768 that the Workshop now leads to the Atelier while extra controls stay hidden.
- [x] **2b. Show where the first block goes.** Keep the blue Welcome Gate block and green destination visible together before dragging. Highlight the empty slot and explain the action in one sentence.
  - 24 December 2026 — Added a two-block Blockly board with a pulsing slot, delayed hand hint and keyboard-accessible assistance. Tested a missed drop, a successful drag and “Snap it for me” with Enter.
- [x] **2c. Make the first build personal.** Invite the player to change BLOKVALE on the gate and see their own word appear. Keep the player building until they reach the relevant places.
  - 24 December 2026 — Verified live sign naming at 1366 × 768 and 1024 × 768. Checked the workshop, coding lessons and free exploration paths.
  - 24 December 2026 — Replaced the three-way choice with **Keep building** on the naming form. Verified in desktop Chrome that **Explore freely** closes the Atelier card and drawer and **Start coding lessons** opens the courses from the Meadow Portal.
  - 26 December 2026 — Put the Gate sign field and block puzzle in one card. In desktop Chrome, named the sign before snapping, built the gate, renamed it in the same field and verified both changes in the saved island.
- [x] **2d. Save, skip and replay the tutorial.** Resume interrupted steps and protect the main island during practice.
  - 24 December 2026 — Reloaded during the drag, naming and workshop steps. Verified that skipping added no gate, completed players returned without a prompt, and a renamed practice gate left the main save unchanged after a reload.
  - 24 December 2026 — Tested an older save on the removed choice screen, a reload after building the Workshop and a practice replay. The island kept its name and blocks.
  - 28 December 2026 — Extended Replay tutorial through all eight places and the three Life blocks, with its own island and checkpoint. Desktop Chrome at 1366 × 768 verified the full practice tour, reloads at the Welcome Gate and Workshop, the return from Coding Foundations, and both finishing and exiting early with the main island and checkpoint intact. Also resumed an interrupted main tour after practice and reopened an older replay with its gate name. The production build, island walking and first lesson checks passed.

#### Walking tour after the Welcome Gate

- [x] **2e. Teach walking on the way to the Meadow Portal.** After naming the gate, keep the drawer closed and follow the explorer with the camera. Show one current task, “Walk to Meadow Portal,” and explain that building it opens Coding Foundations. Mark the entrance with a flag and a trail along walkable ground. Let players use WASD, arrow keys or click the flag to walk there. Open the building prompt only when the character arrives.
  - 24 December 2026 — In desktop Chrome, followed the trail with WASD, the arrow keys and the flag. Verified that the Workshop prompt appeared at the entrance and the real Blockly block could be dragged into place.
  - 26 December 2026 — Added a highlighted Portal preview after gate naming, a labelled waypoint, a Follow the golden trail button, and a Portal build prompt that introduces the first coding challenge. Verified at 1366 × 768 and 1024 × 768 in desktop Chrome that the waypoint and walk button were visible and the button moved the explorer. The walking and first-lesson checks passed.
- [x] **2f. Guide the player from one place to the next.** Visit the Welcome Gate, Meadow Portal, Block Workshop, Atelier, Quest Arena, Clubhouse, Village Café and Showcase Park in order.
  - 24 December 2026 — Completed all eight stops in Chrome. Verified the Portal offers lessons or the Arena, returning from lessons resumes the walk to the Arena, and the final stop opens free exploration.
  - 26 December 2026 — Moved the Meadow Portal directly after the Welcome Gate so the existing lessons open earlier. The Portal offers the lessons and a walk to the next unfinished building. The production build and island walking and first-lesson checks passed. In desktop Chrome at 1366 × 768, named the gate and checked the next-step label, then resumed a saved Portal arrival and built it. Verified both walking straight to the Workshop and entering Coding Foundations and returning to the Workshop walk with the gate name saved.
  - 26 December 2026 — Made Keep building the primary action after the Portal, with a description of the Workshop and a separate Try coding lessons button. In desktop Chrome, used both actions and verified that returning from Coding Foundations resumed the Workshop walk.
- [x] **2g. Let players leave and resume the walk.** Keep the next destination visible if the player wanders off. Let them skip the guide, explore from the Atelier or resume after returning from a project. Test reloading while walking and building, visiting a place early, passing a completed site and reaching the portal without entering it by accident. Preserve the island and separate practice replay.
  - 24 December 2026 — Verified reloading during a walk and a paint selection, skipping and resuming, returning from My Projects, bypassing the Portal, skipping existing builds and preserving the save during practice.
- [x] **2h. Teach live block editing at the Block Workshop.** Show the paint block alongside the finished Workshop. Continue from later buildings without repeating the experiment.
  - 24 December 2026 — Changed the sign, Workshop paint, robot count, Portal glow, Arena flags, Clubhouse bell, Café awning and Park fountain. Verified saved values and checked the block stayed visible after edits in Chrome.
  - 24 December 2026 — Kept the live paint exercise at the Workshop only. Verified the paint changes and the shorter completion screens at Atelier and Showcase Park in desktop Chrome.
  - 26 December 2026 — Kept each building’s card open when a block snaps and added descriptions that match its block settings and next actions. In desktop Chrome, snapped the Workshop block, changed the roof paint to sky within the same card, verified it was saved and continued to the Atelier.
- [x] **2i. Keep walking routes clear.** Use the roads and bridges for building clicks and the tour. Keep scenery away from intersections and give players a clear route back from beside objects.
  - 24 December 2026 — Moved obstacles off paths and checked all eight building buttons in desktop Chrome. Added `node tests/island-walk.mjs` and verified road clearance, 128 routes on empty and completed islands, 159 approaches beside objects and the progressive tour.
  - 26 December 2026 — Matched the explorer’s walking height to the rendered stepping-stone tops and kept uphill movement above the surface. The raycast, road clearance and tour route checks passed. In desktop Chrome at 1366 × 768, checked foot placement on the uphill stones and followed the path to the Quest Arena entrance. The production build passed.
  - 26 December 2026 — Removed the vertical delay that made the explorer hover when stepping down. In desktop Chrome at 1366 × 768, used the keyboard to walk down and back up the same stepping-stone path and verified that the explorer matched the walking surface on all 33 sampled frames. The island walking checks and production build passed.
  - 28 December 2026 — Kept automatic walking continuous through path points, batched bridge and construction pieces and skipped preview clipping checks during play. In local desktop Chrome at 1366 × 768, checked character creation, keyboard walking on empty and completed islands and a click-to-walk trip to the Meadow Portal. The route test verified travel time at 20, 30, 60 and 144 FPS. The production build and walking checks passed.

- [x] **2j. Introduce the Life blocks.** After the last building, show how to release butterflies, invite friends and change the time of day.
  - 24 December 2026 — Finished all three steps in desktop Chrome. Verified that the tour resumed after reloading, saved the butterfly and sunset settings, and updated the existing friends block without duplicating it.

### 3. Make coding lessons easy to find

- [x] **3a. Clarify the homepage.** Give the island more room, explain what blocks do and keep one main action. Make **Start coding lessons** and **Create your own island** easy to find.
  - 24 December 2026 — Set the smaller headline above the rotating island and the three actions below it. Moved the demo and directory into Menu. Checked the layout at 1024 × 768, 1366 × 768 and 1600 × 900 in Chrome. Verified the three actions, the menu and the returning player's progress display.
  - 24 December 2026 — Changed the headline to “Welcome to Sprout.” and updated the description. Verified in Chrome that the description fits on one line at 1024 × 768 and 1366 × 768.
  - 26 December 2026 — Added a first-time hint beneath Start exploring that describes building a world one block at a time. Checked the hint and both direct shortcuts in the production build at 1366 × 768 and checked the layout at 1024 × 768 in desktop Chrome. Verified the gate build and the returning-player homepage with a completed guide save.
  - 28 December 2026 — Put Play Arena first, then Start coding lessons and Create your own island. Verified the link order, destinations and opening Play Arena in Chrome at 1366 × 768 on desktop and 390 × 844 with touch emulation.
- [x] **3b. Label destinations clearly.** Pair names such as Meadow and Atelier with **Coding lessons** and **My projects**. A beginner should be able to reach Coding Foundations directly without building the portal or searching all eight places.
  - 24 December 2026 — Added a direct link to Coding Foundations and clearer labels for Meadow Portal and Atelier. Verified keyboard access from a fresh session and followed the directory links to both Coding Foundations and My Projects.

- [x] **3c. Rename the website to Blokvale.** Update the visible brand, page titles, metadata and default island sign. Verify the desktop onboarding and existing saved islands.
  - 31 January 2026 — Updated the site branding, metadata and default gate sign. Verified the production build in desktop Chrome at 1366 × 768 across the homepage, gate tutorial, Meadow, a lesson, Atelier, the island editor, Showcase, Expeditions and Space Studio. Renamed the gate to SUNNY and confirmed it survived a reload using the existing save keys. The build, island walking and Fieldside layout checks passed.

- [x] **3d. Make Arena challenges easy to find.** Link to the built-in Quest Arena puzzles from the homepage alongside lessons and projects.
  - 27 December 2026 — Added Play Arena challenges beneath the main explore button. In desktop Chrome, checked the three shortcuts at 1366, 1024, 640 and 390 px, opened the nine-puzzle Arena with the keyboard and launched Cargo Crossing.

- [x] **3e. Use the island explorer in Quest Arena.** Keep the explorer’s selected face and outfit visible in every challenge world.
  - 27 December 2026 — Used the saved island explorer or the default sprout, removed forced Arena gear and shared the challenge outfit with Friend Challenges. In desktop Chrome at 1366 × 768, checked Cargo Crossing before and after saving an outfit, then verified the outfit after reload, in the other two Arena worlds and in Skybridge practice. The island and Atelier look saves retained their original values.

- [ ] **3f. Keep two Quest Arena world puzzles available to guests.** Let guests play Cargo Crossing and Gap Hopper, then require a registered account for the remaining world puzzles, including direct links.
  - 28 December 2026 — In desktop Chrome at 1366 × 768, verified the guest links and completed Cargo Crossing and Gap Hopper. Next challenge opened Gap Hopper directly and prompted for an account after its result. A direct link to Two-Block Runway stayed gated, and mock Google sign-in returned to its coding workspace. Hosted Google sign-in remains pending.
  - 27 December 2026 — Showed each locked puzzle's real 3D board and saved explorer against its world backdrop. In desktop Chrome at 1366 × 768, opened a locked puzzle in each world and verified that Cargo Crossing still opens its coding workspace as a guest. Checked the stacked layout at 390 px and verified that the sign-in card remains visible with world artwork when WebGL is unavailable. The production build passed. Hosted sign-in remains pending.
  - 27 December 2026 — Restyled locked Arena links with world artwork and a centered puzzle card. Checked Broken Skyway in desktop Chrome at 1350 × 673. Artwork loaded and all actions fit. Hosted sign-in remains pending.
  - 27 December 2026 — Shared the site theme with the Next challenge dialog. Desktop Chrome verified the centered frame, 3px border and lime action in isolation. Recheck the full Cargo Crossing result flow and live sign-in.
  - 27 December 2026 — In desktop Chrome at 1366 × 768, opened Cargo Crossing as a guest, checked the sign-in prompt on all eight other puzzles and tested a direct link with an anonymous session. Mock Google sign-in returned to the selected puzzle and unlocked all nine. Verified that Friend Challenges practice still opens for guests. Add the Arena redirect to hosted Supabase and verify live sign-in.
  - 27 December 2026 — Added Next challenge to Quest Arena results. In desktop Chrome at 1366 × 768, finished Cargo Crossing, dismissed the guest sign-in modal with Escape, and verified mock Google sign-in opened Broken Skyway. Signed-in players reached the same puzzle directly from the result button. The direct link still required sign-in for guests. Live Google sign-in remains to be verified.

- [ ] **3g. Build Challenges.** Build from a brief and submit for feedback.
  - 28 December 2026 — Added a build-first editor, editable Build goals, saved challenge cards with island covers, and a creator inbox for grades and notes. In desktop Chrome at 1366 × 768, built an example, reopened its saved goals, checked the invitation card and builder brief in a separate signed-out session, submitted a build, and read the creator’s grade and notes after reload. Also checked a legacy brief. Local PostgreSQL verified guest submissions, duplicate retries and creator-only review. Apply the Supabase migration and verify the hosted flow before closing this item.
  - 28 December 2026 — Added collision to the built-in lamps on lamp-lit avenues. In desktop Chrome at 1366 × 768, used the keyboard to walk into a lamp on a curved avenue and confirmed the explorer stopped at the post and could walk around it. The route test checked click-to-walk, older roads, width changes and switching to dirt. Live custom review remains open.
  - 28 December 2026 — Made Pip prefer the middle of the road, stay on the pavement between stops and go around lamps. In desktop Chrome at 1366 × 768, submitted a curved road with a lamp in the middle and followed the automatic preview through the conversation, market and return home. The route test checked pavement and lamp clearance on every leg, accepted three trees on each side and rejected a missing tree. Live custom review remains open.
  - 28 December 2026 - Matched story card heights and aligned the main buttons. Chrome verified the collapsed cards and button positions at 1366, 900 and 390 pixels. Live custom review remains open.
  - 28 December 2026 - Set the story grid to three, two or one cards per row and kept the covers in landscape. Chrome verified the grid and images at 1366, 900 and 390 pixels and opened the editor from a card. Live custom review remains open.
  - 28 December 2026 - Replaced the three covers with editor captures of builds that passed their actual challenge checks. Inspected all three images and verified that they load in desktop and mobile Chrome and that Start story opens the editor. Live custom review remains open.
  - 28 December 2026 - Updated the covers with paths to building entrances, checked continuous roads across bridges, and restored Pip's mandatory three trees per side. Desktop Chrome verified prepared 3+3 layouts, rejected 4+2 and missing bridges, and checked the story previews. Live custom review remains open.
  - 28 December 2026 - Added full-width story covers captured in Blokvale, with titles on the images and expandable build goals. Chrome verified the three images, checklist toggles, mobile layout and Start story at 1366 x 768 and 390 x 844. Live custom review remains open.
  - 28 December 2026 - Added a lighthouse-to-boathouse route with one bridge and a cottage-to-café route with two bridges and a gazebo between them. Desktop Chrome at 1366 x 768 verified prepared submissions, both preview modes, Solved cards, and rejection when required bridges, the gazebo, roadside decorations or dialogue were missing. Existing drafts can resume with the new goals. Live custom review remains open.
  - 27 December 2026 - Added a Solved badge and Edit build action, and shortened Pip's automatic dialogue pause from 4.2 to 2.2 seconds. Desktop Chrome at 1366 x 768 verified automatic continuation, the badge and score after submission and reload, and reopening the saved build. Live custom review remains open.
  - 27 December 2026 - Updated Pip's brief to point to Characters and give an example for What they say. Desktop Chrome at 1366 x 768 verified the example in the brief and entering it on a character. Live custom review remains open.
  - 27 December 2026 - Added a live road-length meter to Pip's editor using the same measurement as submission. Desktop Chrome at 1366 x 768 verified the meter updates when a road edit breaks or restores the connection. Both preview modes and TypeScript passed. Live custom review remains open.
  - 27 December 2026 - Reworked Pip's trip to start and end at a cottage, with a player-written roadside conversation and Maple at the market. Desktop Chrome at 1366 x 768 verified the full automatic preview, the manual preview controls, and rejection of short roads, disconnected roads and missing dialogue. Live custom review remains open.
  - 27 December 2026 - Added a Bench or Stool beside Pip's breakfast table. Desktop Chrome at 1366 x 768 accepted both seats, rejected missing or distant seating, and verified the preview through breakfast. Live custom review remains open.
  - 27 December 2026 - Extended Pip's trip with a breakfast table and second road. Desktop Chrome at 1366 x 768 verified a missing second road fails, both visits run automatically, and the final dialog offers replay, return to build and another challenge. Live custom review remains open.
  - 27 December 2026 - Pip's Pancake Run now requires three trees per side and starts a hands-free preview on successful submission. Desktop Chrome at 1366 x 768 accepted a prepared 3+3 build, rejected 4+2, and verified Pip's automatic walk, Maple's arrival dialogue and reopening it with E. Live custom review remains open.
  - 27 December 2026 - Added three road missions with destination checks, roadside counts, two bonus stars and local best scores. Chrome at 1366 x 768 verified prepared three-star builds, missing roads and short counts, plus Pip's trip to the market. Live creator review remains open.
  - 27 December 2026 - Simplified each story to two named objects with toolbox categories. Removed distance and rule checks. Desktop Chrome at 1366 x 768 verified all three prepared builds passed and missing items failed validation. TypeScript passed. Full story playthroughs and live custom review remain open.
  - 27 December 2026 - Added three playable story briefs with opening scenes, location checks, unlock rules and endings. Chrome at 1366 x 768 verified all three prepared submissions. Empty maps and missing rules failed. TypeScript passed. Verify full playthroughs and live custom review.
  - 27 December 2026 - Count individual group members at their rendered positions. Desktop Chrome at 1366 x 768 verified Garden Retreat with a two-tree row, bench and single wildflower cluster (2/2, 1/1, 1/1). Removing the trees failed validation as expected. Live custom review remains open.
  - 27 December 2026 - Added three auto-checked briefs and custom invitation links. Desktop Chrome at 1366 x 768 verified empty feedback, all three passing submissions with seeded island drafts, and creating and opening a custom brief. Verify a live shared submission and creator review.

- [x] **3h. Bring puzzles and shared challenges together in Play Arena.** Use the course layout, label the friend tab Challenges, keep older links playable and hide Island Jam.
  - 28 December 2026 — Gave each Arena world a full-width section with a compact artwork header and a puzzle grid that wraps to fit. In Chrome at 1366, 1024, 700 and 390 px, checked worlds with six, three and one puzzle. The first links sat directly below the headers, every preview loaded, and the cards had no horizontal overflow. Verified keyboard access to the locked Meadow puzzle.
  - 27 December 2026 — In desktop Chrome at 1366 × 768, checked all three Arena tabs, the nine puzzles, guest access, existing practice links, and navigation back to Challenges. Verified that both practice cards display and copy their own play URL and that Skybridge Rescue opens with its ten-block budget. Checked the new Arena cover and world previews at 1366 and 390 px. The production build passed.

  - 27 December 2026 — Merged the puzzle worlds, practice links and creator dashboard under Puzzles. In desktop Chrome at 1366 × 768 and at 390 × 844, checked the Play with friends shortcut, returning from Skybridge Rescue, switching to Build Challenges and back, and the legacy dashboard link. The production build passed.

  - 27 December 2026 — Reserved sharing controls for player-owned puzzles. In desktop Chrome at 1366 × 768, opened both practice puzzles as a guest and confirmed both cards only offered Play. With a mock registered account, verified the share field appeared on the owner’s puzzle alone. The production build passed.

  - 27 December 2026 — Moved Broken Bridge and Skybridge Rescue into Warm-up puzzles. Added an illustrated guest banner explaining shared links, creation and replays. In Chrome at 1366 × 768 and 390 × 844, checked the banner shortcut, loaded artwork and page width. On desktop, opened both warm-ups and returned to Puzzles. The production build passed.

  - 27 December 2026 — Changed the Play with friends guest banner to a full-width 3:1 landscape. Verified in Chrome at 1366, 1024 and 390 px that the complete artwork displays and the sign-in action fits. The copy sits beside the explorers on desktop and above the panorama on phones.

  - 27 December 2026 — Reduced the guest banner’s vertical spacing. In Chrome at 1366 px, checked that the banner shrank to 310 px tall. Also checked at 1024 and 390 px that the landscape kept its 3:1 aspect ratio and the sign-in button fit.

  - 28 December 2026 — Removed the mobile puzzle dropdown and showed both warm-ups and all four worlds on one page. Chrome at 320, 390 and 1366 px showed all 15 puzzle links without overflow. Checked the Play with friends shortcut at all three widths and opened Gap Hopper at 390 px.

- [x] **3i. Bring Meadow into Play Arena.** Add an advanced puzzle on the grassy island from the coding lessons.
  - 27 December 2026 — Added Orchard Switchbacks with two trails, a nine-block limit and an in-game preview. Verified the Meadow listing and sign-in preview in Chrome at 1366 × 768 and 390 px. In desktop Chrome with a mock account, ran one six-block program through both maps and checked the saved best. The interpreter verified all four apples were collected on each map. The production build passed.

- [x] **3j. Give Arena puzzles distinct mechanics.** Teach Jump, Repeat and If / Else through three short puzzles. Allow camera rotation in every playable puzzle.
  - 27 December 2026 — In desktop Chrome at 1366 × 768 with a mock account, checked failed attempts and solved Gap Hopper, Two-Block Runway and both maps of Look Before You Leap. Verified the next-puzzle links, the guest gate, zoom in all three tested worlds and camera rotation controls in Mirror Observatory.
  - 28 December 2026 — Enabled rotation in Sky Foundry and Prism Caverns, including the Friend Challenge warm-ups. In desktop Chrome at 1366 × 768, verified that right-drag changed the camera angle in all four Arena worlds and both warm-ups. Verified touch rotation in Cargo Crossing at 390 × 844 in Chrome emulation.

- [x] **3k. Give Blokvale an abstract logo.** Use the same mark in the homepage header and browser tab.
  - 31 December 2026 — Added a navy and chartreuse mark made of two interlocking shapes. The production build passed. Desktop Chrome at 1366 × 768 verified the header image, the link back to the homepage and the favicon URL and response.
  - 31 December 2026 — Used the logo as the B in both homepage wordmarks and aligned it with the lettering. Checked the desktop layout and homepage link in Chrome at 1366 × 768 and 1024 × 768, and checked the layout at 390 × 844.

### 4. Prepare sharing for testers

- [ ] **4a. Explain visibility before sharing.** Keep drafts private by default and explain that anyone with a shared link can open it before the player creates the link.
  - 25 December 2026 — Added the visibility notice and unlisted share copies. Verified the notice and signed-out playback in desktop Chrome with a mock backend. Verified in local PostgreSQL that guests could read a shared copy by link and could not list shares or read drafts. Hosted verification is pending.
- [ ] **4b. Control public submissions.** Keep Showcase curated until there is a review process for titles, signs, stories and character dialogue. Verify the server enforces the publishing rules.
  - 25 December 2026 — Routed new shares to unlisted snapshots and removed the Showcase submit action from the share dialog. The Supabase share table exposes lookup by link only to visitors. Verify on the deployed site after applying the migration.
- [ ] **4c. Support reporting and removal.** Confirm a visitor can report a project and a moderator can remove it from public access.
- [ ] **4d. Save projects privately to a Google account.** Let players save a browser project to their account and reopen it on another device.
  - 31 December 2026 — Shortened the homepage button to Sign in with a Google icon and matched its height and styling to Menu and sound. Checked the three buttons in Chrome at 1366 × 768, 1024 × 768 and 390 × 844. Mock Google sign-in and sign-out passed. Hosted verification remains pending.
  - 25 December 2026 — Verified save and restore in desktop Chrome with a mock backend and owner isolation in local PostgreSQL. Apply the hosted migration, enable Google sign-in and verify with two accounts and browsers.
  - 27 December 2026 — Added homepage Google sign-in and an Account menu with My Projects and Sign out. In desktop Chrome with mock Google OAuth, verified sign-in returned to the homepage, the account menu appeared and sign-out restored the button. Checked the button at 1366, 1024 and 390 px widths. Verify with the hosted Google provider after deploying.

- [ ] **4e. Share a bridge challenge from Friend challenges.** Let a signed-out visitor repair the route and send a named solve. Let the creator open its replay from the challenge dashboard.
  - 27 December 2026 — Added the standalone challenge page, fixed puzzle, named solve submissions and private creator replays. In desktop Chrome at 1366 × 768 with a mock backend, created a link, solved it signed out and replayed the solved program from the creator account. Local PostgreSQL verified solution validation, retry deduplication and private results. Hosted migration, Google redirect setup and deployed verification are pending.
  - 27 December 2026 — Made Skybridge Rescue the new challenge, with two gaps, turns and a beacon on the far dock. In desktop Chrome with a mock backend, inspected the board at 1366 × 768, ran the starter to the middle platform, finished the puzzle and replayed the reported solve. The interpreter and local database checks verified both layout versions. Apply the layout migration before hosted verification.
  - 27 December 2026 — Gave Skybridge Rescue the island explorer look without forced goggles and saved challenge customizations separately. Verified the default explorer, a saved island outfit and a challenge-only face change after reload in desktop Chrome.

  - 27 December 2026 — Added a public Broken Bridge practice link with an optional clue, starter reset and a follow-up puzzle. In desktop Chrome at 1366 × 768, opened the dashboard link as a guest, ran the two starter moves, opened the clue, restored the starter, inserted a bridge and reached the flag. Next challenge opened Skybridge Rescue. Verify the link on the deployed site before posting.

- [ ] **4f. Consolidate the account schema and sync lesson progress.** Preserve existing project and challenge links, keep one guest event table and store lesson stars by registered account.
  - 27 December 2026 — Replaced the old SQL files with one migration that renames the project and challenge tables, moves character names to Auth and adds private lesson progress. In desktop Chrome with a mock backend, saved and shared a project, opened its link signed out, submitted and replayed a challenge solve, and unlocked the next lesson from cloud progress after clearing the local account cache. Apply the consolidated migration and verify against hosted Supabase.

- [ ] **4g. Let guests play the first two Meadow lessons.** Require a registered account for lesson 3 onward and keep the guest stars when signing in from Meadow.
  - 27 December 2026 — In desktop Chrome at 1366 × 768, completed both guest lessons, saw the sign-in prompt, and checked that a direct link to lesson 3 was blocked. Mock Google sign-in returned to Meadow, saved both lessons, and unlocked lesson 3 in sequence. Add the Meadow redirect URL to hosted Supabase and verify live Google sign-in after deploy.

- [ ] **4h. Create and share a custom Friend Challenge.** Place board blocks, solve the board with coding blocks before sharing, and replay the program a friend submits.
  - 27 December 2026 — In desktop Chrome at 1366 × 768 with a mock backend, built a custom board, ran a failed and successful playtest, checked that editing required another playtest, copied the link, submitted a different valid program signed out, and replayed it as the creator. Local PostgreSQL verified validation, retries, access permissions and an existing Skybridge Rescue solve. Apply the custom challenge migration and verify against hosted Supabase after deploying.
  - 27 December 2026 — Added four editable map templates and the Jump, Warp, Fire beam, Rotate mirror, Repeat, If and If / Else blocks. In desktop Chrome at 1366 × 768 with a mock backend, switched maps, playtested and shared a challenge, submitted a signed-out solve, and replayed the original loop and branches. Local PostgreSQL and the interpreter verified all four starter routes, loop and condition validation, private replays and earlier custom links. Apply the Friend Challenge maps migration and verify against hosted Supabase.
  - 19 March 2026 — Made Playtest to share the first action and revealed Create share link after a successful run. Added a map-based default title and a publishing error message with retry. In desktop Chrome at 1366 × 768 with a mock backend, checked invalid board feedback, finished a playtest, retried a failed publish, then opened the link signed out and sent a solve. The production build passed. Verify the flow against hosted Supabase after deployment.

- [ ] **4i. Give Friend Challenges a goal, a block limit and optional characters.** Let players discover clues on arrival and solve the puzzle themselves.
  - 27 December 2026 — In desktop Chrome at 1366 × 768 with a mock backend, set a goal and a four-block limit, placed a character, confirmed that Run was disabled above the limit, and read the message during playtest, signed-out play and creator replay. Local PostgreSQL verified the saved details, invalid placements, block limits on creation and solving, and loop counting. Apply the details migration and verify a live share and replay on hosted Supabase.
  - 19 March 2026 — Added an open-board layout, template restore, undo, direct start rotation, and block-limit presets. In desktop Chrome at 1366 × 768, cleared the obstacles, rotated the start, undid the edits, and shared a challenge with a custom goal and the six-block preset through the mock backend. Hosted verification is pending.

- [x] **4j. Let players make a challenge in return.** Offer Make one back alongside Send my solve after completing a shared Friend Challenge. Let guests build and playtest, then keep the playtested draft through sign-in when they choose to share.
  - 28 December 2026 — In desktop Chrome at 1366 × 768 with a mock backend, solved a shared challenge as a guest, sent the solution, opened Make one back and returned to the editor after mock Google sign-in. Hosted Google sign-in still needs verification.
  - 29 December 2026 — In desktop Chrome at 1366 × 768 with a mock backend, solved and sent a shared challenge as a guest, opened Make one back, edited a Sky Foundry board and passed a playtest before sign-in. Create share link opened mock Google sign-in and restored the board, title, goal, block limit and solution. Published the restored challenge and verified the temporary draft was cleared. Verify with hosted Google sign-in after deploy.

- [ ] **4k. Publish the privacy policy and terms.** Make both pages available without sign-in, link to them from the homepage and check the direct URLs for Google sign-in branding.
  - 31 December 2026 — Added both pages and homepage links. The production build passed. In desktop Chromium at 1366 × 768 and at a narrower viewport, checked both homepage destinations, signed-out direct URLs, refresh, cross-links, contact link and return home. Cloudflare deployment and verification on blokvale.com are pending.

## Improve the main experience

### 5. Keep the world visible

- [ ] **5a. Keep newly built objects in view.** At 1366 × 768, verify the entire customized sign stays readable with the block drawer open. Let the player open the information card when ready.
- [ ] **5b. Prevent overlapping messages.** Check that achievements, quest progress, lesson results and hints leave relevant instructions and controls readable.
  - 24 December 2026 — Verified the Atelier and Portal cards sit below the quest bar at 1024 × 768. The minimap still covers part of the shortcut strip at this width.
- [ ] **5c. Fit island exploration, lessons and challenges on phones.** Keep the main actions on one screen and make the 3D views and coding blocks usable by touch.
  - 28 December 2026 — Added touch camera controls, shorter mobile copy, compact challenge groups and story cards, and a coding layout that keeps the board and Run visible while opening instructions or blocks. Chrome touch emulation verified the Welcome Gate and Meadow Portal tour, completed the first lesson, solved Gap Hopper with three touch drags and checked pinch zoom, ran Broken Bridge, and opened Build Challenge feedback. Desktop Chrome at 1366 × 768 checked the island tour, first lesson, Arena workspace and build review. Verify on physical iOS and Android devices.
  - 28 December 2026 — Checked that the landing links, Meadow lessons, Arena puzzle groups and build story actions fit at 320 × 568 and 390 × 844 in Chrome emulation. Checked the Arena coding layout at 844 × 390 in landscape. Reduced the initial block scale on narrow phones and moved the compost bin away from the program. Verified the full start-block label and solved Gap Hopper by touch at 320 × 568. The production build passed.
  - 28 December 2026 — Added an Open blocks button beside Run when puzzle details are open. Chrome verified switching between the details and Blockly on Broken Bridge at 320 and 390 px in portrait and 844 px in landscape, and checked the desktop close button at 1366 px. Physical phone testing is still pending.

- [x] **5d. Slow down right-drag camera turns on walking maps.**
  - 28 December 2026 — Reduced mouse sensitivity and smoothed rotation while keeping zoom and touch sensitivity unchanged. In desktop Chrome at 1366 × 768 on the GTX 1650 Ti, a 100 px horizontal drag turned both the main island and Fieldside Clubhouse views by 20°. Each had less than 0.03° left to turn 200 ms after release. Checked reverse dragging, cursor release and walking after zooming.

### 6. Simplify the island editor

- [ ] **6a. Make basic editing approachable.** Offer a visual way to add, move, rotate and resize objects. Keep coordinates, nested blocks and rules available through advanced controls.
- [ ] **6b. Guide the first creation.** Try a short task such as adding a football pitch, starting **Play test** and kicking the ball. Verify the player can return to editing.
- [ ] **6c. Fit the editor on a laptop.** Ensure the starting blocks and their fields are easy to reach at 1366 × 768.
- [x] **6d. Prototype a business space builder.** Start with a business template or a blank scene, place buildings with Blockly or the library, assign staff and try a visitor booking.
  - 25 December 2026 — Added Space Studio with five business templates, reusable pieces, staff and a timed trial booking. At 1366 × 768 in Chromium, opened it from Menu, placed and changed pieces with Blockly, mixed pieces from the library, verified edits after reload and completed a trial booking. Checked all templates and the layout at 390 px.
  - 25 December 2026 — Moved spaces into the full project map editor with free placement, editable land outlines, roads, bridges and walkable visitor mode. At 1366 × 768 in Chromium, added rooms and a gravel road, changed the land shape, walked the edited salon, completed a booking, returned to editing, reloaded and opened the sports club in visitor mode. Checked all six starting maps, earlier draft import and shared-map data for custom outlines, paths, bridges and bookings.
  - 25 December 2026 — Redesigned Bloom Salon around a front desk with Maya, using Sprout's welcome gate, paved paths, flower beds and fountain garden. In desktop Chromium, walked to the guest side of reception, opened Maya's options, chose a service, completed a trial booking and followed her directions to Styling stations. Verified the services remained in the draft after reload and round-tripped through the shared-map format.
  - 25 December 2026 — Expanded Fieldside into a walkable sports campus with an aerial map and nine labelled destinations. In desktop Chromium, checked that every label could be clicked, travelled to the pitch, pool and clubhouse, walked the pitch, opened venue interactions and made a trial booking with Maya. Reloaded the editor and verified all arrival points were on walkable ground and survived shared-map serialization.
  - 25 December 2026 — Reshaped the campus shoreline, spaced out the venues and landscaping, and connected the aligned parking aisles to an asphalt entrance drive. Verified parcel and path clearance, track margins, parking joins and arrivals in `node tests/fieldside-layout.mjs`. Checked label spacing at 1366 × 768 and 787 × 645 and revisited the pitch, pool and clubhouse in desktop Chromium.
  - 25 December 2026 — Added a closer walking camera and taller palms, trees and canopies in Fieldside, with a small grove at Club Green. In desktop Chromium, arrived from the aerial map, opened the Club Green interaction, walked into the grove, and returned to the overview to visit the pool. Checked promenade clearance and verified camera and height settings after reload and shared-map serialization.
  - 25 December 2026 — Realigned the Fieldside entrance and moved its extra planters beside the parking areas. Removed colored building rings in Projects and Space Studio, and set project gates directly on the ground. Checked entrance furniture clearance with `node tests/fieldside-layout.mjs` and inspected the Fieldside walk-through and a separate gazebo project in desktop Chromium.
  - 25 December 2026 — Removed the Close walking camera option and restored the previous walking view. In desktop Chromium at 1366 × 768, reopened a draft with the old setting, checked the editor, walked at Club Green and returned to the aerial map to visit the pool. The build, Fieldside layout and island walking checks passed.
  - 25 December 2026 — Removed Fieldside's starter planters and the planters built into project gates and park fountains. In desktop Chromium at 1366 × 768, inspected the entrance and Club Green, added a Flower bed with Blockly, and reopened a draft with the older starter planters to verify that the custom planter and other pieces were preserved. The build, Fieldside layout and island walking checks passed.
  - 25 December 2026 — Moved the Club Green shelter clear of the fountain hedges and paths. In desktop Chromium at 1366 × 768, verified the new template, reopened an older draft with the original Blockly placement and checked that the corrected position survived reload and appeared in visitor mode. The Fieldside layout and island walking tests and the build passed.
  - 25 December 2026 — Limited Space Studio to Fieldside Sports Club for the first playtest. On the production build in desktop Chrome at 1366 × 768, verified that Sports Club was the only template, opened it in the editor, and confirmed that a saved salon draft was still accessible from My Projects. The production build and Fieldside layout test passed.
  - 28 December 2026 — Removed the saved-project list from Space Studio. In desktop Chrome at 1366 × 768, verified that the Sports Club card was the only space shown with or without saved drafts, opened it in the editor, and found both a saved club and a separate garden project under My Projects. The production build and Fieldside layout check passed.
  - 28 December 2026 — Made the Sports Club card reopen the most recently edited club and added a separate Create fresh copy button. In desktop Chrome at 1366 × 768, verified first-time creation, repeated reopening with a stable project count, creating a fresh copy while keeping the edited club, selecting the most recently edited club, and restoring an older Space Studio save once. The production build and Fieldside layout check passed.

- [ ] **6e. Smooth out walking at Fieldside Sports Club.** Reduce the wait to enter visitor mode and verify walking, venue navigation and path selection in the editor.
  - 27 December 2026 — Batched paving stones and skipped pointer checks on decorative geometry and updates to hidden landmark labels. In desktop Chrome at 1366 × 768 with software WebGL, checked keyboard walking at the Clubhouse, returned to the campus map, visited the pool and selected the Entrance promenade by clicking a tile in the editor. Median draw calls fell from 1,434 to 755 while walking and from 3,389 to 2,220 in the overview. The production build and Fieldside layout and island walking checks passed.
  - 27 December 2026 — Reopened after a report of slow entry and walking. Skipped route validation on maps without story goals, reused collision geometry, batched palms, shortened the venue camera transition and added a lower render resolution for slow frames. In desktop Chrome at 1366 × 768 with software WebGL, the map appeared in about 2–3 seconds after Visit space, down from about 9 seconds. Verified keyboard movement, map-to-pool navigation and render resolution reduction under load. Placement and story goal validation and the Fieldside layout and island walking checks passed. Walking still showed occasional slow frames in software WebGL. Check the deployed build on the affected device before closing this item.
  - 28 December 2026 — Batched fixed venue pieces, kept the adjusted render resolution through HUD and camera changes, and removed a pause at route bends. Local desktop Chrome on Intel UHD at 1366 × 768 and 1.4× display scale measured 694 → 365 median draw calls per walking frame at the Clubhouse. The 95th percentile frame time went from 34.6 ms to 21.1–27.8 ms across two follow-up runs. Checked keyboard walking, navigation to the pool and selecting the Entrance promenade in the editor. The build, layout, island walking and first lesson checks passed. Verify the deployed build during normal laptop play before closing.

- [x] **6f. Give characters a dedicated toolbox tab.**
  - 27 December 2026 - Added a Turn control and named presets Rowan, Fern, Milo and Juniper. Desktop Chrome at 1366 x 768 verified Fern could be rotated to 105 degrees, that the value saved through reload, and that the walking preview opened.
  - 27 December 2026 - Replaced Story with Characters and moved the other pieces to Outdoor and Buildings. Desktop Chrome at 1366 x 768 verified the Characters tab in both toolboxes, added a Gardener, and checked relocated props and landmarks.

- [x] **6g. Rotate the explorer at the starting point.** Choose the direction the explorer faces when play begins and see it in the editor.
  - 28 December 2026 — Added Starting direction to Story & start and showed the explorer at the spawn point. In desktop Chromium at 1366 × 768, moved the start to the upper side of the island, set the angle to 0°, reloaded, and verified the explorer faced forward when Play test opened and turned when walking. The shared map validator preserved the angle and accepted older saves.

- [x] **6h. Clear trees beneath roads and buildings.**
  - 28 December 2026 — Trees under a road or building disappear from the scene while their blocks stay editable. In desktop Chrome at 1366 × 768, placed a dirt path through a tree row, removed it to restore the trees, placed a lighthouse, then reloaded and opened Play test. Verified nearby trees stayed visible and their saved counts stayed intact. The production build, Pancake Run route and tree clearance test, and Fieldside layout test passed.

### 7. Make mistakes useful and scores encouraging

- [x] **7a. Give feedback about what happened.** Run the first lesson with one move. Acknowledge the step and encourage the player to count the remaining squares while the board stays visible.
  - 27 December 2026 — Added the keyboard sequence beside the first lesson instructions and an observation after one successful move. In desktop Chrome at 1366 × 768, used Enter, Up and Enter to snap in the move block, pressed Space on Run and saw the remaining-squares question with the board still visible.
- [ ] **7b. Separate lesson constraints from optional scores.** Keep limits where they teach a concept. Celebrate a working solution before offering a fewer-block challenge.
- [ ] **7c. Help players discover Python.** After the first solve, offer to show how the three movement blocks correspond to three `move()` calls.
- [x] **7d. Run every move in the first Meadow lesson.** Judge success by where the explorer finishes and explain when they overshoot the flag.
  - 25 December 2026 — In desktop Chrome at 1366 × 768, opened the lesson from the homepage and verified that four moves walked past the flag and failed, while three moves finished on it and passed.

- [x] **7e. Add another move block with the keyboard.** Give players in the first Meadow lesson a repeatable way to add moves.
  - 27 December 2026 — Added an Add move forward button that keeps focus between presses. In desktop Chrome at 1366 × 768, pressed Enter twice, verified the counter rose from zero to two and checked both move() calls in the Python preview.

### 8. Connect lessons to personal islands

- [ ] **8a. Give players something to use in their own world.** Try one course reward, such as a working windmill for completing loops. Verify it remains available when the player returns.

## Help players return

### 9. Improve previews and navigation

- [ ] **9a. Show real scenes in project previews.** Give story templates an in-world image and let players try a story before remixing it.
- [ ] **9b. Make saved work easy to resume.** Offer a direct route back to a recent project. Distinguish it from continuing the welcome island tour and check that it works after a reload.

### 10. Add reasons to revisit an island

- [ ] **10a. Try one recurring activity.** Test a creative prompt, seasonal event or hidden discovery that gives players a reason to change an island they already own.

## Small fixes

- [ ] **11a.** Show “1 block” in the coding workspace and “1 piece” in the island editor. Verify plural forms for zero and two.
- [ ] **11b.** Reconcile the editor's piece count with **All pieces**, or explain what each count includes.
- [x] **11c.** Use “Clubhouse” consistently and preserve existing saves.
  - 24 December 2026 — Matched the editor’s English spelling. Verified the name on the sign and tour card in Chrome and the unchanged `pl_school` block in the save.
- [x] **11d.** Keep the lesson goal marker empty until the player meets the goal. Verify it updates on success and reset.
  - 25 December 2026 — Verified in desktop Chrome that the marker stayed empty before and during the run and after one- and four-move failures. Three moves earned the checkmark. Reset and Play again cleared it.
- [x] **11e.** Keep the sunglasses at full size when switching faces during a blink.
  - 26 December 2026 — Reproduced Wink → Cool flattening the sunglasses in desktop Chrome at 1366 × 768. Separated the eye and glasses groups and verified the sunglasses kept their full vertical scale during the same switch.
- [x] **11f.** Keep the destination ring steady when walking to a place.
  - 26 December 2026 — Removed the rapid scale pulse and raised the marker slightly above the ground. In desktop Chrome at 1366 × 768, clicked the Welcome Gate and verified the ring kept its size as the explorer walked.
- [x] **11g.** Keep plot and plaza rings clear where they cross paving and roads.
  - 26 December 2026 — Separated the Workshop tiles, plot outlines, plaza borders and nearby painted markings into distinct heights. In desktop Chrome at 1366 × 768, checked the full Workshop ring over the checkerboard from four angles and confirmed the borders of all three plazas clear their crossing road stones. Verified the Atelier, Arena and Clubhouse layers and passed the island walking and Fieldside checks.

- [x] **11h. Show the lesson camera controls near Run.**
  - 27 December 2026 — Added the right-drag and scroll hint below the lesson controls. Verified rotation, zoom and result-card spacing in desktop Chrome at 1366 × 768 and checked the hint fit at 1024 × 768.
  - 27 December 2026 — Added a grabbing cursor during right-drag camera rotation in the coding view. Verified rotation and cursor reset on release and cancellation in desktop Chrome.
  - 28 December 2026 — Added a high-contrast camera tip below Run for lessons and challenges, with a touch tip along the bottom of the board on phones. Verified visibility in Cargo Crossing, Broken Bridge and the first Meadow lesson at 1366 × 768 and 1024 × 768 in desktop Chrome, and at 390 × 844 and 320 × 568 with touch emulation. The production build passed.
- [x] **11i. Describe the Supabase tables.** Document each table and how player IDs differ from session IDs.
  - 27 December 2026 — Traced the six Blokvale tables to cloud projects, playtest analytics and Friend Challenges. Added schema descriptions and verified all six in local PostgreSQL after applying every migration in order.
  - 27 December 2026 — Added the private `blokvale_users` view over Auth accounts and character names. In local PostgreSQL, verified guest and registered entries and denied reads from both browser roles. Apply the migration to see it in the hosted database.

- [x] **11j. Make Google sign-in testable on localhost.** Start a local mock account and exercise sign-in, session persistence, sign-out and the return to a gated puzzle.
  - 28 December 2026 — Added `npm run dev:mock-auth` on `127.0.0.1:5289`. In desktop Chrome at 1366 × 768, verified the Account menu, reload after sign-in and sign-out, and the return to the Two-Block Runway coding workspace. The production build passed. Hosted Google sign-in still needs its own check.

- [x] **11k. Show Arena block-limit feedback independently.** Check the block budget for the current program and keep the finish goal tied to the run outcome.
  - 29 December 2026 — In desktop Chrome, ran the two-block Broken Bridge starter and verified that only the finish condition failed. A fourth block cleared the budget check and disabled Run. Restoring the starter brought the budget check back, and a three-block solve checked both conditions.

- [x] **11l. Keep the Python close button reachable after a failed run.** Check that the result card leaves the Python panel usable on desktop.
  - 29 December 2026 — Aligned the Python panel with the desktop details panel. In Chrome at 1366 × 768 and 1024 × 768, opened Python, ran the Broken Bridge starter and verified that the close button remained clickable. Closed the panel with the failure result still on screen.

- [x] **11m. Rotate the homepage island with a left-button drag.** Keep the chosen angle and allow visitors to use the homepage links.
  - 29 December 2026 — Let pointer input reach the island behind the intro and paused its automatic rotation after a manual turn. Verified the idle orbit, left drag in both directions, camera tilt, angle after release, right drag and the Play Arena link in desktop Chrome at 1366 × 768. Verified swipe rotation and pinch zoom in Chrome touch emulation at 390 × 844. The production build passed.

## First playtest

- [ ] **12a. Track anonymous playtest milestones.** Count sessions and runs across the gate, Workshop and coding lesson flows.
  - 25 December 2026 — Added anonymous event recording and SQL reports. Local PostgreSQL verified write-only guest access. Verify that real sessions appear in the report after deploying the migration and app.
  - 26 December 2026 — Added build milestones for all eight main-island places. In desktop Chrome at 1366 × 768, verified all eight Blockly builds sent the expected events to a mock collector and reloading the saved island sent none. Local PostgreSQL verified the follow-up migration with existing events, repeated builds and zero-build visits. Apply the new migration and verify real events after deployment.
  - 26 December 2026 — Added guest accounts and linked playtest events to character profiles by player ID. At 1366 × 768 in desktop Chrome with a mock backend, submitted a character name, reused the guest account after reload, and checked Google sign-in and fallback tracking. Local PostgreSQL verified name updates, foreign keys, existing events and account permissions. Apply the hosted migration, enable anonymous sign-in and verify in the deployed app.
  - 26 December 2026 — Disabled playtest tracking on loopback hosts. In desktop Chrome at 1366 × 768, started exploring and named a character on localhost, 127.0.0.1, [::1] and a .localhost subdomain. Each saved the character locally and made zero Supabase requests. The same flow on a non-local hostname sent the exploration event and character name to the mock backend.

- [ ] **12b. Record puzzle play in Supabase.** Track opens, runs and solves for Arena puzzles, warm-ups and shared Friend Challenges, including account-free sessions.
  - 28 December 2026 — Added the private puzzle events table and guest-capable recording function. Local PostgreSQL verified guest writes, signed-in attribution, validation and private reads. Desktop Chrome at 1366 × 768 verified a failed warm-up run and successful solves across all three puzzle sources without submitting a solution. Creator playtests and solution replays produced zero events. Apply the migration and verify real events after deployment.
  - 29 December 2026 — Solved the deployed Broken Bridge in signed-out desktop Chrome at 1366 × 768. Hosted Supabase returned HTTP 204 for the open, failed starter run, second run and successful solve in the same session. The solve used three blocks.
  - 29 December 2026 — Reopened after a report of missing playtest records. Added keepalive for puzzle event requests and a temporary session ID when session storage is blocked. A local check through the Supabase client verified open, run and solve requests with keepalive and the same session ID. In desktop Chrome at 1366 × 768 with a test collector, solved Broken Bridge and navigated away as the solve request started. The collector returned HTTP 204 after navigation. Added a SQL Editor query to inspect guest rows. Deploy the transport update and verify new guest records in the hosted table.

Give five new desktop players a fresh session and say “Make something on this island yours.” Stay quiet for the first minute. Record the first click, time to the first visible change and whether each player can explain what caused it. Then ask them to find a coding lesson. The next day, check whether they can find their own work again.
