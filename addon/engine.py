"""Deckfishing rules. Pure Python with no Anki imports, so it can be tested and simulated on its own.

The one source of progress is study: `credit_review` turns a review into "pull" on the line. Pull catches fish,
feeds the lagoon and warms eggs. The grade a card gets never changes the reward, so there is no reason to grade
dishonestly.
"""
from __future__ import annotations

import json
import os
import random
import time
from datetime import datetime, timezone

VERSION = 1
HOUR = 3600.0
BITE = 92.0            # average pull per fish
BOSS_PULL = 260.0      # pull needed to land a legendary once hooked
FEED_PER_PULL = 30.0   # seconds of feeding per unit of pull
FEED_CAP = 18 * HOUR
INCOME = 0.35          # a lagoon fish earns INCOME * value ** INCOME_POW coins an hour, so study
INCOME_POW = 0.6       # stays the main earner even with a lagoon full of treasures
PURSE_HOURS = 18       # as long as feeding lasts, so nothing a day of study earned is ever lost
MIN_SECONDS = 1.0      # faster answers than this are not study
MAX_SECONDS = 25.0
SAME_CARD_CAP = 6      # one card pays at most this many times a day
COOLER_CAP = 300
DOUBLE = 0.05          # what each reel adds to the chance of a second fish on the same line
ROD_LUCK = [0, .3, .65, 1.05, 1.5, 2.0, 2.6, 3.3, 4.2]   # extra luck of each rod; the steps grow, so the last ones are worth saving for
ROD_MUTANT = 0.12      # and to the chance of a mutant
MUTANT = 0.04          # chance that a catch is a mutant, with the first rod
MUTANT_CHILD = 0.35    # chance that an egg takes after a mutant parent
LUCKY = 1 / 300        # chance that a single card brings up a lucky catch, whatever else is on the line
LUCKY_DAY = 100        # cards a day with the full chance; after that it is a quarter, so a lucky catch stays rare for everybody
LUCKY_PITY = 600       # at the latest after this many cards
TIDE_LUCK = 0.25       # what each tide level adds to luck
TIDE_BITE = 0.1        # and to the chance that a bite is a tide fish
ROLL_GAP = 180_000     # ms between answers before a roll ends. Generous, so nobody rushes to keep one
SHIELDS = 2            # rain checks a player can hold; each one covers one or two missed days in a row, such as a weekend
SHIELD_DAYS = 5        # days of streak that earn one
SHIELD_PRICE = 10      # pearls
LUCKY_FROM = 30        # cards studied before the first one can come
GIFT_BAIT = 5          # pieces of bait in a gift
HAUL_MINE = 30         # cards of your own in a week before the crew's chest opens for you

with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "web", "catalog.json"), encoding="utf-8") as _f:
    CAT = json.load(_f)
FISH = {f["id"]: f for f in CAT["fish"]}
LOCS = {loc["id"]: loc for loc in CAT["locs"]}
LOC_ORDER = [loc["id"] for loc in CAT["locs"]]
BAITS = {b["id"]: b for b in CAT["baits"]}
DECOR = {d["id"]: d for d in CAT["decor"]}
UP = CAT["upgrades"]
MUTANTS = {m["id"]: m for m in CAT["mutants"]}
CHARS = {c["id"]: c for c in CAT["chars"]}
STYLE = {k: {x["id"]: x for x in CAT[k + "s" if k == "hat" else "bobbers"]} for k in ("hat", "bob")}
TIDE, ROLL = CAT["tide"], CAT["roll"]
TIDE_FISH = [f for f in CAT["fish"] if f["loc"] == "tide"]
WILD_MORPHS = ["albino", "ink", "calico", "ghost", "gold", "neon"]
WILD_WEIGHTS = [30, 30, 20, 10, 5, 5]


class GameError(Exception):
    """A refused action, with a message meant for the player."""


def review_pull(ms: int) -> float:
    s = ms / 1000.0
    # Per second it never pays to answer faster: flat up to six seconds, then falling, so stalling does not pay either.
    return 0.0 if s < MIN_SECONDS else 2.25 * s if s < 6 else 13.5 + 0.45 * (min(s, MAX_SECONDS) - 6)


def morph_of(fish: dict) -> str | None:
    a, b = fish["m"]
    return a if a and a == b else None


def value(fish: dict) -> int:
    sp = FISH[fish["sp"]]
    lo, hi = sp["len"]
    v = sp["v"] * CAT["qmult"][fish["q"]] * (0.75 + 0.5 * (fish["size"] - lo) / max(0.1, hi - lo))
    m = morph_of(fish)
    if m:
        v *= CAT["morphs"][m]["mult"]
    if fish.get("x"):
        v *= MUTANTS[fish["x"]]["mult"]
    if sum(fish["f"]) == 2:
        v *= 1.5
    return max(1, round(v))


def week_key(now: float) -> str:
    """ISO week in UTC, the same as the friends server uses."""
    y, w, _ = datetime.fromtimestamp(now, timezone.utc).isocalendar()
    return f"{y}-W{w:02d}"


def _whole(v, lo: int, hi: int) -> int:
    if type(v) is not int or not lo <= v <= hi:
        raise ValueError("number")
    return v


