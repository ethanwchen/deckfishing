"""Friends: the client side. Standard library only and no Anki imports; __init__.py gives it a host to live in.

Nothing here talks to the network before the player joins, and nothing waits for it. Every change to the game happens on
the main thread. A present is written to the save before the server hears of it and leaves the save only when the server
has said how it ended, so a crash at any point loses nothing and copies nothing. docs/FRIENDS.md has the whole story.
"""
from __future__ import annotations

import hashlib
import json
import re
import secrets
import ssl
import time
import unicodedata
import urllib.error
import urllib.request
from collections import deque

try:
    from . import engine
except ImportError:   # tests and tools import this file on its own
    import engine
GameError = engine.GameError

TIMEOUT = 8
MAX_ANSWER = 400_000
MAX_DECOR = 40                # as many as the server takes
SOON, IDLE = 300, 1800        # seconds between automatic refreshes: with news to send, and without
ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ"
HEX = re.compile(r"[0-9a-f]{32}")
ID = re.compile(r"[a-z][a-z0-9_-]{0,23}")
WEEK = re.compile(r"\d{4}-W\d\d")
NOTES = {
    "luck": "Good luck this week.", "exam": "For after the exam.", "proud": "You earned this one.", "spare": "I had two of these.",
    "rest": "Take a break after this.", "thanks": "Thanks for studying with me.", "thought": "Saw this and thought of you.", "back": "Glad you are back.",
}
SAY = {
    "net": "The friends server cannot be reached. Try again later.", "later": "No connection right now. This will finish by itself later.",
    "slow": "That was a lot at once. Try again in a minute.", "busy": "The friends server is busy. Try again later.",
    "closed": "No new players today. Try again tomorrow.", "lost": "The friends server does not know you any more. Join again to go on.",
    "bad": "The friends server did not understand that. Is Deckfishing up to date?", "code": "That code has a typo.", "self": "That is your own code.",
    "full": "That friend list is full.", "asks": "You have too many open requests. Cancel one first.", "blocked": "You blocked that player. Unblock them first.",
    "gone": "That is not there any more.", "friend": "You two are not friends any more.", "daily": "One gift a day for each friend.",
    "waiting": "They have five gifts of yours to open first.", "refused": "That gift could not be sent.",
    "disk": "The game could not be saved, so nothing was sent.", "update": "Update Deckfishing to open this one.",
}


class Refused(Exception):
    """The server understood and said no."""


class Offline(Exception):
    """No clear answer. The request may or may not have arrived."""


class Unknown(Exception):
    """The server does not know this token."""


# ---- the wire (runs on a background thread and touches nothing but its arguments)
def server_url(raw) -> str:
    """https only, except for a server on this computer. Anything else means friends are switched off."""
    s = str(raw or "").strip().rstrip("/")
    return s if re.fullmatch(r"https://[A-Za-z0-9.-]+(:\d+)?(/[\w./-]*)?|http://(127\.0\.0\.1|localhost)(:\d+)?", s) else ""


class _Stay(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *a, **k):   # a redirect would carry the token to another server
        return None


def _context() -> ssl.SSLContext:
    ctx = ssl.create_default_context()
    try:   # Anki ships certifi; some builds of Python find no certificates of their own
        import certifi
        ctx.load_verify_locations(certifi.where())
    except Exception:
        pass
    return ctx


_opener = None


def call(base: str, path: str, body: dict, token: str) -> dict:
    global _opener
    if _opener is None:
        _opener = urllib.request.build_opener(_Stay, urllib.request.HTTPSHandler(context=_context()))
    req = urllib.request.Request(f"{base}/v1/{path}", json.dumps(body, ensure_ascii=False, separators=(",", ":")).encode("utf-8"), {
        "Content-Type": "application/json", "Authorization": f"Bearer {token}", "User-Agent": "Deckfishing"})
    try:
        with _opener.open(req, timeout=TIMEOUT) as r:
            status, raw = r.status, r.read(MAX_ANSWER + 1)
    except urllib.error.HTTPError as e:
        try:
            status, raw = e.code, e.read(MAX_ANSWER + 1)
        except Exception:
            raise Offline("net") from None
    except Exception:
        raise Offline("net") from None
    try:   # a login page on hotel wifi also answers, but not like this
        data = json.loads(raw) if len(raw) <= MAX_ANSWER else None
    except ValueError:
        data = None
    if not isinstance(data, dict):
        raise Offline("net")
    if status in (200, 201):
        return data
    err = data.get("error")
    if status == 401 and err == "who":
        raise Unknown("lost")
    if status in (400, 404, 409, 413) and isinstance(err, str):
        raise Refused(err if err in SAY else "bad")
    raise Offline(err if err in ("slow", "busy", "closed") else "net")


