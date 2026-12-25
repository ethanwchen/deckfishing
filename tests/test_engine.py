import json, os, random, sys, tempfile, unittest
from unittest import mock
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "addon"))
import engine as E

T0 = 1_700_000_000.0
def game(seed=1, **kw):
    g = E.Game(E.new_state(T0, 0), random.Random(seed)); g.s.update(kw); g.roll_day(1); return g
def study(g, n, ms=8000, start=1, now=T0, day=1):
    ev = []
    for i in range(n): ev += g.credit_review(start + i, start + i, ms, now, day)
    return ev
def fish(g, sp="goldfish", **kw):
    f = g._wild(sp, T0); f.update({"m": [None, None], "f": [0, 0], "x": None, "seen": True}, **kw); g.s["tank"].append(f); return f

class Study(unittest.TestCase):
    def test_first_fish_comes_within_three_cards(self):
        self.assertTrue(any(e["k"] == "catch" for e in study(game(), 3)))
    def test_same_review_counts_once(self):
        g = game(); study(g, 5); before = dict(g.s["line"]); study(g, 5)
        self.assertEqual(g.s["line"], before); self.assertEqual(g.s["today"]["cards"], 5)
    def test_late_synced_review_counts_without_moving_cursor_back(self):
        g = game(); g.credit_review(100, 1, 8000, T0, 1); g.credit_review(50, 2, 8000, T0, 1, late=True)
        self.assertEqual((g.s["today"]["cards"], g.s["cursor"]), (2, 100))
    def test_mashing_earns_nothing(self):
        g = game(); study(g, 200, ms=400); self.assertEqual((g.s["stats"]["caught"], g.s["today"]["cards"]), (0, 0))
    def test_walking_away_is_capped(self):
        self.assertEqual(E.review_pull(60_000), E.review_pull(25_000))
        per = [E.review_pull(ms) / ms for ms in range(1000, 60_000, 250)]; self.assertTrue(all(a >= b - 1e-12 for a, b in zip(per, per[1:])), "faster never pays more per second")
    def test_one_card_cannot_be_farmed(self):
        g = game()
        for i in range(50): g.credit_review(i + 1, 7, 8000, T0, 1)
        self.assertEqual(g.s["today"]["cards"], E.SAME_CARD_CAP)
    def test_undo_then_redo_is_not_profit(self):
        a, b = game(3), game(3); study(a, 30); study(b, 30)
        for i in range(10):
            b.undo_reviews({r[0] for r in b.s["recent"][:-1]}); b.credit_review(100 + i, 30, 8000, T0, 1)
        self.assertEqual(a.s["stats"]["caught"], b.s["stats"]["caught"]); self.assertEqual(a.s["today"]["cards"], b.s["today"]["cards"])
    def test_missed_day_halves_streak(self):
        g = game()
        for d in range(1, 11): study(g, 1, start=d * 100, day=d)
        self.assertEqual(g.s["streak"]["n"], 10); g.s["shields"] = 0; study(g, 1, start=5000, day=13); self.assertEqual(g.s["streak"]["n"], 6)

class Fish(unittest.TestCase):
    def test_boss_lands_and_never_escapes(self):
        g = game(); g.s["boss"] = {"sp": "leech", "p": 0.0, "need": E.BOSS_PULL}; ev = study(g, 40)
        self.assertIn("boss_landed", [e["k"] for e in ev]); self.assertIn("leech", [f["sp"] for f in g.s["cooler"]])
    def test_rare_is_guaranteed_in_time(self):
        g = game(5); gap = worst = 0
        for _ in range(3000):
            f = g._bite(T0); g.s["cooler"].clear(); gap = 0 if E.FISH[f["sp"]]["r"] >= 2 else gap + 1; worst = max(worst, gap)
        self.assertLessEqual(worst, 24)
    def test_bait_runs_out_back_to_worms(self):
        g = game(baitSel="cricket", bait={"cricket": 2}); g._bite(T0); g._bite(T0)
        self.assertEqual((g.s["baitSel"], g.s["bait"]["cricket"]), ("worm", 0))
    def test_hidden_fish_reveals_nothing(self):
        g = game(); f = g._bite(T0); shown = g.view(T0)["cooler"][0]
        self.assertEqual(set(shown), {"id", "seen", "sp", "gen", "x", "lucky"}); g.act("reveal", {"id": f["id"]}, T0, 1); self.assertIn("value", g.view(T0)["cooler"][0])
    def test_full_lagoon_refuses_and_keeps_fish(self):
        g = game(); 
        while len(g.s["tank"]) < g.slots(): fish(g)
        f = g._bite(T0)
        with self.assertRaises(E.GameError): g.act("keep", {"id": f["id"]}, T0, 1)
        self.assertIn(f, g.s["cooler"])
    def test_selling_same_fish_twice_pays_once(self):
        g = game(); f = fish(g); c = g.s["coins"]; v = E.value(f)
        g.act("sell", {"ids": [f["id"], f["id"]]}, T0, 1); g.act("sell", {"ids": [f["id"]]}, T0, 1); self.assertEqual(g.s["coins"], c + v)