def check_fish(raw) -> dict:
    """A fish from another player, rebuilt field by field so that it can be nothing a fish here could not be.
    Raises ValueError for one this version does not know."""
    if not isinstance(raw, dict) or not isinstance(raw.get("sp"), str) or raw["sp"] not in FISH:
        raise ValueError("species")
    m, f, x, size = raw.get("m"), raw.get("f"), raw.get("x"), raw.get("size")
    if not (isinstance(m, list) and len(m) == 2 and all(a is None or isinstance(a, str) and a in CAT["morphs"] for a in m)):
        raise ValueError("color")
    if not (isinstance(f, list) and len(f) == 2) or not (x is None or isinstance(x, str) and x in MUTANTS):
        raise ValueError("shape")
    if type(size) not in (int, float) or size != size:
        raise ValueError("size")
    lo, hi = FISH[raw["sp"]]["len"]
    return {"sp": raw["sp"], "q": _whole(raw.get("q"), 0, len(CAT["qmult"]) - 1), "size": round(min(lo + (hi - lo) * 1.15, max(lo, size)), 1),
            "hue": _whole(raw.get("hue"), -360, 360), "m": list(m), "f": [_whole(a, 0, 1) for a in f], "x": x, "gen": _whole(raw.get("gen", 0), 0, 9999)}


def check_present(kind, item) -> dict:
    """What a gift holds, in the form gift_take makes and gift_open takes. Raises ValueError."""
    if kind == "fish":
        return {"kind": "fish", "fish": check_fish(item)}
    if kind != "bait" or not isinstance(item, dict) or not isinstance(item.get("bait"), str) or not BAITS.get(item["bait"], {}).get("cost"):
        raise ValueError("present")
    return {"kind": "bait", "bait": item["bait"], "n": _whole(item.get("n"), 1, GIFT_BAIT)}


def new_state(now: float, cursor: int) -> dict:
    starter = {"id": 1, "sp": "goldfish", "q": 0, "size": 9.0, "hue": 0, "m": [None, None], "f": [0, 0],
               "gen": 0, "t": int(now), "name": "", "seen": True}
    return {
        "v": VERSION, "coins": 40, "nextId": 2, "line": {"p": 0.0, "need": 20.0, "debt": 0.0}, "boss": None,
        "sinceRare": 0, "sinceBoss": 0, "sinceLucky": 0, "chars": ["otter"], "char": "otter", "cooler": [], "tank": [starter], "eggs": [],
        "bait": {"cricket": 5}, "baitSel": "worm", "up": {"rod": 0, "hook": 0, "tank": 0, "nest": 0},
        "locs": ["pond"], "loc": "pond", "decor": [], "hidden": [],
        "dex": {"goldfish": {"n": 1, "best": 9.0, "q": 0, "m": []}},
        "fedUntil": now + 3 * HOUR, "purse": 6.0, "tick": now, "cursor": cursor, "recent": [],
        "streak": {"day": None, "n": 0, "best": 0}, "today": None, "week": {"k": "", "n": 0},
        "pearls": 0, "shields": 1, "gifts": [], "days": [], "roll": {"rid": 0, "n": 0}, "sold": [],
        "own": {"hat": [], "bob": []}, "wear": {"hat": "", "bob": ""},
        "stats": {"cards": 0, "sec": 0, "caught": 0, "hatched": 0, "earned": 0}, "sound": True,
    }


