"""The friends client without Anki and without a network. tests/friends_e2e.py plays it against the real server."""
import copy, http.server, json, os, random, socket, sys, tempfile, threading, time, unittest
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
sys.path[:0] = [os.path.join(ROOT, "addon"), os.path.join(ROOT, "tools")]
import engine as E, friends as F
from fake_friends import Fake

TMP = tempfile.TemporaryDirectory(prefix="deckfishing-test-")
class Host:
    """Stands in for Anki. Requests wait in `todo` until go(), so a test decides what happens while one is under way."""
    def __init__(self, call=None, url="https://friends.test", path=None):
        self.dir = path or tempfile.mkdtemp(dir=TMP.name); self.path = os.path.join(self.dir, "save.json"); self.url, self.todo, self.pushed, self.logs, self.broken = url, [], [], [], False
        self.t = 1000.0; self.saves = []; self.fake = Fake(); self.start(call or self.fake.call)
    def start(self, call=None):   # Anki opens: everything not on the disk is gone
        self.g = E.Game(E.load(self.path, time.time(), 0), random.Random(3)); self.g.roll_day(1); self.todo = []
        self.f = F.Friends(self, call or self.f.call, clock=lambda: self.t)
    def server(self): return self.url
    def game(self): return self.g
    def save(self, sure=False):
        if self.broken: raise OSError("disk full")
        self.saves.append(sure); E.save(self.path, self.g.s, sure)
    def state(self): return dict(self.g.view(time.time()), **self.f.view())
    def push(self, m): json.dumps(m); self.pushed.append(m)
    def log(self, t): self.logs.append(t)
    def run(self, work, done): self.todo.append((work, done))
    def go(self):
        while self.todo:
            work, done = self.todo.pop(0)
            try: r, e = work(), None
            except Exception as x: r, e = None, x
            done(r, e)
        return self.pushed[-1] if self.pushed else None
    def act(self, a, **p): self.f.act("fr_" + a, p); return self.go()
    def fish(self, sp="koi", where="tank", **kw):
        f = self.g._wild(sp, time.time()); f.update(dict({"seen": True}, **kw)); self.g.s[where].append(f); return f
    def rec(self): return self.g.s["friends"]
def joined(**kw): h = Host(**kw); assert h.act("join", name="Me")["ok"]; return h
def ids(h): return sorted(f["id"] for w in ("cooler", "tank") for f in h.g.s[w])

class Off(unittest.TestCase):
    def test_nothing_is_sent_or_shown_before_joining(self):
        h = Host(); h.f.opened(); h.f.touch(); self.assertEqual((h.todo, h.f.view()), ([], {"friendsOn": True})); self.assertNotIn("friends", h.g.s)
        for a in ("sync", "add", "gift", "leave"):
            with self.assertRaises(E.GameError): h.act(a)
    def test_no_server_hides_everything(self):
        for url in ("", None, "http://evil.example", "ftp://x", "https://a b", "https://x.dev/?q", "javascript:1"):
            h = Host(url=url); self.assertEqual(h.f.view(), {}, url)
            with self.assertRaises(E.GameError): h.act("join", name="Me")
        for url in ("https://friends.example.dev/", "http://127.0.0.1:8790"): self.assertTrue(F.server_url(url))
    def test_page_cannot_reach_anything_else(self):
        h = joined()
        for a in ("reset", "_lost", "view", "call", "fr_nope"):
            with self.assertRaises(E.GameError): h.f.act(a, {})
        for a in ("gift_take", "gift_open", "haul_open"):
            with self.assertRaises(E.GameError): h.g.act(a, {}, time.time(), 1)

