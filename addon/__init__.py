"""Deckfishing: study to fish. This module connects Anki to the game.

engine.py holds the rules and never imports Anki. Here we read the review log, save the game, put the lagoon on the
home screen and keep a small scene beside the cards.
"""
from __future__ import annotations

import functools
import html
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

from . import engine, settings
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


def options() -> dict:
    return settings.read(config())


def write_config(conf: dict) -> None:
    # The server's address is stored only when a player chose another one, or a later version could never move it.
    usual = (mw.addonManager.addonConfigDefaults(PKG) or {}).get("friends_server", "")
    mw.addonManager.writeConfig(__name__, {k: v for k, v in conf.items() if k != "friends_server" or v not in ("", usual)})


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
        if state.get("sound") is False:       # older versions kept this switch in the save
            write_config(settings.change(config(), {"sound": False}))
            state["sound"] = True
        self.game = engine.Game(state)
        F.reset()
        self.back_up()
        self.feed()

    @safe
    def back_up(self) -> None:
        settings.back_up(self.path, self.game.s, time.time())

    @safe
    def close(self) -> None:
        self.save()
        self.game = None
        F.reset()

    def save(self, sure: bool = False) -> None:
        if self.game:
            engine.save(self.path, self.game.s, sure)

    def view(self) -> dict:
        return {**self.game.view(time.time()), "dayEnds": int(mw.col.sched.day_cutoff), **F.view(), **self.extras()}

    def extras(self) -> dict:
        o = options()
        return {"opts": o, "sound": o["sound"], "version": VER, "backups": [f[-15:-5] for f in settings.days(self.path)], "spot": mw.pm.profile.get("deckfishing_spot")}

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
        elif a in LATER:
            mw.progress.single_shot(0, lambda: LATER[a](p))
        else:
            try:
                if a in ("set", "sound", "set_defaults"):
                    set_options({"sound": bool(p.get("on"))} if a == "sound" else p, a == "set_defaults")
                else:
                    res["res"] = deck_names() if a == "decks" else F.act(a, p) if a.startswith("fr_") else self.game.act(a, p, now, self.day())
            except engine.GameError as e:
                res = {"ok": False, "msg": str(e)}
        if a == "sync":
            F.touch()
        self.save()
        res["state"] = self.view()
        return res

    def swap(self, state: dict) -> None:
        """Play another save from now on. The one played until now stays next to it as a file."""
        self.save()
        os.replace(self.path, f"{self.path}.old-{int(time.time())}")
        if os.path.exists(self.path + ".bak"):
            os.remove(self.path + ".bak")
        engine.save(self.path, state, True)
        self.open()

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
        self.talking, self.front = False, True      # a card is speaking; Anki is the window in front
        self.skip = False                           # this card is from a deck without the scene
        self.mini = bool(mw.pm.profile.get("deckfishing_mini", False))
        host = mw.form.centralwidget
        self.web = AnkiWebView(parent=host, title="deckfishing")
        self.web.setFocusPolicy(Qt.FocusPolicy.NoFocus)
        self.web.disable_zoom()
        self.web.setPlaybackRequiresGesture(False)   # nothing here is ever clicked, so sounds could not start otherwise
        self.web.set_bridge_command(self.on_cmd, self)
        self.web.page().setBackgroundColor(QColor(0, 0, 0, 0))
        gui_hooks.theme_did_change.append(lambda: self.web.page().setBackgroundColor(QColor(0, 0, 0, 0)))
        self.web.setContextMenuPolicy(Qt.ContextMenuPolicy.CustomContextMenu)
        self.web.customContextMenuRequested.connect(self.menu)
        self.web.set_open_links_externally(False)   # otherwise Anki refuses to load an add-on page here
        self.web.loadFinished.connect(lambda *_: self.no_keys())
        mw.app.focusChanged.connect(self.give_back)
        self.load()
        for w in (host, mw.web, mw.bottomWeb):
            w.installEventFilter(self)
        self.look()

    @safe
    def no_keys(self) -> None:
        """The view inside the web view would take the keyboard from the cards at the first click. Every load can bring a new one."""
        if self.web.focusProxy():
            self.web.focusProxy().setFocusPolicy(Qt.FocusPolicy.NoFocus)

    @safe
    def give_back(self, _old, new) -> None:
        """Qt 5 ignores the policy above and takes the keyboard on a click anyway, so hand it back to the cards."""
        if new is not None and (new is self.web or self.web.isAncestorOf(new)):
            mw.web.setFocus()

    def load(self) -> None:
        self.motion = options()["motion"]
        self.web.load_url(QUrl(f"{mw.serverURL()}_addons/{PKG}/web/review.html?v={VER}&motion={self.motion}"))

    def changed(self) -> None:
        """Some option is different now."""
        if self.motion != options()["motion"]:
            self.load()
        self.look()
        self.send()

    @safe
    def look(self) -> None:
        """Is this card from a deck without the scene? Asked for every card, so the box only moves or hides when it has to."""
        card = mw.reviewer.card if mw.state == "review" else None
        if card:
            chosen = options()["hide_decks"]
            self.skip = bool(chosen) and not set(chosen).isdisjoint(lineage(card.odid or card.did))
        self.place()

    @safe
    def menu(self, pos) -> None:
        """Right click. Qt gives the keyboard back to the cards when a menu closes."""
        from aqt.qt import QMenu
        menu, now = QMenu(mw), options()
        menu.setAttribute(Qt.WidgetAttribute.WA_DeleteOnClose)
        for did in decks_here():
            name = mw.col.decks.name(did)
            short = name if len(name) <= 48 else "..." + name[-45:]
            menu.addAction(f"Hide with {short}".replace("&", "&&")).triggered.connect(lambda _=False, d=did, n=name: hide_with(d, n))
        menu.addAction("Hide with every deck").triggered.connect(lambda *_: toggle_scene())
        menu.addSeparator()
        corners = menu.addMenu("Corner")
        for name in settings.OPTIONS["review_corner"].names:
            act = corners.addAction(name.replace("-", " ").capitalize())
            act.setCheckable(True)
            act.setChecked(name == now["review_corner"] and not mw.pm.profile.get("deckfishing_spot"))
            act.triggered.connect(lambda _=False, c=name: set_options({"review_corner": c}))
        if now["home_lagoon"]:
            menu.addAction("Settings...").triggered.connect(lambda *_: open_settings())
        menu.popup(self.web.mapToGlobal(pos))

    def eventFilter(self, obj, evt) -> bool:  # noqa: N802
        if evt.type() in (QEvent.Type.Resize, QEvent.Type.Show, QEvent.Type.Move):
            self.place()
        return False

    @safe
    def place(self) -> None:
        from aqt.qt import QPoint
        cfg, host = options(), mw.form.centralwidget
        w = MINI if self.mini else cfg["review_width"]
        h = MINI if self.mini else round(w * .54)
        self.web.setFixedSize(w, h)
        tl, m, corner = mw.web.mapTo(host, QPoint(0, 0)), 12, cfg["review_corner"]
        x = tl.x() + (m if "left" in corner else mw.web.width() - w - m)
        y = tl.y() + (m if "top" in corner else mw.web.height() - h - m)
        spot = mw.pm.profile.get("deckfishing_spot")     # where the player dragged it, as a share of the free room
        if spot:
            x = tl.x() + m + round(spot[0] * max(0, mw.web.width() - w - 2 * m))
            y = tl.y() + m + round(spot[1] * max(0, mw.web.height() - h - 2 * m))
        self.web.move(x, y)
        fits = mw.web.width() >= w * 1.6 and mw.web.height() >= h * 2.2
        show = mw.state == "review" and cfg["review_scene"] and not self.skip and fits and S.game is not None
        self.no_keys()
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
        s, o = S.game.s, options()
        last = s["streak"]["day"]   # the page lights the dock lantern with the first card of a day
        return {"streak": s["streak"]["n"], "away": 0 if last is None else S.day() - last, "studied": last == S.day(), "shields": s["shields"],
                "line": s["line"], "boss": s["boss"], "loc": s["loc"], "char": s["char"], "wear": s["wear"], "roll": s["roll"]["n"], "tide": (s["today"] or {}).get("tide", 0), "rod": s["up"]["rod"], "mini": self.mini,
                "count": sum(1 for f in s["cooler"] if not f["seen"]),
                "sound": o["sound"] and o["review_sound"], "opts": o, "talking": self.talking, "front": self.front}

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
    if new == "review" and scene is None and options()["review_scene"]:
        scene = ReviewScene()
    if old == "review" and new != "review":
        S.finished()
    if scene:
        scene.look()
        if new == "review" and old != "review":
            scene.send()


