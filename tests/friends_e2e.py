"""Plays friends for real: the add-on's client against the real server in a local `wrangler dev` with a local database.
Usage: python3 tests/friends_e2e.py [rounds of chaos] [seed]     (needs `npm ci` in backend/). Uses port 8791 and no account."""
import json, os, random, re, signal, subprocess, sys, tempfile, time, urllib.error, urllib.request
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from test_friends import Host, E, F, ids
BACK = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "backend"); PORT = 8791; URL = f"http://127.0.0.1:{PORT}"
keep = tempfile.TemporaryDirectory(prefix="deckfishing-e2e-"); work = keep.name; passed = 0; SHIFT = 0
def check(ok, what):
    global passed
    print(("ok   " if ok else "FAIL ") + what, flush=True); assert ok, what; passed += 1
def ask(path, data=None): return urllib.request.urlopen(urllib.request.Request(URL + path, data), timeout=10).read()
def days(n):
    global SHIFT
    SHIFT += n * 86400; ask("/test/clock", str(SHIFT).encode())

env = dict(os.environ, XDG_CONFIG_HOME=work, WRANGLER_SEND_METRICS="false", WRANGLER_HIDE_BANNER="true", CI="1")   # an empty config folder: no login can be used
server = None
def start(conf, name):
    global server
    at = ["-c", conf, "--persist-to", os.path.join(work, name)]; wr = os.path.join(BACK, "node_modules/.bin/wrangler"); log = open(os.path.join(work, name + ".log"), "w")
    subprocess.run([wr, "d1", "migrations", "apply", "DB", "--local"] + at, cwd=BACK, env=env, check=True, stdout=log, stderr=log)
    server = subprocess.Popen([wr, "dev", "--local", "--port", str(PORT), "--inspector-port", "8792"] + at, cwd=BACK, env=env, stdout=log, stderr=log, stdin=subprocess.DEVNULL, start_new_session=True)
    for _ in range(300):
        assert server.poll() is None and "ERROR" not in open(log.name).read(), open(log.name).read()
        try: return ask("/")
        except urllib.error.HTTPError: return
        except Exception: time.sleep(.1)
def stop():
    global server
    if server:
        try: os.killpg(server.pid, signal.SIGTERM)
        except ProcessLookupError: pass
        server.wait(10); server = None
def movable():
    """The real config, but with a clock that moves, no pause between saves and no rate limit."""
    cfg = json.loads(re.sub(r"^\s*//.*$", "", open(os.path.join(BACK, "wrangler.jsonc")).read(), flags=re.M))
    cfg.update(main=os.path.join(BACK, "test/clock.ts"), vars={"SAVE_EVERY": "0", "JOINS_A_DAY": "1000"})
    cfg["d1_databases"][0]["migrations_dir"] = os.path.join(BACK, "migrations"); cfg.pop("$schema")
    for r in cfg["ratelimits"]: r["simple"]["limit"] = 100000
    conf = os.path.join(work, "wrangler.json"); json.dump(cfg, open(conf, "w")); return conf

def real():
    check(start(os.path.join(BACK, "wrangler.jsonc"), "real") == b'{"ok":true}', "the server starts exactly as it would be deployed")
    got = []
    for _ in range(9):
        try: F.call(URL, "join", {"name": "Ada"}, "ab" * 32); got.append("ok")
        except F.Offline as e: got.append(str(e))
    check(got[0] == "ok" and got[-1] == "slow", "and slows down a flood of joins"); text = open(os.path.join(work, "real.log")).read(); check("ab" * 32 not in text and "Ada" not in text, "without writing down who it was"); stop(); time.sleep(.5)

class Player(Host):
    """A Host on the real network, with a bad connection when `bad` says so."""
    def __init__(self, name): self.name, self.bad, self.late = name, 0, []; super().__init__(self.wire, URL); assert self.act("join", name=name)["ok"], self.pushed
    def start(self, call=None): super().start(call); self.f._now = lambda: time.time() + SHIFT
    def wire(self, base, path, body, token):
        roll = R.random()
        if roll < self.bad: raise F.Offline("net")                                                  # never arrives
        if roll < 2 * self.bad: self.late.append((base, path, body, token, SHIFT)); raise F.Offline("net")   # arrives much later
        r = F.call(base, path, body, token)
        if roll < 3 * self.bad: raise F.Offline("net")                                              # the answer is lost
        if roll < 3.5 * self.bad: self.late.append((base, path, body, token, SHIFT))                       # a second copy is on the way
        return r
    def sync(self): self.t += 400; return self.act("sync")
    def pals(self): return {f["name"]: f for f in self.state()["friends"]["list"]}
    code = property(lambda self: self.rec()["code"])

