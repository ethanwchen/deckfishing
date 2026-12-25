# iPhone focus game: product and core loop

2026-12-25.
Design only; nothing in the repo was changed.

**How to read this.**
Lines marked **Fact** carry a source number like [S3], listed at the end with how each was read.
Everything else is my opinion or a proposal, including every threshold, price and tuning number.
Lines marked **From the repo** were read in the desktop game itself.

## 0. The short version

- **Promise:** Put your phone face down, do your thing, and turn it over to see what you caught.
- **The new idea:** the phone is the card.
  It lies face down while you work, thumps on the desk when a fish bites, and turning it over is the flip.
- **The second new idea:** every fish remembers what you were doing when you caught it.
  The lagoon becomes a picture of your real work.
- **The hard news:** at least eight fish-themed focus timers are already on the App Store, most of them about fishing, and one very close version came out eleven days ago.
  The theme is not an advantage.
  The flip, the depth and the look can be.
- **So:** run three cheap tests before building the rest.

## 1. Who it is for, and why this one

### The person

A university student, 18 to 24, who studies from a laptop or paper with an iPhone lying next to it.
They have tried Forest or Focus Friend and drifted away.
They do not need the phone for the work; it is the thing that gets in the way.
They like cozy games and would name a fish.

Why this person and not "everybody who wants to focus":

- The writing is already theirs.
  **From the repo:** the legends are The Deadline, The Overdue, The Syllabus, The Final, The Thesis, Summer Break.
- They have a natural long arc (a semester) and natural groups (a library table, a class).
- Studying is open-ended and lonely, and has no visible result at the end of an evening.
  A lagoon gives it one.
- The desktop game's players are the first testers.

Remote workers, writers and people with ADHD will come too.
They are welcome, but no version one decision is made for them.

### The promise

> Put your phone face down, do your thing, and turn it over to see what you caught.

### The market, honestly

**Fact:** these are live US App Store listings with US rating counts, looked up today [S1].

| App | Out since | US ratings | What it does |
|---|---|---|---|
| Finch | May 2021 | 788,513 | Self-care pet, goals, adventures |
| Forest | May 2014 | 49,664 | Tree grows, withers if you leave early |
| Focus Friend | July 2025 | 11,601 | Bean knits, you decorate its room |
| FocusFishing | Oct 2025 | 5 | Timer, 17+ real places, 100+ species, app blocking, Live Activity |
| Little Halfday | June 2026 | 2 | A fishing cat, collection, app blocking, plans |
| Pondoro | June 2026 | 2 | Fishing, aquarium, breeding, shared ponds, "never naggy" |
| Odd Catch | 14 Dec 2026 | 0 | Raft, 53 fish on 10 islands, seabed, outfits, card reveal |
| Pondlet | 10 Dec 2026 | 0 | Fish tank that fills as you focus |
| Pomofish, Focus Fish, a Chinese "focus fishing" app | 2023 to 2026 | 0 to 4 | Simpler versions |

What I take from it:

- Rating counts cover the US only, so FocusFishing may be big in China.
  In the US none of the fishing ones has caught on.
- That can mean nobody wants it, or that nobody has made it well or told anybody.
  The listings cannot tell us which, so the tests in section 8 must.
- Pondoro already claims breeding and "no shame", and Odd Catch already has card reveals and a lagoon.
  "Kind", "cozy", "many fish" and "breeding" are not reasons to switch.

### Why pick it over the big three

| Against | What people say or see there | What we do instead |
|---|---|---|
| **Focus Friend** | **Fact:** several of its most helpful reviews say they ran out of things to want, one after two days, one after two weeks, and that the timer does not notice when you use the phone [S2]. | Depth: 121 species, 9 mutations, 6 waters already drawn. The clock stops when you wander, and nothing is lost. |
| **Forest** | **Fact:** its own listing says "Leave early and it withers" [S1]. Long-time buyers complain in reviews about the later subscription and AI features [S2]. | Nothing dies. A surprise at the end, not a known tree. No AI, and one clear price. |
| **Finch** | **Fact:** a Slate writer quit because time in the app exceeded the time spent on the habits, with 10 to 20 minutes a day of logging [S3]. | One gesture in, one gesture out. Playing is budgeted at a tenth of the time focused. |

The one-line reason to switch: **the others show you a timer; this one gives you something under the phone.**

A correction to the brief: Finch is gentle, but it does have streaks that can break.
**Fact:** its help page says opening the app counts as a day, a broken streak can be repaired with Rainbow Stones or saved repairs, and Pause Mode freezes it [S4].

## 2. The core loop

### The budget

| | Target |
|---|---|
| Icon to phone face down | 5 seconds |
| Reveal, usual | 15 to 25 seconds |
| Reveal, legend | at most 40 seconds |
| All play (lagoon, shop, journal) | under a tenth of the time focused |

