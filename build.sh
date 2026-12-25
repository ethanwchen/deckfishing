#!/usr/bin/env bash
# Tests the rules, then builds dist/deckfishing.ankiaddon (the contents of addon/, no saves, no caches).
set -euo pipefail
cd "$(dirname "$0")"
python3 tools/make_catalog.py && python3 tests/test_engine.py && python3 tests/test_friends.py && python3 tests/test_settings.py
mkdir -p dist && rm -f dist/deckfishing.ankiaddon
STAGE="$(mktemp -d)"
rsync -a --exclude __pycache__ --exclude .DS_Store --exclude /meta.json --exclude 'user_files/*' addon/ "$STAGE/"
mkdir -p "$STAGE/user_files" && cp addon/user_files/README.txt "$STAGE/user_files/"
( cd "$STAGE" && zip -qXr "$OLDPWD/dist/deckfishing.ankiaddon" . ) && rm -rf "$STAGE"
LIST="$(unzip -Z1 dist/deckfishing.ankiaddon)"
for f in __init__.py engine.py friends.py settings.py manifest.json web/catalog.json web/home.js web/opts.js web/settings.js web/settings.css web/audio_synth.js web/audio_sounds.js web/audio_place.js web/sfx.js web/review.js web/fish.js web/bodies.js web/world.js web/rods.js web/chars.js web/hats.js web/decor.js web/shop.js web/tide.js web/post.js web/friends.js web/vendor/three.min.js web/Jersey15.ttf; do grep -qx "$f" <<<"$LIST" || { echo "missing $f"; exit 1; }; done
if grep -E "__pycache__|^meta.json|save-|backend|node_modules|wrangler" <<<"$LIST"; then echo "private files in the package"; exit 1; fi
ls -lh dist/deckfishing.ankiaddon
