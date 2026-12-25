# iPhone focus app from the existing fishing game: technical plan

Date: 2026-12-25.
Plan only; nothing in the repo was changed.
Labels used below: **[V]** verified (link, file:line, or measured today), **[R]** reported by developers or press and not confirmed by Apple, **[I]** my inference.
Paths such as `home.js:78` are inside `~/Developer/deckfishing/addon/web/` unless they start with `addon/` or `docs/`.

## 0. Recommendation

Build a native Swift app that owns time, saving, blocking, purchases and every system surface, and keep the existing page as its game view inside a WKWebView.
Port the rules from Python to TypeScript and run them natively in JavaScriptCore, outside the web view.
Do not use Capacitor, React Native, Unity or Godot, and do not redraw the game in RealityKit.

Why this one:

1. The page already runs in a real WKWebView on iOS 27 in the Simulator, with a 39 line Swift shell, a small host page (viewport tag, top padding) and canned answers. No game file was changed. **[V]**
2. It is very cheap to draw: 184 x 200 pixels, about 130 draw calls and 54,000 triangles at 30 fps. **[V]**
3. The hard parts of a focus app (blocking, Live Activity, lock handling, widgets) are Swift app extensions in every option, so a cross-platform layer removes none of that work. **[V for the extension requirement, I for the conclusion]**
4. A redraw would mean rewriting about 413 KB of drawing code and 344 KB of UI code to arrive at the same picture. **[V sizes]**

What would change my mind: if a 60 minute run on a real phone shows clearly more heat or battery use than a native scene (risk 1), or if App Review rejects a build that has the native features listed in section 2 (risk 2).

## 1. What can be reused

### Size **[V, measured]**

| Part | Files | Size | Fate on iPhone |
|---|---|---|---|
| World and creatures | `world.js`, `fish.js`, `bodies.js`, `chars.js`, `hats.js`, `rods.js`, `decor.js` | 2,162 lines, 413 KB | Keep as is |
| Game UI | `home.js`, `shop.js`, `tide.js`, `friends.js`, `settings.js`, `post.js` | 344 KB | Keep; reword, enlarge touch targets, trim settings |
| Sound | `audio_synth.js`, `audio_sounds.js`, `audio_place.js`, `sfx.js` | 82 KB | Keep; the shell sets the audio session |
| Scene beside the cards | `review.js`, `review.html` | 33 KB | Reuse its ideas and idle pacing for the session screen; replace its layout |
| Styles | `home.css`, `settings.css` | 101 KB | Keep; add safe areas and a full height layout |
| Library, font, data | three.js r152 (633 KB), Jersey 15 (104 KB, OFL), `catalog.json` (40 KB, 121 fish) | 777 KB | Keep |
| Rules | `addon/engine.py` | 865 lines, 75 functions, 22 page actions | Port to TypeScript |
| Friends client | `addon/friends.py` | 647 lines | Port later, not for launch |
| Anki glue | `addon/__init__.py`, `addon/settings.py` | 905 lines | Replaced by Swift; the save checks in `settings.py:140-166` are worth porting |
| Server | `backend/` (Worker and D1, never deployed) | 348 lines of source | Later |

