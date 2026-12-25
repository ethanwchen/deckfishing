"""Runs the whole game in a normal browser, without Anki. http://127.0.0.1:8777/  (?seed=rich for a late save)"""
import http.server, json, os, random, sys, time, urllib.parse
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
sys.path.insert(0, os.path.join(ROOT, "addon"))
import engine as E
import friends as F
from fake_friends import Fake

NOW = [time.time()]
G, RID = None, [1]
def fresh(seed="new"):
    global G
    rng = random.Random(11); now = time.time()
    G = E.Game(E.new_state(now, 0), rng); RID[0] = 1
    G.roll_day(1)
    if seed in ("rich", "full", "giants", "zoo"):
        s = G.s
        s["coins"] = 48210; s["locs"] = E.LOC_ORDER[:5]; s["up"] = {"rod": 3, "hook": 3, "tank": 4, "nest": 1}
        s["stats"]["caught"] = 300; s["decor"] = [d["id"] for d in E.CAT["decor"]]; s["streak"] = {"day": 0, "n": 12, "best": 12}
        s["tank"] = []
        for sp in ["koi","goldfish","butterfly","lionfish","octopus","seahorse","clownfish","puffer","mahi","dumbo","angler","moray","swordfish","trout","jester","backlog"]:
            f = G._wild(sp, now, E.BAITS["glowworm"]); s["tank"].append(f)
        for f, m in zip(s["tank"], ["gold", "calico", None, "neon", None, "galaxy", "albino", None, "gold", None]):
            if m: f["m"] = [m, m]
        if seed == "full":   # the most fish a lagoon can hold, most of them mutants
            s["up"]["tank"] = 6
            s["tank"] += [G._wild(sp, now, E.BAITS["glowworm"]) for sp in ["hammerhead","pike","starwhale","squid","moonfish","comet","aurora","gulper","dreamjelly","koi"]]
        for f, x in zip(s["tank"], [None, "twohead", "cyclops", None, "slime", None, "zombie", None, "crystal", "void", None, "storm", None, "magma", "glitch", None, "zombie", "twohead", "magma", "crystal", "glitch", "void", "storm", "slime", "cyclops", "crystal"]):
            f["x"] = x
        for sp in ["bluegill","minnow","perch","catfish","dace","pike","sturgeon","damsel","mackerel","sardine","flying","viper"]:
            G._meet(G._wild(sp, now))
        if seed in ("giants", "zoo"):   # the 26 largest there are, or 26 of the newer bodies, and a journal with everybody in it
            big = sorted(E.CAT["fish"], key=lambda f: -f["len"][1])[:26]; s["up"]["tank"] = 6; s["locs"] = E.LOC_ORDER[:]
            zoo = "paintedturtle snapper greenturtle dolphin orca eagleray manta rivershrimp hermit isopod nautilus blobfish moonjelly nebula sunstar papercrane balloonfish seadragon vampiresquid sculpin cumulative oralexam doodle electriceel footnote stormray".split()
            s["tank"] = [G._wild(sp, now, E.BAITS["worm"]) for sp in ([f["id"] for f in big] if seed == "giants" else zoo)]
            for f in E.CAT["fish"]: G._meet(G._wild(f["id"], now))
        for f in s["tank"]: G._meet(f)
        study(60, now); s["purse"] = 640
        a, b = s["tank"][0], s["tank"][1]; G.a_breed({"a": a["id"], "b": b["id"]}, now); s["eggs"][0]["p"] = s["eggs"][0]["need"]
        a, b = s["tank"][2], s["tank"][3]; G.a_breed({"a": a["id"], "b": b["id"]}, now)
    G.tick(now)
def study(n, now=None):
    ev = []
    for _ in range(n):
        RID[0] += 1
        ev += G.credit_review(RID[0], RID[0], 8000, now or time.time(), 1)
    return ev
class FriendsHost:
    """Pretend friends (fake_friends.py), or a real local server with FRIENDS=http://127.0.0.1:8790. DF_JOINED=1 starts joined."""
    todo, pushed = [], []
    def server(self): return os.environ.get("FRIENDS", "https://pretend.test")
    def game(self): return G
    def save(self, sure): pass
    def state(self): return view()
    def push(self, m): self.pushed.append(m)
    def log(self, t): print(t)
    def run(self, work, done): self.todo.append((work, done))
    def go(self):   # after the direct answer is ready, as in Anki; the page gets these a moment later (dev.html)
        while self.todo:
            work, done = self.todo.pop(0)
            try: r, e = work(), None
            except Exception as x: r, e = None, x
            done(r, e)
        out, self.pushed[:] = list(self.pushed), []
        return out
def pretend(joined):
    global FR, FAKE
    FAKE = Fake(); FR = F.Friends(FriendsHost(), F.call if os.environ.get("FRIENDS") else FAKE.call)
    if joined: FR.act("fr_join", {"name": "You"}); FR.host.go()
def view(): return {**G.view(time.time()), "dayEnds": int(time.time() // 86400 + 1) * 86400, **FR.view()}
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
    def translate_path(self, p):
        p = urllib.parse.urlparse(p).path
        if p == "/": p = "/tools/dev.html"
        return os.path.join(ROOT, "addon" + p if p.startswith("/web/") else p.lstrip("/"))
    def end_headers(self):
        self.send_header("Cache-Control", "no-store"); super().end_headers()
    def do_POST(self):
        b = json.loads(self.rfile.read(int(self.headers["Content-Length"]))); a, p = b["a"], b.get("p") or {}
        res = {"ok": True, "res": {}}
        try:
            if a == "dev_reset": fresh(p.get("seed", "new")); pretend(p.get("joined"))
            elif a == "dev_friends":   # {"mode": "on" | "offline" | "lost"}, {"joined": true}, {"cards": 500} for the first friend
                if "joined" in p: G.s.pop("friends", None); pretend(p["joined"])
                FAKE.mode = p.get("mode", FAKE.mode); FR.last = FR.next = -1e9
                if "cards" in p: FAKE.people[FAKE.CUTTLE]["cards"] = p["cards"]
            elif a.startswith("fr_"): res["res"] = FR.act(a, p)
            elif a == "dev_study": res["events"] = study(p.get("n", 1))
            elif a == "dev_chest": G.offer_chest(0)
            elif a == "dev_mutant":   # an unflipped catch on top of the cooler
                f = G._wild(p.get("sp", "goldfish"), time.time(), E.BAITS["glowworm"]); f["x"] = p.get("x"); f["lucky"] = bool(p.get("lucky"))
                if p.get("gen"): f["gen"] = 1
                G.s["cooler"].insert(0, f)
            elif a == "dev_boss": G.s["boss"] = {"sp": "leech", "p": 100, "need": E.BOSS_PULL}
            elif a == "dev_set": G.s.update(p)
            elif a == "rename": G.act("name", p, time.time(), 1)
            else: res["res"] = G.act(a, p, time.time(), 1)
        except E.GameError as e: res = {"ok": False, "msg": str(e)}
        if a == "sync": FR.touch()
        res["state"] = view()
        res["push"] = FR.host.go()
        d = json.dumps(res).encode(); self.send_response(200); self.send_header("Content-Type", "application/json"); self.end_headers(); self.wfile.write(d)
fresh(sys.argv[1] if len(sys.argv) > 1 else "new"); pretend(os.environ.get("DF_JOINED"))
http.server.ThreadingHTTPServer.request_queue_size = 64   # the default of 5 drops requests when a page loads many files at once
http.server.ThreadingHTTPServer(("127.0.0.1", int(os.environ.get("PORT", 8777))), H).serve_forever()
