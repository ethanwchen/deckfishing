"""Deckfishing: study to fish. This module connects Anki to the game.

engine.py holds the rules and never imports Anki. Here we read the review log, save the game, put the lagoon on the
home screen and keep a small scene beside the cards.
"""
from __future__ import annotations

import functools
import json
import os
import re
import threading
import time
import traceback
import zlib

from aqt import gui_hooks, mw
from aqt.deckbrowser import DeckBrowser
from aqt.qt import QAction, QColor, QEvent, QObject, Qt, QUrl
from aqt.webview import AnkiWebView

from . import engine
from .friends import Friends

PKG = mw.addonManager.addonFromModule(__name__)
ADDON_DIR = os.path.dirname(os.path.abspath(__file__))
USER_FILES = os.path.join(ADDON_DIR, "user_files")
LATE_MS = 7 * 86400 * 1000   # reviews made on another device count if they sync within a week
MINI = 60

mw.addonManager.setWebExports(__name__, r"web/.*")
try:
    log = mw.addonManager.get_logger(__name__)
except Exception:  # older Anki
    import logging
    log = logging.getLogger(__name__)


def safe(fn):
    """A game must never interrupt a study session: log the error and carry on."""
    @functools.wraps(fn)
    def wrapper(*a, **k):
        try:
            return fn(*a, **k)
        except Exception:
            log.error("deckfishing: %s failed\n%s", fn.__name__, traceback.format_exc())
            return None
    return wrapper


def config() -> dict:
    return mw.addonManager.getConfig(__name__) or {}


def version() -> str:
    try:
        with open(os.path.join(ADDON_DIR, "manifest.json"), encoding="utf-8") as f:
            return str(json.load(f)["human_version"])
    except Exception:
        return "0"


VER = version()


