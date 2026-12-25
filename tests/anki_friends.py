"""Friends inside real Anki on a throwaway profile, against pretend friends behind a real local HTTP server.
Usage: python tests/anki_friends.py <empty work dir>     (needs a Python with aqt[qt6] installed; run ./build.sh first)"""
import http.server, json, os, shutil, sys, threading, time, zipfile
os.environ.update(QT_QPA_PLATFORM="offscreen", ANKI_SINGLE_INSTANCE_KEY=f"deckfishing-{os.getpid()}", QTWEBENGINE_CHROMIUM_FLAGS="--disable-gpu-compositing --use-angle=swiftshader --enable-unsafe-swiftshader --ignore-gpu-blocklist")
repo = os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."); base = os.path.join(os.path.abspath(sys.argv[1]), "base")
shutil.rmtree(base, ignore_errors=True); addon = os.path.join(base, "addons21", "deckfishing")
with zipfile.ZipFile(os.path.join(repo, "dist", "deckfishing.ankiaddon")) as z: z.extractall(addon)
sys.path[:0] = [os.path.join(repo, "addon"), os.path.join(repo, "tools")]
import friends as F
from fake_friends import Fake
FAKE, HANG, SEEN = Fake(), threading.Event(), []
class H(http.server.BaseHTTPRequestHandler):
    def log_message(self, *a): pass
    def do_POST(self):
        body = json.loads(self.rfile.read(int(self.headers["Content-Length"]))); SEEN.append(self.path)
        if HANG.is_set(): time.sleep(60)
        try: st, r = 200, FAKE.call("", self.path[4:], body, self.headers["Authorization"][7:])
        except F.Refused as e: st, r = 409, {"error": str(e)}
        except F.Unknown: st, r = 401, {"error": "who"}
        except F.Offline: st, r = 503, {"error": "busy"}
        self.send_response(st); self.end_headers(); self.wfile.write(json.dumps(r).encode())
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 8794), H); threading.Thread(target=srv.serve_forever, daemon=True).start()
import aqt, aqt.profiles, aqt.update, aqt.main
aqt.profiles.ProfileManager.setDefaultLang = lambda self, idx=0: self.setLang("en"); aqt.update.prompt_to_update = lambda *a, **k: None
aqt.main.AnkiQt.onAppMsg = lambda self, buf: None
app = aqt._run(argv=["anki", "-b", base, "-p", "User 1"], exec=False)
from PyQt6.QtTest import QTest
mw = aqt.mw
import faulthandler, importlib, traceback
faulthandler.dump_traceback_later(100, exit=True, file=sys.__stderr__); sys.excepthook = lambda *e: (traceback.print_exception(*e), sys.stdout.flush(), os._exit(1))
def pump(s): QTest.qWait(int(s * 1000))
def until(fn, s=15, what=""):
    end = time.time() + s
    while time.time() < end:
        if fn(): return
        pump(.05)
    raise AssertionError("timed out: " + what)
def js(code, web=None):
    box = []; (web or mw.web).evalWithCallback(code, box.append); until(lambda: box, 10, code[:60]); return box[0]
def check(ok, what): print(("ok   " if ok else "FAIL ") + what, flush=True); assert ok, what
until(lambda: mw.col is not None and mw.state == "deckBrowser", 30, "profile open"); mw.resize(1100, 900); mw.show()
A = importlib.import_module("deckfishing"); did = mw.col.decks.id("Physiology"); m = mw.col.models.by_name("Basic")
for i in range(5): n = mw.col.new_note(m); n["Front"] = str(i); n["Back"] = "x"; mw.col.add_note(n, did)
mw.col.decks.select(did); mw.reset()
def home(): until(lambda: js("!!(document.querySelector('.df-bar') && window.DF && DF.call)"), 20, "lagoon")
pump(1.5); home(); check("friendsOn" not in A.S.view(), "without an address there is nothing to see")
mw.addonManager.writeConfig("deckfishing", dict(A.config(), friends_server="http://127.0.0.1:8794")); mw.deckBrowser.refresh(); pump(1.5); home()
check(A.S.view().get("friendsOn") and "friends" not in A.S.view() and not SEEN, "with one there is an offer, and still no request")
from PyQt6.QtCore import QPoint, Qt; from PyQt6.QtWidgets import QApplication
def keys(text): QTest.keyClicks(mw.web.focusProxy(), text); pump(.3)
def there(sel): until(lambda: js(f"!!document.querySelector('{sel}')"), 12, sel)
mw.activateWindow(); mw.web.setFocus(); js("document.querySelector('#df-pals').click()"); there("input[name=name]"); js("document.querySelector('input[name=name]').focus()"); keys("Tester a"); check(js("document.querySelector('input[name=name]').value") == "Tester a" and mw.state == "deckBrowser", "typing a name reaches the field and not Anki's shortcuts")
js("DF.debug.close()"); pump(.5); real = "DF.friends"; js("window.realFriends=DF.friends; 1")
js("window.got=[]; DF.friends=(m)=>got.push(m); 1"); last = lambda: json.loads(js("JSON.stringify(got[got.length-1]||null)"))
def act(a, **p):
    n = js("got.length"); js(f"window.direct=null; window.pycmd('deckfish:'+JSON.stringify({{a:'{a}',p:{json.dumps(p)}}}),(r)=>{{window.direct=r}}); 1"); until(lambda: js("!!direct"), 5, "direct answer"); d = json.loads(js("JSON.stringify(direct)"))
    if d["ok"] and d["res"].get("wait"): until(lambda: js("got.length") > n, 10, a); return last()
    return d