@safe
def on_answered(*_) -> None:
    events = S.feed()
    if scene:
        scene.talking = False      # the sound of this card is over, even when it was cut short
        scene.send(events or [])


@safe
def on_question(*_) -> None:
    if scene:
        scene.look()


@safe
def on_undo(*_) -> None:
    S.undone()
    if scene:
        scene.send()


# ---- the lagoon on the home screen
def on_home_assets(content, context) -> None:
    if isinstance(context, DeckBrowser) and options()["home_lagoon"]:
        web = f"/_addons/{PKG}/web"
        content.head += f"<script>window.DF_OPTS={json.dumps(options())};window.DF_OPEN={json.dumps(OPEN.pop() if OPEN else None)}</script>"
        content.css += [f"{web}/{n}.css?v={VER}" for n in ("home", "settings")]
        content.js += [f"{web}/{n}.js?v={VER}" for n in ("vendor/three.min", "opts", "fish", "bodies", "lofi", "world", "rods", "chars", "hats", "decor", "tide", "audio_synth", "audio_sounds", "audio_place", "sfx", "post", "friends", "shop", "settings", "home")]


def on_home_content(_browser, content) -> None:
    if not options()["home_lagoon"]:
        return
    F.opened()
    root = '<div id="df-root"></div>'
    if options()["home_position"] == "top":
        # The deck list is a table; this moves the lagoon above it before the first paint.
        root += "<script>document.body.prepend(document.getElementById('df-root'))</script>"
    content.stats += root


