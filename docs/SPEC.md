# Deckfishing spec

## Promise

Studying is the only thing that moves the game forward, and the game never asks you to study worse.

## Rules that protect studying

- The grade never changes the reward, so there is no reason to press Good when you mean Again.
- Pull per card is 5 plus its seconds, up to 25 seconds.
  Rushing and stalling both pay less than answering normally.
- Answers under one second earn nothing, and one card pays at most six times a day.
- Undoing a review takes its pull back.
- Fish never die, legends never escape, and a missed day halves a streak instead of ending it.
- The review scene never needs a click, can be dragged anywhere, and never makes a sound unless the player turns that on.
- No real money.
- No network and no account, unless the player joins friends.
  Friends are optional and off until then, and never see cards, decks or answers (`docs/FRIENDS.md`).

## Loop

1. Cards pull the line in: a catch about every 80 pull, roughly six cards.
2. Catches wait face down in the cooler.
   Each one is a flashcard: outline and clue on the front, the fish on the back, then Sell or Keep.
3. Kept fish live in the lagoon and earn coins while they are fed.
   Only studying feeds them.
4. Coins buy bait (quality), gear (speed, rarity, room, nests), decor and new waters.
5. Two fish can lay an egg, and studying keeps it warm.
6. Clearing every due card brings in a chest with a rare fish.

## Genetics

- Color has two alleles and is recessive: a color shows only when both parents pass it on.
- Fins have two alleles with incomplete dominance: short, medium, long.
- Hue and size blend between parents with some drift.
- Six pairs of species can make a hybrid found nowhere else.
- One color cannot be caught, only discovered in the nest.
  Do not document how.

## Species

- 115 in all: 18 in each water, 19 in the sea, and 6 hybrids.
- Every water has four legends.
  One of them bites at a time, and the ones not met yet are likelier.
- `tools/make_catalog.py` holds the names, sizes, colors and clues.
  `web/fish.js` paints the first bodies and `web/bodies.js` adds the rest.
- A new body goes in `web/bodies.js` with its outline, its gait (how it moves) and, if its shape is unusual, a form (where mutants grow).

## Mutants

- About one catch in 25 is a mutant, a separate thing from color and fins, so a fish can have all three.
- Seven kinds come from the wild and two, Glitch and Void, only from a lucky card.
- Each kind changes both the look and the movement, on every species.
- An egg takes after a mutant parent about a third of the time.

## Rods

Coins buy better rods, nine in all.
Each one raises the odds of every rarity above Common and the chance of a mutant, and the shop shows both numbers before and after.
Each one also makes fish bite 5% sooner.
The reel gives a chance to land two fish at once.

## High tide

The tide comes in when the due cards are done, or when a player passes their usual day (the mean of the last 14 days with study).
It has five levels, at 0, 10, 25, 45 and 70 cards past that point.
Each level adds luck, leaves pearls and lets rarer tide fish bite, which live nowhere else.
After level five there is nothing more to gain that day, on purpose: the game should make extra study tempting and never endless.
"Keep fishing" opens Anki's own custom study window.

## Streaks

One real answer keeps the day.
The first bite of the day is better on a streak of 3 and better still at 14, and luck grows for 30 days.
Gifts wait at set days, and a few hats and bobbers come only from them.
Every seventh day gives a rain check, two at most, which covers a missed day by itself.
Without one, a missed day halves the streak and never ends it.

## Rolls

Answering steadily, with less than three minutes between cards, adds up to 20% pull.
Speed never matters.

## Shop

Coins come from fish and pearls only from the tide, streaks and finished daily goals.
A stall changes every day: two fish, a bait bundle and one marked-down thing.
Hats and bobbers are only for looks.
Nothing costs real money, and nothing is a blind box.

## Lucky cards

Any card can bring up a super rare fish, about one in 300 and at the latest after 600.
It is always a mutant and always rare or better.
A card that pays back an undo cannot be lucky, so undo is never a second roll.

## Characters

Eight animals can sit on the dock.
Some cost coins and some are earned by playing, and none gives an advantage.
Click whoever is on the dock, or Crew under the lagoon, to change them.
Each one shares the same rod and poses and has its own clothes, habit and cheer (`web/chars.js`).
The nine rods live in `web/rods.js`: each has its own shape, reel and one thing that moves, and all share the same tip so the line fits.
The shop's Gear tab shows the rod in use next to the next one, with the odds of both; buying one ends with it in the character's hands on the dock.
The ones you have not met yet show as dark figures in front of the moon, never as grey boxes.

## Pacing at 100 cards a day (simulated)

The last water opens on about day 46, so the game lasts a semester.
Run `tools/simulate.py` after any change to numbers.

## Look

The style is called Fishki and is saved as the `fishki` skill.
PS1-style low-poly 3D in the spirit of WEBFISHING, with our own characters and places.
The world renders at half size, snaps to one earthy palette with light dithering, and scales up in whole pixels.
No black outlines, a cream sky, jagged grass edges, faces drawn onto simple shapes, and Jersey 15 for text.
The owner rejected a flat vector cartoon look; do not go back to it.
The sky follows the real clock.
Every fish is painted in code, baked to a pixel sprite and puffed into 3D, so that bred fish can have colors nobody drew.

## Friends

Friends visit each other's lagoons, send one gift a day and fill a weekly chest together.
Studying is still the only thing that makes fish: a gift moves one, and the chest needs cards of your own.
The page is `web/friends.js`, and the things that carry post (mailbox, paper boats, presents, the crew's chest) are drawn in `web/post.js`.
The mailbox floats next to the dock and opens when something waits, presents drift in as small boats, and a Friends button sits next to Today.
None of it exists on the page while no server is set.
A visit uses the same lagoon code as home: `visit(g)` in `web/home.js` puts your own fish aside and shows `guest` instead, and `visit(null)` puts everything back as it was.
Nothing in a friend's lagoon can be collected or changed.
Names come from other people, so they are only ever written as text, never as markup.
Read `docs/FRIENDS.md` before touching any of it.

## Not built yet

- Outfits.
- Seasonal and weather fish.
