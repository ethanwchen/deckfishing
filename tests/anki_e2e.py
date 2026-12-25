"""The game inside real Anki: studying, catches, undo, sync, high tide. See anki_base.py for how to run it."""
from anki_base import *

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
finish()