All web files together are 1.7 MB on disk.
For comparison, Forest lists 855.9 MB and Focus Friend 451.1 MB ([Forest](https://apps.apple.com/us/app/id866450515), [Focus Friend](https://apps.apple.com/us/app/id6742278016)). **[V]**

### How the page depends on the rules

- One narrow bridge: `raw(a, p)` at `home.js:78` sends `{a, p}` and gets `{ok, res, state}` back through `window.pycmd`. **[V]**
- Calls run one at a time in order, and the page redraws from the returned state. **[V]**
- Two pushes come the other way: `DF.pushed` (`home.js:664`) and `DF.friends`. **[V]**
- A shell therefore only has to supply `window.pycmd`; that is exactly what my test shell did. **[V]**
- A normal state is 9 KB of JSON; the largest I could build (300 waiting fish, 26 kept, full journal) is 34 KB for the page and 49 KB as a save. **[V]**
- `engine.py` imports only the Python standard library and no Anki code. **[V]**

### What is tied to cards, not time

- 38 lines of `engine.py` mention cards. **[V]**
- The ones that need a new design: `credit_review` (237), the per-card lucky roll (268, constants at 33-35), `undo_reviews` (285), the same-card limit (26), `_roll` (227), `usual` (202), `_tide` (212), the "cards" goal in `roll_day` (167), and `offer_chest` (653), which fires when no cards are due.
- Pacing must change.
  At the usual 8.7 seconds a card, the present rules give about 17 fish in 14.5 minutes, 30 in 25 minutes and 149 in two hours with the first rod. **[V, simulated]**
  The game was balanced for 100 cards a day, about 15 minutes; a focus user may do one to two hours. **[I]**
  Without new numbers the content would run out several times faster than intended.
- The text needs a pass: the UI files use "card", "deck", "study" and "review" throughout, and the dock is made of flashcards.
  A dock of books or notebooks would keep the shape. **[I]**

### Draw cost **[V, on this Mac, not on a phone]**

| Scene | Canvas | Draw calls | Triangles | Script time per frame |
|---|---|---|---|---|
| Phone width 402, rich save, WebKit | 184 x 200 | 130 | 54,000 | 1.0 ms |
| Phone, new player | 184 x 200 | 56 | 17,000 | 0.35 ms |
| Phone, 26 fish, most of them mutants | 184 x 200 | 145 | 73,000 | 1.05 ms |
| Phone, scene stretched to 760 points tall | 184 x 380 | 127 | 53,000 | not measured |
| Desktop 1000 wide | 480 x 230 | 175 | 59,000 | 1.35 ms |

- The game draws at half size with whole-pixel scaling (`home.js:295`), caps itself at about 33 fps, and has a 16 fps saver mode (`opts.js:10`).
- The review scene drops to a quarter of that when nothing happens (`review.js:126`).
- It asks for the low-power GPU and uses no antialiasing (`world.js:188`).
- In the iOS 27 Simulator inside WKWebView: WebGL works, 184 x 200, about 130 calls, 60 animation callbacks a second, audio reaches the running state without a tap.
- Not measured: anything on a physical iPhone.

### What assumes a mouse or a wide window **[V]**

- It already has a phone layout: no sideways scrolling at 402 or 375 points, and taps on the bar and on the cooler in the scene open the right sheets in WebKit.
- Fish and bubbles react to `mousemove` (`home.js:654`, `shop.js:305`), and there are 37 `:hover` rules in `home.css` and 13 in `settings.css`.
  Taps work because browsers send a mouse event first; swiping through bubbles probably will not. **[I]**
- Touch targets under 44 points: the gear is 34 x 36, the plank buttons are 38 to 42 wide and 40 tall, close is 44 x 40, journal tabs are 36 tall, some shop tags 30 tall.
- The stage is a fixed 400 points tall below 720 wide (`home.css:202`).
  Stretched to 760 points it still draws at the same cost, but the otter becomes too big and is cut off at the right edge, so a portrait camera frame is needed; `frame(top, bottom)` in `world.js` already exists for that.
- There is no viewport tag or safe-area handling, because Anki supplies the page.
- A lost WebGL context is only prevented from closing the page; the review scene then stays blank (`review.js:9`).
  On a phone the shell should reload the page instead.
- The daily market stall is seeded with Python's random generator (`addon/engine.py:580`), so a TypeScript port will show other goods on the same day.
  That does not matter unless a save is shared live.

## 2. The options compared

| | Swift shell + page in WKWebView | Capacitor | React Native / Expo | SwiftUI + SceneKit, RealityKit or Metal | Unity or Godot |
|---|---|---|---|---|---|
| Look | Identical | Identical | Identical only if the page stays in a web view; expo-gl still needs all UI rebuilt | Must be redrawn, custom shaders and the painted fish included | Must be redrawn, UI included |
| Battery and heat | Low draw cost; one extra web process; unproven on device | Same | Same or worse | Best possible | Whole engine for a small scene |
| Offline | Yes, files in the bundle | Yes | Yes | Yes | Yes |
| Guideline 4.2 risk | Medium alone, low with native features | Slightly higher | Low to medium | Lowest | Low |
| Haptics | Swift, called over the bridge | Plugin | Plugin | Direct | Plugin |
| Widgets, Live Activity, Screen Time | Swift extensions in the same project | Swift extensions plus a plugin | Swift extensions plus config plugins | Same project | Swift extensions plus a plugin |
| Upkeep for one person | Swift for the system, web for the game | Adds a layer and its upgrades | Adds the most moving parts | One language, but the art is forked from the Anki version for good | Two projects, engine upgrades |

Notes behind the table:

- Capacitor is also WKWebView, so it gives the same picture and the same review question.
  It earns its place only if Android ships soon. **[I]**
- SceneKit is "soft deprecated" since WWDC25 and gets only critical fixes; Apple points new work to RealityKit ([WWDC25 session 288](https://developer.apple.com/videos/play/wwdc2025/288)). **[V via Apple's session, read through a search summary]**
- Unity Personal is free under $200K of revenue and funding ([Unity](https://unity.com/products/pricing-updates)). Cost is not the reason to avoid it.
- Widgets and Live Activities cannot show the web view.
  They need still pictures: render the otter, the bobber and the fish to PNG from the same page code at build time. **[I]**

### App Review

- 4.2 asks for "features, content, and UI that elevate it beyond a repackaged website" ([guidelines](https://developer.apple.com/app-store/review/guidelines/), last updated 2026-10-16). **[V]**
- Developers report repeated 4.2 rejections for wrapped websites ([thread](https://developer.apple.com/forums/thread/806726)). **[R]**
- I found no public case of a bundled, offline three.js game being accepted or refused. This stays open until a first submission.
- 2.5.2 forbids downloading code that changes features, so all page code ships in the bundle and catalog updates are data only or go through an update. **[V rule, I application]**
- 4.7 is about software "not embedded in the binary", so it should not apply here. **[I]**
- Make these native, so the app cannot be called a website: session setup and timer, app picker and shields, Live Activity, Home Screen widget, haptics, purchases, onboarding and settings. **[I]**

### Why the rules should be TypeScript in JavaScriptCore, not Swift

- The rules must run when the web view is gone, so they cannot live in the page.
- JavaScriptCore runs the same file natively without a web view, and it ships with iOS.
- The same file also runs in the browser test page, in Node tests, on the Cloudflare server and in a later Android version.
- Swift would be equally sound if the owner is sure there will never be an Android or web version.
- Python stays the reference for Anki.
  Keep the two honest with shared test cases exported from Python as JSON, with random numbers supplied as input. **[I]**

## 3. Knowing whether someone focused

### The short answer

iOS never tells an app "this person was focusing" or "they opened Instagram".
There are two workable designs: trust the person, or shield the distracting apps so that leaving does no harm.
Offer both, and make the second one free.

### Screen Time frameworks

What they can do **[V]**:

- The person grants access with Face ID or Touch ID as an "individual", and picks apps in Apple's own picker "without revealing their choices to the app" ([Family Controls](https://developer.apple.com/documentation/familycontrols), [requestAuthorization](https://developer.apple.com/documentation/familycontrols/authorizationcenter/requestauthorization(for:))).
- `ManagedSettings` covers chosen apps with a shield: up to [50 app tokens](https://developer.apple.com/documentation/managedsettings/shieldsettings/applications-swift.property), or [whole categories or everything with exceptions](https://developer.apple.com/documentation/managedsettings/shieldsettings/activitycategorypolicy).
- The shield's look and buttons are ours. Since iOS 26.5 a button can [open our app](https://developer.apple.com/documentation/managedsettings/shieldactionresponse/openparentalcontrolsapp).
- `DeviceActivity` calls an extension when a schedule starts or ends, or when chosen apps pass a usage limit.

What they cannot do **[V]**:

- Monitoring intervals are at least [15 minutes](https://developer.apple.com/documentation/deviceactivity/deviceactivitycenter/monitoringerror/intervaltooshort) and at most one week, with at most [20 at once](https://developer.apple.com/documentation/deviceactivity/deviceactivitycenter/monitoringerror/excessiveactivities).
- Usage reports are drawn by a sandboxed extension that cannot use the network or [move the data out](https://developer.apple.com/documentation/deviceactivity/deviceactivityreport). So no fish can depend on "minutes on social media".
- Real app names and web history are only available through [FamilyActivityData](https://developer.apple.com/documentation/familycontrols/familyactivitydata), in the EU, with another entitlement. Do not design for it.
- An individual can take the permission back or delete the app at any time. This is a commitment aid, not a lock.

Entitlement:

- The Account Holder must request Family Controls distribution, and the same request for each extension (monitor, shield look, shield action, report) ([Apple](https://developer.apple.com/documentation/familycontrols/requesting-the-family-controls-entitlement)). **[V]**
- Development on your own devices works before approval; TestFlight and the App Store need it. **[V that a development capability exists and distribution needs approval; I that TestFlight counts as distribution]**
- Apple publishes no turnaround time that I could find.
  Forum reports range from one day to nearly a month, with extensions slower ([overview](https://developer.apple.com/forums/topics/family-controls), [a month](https://developer.apple.com/forums/thread/827181)). **[R]**
- One developer was approved on 2026-11-11 and still got an automatic 2.5.1 rejection on 2026-11-18 ([thread](https://developer.apple.com/forums/thread/858509)). **[R]**
- Ask as soon as the bundle IDs exist, and never let the launch depend on it.

Reliability:

- Developers report usage limits firing early or not at all on iOS 26 and later, collected in a [long thread](https://developer.apple.com/forums/thread/862067) with entries up to December 2026. **[R]**
- So use shields, which are the simple part, and never pay or punish based on usage limits.

The dangerous failure is a shield that stays on after the session, because the setting outlives our app.
Clear it in four independent places **[I, to be tested]**:

1. The app clears it when the session ends or on any launch.
2. The monitor extension clears it when the interval ends. For sessions under 15 minutes, set the start of the interval in the past; Apple says monitoring then starts at once ([doc](https://developer.apple.com/documentation/deviceactivity/deviceactivityschedule/init(intervalstart:intervalend:repeats:warningtime:))).
3. The shield extensions read the stored end time and clear it when somebody taps the shield late.
4. The shield always has an "End session" way out.

Money rule: guideline 4.10 says you may not monetize "Screen Time APIs". **[V]**
Other focus apps sell plans that seem to sit close to this, but keep blocking free. **[I]**

### Leaving the app versus locking the phone

- Both look the same at first: the app goes to the background and is suspended shortly after, with [about five seconds](https://developer.apple.com/documentation/uikit/extending-your-app-s-background-execution-time) to finish and a bit more on request. **[V]**
- An Apple engineer states there is no supported way to track the lock state, that using data protection as a stand-in is a mistake, and that it fails without a passcode ([thread](https://developer.apple.com/forums/thread/808006)). **[R: read through a search summary, the page itself refused my requests]**
- Developers report the data-protection signal arriving 10 to 40 seconds after locking. **[R]**
- Private lock notifications exist but would break guideline 2.5.1 (public APIs only). **[I]**

So the design is:

| Mode | While away | On return |
|---|---|---|
| Open water (default, no permission) | Time counts whether the phone is locked or not | If the app was in the background without a sign of a lock, ask one friendly question, with no penalty. Never accuse. |
| Deep water (Screen Time) | Chosen apps are shielded, so lock, call, music and maps are all fine | Full credit. Ending early removes the shield and keeps the fish so far. |

The data-protection signal may be used only in the person's favour, never against them.
This fits the game's own rule that "Fish never die, legends never escape" (`docs/SPEC.md`).

### How similar apps do it

- Forest: "Stay off your phone and a tree grows. Leave early and it withers." Allow Lists that block other apps need iOS 16 or later; on older systems the listing said the tree withers when you leave ([listing](https://apps.apple.com/us/app/id866450515)). **[V for the current listing, R for the older text]**
- Focus Friend: its Deep Focus Mode can "Lock distracting apps", and a Live Activity shows progress while the phone is locked ([listing](https://apps.apple.com/us/app/id6742278016)); press says it uses Screen Time settings ([TechCrunch](https://techcrunch.com/2025/08/18/hank-greens-focus-friend-app-is-climbing-the-app-store-charts-and-its-extremely-cute)). **[V, R]**
- I could not find how either one tells locking from leaving when blocking is off.

### Live Activity and Dynamic Island

- Up to eight hours active, 4 KB of data, no network of its own ([Apple](https://developer.apple.com/documentation/activitykit/displaying-live-data-with-live-activities)). **[V]**
- The system draws the countdown, so nothing has to run while the phone is locked. **[R, widely used]**
- With our app suspended, only a push can change the content. A "stale date" set in advance can switch it once; one developer saw it one to two minutes late ([thread](https://developer.apple.com/forums/thread/851732)). **[R]**
- Therefore: otter picture, countdown and progress bar while running, and "Something is on the line" once stale. No live catch counter in version 1, since that would need a push server.

### End of session

- A local notification with a [time interval trigger](https://developer.apple.com/documentation/usernotifications/untimeintervalnotificationtrigger), scheduled at the start. **[V]**
- Optional "ring the bell" with [AlarmKit](https://developer.apple.com/documentation/alarmkit) (iOS 26), which sounds through silent mode and Focus, brings its own countdown Live Activity, and asks for its own permission. **[V]**
- Only one notification per session. Do not announce single fish: that would interrupt the focus we sell.

### Focus filters

- A [Focus filter](https://developer.apple.com/documentation/appintents/focus) lets our app change its behaviour when a system Focus starts. **[V]**
- It cannot switch a Focus on or silence other apps. **[I]**
- Useful later: "when Study Focus starts, offer a session". Not needed for launch.

### Clock changes

- `ContinuousClock` counts through sleep and ignores the wall clock ([Apple](https://developer.apple.com/documentation/swift/continuousclock)); a system message reports [clock changes](https://developer.apple.com/documentation/foundation/nsnotification/name-swift.struct/nssystemclockdidchange). **[V]**
- Apple only promises that its readings are comparable within one run of a program, so comparing after a relaunch must be tested (risk 5). **[V, I]**
- System uptime calls need a declared reason, 35F9.1, and the boot time may not leave the device ([Apple](https://developer.apple.com/documentation/bundleresources/app-privacy-configuration/nsprivacyaccessedapitypes/nsprivacyaccessedapitype)). **[V]**

## 4. Session engine

### Principle

A session is a stored fact, not a running timer.
Nothing needs to run between start and finish; the result is worked out when somebody looks.

### Start

Write one record to disk, atomically, before showing anything:

- session id and a random seed
- planned length and mode
- wall clock and continuous clock at the start
- bait, rod, water and rules version, fixed for this session

Then set the shield, start the Live Activity and schedule the notification.
If any of these three fails, the session still counts.

### Deciding fish

- Credit focus in one minute slices. Each slice goes through the same "pull" as a card does now.
- The random numbers for slice `n` come from the seed and `n` only.
  So the result is the same whether the app was open, killed, or opened five times on the way.
- Each slice is credited once, by session id and number.
  This copies the existing review cursor (`addon/engine.py:237`), which already ignores repeats.
- Save the new game state and the session's progress in the same file write, so a crash can neither lose nor double a catch.
- Lucky catches move from "one in 300 cards" to a chance per slice, with a limit for bad luck as now.
- At the end, the catch waits face down and is flipped one by one. This is the reward moment and it already exists.

### How long did it really last?

| Situation | Time credited |
|---|---|
| Same boot | Difference on the continuous clock; wall clock ignored |
| Phone restarted | Difference on the wall clock, not below zero |
| Always | Never more than the planned length |
| Ended early | Whole minutes done; keep the fish |
| App killed or offline | No difference: settled at the next launch |
| Page or web process crashed | No difference: the shell reloads the page and hands it the state |

A cheat with the clock can therefore win at most one planned session per restart.
That is acceptable in a game played mostly alone.

Days and streaks use the local date with a 4 am rollover, and the highest day seen is remembered, so setting the clock back cannot repeat a day.
`tick` already handles a clock that was far ahead (`addon/engine.py:153`).

### Server or no server

No server for launch.
Sessions, fish and purchases all work offline.
A server is needed only for friends, live catches on the Lock Screen by push, or competitive rankings.
Do not add rankings: results that live on the device cannot be trusted.

### Sync

- Use CloudKit's private database, not our own accounts: no login, no password, no user data on our side.
- The largest save is 49 KB, against a [1 MB record limit](https://developer.apple.com/documentation/cloudkit/ckrecord). **[V]** The iCloud key-value store also holds [1 MB in all](https://developer.apple.com/documentation/foundation/nsubiquitouskeyvaluestore) but gives less control over conflicts.
- [CKSyncEngine](https://developer.apple.com/documentation/cloudkit/cksyncengine-5sie5) handles scheduling, but its timing is not guaranteed. **[V]**
- Version 1: the save as one record with a revision number, plus one small record per finished session.
- On a conflict, keep the save with more focus time, add the other device's sessions that are missing, and keep the losing save as a restorable copy. **[I]**
- Launch on iPhone only, one active device. That keeps conflicts rare.
- Keep daily local copies, as the add-on does now.

### Screen on or off

- Default: let the phone lock. The Live Activity carries the session and nothing is drawn, so there is almost no battery use. **[I]**
- "Desk mode" keeps the scene on screen with the idle timer off, which Apple allows for [games and apps that must keep showing content](https://developer.apple.com/documentation/uikit/uiapplication/isidletimerdisabled) **[V]**, at the review scene's idle pace and with a dimmed picture.

## 5. Purchases, privacy, age rating

### The rule on chance

- 3.1.1: "Apps offering 'loot boxes' or other mechanisms that provide randomized virtual items for purchase must disclose the odds of receiving each type of item to customers prior to purchase." **[V]**
- Money for bait that improves the odds, or for coins that buy such bait, is in my reading a paid random mechanism, even though no box is involved. **[I]**
- Declaring loot boxes changes the rating: 9+ in general, 16+ in Australia, 18+ in Brazil ([Apple's table](https://developer.apple.com/help/app-store-connect/reference/app-information/age-ratings-values-and-definitions)). **[V]**
- Brazil's law since March 2026 bans paid loot boxes for minors ([IAPP](https://iapp.org/news/a/brazil-s-digital-eca-rethinking-monetization-and-design-in-games)). **[R]** I did not check Belgium or the Netherlands.
- The present odds display (`addon/engine.py:358`) shows rarity and mutant chances, but not bait quality, legends, the double weight for unseen species, tide fish or the bad-luck limits.
  Full disclosure would need all of them.

**So sell nothing that touches chance.**
This also keeps the promise "nothing is a blind box" (`docs/SPEC.md:102`).

| Fine to sell | Do not sell |
|---|---|
| One lifetime unlock: extra waters, statistics, themes | Coins or pearls, since both can lead to better odds |
| Named cosmetics: hats, bobbers, characters, docks, music | Bait, rods, reels |
| Optional yearly supporter plan, only with steady new content | Rain checks or anything that sells relief from guilt |
| | App blocking (4.10) |

Waters need care: a water sold for money must not have better odds, only other fish. Show its species list before purchase. **[I]**
The spec's "No real money" (`docs/SPEC.md:16`) should stay true for the Anki version and be a deliberate exception here; that is the owner's decision.

### StoreKit 2 or RevenueCat

Use StoreKit 2 directly.
A few lifetime purchases can be checked on the device with [currentEntitlements](https://developer.apple.com/documentation/storekit/transaction/currententitlements), with no account, no server and no third-party code.
RevenueCat is free up to $2,500 of tracked revenue a month, then 1% ([pricing](https://www.revenuecat.com/pricing)), and becomes worth it with subscriptions on more than one platform.
Join the [Small Business Program](https://developer.apple.com/app-store/small-business-program/) for 15% commission. **[V]**

### Privacy label

- Data processed only on the device does not count as collected, and "collect" means sending it off the device in a way you or partners can access ([Apple](https://developer.apple.com/app-store/app-privacy-details/)). **[V]**
- With no analytics tool, no server and private CloudKit, the label can probably be "Data Not Collected". **[I]**
- Friends would add a user name, an identifier and gameplay data.
- A privacy policy page and a privacy manifest are needed either way.

### Age rating and friends

- With no loot boxes, chat, ads or web access, the lowest rating looks reachable. **[I]** Answer the "contests" question carefully: frequent contests mean 13+.
- Do not enter the Kids Category; it limits purchases and links.
- Friends show names people typed, so [guideline 1.2](https://developer.apple.com/app-store/review/guidelines/) asks for filtering, reporting, blocking and contact details. **[V]** The backend has name cleaning and blocking, but no report function.
- Account deletion inside the app is required (5.1.1(v)). Leaving friends already deletes everything on the server, according to `docs/FRIENDS.md`.

## 6. Sharing progress with Anki

- AnkiMobile still has no add-ons: its listing says "add-ons are not supported on mobile yet" ([App Store](https://apps.apple.com/us/app/id373493387)). **[V, today]**
- Its [URL schemes](https://docs.ankiweb.net/ankimobile/url-schemes) are for adding notes and opening dictionaries; I found nothing that reports reviews to another app. **[V for that page]**
- An unofficial port of desktop Anki for iPhone runs some add-ons in WKWebView, but only by sideloading ([forum](https://forums.ankiweb.net/t/anki-desktop-for-ios-android-and-web/71503)). **[R]** Interesting, not a market.
- Phone reviews already count in the add-on when they sync within a week (`addon/__init__.py`, `LATE_MS`). **[V]**

A live shared lagoon is not worth it at launch.
It would need an account, a deployed server, one ledger for two kinds of effort, and identical rules in two languages at every release.
It would also tie the iPhone pacing to the card pacing.

Cheaper steps, in order:

1. Launch without any link.
2. Later, if Anki players ask: a one-time "bring your lagoon" import from the file the add-on can already save (`addon/settings.py:140`). Bring fish, journal and looks, and scale coins down.
3. Later still: both apps on the friends server, so a person can visit and send gifts between their two lagoons. Most of that code exists.

## 7. Milestones

No calendar dates: I have no basis for them.
Work on M1 to M3 in order; the entitlement request runs beside them.

| # | Build | Proves | Go / no-go |
|---|---|---|---|
| M0 | Decisions: app name, what is sold, trust mode by default. Developer account and bundle IDs. Send the Family Controls request for the app and each extension. | The waiting starts early | Name is free and does not lean on Anki or another game |
| M1 | The page on a real iPhone: Swift shell, canned state, portrait camera, safe areas, reload after a crash | Look, touch, heat | 60 minutes on the oldest supported phone without a heat warning, and battery use the owner accepts. If not, lower the frame rate, then rethink the renderer |
| M2 | Rules in TypeScript with test cases from Python; new time pacing; pacing simulation ported | The game is fair in minutes, not cards | Shared cases match; a simulated 25, 60 and 120 minutes a day last as long as intended |
| M3 | Session core: record, settle, notification, Live Activity, flip at the end | It is a focus app | All kill, lock, restart, clock and offline cases in section 4 pass on a device |
| M4 | First playable: onboarding, one water, session, flip, lagoon. The owner and a few friends use it daily | People come back | They start sessions without being reminded, and the end of a session feels good. If not, fix the loop before adding anything |
| M5 | Deep water: picker, shields, all four ways to clear them | Blocking is safe | No stuck shield in any test. If the entitlement is missing, ship without it |
| M6 | CloudKit, StoreKit 2, widget, haptics, VoiceOver labels, calm motion | Money and data are safe | Delete and reinstall restores purchases and save; Airplane Mode works |
| M7 | External TestFlight. This needs a beta review, an early signal on 4.2 | Strangers understand it | Crash-free, no lost saves, reviewers raise no objection to the web view |
| M8 | App Store submission with review notes that explain the native features and Screen Time use | Approval | Approved; if 4.2 comes up, answer with the native list, then move more screens to SwiftUI |
| Later | Friends (report function first), Anki import, iPad and iPhone Duo layouts, Android | | Only on demand |

Dependencies: M2 and M3 both need M1's shell; M3 needs M2's slice rule; M5 needs the entitlement for TestFlight but not for development; M6 needs the save format of M3 to be final.

Minimum version: I suggest iOS 26, for AlarmKit, with the 26.5 shield button used where present. **[I]**
Apple is reported to require the iOS 27 SDK for uploads from April 2027 ([report](https://www.macobserver.com/news/april-2027-sdk-requirement-five-platforms/)); this Mac has Xcode 27.3. **[R, V]**

## 8. Top risks and the smallest test for each

| # | Risk | Smallest experiment | Settled when |
|---|---|---|---|
| 1 | Heat and battery of WebGL in WKWebView over an hour | Put today's test shell on a real phone. Run 60 minutes at 30, 15 and 8 fps, and once with a still picture as the baseline. Log battery level and thermal state | The gap to the baseline is known and acceptable |
| 2 | Rejection under 4.2 | Send an early build with timer, Live Activity and haptics to external TestFlight review. It is a hint, not proof; the real answer is the first App Store review | A reviewer has accepted or named the problem |
| 3 | A shield stuck after a session | On a device: 10 minute session, force quit, restart, change the clock, revoke permission. Repeat each | The shield is gone or can be left with one tap in all cases |
| 4 | Entitlement late or refused | Send the request now; build so that a switch removes the feature | Status shows "Assigned", or launch goes on without it |
| 5 | Wrong time after a restart, sleep or clock change | A bare app that stores both clocks at the start. Lock for an hour, kill, restart, shift the clock, compare with a stopwatch | The table in section 4 holds; every error favours the person |
| 6 | Locking looks like leaving | Same bare app: log background and data-protection events over 50 locks and 50 app switches, with and without a passcode | We know if the signal is good enough to skip the friendly question |
| 7 | iOS drops the web process or the graphics context | Background the app, open the camera and a heavy game, return. Repeat 20 times | The page is back by itself with the right state |
| 8 | Pacing falls apart with time instead of cards | Port the simulation and run 25, 60 and 120 minutes a day | Last water opens on the intended day for each |
| 9 | The two rule sets drift apart | Export cases from Python and run them in the TypeScript tests on every change | The build fails on a difference |

Do 1, 5 and 6 first.
They need one phone and very little code, and they decide the architecture.

One more known gap: Lockdown Mode restricts web content, and I could not confirm whether WebGL is off in app web views there.
Test it once and show the "no picture" fallback the game already has (`home.js`, `noWorld`).

## 9. What I did not verify

- Nothing ran on a physical iPhone. The Simulator uses the Mac's GPU, says nothing about heat, and did not suspend the app in the background as a phone would.
- The shell test used canned answers, so it proves drawing and the bridge, not play.
- Several Apple forum pages refused direct reading; those points come from search summaries and are marked **[R]**.
- Forest's and Focus Friend's exact behaviour when unlocked and without blocking.
- Whether 4.10 is enforced against apps that sell blocking.
- Loot box law outside Brazil. This is not legal advice.

Test files, all outside the repo: `/private/tmp/claude-501/-Users-ethanchen-Desktop/35335027-23e1-5686-8b59-12bc3fa3624e/scratchpad/ios/lab/` (`measure.mjs`, `touch.mjs`, `shell/App.swift`, `shell/sim.png`, `t-*.png`).