The last line is a real product measure, not a slogan.
If playing grows past it, the app is failing its promise even when retention looks good.

### Start

| Time | What happens | Feel |
|---|---|---|
| 0.0 s | The app opens on the dock. The paper tag on the line already holds the last task, the reel the last length. | nothing to fill in |
| 1.0 s | Press and hold **Cast**. The rod bends back. | light ticks, closer together |
| 1.8 s | Let go. The line flies and the float lands. | one soft knock, a plop |
| 3.0 s | "Turn me over." The otter mimes it. | |
| 5.0 s | The phone is face down. The screen goes black. | two quiet ticks: "got it" |

- Changing the task or length is one tap each, before the cast.
  The task is a line of free text with the last five offered, never a to-do list.
- Lengths are 10, 15, 25, 50 and "until I stop" (at most 90 minutes per cast).
  25 is the default because people know it, not because it is proven best.
- **Fact:** a study of 87 students compared fixed breaks (24 on, 6 off, or 12 on, 3 off) with free ones; the authors report mood benefits and similar work done in less time for fixed breaks [S5].
  It lasted one day, so take it as a hint, not a law.

### During: good to not look at

This is where most such apps contradict themselves: a lovely animated scene is one more thing to look at.
My rule: **nothing worth seeing happens until the end, and the app says so.**

| Where the phone is | What it does |
|---|---|
| **Face down** (default) | Black screen, no sound, no buzz. The one message comes at the end. |
| **Beside you** (propped or in StandBy) | A desk clock without numbers. The sun crosses the sky once from left to right, and where it stands is how far you are. The otter breathes. No bites, no shadows, no counters. One tap shows the minutes for three seconds. |
| **Locked or in a pocket** | A Live Activity with the float and the time left. No changes in between. |

"Beside you" exists because some people want it.
**Fact:** a Forest review praises the phone next to the computer as a visual timer for people with "terrible time sense" [S2].

Sound is off by default; one water bed per place can be turned on.

**What is never shown during a session:** how many fish have bitten, or how rare they are.
"You already have two" is a reason to stop or to peek.

### The bite

The planned time ends.
The phone thumps on the desk like a line being pulled.

- **You can feel how big it is.**
  **From the repo:** the desktop rule is that rarity can be heard with closed eyes.
  Here it can be felt: a common fish is two light knocks, a rare one a slow heavy pull, a legend a long one that stops and starts.
  You know something is there before you look, and looking means turning the phone over.
- It thumps once, and once more after a minute.
  Then it waits.
- **Mid-thought? Leave it.**
  Up to 15 more minutes still count, so the end never cuts off good work.

**What the platform allows:**

- **Fact:** Apple's haptics engine has a stop reason called "application suspended", and a developer reports it stops when the app goes to the background [S6].
  So the felt rarity works only while the app is open under a face-down phone.
  A locked phone gets an ordinary alert.
- **Fact:** since iOS 26, AlarmKit lets other apps ring through silent mode and Focus, with a countdown in the Dynamic Island and StandBy; one developer reports late alarms on locked phones [S7].
  Offer it as "Loud bite", off by default.
- **To measure, not known:** battery and heat with the app open and black for 50 minutes, and whether people simply lock the phone out of habit.
  If they do, the locked path must feel nearly as good.

### The reveal

| Beat | What you see | What you do |
|---|---|---|
| 1. Turn | You turn the phone over and there is the fish, held up by the otter. The best catch of the session is always the one on the line. | turn |
| 2. Burst | Color rises to the rarity: green, blue, purple, gold rays. A common fish takes under two seconds. | |
| 3. The card | Name, size, "New!", and the line **"Caught while: chapter 3 notes. 25 minutes, Thursday."** | Keep or Sell |
| 4. The rest | The other catches lie as face-down cards with an outline and a clue. | tap each, or "Flip all", or "Later" |
| 5. The quiet end | "One lantern lit. Take five?" | Rest, Cast again, or nothing |

- After a locked session, or for anybody who cannot or does not want to turn the phone, a tap on the card does exactly the same.
- "Later" is always safe.
  Fish wait forever.
- The desktop's flip animation (outline, clue, rising color, gold rays) carries over.
  It is the best twenty seconds in the game.

**Why chance is worth keeping.**
**Fact:** in published experiments people put in more effort for an uncertain reward than for a certain, larger one, as long as they were focused on the pursuit; a follow-up found that this drives repeating only when the uncertainty is resolved right away [S8].
That fits "reveal immediately, at the moment you stop".

### What a session pays

- **Flat per minute.**
  One catch for about every 12.5 minutes, and the remainder stays on the line for next time.
  25 minutes is two catches, 50 is four.