class Joining(unittest.TestCase):
    def test_join_shows_friends_and_never_the_token(self):
        h = joined(); v = h.state(); self.assertEqual((v["friends"]["code"], len(v["friends"]["list"]), v["friends"]["name"]), (Fake.ME, 4, "Me"))
        self.assertEqual(len(h.rec()["token"]), 64); self.assertNotIn(h.rec()["token"], json.dumps([v, h.pushed, h.logs]))
        self.assertEqual({n["k"] for n in h.pushed[-1]["news"]}, {"ask", "gift"})
    def test_lost_answer_repeats_with_the_same_token(self):
        h = Host(); tokens = []
        def lossy(b, p, body, t):
            tokens.append(t); r = h.fake.call(b, p, body, t)
            if len(tokens) == 1: raise F.Offline("net")
            return r
        h.f.call = lossy; self.assertFalse(h.act("join", name="Me")["ok"]); self.assertNotIn("friends", h.f.view()); h.start(); h.f.touch(); self.assertEqual(h.todo, [])
        self.assertTrue(h.act("join", name="Me")["ok"]); self.assertEqual(tokens[0], tokens[1])
    def test_names(self):
        for a, b in [("  <b>Bo</b> ", "bBo/b"), ("O'Neil", "O\u2019Neil"), ("a\u202eb\u0000c", "abc"), ("x" * 40, "x" * 18), (None, ""), ("\u200b", "")]: self.assertEqual(F.clean_name(a), b)
        with self.assertRaises(E.GameError): Host().act("join", name="<>")
    def test_code_check(self):
        self.assertEqual(F.good_code(f" {Fake.JUNE[:4].lower()}-{Fake.JUNE[4:]} "), Fake.JUNE)
        for bad in (Fake.JUNE[:-1], Fake.JUNE[1:] + Fake.JUNE[0], "O" * 8, None, 5): self.assertIsNone(F.good_code(bad))
    def test_unknown_token_stops_and_offers_a_new_start(self):
        h = joined(); a = h.fish(); h.fake.mode = "offline"; h.act("gift", to=Fake.JUNE, fish=a["id"]); h.fake.mode = "lost"; h.act("name", name="You")
        self.assertEqual(h.pushed[-1]["err"], "lost"); self.assertEqual(h.f.view()["friends"], {"lost": True, "name": "You"}); self.assertIn(a, h.g.s["cooler"]); self.assertNotIn("token", h.rec())
        h.t += 1e6; h.f.touch(); self.assertEqual(h.todo, []); self.assertTrue(h.act("join", name="Me")["ok"]); self.assertEqual(len(h.state()["friends"]["list"]), 4)
        h.fake.mode = "lost"; h.act("name", name="You"); h.act("leave"); self.assertNotIn("friends", h.f.view())

class Quiet(unittest.TestCase):
    def test_refreshes_rarely(self):
        h = joined(); n = len(h.fake.log)
        def poll(s, step=60):
            for _ in range(int(s / step)): h.t += step; h.f.touch(); h.go()
            return len(h.fake.log) - n
        self.assertEqual(poll(240), 0); h.f.opened(); self.assertEqual(poll(120), 1); self.assertEqual(poll(1500), 1); self.assertEqual(poll(3600), 3)
        h.g.credit_review(5, 5, 8000, time.time(), 1); self.assertEqual(poll(60), 4)
    def test_backs_off_when_offline_and_says_nothing(self):
        h = joined(); h.fake.mode = "offline"; n = len(h.fake.log); h.f.opened()
        for _ in range(24 * 60): h.t += 60; h.f.touch(); h.go()
        self.assertLess(len(h.fake.log) - n, 30); self.assertTrue(all(m["quiet"] for m in h.pushed if not m["ok"])); self.assertTrue(h.state()["friends"]["offline"]); self.assertEqual(len(h.state()["friends"]["list"]), 4)
    def test_lagoon_is_sent_only_when_it_changed(self):
        h = joined(); self.assertIn("lagoon", h.fake.log[-1][1]); h.t += 400; h.act("sync"); self.assertNotIn("lagoon", h.fake.log[-1][1])
        h.fish(name="<Bob>"); h.t += 400; h.act("sync"); self.assertEqual(h.fake.log[-1][1]["lagoon"]["fish"][-1]["name"], "Bob")
        self.assertEqual(set(h.fake.log[-1][1]), {"name", "char", "hat", "bob", "rod", "streak", "species", "mutants", "week", "cards", "ack", "lagoon"})
        self.assertEqual(set(h.fake.log[-1][1]["lagoon"]["fish"][0]), {"sp", "q", "size", "hue", "m", "f", "x", "name"})
    def test_answers_for_a_closed_profile_are_dropped(self):
        h = joined(); a = h.fish(); h.f.act("fr_gift", {"to": Fake.JUNE, "fish": a["id"]}); late = h.todo.pop(); other = E.Game(E.new_state(time.time(), 0)); h.g = other; h.f.reset(); n = len(h.pushed)
        late[1](late[0](), None); self.assertEqual(len(h.pushed), n); self.assertNotIn("friends", other.s); h.start(); self.assertTrue(h.act("sync")["ok"]); self.assertEqual(len(h.fake.states), 1); self.assertNotIn(a["id"], ids(h))

