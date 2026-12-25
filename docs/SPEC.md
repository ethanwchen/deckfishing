# Deckfishing spec

## Promise

Studying is the only thing that moves the game forward, and the game never asks you to study worse.

## Rules that protect studying

- The grade never changes the reward, so there is no reason to press Good when you mean Again.
- Pull per card is 2.25 for every second up to six seconds, and much less for every second after that, up to 25.
  Per minute, rushing pays nothing extra and stalling pays less.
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
It has five levels, at 0, 10, 25, 45 and 70 cards past that point for somebody who usually does 100 cards.
The steps are shorter for a shorter usual day and longer for a longer one, and stay the same all day.
The first two weeks teach the game what is usual; after that, cards at high tide do not raise the mark, so going for the top every day never makes the top move away.
Each level adds luck, leaves pearls and lets rarer tide fish bite, which live nowhere else.
After level five there is nothing more to gain that day, on purpose: the game should make extra study tempting and never endless.
"Keep fishing" opens Anki's own custom study window.
Each level changes the world at home and in the review box: the water climbs and the moon comes closer (1), pools of light open (2), paper lanterns drift by (3), ribbons cross the sky and a whale passes (4), and the moon stands on the water with sky lanterns and a leaping whale (5).
The home screen starts from the level it last showed and lets the tide roll in while you watch.
Under the lagoon stands the offer: how many cards to the next level, what it brings, the fish that bite only now, and "Keep fishing".
At level five the offer has no button and wishes a good evening.
The offer can be hidden, and stays hidden until the next level.

## Streaks

One real answer keeps the day.
The first bite of the day is better on a streak of 3 and better still at 14, and luck grows for 30 days.
Gifts wait at set days, and a few hats and bobbers come only from them.
Every fifth day gives a rain check, two at most, and each covers one or two missed days in a row by itself, so weekends off are fine.
A new player starts with one.
Without one, a missed day halves the streak and never ends it.
The first card of a day lights the lantern on the dock, in the review box and again at home.
The lantern in the corner opens the shore: one lantern for every day, the gifts ahead, what the streak gives now, and the rain checks.
After a missed day the words are warm: "The lantern is still lit" when a rain check covered it, "Still 7. Good to see you" when the streak was halved.

## Rolls

Answering steadily, with less than three minutes between cards, adds up to 20% pull.
Speed never matters.
At 10, 25, 50 and 100 cards whoever fishes hums a little, a ribbon on the lantern pole grows, and rings spread around the float.
There is no timer and no counter, and a roll that ends says nothing.

## Shop

Coins come from fish and pearls only from the tide, streaks and finished daily goals.
A stall changes every day: two fish, a bait bundle and one marked-down thing.
Hats and bobbers are only for looks.
Nothing costs real money, and nothing is a blind box.
The shop is a place: a market boat called The Long Bill, kept by Bill, a pelican whose beak is the till (`web/shop.js`).
It lies on the water at home, small and lit at night; click it, the Shop button or the purse to row over, and press Escape to leave.
Any purchase is two clicks from opening: the price tag buys, and the thing itself only shows what it is.
Clicking a hat or a float puts it on your character for free, before any coin moves.
The 15 hats are in `web/hats.js` with the 12 floats, and every hat sits on all eight characters because each head in `web/chars.js` says where its hat goes.
Something that only a streak brings shows its day where the price would be.
The sea floor shows ten pieces of decor (eight or five in smaller windows); a new piece puts the oldest one away, and nothing is ever lost.
Twelve of the 20 pieces are drawn in `web/decor.js`, the first eight in `web/world.js`.

## The board over the lagoon

Streak, tide, Today and Friends are one wooden plank, and the purse hangs from it on two ropes.
The lantern on it is lit once you have studied today, and an umbrella hangs under it for every rain check.
The plank never covers the character, the rod, the mailbox or the market boat, and `tests/ui_walk.mjs` checks that at 1000 and 520 pixels.
Red numbers appear only when something waits for you, and "New" sits on the Shop button until you have looked at today's goods.
Other files reach it through `DF.hud.slot("tide")`, `DF.hud.slot("streak")` and `DF.hud.refresh()`.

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
In the market, "See what it does" on a rod shows it next to the one in use, with the odds of both; buying one ends with it in the character's hands on the dock.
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
The sky follows the real clock, unless the player picks another sky in the settings.
Every fish is painted in code, baked to a pixel sprite and puffed into 3D, so that bred fish can have colors nobody drew.