- Longer sessions pay no better per minute, and short ones are not favored.
  **Fact:** a Focus Friend review complains that it paid per finished session, so short timers won [S2].
- **Finishing what you planned** gives one small thing: the fish on the line gets one extra roll for quality.
  It is bait, not a prize, and stopping early costs nothing you already have.

### Breaks

- After the reveal the otter puts the rod down and pours tea.
  A five-minute break starts if you want it (15 after about 100 minutes).
- The app says one thing and means it: "Stand up. Look out of a window. I will call you."
- The lagoon is open, but tapping there earns nothing, so there is no reason to spend the break on the phone.
- The next cast never starts by itself.
- **Fact:** a meta-analysis of breaks up to ten minutes found small gains in energy and less fatigue, and no significant gain in performance overall [S9].
  So we say breaks feel better and never that they make you smarter.

### When somebody stops, or picks up the phone

The rule: **time away does not count, and nothing you have is ever taken.**

| What happens | What the game does | What it says |
|---|---|---|
| You peek, or are away under a minute | Nothing | nothing |
| You use another app for longer | The clock stops where you left. The line hangs slack and the otter opens a book. | nothing, unless you turned on one gentle nudge |
| You come back | One question, once | "You were gone 6 minutes. **For the task** / **I drifted**" |
| "For the task" | The minutes count | "Back to it." |
| "I drifted" | They do not count, the session goes on | "Happens. The line is still in." |
| You reel in early | Fish so far are yours, the rest of the minutes stay on the line | "14 minutes. One fish, and the line keeps its place." |
| You stop within two minutes | Nothing is recorded | "Changed your mind? Fine." |

- No sad otter, no dead fish, no red, no count of failures anywhere in the app.
- **Fact:** Focus Friend's listing says the bean will be "really really sad" if you interrupt it [S1], and one reviewer credits "a level of guilt" for its effect [S2].
  Guilt does work for some people.
  I still would not use it: it also gives people a reason to avoid opening the app after a bad day, which is the day they need it.
- People can lie to the question.
  They would only be cheating their own lagoon, and asking treats them as adults.
- For people who want a wall, "Put my apps away" shields the apps they choose during a cast (section 5).
- **Platform limit. Fact:** developers report that telling "locked" from "switched to another app" in the background is not fully reliable [S10].
  When the app is not sure, it decides in the player's favor and does not ask.

### The principles, challenged

| Desktop principle | Verdict for the phone |
|---|---|
| **Only real focus moves the game** | **Keep the spirit, change the words.** Anki has a review log that proves study. A phone cannot see whether you work; it only knows it was left alone. Say "only time you set aside moves the game". No idle income, no rewards for opening the app, no ads for coins. |
| **No blind boxes** | **Keep, and make it stricter.** The catch itself is chance, so be exact: chance is fine when time pays for it and never when coins or money do. Show the odds, as the shop does now. |
| **A daily ceiling** | **Keep it for rewards, drop it for the timer.** Somebody with a real six-hour day must not be told their work stopped counting. Fish stop after four counted hours; the minutes, the log and the fish diary go on. "Cooler's full. The rest is just for you." |
| **Tide after your usual day** | **Soften.** On the desktop it rewards doing more than usual. For general focus that leans toward overwork, so the tide comes in when you reach the goal *you* set and has three levels, the last one an hour past it. After 23:00 nothing is offered. |
| **A missed day halves the streak** | **Drop.** See section 6. |
| **No real money** | **Has to change** if this should pay for itself. Money may buy looks and extras, never fish, luck, speed or a second chance. See section 8. |
| **Fish must be fed, lagoon earns coins** | **Drop both.** They are reasons to check the phone, and hungry fish are guilt with fins. |

## 3. Screens

Portrait, thumb zone at the bottom, one main button per screen.
Style as in the desktop game: chunky low-poly world, cream paper cards, wooden planks, Jersey 15 type.

### Home

```
+------------------------------+
|  9:41                        |
| [lantern] 3 of 4      o 1240 |  this week's days, coins
|                              |
|   ~ pale trees, cream sky ~  |
|                              |
|        __                    |
|       (oo)  otter      [Bill]|  market boat, far off
|  =====/||\----.              |
|  |book|       |              |
|~~|~~~~|~~~~~~~o~~~~~~~~~~~~~~|  float on the water
|  |    |   ><>                |
|  |    |          <><   ><>   |  your fish, a few at a time
|  |____|    <><               |
|                              |
|  A big shadow by the reeds.  |  one line of news, or none
|                              |
|  ( chapter 3 notes      v )  |  paper tag: the task
|  ( 10  15 [25] 50  ~ )       |  the reel: how long
|                              |
| +--------------------------+ |
| |        HOLD TO CAST      | |
| +--------------------------+ |
|   Lagoon   Journal   Shop    |
+------------------------------+
```