class Session:
    """The game of the open profile."""

    def __init__(self) -> None:
        self.game: engine.Game | None = None
        self.path = ""
        self.before_sync: set[int] | None = None

    def day(self) -> int:
        return int(mw.col.sched.today)

    @safe
    def open(self) -> None:
        name = mw.pm.name or "profile"
        slug = re.sub(r"[^A-Za-z0-9]+", "-", name).strip("-")[:24]
        self.path = os.path.join(USER_FILES, f"save-{slug}-{zlib.crc32(name.encode()):08x}.json")
        now = time.time()
        start = int(now * 1000)
        state = engine.load(self.path, now, start)
        state.setdefault("since", start)      # nothing studied before the first launch is counted
        self.game = engine.Game(state)
        F.reset()
        self.feed()

    @safe
    def close(self) -> None:
        self.save()
        self.game = None
        F.reset()

    def save(self, sure: bool = False) -> None:
        if self.game:
            engine.save(self.path, self.game.s, sure)

    def view(self) -> dict:
        return {**self.game.view(time.time()), "dayEnds": int(mw.col.sched.day_cutoff), **F.view()}

    @safe
    def feed(self) -> list[dict]:
        """Credit every review in the log that the game has not seen."""
        if not self.game or not mw.col:
            return []
        rows = mw.col.db.all("select id, cid, time from revlog where id > ? and ease > 0 and type in (0,1,2,3) order by id",
                             self.game.s["cursor"])
        return self._credit(rows)

    def _credit(self, rows, late: bool = False) -> list[dict]:
        events: list[dict] = []
        now, day = time.time(), self.day()
        self.game.tick(now)
        self.game.roll_day(day)
        for rid, cid, ms in rows:
            events += self.game.credit_review(int(rid), int(cid), int(ms), now, day, late=late)
        if rows:
            self.save()
        return events

    @safe
    def undone(self) -> None:
        if not self.game or not self.game.s["recent"]:
            return
        ids = [r[0] for r in self.game.s["recent"]]
        have = set(mw.col.db.list(f"select id from revlog where id in ({','.join(map(str, ids))})"))
        if len(have) < len(ids):
            self.game.undo_reviews(have)
            self.save()

    # A phone review carries the time it was made, which can be older than the newest review here. So remember which
    # recent reviews existed before a sync, and credit the ones that appear during it.
    def _recent_ids(self) -> set[int]:
        return set(mw.col.db.list("select id from revlog where id > ?", self._late_from()))

    def _late_from(self) -> int:
        return max(self.game.s.get("since", 0), int(time.time() * 1000) - LATE_MS)

    @safe
    def sync_start(self) -> None:
        self.before_sync = None
        if self.game and mw.col:
            self.feed()
            self.before_sync = self._recent_ids()

    @safe
    def sync_end(self) -> None:
        before, self.before_sync = self.before_sync, None
        if before is None or not self.game or not mw.col:
            return
        rows = mw.col.db.all("select id, cid, time from revlog where id > ? and ease > 0 and type in (0,1,2,3) order by id",
                             self._late_from())
        self._credit([r for r in rows if r[0] not in before], late=True)

    def due_left(self) -> int:
        tree = mw.col.sched.deck_due_tree()
        return sum(n.review_count + n.learn_count for n in tree.children)

    def act(self, a: str, p: dict) -> dict:
        """One request from the lagoon page."""
        if not self.game or not mw.col:
            return {"ok": False, "msg": "Open a profile first."}
        now, res = time.time(), {"ok": True, "res": {}}
        if a == "sync":
            self.feed()
        self.game.roll_day(self.day())
        t = self.game.s["today"]
        if a in ("sync", "chest") and t["chest"] == 0 and t["cards"] >= 10:
            self.game.offer_chest(self.due_left())
        if a == "rename":
            fid = int(p["id"])
            mw.progress.single_shot(0, lambda: self.rename(fid))   # dialogs must not open inside the page's call
        elif a == "more":
            mw.progress.single_shot(0, self.more)
        else:
            try:
                res["res"] = F.act(a, p) if a.startswith("fr_") else self.game.act(a, p, now, self.day())
            except engine.GameError as e:
                res = {"ok": False, "msg": str(e)}
        if a == "sync":
            F.touch()
        self.save()
        res["state"] = self.view()
        return res

    @safe
    def more(self) -> None:
        """Anki's own window for studying past today's limits, for the deck that was used last."""
        from aqt.customstudy import CustomStudy
        CustomStudy.fetch_data_and_show(mw)

    @safe
    def finished(self) -> None:
        """Leaving the cards: when nothing is due any more, the tide comes in."""
        t = self.game.s["today"] if self.game else None
        if t and t["cards"] >= 10 and t["chest"] == 0:
            self.game.offer_chest(self.due_left())
            self.save()

    @safe
    def rename(self, fid: int) -> None:
        from aqt.utils import getText
        fish = next((f for f in self.game.s["tank"] if f["id"] == fid), None)
        if not fish:
            return
        name, ok = getText("What is this fish called?", default=fish["name"], title="Deckfishing")
        if ok:
            self.game.act("name", {"id": fid, "name": name}, time.time(), self.day())
            self.save()
        mw.web.eval(f"window.DF && DF.pushed && DF.pushed({json.dumps(self.view())},{fid})")


class FriendsHost:
    """What friends.py needs from Anki."""

    def server(self) -> str:
        # An empty address may have been saved along with some other setting, before the add-on had a server.
        return config().get("friends_server") or (mw.addonManager.addonConfigDefaults(PKG) or {}).get("friends_server", "")

    def game(self) -> engine.Game | None:
        return S.game

    def save(self, sure: bool) -> None:
        S.save(sure)

    def state(self) -> dict:
        return S.view()

    def log(self, text: str) -> None:
        log.error("deckfishing: %s", text)

    @safe
    def push(self, msg: dict) -> None:
        mw.web.eval(f"window.DF && DF.friends && DF.friends({json.dumps(msg)})")

    def run(self, work, done) -> None:
        def go() -> None:
            try:
                res, err = work(), None
            except Exception as e:
                res, err = None, e
            try:
                mw.taskman.run_on_main(lambda: done(res, err))
            except Exception:   # Anki closed in the meantime; the save knows how to go on
                pass
        # Not Anki's own thread pool: Python waits for that one on the way out, and closing must never wait for a server.
        threading.Thread(target=go, name="deckfishing-friends", daemon=True).start()


S = Session()
F = Friends(FriendsHost())