# ---- checking what arrives
def clean_name(v) -> str:
    """The same rule as the server's: nothing invisible, nothing that could be markup, at most 18 characters."""
    s = unicodedata.normalize("NFC", v[:200]) if isinstance(v, str) else ""
    s = re.sub(r"\s+", " ", s.replace("'", "\u2019"))
    s = "".join(c for c in s if unicodedata.category(c)[0] != "C" and c not in '<>&"`\\')
    return s.strip()[:18].strip()


def good_code(v) -> str | None:
    s = re.sub(r"[\s-]", "", v).upper() if isinstance(v, str) else ""
    if len(s) != 8 or any(c not in ALPHABET for c in s):
        return None
    return s if ALPHABET[sum((i + 1) * ALPHABET.index(c) for i, c in enumerate(s[:7])) % 31] == s[7] else None


def num(v, hi: int) -> int:
    return min(hi, max(0, v)) if type(v) is int else 0


def rows(v, most: int) -> list[dict]:
    return [x for x in v if isinstance(x, dict)][:most] if isinstance(v, list) else []


def is_id(v, pattern=ID) -> bool:
    return isinstance(v, str) and bool(pattern.fullmatch(v))


def worn(r: dict) -> dict:
    """Hat and bobber; one from a newer version is simply not there."""
    return {k: r[k] if is_id(r.get(k)) and r[k] in engine.STYLE[k] else "" for k in ("hat", "bob")}


def person(r: dict) -> dict:
    return {"name": clean_name(r.get("name")) or "Someone", "char": r["char"] if is_id(r.get("char")) and r["char"] in engine.CHARS else "otter", **worn(r),
            "rod": num(r.get("rod"), len(engine.UP["rod"]["costs"])), "streak": num(r.get("streak"), 99999),
            "species": num(r.get("species"), len(engine.FISH)), "mutants": num(r.get("mutants"), len(engine.MUTANTS))}


def check_lagoon(raw) -> dict:
    """A friend's lagoon, ready to draw. Fish this version does not know are left out and counted."""
    raw = raw if isinstance(raw, dict) else {}
    fish, new = [], 0
    for r in rows(raw.get("fish"), engine.UP["tank"]["slots"][-1]):
        try:
            f = engine.check_fish(r)
        except ValueError:
            new += 1
            continue
        fish.append(dict(f, id=len(fish) + 1, name=clean_name(r.get("name")), seen=True, morph=engine.morph_of(f)))
    decor = raw.get("decor") if isinstance(raw.get("decor"), list) else []
    return {"fish": fish, "unknown": new, "decor": [d for d in engine.DECOR if d in decor],
            "water": raw["water"] if is_id(raw.get("water")) and raw["water"] in engine.LOCS else "pond"}


def look(f: dict) -> dict:
    return {"sp": f["sp"], "q": f["q"], "size": f["size"], "hue": f["hue"], "m": f["m"], "f": f["f"], "x": f.get("x")}