class Money(unittest.TestCase):
    def test_no_income_once_hungry(self):
        g = game(); g.tick(T0 + 3 * E.HOUR); a = g.s["purse"]; g.tick(T0 + 90 * E.HOUR); self.assertEqual(g.s["purse"], a)
    def test_ticking_often_equals_ticking_once(self):
        a, b = game(), game(); a.tick(T0 + 7200)
        for i in range(1, 121): b.tick(T0 + i * 60)
        self.assertAlmostEqual(a.s["purse"], b.s["purse"], 6)
    def test_clock_set_back_then_forward_pays_no_extra(self):
        g = game(); g.tick(T0 + 3600); a = g.s["purse"]; g.tick(T0); g.tick(T0 + 3600); self.assertLessEqual(g.s["purse"], a + 1e-6)
    def test_cannot_overspend(self):
        g = game(coins=5)
        for a, p in [("buy_bait", {"id": "cricket"}), ("upgrade", {"id": "rod"}), ("travel", {"id": "river"}), ("decor", {"id": "grass"})]:
            with self.assertRaises(E.GameError): g.act(a, p, T0, 1)
        self.assertEqual(g.s["coins"], 5)
    def test_waters_open_in_order(self):
        g = game(coins=10**9)
        with self.assertRaises(E.GameError): g.act("travel", {"id": "sea"}, T0, 1)
    def test_chest_once_a_day_and_only_when_done(self):
        g = game(); study(g, 12); g.offer_chest(3)
        with self.assertRaises(E.GameError): g.act("chest", {}, T0, 1)
        g.offer_chest(0); r = g.act("chest", {}, T0, 1); g.offer_chest(0); self.assertGreaterEqual(E.FISH[g._find("cooler", r["fish"])["sp"]]["r"], 2)
        with self.assertRaises(E.GameError): g.act("chest", {}, T0, 1)

class Breeding(unittest.TestCase):
    def test_two_carriers_give_about_a_quarter(self):
        g = game(9); a, b = fish(g, m=["gold", None]), fish(g, m=[None, "gold"]); n = sum(E.morph_of(g._child(a, b, T0)) == "gold" for _ in range(4000))
        self.assertAlmostEqual(n / 4000, .25, delta=.035)
    def test_fins_follow_parents(self):
        g = game(); a, b = fish(g, f=[1, 1]), fish(g, f=[0, 0]); self.assertTrue(all(sum(g._child(a, b, T0)["f"]) == 1 for _ in range(50)))
    def test_every_hybrid_is_reachable(self):
        g = game()
        for h in [f for f in E.CAT["fish"] if f.get("parents")]:
            a, b = (fish(g, s) for s in h["parents"]); self.assertIn(h["id"], {g._child(a, b, T0)["sp"] for _ in range(60)})
    def test_galaxy_is_reachable(self):
        g = game(2); a, b = fish(g, m=["gold", "gold"]), fish(g, m=["neon", "neon"]); self.assertIn("galaxy", {E.morph_of(g._child(a, b, T0)) for _ in range(80)})
    def test_egg_hatches_only_after_study(self):
        g = game(coins=9999); a, b = fish(g), fish(g); g.act("breed", {"a": a["id"], "b": b["id"]}, T0, 1); e = g.s["eggs"][0]["id"]
        with self.assertRaises(E.GameError): g.act("hatch", {"id": e}, T0, 1)
        study(g, 40); r = g.act("hatch", {"id": e}, T0, 1); self.assertEqual(g._find("cooler", r["fish"])["gen"], 1)
    def test_cannot_breed_with_itself_or_a_legend(self):
        g = game(coins=9999); a, l = fish(g), fish(g, "leech")
        for b in (a, l):
            with self.assertRaises(E.GameError): g.act("breed", {"a": a["id"], "b": b["id"]}, T0, 1)

