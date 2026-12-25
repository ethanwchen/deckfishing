# Focus fishing on iPhone: market and business model

Research date: 2026-12-25.

How to read this:

- **[Fact]** means a page states it, with a link and a date where the page gives one.
- **[Estimate]** means a third-party tracker modelled it, or I calculated it. Tracker figures are not company figures, and they often disagree by 2x or more.
- **[Opinion]** is my judgment.
- "Listing" means the US App Store page as read on 2026-12-25. Apple does not label which price is a trial offer, a discount or an old price.
- "Search summary" means I saw the claim only in a search result, not on the page itself. Treat it as weaker.

## 1. The answer

**Build it only if a cheap test passes, as a free app with an optional "Plus" at $3.99 a month, $24.99 a year or $49.99 once.** [Opinion]

- The timer, app blocking, every fish, breeding, mutations and the whole coin game are free.
- Plus sells looks, places, sounds and comfort, never luck, speed, coins or a higher daily ceiling.
- There are no ads, no coin packs and no paid random items.
- The yearly plan has a 7-day trial. The offer first appears after the first catch, not before it.

Three findings matter most:

1. **"Focus timer plus fishing" is already taken, several times.** I found six on the App Store, and the four that show a rating count have 2 to 5 US ratings each. The theme alone is neither new nor proven.
2. **The money per download is small.** Comparable gamey focus apps work out at about $0.30 to $0.50 per download. My base case is about $9,100 net in year one from 25,000 downloads.
3. **Growth decides the outcome, not price.** At these figures, bought installs lose money by roughly ten to one, so the app has to spread by being shown.

## 2. Our starting point

[Fact] From `README.md`, `docs/SPEC.md` and `docs/FRIENDS.md` in the game's repo:

- Only studying moves the game. A catch takes about six cards.
- Coins buy bait, gear, rods, decor and new waters. Better rods raise the odds of rare fish and mutants.
- "No real money" and "nothing is a blind box".
- High tide has five levels, and after the fifth "there is nothing more to gain that day, on purpose".
- A missed day halves a streak and never ends it.
- At 100 cards a day the last water opens around day 46.
- The spec says 115 species. The brief says 121, so the spec may be out of date.

## 3. Competitors

### 3.1 Table

Prices and ratings are from the listing unless noted.

