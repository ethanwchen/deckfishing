"""Drives the add-on inside real Anki on a throwaway profile, with no visible window.
Usage: python tests/anki_e2e.py <empty work dir>     (needs a Python with aqt[qt6] installed)
The offscreen platform has no GPU surface, so pages are composited in software there.
DF_PLATFORM=cocoa DF_FLAGS= runs it in a real window on the real graphics card."""
import json, os, shutil, sys, time
os.environ.update(QT_QPA_PLATFORM=os.environ.get("DF_PLATFORM", "offscreen"), ANKI_SINGLE_INSTANCE_KEY=f"deckfishing-{os.getpid()}", QTWEBENGINE_CHROMIUM_FLAGS=os.environ.get("DF_FLAGS", "--disable-gpu-compositing --use-angle=swiftshader --enable-unsafe-swiftshader --ignore-gpu-blocklist"))
work = os.path.abspath(sys.argv[1]); base = os.path.join(work, "base"); shots = os.path.join(work, "shots")
shutil.rmtree(base, ignore_errors=True); os.makedirs(shots, exist_ok=True)
repo = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
import zipfile
package = os.path.join(repo, "dist", "deckfishing.ankiaddon")     # test what players install; run ./build.sh first
with zipfile.ZipFile(package) as z: z.extractall(os.path.join(base, "addons21", "deckfishing"))
if os.environ.get("DF_WITH"):   # another add-on to run beside ours, given as name=path. It may not reach the network from a test
    import socket
    name, path = os.environ["DF_WITH"].split("=", 1); _connect, blocked = socket.socket.connect, []
    with zipfile.ZipFile(path) as z: z.extractall(os.path.join(base, "addons21", name))
    def connect(self, addr):
        if isinstance(addr, tuple) and addr[0] not in ("127.0.0.1", "::1", "localhost"): blocked.append(addr); raise OSError("no network in tests")
        return _connect(self, addr)
    socket.socket.connect = connect
import aqt, aqt.profiles
aqt.profiles.ProfileManager.setDefaultLang = lambda self, idx=0: self.setLang("en")
import aqt.webview
js_log = []
import aqt.update; aqt.update.prompt_to_update = lambda *a, **k: None   # no update dialog during a test
_orig = aqt.webview.AnkiWebPage.javaScriptConsoleMessage
def _msg(self, level, msg, line, src): js_log.append(f"{msg} ({src}:{line})"); return _orig(self, level, msg, line, src)
aqt.webview.AnkiWebPage.javaScriptConsoleMessage = _msg
import aqt.main; aqt.main.AnkiQt.onAppMsg = lambda self, buf: print("ignored open request:", buf)   # macOS can hand our own arguments to the app as files to open
app = aqt._run(argv=["anki", "-b", base, "-p", "User 1"], exec=False)
from PyQt6.QtTest import QTest
mw = aqt.mw
import faulthandler, threading, traceback
faulthandler.dump_traceback_later(150, exit=True, file=sys.__stderr__)          # a stuck dialog must not hang the run
sys.excepthook = lambda *e: (traceback.print_exception(*e), sys.stdout.flush(), os._exit(1))
def pump(s): QTest.qWait(int(s * 1000))
def until(fn, s=15, what=""):
    end = time.time() + s
    while time.time() < end:
        if fn(): return
        pump(.05)
    raise AssertionError("timed out: " + what)
def js(web, code):
    box = []; web.evalWithCallback(code, box.append); until(lambda: box, 10, code[:60]); return box[0]
def shot(name): pump(.4); mw.grab().save(os.path.join(shots, name + ".png"))
passed = 0
def check(ok, what):
    global passed
    print(("ok   " if ok else "FAIL ") + what); assert ok, what; passed += 1

until(lambda: mw.col is not None and mw.state == "deckBrowser", 30, "profile open")
mw.resize(1120, 900); mw.show()
import importlib; A = importlib.import_module("deckfishing"); g = lambda: A.S.game.s
col = mw.col; did = col.decks.id("Physiology"); m = col.models.by_name("Basic")
for d in ("Anatomy", "Biochemistry"): col.decks.id(d)
for i in range(60):
    n = col.new_note(m); n["Front"] = f"Which nerve innervates the diaphragm? ({i})"; n["Back"] = "The phrenic nerve, C3 to C5"; col.add_note(n, did)
conf = col.decks.config_dict_for_deck_id(did); conf["new"]["perDay"] = 500; col.decks.update_config(conf); col.decks.select(did)
mw.reset(); pump(1)
until(lambda: js(mw.web, "!!document.querySelector('.df-bar')"), 15, "lagoon on home"); pump(1.5); shot("1-home")
check(js(mw.web, "document.body.firstElementChild.id") == "df-root", "lagoon sits above the decks")
check(js(mw.web, "getComputedStyle(document.querySelector('.df-bar button')).fontFamily").replace('"', "").startswith("Jersey 15"), "own font applies")
check(js(mw.web, "document.fonts.check('700 18px \"Jersey 15\"')"), "font file served")