class Game:
    def __init__(self, state: dict, rng: random.Random | None = None) -> None:
        self.s = state
        self.rng = rng or random.Random()

    # ---- time and days
    def tick(self, now: float) -> None:
        s = self.s
        end = min(now, s["fedUntil"])
        if end > s["tick"]:
            rate = self.income()
            s["purse"] = min(max(s["purse"], rate * PURSE_HOURS), s["purse"] + rate * (end - s["tick"]) / HOUR)
        if now < s["tick"] - 24 * HOUR:   # the clock had been far ahead: start again from the real time
            s["tick"], s["fedUntil"] = now, min(s["fedUntil"], now + FEED_CAP)
        s["tick"] = max(s["tick"], now)

    def income(self) -> float:
        cosy = 1 + 0.03 * len(self.s["decor"])
        return sum(value(f) ** INCOME_POW for f in self.s["tank"]) * INCOME * cosy

    def roll_day(self, day: int) -> None:
        t = self.s["today"]
        if t and t["day"] == day:
            return
        if t and t["cards"]:
            # The first two weeks teach the game what is usual. After that, cards at high tide do not raise tomorrow's
            # mark, or it would run away from somebody who goes for the top every day.
            extra = t["cards"] - t["tide0"] if t.get("tide0") is not None and len(self.s["days"]) >= 14 else 0
            self.s["days"] = (self.s["days"] + [t["cards"] - min(extra, self._levels(t)[-1])])[-14:]
        self.s["sold"] = []
        k, u = len(self.s["locs"]), self.usual()
        pay = max(35 * k * k, round(self.income()))
        # A long day of study gets longer steps and a short one shorter steps, so the top is a real but fair stretch for everybody.
        f = max(0.4, u / 100) if u < 100 else min(2.0, (u / 100) ** 0.5)
        self.s["today"] = {"day": day, "at": [round(a * f) for a in TIDE["at"]], "tide0": None, "tide": 0, "cards": 0, "sec": 0, "caught": 0, "cids": {}, "chest": 0, "goals": [
            {"id": "cards", "n": max(20, min(200, 5 * round(u / 5))), "pay": pay, "done": False},
            {"id": "min", "n": max(4, min(30, round(u * 8.7 / 60))), "pay": pay, "done": False},
            {"id": "caught", "n": max(3, min(30, round(u / 9))), "pay": pay, "done": False}]}

    def _streak(self, day: int) -> None:
        st = self.s["streak"]
        if st["day"] == day:
            return
        gap = None if st["day"] is None else day - st["day"]
        need = gap // 2 if gap else 0                       # rain checks: one for one or two missed days in a row
        if 0 < need <= self.s["shields"]:
            self.s["shields"] -= need
            gap = 1
        # A missed day halves the streak instead of wiping it: coming back should feel good.
        st["n"] = 1 if gap is None else st["n"] + 1 if gap == 1 else max(1, st["n"] // 2 + 1)
        st["day"], st["best"] = day, max(st["best"], st["n"])
        if st["n"] % SHIELD_DAYS == 0:
            self.s["shields"] = min(SHIELDS, self.s["shields"] + 1)

    # ---- high tide: what comes after enough
    def usual(self) -> int:
        """A normal day for this player, from the last two weeks of days with study."""
        d = self.s["days"]
        return max(20, round(sum(d) / len(d))) if len(d) >= 3 else 40

    @staticmethod
    def _levels(t: dict) -> list[int]:
        """Cards past the start of the tide for each level today. A day begun in an older version has none stored."""
        return t.get("at") or TIDE["at"]

    def _tide(self) -> list[dict]:
        """The tide starts once the due cards or the usual amount are done, and rises with every card after that.
        It stops at five: past that point there is nothing more to gain today, on purpose."""
        t, ev = self.s["today"], []
        if t.get("tide0") is None:
            if t["cards"] < self.usual():
                return ev
            t["tide0"], t["tide"] = t["cards"], 0
        at = self._levels(t)
        while t["tide"] < len(at) and t["cards"] - t["tide0"] >= at[t["tide"]]:
            self.s["pearls"] += TIDE["pearls"][t["tide"]]
            t["tide"] += 1
            ev.append({"k": "tide", "lv": t["tide"], "pearls": TIDE["pearls"][t["tide"] - 1]})
        return ev

    def _roll(self, rid: int, late: bool) -> float:
        """Steady answering builds a roll. Speed does not matter, only not walking away."""
        c = self.s["roll"]
        if late:
            return 1.0
        c["n"] = c["n"] + 1 if 0 <= rid - c["rid"] <= ROLL_GAP else 1
        c["rid"] = rid
        return 1 + sum(p for a, p in zip(ROLL["at"], [ROLL["pull"][0]] + [b - a for a, b in zip(ROLL["pull"], ROLL["pull"][1:])]) if c["n"] >= a) / 100

    # ---- study
    def credit_review(self, rid: int, cid: int, ms: int, now: float, day: int, late: bool = False) -> list[dict]:
        """One review from the log. Repeats are ignored; `late` admits a synced review older than the newest one."""
        s = self.s
        if rid <= s["cursor"] and not late:
            return []
        s["cursor"] = max(rid, s["cursor"])
        self.tick(now)
        self.roll_day(day)
        t = s["today"]
        seen = t["cids"].get(str(cid), 0)
        pull = review_pull(ms) if seen < SAME_CARD_CAP else 0.0
        if not pull:
            return []
        t["cids"][str(cid)] = seen + 1
        pull *= self._roll(rid, late)
        s["recent"] = (s["recent"] + [[rid, cid, ms, round(pull, 2)]])[-40:]
        t["cards"] += 1
        t["sec"] += min(ms / 1000.0, 60)
        s["stats"]["cards"] += 1
        s["week"] = {"k": week_key(now), "n": self.week_cards(now) + 1}
        s["stats"]["sec"] += min(ms / 1000.0, 60)
        self._streak(day)
        line = s["line"]
        paid = min(line["debt"], pull)
        line["debt"] -= paid
        ev = [{"k": "roll", "n": s["roll"]["n"]}] if not late and not paid and s["roll"]["n"] in ROLL["at"] else []
        ev += self._tide() + self._pull(pull - paid, now)
        if not paid:   # a card that pays back an undo cannot be lucky, so undo is never a second roll
            ev += self._lucky(now)
        return ev

    def _lucky(self, now: float) -> list[dict]:
        """Any card can bring up a super rare fish. It is always a mutant and never a common one."""
        s = self.s
        s["sinceLucky"] += 1
        chance = LUCKY if s["today"]["cards"] <= LUCKY_DAY else LUCKY / 4
        if s["stats"]["cards"] < LUCKY_FROM or (self.rng.random() >= chance and s["sinceLucky"] < LUCKY_PITY):
            return []
        s["sinceLucky"] = 0
        f = self._wild(self._species(s["loc"], 2.0, floor=2), now, BAITS["glowworm"])
        f["x"] = self.rng.choice(["glitch", "void"]) if self.rng.random() < 0.5 else self._mutant()
        f["lucky"] = True
        self._land(f)
        return [{"k": "lucky", "r": FISH[f["sp"]]["r"], "sp": f["sp"], "x": f["x"]}]

    def _mutant(self) -> str:
        return self.rng.choices(list(MUTANTS), weights=[m["w"] for m in MUTANTS.values()])[0]

    def undo_reviews(self, existing: set[int]) -> None:
        """Reviews the user undid leave the log. Their pull is owed back before anything new is earned."""
        s = self.s
        keep = []
        for r in s["recent"]:
            if r[0] in existing:
                keep.append(r)
                continue
            s["line"]["debt"] += r[3]
            s["roll"]["n"] = max(0, s["roll"]["n"] - 1)
            t = s["today"]
            if t:
                t["cards"] = max(0, t["cards"] - 1)
                t["sec"] = max(0, t["sec"] - r[2] / 1000.0)
                t["cids"][str(r[1])] = max(0, t["cids"].get(str(r[1]), 1) - 1)
            s["stats"]["cards"] = max(0, s["stats"]["cards"] - 1)
            s["week"]["n"] = max(0, s["week"]["n"] - 1)
        s["recent"] = keep

    def _pull(self, pull: float, now: float) -> list[dict]:
        s, ev = self.s, []
        if pull <= 0:
            return ev
        s["fedUntil"] = min(now + FEED_CAP, max(now, s["fedUntil"]) + pull * FEED_PER_PULL)
        for egg in s["eggs"]:
            if egg["p"] < egg["need"]:
                egg["p"] = min(egg["need"], egg["p"] + pull)
                if egg["p"] >= egg["need"]:
                    ev.append({"k": "egg"})
        if s["boss"]:
            s["boss"]["p"] += pull
            if s["boss"]["p"] >= s["boss"]["need"]:
                f = self._wild(s["boss"]["sp"], now, boss=True)
                s["boss"] = None
                self._land(f)
                ev.append({"k": "boss_landed", "sp": f["sp"], "x": f["x"]})
            return ev
        line = s["line"]
        line["p"] += pull
        while line["p"] >= line["need"]:
            line["p"] -= line["need"]
            speed = 0.95 ** s["up"]["rod"]
            # the first few fish come quickly so the loop explains itself
            early = min(1.0, 0.4 + 0.12 * s["stats"]["caught"])
            line["need"] = BITE * speed * early * self.rng.uniform(0.7, 1.3)
            s["sinceBoss"] += 1
            if s["stats"]["caught"] >= 12 and (self.rng.random() < 0.02 or s["sinceBoss"] >= 70):
                pool = [f["id"] for f in CAT["fish"] if f["loc"] == s["loc"] and f["r"] == 4]
                sp = self.rng.choices(pool, weights=[1 if i in s["dex"] else 3 for i in pool])[0]
                s["boss"] = {"sp": sp, "p": 0.0, "need": BOSS_PULL}
                s["sinceBoss"] = 0
                ev.append({"k": "boss"})
                break
            bait = BAITS[s["baitSel"]] if s["bait"].get(s["baitSel"]) else BAITS["worm"]
            f = self._bite(now)
            ev.append({"k": "catch", "r": FISH[f["sp"]]["r"], "sp": f["sp"], "x": f["x"]})
            if self.rng.random() < DOUBLE * s["up"]["hook"]:   # the second one bites on the same bait, without using up another
                f = self._wild(self._species(s["loc"], self._luck(bait)), now, bait)
                self._land(f)
                ev.append({"k": "catch", "r": FISH[f["sp"]]["r"], "sp": f["sp"], "x": f["x"], "double": True})
        return ev

    # ---- fish
    def _luck(self, bait: dict, rod: int | None = None) -> float:
        return 1 + ROD_LUCK[self.s["up"]["rod"] if rod is None else rod] + bait["luck"] + 0.02 * min(30, self.s["streak"]["n"]) \
            + TIDE_LUCK * ((self.s["today"] or {}).get("tide", 0))

    def _weights(self, luck: float) -> list[float]:
        return [100, 34 * luck, 8 * luck ** 1.4, 1.8 * luck ** 1.8]   # luck counts for more the rarer the fish

    def _mutant_chance(self, rod: int | None = None) -> float:
        return MUTANT * (1 + ROD_MUTANT * (self.s["up"]["rod"] if rod is None else rod))

    def odds(self) -> dict:
        """What the rod in hand and the next one give with the bait in use, in percent, for the shop."""
        lv = self.s["up"]["rod"]
        def at(rod):
            w = self._weights(self._luck(BAITS[self.s["baitSel"]], rod))
            return {"r": [round(100 * x / sum(w), 1) for x in w], "x": round(100 * self._mutant_chance(rod), 1),
                    "sooner": round(100 * (1 - 0.95 ** rod))}
        return {"now": at(lv), "next": at(lv + 1) if lv < len(UP["rod"]["costs"]) else None}

    def _species(self, loc: str, luck: float, floor: int = 0) -> str:
        r = self.rng.choices(range(floor, 4), weights=self._weights(luck)[floor:])[0]
        pool = [f["id"] for f in CAT["fish"] if f["loc"] == loc and f["r"] == r]
        # species you have not met yet are twice as likely within their rarity
        return self.rng.choices(pool, weights=[1 if i in self.s["dex"] else 2 for i in pool])[0]

    def _bite(self, now: float) -> dict:
        s = self.s
        bait = BAITS[s["baitSel"]]
        if bait["cost"]:
            left = s["bait"].get(bait["id"], 0) - 1
            s["bait"][bait["id"]] = max(0, left)
            if left <= 0:
                s["baitSel"] = "worm"
        t = s["today"] or {}
        first = t.get("caught") == 0                       # the first bite of a day is better on a streak
        floor = 2 if s["sinceRare"] >= 24 or first and s["streak"]["n"] >= 14 else 1 if first and s["streak"]["n"] >= 3 else 0
        lv = t.get("tide", 0)
        pool = [f for f in TIDE_FISH if f["r"] < lv]
        if pool and self.rng.random() < TIDE_BITE * lv:
            sp = self.rng.choices([f["id"] for f in pool], weights=[[0, 10, 6, 3, 1][f["r"]] * (1 if f["id"] in s["dex"] else 2) for f in pool])[0]
        else:
            sp = self._species(s["loc"], self._luck(bait), floor)
        s["sinceRare"] = 0 if FISH[sp]["r"] >= 2 else s["sinceRare"] + 1
        f = self._wild(sp, now, bait)
        self._land(f)
        return f

    def _id(self) -> int:
        self.s["nextId"] += 1
        return self.s["nextId"] - 1

    def _wild(self, sp: str, now: float, bait: dict | None = None, boss: bool = False) -> dict:
        r = self.rng
        lo, hi = FISH[sp]["len"]
        q = r.choices(range(6), weights=[0, .3, .4, .2, .08, .02] if boss else (bait or BAITS["worm"])["q"])[0]
        m = [r.choices(WILD_MORPHS, WILD_WEIGHTS)[0] if r.random() < 0.12 else None for _ in range(2)]
        if r.random() < 0.012:
            m = [m[0] or r.choices(WILD_MORPHS, WILD_WEIGHTS)[0]] * 2
        return {"id": self._id(), "sp": sp, "q": q, "size": round(lo + (hi - lo) * r.betavariate(2, 3.2), 1),
                "hue": round(r.gauss(0, 7)), "m": m, "f": [int(r.random() < 0.15), int(r.random() < 0.15)],
                "x": self._mutant() if r.random() < self._mutant_chance() else None, "gen": 0, "t": int(now), "name": "", "seen": False}

    def _land(self, f: dict) -> None:
        s = self.s
        s["stats"]["caught"] += 1
        if s["today"]:
            s["today"]["caught"] += 1
        s["cooler"].append(f)
        while len(s["cooler"]) > COOLER_CAP:
            cheap = min(s["cooler"], key=value)
            s["cooler"].remove(cheap)
            self._pay(value(cheap))

    def _pay(self, n: float) -> int:
        n = int(round(n))
        self.s["coins"] += n
        self.s["stats"]["earned"] += n
        return n

    def _spend(self, n: int) -> None:
        if self.s["coins"] < n:
            raise GameError(f"You need {n - self.s['coins']:,} more coins.")
        self.s["coins"] -= n

    def slots(self) -> int:
        return UP["tank"]["slots"][self.s["up"]["tank"]]

    def _find(self, where: str, fid: int) -> dict:
        for f in self.s[where]:
            if f["id"] == fid:
                return f
        raise GameError("That fish has already swum off.")

    def _meet(self, f: dict) -> dict:
        """Record a revealed fish in the journal; says what was new about it."""
        d = self.s["dex"].get(f["sp"])
        new = d is None
        if new:
            d = self.s["dex"][f["sp"]] = {"n": 0, "best": 0, "q": 0, "m": []}
        out = {"new": new, "record": not new and f["size"] > d["best"], "newMorph": False, "newMutant": False}
        d["n"] += 1
        d["best"], d["q"] = max(d["best"], f["size"]), max(d["q"], f["q"])
        m = morph_of(f)
        if m and m not in d["m"]:
            d["m"].append(m)
            out["newMorph"] = True
        x = f.get("x")
        if x and x not in d.setdefault("x", []):
            d["x"].append(x)
            out["newMutant"] = True
        f["seen"] = True
        return out

    # ---- actions from the UI
    def act(self, a: str, p: dict, now: float, day: int) -> dict:
        self.tick(now)
        self.roll_day(day)
        fn = getattr(self, "a_" + a, None)
        if not fn:
            raise GameError("Unknown action.")
        return fn(p, now) or {}

    def a_sync(self, p, now):
        return {}

    def a_reveal(self, p, now):
        f = self._find("cooler", p["id"])
        return {} if f["seen"] else self._meet(f)

    def a_reveal_all(self, p, now):
        new = 0
        for f in self.s["cooler"]:
            if not f["seen"]:
                new += self._meet(f)["new"]
        return {"new": new}

    def a_sell(self, p, now):
        ids, total = set(p["ids"]), 0
        for where in ("cooler", "tank"):
            for f in [f for f in self.s[where] if f["id"] in ids]:
                if not f["seen"]:
                    self._meet(f)
                self.s[where].remove(f)
                total += value(f)
        return {"coins": self._pay(total)}

    def a_keep(self, p, now):
        f = self._find("cooler", p["id"])
        if len(self.s["tank"]) >= self.slots():
            raise GameError("The lagoon is full. Sell a fish or dig it bigger in the shop.")
        if not f["seen"]:
            self._meet(f)
        self.s["cooler"].remove(f)
        self.s["tank"].append(f)

    def a_name(self, p, now):
        self._find("tank", p["id"])["name"] = str(p.get("name", "")).strip()[:18]

    def a_collect(self, p, now):
        part = min(1.0, max(0.0, float(p.get("part", 1))))
        n = int(self.s["purse"] * part)
        self.s["purse"] -= n
        return {"coins": self._pay(n)}

    def a_buy_bait(self, p, now):
        b = BAITS[p["id"]]
        self._spend(b["cost"])
        self.s["bait"][b["id"]] = self.s["bait"].get(b["id"], 0) + CAT["baitPack"]
        self.s["baitSel"] = b["id"]

    def a_use_bait(self, p, now):
        b = BAITS[p["id"]]
        if b["cost"] and not self.s["bait"].get(b["id"]):
            raise GameError("You are out of that one.")
        self.s["baitSel"] = b["id"]

    def a_upgrade(self, p, now):
        u, lv = UP[p["id"]], self.s["up"][p["id"]]
        if lv >= len(u["costs"]):
            raise GameError("That is as good as it gets.")
        self._spend(u["costs"][lv])
        self.s["up"][p["id"]] = lv + 1

    def a_decor(self, p, now):
        d = DECOR[p["id"]]
        if d["id"] in self.s["decor"]:
            h = self.s["hidden"]
            h.remove(d["id"]) if d["id"] in h else h.append(d["id"])
            return
        self._price(d)
        self.s["decor"].append(d["id"])

    # ---- pearls, streak gifts and the shop
    def _price(self, d: dict, off: float = 0) -> None:
        if "pearls" in d:
            if self.s["pearls"] < d["pearls"]:
                raise GameError(f"You need {d['pearls'] - self.s['pearls']} more pearls.")
            self.s["pearls"] -= d["pearls"]
        elif "cost" in d:
            self._spend(round(d["cost"] * (1 - off)))
        else:
            raise GameError(f"Comes with a {d['streak']} day streak.")

    def a_style(self, p, now):
        """Put on a hat or a bobber, buying it first when needed. An empty id takes it off."""
        kind, i = p["kind"], p["id"]
        if kind not in STYLE or i and i not in STYLE[kind]:
            raise GameError("Never heard of it.")
        new = bool(i) and i not in self.s["own"][kind]
        if new:
            self._price(STYLE[kind][i])
            self.s["own"][kind].append(i)
        self.s["wear"][kind] = i
        return {"new": new}

    def a_streak(self, p, now):
        g = next((g for g in CAT["streak"] if g["n"] == p["n"]), None)
        if not g or g["n"] in self.s["gifts"] or self.s["streak"]["n"] < g["n"]:
            raise GameError("Not yet.")
        self.s["gifts"].append(g["n"])
        self.s["pearls"] += g["pearls"]
        for kind in STYLE:
            if g.get(kind) and g[kind] not in self.s["own"][kind]:
                self.s["own"][kind].append(g[kind])
        return dict(g)

    def a_shield(self, p, now):
        if self.s["shields"] >= SHIELDS:
            raise GameError("You can hold two. Go and enjoy a day off.")
        self._price({"pearls": SHIELD_PRICE})
        self.s["shields"] += 1

    def market(self) -> list[dict]:
        """Today's stall: two fish to look at and buy, one bait bundle and one marked-down hat, bobber or decor.
        The same all day, so it is worked out from the day and never stored."""
        s = self.s
        if not s["today"]:
            return []
        r = random.Random(f"{s['today']['day']}:{s.get('since', 0)}")
        out, keep, nid = [], self.rng, s["nextId"]
        self.rng = r
        try:
            for i in range(2):
                pool = [f["id"] for f in CAT["fish"] if f["loc"] in s["locs"] and f["r"] == [1, 2, 2, 3][r.randrange(4)]]
                f = self._wild(r.choice(pool or ["perch"]), s["today"]["day"] * 86400.0, BAITS["shrimp"])
                f["x"] = f["x"] or (self._mutant() if r.random() < 0.3 else None)
                f["id"] = f"m{i}"
                out.append({"id": f["id"], "kind": "fish", "fish": dict(f, value=value(f), morph=morph_of(f), seen=True), "cost": max(60, value(f) * 4)})
        finally:
            self.rng, s["nextId"] = keep, nid
        b = r.choice([b for b in CAT["baits"] if b["cost"]][:max(2, len(s["locs"]))])
        out.append({"id": "bait", "kind": "bait", "bait": b["id"], "n": 20, "was": b["cost"] * 2, "cost": round(b["cost"] * 1.2)})
        d = r.choice([("hat", x) for x in CAT["hats"] if "cost" in x] + [("bob", x) for x in CAT["bobbers"] if "cost" in x] + [("decor", x) for x in CAT["decor"] if "cost" in x])
        own = s["decor"] if d[0] == "decor" else s["own"][d[0]]
        out.append({"id": "deal", "kind": d[0], "item": d[1]["id"], "was": d[1]["cost"], "cost": round(d[1]["cost"] * 0.7), "own": d[1]["id"] in own and "deal" not in s["sold"]})
        for o in out:
            o["sold"] = o["id"] in s["sold"]
        return out

    def a_market(self, p, now):
        o = next((o for o in self.market() if o["id"] == p["id"]), None)
        if not o or o["sold"] or o.get("own"):
            raise GameError("Sold. Come back tomorrow." if o and o["sold"] else "You already have that one." if o else "Not on the stall today.")
        self._spend(o["cost"])
        self.s["sold"].append(o["id"])
        if o["kind"] == "fish":
            f = {k: v for k, v in o["fish"].items() if k not in ("value", "morph")}
            f.update(id=self._id(), t=int(now), seen=False)
            self.s["cooler"].append(f)
            return {"fish": f["id"], **self._meet(f)}
        if o["kind"] == "bait":
            self.s["bait"][o["bait"]] = self.s["bait"].get(o["bait"], 0) + o["n"]
        elif o["kind"] == "decor":
            self.s["decor"].append(o["item"])
        else:
            self.s["own"][o["kind"]].append(o["item"])
            self.s["wear"][o["kind"]] = o["item"]
        return {}

    def a_travel(self, p, now):
        loc = LOCS[p["id"]]
        if loc["id"] not in self.s["locs"]:
            if LOC_ORDER.index(loc["id"]) != len(self.s["locs"]):
                raise GameError("One water at a time. Open the one before it first.")
            self._spend(loc["cost"])
            self.s["locs"].append(loc["id"])
        self.s["loc"] = loc["id"]

    def a_goal(self, p, now):
        for g in self.s["today"]["goals"]:
            if g["id"] == p["id"] and not g["done"] and self._goal_now(g) >= g["n"]:
                g["done"] = True
                n = self._pay(g["pay"])
                bonus = all(x["done"] for x in self.s["today"]["goals"])
                if bonus:
                    best = "shrimp" if len(self.s["locs"]) > 2 else "cricket"
                    self.s["bait"][best] = self.s["bait"].get(best, 0) + 5
                    self.s["pearls"] += 2
                return {"coins": n, "bonus": bonus and best, "pearls": 2 if bonus else 0}
        raise GameError("Not finished yet.")

    def _goal_now(self, g: dict) -> int:
        t = self.s["today"]
        return int(t["sec"] // 60) if g["id"] == "min" else t[g["id"]]

    def offer_chest(self, due: int) -> None:
        """High tide: every due card is done. One chest a day."""
        t = self.s["today"]
        if t and due == 0 and t["cards"] >= 10 and t["chest"] == 0:
            t["chest"] = 1
            if t.get("tide0") is None:
                t["tide0"], t["tide"] = t["cards"], 0
                self._tide()

    def a_chest(self, p, now):
        t = self.s["today"]
        if t["chest"] != 1:
            raise GameError("No chest yet. It washes up when every due card is done.")
        t["chest"] = 2
        f = self._wild(self._species(self.s["loc"], 2.0, floor=2), now, BAITS["shrimp"])
        self._land(f)
        return {"coins": self._pay(60 * len(self.s["locs"]) ** 2), "fish": f["id"]}

    # ---- breeding
    def breed_cost(self, a: dict, b: dict) -> int:
        return max(20, round(0.4 * (value(a) + value(b))))

    def egg_need(self, a: dict, b: dict) -> float:
        return 350.0 + 170.0 * max(FISH[a["sp"]]["r"], FISH[b["sp"]]["r"])

    def a_breed(self, p, now):
        a, b = self._find("tank", p["a"]), self._find("tank", p["b"])
        if a is b:
            raise GameError("It takes two.")
        if len(self.s["eggs"]) >= UP["nest"]["slots"][self.s["up"]["nest"]]:
            raise GameError("The nest is full.")
        if 4 in (FISH[a["sp"]]["r"], FISH[b["sp"]]["r"]):
            raise GameError("Legends do not settle down.")
        self._spend(self.breed_cost(a, b))
        child = self._child(a, b, now)
        self.s["eggs"].append({"id": child["id"], "p": 0.0, "need": self.egg_need(a, b), "fish": child,
                               "pa": [a["sp"], b["sp"]]})

    def _child(self, a: dict, b: dict, now: float) -> dict:
        r = self.rng
        sp = r.choice([a["sp"], b["sp"]])
        for h in CAT["fish"]:
            if h.get("parents") and set(h["parents"]) == {a["sp"], b["sp"]} and r.random() < 0.4:
                sp = h["id"]
        m = [r.choice(a["m"]), r.choice(b["m"])]
        m = [r.choices(WILD_MORPHS, WILD_WEIGHTS)[0] if r.random() < 0.03 else x for x in m]
        if set(m) == {"gold", "neon"} and r.random() < 0.25:
            m = ["galaxy", "galaxy"]

        def rel(f):
            lo, hi = FISH[f["sp"]]["len"]
            return (f["size"] - lo) / max(0.1, hi - lo)
        lo, hi = FISH[sp]["len"]
        size = min(1.15, max(0.0, (rel(a) + rel(b)) / 2 + r.gauss(0.04, 0.12)))
        q = r.choice([a["q"], b["q"]]) + (1 if r.random() < 0.22 else 0)
        xs = [f["x"] for f in (a, b) if f.get("x")]
        x = r.choice(xs) if xs and r.random() < MUTANT_CHILD else None
        # hue travels around a circle, so average it the short way
        diff = (b["hue"] - a["hue"] + 180) % 360 - 180
        hue = round((a["hue"] + diff / 2 + r.gauss(0, 14) + 180) % 360 - 180)
        return {"id": self._id(), "sp": sp, "q": min(5, q), "size": round(lo + (hi - lo) * size, 1), "hue": hue,
                "m": m, "f": [r.choice(a["f"]), r.choice(b["f"])], "x": x, "gen": max(a["gen"], b["gen"]) + 1,
                "t": int(now), "name": "", "seen": False}

    def a_hatch(self, p, now):
        for e in self.s["eggs"]:
            if e["id"] == p["id"]:
                if e["p"] < e["need"]:
                    raise GameError("Not yet. Studying keeps it warm.")
                self.s["eggs"].remove(e)
                self.s["cooler"].append(e["fish"])
                self.s["stats"]["hatched"] += 1
                return {"fish": e["fish"]["id"]}
        raise GameError("That egg is gone.")

    # ---- presents and the crew's chest. friends.py calls these; act() cannot, so no page can make a fish out of nothing.
    def week_cards(self, now: float) -> int:
        w = self.s["week"]
        return w["n"] if w["k"] == week_key(now) else 0

    def gift_take(self, fish=None, bait=None) -> dict:
        """Take a present out of the game. The caller keeps it until it is delivered, or gives it back."""
        if bait is not None:
            have = self.s["bait"].get(bait, 0) if BAITS.get(bait, {}).get("cost") else 0
            if have < GIFT_BAIT:
                raise GameError(f"A bundle takes {GIFT_BAIT}, and you do not have that many.")
            self.s["bait"][bait] = have - GIFT_BAIT
            if have == GIFT_BAIT and self.s["baitSel"] == bait:
                self.s["baitSel"] = "worm"
            return {"kind": "bait", "bait": bait, "n": GIFT_BAIT}
        for where in ("cooler", "tank"):
            for f in self.s[where]:
                if f["id"] == fish:
                    if not f["seen"]:
                        raise GameError("Flip it first, so you know what you are giving.")
                    self.s[where].remove(f)
                    return {"kind": "fish", "fish": f}
        raise GameError("That fish has already swum off.")

    def gift_back(self, item: dict) -> None:
        """A present that was not delivered. The fish waits in the cooler, exactly as it was."""
        if item["kind"] == "bait":
            self.s["bait"][item["bait"]] = self.s["bait"].get(item["bait"], 0) + item["n"]
        else:
            self.s["cooler"].append(item["fish"])

    def gift_open(self, item: dict, who: str, now: float) -> dict:
        """A present from a friend, already checked. A fish lands face down like any catch, but nobody caught it here."""
        if item["kind"] == "bait":
            self.gift_back(item)
            return {"bait": item["bait"], "n": item["n"]}
        f = dict(item["fish"], id=self._id(), t=int(now), name="", seen=False)
        f["from"] = who
        self.s["cooler"].append(f)
        return {"fish": f["id"]}

    def haul_open(self, now: float) -> dict:
        """The crew's weekly chest: a rare fish or better, bait and coins."""
        f = self._wild(self._species(self.s["loc"], 2.0, floor=2), now, BAITS["shrimp"])
        self._land(f)
        self.s["bait"]["shrimp"] = self.s["bait"].get("shrimp", 0) + 5
        return {"coins": self._pay(150 * len(self.s["locs"]) ** 2), "fish": f["id"], "bait": "shrimp", "n": 5}

    # ---- who sits on the dock
    def _progress(self, c: dict) -> int:
        s = self.s
        return {"streak": lambda: s["streak"]["best"], "dex": lambda: len(s["dex"]),
                "hatched": lambda: s["stats"]["hatched"], "cards": lambda: s["stats"]["cards"],
                "mutants": lambda: len({x for d in s["dex"].values() for x in d.get("x", [])})}[c["stat"]]()

    def a_char(self, p, now):
        """Pick a character, unlocking it first when it is paid for or earned."""
        c = CHARS.get(p["id"])
        if not c:
            raise GameError("Nobody by that name.")
        new = c["id"] not in self.s["chars"]
        if new:
            if "cost" in c:
                self._spend(c["cost"])
            elif self._progress(c) < c["n"]:
                raise GameError(f"{c['how']} first.")
            self.s["chars"].append(c["id"])
        self.s["char"] = c["id"]
        return {"new": new}

    def a_sound(self, p, now):
        self.s["sound"] = bool(p.get("on"))

    # ---- what the UI sees
    def view(self, now: float) -> dict:
        s = self.s

        def show(f):
            # an unrevealed fish gives away nothing but its outline, and a mutant has a strange one
            if not f["seen"]:
                return {"id": f["id"], "seen": False, "sp": f["sp"], "gen": f["gen"], "x": f.get("x"), "lucky": bool(f.get("lucky")),
                        **({"from": f["from"]} if f.get("from") else {})}
            return dict(f, value=value(f), morph=morph_of(f))
        t = s["today"]
        return {
            "coins": s["coins"], "purse": int(s["purse"]), "rate": round(self.income(), 1),
            "fed": max(0, round(s["fedUntil"] - now)), "line": {"p": s["line"]["p"], "need": s["line"]["need"]},
            "boss": s["boss"], "cooler": [show(f) for f in s["cooler"]], "tank": [show(f) for f in s["tank"]],
            "slots": self.slots(), "nests": UP["nest"]["slots"][s["up"]["nest"]],
            "eggs": [{"id": e["id"], "p": e["p"], "need": e["need"], "pa": e["pa"]} for e in s["eggs"]],
            "bait": s["bait"], "baitSel": s["baitSel"], "up": s["up"], "locs": s["locs"], "loc": s["loc"],
            "decor": s["decor"], "hidden": s["hidden"], "dex": s["dex"], "streak": s["streak"]["n"],
            "today": {"cards": t["cards"], "min": int(t["sec"] // 60), "caught": t["caught"], "chest": t["chest"],
                      "goals": [dict(g, now=min(g["n"], self._goal_now(g))) for g in t["goals"]]} if t else None,
            "stats": s["stats"], "pearls": s["pearls"], "shields": s["shields"], "gifts": s["gifts"], "own": s["own"], "wear": s["wear"],
            "market": self.market(), "roll": s["roll"]["n"],
            "tide": {"lv": t.get("tide", 0), "extra": t["cards"] - t["tide0"] if t.get("tide0") is not None else 0,
                     "at": self._levels(t), "usual": self.usual(), "due": t.get("tide0") is not None} if t else None,
            "best": s["streak"]["best"], "away": t["day"] - s["streak"]["day"] if t and s["streak"]["day"] is not None else 0,   # days since the last lantern
            "studied": bool(t and s["streak"]["day"] == t["day"]), "odds": self.odds(), "sound": s["sound"], "char": s["char"],
            "chars": [{"id": c["id"], "have": c["id"] in s["chars"],
                       "now": min(c["n"], self._progress(c)) if "stat" in c else None} for c in CAT["chars"]],
        }


def load(path: str, now: float, cursor: int) -> dict:
    """Read a save, falling back to its backup. A damaged save is set aside, never silently overwritten."""
    for p in (path, path + ".bak"):
        try:
            with open(p, encoding="utf-8") as f:
                data = json.load(f)
            if isinstance(data, dict) and data.get("v"):
                base = new_state(now, cursor)
                base.update(data)
                return base
        except FileNotFoundError:
            continue
        except (OSError, ValueError):
            try:
                os.replace(p, f"{p}.damaged-{int(time.time())}")
            except OSError:
                pass
    return new_state(now, cursor)


def save(path: str, state: dict, sure: bool = False) -> None:
    """`sure` waits for the disk and writes the backup too, so no crash can bring back a fish that was given away."""
    os.makedirs(os.path.dirname(path), exist_ok=True)
    tmp = path + ".tmp"
    for _ in range(2 if sure else 1):
        with open(tmp, "w", encoding="utf-8") as f:
            json.dump(state, f, separators=(",", ":"))
            if sure:
                f.flush()
                os.fsync(f.fileno())
        if os.path.exists(path):
            os.replace(path, path + ".bak")
        os.replace(tmp, path)