class Gifts(unittest.TestCase):
    def test_fish_leaves_at_once_and_is_done_when_opened(self):
        h = joined(); a = h.fish(name="Bob"); before = ids(h); h.f.act("fr_gift", {"to": Fake.JUNE, "fish": a["id"], "note": "exam"})
        self.assertNotIn(a["id"], ids(h)); on_disk = E.load(h.path, 0, 0); self.assertEqual([o["state"] for o in on_disk["friends"]["out"].values()], ["new"]); self.assertNotIn(a["id"], [f["id"] for f in on_disk["tank"]])
        self.assertEqual(E.load(h.path + ".bak", 0, 0)["friends"]["out"], on_disk["friends"]["out"])   # the backup agrees
        self.assertTrue(h.go()["ok"]); sent = h.fake.log[-1][1]; self.assertEqual((sent["note"], set(sent["item"])), ("exam", {"sp", "q", "size", "hue", "m", "f", "x", "gen"}))
        with self.assertRaises(E.GameError): h.act("gift", to=Fake.JUNE, fish=h.fish()["id"])
        h.t += 400; h.act("sync"); h.t += 400; m = h.act("sync"); self.assertIn({"k": "claimed", "who": "June"}, m["news"]); self.assertEqual(h.state()["friends"]["out"], []); self.assertEqual(len(before), len(ids(h)))
        h.t += 400; h.act("sync"); self.assertEqual((h.rec()["ack"], h.fake.states), ([], {}))
    def test_refused_gift_comes_back(self):
        for err in ("daily", "friend", "bad"):
            h = joined(); a = h.fish(); real = h.fake.call
            def no(b, p, body, t, err=err):
                if p == "gift": raise F.Refused(err)
                return real(b, p, body, t)
            h.f.call = no; self.assertFalse(h.act("gift", to=Fake.JUNE, fish=a["id"])["ok"]); self.assertIn(a, h.g.s["cooler"]); self.assertEqual(h.rec()["out"], {})
    def test_crash_at_every_moment_of_sending(self):
        for lost in ("request", "answer"):
            h = joined(); a = h.fish(); h.save(); h.f.act("fr_gift", {"to": Fake.JUNE, "fish": a["id"]}); work, _ = h.todo.pop()
            if lost == "answer": work()
            h.start(); self.assertNotIn(a["id"], ids(h)); self.assertEqual(h.state()["friends"]["out"][0]["state"], "new"); h.act("sync"); self.assertEqual(len(h.fake.states), 1)
            self.assertEqual([o["state"] for o in h.state()["friends"]["out"]], ["sent"] if lost == "request" else []); self.assertNotIn(a["id"], ids(h))   # in the second case it was opened meanwhile
    def test_take_back(self):
        h = joined(); a = h.fish(); gid = h.f.act("fr_gift", {"to": Fake.JUNE, "fish": a["id"]})["id"]; h.go(); self.assertEqual(h.act("recall", id=gid)["res"]["state"], "returned"); self.assertIn(a, h.g.s["cooler"])
        with self.assertRaises(E.GameError): h.act("recall", id=gid)
    def test_full_disk_sends_nothing(self):
        h = joined(); a = h.fish(); h.broken = True
        with self.assertRaises(E.GameError): h.act("gift", to=Fake.JUNE, fish=a["id"])
        self.assertEqual((h.todo, h.rec()["out"]), ([], {})); self.assertIn(a, h.g.s["cooler"])
        with self.assertRaises(E.GameError): h.act("claim", id=f"{1:032x}")
        self.assertEqual(h.todo, [])
    def test_open_a_fish_and_bait(self):
        h = joined(); n = h.g.s["stats"]["caught"]; r = h.act("claim", id=f"{1:032x}")["res"]; f = h.g.s["cooler"][-1]
        self.assertEqual((r["fish"], r["who"], r["note"], f["seen"], f["from"], f["x"], f["sp"]), (f["id"], "Cuttlefish Dana", "thought", False, "Cuttlefish Dana", "crystal", "lionfish")); self.assertEqual(h.g.s["stats"]["caught"], n)
        self.assertEqual(h.act("claim", id=f"{2:032x}")["res"]["bait"], "shrimp"); self.assertEqual(h.g.s["bait"]["shrimp"], 5)
        with self.assertRaises(E.GameError): h.act("claim", id=f"{1:032x}")
        with self.assertRaises(E.GameError): h.act("claim", id=f"{3:032x}")   # a species from a newer version
        self.assertFalse(h.state()["friends"]["gifts"][0]["ok"])
    def test_crash_at_every_moment_of_opening(self):
        for at in ("before the request", "answer lost", "after the save"):
            h = joined(); n = len(ids(h)); h.f.act("fr_claim", {"id": f"{1:032x}"})
            if at == "answer lost": h.todo.pop()[0]()
            if at == "after the save": h.go()
            h.start(); m = h.act("sync"); self.assertEqual(len(ids(h)), n + 1, at); self.assertEqual(any(x["k"] == "opened" for x in m["news"]), at != "after the save")
            h.start(); h.act("sync"); self.assertEqual(len(ids(h)), n + 1); self.assertEqual(h.fake.opened, {})
    def test_a_present_the_disk_did_not_keep_is_not_confirmed(self):
        h = joined(); h.f.act("fr_claim", {"id": f"{1:032x}"}); h.broken = True; h.go(); h.t += 400; h.act("sync"); self.assertEqual(h.fake.log[-1][1]["ack"], [])
        n = len(E.load(h.path, 0, 0)["cooler"]); h.broken = False; h.start(); h.act("sync"); self.assertEqual(len(h.g.s["cooler"]), n + 1)
    def test_clicking_twice_opens_once(self):
        h = joined(); n = len(ids(h))
        for _ in range(3): h.f.act("fr_claim", {"id": f"{1:032x}"})
        h.go(); self.assertEqual(len(ids(h)), n + 1)