def on_message(handled, message: str, context):
    if not message.startswith("deckfish:"):
        return handled
    try:
        req = json.loads(message[len("deckfish:"):])
        if (str(req["a"]).startswith(("fr_", "set", "save_")) or req["a"] in ("over", "decks")) and not isinstance(context, DeckBrowser):   # a script inside a card could give fish away
            return True, {"ok": False, "msg": "That works on the home screen."}
        return True, S.act(str(req["a"]), req.get("p") or {})
    except Exception:
        log.error("deckfishing: request failed\n%s", traceback.format_exc())
        return True, {"ok": False, "msg": "Something went wrong. Your fish are safe."}


def set_options(p: dict, reset: bool = False) -> None:
    write_config(settings.defaults(config()) if reset else settings.change(config(), p))
    if "review_corner" in p or reset:          # choosing a corner puts the box back there
        mw.pm.profile.pop("deckfishing_spot", None)
    apply_options()


@safe
def apply_options() -> None:
    if scene:
        scene.changed()
    for key, act in TOGGLES.items():
        act.setChecked(options()[key])


# ---- decks without the scene
def lineage(did: int) -> list[int]:
    """A deck and every deck above it."""
    return [did, *(d["id"] for d in mw.col.decks.parents(did))]


def decks_here() -> list[int]:
    """The deck this card lives in, and before it the one being studied if that is a deck above."""
    card = mw.reviewer.card
    if not card:
        return []
    line, studied = lineage(card.odid or card.did), mw.col.decks.get_current_id()
    return ([studied] if studied in line[1:] else []) + line[:1]