class Saves(unittest.TestCase):
    def test_round_trip_and_backup(self):
        with tempfile.TemporaryDirectory() as d:
            p = os.path.join(d, "s.json"); g = game(coins=77); E.save(p, g.s); g.s["coins"] = 78; E.save(p, g.s); self.assertEqual(E.load(p, T0, 0)["coins"], 78)
            
            with open(p, "w") as f: f.write("{broken")
            self.assertEqual(E.load(p, T0, 0)["coins"], 77); self.assertTrue(any("damaged" in n for n in os.listdir(d)))

class Mutants(unittest.TestCase):
    def test_wild_rate_and_worth(self):
        g = game(); L = [g._wild("perch", T0) for _ in range(5000)]; n = [f for f in L if f["x"]]
        self.assertTrue(150 < len(n) < 260, len(n)); self.assertFalse({f["x"] for f in n} & {"glitch", "void"})
        self.assertEqual({f["x"] for f in n}, {m for m in E.MUTANTS if E.MUTANTS[m]["w"]})
        f = fish(g, size=9.0); v = E.value(f); f["x"] = "magma"; self.assertGreater(E.value(f), v * 4)
    def test_lucky_card_always_comes_in_time(self):
        for seed in range(5):
            g = game(seed)
            with mock.patch.object(E, "LUCKY", 0): ev = study(g, E.LUCKY_PITY)
            L = [e for e in ev if e["k"] == "lucky"]
            self.assertEqual(len(L), 1); self.assertGreaterEqual(L[0]["r"], 2); self.assertTrue(L[0]["x"])
    def test_undo_cannot_reroll_a_lucky_card(self):
        g = game(); study(g, 40); before = g.s["sinceLucky"]
        for i in range(20): g.undo_reviews({r[0] for r in g.s["recent"][:-1]}); g.credit_review(1000 + i, 40, 8000, T0, 1)
        self.assertEqual(g.s["sinceLucky"], before)
    def test_children_can_take_after_a_mutant(self):
        g = game(); a, b = fish(g, x="slime"), fish(g); n = sum(g._child(a, b, T0)["x"] == "slime" for _ in range(1000)); self.assertTrue(290 < n < 410, n)
    def test_journal_remembers_and_old_saves_still_work(self):
        g = game(); f = g._wild("perch", T0); f["x"] = "slime"; self.assertTrue(g._meet(f)["newMutant"]); self.assertFalse(g._meet(f)["newMutant"])
        old = fish(g); del old["x"]; E.value(old); g._child(old, old, T0); g.view(T0)

class Rods(unittest.TestCase):
    def test_every_rod_brings_more_luck(self):
        g = game(); last = None
        for lv in range(len(E.UP["rod"]["costs"]) + 1):
            g.s["up"]["rod"] = lv; o = g.odds(); self.assertAlmostEqual(sum(o["now"]["r"]), 100, delta=.3)
            if last: self.assertEqual(last["next"], o["now"]); self.assertTrue(all(a > b for a, b in zip(o["now"]["r"][1:], last["now"]["r"][1:]))); self.assertGreater(o["now"]["x"], last["now"]["x"])
            last = o
        self.assertIsNone(last["next"]); self.assertEqual(len(E.UP["rod"]["tiers"]), len(E.UP["rod"]["costs"]) + 1)