class Leaving(unittest.TestCase):
    def test_brings_presents_home_first(self):
        h = joined(); a, b = h.fish(), h.fish(); h.act("gift", to=Fake.JUNE, fish=a["id"]); h.fake.mode = "offline"; h.act("gift", to=Fake.NEW, fish=b["id"]); h.act("claim", id=f"{1:032x}")
        self.assertFalse(h.act("leave")["ok"]); self.assertTrue(h.f.joined()); h.fake.mode = "on"; n = len(ids(h)); self.assertTrue(h.act("leave")["ok"])
        self.assertIn(a, h.g.s["cooler"]); self.assertIn(b, h.g.s["cooler"]); self.assertEqual(len(ids(h)), n + 3); self.assertNotIn("friends", h.g.s); self.assertNotIn("friends", E.load(h.path + ".bak", 0, 0)); self.assertEqual(h.f.view(), {"friendsOn": True})
    def test_lost_answer(self):
        h = joined(); real = h.fake.call
        def lossy(b, p, body, t):
            r = real(b, p, body, t)
            if p == "leave": raise F.Offline("net")
            return r
        h.f.call = lossy; self.assertFalse(h.act("leave")["ok"]); self.assertTrue(h.act("leave")["ok"]); self.assertNotIn("friends", h.g.s)
    def test_no_other_action_while_leaving(self):
        h = joined(); a = h.fish(); h.f.act("fr_leave", {})
        with self.assertRaises(E.GameError): h.f.act("fr_gift", {"to": Fake.JUNE, "fish": a["id"]})