class ReviewScene(QObject):
    """The dock in the corner while you review. Created on first use."""

    def __init__(self) -> None:
        super().__init__(mw)
        self.grab = None
        self.mini = bool(mw.pm.profile.get("deckfishing_mini", False))
        host = mw.form.centralwidget
        self.web = AnkiWebView(parent=host, title="deckfishing")
        self.web.setFocusPolicy(Qt.FocusPolicy.NoFocus)
        self.web.disable_zoom()
        self.web.setPlaybackRequiresGesture(False)   # nothing here is ever clicked, so sounds could not start otherwise
        self.web.set_bridge_command(self.on_cmd, self)
        self.web.page().setBackgroundColor(QColor(0, 0, 0, 0))
        gui_hooks.theme_did_change.append(lambda: self.web.page().setBackgroundColor(QColor(0, 0, 0, 0)))
        self.web.set_open_links_externally(False)   # otherwise Anki refuses to load an add-on page here
        self.web.load_url(QUrl(f"{mw.serverURL()}_addons/{PKG}/web/review.html?v={VER}"))
        for w in (host, mw.web, mw.bottomWeb):
            w.installEventFilter(self)
        self.place()

    def eventFilter(self, obj, evt) -> bool:  # noqa: N802
        if evt.type() in (QEvent.Type.Resize, QEvent.Type.Show, QEvent.Type.Move):
            self.place()
        return False

    @safe
    def place(self) -> None:
        from aqt.qt import QPoint
        cfg, host = config(), mw.form.centralwidget
        w = MINI if self.mini else max(220, min(520, int(cfg.get("review_width", 290))))
        h = MINI if self.mini else round(w * .54)
        self.web.setFixedSize(w, h)
        tl, m, corner = mw.web.mapTo(host, QPoint(0, 0)), 12, str(cfg.get("review_corner", "bottom-left"))
        x = tl.x() + (m if "left" in corner else mw.web.width() - w - m)
        y = tl.y() + (m if "top" in corner else mw.web.height() - h - m)
        spot = mw.pm.profile.get("deckfishing_spot")     # where the player dragged it, as a share of the free room
        if spot:
            x = tl.x() + m + round(spot[0] * max(0, mw.web.width() - w - 2 * m))
            y = tl.y() + m + round(spot[1] * max(0, mw.web.height() - h - 2 * m))
        self.web.move(x, y)
        fits = mw.web.width() >= w * 1.6 and mw.web.height() >= h * 2.2
        show = mw.state == "review" and bool(cfg.get("review_scene", True)) and fits and S.game is not None
        self.web.setVisible(show)
        if show:
            self.web.raise_()

    def drag(self, step: str, dx: int = 0, dy: int = 0) -> None:
        from aqt.qt import QPoint
        if step == "start":
            self.grab = self.web.pos()
            return
        if self.grab is None:
            return
        tl, m = mw.web.mapTo(mw.form.centralwidget, QPoint(0, 0)), 12
        room = [max(1, mw.web.width() - self.web.width() - 2 * m), max(1, mw.web.height() - self.web.height() - 2 * m)]
        at = [self.grab.x() + dx - tl.x() - m, self.grab.y() + dy - tl.y() - m]
        mw.pm.profile["deckfishing_spot"] = [min(1.0, max(0.0, a / r)) for a, r in zip(at, room)]
        self.place()
        if step == "end":
            self.grab = None

    def state(self) -> dict:
        s = S.game.s
        return {"line": s["line"], "boss": s["boss"], "loc": s["loc"], "char": s["char"], "wear": s["wear"], "roll": s["roll"]["n"], "tide": (s["today"] or {}).get("tide", 0), "rod": s["up"]["rod"], "mini": self.mini,
                "count": sum(1 for f in s["cooler"] if not f["seen"]),
                "sound": bool(config().get("review_sound", False)) and s["sound"]}

    @safe
    def send(self, events: list | None = None) -> None:
        if S.game:
            msg = {"events": events, "state": self.state()}
            self.web.eval(f"window.DFR && DFR.event({json.dumps(msg)})")

    @safe
    def on_cmd(self, cmd: str):
        what = cmd.partition(":")[2]
        if what.startswith("drag:"):
            step, dx, dy = what.split(":")[1:]
            self.drag(step, int(dx), int(dy))
            return
        if what in ("shrink", "grow"):
            self.mini = mw.pm.profile["deckfishing_mini"] = what == "shrink"
            self.place()
        self.send()


scene: ReviewScene | None = None


