"""Every option of the game, and backups of the save. Like engine.py this never imports Anki, so it can be tested alone.

Options live in the add-on's own Anki config, so they can also be changed under Tools > Add-ons > Config.
The sheet that shows them is web/settings.js.
"""
from __future__ import annotations

import copy
import glob
import json
import os
import re
import time

try:
    from . import engine
except ImportError:   # tests and tools import this file on its own
    import engine

GameError = engine.GameError
KEEP_DAYS = 7                      # daily backups
KIND = "deckfishing-save"
PRIVATE = ("friends", "haul")      # tied to one player and one computer: never in an exported file
MAX_FILE = 5_000_000
KEY = re.compile(r"((Ctrl|Alt|Shift|Meta)\+){0,3}([A-Z0-9]|F([1-9]|1[0-2]))")


class Option:
    """What an option may be (`ok`), and a value of its own to keep (`take`), so nobody else can change it later."""

    def ok(self, v) -> bool:
        raise NotImplementedError

    def take(self, v):
        return v


class Switch(Option):
    def __init__(self, default: bool) -> None:
        self.default = default

    def ok(self, v) -> bool:
        return isinstance(v, bool)


class Slider(Option):
    def __init__(self, default: int, lo: int, hi: int) -> None:
        self.default, self.lo, self.hi = default, lo, hi

    def ok(self, v) -> bool:
        return isinstance(v, (int, float)) and not isinstance(v, bool) and self.lo <= v <= self.hi

    def take(self, v) -> int:
        return round(v)


class Choice(Option):
    def __init__(self, *names: str) -> None:     # the first one is the default
        self.default, self.names = names[0], names

    def ok(self, v) -> bool:
        return isinstance(v, str) and v in self.names


class Shortcut(Option):
    def __init__(self, default: str) -> None:
        self.default = default

    def ok(self, v) -> bool:
        return isinstance(v, str) and (v == "" or bool(KEY.fullmatch(v)))


class Decks(Option):
    """Ids of Anki decks."""
    MOST = 500

    @property
    def default(self) -> list[int]:
        return []        # a new list every time

    def ok(self, v) -> bool:
        return isinstance(v, list) and len(v) <= self.MOST and all(type(i) is int and 0 < i < 2 ** 53 for i in v)   # the page counts in doubles

    def take(self, v) -> list[int]:
        return list(dict.fromkeys(v))


OPTIONS = {
    # sound
    "sound": Switch(True), "volume": Slider(70, 0, 100),
    "vol_effects": Slider(100, 0, 100), "vol_ui": Slider(70, 0, 100), "vol_world": Slider(50, 0, 100), "vol_music": Slider(40, 0, 100),
    "ambience": Choice("place", "rain", "off"), "music": Switch(False), "mute_away": Switch(True),
    # sound beside the cards
    "review_sound": Switch(False), "review_volume": Slider(60, 0, 100), "review_sounds": Choice("all", "catches", "rare"),
    "review_ambience": Switch(False), "duck": Switch(True),
    # beside the cards
    "review_scene": Switch(True), "review_corner": Choice("bottom-left", "bottom-right", "top-left", "top-right"),
    "review_width": Slider(290, 220, 520), "review_opacity": Slider(100, 30, 100), "review_signs": Switch(True),
    "lucky_show": Choice("full", "small"), "hide_key": Shortcut("Shift+F"),
    "hide_decks": Decks(),
    # home and looks
    "home_lagoon": Switch(True), "home_position": Choice("top", "bottom"), "home_size": Choice("medium", "small", "large"),
    "tide_offer": Switch(True), "show_streak": Switch(True),
    "motion": Choice("auto", "calm", "full"), "sky": Choice("clock", "dawn", "day", "dusk", "night"), "power": Choice("smooth", "saver"),
}


def read(conf: dict) -> dict:
    """All options; anything missing or damaged gets its default."""
    return {k: o.take(conf[k]) if k in conf and o.ok(conf[k]) else o.default for k, o in OPTIONS.items()}


def change(conf: dict, p) -> dict:
    """The config with some options changed. Every value is checked first, so a bad one changes nothing."""
    if not isinstance(p, dict) or not p or any(k not in OPTIONS or not OPTIONS[k].ok(v) for k, v in p.items()):
        raise GameError("That setting does not exist.")
    return {**copy.deepcopy(conf), **{k: OPTIONS[k].take(v) for k, v in p.items()}}


def defaults(conf: dict) -> dict:
    return {**copy.deepcopy(conf), **{k: o.default for k, o in OPTIONS.items()}}


# ---- backups and moving to another computer
def back_up(path: str, state: dict, now: float) -> None:
    """One copy a day, the newest KEEP_DAYS of them."""
    stem = path[:-5] if path.endswith(".json") else path
    today = f"{stem}.day-{time.strftime('%Y-%m-%d', time.localtime(now))}.json"
    if not os.path.exists(today):
        engine.save(today, state)
    for old in days(path)[KEEP_DAYS:]:
        os.remove(old)


def days(path: str) -> list[str]:
    stem = path[:-5] if path.endswith(".json") else path
    return sorted((f for f in glob.glob(glob.escape(stem) + ".day-*.json") if re.search(r"\.day-\d{4}-\d\d-\d\d\.json$", f)), reverse=True)


def pack(state: dict, now: float, day: int) -> str:
    return json.dumps({"kind": KIND, "made": int(now), "day": day, "save": {k: v for k, v in state.items() if k not in PRIVATE}}, separators=(",", ":"))


def unpack(text: str, now: float, cursor: int, day: int, current: dict) -> dict:
    """The save inside an exported file or a daily backup, ready to play. Raises GameError if it is anything else."""
    bad = GameError("That file is not a Deckfishing save.")
    if len(text) > MAX_FILE:
        raise bad
    try:
        data = json.loads(text)
        if isinstance(data, dict) and data.get("kind") == KIND:
            # Anki counts days from the start of a collection, so another collection has other numbers for the same day.
            shift = day - int(data["day"]) - round((now - int(data["made"])) / 86400)
            data = data["save"]
            for d in (data["streak"], data["today"] or {}):
                if abs(shift) > 1 and d.get("day") is not None:
                    d["day"] += shift
        if not isinstance(data, dict) or not isinstance(data.get("v"), int):
            raise bad
        if data["v"] > engine.VERSION:
            raise GameError("That save is from a newer Deckfishing. Update the add-on first.")
        base = engine.new_state(now, cursor)
        if any(k in data and type(v) is not type(data[k]) and v is not None and not (isinstance(v, (int, float)) and isinstance(data[k], (int, float))) for k, v in base.items()):
            raise bad
        base.update({k: v for k, v in data.items() if k not in PRIVATE})
        base.update({k: current[k] for k in PRIVATE if k in current})
        # Reviews already in this collection must not pay a second time.
        base["cursor"], base["recent"] = cursor, []
        base["since"] = cursor
        g = engine.Game(json.loads(json.dumps(base)))    # a trial on a copy: a save that cannot be shown is not taken
        g.tick(now)
        g.roll_day(day)
        g.view(now)
        return base
    except GameError:
        raise
    except Exception as e:
        raise bad from e