class Wearing(unittest.TestCase):
    def test_hats_and_bobbers(self):
        h = joined(); pal = lambda c: next(f for f in h.state()["friends"]["list"] if f["code"] == c); self.assertEqual((pal(Fake.CUTTLE)["hat"], pal(Fake.CUTTLE)["bob"], pal(Fake.NEW)["hat"]), ("flower", "ufo", "")); self.assertEqual(h.state()["friends"]["asks"][0]["hat"], "beanie")
        n = len(h.fake.log); h.g.s["wear"] = {"hat": "wizard", "bob": ""}; h.t += 400; h.f.touch(); h.go(); self.assertEqual((h.fake.log[n][1]["hat"], h.fake.log[n][1]["bob"]), ("wizard", ""))   # a new hat is news
        for junk in ("hat-from-2031", "ufo", None, 5, [], {}, "<b>"):
            h.fake.people[Fake.CUTTLE]["hat"] = junk; h.t += 400; h.act("sync"); self.assertEqual(pal(Fake.CUTTLE)["hat"], "", junk); self.assertEqual(h.act("visit", code=Fake.CUTTLE)["res"]["hat"], "")
        self.assertEqual(h.act("visit", code=Fake.OLD)["res"]["bob"], "moon")
    def test_every_decor_and_every_tide_fish_travels(self):
        h = joined(); tide = [f["id"] for f in E.CAT["fish"] if f["loc"] == "tide"]; self.assertTrue(tide); h.g.s["decor"] = list(E.DECOR); L = None
        for sp in tide: h.fish(sp)
        h.t += 400; h.act("sync"); L = h.fake.log[-1][1]["lagoon"]; self.assertEqual(L["decor"], list(E.DECOR)); seen = F.check_lagoon(L); self.assertEqual((seen["decor"], seen["unknown"]), (list(E.DECOR), 0)); self.assertLessEqual(set(tide), {f["sp"] for f in seen["fish"]})
        for sp in tide:
            f = h.fish(sp); h.fake.people[Fake.JUNE]["gift"] = True; h.t += 400; h.act("sync"); self.assertTrue(h.act("gift", to=Fake.JUNE, fish=f["id"])["ok"]); self.assertEqual(E.check_fish(h.fake.log[-1][1]["item"])["sp"], sp)
        h.g.s["decor"] = [f"d{i}" for i in range(60)]; h.t += 400; h.act("sync"); self.assertEqual(len(h.fake.log[-1][1]["lagoon"]["decor"]), F.MAX_DECOR)

class Haul(unittest.TestCase):
    def test_opens_once_a_week_and_needs_your_own_cards(self):
        h = joined()
        def study(n):
            for _ in range(n): h.rid = getattr(h, "rid", 0) + 1; h.g.credit_review(h.rid, h.rid, 8000, time.time(), 1)
        study(29); h.fake.people[Fake.OLD]["cards"] = 500; h.t += 400; h.act("sync"); self.assertFalse(h.state()["friends"]["haul"]["ready"])
        with self.assertRaises(E.GameError): h.act("haul")
        study(1); self.assertTrue(h.state()["friends"]["haul"]["ready"]); c = h.g.s["coins"]; r = h.f.act("fr_haul", {}); self.assertEqual(h.g.s["coins"], c + r["coins"]); self.assertGreaterEqual(E.FISH[h.g._find("cooler", r["fish"])["sp"]]["r"], 2)
        with self.assertRaises(E.GameError): h.act("haul")
        h.act("leave"); h.act("join", name="Me"); self.assertFalse(h.state()["friends"]["haul"]["ready"])   # not by joining again either
    def test_server_cannot_invent_weeks(self):
        h = joined(); h.rec()["seen"]["haul"] = {"goal": 100, "crew": 3, "weeks": [{"week": "9999-W01", "sum": 9999, "mine": 999}]}
        with self.assertRaises(E.GameError): h.act("haul")