No badges with numbers except "cards to flip".

### Session, beside you

```
+------------------------------+
|                              |
|            ( )               |  the sun is the clock:
|      .             .         |  left at the start,
|                              |  right at the end
|                              |
|                              |
|          __                  |
|         (--)                 |  breathes, blinks
|  =======/||\-----.           |
|                  |           |
|~~~~~~~~~~~~~~~~~~o~~~~~~~~~~~|
|                              |
|                              |
|                              |
|       chapter 3 notes        |  dim
|                              |
|     tap: minutes left        |  fades after 3 s
|     hold: reel in            |
+------------------------------+
```

Face down is the same screen in full black.

### Lock screen and Dynamic Island

```
+------------------------------+     compact:
| o  Line's in       18:24     |     ( o ======= 18:24 )
|    chapter 3 notes           |
|    [=========-------]        |     at the end:
+------------------------------+     ( ! ==  A bite  )
```

The task name is hidden on the lock screen unless the player allows it.

### Reveal

```
+------------------------------+
|  \    \     |     /    /     |
|    \    \   |   /    /       |  dithered rays in the
|  +------------------------+  |  color of the rarity
|  | Rare            New!   |  |
|  |                        |  |
|  |        ,/|___          |  |
|  |      <  o    \/|       |  |
|  |        `\|---/\|       |  |
|  |                        |  |
|  |       Mirror Carp      |  |
|  |     41 cm   * * *      |  |
|  |                        |  |
|  | Caught while:          |  |
|  | chapter 3 notes        |  |
|  | 25 minutes, Thursday   |  |
|  +------------------------+  |
|    [ Sell o 38 ] [ Keep ]    |
|                              |
|   1 more, face down:  [?]    |
|          flip later          |
+------------------------------+
```

### Lagoon

```
+------------------------------+
| < Dock           12 of 20    |
|~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~|
|    <><        ><>            |
|          ___                 |
|   ><>   (o  )>     <><       |
|          ```                 |
|      (\                      |
|      ( \    <><        ><>   |
|      lighthouse              |
|  ,,,,,,,,,,,,,,,,,,,,,,,,,,, |
|                              |
| +--------------------------+ |  tap a fish:
| | Gerald, a Bluegill       | |
| | Caught while: laundry    | |
| | 15 minutes, 3 November   | |
| +--------------------------+ |
| [ All ][ Thesis ][ Laundry ] |  filter by task
+------------------------------+
```

"Thesis" shows only the fish the thesis brought in.
That view is the picture people will share.

### Shop

```
+------------------------------+
| < Dock  The Long Bill o 1240 |
| /\/\/\/\/\/\/\/\/\/\/\/\/\/\ |  striped awning
|  (Bill)  "New every morning. |
|           I row very early." |
| +----------+  +----------+   |
| |  ><>     |  |  <><     |   |  two fish of the day,
| |  o 640   |  |  o 280   |   |  you see what you buy
| +----------+  +----------+   |
| +----------+  +----------+   |
| | top hat  |  | sandcastle|  |
| |  o 900   |  |  Yours   |   |
| +----------+  +----------+   |
|                              |
|   (otter wearing the hat,    |  try on before paying
|    free to try)              |
|        [ Buy  o 900 ]        |
|                              |
|  Today  Rods  Looks  Lagoon  |
+------------------------------+
```

### First launch

```
+--------------+ +--------------+ +--------------+
|              | |              | |    \  |  /   |
|     __       | |              | |  +--------+  |
|    (oo)      | |   Now turn   | |  |  ><>   |  |
|  ==/||\--.   | |   me over.   | |  |Bluegill|  |
|          |   | |              | |  | 14 cm  |  |
|~~~~~~~~~~o~~~| |   Breathe    | |  +--------+  |
|              | |   for one    | |              |
| "I fish when | |   minute.    | |  "Will bite  |
|  you focus." | |              | |  anything."  |
|              | |  I will tug. | |              |
| [HOLD TO CAST| |              | | Name: _____  |
|              | |              | |    [ Keep ]  |
+--------------+ +--------------+ +--------------+
      1                 2                3
```

No account, no questions, no permission screens before the first fish.
**Fact:** one Finch review says ten minutes of setup and a quiz that changed nothing left them "already overwhelmed" [S2].

## 4. First five minutes, first seven days

### First five minutes

1. **0:00** The otter is on the dock.
   One line, one button.
2. **0:10** First cast, with the ticks and the plop.
3. **0:15** "Now turn me over. Breathe for one minute."
   One minute, because a stranger will not give 25 yet.
4. **1:15** The desk thumps.
   They turn the phone over: a Bluegill, always, so the first moment never fails.
