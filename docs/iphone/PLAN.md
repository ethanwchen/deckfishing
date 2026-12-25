# iPhone focus app: the plan

Status: proposal, 2026-12-25, changed the same day by the owner: no face-down flip.
Nothing is built.
It merges [business.md](business.md), [design.md](design.md) and [tech.md](tech.md), which hold the sources and the uncertain points.
Where design.md speaks of laying the phone face down, this plan replaces it.

## The idea

Start a session, and the otter fishes while you work.
You choose how, and can switch at any time:

- **On your desk:** the otter fishes on your screen, dimmed and slow to save battery, like the small box beside the cards in Anki.
  Fish go quietly into the cooler.
- **Phone locked:** the otter and the time left sit on the lock screen, and in the Dynamic Island on phones that have it.
  This uses almost no battery.

Both earn the same.
When the time is up you flip your catches, as in the Anki game.
Each fish remembers what you were working on, so the lagoon becomes a record of real work.

First audience: university students with an iPhone beside their laptop.
It is its own app, not a companion to the Anki game.

## The honest market view

- At least eight fish-themed focus timers exist and none shows more than 5 US ratings.
- Focustown, low-poly and made by two people, is estimated at about $50K a month, so the style can sell.
- "Cozy fishing timer" is therefore not enough.
  Our real differences are the look, the depth of the game, and fish that remember your work.
  None of these is proven to win people over, which is what step 0 tests.
- The case for not building is strong, so cheap tests come first and can stop the project.

## Where the reports disagreed, and what I chose

| Question | Choice | Why |
|---|---|---|
| Subscription or one purchase | Free game plus Plus: $3.99 a month, $24.99 a year, $49.99 once | New content needs steady income, and the one-time price serves people who dislike subscriptions. It can wait: no early test depends on it. |
| Breeding in version one | First update | It does not tell us whether the loop is fun. It stays free. |
| Blocking other apps | Optional, free, and never needed for launch | Apple must approve it and does not allow charging for it. |
| Someone locks the phone | Counts in full | Apple gives no reliable way to tell locking from leaving, so we trust people. |

What the lock screen cannot do: it shows a still picture and a countdown, not the moving scene, and it cannot show live catches without a server.
The catches wait in the cooler instead.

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
| 1. On a real phone | A tiny app: cast, the otter fishing on screen or on the lock screen, then the flip. 5 to 8 students. Measures battery and heat over 60 minutes at different speeds. | The battery use is acceptable, the phone stays cool, the screen does not distract, and people like the reveal |
| 2. A week | One water, about 20 fish, 12 students for seven days | At least 7 use it on four or more days. Rethink if fewer than 4 do. |
| 3. Version one | All six waters, mutants, lagoon, journal, shop, Live Activity, one widget, Plus | TestFlight week holds up |
| 4. Launch | Study creators and our own clips first, no paid ads | |

Steps 0 and 1 can run at the same time.

## Name

The owner prefers Focus Fishing.
An app called FocusFishing is already on the US App Store in the same category (since October 2025), so using it as the main name invites confusion and a possible refusal or complaint.
Suggestion: a name of our own with Focus Fishing as the line under it, for example "Otter Dock: Focus Fishing".
No trademark check has been done.

## Decisions for the owner

1. The name in front of "Focus Fishing".
2. Post the clips, and from which account?
3. A real iPhone and an Apple developer account for step 1.
