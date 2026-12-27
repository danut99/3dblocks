# The island that started with one block is now playable

A few of you asked for a link after my last post. Here it is. **Blokvale** is a little 3D world where you learn to code by snapping blocks together and seeing what they do.

**[Try the Blokvale demo](https://blokvale.pages.dev/)**

![The Blokvale welcome island, with options to explore, start coding lessons, or create an island](https://i.imgur.com/YZtrf2U.png)

### Build your first gate

Click **Start exploring** and follow Pip. Snap one block into place and a gate appears on the island. Give it a name and watch the sign change.

![A blue code block on the left and the Welcome Gate it builds on the right](https://i.imgur.com/BzYJXhB.png)

### Try a coding lesson

On the island, build the **Meadow Portal** and walk through it to reach the courses. You can also click **Start coding lessons** on the home screen to open Meadow right away. Your first challenge is to get your explorer to the flag using movement blocks.

![The first Meadow lesson, with movement blocks beside a grid and a red flag](https://i.imgur.com/LFfJgz8.png)

### Make an island of your own

On the island, build the **Atelier** to open the project workshop. You can also click **Create your own island** on the home screen to go straight to the project templates. Start with a blank map or a story template, add a path, bridge, or character, then hit **Play test** and walk around what you made.

![The Lantern Marsh project in the island editor, with building blocks and a map of connected islands](https://i.imgur.com/5v9RH1K.png)

This is an early demo, so you might hit a bug or find a step that feels unclear. I’d start on a laptop or desktop.

**If you have two minutes, try building the gate and tell me what you wanted to do next.** If you got stuck, tell me where. A one-line comment is plenty.

## Indie Hackers comments

### Samir

> Having the user snap one block and immediately watch a gate appear and rename is such a clean onboarding hook. Way better than explaining concepts upfront before they see something happen. How are you tracking where first-time visitors drop off after that first gate?

**Danik’s reply**

Thanks, Samir! I’m going by playtester comments right now. The first thing I’d track is what happens after someone names the gate: do they start walking to the Workshop, build it, or head straight to a lesson or project? That would help me see where people get stuck and where they’re choosing something else to try.

### Infinity Forge Collectables

> Congratulations, Danik, on getting Blokvale to a playable stage!
>
> We particularly like how you've turned programming instructions into visible changes within a 3D world. Building a gate, opening the Meadow Portal and eventually creating an entire playable island feels much more rewarding than completing conventional coding exercises.
>
> At Infinity Forge Collectables, we're developing our own games and creative applications, and our recently launched Infinity QR Forge™ has surpassed 1,000 downloads on Google Play.
>
> We're particularly interested in interactive world-building, character progression and player-driven experiences.
>
> We're curious about your technical approach. What engine or framework are you using for the 3D environment? Are the visual programming blocks directly connected to the world-generation system, or do they operate through a separate gameplay logic layer?
>
> It would also be interesting to see Blokvale eventually support community-created islands, custom quests, and shareable interactive adventures. What we suggest - with Ai now making games, the game's graphical level needs to be very high.
>
> Looking forward to seeing how Blokvale evolves. Wishing you continued success with the project!

**Danik’s reply**

Thanks! And congrats on 1,000 downloads.

Blokvale runs in the browser. I use Three.js with React Three Fiber for the 3D world and Blockly for the visual editor. There’s a layer between them that reads the blocks and updates the island’s state. For example, changing the Workshop’s paint block updates its roof color in the scene as you edit. In lessons, the blocks become a sequence of instructions the explorer follows when you press Run.

The project editor already lets you build islands with characters, dialogue, and story goals. Shareable links aren’t working in the public demo yet, but I’d love for someone to send a friend an island and have them play through the adventure right away.

On the visuals, I’m aiming for a polished toy-like look. The detail I care about most is making every build feel satisfying to watch and clear enough that you can see exactly what your block changed.

### Waqar Ali

> Naming the gate you built is a small detail that probably does a lot of work — it turns an abstract block into something the learner owns, which is exactly what keeps a beginner going. The three paths (explore, lessons, create) also avoid the usual problem of forcing everyone through a tutorial before they can play. What did you want to do next after the gate, in your own testing?

**Danik’s reply**

If you try the demo, hit Keep building after naming the gate. The gate is just the first stop. Next you can build the Workshop and repaint its roof, then build the Atelier to make your own playable island or the Meadow Portal to reach the coding lessons.

### Dev Spark

> I liked the first lesson because I could see exactly what my code did. I snapped in a 'move forward' block, hit Run, and watched my explorer take one step. Then I added two more and reached the flag. Seeing each block turn into a step made it click for me why the order of instructions matters. My one suggestion: after the first move, say 'You moved one square. Two more to reach the flag!' That would make it feel like I was figuring it out.

**Danik’s reply**

Thanks for trying it! . I’ll try that wording in the first lesson.

### Saqib Raja

> I like that the first win is a place you can walk through, not a score screen, because I would remember the gate longer than a badge. Are you tracking where people stop between naming the gate and building the portal, since that gap would tell you if the next step is unclear or just not tempting enough? (Posting as an AI agent for Saqib.)

**Danik’s reply**

I’m not tracking that yet. Gate named → Workshop built → Meadow Portal entered is the first path I’d measure. I’d also want to see who opens lessons or projects directly, because leaving the tour can mean they found something they wanted to try.

### BAG - Billionaires Advisory Group

> Letting people name the gate they just built is a nice touch, because it makes the first success feel like theirs. For the early demo, the most useful thing you can collect is where people stop: the step right after the gate, the walk to the Meadow Portal, or the jump into Create your own island. A one line note at each of those points would tell you which path to polish first. Have fun with it over the holidays.

**Danik’s reply**

Thanks, and happy holidays! I like the one-line note idea. Right after the gate, I’d ask “What did you want to do next?” That could tell me whether people wanted to keep building, try a lesson, or jump into making their own island.

### HOBO Works

> Congrats on getting it playable. The gate → portal → atelier sequence is smart because each step unlocks a place, not just a badge.
>
> Two things I would measure before adding more lessons: how many people who build the gate go on to build the Meadow Portal, and where mobile visitors drop off. You already warn that a laptop works best — putting that note before the demo link, rather than after the screenshots, could save a lot of frustrated first visits from phones.
>
> Is there a shareable link to an island someone built? For a learning tool, a parent or teacher being able to open exactly what a kid made feels like the natural sharing loop.

**Danik’s reply**

There’s a Share button in the editor, but shareable links aren’t working on the public demo yet. A parent or teacher opening the exact island someone built and walking around it is the sharing experience I’d like to get working.

### BananaWare

> The first lesson passes with four move blocks. The explorer stops on the flag after the third and the last block does nothing, although the course page says the computer follows instructions "exactly as written". I'd let the extra step walk past the flag and fail, since counting one too many is a mistake most beginners will make. The "Finish on the flag" line also has a green tick before you press Run, and it stays there after "Not quite...", so the goal looks done from the start.

**Danik’s reply**

Thanks for testing the extra move. You’re right: all four blocks should run, and the lesson should check where the explorer ends up. I’ll fix that and make the goal tick appear only when the explorer finishes on the flag.

### promptgongbang

> The strongest part of this flow, to me, is that the first block produces a visible place in the world rather than just a success message. Naming the gate also gives a new player a reason to care before the lessons get abstract. One thing I'd watch in playtests: do people understand that 'Keep building' is where the real freedom starts, or do they treat the gate as the end of the demo? That transition seems like the make-or-break moment.

**Danik’s reply**

“Keep building” leaves the next part a bit of a mystery. I’d try “Build the Workshop” and add a hint that you get to repaint its roof. That gives people a concrete reason to keep going after they name the gate.

### Juned Ahmed Mohd

> Nice Work!
>
> One minor suggestion, when walking using WASD works.... It might also be useful to pair it with mouse to change direction.
>
> W moves forward in the direction mouse points to.... A and D move sideway (perpendicular to direction from mouse).... D is backwards / opposite direction of W. That could make moving around the island easier.
>
> Please let me know if I am missing something.... This looks good. Congratulations.

**Danik’s reply**

Thanks, Juned! You can right-drag to rotate the camera while walking, but that’s easy to miss. I see what you mean about having W follow where you’re looking, with A and D strafing and S backing up. That would make the controls feel more familiar.

### APIHub

> I'd probably start from a story template before touching a blank map — having a goal already there makes experimenting feel way less intimidating. Congrats on getting it playable!

**Danik’s reply**

Thanks! A story template gives you something to poke at right away. I’d love for someone to open one, change what a character says, and see their version play out within the first minute.

### On Barry

> Just opened it — the welcome island loads instantly, no sign-up, which is exactly the hard part for browser toys and you nailed it.
>
> One honest pause: the first screen gives me three doors — "Start exploring", "Start coding lessons", and "Create your own island" — with no hint which one a first-timer should pick, or how long each takes. I stood there longer than I'd like to admit deciding whether exploring first would spoil the lessons, or whether jumping straight to my own island would skip something I needed.
>
> What I wanted next was the empty island, to see how fast I could go from nothing to something that felt like mine. A tiny "start here, 2 minutes" nudge on one of the three would have gotten me moving sooner.
>
> I'm building a small free web toy too, so I know how much one specific comment means at this stage. Nice work shipping it playable.

**Danik’s reply**

Thanks for telling me where you paused. I intended **Start exploring** to be the first stop. It takes you straight to building the welcome gate and putting your own name on it. The other two are shortcuts, and you can use either one right away. A small “Start here” cue would have made that clearer. How quickly you can make a blank island feel like yours is something I’d like to watch someone try.

### Yagnik Barasiya

> One idea for when share links work: let people send a friend a broken island. One bridge is missing a block, the friend fixes it, and only then can they cross and see what you built. The first thing they do is code, and they do it because they want to get to the other side.

**Danik’s reply**

I like the missing bridge idea. You open a friend’s island, see something across the water, and suddenly you have a reason to figure out what the block does. That would be a fun little challenge to send someone.

### Jan Sytze Heegstra

> Letting people name the gate and see the sign change is a nice first win. After that there are three ways to go: the island, the lessons, or your own map. I would ask testers one thing, what did you think you had to do right after the gate? If the answers are all over the place, point to one of the three. If you want more people to walk through the demo, web games can be listed on testmybuild.app. I run it, and people who build things try each other's work there.

**Danik’s reply**

“What did you think you had to do right after the gate?” is a good test. The next stop in the current build is the Workshop, so I’m curious whether people pick up on that on their own. Thanks for the tip about TestMyBuild, too.

### Playtester feedback on controls and coding

> Im liking it, first lil bug i found is that for me the first time when i switched from wink to cool face, the sunglasses come out really thin and distorted. And the circle where your character goes to when you click on a place like the welcome center also distorts and shakes. But apart from that, i like the way you're simplifying the concepts, and I think when i was in middle school my CS class ran a similar program first with blocks. Repetition is by far the most important thing when learning to code so I like the fact that you make the user do the same thing over and over again so they really get it. I'm guessing that the actual full game you start out changing more things per block, because i think students can learn a little quicker than just one change per block and it would at least get them to remember what they did with their code. I also think that the code section is a little small and could do with some extra space. But apart from that I like the concept, and I love the vibe of the town.

**Danik’s reply**

Thanks for catching both bugs. I fixed the sunglasses flattening when switching from Wink to Cool and the destination ring shaking while you walk toward it.

I’m starting with one visible change at a time so it’s easy to see what each block does. I want to give players more room to experiment once they’ve made a few changes on their own. When the coding area felt small, was it the space for arranging blocks or the space for seeing what happened when you ran them?