BAD = [None, 5, "x", [], [None], [[]], {}, {"sp": []}, True, 1e999, float("nan"), -1, 10**400, "<img src=x onerror=alert(1)>", {"a": {"b": []}}, "\ud800"]
class Untrusted(unittest.TestCase):
    def test_fish(self):
        ok = {"sp": "koi", "q": 5, "size": 1e308, "hue": 3, "m": ["galaxy", "galaxy"], "f": [1, 1], "x": "void", "gen": 2, "lucky": True, "id": 7, "seen": True, "name": "x"}
        f = E.check_fish(ok); lo, hi = E.FISH["koi"]["len"]; self.assertEqual(f["size"], round(lo + (hi - lo) * 1.15, 1)); self.assertEqual(set(f), {"sp", "q", "size", "hue", "m", "f", "x", "gen"})
        self.assertEqual(E.check_fish(dict(ok, size=-5))["size"], lo)
        for k in ("sp", "q", "hue", "m", "f", "x"):
            for v in BAD + [6, True, ["gold", "nope"], ["gold"], [0, 2], [True, 0]]:
                if (k, v) in (("hue", 5), ("hue", 6), ("hue", -1), ("q", 5), ("x", None)) and v is not True: continue
                with self.assertRaises(ValueError, msg=(k, v)): E.check_fish(dict(ok, **{k: v}))
        for v in BAD:
            with self.assertRaises(ValueError): E.check_fish(v)
            for kind in ("fish", "bait", v):
                with self.assertRaises(ValueError): E.check_present(kind, v)
        for v in ({"bait": "worm", "n": 5}, {"bait": "cricket", "n": 6}, {"bait": "cricket", "n": 0}, {"bait": "cricket"}, {"bait": "nope", "n": 1}):
            with self.assertRaises(ValueError): E.check_present("bait", v)
    def test_no_gift_is_worth_more_than_a_fish_can_be(self):
        for sp in E.FISH:
            lo, hi = E.FISH[sp]["len"]; best = {"sp": sp, "q": 5, "size": round(lo + (hi - lo) * 1.15, 1), "hue": 0, "m": ["galaxy"] * 2, "f": [1, 1], "x": "void", "gen": 0}
            self.assertEqual(E.value(E.check_fish(dict(best, size=1e300))), E.value(best))
    def test_any_answer_at_all(self):
        """Replaces every part of every answer with rubbish: no crash, no broken state, no markup, no fish lost."""
        def spots(v, at=()):
            yield at
            for k, x in (v.items() if isinstance(v, dict) else enumerate(v) if isinstance(v, list) else ()): yield from spots(x, at + (k,))
        base = joined(); base.fake.sent = [Fake.ASKER]; sync = base.fake.p_sync({"ack": [], "name": "Me", "cards": 3}); visit = base.fake.p_visit({"code": Fake.JUNE}); n = 0
        for a, path, good, p in (("sync", "sync", sync, {}), ("visit", "visit", visit, {"code": Fake.JUNE}), ("accept", "friend", dict(sync, state="friend"), {"code": Fake.JUNE}), ("claim", "claim", base.fake.gifts[0], {"id": f"{1:032x}"}), ("recall", "recall", {"states": {}}, {})):
            h = joined(); disk, h.save = h.save, lambda sure=False: json.dumps(h.g.s)
            for at in spots(good):
                if len(at) > 3 and at[-2] == "fish" and at[-1] > 1: continue
                for junk in BAD:
                    r = copy.deepcopy(good)
                    if at:
                        o = r
                        for k in at[:-1]: o = o[k]
                        o[at[-1]] = junk
                    elif not isinstance(junk, dict): continue
                    else: r = junk
                    h.f.call = lambda b, q, body, t: r if q == path else h.fake.call(b, q, body, t)
                    h.t += 400; keep = None
                    if a == "claim": h.rec()["seen"]["gifts"] = [{"id": p["id"], "from": "", "who": "x", "note": "", "kind": "fish", "ok": True}]; h.rec()["got"] = []
                    if a == "recall": keep = h.fish(); h.rec()["out"] = {"ab" * 16: {"to": Fake.JUNE, "who": "June", "note": "luck", "t": 1, "state": "sent", "item": {"kind": "fish", "fish": keep}}}; h.g.s["tank"].remove(keep); p = {"id": "ab" * 16}
                    m = h.act(a, **p); s = json.dumps(m); n += 1
                    self.assertFalse(h.logs, (a, at, junk)); self.assertNotIn("<img", s); self.assertFalse(h.f.busy)
                    if keep: self.assertTrue(h.rec()["out"] or keep in h.g.s["cooler"])
                    for f in h.g.s["cooler"]: E.value(f)
            h.f.call = h.fake.call; h.save = disk; h.save(); h.start(h.fake.call); h.t += 9999; self.assertTrue(h.act("sync")["ok"])
        self.assertGreater(n, 3000)
    def test_visit_leaves_out_unknown_fish(self):
        h = joined(); h.fake.lagoons[Fake.JUNE]["fish"].append(dict(h.fake.lagoons[Fake.JUNE]["fish"][0], sp="unheard-of")); L = h.act("visit", code=Fake.JUNE)["res"]["lagoon"]
        self.assertEqual((len(L["fish"]), L["unknown"], L["water"]), (5, 1, "river")); self.assertIsNone(h.act("visit", code=Fake.NEW)["res"]["lagoon"])

