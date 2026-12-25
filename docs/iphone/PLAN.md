# iPhone focus app: the plan

Status: proposal, 2026-12-25.
Nothing is built.
It merges [business.md](business.md), [design.md](design.md) and [tech.md](tech.md), which hold the sources and the uncertain points.

## The idea

Put your phone face down, do your thing, and turn it over to see what you caught.
The phone itself is the card you flip.

1. Hold to cast, then lay the phone face down.
   The screen goes black.
2. When the time is up, the phone thumps like a bite, heavier for a rarer fish.
3. Turn it over to reveal the catch.
4. Each fish remembers what you were working on, so the lagoon becomes a record of real work.

First audience: university students with an iPhone beside their laptop.
It is its own app, not a companion to the Anki game.

## The honest market view

- At least eight fish-themed focus timers exist and none shows more than 5 US ratings.
- Focustown, low-poly and made by two people, is estimated at about $50K a month, so the style can sell.
- "Cozy fishing timer" is therefore not enough.
  Our two real differences are the face-down flip and the depth of the game.
- The case for not building is strong, so cheap tests come first and can stop the project.

## Where the reports disagreed, and what I chose

| Question | Choice | Why |
|---|---|---|
| Subscription or one purchase | Free game plus Plus: $3.99 a month, $24.99 a year, $49.99 once | New content needs steady income, and the one-time price serves people who dislike subscriptions. It can wait: no early test depends on it. |
| Breeding in version one | First update | It does not tell us whether the loop is fun. It stays free. |
| Blocking other apps | Optional, free, and never needed for launch | Apple must approve it and does not allow charging for it. |
| Someone locks the phone | Counts in full | Apple gives no reliable way to tell locking from leaving, so we trust people. |

The weak point is locking.
The thump and the black screen work only while the app is open.
A locked phone gets an ordinary alert, and many people lock by habit.
Test 1 has to answer this.

## Rules

- Money never buys fish, coins, luck, speed or a longer day.
- No blind boxes and no ads.
- Only finished focus time moves the game. We trust people about what they did with it.
- Fish stop after about four counted hours a day. The timer never does.
- Stopping early loses nothing already caught.
- "No real money" in the Anki game stays as it is.

## How it is built

- A native Swift app owns time, saves, blocking, purchases, the Live Activity and widgets.
- The existing game page stays as the picture inside it, with a new portrait view.
- The rules move from Python to TypeScript and are checked against the Python version.
- No server at launch. Saves sync through the player's own iCloud.
- Pacing is redone for time: about one catch per 12.5 minutes. Today's card pace would give about 30 fish in 25 minutes.

## Steps, each able to stop the next

| Step | What | Go on if |
|---|---|---|
| 0. Clips | Post about 20 short clips of the current game over three weeks | At least two pass 50,000 views and people ask for the app. Stop and rethink if none passes 5,000. |
| 1. The flip | A tiny app: cast, face down, thump, flip. Also measures battery, heat and locking on a real phone. 5 to 8 students. | Turning it over feels great, the phone stays cool, and locking does not spoil it |
| 2. A week | One water, about 20 fish, 12 students for seven days | At least 7 use it on four or more days. Rethink if fewer than 4 do. |
| 3. Version one | All six waters, mutants, lagoon, journal, shop, Live Activity, one widget, Plus | TestFlight week holds up |
| 4. Launch | Study creators and our own clips first, no paid ads | |

Steps 0 and 1 can run at the same time.

## Decisions for the owner

1. Is the face-down flip the heart of the app?
2. Post the clips, and from which account?
3. A real iPhone and an Apple developer account for step 1.
4. The name. Let It Bite is the favourite; it has had a quick web search, not a trademark check.
