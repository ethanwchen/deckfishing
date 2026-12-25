"""Settings, the shortcut, saved copies and backups inside real Anki. See anki_base.py for how to run it."""
from anki_base import *

mw.moveToState("review"); until(lambda: A.scene and A.scene.web.isVisible(), 10, "scene visible")
for i in range(6): answer()
mw.moveToState("deckBrowser"); until(lambda: js(mw.web, "!!(document.querySelector('.df-bar') && DF.debug.S)"), 15, "home")
# options: changed from the page, stored in Anki's config, felt by the review box
def lag(a, p=None): return json.loads(json.dumps(A.S.act(a, p or {})))
page = lambda a, p: js(mw.web, "window.__r=null; pycmd('deckfish:'+" + json.dumps(json.dumps({"a": a, "p": p})) + ", (r) => { window.__r = JSON.stringify(r); }); 1")
page("set", {"review_width": 400, "review_corner": "top-right", "review_sound": True, "volume": 41}); until(lambda: js(mw.web, "window.__r"), 5, "answer to set")
check(json.loads(js(mw.web, "window.__r"))["state"]["opts"]["volume"] == 41 and mw.addonManager.getConfig("deckfishing")["volume"] == 41, "an option is stored in Anki's config")
check("friends_server" not in (mw.addonManager.addonMeta("deckfishing").get("config") or {}), "the server address is not frozen by saving an option")
check(lag("set", {"volume": 999})["ok"] is False and A.options()["volume"] == 41, "a bad value is refused")
mw.moveToState("review"); until(lambda: A.scene.web.isVisible(), 8, "scene again"); w = A.scene.web
check(w.width() == 400 and w.pos().y() < mw.height() / 3 and w.pos().x() > mw.width() / 3, "width and corner apply")
state = lambda: A.scene.state()
from aqt import gui_hooks as hooks
check(state()["sound"] and not state()["talking"], "sound beside the cards is on"); A.on_talk(True); check(state()["talking"], "it knows when a card speaks"); answer(); check(not state()["talking"], "and when it stops")
from aqt.qt import QShortcut
press = lambda: next(k for k in mw.findChildren(QShortcut) if k.key().toString() == "Shift+F").activated.emit()
press(); pump(.2); check(not w.isVisible() and not A.options()["review_scene"], "the shortcut hides the scene"); press(); pump(.2); check(w.isVisible(), "and brings it back")
A.set_options({"motion": "calm"}); until(lambda: js(A.scene.web, "!!(window.DF && DF.calm)"), 8, "calm"); check(True, "calm motion reaches the review box"); A.set_options({"motion": "auto"})
# decks without the scene. Mix has two cards of its own and two in a subdeck; Cram is a filtered deck with the ones of the subdeck
from aqt.qt import QApplication, QMenu, QPoint, Qt as Q
def cards_in(name, n):
    did = col.decks.id(name)
    for i in range(n): note = col.new_note(m); note["Front"] = f"{name} {i}"; note["Back"] = "back"; col.add_note(note, did)
    return did
mix, sub, far = cards_in("Mix", 2), cards_in("Mix::Sub & <b>bold</b>", 2), cards_in("Mixed drinks", 1); w = A.scene.web
def study(did):
    mw.moveToState("deckBrowser"); pump(1)     # the list of decks is drawn a moment later, and would land on top of the cards
    col.decks.select(did); mw.moveToState("review"); until(lambda: mw.reviewer.card and mw.reviewer.state == "question", 8, "question"); pump(1)     # the page of the cards loads too
study(mix); check(w.isVisible(), "with no deck chosen it shows"); A.set_options({"hide_decks": [mix]}); check(not w.isVisible(), "choosing the deck hides it at once"); study(sub); check(not w.isVisible(), "also with a subdeck"); study(far); check(w.isVisible(), "but not with a deck that only sounds like it")
study(mix); A.set_options({"hide_decks": [sub]}); seen, turns = [], []; show = w.setVisible
def watched(on):
    if on == w.isHidden(): turns.append(on)
    show(on)
w.setVisible = watched
for i in range(4): seen.append((mw.reviewer.card.did == sub, w.isVisible())); before = g()["stats"]["cards"]; answer(); check(g()["stats"]["cards"] == before + 1, f"card {i + 1} fishes, picture or not")
check({s for s, _ in seen} == {True, False} and all(v != s for s, v in seen), "it goes and comes back with the deck of each card"); check(len(turns) <= sum(a[0] != b[0] for a, b in zip(seen, seen[1:])) + 1, f"without a flicker: {turns}"); del w.setVisible
cards_in("Mix::Sub & <b>bold</b>", 3); cram = col.decks.new_filtered("Cram"); f = col.decks.get(cram); f["terms"] = [['deck:"Mix::Sub & <b>bold</b>" is:new', 100, 0]]; col.decks.save(f); col.sched.rebuild_filtered_deck(cram)
study(cram); c = mw.reviewer.card; check(c.did == cram and c.odid == sub and not w.isVisible(), "in a filtered deck the home deck of the card counts"); press(); pump(.2); check(not w.isVisible() and A.options()["review_scene"], "the shortcut leaves the big switch alone there"); A.set_options({"hide_decks": []}); check(w.isVisible(), "and it shows again")
# the menu of the scene. The keyboard stays with the cards
def right_click():
    QTest.mouseClick(w.focusProxy() or w, Q.MouseButton.RightButton, pos=QPoint(60, 60)); until(lambda: isinstance(QApplication.activePopupWidget(), QMenu), 5, "menu"); return QApplication.activePopupWidget()