5. **1:40** Name it, keep it, watch it swim into an empty lagoon.
6. **2:00** "That was one minute. What are you putting off?"
   They type a task and choose 10, 15 or 25.
7. **2:20** Only now ask to send notifications: "So I can tell you when something bites."
8. **2:40** Real cast.
   Phone down.
9. **When it ends** two fish, the first "Caught while" line, the first lantern.

If they leave at step 6, one message the next day at the hour they first opened it: "The line is out whenever you are."
After that, silence unless they turned reminders on.

### First seven days

The pace comes from a small simulation I ran with the desktop catalog's species and simplified odds: one catch per 12.5 minutes, 60 minutes a day, five days a week, and a legend about every 20 catches (more often than on the desktop).
In it, the median player meets about 10 species in week one, the first mutant on day 4, and the first legend and the second water on day 8.
The table nudges two of those so that they land inside the first week.

| Day | What is new | Why they come back tomorrow |
|---|---|---|
| 1 | First fish, first named fish, first lantern | Bill's boat on the horizon: "I open tomorrow." |
| 2 | Bill's shop: enough coins for one hat | Three dark outlines in the journal with clues |
| 3 | Pick a rhythm: 3, 4 or 5 days a week. Offer "Put my apps away", sooner if they drifted twice | A shadow by the reeds, today's hint of what is near |
| 4 | First mutant (made certain by day 5) | It moves differently. What other kinds are there? |
| 5 | The filter by task appears | "Thesis: 6 fish" |
| 6 | Night Shift River can be bought | A new place, new outlines |
| 7 | Bill's Sunday letter, and a legend on the line soon | The legend holds on across sessions, and never gets away |

New things arrive one a day at most, and only after a session.
Days here are days with a session, so somebody who comes twice a week misses nothing.

## 5. What carries over, what goes, what is new

### Carries over

- The flip card with outline, clue and rising color.
- All the art: 121 species, 9 mutants, 8 characters, 9 rods, 15 hats, 12 floats, 20 decor pieces, 6 waters.
- The rules engine's shape: pull adds up, a catch lands, the remainder stays on the line.
- "Unmet species are twice as likely", legends that never escape, visible odds.
- Bill, the Long Bill, buying in two taps, free try-on.
- The sky by the real clock, the voice (short, dry, kind) and the sound palette.

### Cut for version one

| Cut | Why |
|---|---|
| Feeding and idle coins | Reasons to check the phone. For good, not only for version one. |
| Pearls | One currency is enough. |
| Bait types | A choice before every cast is friction. Rods carry the progress. |
| Rolls and speed rules | They belong to flashcards. |
| Six tide fish | They depend on doing more than usual. Later as seasonal visitors. |
| Friends server | Privacy and moderation work. Test the idea by hand first. |
| Nest and breeding | The first update. It is the best long-term system, but it says nothing about whether the loop is fun. |
| Settings with four trays | Six switches do. |

Change some wording: "Both heads think the answer is C" is fine for students, while "Mnemonic Moray" and "Pop Quiz" need a second look if the audience widens.

### New because it is a phone, ranked

| # | Idea | Value | Effort | Verdict |
|---|---|---|---|---|
| 1 | **Turn the phone over to flip, thump when it bites** | Very high: I saw it in none of the rival listings | Medium | **V1.** The heart of the app. |
| 2 | **"Caught while" on every fish** | Very high: gives the fish meaning | Low | **V1** |
| 3 | **Live Activity and Dynamic Island** | High, and expected: rivals have it | Low | **V1** |
| 4 | **Reliable end alert, with "Loud bite"** | High: a timer that fails is deleted | Low | **V1** |
| 5 | **App shield ("Put my apps away")** | High for the people who need it | Medium, plus Apple's approval | **V1 if approval comes**, else first update |
| 6 | **Home Screen widget**: otter, lantern, cast button | High | Low to medium | **V1**, one size |
| 7 | **StandBy** | Medium | Low: it comes with the Live Activity | **V1**, polish only |
| 8 | **Action button, Siri, Shortcuts** | Medium | Low | V1 if the widget's code gives it for free |
| 9 | **Fishing together** | High | High | Later. Friends' animals on the same dock, nobody can ruin it for others. |
| 10 | **Apple Watch tug** | Medium: a bite on the wrist while the phone is in another room | Medium | Later |
| 11 | **Counting Anki study** | Medium for a few | Medium | Later, for the first fans |
| 12 | **Habits and to-do lists** | Low for us | High | **Kill.** That is Finch's home. One line of text is our whole task system. |
| 13 | **Health "mindful minutes"** | Low | Low | **Kill.** Study is not meditation. |
| 14 | **Leaderboards by minutes** | Harmful | Low | **Kill.** They reward overwork and lying. |
| 15 | **Camera, AR, swinging the phone to cast** | Low | High | **Kill.** Funny once, awkward in a library. |
| 16 | **AI coach** | Low | Medium | **Kill.** **Fact:** Forest reviewers complain about AI there [S2]. |