def deck_names() -> dict:
    """For the settings sheet: every deck a card can live in, and the one studied last."""
    names = [[d.id, d.name] for d in mw.col.decks.all_names_and_ids(include_filtered=False)]
    have, chosen = {d[0] for d in names}, options()["hide_decks"]
    # Deleted decks drop out here. Profiles share one config, so with several of them a strange id may be another profile's deck.
    if not have.issuperset(chosen) and len(mw.pm.profiles()) == 1:
        write_config(settings.change(config(), {"hide_decks": [i for i in chosen if i in have]}))
    here = mw.col.decks.get_current_id()
    return {"list": names, "here": here if here in have else None}


@safe
def hide_with(did: int, name: str) -> None:
    from aqt.utils import tooltip
    chosen = options()["hide_decks"]
    try:
        set_options({"hide_decks": [*(i for i in chosen if did not in lineage(i)), did]})     # it covers the decks below it
    except engine.GameError:
        return tooltip(f"{settings.Decks.MOST} decks is the most. Choose a deck above them instead.")
    tooltip(f"No fishing scene with {html.escape(name)}. You still catch fish.<br>The settings of your lagoon bring it back.")


OPEN: list[str] = []      # the page of the settings to open as soon as the lagoon is drawn


@safe
def open_settings() -> None:
    OPEN[:] = ["cards"]
    mw.moveToState("deckBrowser")


# ---- windows of Anki's own. They open after the page has had its answer.
@safe
def ask_start_over(_p=None) -> None:
    from aqt.utils import askUser
    if S.game and askUser("Let every fish go and start a new lagoon? Your old save is kept as a file in the add-on folder.",
                          defaultno=True, title="Deckfishing"):
        now = time.time()
        fresh = engine.new_state(now, int(now * 1000))
        fresh.update({k: S.game.s[k] for k in settings.PRIVATE if k in S.game.s})   # the same player with a new lagoon
        S.swap(fresh)
        mw.reset()


@safe
def save_out(_p=None) -> None:
    from aqt.qt import QFileDialog, QStandardPaths
    from aqt.utils import tooltip
    folder = QStandardPaths.writableLocation(QStandardPaths.StandardLocation.DocumentsLocation)
    path, _ = QFileDialog.getSaveFileName(mw, "Save a copy of your lagoon", os.path.join(folder, f"deckfishing-{time.strftime('%Y-%m-%d')}.json"), "Deckfishing save (*.json)")
    if not path or not S.game:
        return
    try:
        with open(path, "w", encoding="utf-8") as f:
            f.write(settings.pack(S.game.s, time.time(), S.day()))
        tooltip("Saved a copy of your lagoon.")
    except OSError as e:
        tell(f"The file could not be written: {e.strerror}.")


@safe
def save_in(_p=None) -> None:
    from aqt.qt import QFileDialog
    path, _ = QFileDialog.getOpenFileName(mw, "Open a lagoon", "", "Deckfishing save (*.json)")
    if path:
        take(path, "Play the lagoon from this file?")


@safe
def save_back(p) -> None:
    path = next((f for f in settings.days(S.path) if f[-15:-5] == p.get("day")), None)
    if path:
        take(path, f"Go back to your lagoon of {p['day']}?")


def tell(text: str) -> None:
    from aqt.utils import showWarning
    showWarning(text, title="Deckfishing")