mw.moveToState("review"); until(lambda: mw.reviewer.card is not None, 10, "review"); until(lambda: A.scene and A.scene.web.isVisible(), 5, "scene visible"); pump(2); shot("2-review")
js(A.scene.web, "window.ac = new AudioContext(); 1"); pump(.5); check(js(A.scene.web, "ac.state") == "running", "sound can play beside the cards"); js(A.scene.web, "ac.close(); 1")
old = A.scene.web.pos()
def ptr(kind, x, y): js(A.scene.web, f"document.querySelector('#box').dispatchEvent(new PointerEvent('{kind}',{{bubbles:true,screenX:{x},screenY:{y},pointerId:1}}));1"); pump(.15)
ptr("pointerdown", 100, 500); ptr("pointermove", 400, 380); ptr("pointerup", 400, 380); new = A.scene.web.pos()
check((new.x() - old.x(), new.y() - old.y()) == (300, -120), "the scene can be dragged"); A.scene.place(); check(A.scene.web.pos() == new, "and stays where it was put"); shot("2b-dragged")
ptr("pointerdown", 0, 0); ptr("pointermove", -9000, 9000); ptr("pointerup", -9000, 9000); check(A.scene.web.pos() == old, "but never leaves the window")
def answer(ease=3, secs=7):
    r = mw.reviewer; before = col.db.scalar("select count() from revlog"); until(lambda: r.card and r.state == "question", 8, "question")
    r.card.timer_started = time.time() - secs; r._showAnswer(); until(lambda: r.state == "answer", 5, "answer"); r._answerCard(ease)
    until(lambda: col.db.scalar("select count() from revlog") == before + 1, 5, "revlog"); pump(.12)
for i in range(4): answer()
check(g()["today"]["cards"] == 4, "four real answers counted")
check(len(g()["cooler"]) >= 1, "first fish within four cards")
answer(1); check(g()["today"]["cards"] == 5, "Again pays the same as Good")
n = g()["today"]["cards"]; mw.undo(); until(lambda: g()["today"]["cards"] == n - 1, 5, "undo"); mw.reviewer.refresh_if_needed(); check(g()["line"]["debt"] > 0, "undo takes the pull back")
answer(3, .2); check(g()["today"]["cards"] == n - 1, "an instant answer earns nothing")
for i in range(14): answer()
shot("3-review-later")
g()["boss"] = {"sp": "leech", "p": 200.0, "need": 260.0}; answer(); pump(.6); shot("4-boss"); 
for i in range(6): answer()
check(any(f["sp"] == "leech" for f in g()["cooler"]), "legend landed by studying")

mw.moveToState("deckBrowser"); until(lambda: js(mw.web, "!!(document.querySelector('.df-bar') && DF.debug.S)"), 15, "home again"); check(not A.scene.web.isVisible(), "scene hides outside review"); pump(1.5); shot("5-home-after")
js(mw.web, "DF.debug.reveal()"); pump(.6); shot("6-front"); js(mw.web, "document.querySelector('.show').click()"); until(lambda: js(mw.web, "!!document.querySelector('.keep')"), 6, "flip"); pump(1.4); shot("7-back")
t = len(g()["tank"]); js(mw.web, "document.querySelector('.keep').click()"); until(lambda: len(g()["tank"]) == t + 1, 5, "keep"); check(True, "keep moves the fish to the lagoon")
js(mw.web, "DF.debug.close()"); js(mw.web, "DF.debug.shop()"); pump(.5); shot("8-shop")
# a phone review: older than the newest review here, arrives during a sync
cur, cards = g()["cursor"], g()["today"]["cards"]; A.S.sync_start()
old = cur - 60_000; g()["since"] = min(g()["since"], old - 1); cid = col.db.scalar("select id from cards order by id desc limit 1")
col.db.execute("insert into revlog values (?,?,?,?,?,?,?,?,?)", old, cid, -1, 3, 1, 1, 2500, 9000, 1); A.S.sync_end()
check(g()["today"]["cards"] == cards + 1 and g()["cursor"] == cur, "a synced phone review counts once")
A.S.sync_start(); A.S.sync_end(); check(g()["today"]["cards"] == cards + 1, "the next sync does not count it again")
# high tide
col.db.execute("update cards set queue=-1"); col.sched.reset() if hasattr(col.sched, "reset") else None
r = A.S.act("sync", {}); check(r["state"]["today"]["chest"] == 1, "chest washes up when nothing is due")
check(g()["today"]["tide"] >= 1, "and the tide comes in"); check(0 < A.S.view()["dayEnds"] - time.time() <= 86400, "the page knows when the day ends")
from aqt.customstudy import CustomStudy
find = lambda: next((w for w in app.topLevelWidgets() if isinstance(w, CustomStudy) and w.isVisible()), None)
A.S.act("more", {}); until(find, 8, "custom study window"); find().reject(); check(True, "Keep fishing opens Anki's custom study")
caught = g()["stats"]["caught"]; A.S.close(); A.S.open(); check(g()["stats"]["caught"] == caught, "save survives closing the profile")
bad = [x for x in js_log if "Deckfishing" in x or "deckfishing" in x]; print("\n".join(bad)); check(not bad, "no script errors")
print(f"{passed} checks passed"); os._exit(0)
