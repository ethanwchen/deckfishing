"""A pretend friends server with a few pretend friends, for building the page and for quick tests. Nothing leaves this
computer. It answers like the real one (backend/), but the rules there are the ones that count."""
import copy, random, time
import engine as E
import friends as F

def code(seven): return seven + F.ALPHABET[sum((i + 1) * F.ALPHABET.index(c) for i, c in enumerate(seven)) % 31]
def fish(rng, sp, name="", **kw):
    f = E.Game(E.new_state(time.time(), 0), rng)._wild(sp, time.time(), E.BAITS["glowworm"]); f.update(kw)
    return dict(F.look(f), name=name)

class Fake:
    ME, CUTTLE, JUNE, OLD, NEW, ASKER = (code(c) for c in ("MYCDE22", "CUTTAF2", "JUNE234", "PAPAFSH", "NEWBEE2", "HEYHEY2"))
    def __init__(self, seed=5):
        r = self.rng = random.Random(seed); self.mode = "on"; self.token = None; self.log = []
        def pal(name, char, rod, streak, species, mutants, cards, ago, hat="", bob=""): return dict(name=name, char=char, hat=hat, bob=bob, rod=rod, streak=streak, species=species, mutants=mutants, cards=cards, ago=ago, gift=True)
        self.people = {
            self.CUTTLE: pal("Cuttlefish Dana", "axolotl", 5, 41, 38, 6, 312, 0, "flower", "ufo"), self.JUNE: pal("June", "frog", 2, 6, 17, 1, 204, 1, bob="cherry"),
            self.OLD: pal("Old Salt", "penguin", 8, 0, 54, 9, 0, 23, "pirate", "moon"), self.NEW: pal("Pip", "otter", 0, 1, 2, 0, 12, 0), self.ASKER: pal("Mo", "raccoon", 1, 3, 9, 0, 55, 0, "beanie")}
        big = ["koi", "octopus", "angler", "hammerhead", "starwhale", "aurora", "jester", "moray", "swordfish", "dumbo", "eclipse", "chandelier", "seahorse", "comet", "puffer", "lionfish", "gulper", "moonfish"]
        some = lambda sps, xs: [fish(r, sp, x=x) for sp, x in zip(sps, xs + [None] * 30)]
        self.lagoons = {
            self.CUTTLE: {"fish": some(big, ["magma", None, "void", None, "storm", None, "glitch"]), "decor": ["grass", "coral", "castle", "ship"], "water": "reef"},
            self.JUNE: {"fish": some(["goldfish", "trout", "perch", "salmon", "catfish"], [None, "slime"]), "decor": ["grass", "lamp"], "water": "river"},
            self.OLD: {"fish": some(big + ["extracredit", "encore", "recall", "final", "backlog", "overdue", "leech", "oarfish", "banner"], ["crystal", "zombie", "twohead"]), "decor": [d["id"] for d in E.CAT["decor"]], "water": "sky"},
            self.NEW: None}
        self.lagoons[self.CUTTLE]["fish"][0]["name"] = "Biscuit"
        self.friends, self.asks, self.sent, self.blocked = [self.CUTTLE, self.JUNE, self.OLD, self.NEW], [self.ASKER], [], []
        def gift(n, src, note, kind, item): return {"id": f"{n:032x}", "from": src, "name": self.people[src]["name"], "note": note, "kind": kind, "item": item, "t": int(time.time()) - 3600 * n}
        one = lambda sp, **k: dict({a: b for a, b in fish(r, sp, **k).items() if a != "name"}, gen=1)
        self.gifts = [gift(1, self.CUTTLE, "thought", "fish", one("lionfish", x="crystal")), gift(2, self.JUNE, "exam", "bait", {"bait": "shrimp", "n": 5}),
                      gift(3, self.OLD, "back", "fish", dict(one("koi"), sp="unheard-of"))]
        self.mine, self.states, self.opened, self.turn = {"name": "", "cards": 0}, {}, {}, {}

    def lists(self):
        W, now = E.week_key(time.time()), time.time()
        total = lambda k: sum(self.people[c]["cards"] for c in self.friends) + self.mine["cards"]
        return copy.deepcopy({"code": self.ME, "name": self.mine["name"], "week": W, "friends": [dict(self.people[c], code=c) for c in self.friends],
            "asks": [{"code": c, "name": self.people[c]["name"], "char": self.people[c]["char"], "hat": self.people[c]["hat"], "bob": self.people[c]["bob"]} for c in self.asks], "sent": self.sent, "blocked": self.blocked,
            "gifts": self.gifts, "done": [{"id": i, "state": s} for i, s in self.states.items() if s in ("claimed", "returned")],
            "haul": {"goal": 600, "crew": len(self.friends) + 1, "weeks": [{"week": W, "sum": total(0), "mine": self.mine["cards"]}, {"week": E.week_key(now - 7 * 86400), "sum": 410, "mine": 80}]}})

    def call(self, base, path, body, token):
        self.log.append((path, copy.deepcopy(body)))
        if self.mode == "offline": raise F.Offline("net")
        if self.mode == "lost" and path != "join": raise F.Unknown("lost")
        if path == "join": self.mode, self.token = "on", token; self.mine["name"] = body["name"]; return {"code": self.ME}
        if token != self.token: raise F.Unknown("lost")
        return getattr(self, "p_" + path)(body)
    def p_sync(self, b):
        for i in b["ack"]: self.states.pop(i, None); self.opened.pop(i, None)
        self.mine = {"name": b["name"], "cards": b["cards"]}
        for c in list(self.sent):   # whoever you ask says yes, on the second refresh
            self.turn[c] = self.turn.get(c, 0) + 1
            if self.turn[c] > 1 and c in self.people: self.sent.remove(c); self.friends.append(c)
        out = dict(self.lists(), kept="lagoon" in b)
        for i, s in self.states.items():
            if s == "sent": self.states[i] = "claimed"   # and opens your present by the next one
        return out
    def p_friend(self, b):
        c, op = b["code"], b["do"]; have = c in self.friends
        for L in {"accept": [self.asks], "decline": [self.asks], "cancel": [self.sent], "remove": [self.friends], "block": [self.friends, self.asks, self.sent], "unblock": [self.blocked]}.get(op, []):
            if c in L: L.remove(c)
            elif op == "accept": raise F.Refused("gone")
        if op == "request" and c in self.blocked: raise F.Refused("blocked")
        if op == "accept" or (op == "request" and c in self.asks): self.friends.append(c); self.asks = [a for a in self.asks if a != c]
        elif op == "request" and not have and c not in self.sent: self.sent.append(c)
        if op == "block": self.blocked.append(c)
        return dict(self.lists(), state="friend" if c in self.friends else "out" if c in self.sent else "block" if c in self.blocked else None)
    def p_visit(self, b):
        if b["code"] not in self.friends: raise F.Refused("friend")
        return copy.deepcopy(dict(self.people[b["code"]], code=b["code"], lagoon=self.lagoons.get(b["code"])))
    def p_gift(self, b):
        if b["id"] not in self.states:
            if b["to"] not in self.friends: raise F.Refused("friend")
            if not self.people[b["to"]]["gift"]: raise F.Refused("daily")
            self.states[b["id"]] = "sent"; self.people[b["to"]]["gift"] = False
        return {"state": self.states[b["id"]]}
    def p_claim(self, b):
        g = next((g for g in self.gifts if g["id"] == b["id"]), None)
        if g: self.gifts.remove(g); self.opened[b["id"]] = (b["key"], g)
        key, g = self.opened.get(b["id"], (None, None))
        if key != b["key"]: raise F.Refused("gone")
        return copy.deepcopy(g)
    def p_recall(self, b):
        for i in b["ids"]:
            if self.states.get(i) in (None, "sent"): self.states[i] = "returned"
        return {"states": {i: self.states[i] for i in b["ids"]}}
    def p_leave(self, b): self.token = None; return {"ok": True}