m = act("fr_join", name="Tester"); check(m["ok"] and len(m["state"]["friends"]["list"]) == 4, "joining from the page"); check(A.S.game.s["friends"]["token"] not in json.dumps(m), "the page never gets the token")
js("DF.friends=realFriends; 1"); mw.deckBrowser.refresh(); pump(1.5); home(); js("document.querySelector('#df-pals').click()"); there(".fr-list, .fr-add"); QApplication.clipboard().setText("before"); pump(.8); at = json.loads(js("(()=>{const e=document.querySelector('.copy');e.scrollIntoView({block:'center'});const r=e.getBoundingClientRect();return JSON.stringify([r.x+r.width/2,r.y+r.height/2])})()")); QTest.mouseClick(mw.web.focusProxy(), Qt.MouseButton.LeftButton, pos=QPoint(round(at[0]), round(at[1]))); pump(.8); check(QApplication.clipboard().text().replace(" ", "") == A.S.view()["friends"]["code"].replace(" ", ""), "copy puts the code on the clipboard")
js("DF.debug.close(); DF.debug.pals.visit(DF.debug.S.friends.list[0]); 1"); until(lambda: js("!!(DF.debug.pals.away && !DF.debug.pals.sailing)"), 20, "arrive"); pump(.5); mw.web.setFocus(); QTest.keyClick(mw.web.focusProxy(), Qt.Key.Key_Escape); until(lambda: js("!DF.debug.pals.away && !DF.debug.pals.sailing"), 20, "Escape rows home"); check(True, "a visit, and Escape rows home")
js("window.got=[]; DF.friends=(m)=>got.push(m); 1")
m = act("fr_visit", code=Fake.CUTTLE); check(len(m["res"]["lagoon"]["fish"]) == 18, "a visit")
g = A.S.game; f = g._wild("koi", time.time()); f["seen"] = True; g.s["tank"].append(f); m = act("fr_gift", to=Fake.JUNE, fish=f["id"], note="exam"); check(m["ok"] and f not in g.s["tank"], "a gift")
m = act("fr_claim", id=f"{1:032x}"); check(m["ok"] and g.s["cooler"][-1]["from"] == "Cuttlefish Dana" and m["state"]["cooler"][-1]["from"] == "Cuttlefish Dana", "a present opened")
check("typo" in act("fr_add", code="AAAAAAA3")["msg"], "a typo is caught here")
mw.moveToState("review"); until(lambda: mw.reviewer.card is not None, 10, "review"); pump(1); n = len(SEEN)
out = []; mw.web.evalWithCallback("new Promise(ok=>pycmd('deckfish:'+JSON.stringify({a:'fr_remove',p:{code:'%s'}}),ok)).then(r=>{window.card=r});1" % Fake.JUNE, out.append); until(lambda: js("!!window.card"), 5, "card"); check(js("card.ok") is False and len(SEEN) == n, "a script in a card cannot touch friends")
for _ in range(3): mw.reviewer._showAnswer(); pump(.2); mw.reviewer._answerCard(3); pump(.3)
check(len(SEEN) == n, "studying asks the server nothing"); mw.moveToState("deckBrowser"); pump(1.5); home()
HANG.set(); A.F.next = -1e9; t = time.time(); r = A.S.act("sync", {}); check(time.time() - t < .2 and r["ok"], "a silent server does not hold up the lagoon"); until(lambda: len(SEEN) > n, 5, "request")
t = time.time(); A.S.close(); check(time.time() - t < .2, "or closing the profile"); A.S.open(); check(A.F.joined(), "and the player is still joined")
err = os.path.join(base, "logs", "addons", "deckfishing", "deckfishing.log"); text = open(err).read() if os.path.exists(err) else ""; check(not text.strip(), "nothing in the log" + text)
A.F.next = -1e9; A.S.act("sync", {}); pump(.3); print("closing"); sys.stdout.flush(); t = time.time(); mw.unloadProfileAndExit(); app.exec(); print(f"ok   Anki closes in {time.time() - t:.1f}s with a request hanging", flush=True)
