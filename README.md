# Deckfishing

An idle fishing game that lives inside Anki.
An otter, or one of seven friends you unlock, fishes off a dock made of flashcards while you study.
What it lands comes back as a card you flip, and your home screen becomes a lagoon full of fish.

Inspired by the cozy loop of WEBFISHING; all art, sound, names and code here are original.

## Play

1. Open `dist/deckfishing.ankiaddon` with Anki, then restart Anki.
2. Study. A catch takes about six cards.
3. Go to the home screen and flip your catches.

## Friends

The game needs no account and no network.
Friends are optional and off until you join; `docs/FRIENDS.md` says what is shared and stored.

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
