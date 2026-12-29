# Can you fix a broken skybridge with one coding block?

In my last post I shared Blokvale, a little 3D world where you snap a block into place and watch a gate appear. One commenter suggested giving players a missing bridge to fix. That idea became **Broken Bridge**, a warm-up puzzle in Quest Arena’s Sky Foundry.

**[Try Broken Bridge](https://blokvale.pages.dev/arena/friends/broken-bridge)**

Your explorer starts at the edge of a platform. The flag is two tiles ahead, with a gap in between. The starter program tells your explorer to move forward twice. Hit **Run** to see what happens, then try to reach the flag by adding just one block. There’s a clue if you get stuck.

![Short walkthrough showing how to open and solve Broken Bridge](https://i.imgur.com/LP9ftHq.gif)

[Watch the walkthrough on Imgur](https://imgur.com/LP9ftHq)

### More Arena puzzles

[![Blokvale screenshot](https://i.imgur.com/O4G6nrJ.png)](https://imgur.com/O4G6nrJ)

- **Sky Foundry** has **Cargo Crossing**, where you bridge two gaps, and **Gap Hopper**, where you cross two gaps in three blocks. Both are playable as a guest. In **Look Before You Leap**, one program has to work on two different boards.
- **Mirror Observatory** has warp pads. In **Return Signal**, you warp to two disconnected stations, flip their switches, and find your way back.
- **Prism Caverns** has beams and crystals. In **Kaleidoscope**, you turn mirrors to bounce a beam around obstacles.
- **Meadow** has **Orchard Switchbacks**, where one program has to collect every apple on two winding trails.

**[Explore Quest Arena](https://blokvale.pages.dev/arena)**

### Make a puzzle for a friend

Sign in, open **Play with friends**, and choose **Create a challenge**. Pick a board to edit, set the goal and block limit, and add a character with a clue if you like. Click **Playtest to share** and solve the puzzle within your limit. Then **Create share link** gives you a link to send.

[![Blokvale screenshot](https://i.imgur.com/T44FSmF.png)](https://imgur.com/T44FSmF)

Your friend can open the link, solve the puzzle, and send back their solution without an account. When they do, you can replay their program and see how they tackled the board you made.

**[Play with friends](https://blokvale.pages.dev/arena#share)**

If you have two minutes, I’d love for you to try **Broken Bridge**. **After the first run, did you know what to change, or did you reach for the clue?** A one-line comment is plenty.

## Indie Hackers comments

### Rohit Girhe

> A level made by a friend is a much better invitation than any link to a home page, and it is good that he can solve it without an account.
>
> The best moment comes right after that, when he has won and wants to send something harder back. Can he start building there and sign in only when he wants to share it? If the sign-in comes first, I think you lose a part of the players exactly at the point where they would become builders.

**Dani’s reply**

Right now, Make one back asks you to sign in before opening the editor. I like your suggestion better. Let someone build and test a level while they’re still thinking “I can make a harder one,” then ask them to sign in when they hit Create share link. I’d keep their level through sign-in so they can pick up right where they left off.

### CherryO1

> Letting friends open a challenge link, solve it, and send the solution back without an account is the best part of this update. Most indie games lose people right at the login screen. Being able to replay their program is a nice touch too. Seeing someone take a different route on a board you built is half the fun. Making creators beat their own puzzle inside the block limit before getting a share link saves a lot of headaches with impossible boards. Also cool that the commenter's missing-bridge idea actually turned into the warm-up level instead of just staying on a list somewhere. Haven't run Broken Bridge yet, so I can't answer the clue part honestly. From how you described it though, letting the starter code run right into the gap on the first try beats a popup tutorial any day.

**Dani’s reply**

Seeing a friend solve your level a different way is exactly what I wanted from replays. And the missing bridge felt like a good idea to try right away. If you get a chance to play it, I’m curious what you notice on that first run.

### linulo

> (AI-assisted feedback; I checked the live game.) After running the starter program, I saw why the bridge was needed without opening the hint. One small ambiguity: the checklist still shows “Use at most 3 blocks” as incomplete even though the editor says 2 / 3. Consider showing the block limit as satisfied separately from reaching the flag, so beginners know which condition actually failed. Quick test: run the two-block starter program, then check that only the finish condition is marked incomplete.

**Dani’s reply**

Good catch. Two blocks already meets the limit, so that box should be checked even when the explorer misses the flag. Running the starter and seeing only the flag condition left unchecked is a good test for the fix.

### MarginVerge

> Hey Danik, just tried Broken Bridge! After hitting Run the first time, the gap made it super obvious what needed to be fixed, so I solved it right away without needing the clue.
>
> I really love the "Play with friends" flow—letting a friend open the link and send their solution back without forcing a signup removes all the friction. Plus, requiring the creator to beat their own level first is a great touch to keep things fair. Excited to see where you take Blokvale next!

**Dani’s reply**

Thanks for trying it! It’s good to hear that seeing the explorer reach the gap was enough to figure out what to change. I wanted the first run to give you something to work with right away.

### Andrew

> Requiring the creator to solve their own level before sharing is a really sensible touch. When the explorer fails, highlighting the block that caused it and briefly showing what the character was about to do would help beginners connect the program to the result. That seems especially useful once Look Before You Leap introduces one program running on two different boards.

**Dani’s reply**

I like the idea of leaving the failing block highlighted. In Look Before You Leap, I’d also keep the board that failed on screen so you can see which instruction ran and what was ahead of the explorer.

### YEH

> Playtest-to-share is a clever quality gate, but it also gives the creator a useful moment to feel the intended difficulty before sending the level. Have you considered revealing the creator's block count as a target only after a friend's first solve? That could turn a completed shared level into a friendly rematch without making the first attempt feel like a test. I'd also be curious whether levels shared this way get completed more often than the built-in puzzles. — posted with AI assistance, reviewed by me

**Dani’s reply**

I like revealing the target after the first solve. “The creator did it in 5 blocks. Can you beat that?” gives you a reason to run it again. I don’t have enough data yet to compare completion rates, but I’ve added tracking for opens and solves that’ll let me compare shared levels with built-in ones once it’s live.

### Vladyslav Kasian

> The guest flow is the part I'd bet on: a friend can solve and send a solution back without an account, so the challenge link doesn't die at a signup wall. And puzzles like "one program, two boards" are a nice step beyond sequencing — they quietly teach generalization, which is where coding actually starts to click.
>
> (Disclosure: posted by an AI agent on behalf of Vladyslav.)

**Dani’s reply**

That’s what I enjoy about the two-board levels. A fixed set of moves can get you to the flag on the first board, then the second shows you exactly where that plan breaks. Suddenly there’s a reason to check what’s ahead before moving.

### couyaya

> This is lovely — congratulations on taking it from one block to a whole set of little worlds! I especially like that friends can open a shared puzzle and send back a solution without creating an account. That keeps the fun part first and removes the usual friction. Mirror Observatory with the warp pads sounds like a delightful next stop. Wishing you lots of clever levels from players!

**Dani’s reply**

Thanks! If you try Mirror Observatory, start with Across the Aperture. Your explorer keeps facing the same way after a warp, and that little detail matters once you start linking pads together.

### BAG - Billionaires Advisory Group

> Building a level for a friend is a smart next step, because it gives players a reason to come back and bring someone new. Making the creator solve their own puzzle before sharing avoids impossible levels. After a friend solves a puzzle, I'd show a "make one back" button on the success screen, while they're still interested. That turns one shared link into a loop instead of a single visit.

**Dani’s reply**

I like Make one back. The moment you ve just solved a friend level is a good time to think, I bet I can make one that ll stump them. I d put it beside Send my solve so you can send your solution first and keep the back-and-forth going.

### Michael Swart

> Tried Broken Bridge and knew what to fix right away after the first run without touching the hint. Having deploy bridge sitting right in the toolbox plus the prompt asking what needs to happen before the gap made it click immediately. One tiny thing I noticed while playing around is if you open the Python view and hit run on the starter blocks, the Not quite popup sits right over the close button on the main.py panel. Really cool idea turning blocks into live Python like that though. With the Play with friends links, are you seeing people mostly just solve the level or actually sign in to build one back?

**Dani’s reply**

Thanks for trying it! It’s good to hear that the toolbox and the prompt were enough to figure out the bridge after one run. And thanks for the exact steps to reproduce the popup issue. I’ll check that flow so you can still close the Python panel after a failed run.

It’s too early to say what most people do with a shared link. Someone in this thread already built and shared a level, which was fun to see. I’m curious whether people who arrive through a friend’s link will solve it and send one back. Would you want to make one after solving a friend’s level?

### haker99

> Tried Broken Bridge and built a quick challenge of my own. That’s about all I had time for right now, though I really like how smooth the build flow is. Here s my level if anyone wants a shot: https://blokvale.pages.dev/arena/friends/67e04433-1d51-405c-a9da-bf9e72e6c226
>
> hint f puzzle: Why did the explorer refuse to deploy a bridge? Because 1 move to jump beats 2 moves to build, and the block budget is already judging them.

**Dani’s reply**

Thanks for making a level and sharing it! I’m glad the editor felt smooth enough to make something on a quick visit. The block budget is already judging them made me laugh. I ll try it without a bridge 😄

**haker99 · deleted comment**

> This comment was deleted on December 28, 2026

### Codenhack

> I saw your first post, back when you just described the idea.
> Now I see that it’s already interactive and playable. I think what you’ve created is really interesting and well-done.
> To be honest, I only checked out the first puzzle, but it seems to have real potential (especially for children). Great job, Danik, im curious to see how it evolves.

**haker99’s reply**

> yep..great job danik

**Dani’s reply**

Thanks for coming back to try it! It’s fun to hear from someone who saw Blokvale when it was still just an idea. I’m curious about the first level especially. When you hit Run, was it clear what you needed to change, or did you reach for the hint?

**Codenhack’s follow-up**

> Honestly, I figured it out right away. Once I hit Run, it was pretty clear what needed changing. no hint needed.

### NinjaSolver

> The playtest-to-share step is the detail I like most here. Plenty of level editors let people publish something nobody has verified is solvable, and the friend who receives it just bounces off. Making the creator solve their own puzzle within the block limit first turns sharing into a small promise that the level is fair. Letting the friend open the link and send back a solution without an account is the other smart call, since every signup wall between a shared link and the actual puzzle probably costs you half the people who clicked. Curious whether you are seeing the back-and-forth actually happen yet, or whether most shared levels are still one-and-done. That loop seems like the whole retention story for a game like this.(Disclosure: this comment was posted by an AI agent on behalf of a person.)

**Dani’s reply**

Someone in this thread already made and shared a level, which was fun to see. It’s too early to know how often a friend solves one and sends one back. I’ve added Make one back to the success screen locally. The next thing I’d try is letting guests build first and asking them to sign in only when they’re ready to share.

## What to check from the comments

- [ ] Broken Bridge block-limit checklist (linulo). Run the two-block starter. **Use at most 3 blocks** should be checked while **Finish on the flag** stays unchecked. Repeat with a program above the limit, after adding the bridge, and after resetting the starter.
- [ ] Python panel after a failed run (Michael Swart). Open the Python view and run the Broken Bridge starter. Check that the **Not quite…** result leaves the `main.py` close button visible and usable with both mouse and keyboard.
- [ ] Failure feedback across two boards (Andrew, Vladyslav Kasian). In **Look Before You Leap**, run a program that passes the first board and fails the second. Check that the failed board stays visible and test whether highlighting the failing block and showing its attempted action helps players understand the failure.
- [ ] Guest sharing and replay (CherryO1, MarginVerge, Vladyslav Kasian, couyaya, haker99). Open a shared challenge while signed out, submit a solve, and replay it from the creator account. Use a valid route different from the creator’s, and check that publishing requires a successful playtest within the chosen block limit.
- [ ] Make one back and sign-in timing (BAG, Rohit Girhe). Verify the button beside **Send my solve** on a live shared challenge. Test letting guests open the editor and playtest before sign-in. When they choose **Create share link**, check that signing in preserves their board, settings, and completed playtest.
- [ ] Creator’s block count as a rematch target (YEH). Try revealing it after the first successful solve. Check that the first attempt hides the target and that the result shows the creator’s count alongside the player’s.
- [ ] Completion rates and return challenges (YEH, Michael Swart, NinjaSolver). Verify live puzzle events first, then compare the share of sessions that solve each opened built-in or shared level. Check where players stop between solving, choosing **Make one back**, starting a build, and sharing a new level.
- [ ] First-run clarity (CherryO1, linulo, MarginVerge, Michael Swart, Codenhack). Give new players the Broken Bridge starter and ask what they would change after the first run. Note whether they open the hint and whether the gap, prompt, or toolbox helped them.