def story():
    a, b = Player("Ada"), Player("Bo"); check(F.good_code(a.code) and a.code != b.code, "two players join")
    check(a.act("add", code=b.code)["res"]["state"] == "out" and a.state()["friends"]["sent"] == [b.code], "a request is on its way"); check(a.act("visit", code=b.code)["err"] == "friend", "no visit before it is accepted")
    m = b.sync(); check(m["news"] == [{"k": "ask", "who": "Ada"}], "it arrives"); check(b.act("accept", code=a.code)["res"]["state"] == "friend", "and is accepted"); a.sync(); check(list(a.pals()) == ["Bo"], "both see each other")
    k = b.fish("octopus", x="void", name="Inky"); b.g.s["decor"] = list(E.DECOR); b.g.s["wear"] = {"hat": "wizard", "bob": "ufo"}; b.sync(); v = a.act("visit", code=b.code)["res"]; L = v["lagoon"]
    check([f["name"] for f in L["fish"]] == ["", "Inky"] and F.look(L["fish"][1]) == F.look(k) and L["decor"] == list(E.DECOR), f"the lagoon looks as it does at home, with all {len(E.DECOR)} pieces of decor")
    a.sync(); check([(p["hat"], p["bob"]) for p in (v, a.pals()["Bo"])] == [("wizard", "ufo")] * 2, "and Bo wears a hat and a bobber")
    f = a.fish("encore", x="slime", size=150.0, hue=7); gid = a.f.act("fr_gift", {"to": b.code, "fish": f["id"], "note": "exam"})["id"]; a.go(); check(f["id"] not in ids(a) and a.state()["friends"]["out"][0]["state"] == "sent", "a tide fish is sent")
    check(not a.pals()["Bo"]["gift"], "one a day"); m = b.sync(); check(m["news"] == [{"k": "gift", "who": "Ada"}], "it waits for Bo")
    b.f.act("fr_claim", {"id": gid}); b.todo.pop()[0](); b.start(); n = len(ids(b)); check(all(x["hue"] != 7 for x in b.g.s["cooler"]), "Anki crashes between the server's yes and the save")
    m = b.sync(); g = b.g.s["cooler"][-1]; check(len(ids(b)) == n + 1 and m["news"][0]["k"] == "opened" and F.look(g) == F.look(f) and not g["seen"] and g["from"] == "Ada", "the fish is there after the restart, face down")
    b.start(); b.sync(); check(len(ids(b)) == n + 1, "and only once"); check(a.sync()["news"] == [{"k": "claimed", "who": "Bo"}] and not a.state()["friends"]["out"], "Ada hears it was opened")
    a.g.s["bait"] = {"cricket": 12}; days(1); a.sync(); check(a.act("gift", to=b.code, bait="cricket")["ok"] and a.g.s["bait"]["cricket"] == 7, "bait the next day"); b.sync(); c = b.g.s["bait"]["cricket"]; b.act("claim", id=b.state()["friends"]["gifts"][0]["id"]); check(b.g.s["bait"]["cricket"] == c + 5, "arrives")
    now = time.time() + SHIFT
    for p, n in ((a, 350), (b, 260)):
        for i in range(n): p.g.credit_review(i + 1, i + 1, 8000, now, 2)
        p.sync()
    a.sync(); s = a.state()["friends"]; check(s["haul"]["ready"] and s["haul"]["weeks"][0]["sum"] == 610 and [w["name"] for w in s["week"]] == ["Ada", "Bo"], "the crew's 610 cards fill the chest"); a.act("haul"); check(not a.state()["friends"]["haul"]["ready"], "it opens once"); b.sync(); check(b.state()["friends"]["haul"]["ready"], "Bo has their own")
    days(1); a.sync(); b.sync(); f, h = a.fish(hue=11), b.fish(hue=12); a.act("gift", to=b.code, fish=f["id"]); b.act("gift", to=a.code, fish=h["id"]); a.bad = .34; m = a.act("leave"); a.bad = 0; tries = 1
    while not m["ok"]: m = a.act("leave"); tries += 1
    check(f in a.g.s["cooler"] and "friends" not in a.g.s, f"Ada leaves on a bad connection ({tries} tries) and keeps the unopened fish"); b.sync(); check(h in b.g.s["cooler"] and not b.pals(), "Bo's comes back, and Ada is gone from the list")
    check("Ada" not in json.dumps(json.loads(ask("/test/dump"))["players"]) and len(json.loads(ask("/test/dump"))["players"]) == 1, "nothing about Ada is left"); check(b.act("leave")["ok"] and not any(json.loads(ask("/test/dump"))[t] for t in ("players", "lagoons", "links")), "nor about Bo")