class Reel(unittest.TestCase):
    def test_reel_lands_doubles(self):
        g = game(4); g.s["up"]["hook"] = 6; ev = [e for e in study(g, 2000) if e["k"] == "catch"]; n = sum(e.get("double", False) for e in ev)
        self.assertTrue(.22 < n / (len(ev) - n) < .39, n); self.assertFalse(any(e.get("double") for e in study(game(4), 500)))

class Tide(unittest.TestCase):
    def test_starts_after_the_usual_and_stops_at_five(self):
        g = game(); g.s["days"] = [30, 50, 40]; self.assertEqual(g.usual(), 40); ev = study(g, 39); self.assertEqual(g.s["today"]["tide"], 0)
        ev = [e for e in study(g, 300, start=500) if e["k"] == "tide"]; self.assertEqual([e["lv"] for e in ev], [1, 2, 3, 4, 5]); self.assertEqual(g.s["pearls"], sum(E.TIDE["pearls"]))
    def test_starts_when_due_cards_are_done(self):
        g = game(); study(g, 12); g.offer_chest(3); self.assertEqual(g.s["today"]["tide"], 0); g.offer_chest(0); self.assertEqual(g.s["today"]["tide"], 1); g.offer_chest(0); self.assertEqual(g.s["pearls"], 1)
    def test_undo_does_not_pay_a_level_twice(self):
        g = game(); study(g, 50); p = g.s["pearls"]
        for i in range(15): g.undo_reviews({r[0] for r in g.s["recent"][:-1]}); g.credit_review(900 + i, 50, 8000, T0, 1)
        self.assertEqual(g.s["pearls"], p)
    def test_tide_fish_only_bite_at_high_tide(self):
        g = game(); g.s["days"] = [9999] * 3; study(g, 1500); L = lambda: {f["sp"] for f in g.s["cooler"]} & {f["id"] for f in E.TIDE_FISH}
        self.assertFalse(L()); g.s["today"]["tide"] = 5; study(g, 1500, start=5000); self.assertGreaterEqual(len(L()), 3)
    def test_usual_follows_the_player(self):
        g = game()
        for d in range(1, 6): study(g, 90, start=d * 1000, day=d)
        g.roll_day(6); self.assertEqual(g.usual(), 90)
    def test_the_top_never_runs_away(self):
        """Somebody who goes for level five every single day needs the same number of cards in month two as in month one."""
        for goal in (40, 100, 400):
            g, need = game(), []; g.s["days"] = [goal] * 14; rid = 1
            for d in range(2, 32):
                n = 0; g.roll_day(d)
                while g.s["today"]["tide"] < 5: rid += 1; n += 1; g.credit_review(rid, n, 8000, T0, d)
                need.append(n)
            self.assertEqual(len(set(need)), 1, (goal, need)); self.assertLessEqual(need[0], goal + 140)
    def test_a_heavier_habit_is_learned(self):
        g = game(); g.s["days"] = [40] * 14
        for d in range(1, 40): study(g, 300, start=d * 1000, day=d)
        self.assertGreater(g.usual(), 180)
    def test_steps_and_goals_fit_the_player(self):
        for usual, at, cards in ((30, [0, 4, 10, 18, 28], 30), (100, [0, 10, 25, 45, 70], 100), (400, [0, 20, 50, 90, 140], 200)):
            g = game(); g.s["days"] = [usual] * 14; g.roll_day(9); self.assertEqual((g.view(T0)["tide"]["at"], g.s["today"]["goals"][0]["n"]), (at, cards))
    def test_a_day_from_an_older_version_goes_on(self):
        g = game(); g.roll_day(1); del g.s["today"]["at"]; study(g, 200); self.assertEqual(g.s["today"]["tide"], 5); self.assertEqual(g.view(T0)["tide"]["at"], E.TIDE["at"])