def keys():     # who has the keyboard. A closed menu leaves no active window on the offscreen platform
    mw.activateWindow(); pump(.2); x = QApplication.focusWidget(); return "cards" if x and mw.web.isAncestorOf(x) else "scene" if x and w.isAncestorOf(x) else str(x)
mw.web.setFocus(); check(keys() == "cards", "the cards have the keyboard"); QTest.mouseClick(w.focusProxy() or w, Q.MouseButton.LeftButton, pos=QPoint(60, 60)); check(keys() == "cards", "a click on the scene leaves it there"); pop = right_click(); names = [a.text() for a in pop.actions() if a.text()]; pump(.3); pop.grab().save(os.path.join(shots, "menu.png")); check(names == ["Hide with Mix::Sub && <b>bold</b>", "Hide with every deck", "Corner", "Settings..."], f"the menu: {names}")
corner = next(a for a in pop.actions() if a.text() == "Corner").menu(); next(a for a in corner.actions() if a.text() == "Bottom right").trigger(); pop.close(); pump(.3); check(A.options()["review_corner"] == "bottom-right" and w.pos().y() > mw.height() / 3, "a corner from the menu"); check(keys() == "cards", "and the keyboard is still with the cards")
pop = right_click(); pop.actions()[0].trigger(); pop.close(); pump(.3); check(A.options()["hide_decks"] == [sub] and not w.isVisible(), "hidden for this deck from the menu"); shot("hidden-here")
A.set_options({"hide_decks": []}); pop = right_click(); next(a for a in pop.actions() if a.text() == "Settings...").trigger(); pop.close(); until(lambda: mw.state == "deckBrowser" and js(mw.web, "!!document.querySelector('.cfg-chips')"), 15, "settings from the menu"); pump(.6); shot("settings-from-menu"); check(js(mw.web, "document.querySelector('.cfg-tray [aria-selected=true]').dataset.t") == "cards", "the menu opens the settings")
# the names of the decks travel only when the home screen asks, and a deleted deck drops out
got = lag("decks"); check([sub, "Mix::Sub & <b>bold</b>"] in got["res"]["list"] and cram not in [d[0] for d in got["res"]["list"]] and "Cram" not in json.dumps(A.S.view()) and "Mixed drinks" not in json.dumps(A.S.view()), "deck names, only when asked for")
w.show(); pump(.3)   # newer Anki lets a hidden page sleep, and a sleeping page answers nothing until it shows again
js(A.scene.web, "window.__r = null, pycmd('deckfish:' + JSON.stringify({ a: 'decks', p: {} }), (r) => { window.__r = JSON.stringify(r) }), 1"); pump(.5); check("Mixed" not in str(js(A.scene.web, "window.__r")), "not for a page beside the cards"); w.hide()
A.set_options({"hide_decks": [far, mix]}); col.decks.remove([far]); lag("decks"); check(A.options()["hide_decks"] == [mix], "a deleted deck drops out"); A.set_options({"hide_decks": []})
# saves: a copy, a daily backup, starting over
import aqt.utils, aqt.qt
asked = []; aqt.utils.askUser = lambda t, *a, **k: (asked.append(t), True)[1]; warned = []; aqt.utils.showWarning = lambda t, *a, **k: warned.append(t)
out = os.path.join(work, "copy.json"); aqt.qt.QFileDialog.getSaveFileName = staticmethod(lambda *a, **k: (out, "")); aqt.qt.QFileDialog.getOpenFileName = staticmethod(lambda *a, **k: (out, ""))
mw.moveToState("deckBrowser"); check(len(A.S.view()["backups"]) == 1, "today has a backup")
g()["coins"] = 7777; fish = len(g()["tank"]); run = g()["streak"]["n"]; lag("save_out"); until(lambda: os.path.exists(out), 5, "copy written")
lag("over"); until(lambda: g()["coins"] == 40, 5, "started over"); check(len(g()["tank"]) == 1 and asked, "starting over asks first")
lag("save_in"); until(lambda: g()["coins"] == 7777, 5, "copy opened"); check((len(g()["tank"]), g()["streak"]["n"]) == (fish, run), "a saved copy brings everything back")
c = g()["stats"]["cards"]; A.S.feed(); check(g()["stats"]["cards"] == c, "and old answers do not pay twice")
open(out, "w").write("{}"); lag("save_in"); until(lambda: warned, 5, "refused"); check(g()["coins"] == 7777, "a wrong file changes nothing")
lag("save_back", {"day": A.S.view()["backups"][0]}); until(lambda: g()["coins"] != 7777, 5, "backup"); check(True, "a daily backup can be opened"); pump(1)
finish()