def chaos(rounds):
    """Three friends with a terrible connection and an Anki that keeps crashing. Every fish carries its own number."""
    P = [Player(n) for n in ("Ada", "Bo", "Cy")]; tags = 0
    for p in P:
        p.g.s["tank"], p.g.s["cooler"] = [], []
        for _ in range(40): tags += 1; p.fish("koi", hue=tags, size=40.0, where=R.choice(["tank", "cooler"]))
        p.save(); p.bad = .12
    where = lambda: [f["hue"] for p in P for w in ("tank", "cooler") for f in p.g.s[w] if f["sp"] == "koi" and f["size"] == 40.0]
    count = {}; crashes = 0
    def late(q):
        base, path, body, token, then = q
        if SHIFT - then > 7 * 86400: return   # the server remembers for a week, and no request travels longer than that
        try: F.call(base, path, body, token)
        except (F.Refused, F.Offline, F.Unknown): pass
    for i in range(rounds):
        p = R.choice(P); o = R.choice([q for q in P if q is not p]); what = R.choices(["gift", "claim", "recall", "sync", "remove", "add", "accept", "day", "late", "month"], [30, 25, 6, 25, 2, 8, 8, 9, 12, .5])[0]; count[what] = count.get(what, 0) + 1
        try:
            fr = p.state()["friends"]
            if what == "gift": have = [f for w in ("tank", "cooler") for f in p.g.s[w] if f["seen"]]; p.f.act("fr_gift", {"to": o.code, "fish": R.choice(have)["id"]})
            elif what == "claim": p.f.act("fr_claim", {"id": R.choice(fr["gifts"])["id"]})
            elif what == "recall": p.f.act("fr_recall", {"id": R.choice(fr["out"])["id"]})
            elif what in ("remove", "add", "accept"): p.f.act("fr_" + what, {"code": o.code})
            elif what in ("day", "month"): days(1 if what == "day" else 31); what == "month" and ask("/test/cleanup")
            elif what == "late" and p.late: late(p.late.pop(R.randrange(len(p.late))))
            elif what == "sync": p.t += 400; p.f.act("fr_sync", {})
        except (E.GameError, IndexError): pass
        for f in p.g.s["cooler"]: f["seen"] = True
        if R.random() < .2:   # Anki dies, sometimes with a request already out there
            for _ in range(R.randrange(3)):
                if p.todo: w, d = p.todo.pop(0); r = e = None
                else: break
                try: r = w()
                except Exception as x: e = x
                if R.random() < .5: d(r, e)
            p.start(); crashes += 1
        else: p.go()
        now = where(); assert len(now) == len(set(now)), f"a fish exists twice after {what} in round {i}"
    for p in P:
        p.bad = 0; p.start()
        for q in p.late: late(q)
    for _ in range(4):
        for p in P:
            p.sync()
            for g in p.state()["friends"]["gifts"]: p.act("claim", id=g["id"])
    for p in P:
        for g in p.state()["friends"]["out"]: p.act("recall", id=g["id"])
    for _ in range(2): [p.sync() for p in P]
    now = sorted(where()); check(now == list(range(1, tags + 1)), f"{rounds} rounds, {crashes} crashes, {count['month']if 'month' in count else 0} months: all {tags} fish exist exactly once ({len(now)} found)")
    moved = sum(1 for k, p in enumerate(P) for w in ("tank", "cooler") for f in p.g.s[w] if f["sp"] == "koi" and (f["hue"] - 1) // 40 != k); check(moved > 10, f"{moved} of them with a new owner")
    check(all(not p.rec()["out"] and not p.rec()["claims"] and not p.logs for p in P), "and nothing is left half done")

try:
    seed = int(sys.argv[2]) if len(sys.argv) > 2 else random.randrange(10**6); R = random.Random(seed); print("seed", seed)
    real(); start(movable(), "play"); story(); chaos(int(sys.argv[1]) if len(sys.argv) > 1 else 600)
    print(f"{passed} passed")
finally: stop()
