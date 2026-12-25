"""Options and backups, without Anki."""
import json, os, re, sys, tempfile, time, unittest
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
sys.path.insert(0, os.path.join(ROOT, "addon"))
import engine as E, settings as O

def read(p):
    with open(p, encoding="utf-8") as f: return f.read()
NOW = 1_800_000_000.0
def played(day=100):
    g = E.Game(E.new_state(NOW, 0)); g.s["since"] = 0; g.roll_day(day)
    for i in range(1, 40): g.credit_review(i, i, 8000, NOW, day)
    g.s["friends"] = {"token": "secret"}; return g.s

class Options(unittest.TestCase):
    def test_config_file_and_text_name_every_option(self):
        conf = json.loads(read(os.path.join(ROOT, "addon", "config.json"))); text = read(os.path.join(ROOT, "addon", "config.md"))
        self.assertEqual({k: v for k, v in conf.items() if k != "friends_server"}, {k: o.default for k, o in O.OPTIONS.items()})
        for k in conf: self.assertIn(f"`{k}`", text)
    def test_defaults_are_valid(self):
        for k, o in O.OPTIONS.items(): self.assertTrue(o.ok(o.default), k)
    def test_damaged_values_fall_back(self):
        o = O.read({"volume": "loud", "review_width": 9000, "sky": 3, "sound": 1, "motion": "calm", "hide_key": "rm -rf", "hide_decks": "all"})
        self.assertEqual((o["volume"], o["review_width"], o["sky"], o["sound"], o["motion"], o["hide_key"], o["hide_decks"]), (70, 290, "clock", True, "calm", "Shift+F", []))
    def test_a_bad_change_changes_nothing(self):
        for p in ({}, None, [], {"volume": 101}, {"volume": True}, {"volume": float("nan")}, {"friends_server": "https://evil.test"}, {"sound": True, "sky": "green"}, {"hide_key": "Ctrl+"}):
            with self.assertRaises(E.GameError): O.change({"volume": 5}, p)
    def test_change_keeps_the_rest(self):
        self.assertEqual(O.change({"friends_server": "x", "volume": 5}, {"volume": 33.4, "hide_key": "Ctrl+Shift+F5"}), {"friends_server": "x", "volume": 33, "hide_key": "Ctrl+Shift+F5"})
        self.assertEqual(O.change({}, {"hide_key": ""}), {"hide_key": ""})
    def test_decks(self):
        most = O.Decks.MOST; self.assertEqual(O.change({}, {"hide_decks": [7, 1700000000000, 7]}), {"hide_decks": [7, 1700000000000]}); self.assertEqual(len(O.change({}, {"hide_decks": list(range(1, most + 1))})["hide_decks"]), most)
        for bad in (None, 7, "7", {}, (7,), ["7"], [7.0], [True], [0], [-1], [None], [[7]], [2 ** 53], [float("nan")], list(range(1, most + 2))):
            with self.assertRaises(E.GameError, msg=str(bad)[:40]): O.change({"hide_decks": [3]}, {"hide_decks": bad})
            self.assertEqual(O.read({"hide_decks": bad})["hide_decks"], [])
    def test_the_list_of_decks_is_never_shared(self):
        O.read({})["hide_decks"].append(1); O.defaults({})["hide_decks"].append(1); self.assertEqual((O.read({})["hide_decks"], O.defaults({})["hide_decks"], O.OPTIONS["hide_decks"].default), ([], [], []))
        conf, mine = {"hide_decks": [3]}, [4]; O.read(conf)["hide_decks"].append(9); O.change(conf, {"volume": 5})["hide_decks"].append(9); O.change(conf, {"hide_decks": mine})["hide_decks"].append(9); O.defaults(conf)["hide_decks"].append(9); self.assertEqual((conf, mine), ({"hide_decks": [3]}, [4]))
    def test_defaults_keep_the_server(self): self.assertEqual(O.defaults({"friends_server": "x", "volume": 5})["friends_server"], "x")

class Backups(unittest.TestCase):
    def setUp(self): self.tmp = tempfile.TemporaryDirectory(); self.path = os.path.join(self.tmp.name, "save-User-1-0000abcd.json")
    def tearDown(self): self.tmp.cleanup()
    def test_one_a_day_and_only_the_newest_week(self):
        s = played(); other = os.path.join(self.tmp.name, "save-User-1-0000abce.day-2020-01-01.json"); E.save(other, {})
        for d in range(12): O.back_up(self.path, s, NOW + d * 86400); O.back_up(self.path, dict(s, coins=1), NOW + d * 86400 + 60)
        got = O.days(self.path); self.assertEqual(len(got), 7); self.assertEqual(got, sorted(got, reverse=True)); self.assertTrue(os.path.exists(other))
        self.assertEqual(json.loads(read(got[0]))["coins"], s["coins"])
        self.assertIn(time.strftime("%Y-%m-%d", time.localtime(NOW + 11 * 86400)), got[0])
    def test_round_trip_without_private_things(self):
        s = played(); text = O.pack(s, NOW, 100); self.assertNotIn("secret", text)
        new = O.unpack(text, NOW + 5, 999, 100, {"friends": {"token": "mine"}})
        self.assertEqual((new["coins"], new["tank"], new["cooler"], new["streak"]), (s["coins"], s["tank"], s["cooler"], s["streak"]))
        self.assertEqual((new["friends"], new["cursor"], new["since"], new["recent"]), ({"token": "mine"}, 999, 999, []))
    def test_streak_survives_another_collection(self):
        s = played(100); s["streak"]["n"] = 9
        new = O.unpack(O.pack(s, NOW, 100), NOW + 86400, 1, 2041, {}); self.assertEqual(new["streak"]["day"], 2040)
        g = E.Game(new); g.credit_review(5, 5, 8000, NOW + 86400, 2041); self.assertEqual(g.s["streak"]["n"], 10)
    def test_daily_backup_opens_too(self): self.assertEqual(O.unpack(json.dumps(played()), NOW, 5, 100, {})["cursor"], 5)
    def test_refuses_everything_else(self):
        s = played()
        bad = ["", "[]", "{}", "null", "{\"v\":1}x", json.dumps({"kind": O.KIND}), json.dumps(dict(s, tank=5)), json.dumps(dict(s, tank=[{"id": 1, "sp": "unicorn"}])), json.dumps(dict(s, v=99)), json.dumps(dict(s, coins="many")), " " * (O.MAX_FILE + 1)]
        for t in bad:
            with self.assertRaises(E.GameError, msg=t[:60]): O.unpack(t, NOW, 5, 100, {})

if __name__ == "__main__": unittest.main()