class Streaks(unittest.TestCase):
    def test_rain_check_saves_a_streak(self):
        g = game()
        g.s["shields"] = 0
        for d in range(1, 6): study(g, 1, start=d * 100, day=d)
        self.assertEqual((g.s["streak"]["n"], g.s["shields"]), (5, 1)); study(g, 1, start=5000, day=7); self.assertEqual((g.s["streak"]["n"], g.s["shields"]), (6, 0)); study(g, 1, start=6000, day=9); self.assertEqual(g.s["streak"]["n"], 4)
    def test_one_rain_check_covers_a_weekend(self):
        for missed, left, n in ((1, 1, 9), (2, 1, 9), (3, 0, 9), (4, 0, 9), (5, 2, 5)):
            g = game(); g.s["streak"] = {"day": 10, "n": 8, "best": 8}; g.s["shields"] = 2; study(g, 1, day=11 + missed); self.assertEqual((g.s["shields"], g.s["streak"]["n"]), (left, n), missed)
    def test_weekends_off_never_break_a_streak(self):
        g = game(); days = [d for d in range(1, 120) if d % 7 < 5]
        for d in days: study(g, 1, start=d * 100, day=d)
        self.assertEqual(g.s["streak"]["n"], len(days))
    def test_gifts_come_once(self):
        g = game(); g.s["streak"]["n"] = 7; g.act("streak", {"n": 7}, T0, 1); self.assertIn("party", g.s["own"]["hat"]); self.assertEqual(g.s["pearls"], 5)
        for n in (7, 14, 5):
            with self.assertRaises(E.GameError): g.act("streak", {"n": n}, T0, 1)
    def test_roll_grows_without_rushing(self):
        g = game(); ev = []
        for i in range(30): ev += g.credit_review(1000 + i * 150_000, i, 8000, T0, 1)
        self.assertEqual([e["n"] for e in ev if e["k"] == "roll"], [10, 25]); self.assertAlmostEqual(g.s["recent"][-1][3], E.review_pull(8000) * 1.10, 2)
        g.credit_review(1000 + 40 * 150_000, 99, 8000, T0, 1); self.assertEqual(g.s["roll"]["n"], 1)

class Shop(unittest.TestCase):
    def test_style(self):
        g = game(coins=300); self.assertTrue(g.act("style", {"kind": "hat", "id": "beanie"}, T0, 1)["new"]); self.assertEqual((g.s["coins"], g.s["wear"]["hat"]), (0, "beanie"))
        g.act("style", {"kind": "hat", "id": ""}, T0, 1); g.act("style", {"kind": "hat", "id": "beanie"}, T0, 1); self.assertEqual(g.s["coins"], 0)
        for i in ("wizard", "party", "tophat", "nope"):
            with self.assertRaises(E.GameError): g.act("style", {"kind": "hat", "id": i}, T0, 1)
    def test_market_is_fair_and_steady(self):
        for d in range(1, 80):
            g = game(d, coins=10**9); g.s["locs"] = E.LOC_ORDER[:1 + d % 6]; g.roll_day(d + 1); M = g.market(); n = g.s["nextId"]; self.assertEqual(M, g.market()); self.assertEqual(n, g.s["nextId"]); self.assertEqual(len(M), 4)
            for o in M:
                if o["kind"] == "fish": self.assertGreater(o["cost"], o["fish"]["value"])
                g.act("market", {"id": o["id"]}, T0, d + 1)
                with self.assertRaises(E.GameError): g.act("market", {"id": o["id"]}, T0, d + 1)
            self.assertEqual(len(g.s["cooler"]), 2); json.dumps(g.view(T0))
    def test_shields_have_a_limit(self):
        g = game(pearls=50, shields=0); g.act("shield", {}, T0, 1); g.act("shield", {}, T0, 1); self.assertEqual(g.s["pearls"], 30)
        with self.assertRaises(E.GameError): g.act("shield", {}, T0, 1)

class Characters(unittest.TestCase):
    def test_paid_and_earned(self):
        g = game(coins=500); self.assertTrue(g.act("char", {"id": "duck"}, T0, 1)["new"]); self.assertEqual((g.s["coins"], g.s["char"]), (100, "duck"))
        g.act("char", {"id": "otter"}, T0, 1); g.act("char", {"id": "duck"}, T0, 1); self.assertEqual(g.s["coins"], 100)
        with self.assertRaises(E.GameError): g.act("char", {"id": "frog"}, T0, 1)
        g.s["streak"]["best"] = 7; g.act("char", {"id": "frog"}, T0, 1); self.assertEqual(g.s["char"], "frog")
        self.assertEqual(sum(c["have"] for c in g.view(T0)["chars"]), 3)