@safe
def on_state(new: str, old: str) -> None:
    global scene
    if new == "review" and scene is None and config().get("review_scene", True):
        scene = ReviewScene()
    if old == "review" and new != "review":
        S.finished()
    if scene:
        scene.place()
        if new == "review" and old != "review":
            scene.send()


@safe
def on_answered(*_) -> None:
    events = S.feed()
    if scene:
        scene.send(events or [])


@safe
def on_undo(*_) -> None:
    S.undone()
    if scene:
        scene.send()


# ---- the lagoon on the home screen
def on_home_assets(content, context) -> None:
    if isinstance(context, DeckBrowser) and config().get("home_lagoon", True):
        web = f"/_addons/{PKG}/web"
        content.css.append(f"{web}/home.css?v={VER}")
        content.js += [f"{web}/{n}.js?v={VER}" for n in ("vendor/three.min", "fish", "bodies", "lofi", "world", "rods", "chars", "sfx", "post", "friends", "home")]


def on_home_content(_browser, content) -> None:
    if not config().get("home_lagoon", True):
        return
    F.opened()
    root = '<div id="df-root"></div>'
    if config().get("home_position", "top") == "top":
        # The deck list is a table; this moves the lagoon above it before the first paint.
        root += "<script>document.body.prepend(document.getElementById('df-root'))</script>"
    content.stats += root


def on_message(handled, message: str, context):
    if not message.startswith("deckfish:"):
        return handled
    try:
        req = json.loads(message[len("deckfish:"):])
        if str(req["a"]).startswith("fr_") and not isinstance(context, DeckBrowser):   # a script inside a card could give fish away
            return True, {"ok": False, "msg": "Friends live on the home screen."}
        return True, S.act(str(req["a"]), req.get("p") or {})
    except Exception:
        log.error("deckfishing: request failed\n%s", traceback.format_exc())
        return True, {"ok": False, "msg": "Something went wrong. Your fish are safe."}


@safe
def start_over() -> None:
    from aqt.utils import askUser
    if not S.game or not askUser("Let every fish go and start a new lagoon? Your old save is kept as a file in the add-on folder.",
                                 defaultno=True, title="Deckfishing"):
        return
    S.save()
    keep = {k: S.game.s[k] for k in ("friends", "haul") if k in S.game.s}   # the same player with a new lagoon
    os.replace(S.path, f"{S.path}.old-{int(time.time())}")
    if os.path.exists(S.path + ".bak"):
        os.remove(S.path + ".bak")
    S.open()
    S.game.s.update(keep)
    S.save()
    mw.reset()


@safe
def menus() -> None:
    menu = mw.form.menuTools.addMenu("Deckfishing")

    def toggle(key: str, label: str, after) -> None:
        act = QAction(label, mw)
        act.setCheckable(True)
        act.setChecked(bool(config().get(key, True)))

        def flip(on: bool) -> None:
            mw.addonManager.writeConfig(__name__, {**config(), key: bool(on)})
            after()
        act.triggered.connect(flip)
        menu.addAction(act)

    def refresh() -> None:
        on_state(mw.state, "")
        if mw.state == "deckBrowser":
            mw.deckBrowser.refresh()
    toggle("home_lagoon", "Lagoon on the home screen", refresh)
    toggle("review_scene", "Fishing scene beside the cards", refresh)
    over = QAction("Start over...", mw)
    over.triggered.connect(lambda *_: start_over())
    menu.addAction(over)
    mw.addonManager.setConfigUpdatedAction(__name__, lambda _cfg: refresh())


# Registered at import: the home screen is drawn before main_window_did_init fires.
gui_hooks.profile_did_open.append(S.open)
gui_hooks.profile_will_close.append(S.close)
gui_hooks.sync_will_start.append(S.sync_start)
gui_hooks.sync_did_finish.append(S.sync_end)
gui_hooks.reviewer_did_answer_card.append(on_answered)
gui_hooks.state_did_undo.append(on_undo)
gui_hooks.state_did_change.append(on_state)
gui_hooks.webview_will_set_content.append(on_home_assets)
gui_hooks.deck_browser_will_render_content.append(on_home_content)
gui_hooks.webview_did_receive_js_message.append(on_message)
gui_hooks.main_window_did_init.append(menus)
