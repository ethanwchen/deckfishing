"""Plays the game with a simple greedy player to check pacing. Usage: simulate.py [cards per day] [days]"""
import os, random, sys
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "addon"))
import engine as E
cards, days = int(sys.argv[1]) if len(sys.argv) > 1 else 100, int(sys.argv[2]) if len(sys.argv) > 2 else 90
rng = random.Random(4)
now, rid = 1.7e9, 1
g = E.Game(E.new_state(now, 0), rng)
for d in range(days):
    now = 1.7e9 + d * 86400
    for a in range(cards):
        now += 9; rid += 1
        g.credit_review(rid, a, int(rng.lognormvariate(2, .6) * 1000), now, d)
    s = g.s
    def act(a, **p):
        try: g.act(a, p, now, d); return True
        except E.GameError: return False
    g.offer_chest(0); act("chest"); act("collect")
    for x in ("cards", "min", "caught"): act("goal", id=x)
    act("reveal_all")
    # keep the most valuable fish, sell the rest
    pool = sorted(s["cooler"] + s["tank"], key=E.value, reverse=True)
    keep = pool[:g.slots()]
    act("sell", ids=[f["id"] for f in pool[g.slots():]])
    for f in list(s["cooler"]):
        act("keep", id=f["id"])
    bought = []
    if len(s["locs"]) < 6 and act("travel", id=E.LOC_ORDER[len(s["locs"])]): bought.append(s["loc"])
    for u in ("tank", "rod", "hook"):
        c = E.UP[u]["costs"]; lv = s["up"][u]
        nxt = E.CAT["locs"][len(s["locs"])]["cost"] if len(s["locs"]) < 6 else 1e9
        if lv < len(c) and c[lv] < nxt * .6 and act("upgrade", id=u): bought.append(f"{u}{lv+1}")
    if bought or d % 10 == 0:
        print(f"day {d+1:3} coins {s['coins']:7,} income/h {g.income():7.1f} caught {s['stats']['caught']:5} dex {len(s['dex']):2}  {' '.join(bought)}")