class Presents(unittest.TestCase):
    def test_fish_goes_and_comes_back_unchanged(self):
        g = game(); a = fish(g, name="Bob"); b = fish(g); before = json.dumps(a); it = g.gift_take(fish=a["id"]); self.assertNotIn(a, g.s["tank"]); g.gift_back(it)
        self.assertEqual(json.dumps(g._find("cooler", a["id"])), before); self.assertEqual(g.gift_take(fish=a["id"])["fish"], a); self.assertIn(b, g.s["tank"])
        with self.assertRaises(E.GameError): g.gift_take(fish=a["id"])
    def test_unflipped_fish_stays(self):
        g = game(); f = g._bite(T0)
        with self.assertRaises(E.GameError): g.gift_take(fish=f["id"])
        self.assertIn(f, g.s["cooler"])
    def test_bait_bundle(self):
        g = game(baitSel="cricket", bait={"cricket": 5}); it = g.gift_take(bait="cricket"); self.assertEqual((g.s["bait"]["cricket"], g.s["baitSel"]), (0, "worm"))
        for b in ("cricket", "worm", "nope"):
            with self.assertRaises(E.GameError): g.gift_take(bait=b)
        g.gift_back(it); self.assertEqual(g.s["bait"]["cricket"], 5)
    def test_received_fish_is_a_face_down_catch(self):
        g, h = game(), game(2); a = fish(g, "koi", x="slime", name="Bob"); n = h.s["stats"]["caught"]; c = h.s["today"]["caught"]
        r = h.gift_open({"kind": "fish", "fish": E.check_fish(a)}, "Ada", T0); shown = h.view(T0)["cooler"][0]; self.assertEqual((shown["id"], shown["seen"], shown["from"]), (r["fish"], False, "Ada")); self.assertNotIn("q", shown)
        self.assertEqual((h.s["stats"]["caught"], h.s["today"]["caught"]), (n, c)); self.assertTrue(h.act("reveal", {"id": r["fish"]}, T0, 1)["newMutant"]); f = h.view(T0)["cooler"][0]
        self.assertEqual((f["value"], f["from"], f["name"]), (E.value(a), "Ada", "")); h.act("keep", {"id": f["id"]}, T0, 1); h.act("sell", {"ids": [f["id"]]}, T0, 1)
    def test_page_cannot_make_presents(self):
        for a in ("gift_open", "gift_back", "gift_take", "haul_open"):
            with self.assertRaises(E.GameError): game().act(a, {}, T0, 1)
    def test_haul_chest(self):
        g = game(); c = g.s["coins"]; r = g.haul_open(T0); self.assertEqual(g.s["coins"], c + r["coins"]); self.assertGreaterEqual(E.FISH[g._find("cooler", r["fish"])["sp"]]["r"], 2)
    def test_week_counts_study_and_starts_over_on_monday(self):
        g = game(); study(g, 5); self.assertEqual(g.week_cards(T0), 5); g.undo_reviews({r[0] for r in g.s["recent"][:-1]}); self.assertEqual(g.week_cards(T0), 4)
        later = T0 + 7 * 86400; self.assertEqual(g.week_cards(later), 0); study(g, 2, start=100, now=later, day=8); self.assertEqual(g.week_cards(later), 2)
        self.assertEqual([E.week_key(t) for t in (1798113600, 1798934400, 1799020800)], ["2026-W52", "2026-W53", "2027-W01"])
    def test_sure_save_writes_the_backup_too(self):
        with tempfile.TemporaryDirectory() as d:
            p = os.path.join(d, "s.json"); g = game(coins=1); E.save(p, g.s); g.s["coins"] = 2; E.save(p, g.s, sure=True); self.assertEqual((E.load(p, T0, 0)["coins"], E.load(p + ".bak", T0, 0)["coins"]), (2, 2))

if __name__ == "__main__": unittest.main()