Notes on the platform:

- **Live Activity. Fact:** it runs up to eight hours, cannot reach the network by itself, changes only when the app or a push updates it, and in StandBy fills the screen [S11].
  A countdown with no news in between therefore needs no server, which is what we want anyway.
- **App shield. Fact:** apps need Apple's approval for this, and developers report waits from days to over two months [S12].
  Ask for it early, whatever else is decided.
- **Fishing together. Fact:** Duolingo says learners with a shared streak are 22% more likely to do their daily lesson; that is a correlation they report, not proof [S13].
  **Fact:** in Forest's group mode everybody's tree dies when one person leaves, according to a review [S14].
  Do the opposite: everybody who finishes adds a fish to a shared net.

## 6. Reasons to come back

### What is known to work

- **Fact:** an analyst using Sensor Tower data puts Finch at 54% after one day and 37% after seven, against 51% and 35% for Duolingo [S15].
  These are estimates, but they show a gentle app can hold people as well as a pushy one.
- **Fact:** when Duolingo separated the streak from the daily goal, so that one small lesson kept it, 14-day retention rose 3.3% and over 40% more learners had a streak of seven days or longer [S16].
  Small doors work better than high ones.
- **Fact:** Duolingo says widget users stay far better even after allowing for their being keener, without giving a number [S17].
- **Fact:** in a study of 96 people forming a habit, one missed day made no meaningful difference, while being very inconsistent did [S18].
- **Fact:** Pokemon Sleep, which has one reveal each morning and counts at most two sleeps a day, has earned about 235 million dollars in three years [S19].
  A capped game with one good reveal can hold people; its brand surely helped too.

### Daily

1. **The unopened fish.**
   The strongest reason, and it is only there if you focused.
2. **Today's shadow.**
   One outline is a little likelier today, and a hint says so.
   It comes round again, so missing it is no loss.
3. **Bill's stall**, two fish and one marked-down thing.
4. **The lantern** on the widget, lit after ten minutes.

### Weekly: a rhythm instead of a streak

- You choose 3, 4 or 5 days.
  The board shows that many lanterns and nothing about the days between.
- Reach it and the week is lit.
  The count of lit weeks only ever goes up.
- Miss it and the next week starts fresh, with no message about the last one.
- The trade: a daily streak that breaks would probably bring more people back in week two, because loss is strong.
  I would give that up.
  People study in bursts, take weekends, and leave apps that make them feel behind.
  If test 1 shows that people drift away, try the desktop's rain checks before anything harsher.

**Bill's Sunday letter** is one screen with a picture: "You caught 14 fish this week. Nine were thesis. One was laundry, and it was the biggest."
It needs no tracking beyond what is on the phone.

### Long term

- **The journal:** 121 outlines, then nine mutations of each.
- **Four legends in every water**, each one a scene of its own.
- **Waters.**
  In my simulation somebody with 60 minutes on five days a week opens the third water around day 15 and the sixth around day 37.
  With 100 minutes it is day 9 and day 23.
  Three waters would be mostly used up within a month, so all six should ship.
- **The nest** (first update): two fish, an egg that needs a few hours of focus, and a color that cannot be caught.
- **Task albums:** "Thesis, September to May, 212 fish."
  Finishing a task closes the album with a group picture.
  I expect this to become the thing people love and share.
  Rivals have tags and session logs (FocusFishing, Pondlet), but I saw none that ties the task to the creature.
- **Visitors by month**, which return every year and can be bred.
  Nothing is ever gone for good.

### What we will not do

No message after a missed day, no countdown sales, no "your otter misses you", no reward for opening the app.
At most one message a day, and none until the player asks for reminders, apart from the end of a session and the single day-two line.

## 7. Name and position

**Position:** a cozy fishing game you play by putting your phone down.
Say "game" first; the store is full of timers.

The check was a quick web search for each name, not a trademark search and not a direct search in the App Store.

| Name | For | Against | Found |
|---|---|---|---|
| **1. Let It Bite** | It is the rule of the game in three words: leave it alone. Funny in the game's voice. | Needs the picture to say "fish" | No app by that name turned up |
| **2. Quiet Dock** | Clear, calm, says place and feeling | A little plain | No app by that name; many with "Quiet" in the title |
| **3. Bobber** | One word, and the red and white float is a ready icon that fits the Dynamic Island | Not everybody knows the word | iBobber, a fish finder, is close |
| **4. Otter Dock** | Cute, easy to find | Ties the app to one of eight animals | No exact match; many otter games |
| **5. Gone Fishing** | The best phrase there is for "do not disturb" | Too common to own | No focus app by that name turned up, but expect many uses elsewhere |