class Friends:
    """`host` has: server(), game() (the open engine.Game or None), save(sure), state() for the page, push(message),
    log(text), and run(work, done), which calls work() on another thread and then done(result, error) on this one."""

    def __init__(self, host, call=call, clock=time.monotonic) -> None:
        self.host, self.call, self.clock = host, call, clock
        self.round = 0
        self.reset()

    def reset(self) -> None:
        """A profile opened or closed. Answers still on their way are dropped; the save knows how to go on."""
        self.round += 1
        self.jobs: deque = deque()
        self.busy = self.leaving = self.fresh = self.offline = False
        self.last, self.next, self.fails, self.sent = -1e9, -1e9, 0, None
        self.news: list[dict] = []

    # ---- where things are
    @property
    def rec(self) -> dict:
        g = self.host.game()
        return (g.s.get("friends") if g else None) or {}

    def on(self) -> bool:
        return bool(server_url(self.host.server()))

    def joined(self) -> bool:
        return bool(self.rec.get("code")) and not self.rec.get("lost")

    def _now(self) -> float:
        return time.time()

    # ---- one job at a time. A job is a generator that yields (path, body) and is sent the answer.
    def _run(self, a: str, job, quiet: bool = False) -> dict:
        self.jobs.append((a, job, quiet, self.rec.get("token")))
        if not self.busy:
            self._next()
        return {"wait": True}

    def _next(self) -> None:
        if self.jobs:
            self.busy = True
            self._step(self.jobs.popleft(), None, None)

    def _step(self, job, res, err) -> None:
        a, gen, quiet, token = job
        msg = {"a": a, "ok": True, "res": {}}
        try:
            path, body = gen.throw(err) if err else gen.send(res)
        except StopIteration as e:
            msg["res"], self.offline = e.value or {}, False
        except (Refused, Offline) as e:
            self.offline = isinstance(e, Offline) and str(e) in ("net", "busy")
            text = "later" if self.offline and a in ("fr_gift", "fr_claim") else str(e)
            msg = {"a": a, "ok": False, "err": str(e), "msg": SAY.get(text, SAY["busy"])}
        except Unknown:
            self._lost()
            msg = {"a": a, "ok": False, "err": "lost", "msg": SAY["lost"]}
        except Exception as e:   # never the text of the error: it could hold something private
            self.host.log(f"friends: {a} failed with {type(e).__name__}")
            msg = {"a": a, "ok": False, "err": "busy", "msg": "Something went wrong. Your fish are safe."}
        else:
            base, here = server_url(self.host.server()), self.round

            def done(res, err):
                if self.round == here:
                    self._step(job, res, err)
            self.host.run(lambda: self.call(base, path, body, token), done)
            return
        self.busy = False
        news, self.news = self.news, []
        self.host.push(dict(msg, news=news, quiet=quiet, state=self.host.state()))
        self._next()

    def _sure(self) -> None:
        self.host.save(True)

    # ---- from the page
    def act(self, a: str, p: dict) -> dict:
        fn = getattr(self, a, None) if a.startswith("fr_") else None
        if not fn:
            raise GameError("Unknown action.")
        if not self.on():
            raise GameError("Friends are switched off.")
        if a == "fr_leave" and self.rec.get("lost"):   # nothing is left there, so only the notice goes
            del self.host.game().s["friends"]
            return {}
        if a != "fr_join" and not self.joined():
            raise GameError(SAY["lost"] if self.rec.get("lost") else "Join first.")
        if self.leaving:
            raise GameError("You are leaving. One moment.")
        return fn(p) or {}

    def fr_join(self, p):
        name, s = clean_name(p.get("name")), self.host.game().s
        if self.joined():
            raise GameError("You have joined already.")
        if not name:
            raise GameError("Pick a name first.")
        if self.busy or self.jobs:
            raise GameError("One moment.")
        # The token is made here and saved first, so a join whose answer got lost can simply be asked again.
        token = self.rec.get("token") or secrets.token_hex(32)
        s["friends"] = {"token": token, "code": None, "name": name, "out": {}, "claims": {}, "got": [], "ack": [], "names": {}, "lag": "", "seen": {}}
        self._save_or_say()
        return self._run("fr_join", self._join())

    def _join(self):
        rec = self.rec
        try:
            code = good_code((yield "join", {"name": rec["name"]}).get("code"))
        except Refused:
            self.host.game().s.pop("friends", None)
            raise
        if not code:
            raise Offline("busy")
        rec["code"] = code
        self._sure()
        return (yield from self._sync())

    def fr_name(self, p):
        name = clean_name(p.get("name"))
        if not name:
            raise GameError("Pick a name first.")
        self.rec["name"] = name
        return self._run("fr_name", self._sync())

    def fr_sync(self, p):
        if self.busy or self.clock() - self.last < 15:
            return {"wait": False}
        return self._run("fr_sync", self._sync())

    def _code(self, p, key="code") -> str:
        code = good_code(p.get(key))
        if not code:
            raise GameError(SAY["code"])
        return code

    def fr_add(self, p):
        code = self._code(p)
        if code == self.rec["code"]:
            raise GameError(SAY["self"])
        return self._run("fr_add", self._friend("request", code))

    def fr_accept(self, p):
        return self._run("fr_accept", self._friend("accept", self._code(p)))

    def fr_decline(self, p):
        return self._run("fr_decline", self._friend("decline", self._code(p)))

    def fr_cancel(self, p):
        return self._run("fr_cancel", self._friend("cancel", self._code(p)))

    def fr_remove(self, p):
        return self._run("fr_remove", self._friend("remove", self._code(p)))

    def fr_unblock(self, p):
        return self._run("fr_unblock", self._friend("unblock", self._code(p)))

    def fr_block(self, p):
        code, seen = self._code(p), self.rec["seen"]
        for r in seen.get("friends", []) + seen.get("asks", []):   # the server will not tell us this name again
            if r["code"] == code:
                self.rec["names"][code] = r["name"]
        return self._run("fr_block", self._friend("block", code))

    def _friend(self, op: str, code: str):
        r = yield "friend", {"do": op, "code": code}
        self._take(r)
        return {"state": r.get("state") if r.get("state") in ("friend", "out", "in", "block") else None}

    def fr_visit(self, p):
        return self._run("fr_visit", self._visit(self._code(p)))

    def _visit(self, code: str):
        r = yield "visit", {"code": code}
        return dict(person(r), code=code, lagoon=check_lagoon(r["lagoon"]) if isinstance(r.get("lagoon"), dict) else None)

    # ---- refreshing
    def opened(self) -> None:
        self.fresh = True

    def touch(self) -> None:
        """Called whenever the lagoon asks for news. Decides whether it is time to ask the server too."""
        now = self.clock()
        if self.busy or self.jobs or not self.on() or not self.joined() or now < self.next:
            return
        if self.fresh or now - self.last >= IDLE or self._sig() != self.sent or self._undone():
            self.fresh = False
            self._run("fr_sync", self._sync(), quiet=True)

    def _undone(self) -> bool:
        return bool(self.rec["claims"]) or any(o["state"] == "new" for o in self.rec["out"].values())

    def _lagoon(self) -> tuple[dict, str]:
        s = self.host.game().s
        d = {"fish": [dict(look(f), name=clean_name(f.get("name"))) for f in s["tank"]],
             "decor": [d for d in s["decor"] if d not in s["hidden"]][:MAX_DECOR], "water": s["loc"]}
        return d, hashlib.sha256(json.dumps(d, sort_keys=True).encode()).hexdigest()[:16]

    def _sig(self):
        g = self.host.game()
        return g.week_cards(self._now()), self._lagoon()[1], self.rec.get("name"), g.s["char"], g.s["up"]["rod"], worn(g.s["wear"])

    def _sync(self):
        g, rec, now = self.host.game(), self.rec, self._now()
        s, (lagoon, mark), self.last = g.s, self._lagoon(), self.clock()
        ack = rec["ack"][:50]
        if ack:
            try:   # the server forgets a present once we say it is safe, so it has to be
                self._sure()
            except Exception:
                ack = []
        body = {"name": rec["name"], "char": s["char"], **worn(s["wear"]), "rod": s["up"]["rod"], "streak": s["streak"]["n"], "species": len(s["dex"]),
                "mutants": len({x for d in s["dex"].values() for x in d.get("x", [])}), "week": engine.week_key(now),
                "cards": min(50000, g.week_cards(now)), "ack": ack}
        if mark != rec["lag"]:
            body["lagoon"] = lagoon
        sig = self._sig()
        try:
            r = yield "sync", body
        except (Offline, Refused):
            self.fails += 1
            self.next = self.clock() + min(3600, SOON * 2 ** (self.fails - 1))
            raise
        self.fails, self.next, self.sent = 0, self.clock() + SOON, sig
        rec["ack"] = [i for i in rec["ack"] if i not in ack]
        if r.get("kept") is True:
            rec["lag"] = mark
        self._take(r)
        # Whatever a crash or a bad connection left half done
        for gid in list(rec["claims"]):
            try:
                self.news.append(dict((yield from self._claim(gid)), k="opened"))
            except Refused:
                pass
        for gid in [i for i, o in rec["out"].items() if o["state"] == "new"]:
            try:
                yield from self._send(gid)
            except Refused:
                pass
        return {}

    def _take(self, r: dict) -> None:
        """Keep the server's lists, checked, for the page and for days without a connection."""
        rec, old = self.rec, self.rec["seen"]
        friends = [dict(person(f), code=f["code"], cards=num(f.get("cards"), 50000), ago=num(f.get("ago"), 9999), gift=f.get("gift") is True)
                   for f in rows(r.get("friends"), 50) if good_code(f.get("code"))]
        asks = [{"code": a["code"], "name": person(a)["name"], "char": person(a)["char"], **worn(a)} for a in rows(r.get("asks"), 50) if good_code(a.get("code"))]
        gifts = []
        for g in rows(r.get("gifts"), 40):
            if not is_id(g.get("id"), HEX) or g["id"] in rec["got"]:
                continue
            try:
                engine.check_present(g.get("kind"), g.get("item"))
                ok = True
            except ValueError:   # from a newer version: it stays on the server until this one can hold it
                ok = False
            gifts.append({"id": g["id"], "from": good_code(g.get("from")) or "", "who": clean_name(g.get("name")) or "Someone",
                          "note": g["note"] if is_id(g.get("note")) else "", "kind": "bait" if g.get("kind") == "bait" else "fish", "ok": ok})
        h = r.get("haul") if isinstance(r.get("haul"), dict) else {}
        weeks = [{"week": w["week"], "sum": num(w.get("sum"), 10**7), "mine": num(w.get("mine"), 50000)} for w in rows(h.get("weeks"), 2) if is_id(w.get("week"), WEEK)]
        codes = lambda k: [c for c in (r.get(k) if isinstance(r.get(k), list) else [])[:200] if good_code(c)]
        rec["seen"] = {"t": int(self._now()), "friends": friends, "asks": asks, "sent": codes("sent"), "blocked": codes("blocked"), "gifts": gifts,
                       "haul": {"goal": min(10**6, max(100, num(h.get("goal"), 10**6))), "crew": num(h.get("crew"), 51), "weeks": weeks}}
        rec["names"] = {c: n for c, n in rec["names"].items() if c in rec["seen"]["blocked"]}
        for key, k in (("asks", "ask"), ("gifts", "gift")):
            uid = lambda x: x.get("id") or x["code"]
            known = {uid(x) for x in old.get(key, [])}
            self.news += [{"k": k, "who": x.get("who") or x["name"]} for x in rec["seen"][key] if uid(x) not in known]
        for d in rows(r.get("done"), 400):
            if is_id(d.get("id"), HEX) and d.get("state") in ("claimed", "returned"):
                self._settle(d["id"], d["state"])
        for i, o in list(rec["out"].items()):   # settled long ago, and the server has forgotten it
            if o["state"] == "sent" and self._now() - o["t"] > 200 * 86400:
                del rec["out"][i]
        self.host.save(False)

    # ---- presents, sending
    def fr_gift(self, p):
        g, rec, to = self.host.game(), self.rec, self._code(p, "to")
        pal = next((f for f in rec["seen"].get("friends", []) if f["code"] == to), None)
        if not pal:
            raise GameError(SAY["friend"])
        if not pal["gift"] or any(o["to"] == to and o["state"] == "new" for o in rec["out"].values()):
            raise GameError(SAY["daily"])
        note = p.get("note") if p.get("note") in NOTES else "luck"
        item, gid = g.gift_take(p.get("fish"), p.get("bait")), secrets.token_hex(16)
        rec["out"][gid] = {"to": to, "who": pal["name"], "note": note, "t": int(self._now()), "state": "new", "item": item}
        try:
            self._sure()
        except Exception:
            del rec["out"][gid]
            g.gift_back(item)
            raise GameError(SAY["disk"]) from None
        pal["gift"] = False
        return dict(self._run("fr_gift", self._send(gid)), id=gid)

    def _send(self, gid: str):
        o = self.rec["out"].get(gid)
        if not o or o["state"] != "new":
            return {}
        item = o["item"]
        what = dict(look(item["fish"]), gen=item["fish"].get("gen", 0)) if item["kind"] == "fish" else {"bait": item["bait"], "n": item["n"]}
        try:
            r = yield "gift", {"id": gid, "to": o["to"], "note": o["note"], "kind": item["kind"], "item": what}
        except Refused as e:
            if str(e) not in ("friend", "daily", "waiting"):   # those the server has written down; for the rest make it do so
                yield from self._recall([gid])
            else:
                self._settle(gid, "refused")
            raise
        self._settle(gid, r.get("state"))
        return {"id": gid, "who": o["who"]}

    def _settle(self, gid: str, state) -> None:
        """The server has decided. Only now does a present leave the save, for good or back into the cooler."""
        rec, o = self.rec, self.rec["out"].get(gid)
        if state == "sent" and o:
            o["state"] = "sent"
            self.host.save(False)
            return
        if state not in ("claimed", "returned", "refused"):
            return
        if o:
            del rec["out"][gid]
            if state != "claimed":
                self.host.game().gift_back(o["item"])
            self.news.append({"k": "claimed" if state == "claimed" else "back", "who": o["who"]})
        if state != "refused" and gid not in rec["ack"]:
            rec["ack"].append(gid)
        if o:
            self._sure()

    def fr_recall(self, p):
        if p.get("id") not in self.rec["out"]:
            raise GameError(SAY["gone"])
        return self._run("fr_recall", self._recall([p["id"]]))

    def _recall(self, ids: list[str]):
        r = yield "recall", {"ids": ids}
        states = r.get("states") if isinstance(r.get("states"), dict) else {}
        for gid in ids:
            self._settle(gid, states.get(gid))
        return {"state": states.get(ids[0])}

    # ---- presents, opening
    def fr_claim(self, p):
        rec = self.rec
        g = next((g for g in rec["seen"].get("gifts", []) if g["id"] == p.get("id")), None)
        if not g:
            raise GameError(SAY["gone"])
        if not g["ok"]:
            raise GameError(SAY["update"])
        # The key is saved first: only a request with the same key can ask for this present again.
        rec["claims"].setdefault(g["id"], secrets.token_hex(16))
        self._save_or_say()
        return self._run("fr_claim", self._claim(g["id"]))

    def _claim(self, gid: str):
        rec = self.rec
        if gid not in rec["claims"]:
            return {}
        try:
            r = yield "claim", {"id": gid, "key": rec["claims"][gid]}
        except Refused:
            self._opened(gid)
            raise
        try:
            item = engine.check_present(r.get("kind"), r.get("item"))
        except ValueError:
            raise Refused("update") from None
        who = clean_name(r.get("name")) or "Someone"
        res = {} if gid in rec["got"] else self.host.game().gift_open(item, who, self._now())
        rec["got"] = (rec["got"] + [gid])[-300:]
        rec["ack"].append(gid)
        self._opened(gid)
        self._sure()
        return dict(res, who=who, note=r["note"] if is_id(r.get("note")) else "", kind=item["kind"])

    def _opened(self, gid: str) -> None:
        rec = self.rec
        rec["claims"].pop(gid, None)
        rec["seen"]["gifts"] = [g for g in rec["seen"].get("gifts", []) if g["id"] != gid]

    def _save_or_say(self) -> None:
        try:
            self._sure()
        except Exception:
            raise GameError(SAY["disk"]) from None

    # ---- the crew's weekly chest
    def _weeks(self) -> list[dict]:
        """This week and the last, with the cards studied since the last refresh already added."""
        now, h = self._now(), self.rec["seen"].get("haul") or {}
        mine, key, done, out = self.host.game().week_cards(now), engine.week_key(now), self.host.game().s.get("haul", ""), []
        for w in h.get("weeks", []):
            live = mine if w["week"] == key else w["mine"]
            total = max(0, w["sum"] - w["mine"]) + live
            out.append({"week": w["week"], "sum": total, "mine": live, "opened": w["week"] <= done,
                        "ready": done < w["week"] <= key and h["crew"] > 1 and total >= h["goal"] and live >= engine.HAUL_MINE})
        return out

    def fr_haul(self, p):
        ready = sorted(w["week"] for w in self._weeks() if w["ready"])
        if not ready:
            raise GameError("Not yet. The crew's chest fills up as all of you study.")
        self.host.game().s["haul"] = ready[0]
        return self.host.game().haul_open(self._now())

    # ---- leaving
    def fr_leave(self, p):
        self.leaving = True
        return self._run("fr_leave", self._leave())

    def _leave(self):
        """First bring home what is on its way, then delete everything there, then here."""
        rec = self.rec
        try:
            for at in range(0, len(rec["out"]), 50):
                yield from self._recall(list(rec["out"])[:50])
            if rec["out"]:
                raise Offline("busy")
            for gid in list(rec["claims"]):
                try:
                    yield from self._claim(gid)
                except Refused:
                    pass
            yield "leave", {}
        except Unknown:   # an earlier try got through and only its answer was lost
            for o in rec["out"].values():
                if o["state"] == "new":
                    self.host.game().gift_back(o["item"])
        finally:
            self.leaving = False
        self.host.game().s.pop("friends", None)
        self._sure()
        return {}

    def _lost(self) -> None:
        """Half a year away, or a new server. Presents that surely never left come back; the others were given."""
        g, rec = self.host.game(), self.rec
        for o in rec.get("out", {}).values():
            if o["state"] == "new":
                g.gift_back(o["item"])
        g.s["friends"] = {"lost": True, "code": rec.get("code"), "name": rec.get("name", "")}
        self.host.save(False)

    # ---- what the page sees. Never the token.
    def view(self) -> dict:
        if not self.on() or not self.host.game():
            return {}
        rec, out = self.rec, {"friendsOn": True}
        if rec.get("lost"):
            return dict(out, friends={"lost": True, "name": rec["name"]})
        if not rec.get("code"):
            return out
        seen, now = rec["seen"], self._now()
        h, weeks, me = seen.get("haul") or {}, self._weeks(), {"code": rec["code"], "name": rec["name"], "me": True, "cards": self.host.game().week_cards(now)}
        pals = seen.get("friends", [])
        out["friends"] = {
            "code": rec["code"], "name": rec["name"], "offline": self.offline, "synced": seen.get("t", 0), "list": pals, "asks": seen.get("asks", []),
            "sent": seen.get("sent", []), "blocked": [{"code": c, "name": rec["names"].get(c, "")} for c in seen.get("blocked", [])],
            "gifts": [dict(g, opening=g["id"] in rec["claims"]) for g in seen.get("gifts", [])],
            "out": [{"id": i, "to": o["to"], "who": o["who"], "note": o["note"], "state": o["state"], "item": o["item"]} for i, o in rec["out"].items()],
            "week": sorted([me] + [{"code": f["code"], "name": f["name"], "me": False, "cards": f["cards"]} for f in pals], key=lambda r: -r["cards"]),
            "haul": {"goal": h.get("goal", 0), "need": engine.HAUL_MINE, "crew": h.get("crew", 1), "weeks": weeks, "ready": any(w["ready"] for w in weeks)},
            "notes": NOTES, "bundle": engine.GIFT_BAIT,
        }
        return out
