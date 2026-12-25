"""Opens the add-on inside real Anki on a throwaway profile, with no visible window. anki_e2e.py plays the game in it and
anki_options.py changes settings and saves; each is its own Anki, so they can run at the same time.
Usage: python tests/anki_e2e.py <empty work dir>     (needs a Python with aqt[qt6] installed)
The offscreen platform has no GPU surface, so pages are composited in software there.
DF_PLATFORM=cocoa DF_FLAGS= runs it in a real window on the real graphics card."""
import json, os, shutil, sys, time
sys.stdout.reconfigure(line_buffering=True)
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
aqt.AnkiApp.KEY = os.environ["ANKI_SINGLE_INSTANCE_KEY"]   # versions before 25.07 do not read the variable, and would talk to an Anki that is already open
aqt.profiles.ProfileManager.setDefaultLang = lambda self, idx=0: self.setLang("en")
import aqt.webview
js_log = []
import aqt.update; aqt.update.prompt_to_update = aqt.update.check_for_update = lambda *a, **k: None   # no update dialog or message during a test
_orig = aqt.webview.AnkiWebPage.javaScriptConsoleMessage
def _msg(self, level, msg, line, src): js_log.append(f"{msg} ({src}:{line})"); return _orig(self, level, msg, line, src)
aqt.webview.AnkiWebPage.javaScriptConsoleMessage = _msg
import aqt.main; aqt.main.AnkiQt.onAppMsg = lambda self, buf: print("ignored open request:", buf)   # macOS can hand our own arguments to the app as files to open
app = aqt._run(argv=["anki", "-b", base, "-p", "User 1"], exec=False)
try: from PyQt6.QtTest import QTest
except ImportError: from PyQt5.QtTest import QTest   # the last Anki builds on Qt 5
mw = aqt.mw
import faulthandler, threading, traceback
faulthandler.dump_traceback_later(100, exit=True, file=sys.__stderr__)          # a stuck dialog must not hang the run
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
def answer(ease=3, secs=7):
    r = mw.reviewer; before = col.db.scalar("select count() from revlog"); until(lambda: r.card and r.state == "question", 8, "question")
    r.card.timer_started = time.time() - secs; r._showAnswer(); until(lambda: r.state == "answer", 5, "answer"); r._answerCard(ease)
    until(lambda: col.db.scalar("select count() from revlog") == before + 1, 5, "revlog"); pump(.12)
def finish():
    bad = [x for x in js_log if ("Deckfishing" in x or "deckfishing" in x) and "Program Info Log: WARNING" not in x]   # old graphics drivers remark on unused shader outputs
    print("\n".join(bad)); check(not bad, "no script errors")
    print(f"{passed} checks passed"); os._exit(0)