Dropped: Slack Tide, because a search for it returned only the Slack messenger.

**My choice: Let It Bite**, with the store line "Focus timer, with fish".
Use "Gone fishing" inside the app as the status friends and the lock screen see.

## 8. Version one, and three tests first

### Version one on one page

**One sentence:** cast, put the phone down, turn it over, meet a fish that remembers what you did.

**In**

1. Hold to cast; one line of task; 10, 15, 25, 50 or open.
2. Three ways to wait: face down, beside you, locked.
3. The thump, the turn, the reveal, "Caught while".
4. Fair stopping: the clock pauses when you wander, one question, nothing lost.
5. A break of five minutes that asks nothing of you.
6. All six waters, every wild species and legend, nine mutants.
7. Lagoon with up to 20 fish, names, and the filter by task.
8. Journal with outlines and clues.
9. Bill's shop with one currency: rods, hats, floats, decor, four animals.
10. Weekly rhythm with lanterns, and the Sunday letter.
11. Live Activity, one widget, end alert.
12. App shield, if Apple approves in time.
13. Everything on the phone, no account, backup through iCloud.
14. Reduced motion, VoiceOver, and a tap for every gesture.

**Out:** nest, friends, tide, pearls, bait, seasons, Watch, iPad, Android, habits, statistics beyond the letter.

**Money.**
Free: the whole game, every fish, every water.
One purchase, once, about 15 dollars: more animals and hats, extra water sounds, unlimited albums, a second lagoon.
No ads, no trackers, and never fish or luck for sale.

- **Fact:** Focus Friend's maker says the subscription and the ad tracking brought angry reviews at launch [S20].
- **Fact:** productivity apps keep only 23% of yearly subscribers at the first renewal, the weakest group in RevenueCat's report [S21].
- **Fact:** Pondoro and Forest sell faster rewards in their paid plans [S1].
  That is the line we should not cross, and it is worth saying so in the store text.

**Measures:** sessions on three or more days in week one; share of play time (under a tenth); share of fish that are given a name; sessions reeled in early and then followed by another within two days (this one shows whether the kindness works).

### Three cheap tests

These come before the build, in this order.
The groups are small, so they can show that something is broken or loved, not prove a number.

**Test 1. Do they want to turn it over?** (the feel)
The smallest possible iPhone app: cast, black screen, thump, turn, one of about ten fish.
No lagoon, no shop.
Sit with five to eight students at a table while they do a 60-second and then a 10-minute cast, once with the turn and once with an ordinary alert and a tap.
- **Good:** most reach for it at once, show it to somebody or ask to go again, and prefer the turn without being asked.
- **Bad:** they lock the phone by habit, or the thump annoys them. Then lead with the locked path and drop the gesture as the headline.
- Also measure battery and heat here.

**Test 2. Do they come back on day four?** (the loop)
The same app with the reveal, a plain lagoon, the task line and three waters.
Twelve students for seven days in a normal week, no reminders.
- **Go:** at least 7 of 12 use it on four or more days, and at least half can tell you about one particular fish and what they were doing.
- **Stop or rethink:** fewer than 4 of 12.
- The question to ask at the end: "I am switching it off tomorrow. What will you miss?"

**Test 3. Which story makes strangers stop?** (the reason to pick it)
Three short clips of the same art for the same audience, each with its own sign-up page:
(a) the thump and the turn, (b) "every fish remembers what you did", (c) "121 fish, nine mutations".
Compare sign-ups per hundred views, and read the comments for "isn't this just...".
- If none does clearly better than an ordinary cute timer clip, the crowded market is telling us something.
- **Fact:** Focus Friend's maker tested six versions of the bean in live streams and dropped the first style because of what viewers said [S20].

Test 3 needs the owner's go, because it is public.

## 9. What the owner should decide

1. **Go on in a crowded niche?**
   My advice: yes to the tests, no to the full build until tests 1 and 2 pass.
2. **Main person:** students first (my pick) or everybody.
   It decides the jokes, the legends and where to find testers.
3. **Rule changes:** the ceiling limits fish but not the timer, lit weeks replace the streak, feeding and idle coins go.
4. **Money:** one purchase of about 15 dollars with the whole game free (my pick), a subscription, or nothing.
5. **Name:** Let It Bite, or another; then a proper trademark check.
6. **Apple's approval for app shielding:** somebody with the developer account has to ask, and the wait can be long.

## Not checked or uncertain