class Wire(unittest.TestCase):
    """call() against a server that misbehaves."""
    def serve(self, fn):
        class H(http.server.BaseHTTPRequestHandler):
            def log_message(self, *a): pass
            def do_POST(self): H.seen.append((self.path, dict(self.headers), self.rfile.read(int(self.headers["Content-Length"])))); fn(self)
            do_GET = do_POST
        H.seen = []; s = http.server.ThreadingHTTPServer(("127.0.0.1", 0), H); threading.Thread(target=lambda: s.serve_forever(.01), daemon=True).start(); self.addCleanup(lambda: (s.shutdown(), s.server_close())); return f"http://127.0.0.1:{s.server_port}", H.seen
    def reply(self, status, body, **head):
        def fn(h):
            h.send_response(status); [h.send_header(k, v) for k, v in head.items()]; h.end_headers(); h.wfile.write(body if isinstance(body, bytes) else json.dumps(body).encode())
        return fn
    def test_answers(self):
        for status, body, want in [(200, {"a": 1}, None), (200, b"<html>log in", F.Offline), (200, [1], F.Offline), (200, b"{" + b" " * 500_000 + b"}", F.Offline), (401, {"error": "who"}, F.Unknown), (401, b"wifi", F.Offline),
                                   (409, {"error": "daily"}, F.Refused), (400, {"error": "bad"}, F.Refused), (404, b"nope", F.Offline), (429, {"error": "slow"}, F.Offline), (503, {"error": "busy"}, F.Offline), (500, b"", F.Offline), (409, {"error": []}, F.Offline)]:
            url, _ = self.serve(self.reply(status, body))
            if want is None: self.assertEqual(F.call(url, "x", {}, "t"), {"a": 1})
            else:
                with self.assertRaises(want, msg=(status, body[:20] if isinstance(body, bytes) else body)): F.call(url, "x", {}, "t")
    def test_token_does_not_follow_a_redirect(self):
        other, seen = self.serve(self.reply(200, {}))
        for status in (301, 302, 307, 308):
            url, _ = self.serve(self.reply(status, b"", Location=other + "/v1/x"))
            with self.assertRaises(F.Offline): F.call(url, "x", {}, "secret")
        self.assertEqual(seen, [])
    def test_says_nothing_about_the_player(self):
        url, seen = self.serve(self.reply(200, {})); F.call(url, "sync", {}, "t"); self.assertEqual({k: v for k, v in seen[0][1].items() if k not in ("Host", "Content-Length", "Accept-Encoding", "Connection")}, {"Content-Type": "application/json", "Authorization": "Bearer t", "User-Agent": "Deckfishing"})
    def test_nobody_there_and_silence(self):
        s = socket.socket(); s.bind(("127.0.0.1", 0)); s.listen(1); self.addCleanup(s.close); old, F.TIMEOUT = F.TIMEOUT, .3; self.addCleanup(lambda: setattr(F, "TIMEOUT", old)); t = time.time()
        with self.assertRaises(F.Offline): F.call(f"http://127.0.0.1:{s.getsockname()[1]}", "x", {}, "t")
        with self.assertRaises(F.Offline): F.call("http://127.0.0.1:1", "x", {}, "t")
        self.assertLess(time.time() - t, 2)

if __name__ == "__main__": unittest.main()
