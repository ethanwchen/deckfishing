<p align="center"><img src="docs/ankiweb/img/banner.png" alt="Deckfishing: study your cards, catch fish, fill a lagoon"></p>

<p align="center">A cozy idle fishing game that lives inside Anki.<br>
<b>121 creatures</b> · <b>9 mutations</b> · <b>6 waters</b> · <b>8 characters</b> · Anki 23.10 and newer</p>

An otter sits on a dock made of flashcards and fishes while you study.
What it lands comes back as a card you flip, and your home screen becomes a lagoon full of fish.
Only studying moves the game, and the grade you press never changes the reward.

![The lagoon on the home screen](docs/ankiweb/img/home-day.gif)

## A look around

<table>
<tr>
<td width="50%" valign="top"><img src="docs/ankiweb/img/anki-study.gif" alt="Beside your cards"><br><b>Beside your cards</b><br>A small scene fishes in the corner. Drag it anywhere, or hide it with Shift+F.</td>
<td width="50%" valign="top"><img src="docs/ankiweb/img/flip-legend.gif" alt="Flip your catch"><br><b>Flip your catch</b><br>Every catch waits face down, with a shadow and a clue.</td>
</tr>
<tr>
<td width="50%" valign="top"><img src="docs/ankiweb/img/flip-mutant.gif" alt="Mutants"><br><b>Mutants</b><br>About one catch in 25 is a mutant.</td>
<td width="50%" valign="top"><img src="docs/ankiweb/img/hatch.gif" alt="Breeding"><br><b>Breeding</b><br>Two fish lay an egg, and studying keeps it warm.</td>
</tr>
<tr>
<td width="50%" valign="top"><img src="docs/ankiweb/img/tide.gif" alt="High tide"><br><b>High tide</b><br>Cards after the due ones raise the tide, up to level five.</td>
<td width="50%" valign="top"><img src="docs/ankiweb/img/shop.gif" alt="The market boat"><br><b>The market boat</b><br>Coins only: no real money and no blind boxes.</td>
</tr>
</table>

### Some of the 121 creatures

![Some of the creatures](docs/ankiweb/img/creatures.png)

### The nine mutations, on any species

![The nine mutations](docs/ankiweb/img/mutants.png)

### Everybody who can fish

![All eight characters](docs/ankiweb/img/crew.png)

### Thirty settings, two clicks away

![Settings](docs/ankiweb/img/settings.png)

## Play

1. Open `dist/deckfishing.ankiaddon` with Anki, then restart Anki. `./build.sh` makes that file.
2. Study. A catch takes about six cards.
3. Go to the home screen and flip your catches.

It is tested on a Mac with Anki 23.10 to 26.11, and not yet on Windows or Linux.

## Friends

The game needs no account and no network.
Friends are not switched on in this version; `docs/FRIENDS.md` says how they work and what would be shared.

## Work on it

- `python3 tools/dev_server.py rich` runs the whole game in a browser at http://127.0.0.1:8777 without Anki.
- `python3 tests/test_engine.py` tests the rules.
- `python3 tools/simulate.py 100 90` plays 90 days at 100 cards a day to check pacing.
- `node tests/ui_walk.mjs <out dir>` clicks through every feature (needs the dev server, and `playwright-core` in `.dev/`).
- `python tests/anki_e2e.py <work dir>` drives real Anki on a throwaway profile (needs `aqt[qt6]`).
- `python tests/anki_options.py <work dir>` does the same for settings, saved copies and backups.
  The two can run at the same time in different work dirs.
- `python3 tests/test_settings.py` tests the options and backups.
- `python3 tests/test_friends.py` tests the friends client, and `python3 tests/friends_e2e.py` plays it against the real server on this computer (needs `npm ci` in `backend/`).
- `python tests/anki_friends.py <work dir>` does the same inside real Anki with pretend friends.
- `./build.sh` tests and packages.

Read `docs/SPEC.md` before changing the rules.

## Credits

Inspired by the cozy loop of WEBFISHING, and not affiliated with it.
The art, sound, names and code are original, apart from three.js (MIT) and the Jersey 15 font (OFL).