- None of the rival apps was installed; what I say about them comes from their listings, screenshots and reviews.
- Rating counts are for the US store only, and for three of the smaller rivals I read only the start of the listing.
- Reviews were read from the 50 to 100 "most helpful" per app, some of them years old, so a complaint may be fixed by now.
- The simulation is simplified: no rods, and the player moves on at 60% of a water and never goes back.
- Battery, heat, haptics through a desk and habits of locking the phone need a real device.

## Sources

"Opened" means the page or data itself was fetched, for web articles through a tool that extracts the relevant parts; "search summary" means I read a summary of the search result and not the page.

- [S1] App Store listings through Apple's public lookup service, 2026-12-25, opened. [Finch](https://apps.apple.com/us/app/id1528595748), [Forest](https://apps.apple.com/us/app/id866450515), [Focus Friend](https://apps.apple.com/us/app/id6742278016), [FocusFishing](https://apps.apple.com/us/app/id6754167200), [Little Halfday](https://apps.apple.com/us/app/id6762449631), [Pondoro](https://apps.apple.com/us/app/id6782290304), [Odd Catch](https://apps.apple.com/us/app/id6836290363), [Pondlet](https://apps.apple.com/us/app/id6843314570), [Pomofish](https://apps.apple.com/us/app/id6758751129), [Focus Fish](https://apps.apple.com/us/app/id6745766537), [Chinese focus fishing app](https://apps.apple.com/us/app/id6449676886)
- [S2] US App Store reviews of Focus Friend, Forest and Finch from Apple's public review feed, opened. Single users' opinions.
- [S3] [Slate on Finch, September 2026](https://slate.com/technology/2026/09/finch-app-self-care-wellness-review.html), opened. One writer's experience.
- [S4] [Finch help: Understanding Streaks](https://help.finchcare.com/hc/en-us/articles/37780736136205-Understanding-Streaks), search summary.
- [S5] [Biwer and others 2023, Pomodoro and self-regulated breaks](https://pubmed.ncbi.nlm.nih.gov/36859717/), search summary of the abstract. Later papers describe some of its results differently.
- [S6] [Apple: CHHapticEngine](https://developer.apple.com/documentation/corehaptics/chhapticengine.md) and developer forum posts, search summary.
- [S7] [Apple: AlarmKit session, WWDC 2025](https://developer.apple.com/videos/play/wwdc2025/230/), [developer report of late alarms](https://developer.apple.com/forums/thread/825427), search summary.
- [S8] [Shen, Fishbach and Hsee 2015](https://ideas.repec.org/a/oup/jconrs/doi10.1086-679418.html), [Shen, Hsee and Talloen 2018](https://static1.squarespace.com/static/5466fcd7e4b0d83293697c8b/t/5b6a6539f950b70e700d7dd1/1533699387624/2018_ShenHseeTalloen_UncertaintyResolution_RepetitionDecision_JCR.pdf), search summary.
- [S9] [Albulescu and others 2022, micro-breaks](https://pmc.ncbi.nlm.nih.gov/articles/PMC9432722/), search summary.
- [S10] Apple developer forum threads on detecting the lock, for example [744170](https://developer.apple.com/forums/thread/744170), search summary.
- [S11] [Apple: Displaying live data with Live Activities](https://developer.apple.com/documentation/activitykit/displaying-live-data-with-live-activities.md), opened.
- [S12] [Apple: Family Controls](https://developer.apple.com/documentation/familycontrols.md) and forum threads such as [826592](https://developer.apple.com/forums/thread/826592), search summary.
- [S13] [Duolingo: Friend Streak](https://blog.duolingo.com/friend-streak/), search summary.
- [S14] [Headway's review of Forest](https://makeheadway.com/blog/forest-app-review/) and other reviews, search summary; which one said it is not certain.
- [S15] [Deconstructor of Fun on Finch](https://www.deconstructoroffun.com/blog/x0hd2ssr80y5n7gv0w967pg7hwd7tl), opened.
- [S16] [Duolingo: Improving the streak](https://blog.duolingo.com/improving-the-streak), opened. Relative changes.
- [S17] [Duolingo: Widget](https://blog.duolingo.com/widget-feature), opened.
- [S18] [UCL on Lally and others 2010](https://www.ucl.ac.uk/news/2009/aug/how-long-does-it-take-form-habit), search summary.
- [S19] [Pokemon Sleep at three years](https://www.pocketgamer.biz/pokmon-sleep-surpasses-230m-in-three-years/) and related coverage, search summary.
- [S20] [RevenueCat interview with Focus Friend's maker](https://www.revenuecat.com/blog/growth/bria-sullivan-focus-friend-launched-podcast-2026), opened.
- [S21] [RevenueCat, State of Subscription Apps 2026, productivity](https://www.revenuecat.com/state-of-subscription-apps-2026-productivity), search summary.