## Settings

The settings are a tackle box with four trays: sound, beside the cards, home and looks, your lagoon.
Every option is in `addon/settings.py` with its type and limits, and the sheet (`web/settings.js`) has exactly one control for each of them; `tests/settings_walk.mjs` fails when one is missing.
Nothing is more than two clicks away, there is no save button, and every change is seen or heard at once.
A slider is heard while it moves and stored when it is let go.
The page shows an option as Python stored it, so a refused change goes back by itself.
Beside the cards and at home, a small copy of the player's own window shows the result to scale.
An option without effect rests, and one that hides something says in a few words how to get it back.
The shortcut that hides the scene cannot be a key Anki uses, because two actions on one key block each other.
Going back to a daily copy, opening a file and starting over are Anki's own windows and always ask first; the reset of the options asks once in the sheet.
The scene can stay away from chosen decks and every deck below them, for cards that need the whole window; fishing goes on there as always.
Hiding the streak or the tide offer changes only what is shown, never what is earned.
Calm movement and saving battery change the picture, never the game.

## Sound

Everything is computed in code: no samples, no downloads, no licences.
The palette is wood, water, rope, paper, brass, plucked strings and a thumb piano (kalimba), which is the voice of the game.
Everything is in D major, and melodies use its five-note scale (D E F# A B), so sounds that overlap always fit together and fit the music.
A wrong answer never has a sound of its own, and "not yet" (`no`) is two soft knocks, not a buzzer.
Rarity can be heard with closed eyes: each step up is longer, louder and has more voices, and `lucky` is the biggest sound in the game.

| File | What it holds |
| --- | --- |
| `web/audio_synth.js` | the instruments: they fill a `Clip` with numbers and know nothing about speakers |
| `web/audio_sounds.js` | one recipe per sound |
| `web/audio_place.js` | the bed of every water, the animals in it, and the music |
| `web/sfx.js` | the mixing desk: volumes, limits, and who may be heard |

To add a sound, write one recipe in `audio_sounds.js`, and `DF.sfx.<name>(...)` exists.
`note(0)` is D4 and five notes make an octave, so `note(5)` is D5; `st(n)` counts in semitones from D4.
`bus` is the volume slider it belongs to, `lu` its loudness, `dur` the longest it may last, `rev` how much the room answers, and `takes` how many versions are made.
`size` decides what is heard beside the cards when the player wants less: 0 is small, 1 is a catch, 2 is something rare.
`key` turns the arguments into the short list that decides which recording is needed.
The file is drawn once, a little at a time while nothing else happens, and then only played; the same version never comes twice in a row.
Beside the cards the same recipes are drawn duller and with a softer start: nothing above 5 kHz.

The desk has four buses (`ui`, `effects`, `world`, `music`), one small room, a gentle compressor and a limiter that never lets anything past -1.3 dBFS.
Half a slider sounds half as loud.
Nothing plays before the first click on the home page, and no AudioContext exists while sound is off.
The sound card is given back when nothing has played for four seconds, when Anki is not in front, and when the page is hidden.
A bed is two or three recordings of different length that turn over each other, so it does not repeat in an obvious way, and it costs almost nothing.
The music makes itself up: a piece of about a minute, then a rest of about the same.

Run `node tests/sound_check.mjs` after any change to sound.
It renders everything, measures loudness, peaks, clicks, length, sharpness and variety, checks the rules above, and writes pictures and WAV files to `.dev/sound/`.
Numbers cannot tell whether a sound is nice, so listen to `.dev/sound/everything.wav` too.

## Friends

Friends visit each other's lagoons, send one gift a day and fill a weekly chest together.
Studying is still the only thing that makes fish: a gift moves one, and the chest needs cards of your own.
The page is `web/friends.js`, and the things that carry post (mailbox, paper boats, presents, the crew's chest) are drawn in `web/post.js`.
The mailbox floats next to the dock and opens when something waits, presents drift in as small boats, and a Friends button sits next to Today on the plank.
None of it exists on the page while no server is set.
A visit uses the same lagoon code as home: `visit(g)` in `web/home.js` puts your own fish aside and shows `guest` instead, and `visit(null)` puts everything back as it was.
Nothing in a friend's lagoon can be collected or changed.
Names come from other people, so they are only ever written as text, never as markup.
Read `docs/FRIENDS.md` before touching any of it.

## Not built yet

- Outfits below the neck.
- Choosing where each piece of decor stands.
- Seasonal and weather fish.