def take(path: str, question: str) -> None:
    from aqt.utils import askUser
    if not S.game:
        return
    try:
        if os.path.getsize(path) > settings.MAX_FILE:
            raise engine.GameError("That file is not a Deckfishing save.")
        with open(path, encoding="utf-8") as f:
            text = f.read()
        now = time.time()
        state = settings.unpack(text, now, int(now * 1000), S.day(), S.game.s)
    except engine.GameError as e:
        return tell(str(e))
    except (OSError, UnicodeDecodeError):
        return tell("That file could not be read.")
    if askUser(f"{question} It has {len(state['tank'])} fish and {state['coins']:,} coins. "
               "The lagoon you have now is kept as a file in the add-on folder.", defaultno=True, title="Deckfishing"):
        S.swap(state)
        mw.reset()


LATER = {"more": lambda _p: S.more(), "save_out": save_out, "save_in": save_in, "save_back": save_back, "over": ask_start_over,
         "reload": lambda _p: mw.state == "deckBrowser" and mw.deckBrowser.refresh()}


# ---- sound: step back while a card speaks or another window is in front
def on_talk(on: bool) -> None:
    if scene and scene.talking != on:
        scene.talking = on
        scene.send()


@safe
def on_focus(state) -> None:
    front = state == Qt.ApplicationState.ApplicationActive
    if scene and scene.front != front:
        scene.front = front
        scene.send()
    if mw.state == "deckBrowser":
        mw.web.eval(f"window.DF && DF.sfx && DF.sfx.front && DF.sfx.front({json.dumps(front)})")


@safe
def on_shortcuts(state: str, keys: list) -> None:
    key = options()["hide_key"]
    if state == "review" and key:
        keys.append((key, toggle_scene))


@safe
def toggle_scene() -> None:
    if scene and scene.skip and mw.state == "review" and options()["review_scene"]:
        from aqt.utils import tooltip
        return tooltip("No fishing scene with this deck.<br>The settings of your lagoon bring it back.")
    set_options({"review_scene": not options()["review_scene"]})
    on_state(mw.state, "")


TOGGLES: dict[str, QAction] = {}


@safe
def menus() -> None:
    menu = mw.form.menuTools.addMenu("Deckfishing")

    def toggle(key: str, label: str, after) -> None:
        act = QAction(label, mw)
        act.setCheckable(True)
        act.setChecked(options()[key])
        TOGGLES[key] = act

        def flip(on: bool) -> None:
            set_options({key: bool(on)})
            after()
        act.triggered.connect(flip)
        menu.addAction(act)

    def refresh() -> None:
        apply_options()
        on_state(mw.state, "")
        if mw.state == "deckBrowser":
            mw.deckBrowser.refresh()
    toggle("home_lagoon", "Lagoon on the home screen", refresh)
    toggle("review_scene", "Fishing scene beside the cards", refresh)
    over = QAction("Start over...", mw)
    over.triggered.connect(lambda *_: ask_start_over())
    menu.addAction(over)
    mw.addonManager.setConfigUpdatedAction(__name__, lambda _cfg: refresh())


# Registered at import: the home screen is drawn before main_window_did_init fires.
gui_hooks.profile_did_open.append(S.open)
gui_hooks.profile_will_close.append(S.close)
gui_hooks.sync_will_start.append(S.sync_start)
gui_hooks.sync_did_finish.append(S.sync_end)
gui_hooks.reviewer_did_answer_card.append(on_answered)
gui_hooks.reviewer_did_show_question.append(on_question)
gui_hooks.state_did_undo.append(on_undo)
gui_hooks.state_did_change.append(on_state)
gui_hooks.webview_will_set_content.append(on_home_assets)
gui_hooks.deck_browser_will_render_content.append(on_home_content)
gui_hooks.webview_did_receive_js_message.append(on_message)
gui_hooks.main_window_did_init.append(menus)
gui_hooks.main_window_did_init.append(lambda: mw.app.applicationStateChanged.connect(on_focus))
gui_hooks.state_shortcuts_will_change.append(on_shortcuts)
gui_hooks.av_player_did_begin_playing.append(lambda *_: on_talk(True))
gui_hooks.av_player_did_end_playing.append(lambda *_: on_talk(False))