| App | Price | What is paid | Size and money (estimates) | US rating |
|---|---|---|---|---|
| [Finch](https://apps.apple.com/us/app/finch-self-care-pet/id1528595748) | $9.99 a month, $69.99 a year ([Slate, Sept 2026](https://slate.com/technology/2026/09/finch-app-self-care-wellness-review.html)); $34.99 a year seen in the [onboarding offer](https://screensdesign.com/apps/finch-self-care-pet/) | Mostly customization and extra content | About $1M a month, 300K iOS downloads a month ([Sensor Tower, June 2026, via Review Rounds](https://review-rounds.com/finch-business-model-bootstrapped-self-care-pet-app/)) | 4.9, 789K |
| [Forest](https://apps.apple.com/us/app/forest-focus-for-productivity/id866450515) | $5.99 a month, $35.99 a year, crystals $0.99 to $21.99 | Allowlist, pauses, all trees, analytics, 3x coins, no ads ([Forest](https://forestapp.cc/llms-full.txt)) | Trackers range from $50K to $480K a month (search summary) | 4.8, 50K |
| [Focus Friend](https://apps.apple.com/us/app/focus-friend-by-hank-green/id6742278016) | $3.99 a month, $19.99 a year, $39.99 lifetime, beans $2.99 to $5.99 | 3x currency, choice of blocked apps, exclusive decor | About $100K a month ([Adapty, 2026](https://adapty.io/paywall-library/focus-friend/)) | 4.8, 12K |
| [Focustown](https://apps.apple.com/us/app/focustown-pomodoro-timer/id6758457625) (new, Feb 2026) | $9.99 a month, $19.99 or $39.99 a year, beans $0.99 to $19.99 | More rooms, cosmetics, currency | About $50K and 100K+ downloads a month ([Adapty, Sept 2026](https://adapty.io/paywall-library/focustown/)) | 4.8, 14K |
| [FocusFlight](https://apps.apple.com/us/app/id6648771147) (Jan 2025) | $3.99 a month, $18.99 a year, lifetime $18.99 to $33.99 | 3D window view; I could not confirm the rest | About $80K and 200K downloads in 30 days ([TrendApps, Dec 2026](https://trendapps.dev/app/ios/6648771147/)); other trackers much lower | 4.8, 10K+ |
| [Opal](https://apps.apple.com/us/app/opal-screen-time-control/id1497465230) | $19.99 a month, $99.99 a year | Strictest blocking, more than three blocks a day | $10M a year, 1M+ daily users ([RevenueCat podcast, 2026](https://www.revenuecat.com/blog/growth/kenneth-schlenker-sub-club-podcast-2026/)) | 4.7, 94K |
| [Structured](https://apps.apple.com/us/app/id1499198946) | $2.99 or $8.99 a month, $9.99 or $39.99 a year, $129.99 lifetime | Recurring tasks, calendar, AI, replan | About $200K to $250K a month (search summary) | 4.8, 170K |
| [Tiimo](https://apps.apple.com/us/app/id1480220328) | $7 to $14 and $36 to $54 items | AI planning and more | No revenue figure found. Yearly revenue rose 66% in two months after its award ([RevenueCat](https://www.revenuecat.com/blog/growth/tiimo-app-of-the-year.md)) | 4.6, 23K |
| [Pokemon Sleep](https://apps.apple.com/us/app/pok%C3%A9mon-sleep/id1579464667) | Pass $9.99 a month, diamonds to $97.99 | Pass perks, diamonds | $234.9M since July 2023 ([PocketGamer.biz, July 2026](https://www.pocketgamer.biz/pokmon-sleep-surpasses-230m-in-three-years/), search summary) | 4.5, 26K |
| [Habitica](https://apps.apple.com/us/app/id994882113) | $4.99 a month, $47.99 a year, gems $0.99 to $19.99 | Gems, drops, exclusive looks | Only weak estimates, tens of thousands a month at most (search summary) | 4.4, 3.9K |
| [Flora](https://apps.apple.com/us/app/flora-green-focus/id1225155794) | Free, plant tours $0.99 to $1.99 | Plants, real-tree services | No figure found | 4.8, 83K |
| [Focus Plant](https://apps.apple.com/app/id1459096306) | Passport $4.99 to $39.99, packs $0.99 to $9.99 | Passport, resources | No figure found | 4.7, 5.5K |
| [Study Bunny](https://apps.apple.com/us/app/id1478345385) | Coin packs $0.99 to $69.99, no ads from $14.99 | Coins, no ads | No revenue figure; about 8.7M Android downloads (AppBrain, search summary) | 4.7, 22K |

### 3.2 Why people stay, and what they complain about

Review samples on a store page are small, so these are signals and not measurements.

- **Finch.** People stay for the pet, the no-punishment tone and small goals. Complaints cover lost data, streak bugs, more shop pressure and a different price on Android and iPhone (search summary). [Slate](https://slate.com/technology/2026/09/finch-app-self-care-wellness-review.html) reports one user who quit around month four because updating goals became a chore.
- **Forest.** Planting with friends and a long record keep people. Forest [no longer sells its one-time Pro](https://forestapp.cc/llms-full.txt), and reviewers complain that the allowlist now needs a subscription (search summary).
- **Focus Friend.** The bean is sad when you quit. One [listing review](https://apps.apple.com/us/app/focus-friend-by-hank-green/id6742278016) says the room was finished within days and nothing was left to do. The [developer](https://viewrankai.com/tools/youtube-transcript/RfCIikVJBkw) says: "You have to keep feeding the machine."
- **Focustown.** Real people study beside you. [Reviews](https://apps.apple.com/us/app/focustown-pomodoro-timer/id6758457625) mention sessions lost in the background, no pause and distracting chat.
- **FocusFlight.** One clear idea, a real flight as a timer, that looks good on video. Complaints are mild.
- **Opal.** It really blocks apps. Reviewers note that the strictest mode is paid.
- **Focus Plant.** A [reviewer](https://apps.apple.com/app/id1459096306) found it cluttered and said growth did not reflect focus time. That is the clearest warning for a gamey timer.
- **Study Bunny.** [Complaints from 2022](https://apps.apple.com/us/app/id1478345385) are about ads, including a sexual one after a study session, and a timer that stops in the background.
- **Habitica.** Reviewers call it hard to navigate and dislike that gems mostly cost money.
- **Flora.** It is nearly free. Complaints are about trees killed by short pauses or by bugs.
- **Tiimo and Structured** are planners. They compete for the same ADHD audience and budget, but not for the game.

### 3.3 The 2025 to 2026 hits

- **Focus Friend (July 2025).** [Fact] It reached number 1 on the US App Store. [Estimate] [Appfigures, Sept 2025](https://appfigures.com/resources/insights/20250905/1-the-app-that-dethroned-chatgpt-isnt-what-youd-expect) counted about 1.9M devices and $800K net, and it had dropped to number 48 two weeks after the peak. Its launch prices of $1.99, $14.99 and $29.99 are now $3.99, $19.99 and $39.99.
- **Focustown (Feb 2026).** [Estimate] A [two-person studio](https://otontechnology.com/focus-town-south-korea-top-10-study-hall/) passed 550,000 downloads and reached number 8 overall in South Korea in June 2026. Its listing calls the look low-poly, so our art style is not unique either.
- **FocusFlight (Jan 2025).** Editors' Choice, with one strong visual metaphor.

### 3.4 Direct fishing rivals

All from their listings:

| App | What it has | Price | US ratings |
|---|---|---|---|
| [FocusFishing](https://apps.apple.com/us/app/id6754167200) | 100+ species, 17+ places, app blocking, aquarium | $2.99 packs, all access $19.99 to $24.99 | 5 |
| [Odd Catch](https://apps.apple.com/us/app/id6836290363) | 53 fish, 10 islands, decorated seabed, coins, "the whole fishing game is free" | $2.99, $19.99, lifetime $29.99 | too few to show |
| [Focus: Little Halfday](https://apps.apple.com/us/app/id6762449631) | Fishing cat, blocker, sea creatures | $3.99, $18.99, lifetime $33.99 | 2 |
| [Pondoro](https://apps.apple.com/app/id6782290304) | Fishing and aquarium | $4.99, $29.99, lifetime $49.99 | 2 |
| [Focus Fish](https://apps.apple.com/us/app/study-timer-focus-fish/id6745766537) | Pixel fishing timer | Free | too few to show |
| [Focus Fishing (Chinese)](https://apps.apple.com/us/app/id6449676886) | Fish per pomodoro, white noise | Pro $2.99 | 4 |

[Opinion] Odd Catch is almost our plan in outline.
The low counts can mean the idea is weak, or that nobody marketed it well.
I cannot tell which from the listings, and the counts are US only.

## 4. Finch in depth

### 4.1 Free and Plus

- [Fact] The core loop of goals, mood check-ins and reflections is free, and there are no ads ([Review Rounds, Oct 2026](https://review-rounds.com/finch-business-model-bootstrapped-self-care-pet-app/)).
- [Fact] Plus adds friend goals, breathing exercises and more customization according to [Slate](https://slate.com/technology/2026/09/finch-app-self-care-wellness-review.html). Review Rounds lists breathing as free, so the sources conflict.
- [Fact] The [listing](https://apps.apple.com/us/app/finch-self-care-pet/id1528595748) quotes a reviewer who "didn't find I was missing that much" on the free version.
- **Gap:** Finch's own "Benefits of Finch Plus" page refused my request, so I have no official list.

### 4.2 Onboarding

[Fact] From [ScreensDesign](https://screensdesign.com/apps/finch-self-care-pet/) and [a teardown from 2025](https://note.com/pubvoice/n/n9f2a0fe8d290?hl=en):

1. Choose an egg, hatch it, and name the pet.
2. Answer a long quiz about sleep, stress and goals.
3. See a "starter plan" made from the answers.
4. See the offer: 7 days free, about half off the first year, and an Editors' Choice badge.
5. Set a goal length, see the streak, and add a widget.

The attachment comes before the price.
Finch's help center also describes a 3-day Plus trial that ends by itself, with no subscription (search summary).

### 4.3 Growth

- [Fact] The founders tried eight versions in ten months, and strangers did not return after day two in any of them. The pet version was the one that worked ([2025 teardown citing the founder's 2022 post](https://note.com/pubvoice/n/n9f2a0fe8d290?hl=en)).
- [Fact] It launched on May 12, 2021 and took no venture money that trackers can see ([Review Rounds](https://review-rounds.com/finch-business-model-bootstrapped-self-care-pet-app/)).
- [Fact] It had about 2 million daily users in May 2026, and it names word of mouth, Reddit, Discord and Facebook as organic channels ([Chief Marketer, May 18, 2026](https://www.chiefmarketer.com/finchs-first-brand-campaign-celebrates-the-weirder-side-of-self-care/)).
- [Estimate] It is also a heavy advertiser, with 686+ active ads in July 2026 ([Systemaic](https://www.systemaic.com/teardowns/finch-self-care)). A solo founder cannot copy that part.

### 4.4 Revenue, where sources conflict

- $380K a month in June 2025 and about $1M a month in June 2026, both Sensor Tower through Review Rounds.
- An unconfirmed newsletter claim of $30M to $40M a year, April 2026, through the same article.
- Sensor Tower's own post shows a US peak of [$550K, in a report on weekly figures](https://sensortower.com/blog/2025-q4-unified-top-5-health-and-fitness-units-us-600af518241bc16eb8dce802), October 2025.

[Opinion] If one US week reached $550K, then $1M a month worldwide looks low.
I would say "at least $1M a month" and nothing more exact.

### 4.5 What brings people back, and why they pay

- [Fact] Daily energy, streaks, quests, a shop that changes, 62 micropets to collect, and friends ([teardown](https://note.com/pubvoice/n/n9f2a0fe8d290?hl=en)).
- [Fact] A Guardian program lets paying users sponsor free Plus for others ([Systemaic](https://www.systemaic.com/teardowns/finch-self-care)).
- I found no published Finch retention or conversion rate.

[Opinion] People seem to pay for three reasons: they already love the pet, more self-expression is worth it to them, and they want to support something kind.
Free is good enough that paying feels like a choice.
That only works at Finch's scale of users, which is the catch for us.

## 5. Is there a gap?

### 5.1 The case for one [Opinion]

The gap is not "a fishing timer".
It is **a focus app that is still an interesting game in month three**.

- Focus Friend's visible weakness is running out of things to do. We have genetics, hybrids, mutations and several waters already designed.
- Focustown's strength is company, and its weaknesses are noise and lost sessions. We are quiet and work alone.
- Forest, Focus Friend and Focustown sell faster currency or currency itself. "Money never buys fish" is a clear promise.
- Our animals, art and sound already exist in a playable game, so tests can use real footage.

### 5.2 The strongest case against

1. **It has been done.** Six fishing timers exist, one with 100+ species, and none shows more than 5 US ratings.
2. **The store is flooded.** About 560,000 new apps arrived in the first half of 2026, roughly double the year before, while downloads rose 2% ([9to5Mac on Sensor Tower data, July 2026](https://9to5mac.com/2026/07/20/report-app-store-added-nearly-as-many-new-apps-in-h1-2026-as-in-all-of-2025)). AI help lowers our cost and everybody else's.
3. **People do not pay much.** Focus Friend had a famous founder, a number 1 rank and about 1.9M devices, and earned about $0.42 net per device.
4. **The timer is free on every iPhone,** and blocking is free in Forest and Focus Friend.
5. **People leave.** Day-30 retention is about 4% across app categories, and roughly 4% to 10% for productivity depending on the source (search summary of UXCam, AppsFlyer and Adjust).
6. **Yearly plans mostly do not renew.** The median app keeps 28% of yearly subscribers after a year, and productivity apps keep 23% ([RevenueCat 2026](https://www.revenuecat.com/state-of-subscription-apps)).
7. **A richer game can hurt focus.** The Focus Plant complaint is exactly this.
8. **Our strongest hook does not carry over.** In Anki each card proves some work. A timer proves only that time passed.

[Opinion] The case against is stronger than the case for until a test says otherwise.
Depth helps people stay, but it does not help a stranger choose the app from a store page.

## 6. Recommended business model

### 6.1 Free and paid [Opinion]

| Free, forever | Plus |
|---|---|
| Timer, pomodoro, stopwatch, Live Activity | Extra home places, skies and seasons for the lagoon |
| App blocking, including choosing the apps | Full wardrobe for the eight animals, without spending coins |
| All species, waters, breeding, mutations, rods | More soundscapes and music |
| Coins, market boat, streaks, rain checks | Custom tags, long-term statistics, export |
| A good set of hats, floats and decor | Extra widgets, icons and photo frames for sharing |
| Friends, if it ships | More saved lagoon layouts |

- **Prices:** $3.99 a month, $24.99 a year, $49.99 once.
- **Trial:** 7 days, yearly plan only, with a reminder two days before it ends.
- **When the offer shows:** once after the first catch is flipped, then only when somebody touches a Plus item. The first session should be about five minutes so this happens on day one.
- **Cosmetic packs:** none at launch. Later, perhaps one named pack at $2.99 where you see exactly what you get.

### 6.2 Why these choices

- **Price.** [Fact] The closest rivals ask $18.99 to $19.99 a year and $33.99 to $39.99 for lifetime, and Focustown and Forest ask up to $39.99 and $35.99 a year. [Opinion] $24.99 sits just above the small rivals, because the game is deeper.
- **Yearly.** [Fact] Low-priced apps keep 36% of yearly subscribers after a year, against 23% for high-priced ones ([RevenueCat](https://www.revenuecat.com/state-of-subscription-apps)).
- **Trial.** [Fact] Trials of 5 to 9 days convert at a median of 37.4%, and trials of 4 days or less at 25.5% (same report).
- **Early offer.** [Fact] About half of all paid conversions happen on day 0 (same report).
- **Lifetime, yes.** [Fact] Focus Friend drew [anger for its subscription](https://www.revenuecat.com/blog/growth/bria-sullivan-focus-friend-launched-podcast-2026.md), and its [lifetime option was the most chosen](https://www.wearefounders.uk/how-a-youtuber-and-game-dev-built-the-1-app-store-hit-that-actually-gets-people-off-their-phones/). [Estimate] A yearly subscriber is worth about $41 over time at median renewal rates, so $49.99 once does not undercut the subscription.
- **Blocking stays free.** [Fact] Apple's [guideline 4.10](https://developer.apple.com/app-store/review/guidelines/) says you may not monetize "Screen Time APIs". Opal and Focus Friend charge for parts of blocking, so enforcement looks uneven, but a solo founder should not build the business on it.

### 6.3 Which rules have to change

| Rule today | Change needed |
|---|---|
| No real money | **Yes, this one goes.** New wording: "Money buys looks and comfort. It never buys fish, coins, luck, speed or a longer day." |
| Only studying moves the game | **Reword.** "Only finished focus time moves the game." This is weaker, because a timer cannot check the work. |
| No blind boxes | **Keep.** Coins must never be sold either, because coins buy rods and bait that change the odds. Selling them would be a paid gamble by a side door. Apple requires published odds for paid random items ([3.1.1](https://developer.apple.com/app-store/review/guidelines/)). |
| Daily ceiling | **Keep, and set it in minutes.** Plus must never raise it. This costs money, because heavy users are the likeliest buyers. |
| Hats and floats bought with coins | **Small change.** Plus adds new ones. Nothing that is free today should move behind Plus. |
| No account, no network | **Keep.** Apple handles payment, and iCloud can carry the save. |

The daily ceiling and the "no luck for sale" rule both lower income.
I think they are worth it, because they are the only part of the pitch rivals cannot copy without giving up income they already have.

### 6.4 Alternatives I rejected

**A. Focus Friend's model: Plus earns currency three times faster.**
Forest and Focus Friend both do it, so it is the proven design in this niche.
It would probably convert better than looks alone, though I found no published comparison.
I rejected it because it sells progress, which breaks the promise in 6.3.
It is the first thing to reconsider if fewer than 1% of downloads pay.

**B. A hard paywall with a trial.**
[Fact] It converts a median of 10.7% of downloads against 2.1% for free apps, and earns $3.09 against $0.38 per install by day 60 ([RevenueCat](https://www.revenuecat.com/state-of-subscription-apps)).
This is the serious challenger, and with little traffic it could earn more in year one.
I rejected it because all the close rivals are free to start and our growth depends on people showing their lagoon.
RevenueCat itself says free is right "when free users drive word of mouth".
[Fact] Opal moved from a hard paywall to free, saw conversion fall from 20% to 9%, and grew from $5M to $10M a year.

I also passed on ads, because they break the calm, and on paid-up-front, which Forest has left behind.

### 6.5 Revenue model, year one

**Apple's share.** [Fact] 15% in the [Small Business Program](https://developer.apple.com/app-store/small-business-program/), for developers at or under $1M in proceeds a year; you must enroll. Above that the standard rate applies.
US links to a web checkout are allowed, but the fee Apple may charge is still in court (search summary), so I assume none of that.

| | Low | Base | High |
|---|---|---|---|
| Downloads (A1) | 4,000 | 25,000 | 250,000 |
| Share who pay (A2) | 1.0% | 2.1% | 3.5% |
| Payers | 40 | 525 | 8,750 |
| Yearly / monthly / lifetime mix (A3) | 50/40/10 | 50/35/15 | 55/30/15 |
| List revenue per payer (A4) | $23.23 | $25.01 | $25.54 |
| Gross after regional prices and tax (A5) | $790 | $11,160 | $190,000 |
| **Net after refunds and Apple (A6)** | **$640** | **$9,100** | **$155,000** |
| Net per month, on average | $54 | $760 | $12,900 |
| Net per download | $0.16 | $0.36 | $0.62 |
| Yearly renewals in year two (A7) | $80 | $1,300 | $31,000 |

Assumptions:

- **A1, my guess.** This is the number that matters most and the one I know least about.
- **A2, benchmark.** 1.0% is the gaming median, 2.1% is the median for free apps, and 3.5% lies between that median and the top quartile of 4.5% (RevenueCat).
- **A3, my guess.**
- **A4, calculated.** A monthly payer stays about 3.6 months, from RevenueCat's median first three renewals plus a guessed 85% after that.
- **A5, my guess.** I take 15% off list prices for cheaper countries, sales tax and offers.
- **A6.** 4% refunds (RevenueCat gives 3% to 4% for most categories and 4.7% for productivity) and 15% to Apple.
- **A7, benchmark.** 23%, 28% and 36% of yearly subscribers renew.
- Not included: income tax, Apple's developer fee, art, contractors, servers and the founder's time.

**Sanity checks.** [Estimate]

- Net per download at rivals, from tracker figures above: Focus Friend about $0.42, FocusFlight about $0.40, Focustown about $0.50. Trackers differ on whether they count before or after Apple's share. The base case of $0.36 is in line.
- RevenueCat's median app earns about $72 a month a year after launch, the top quartile starts at $429 and the top 10% at $2,574. So **our low case is close to normal, and our base case is already a top-quartile result.**
- $60,000 net a year needs about 165,000 downloads at base rates.

## 7. The first 10,000 users

| Channel | Evidence | Fit |
|---|---|---|
| Short video by study creators | Focustown works with study bloggers. One video with over 500,000 likes drew more than 3,000 comments ([Oton](https://otontechnology.com/focus-town-south-korea-top-10-study-hall/)). | **Best bet.** Give creators their own fish or hat. |
| Own TikTok and Reels | An indie grew from about 1,000 to over 30,000 downloads a month with daily videos, Reddit reposts and keywords. Another got 2.2M slideshow views but only 30 to 50 downloads a day ([collected cases, self-reported](https://superapp.dev/blog/how-to-market-an-app)). | **Start here.** It is also the cheapest test. |
| Apple featuring | Focus Friend's developer calls it nearly her only channel. Tiimo saw about 2x downloads from normal features and 68x from its award. Apple wants [two weeks' notice, ideally three months](https://developer.apple.com/app-store/getting-featured/). | **Strong fit** for hand-made art and accessibility. Cannot be planned on. |
| Reddit and Discord | Telos, a habit app, got 600+ testers and 2,000+ newsletter sign-ups, partly from Forest's own subreddit (same collected cases). | **Good for the first 500,** not for 10,000. |
| Anki players | The add-on reaches people who already study. I found no reliable count of Anki users or add-on downloads. | **Warmest testers.** Size unknown. |
| Store search | Many "focus timer" apps compete for the same words. | Aim at "fishing", "cozy", "otter" and "study game". |
| Paid ads | The US median is $3.58 per install for productivity on Apple Ads ([AppTweak, 2025 data](https://www.apptweak.com/en/aso-blog/apple-ads-benchmarks?format=md)). | **No.** That is about ten times what a download earns. |

**What 10,000 takes.** [Estimate] If 0.1% to 1% of views become downloads, it takes 1 to 10 million views.
That is a content habit over months or a few creator hits, not one launch day.

**Order I would follow.** [Opinion]

1. Post real footage of catches, mutants and the market boat before building the app.
2. Invite Anki players and focus communities to a TestFlight of a few hundred people.
3. Nominate the app to Apple up to three months before launch.
4. Launch for the January or September study season, with five to ten small study creators.
5. Make every rare catch a picture worth sending, with the app's name on it.

## 8. Risks and the cheapest tests

### 8.1 Risks

- **Nobody notices it.** This is the most likely way to fail.
- **Apple's blocking permission.** Developers on [Apple's forum](https://developer.apple.com/forums/thread/827181) report waits from a day to about a month in 2026 (search summary). Request it early, and design the app to work without it.
- **The game distracts.** Fishing must need no taps during a session, and visits to the market must be short.
- **Cheating.** A running timer is easy to fake. That is fine alone, but it weakens friend chests and any ranking.
- **Content hunger.** Players want new things, and one person has to make them. Breeding and mutation help, because they multiply what exists.
- **Lost saves and streaks.** These are among Finch's sharpest complaints. Test backup before launch.
- **Looks alone may not sell.** I found no published conversion rate for a focus app that sells only looks.
- **Split attention.** The founder has other projects, and this one needs steady posting more than steady coding.

### 8.2 Tests, cheapest first

The pass marks are my own, not industry standards.

| Test | What to do | Go on if | Stop or rethink if |
|---|---|---|---|
| 1. Play the rivals | Use Odd Catch, FocusFishing and Little Halfday for a week each | You can name one thing ours does that a stranger sees in five seconds | You cannot |
| 2. Video test | Post 20 clips over about three weeks, using the game as it is today, in three angles: cozy fishing, breeding, study with me | At least two clips pass 50,000 views, and people ask for the app | Nothing passes 5,000 |
| 3. Waiting list | One page with real art, the promise and the three prices | 500 sign-ups with no ads | Under 100 |
| 4. Small TestFlight | Timer, one water, 20 fish, flip, lagoon. No shop, no friends | 20% still focusing in week two, and 10% in week four | Under 10% in week two |
| 5. Quiet launch in one or two small countries | Real prices, real paywall | 2% or more of downloads pay | Under 1%: try alternative A or B |

TestFlight does not charge real money, so only test 5 measures willingness to pay.
Tests 1 to 3 need no iPhone code.

## 9. What I could not find

- Retention or conversion for Finch, Forest, Focustown or FocusFlight.
- A solid retention figure for Focus Friend. One [article](https://www.deconstructoroffun.com/blog/hay-day-with-a-to-do-list-how-focus-friend-cracked-productivity-retention) says day 30 is above 30%, but it cites only unnamed "early third-party reports".
- Revenue for Flora, Focus Plant, Study Bunny and Tiimo.
- Download counts for any of the fishing rivals.
- The number of Anki users or add-on downloads.
- An official list of what Finch Plus contains.
- A final court decision on Apple's fee for outside links.
