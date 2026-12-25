# Friends

Friends are optional and off until the player joins.
Before that the add-on sends nothing at all.
When `friends_server` in the config is empty, no trace of the feature shows.

This file is the contract for the page, and says what is stored.
The server is in `backend/`, the client in `addon/friends.py`, and the rules for fish in `addon/engine.py`.

## In plain words

Show this, or something shorter that says the same, before the player joins:

> Friends can see the name you pick, your fisher with hat and bobber, rod, streak, how many species and mutants you have met, how many cards you studied this week, roughly when you last played, and your lagoon.
> Nobody sees your cards, decks, answers, coins, or anything from your Anki or AnkiWeb account.
> Only people you accept can see you, and leaving deletes everything about you from the server.

### What the server stores

| What | For how long |
|---|---|
| Friend code, a hash of the secret token, name, fisher, hat, bobber, rod, streak, species and mutants met | Until you leave, or after 180 days away |
| Cards studied this week and last week, and the day you last played (not the time) | The same |
| The lagoon: each fish's look and name, the decor and the water | The same |
| Who your friends are and whom you blocked | Until either of you leaves |
| Friend requests | 30 days, or until answered |
| A gift | Until it is opened or taken back, at most 30 days; then the fish goes home |
| That a gift was sent, from whom to whom, without the fish | About a week after both sides have saved the outcome |

- There is no email, no password and no free text apart from names.
- Cloudflare, which runs the server, sees the internet address of each request, as any website does.
  The server uses it for a moment to slow down floods and never stores it.
- The server keeps no logs.
- Cloudflare keeps a history of the database for 7 days for repairs, so deleted data is gone for good a week later.
- The token is saved in the game's own save file and is sent only to the friends server.
- The save file also remembers the last friend list, so it can be shown without a connection.
- The token cannot be recovered: a player who loses the save joins again as someone new.

## What the page gets

`state.friendsOn` is `true` when a server is set.
Show the way in only then.
`state.friends` exists only after joining:

```js
{
  code: "K7Q2M9ZX", name: "Pip",
  offline: false,          // the last refresh failed; everything below is from the one before
  synced: 1798174520,      // when the lists were last fetched, in unix seconds
  list: [{ code, name, char, hat, bob, rod, streak, species, mutants, cards, ago, gift }],
                           // hat, bob: ids from the catalog, "" for none or one from a newer version
                           // cards this week; ago: days since they last played; gift: you can send one today
  asks: [{ code, name, char, hat, bob }],      // they want to be friends
  sent: ["CODE"],                    // you asked; nothing is known about them yet, not even whether the code exists
  blocked: [{ code, name }],         // name may be ""
  gifts: [{ id, from, who, note, kind, ok, opening }],
                           // waiting for you. kind: "fish" or "bait". ok false: needs a newer Deckfishing.
                           // opening: asked for, but the answer got lost; it finishes by itself
  out: [{ id, to, who, note, state, item }],
                           // on their way. state "new": not at the server yet, "sent": not opened yet
                           // item: { kind: "fish", fish } or { kind: "bait", bait, n }
  week: [{ code, name, me, cards }], // everyone and you, most cards first
  haul: { goal, need, crew, ready, weeks: [{ week, sum, mine, opened, ready }] },   // weeks[0] is this week, weeks[1] the last
  notes: { luck: "Good luck this week." /* and seven more */ },
  bundle: 5                // pieces of bait in a gift
}
```

When the server has forgotten the player, `state.friends` is only `{ lost: true, name }`.
Offer to join again (`fr_join`) or to dismiss the notice (`fr_leave`).

A gifted fish in the cooler is a normal catch with one more field, `from`, the friend's name.
It has it face down too.

All names are already free of markup, quotes and invisible characters, and at most 18 long.
Escape them anyway.

### How to show the week

- It is a friendly list, not a ranking: no numbers for places, no red, nothing about falling behind.
- Leave out the count for someone with 0 cards.

## Actions

Send them like any other action: `call("fr_visit", { code })`.
They only work from the home screen, so a script in a card cannot touch them.

The direct answer comes at once.
`{ ok: false, msg }` means it was refused here and nothing was sent.
`{ ok: true, res: { wait: true } }` means the server was asked, and the result comes later through a function the page must define:

```js
DF.friends = ({ a, ok, res, err, msg, news, quiet, state }) => { apply(state); /* ... */ };
```

- `a` is the action, `res` its result, and `state` the whole new state.
- `ok: false` comes with `err`, a short id, and `msg`, a sentence for the player.
- `quiet: true` marks a refresh nobody asked for: never show its errors.
- Results come in the order of the actions, one at a time.

| Action | Sends | Result in `res` |
|---|---|---|
| `fr_join` | `{ name }` | `{}` |
| `fr_name` | `{ name }` | `{}` |
| `fr_sync` | `{}` for a refresh button | `{}`; the direct answer is `{ wait: false }` when the last one was under 15 seconds ago |
| `fr_add` | `{ code }`, any case, spaces and dashes are fine | `{ state }`: `"out"` asked, `"friend"` they had asked you |
| `fr_accept`, `fr_decline`, `fr_cancel` | `{ code }` | `{ state }` |
| `fr_remove`, `fr_block`, `fr_unblock` | `{ code }` | `{ state }` |
| `fr_visit` | `{ code }` | `{ code, name, char, hat, bob, rod, streak, species, mutants, lagoon }` |
| `fr_gift` | `{ to, note, fish: id }` or `{ to, note, bait: "cricket" }` | `{ id, who }`; the fish is gone from the state in the direct answer already |
| `fr_recall` | `{ id }` of a gift in `out` | `{ state }`: `"returned"`, or `"claimed"` when it was too late |
| `fr_claim` | `{ id }` of a gift in `gifts` | `{ who, note, kind, fish: id }` or `{ who, note, kind, bait, n }`; `{}` after a second click |
| `fr_haul` | `{}` | In the direct answer: `{ coins, fish: id, bait, n }` |
| `fr_leave` | `{}` | `{}` |

- `lagoon` is `null` until that friend has saved one, else `{ fish, decor, water, unknown }`.
  Each fish has `id, sp, q, size, hue, m, f, x, gen, name, seen, morph`, like one in the tank but without a value.
  `decor` lists the ids they own and show, all of them known to this version.
  Tide fish can be in there, and can be given like any other.
  `unknown` counts fish from a newer version that were left out.
- After `fr_claim` the fish lies face down in the cooler: go straight to flipping it.
- Ask before `fr_remove`, `fr_block` and `fr_leave`.
- A fish must be flipped before it can be given.
- Do not refresh on a timer.
  The `sync` the page sends every minute already takes care of it.

`news` lists what the refresh found, for small notices:
`ask` (someone wants to be friends), `gift` (one arrived), `claimed` (yours was opened), `back` (yours came home), `opened` (one you were opening is in the cooler).
Each has `who`.

### Errors

| `err` | When |
|---|---|
| `net`, `busy`, `slow`, `closed` | No connection, server trouble, too many requests, no new players today |
| `lost` | The server does not know this player any more |
| `code`, `self`, `asks`, `full`, `blocked` | Adding: typo, own code, 20 open requests, 50 friends on either side, you blocked them |
| `gone`, `friend` | It is not there any more, you are not friends |
| `daily`, `waiting` | One gift a day for each friend, five of yours are still unopened |
| `update`, `bad` | One side is too old |

A gift or a present that fails with `net` or `busy` is not lost and needs no second click.

## Rules

- A friend code has 8 signs without 0, 1, I, L and O.
  The last one is a check sign, so a typo is caught before anything is sent.
- Asking always gets the same answer, whether the code exists, is blocked or neither.
- A declined player is not told.
- A gift is one flipped fish or five pieces of bait, once a UTC day for each friend, with one of eight messages.
- A gifted fish loses its name, and counts for the journal but not as a catch.
- Removing or blocking someone sends unopened gifts between you home.
- The crew is you and your friends.
  Together they need 600 cards in a week, Monday to Sunday in UTC, for everyone's chest.
  Each player opens their own once a week, after 30 cards of their own, and may still open last week's.
  It holds a rare fish or better, five shrimp and coins.

## How a gift cannot get lost or doubled

1. The fish moves from the lagoon into `out` in the save, and the save is on the disk, before the server hears of it.
   A crash after that repeats the request with the same id.
2. The first request with an id decides it for good: sent or refused.
   The server keeps that decision, so a repeated or late copy only hears it again.
3. Taking back marks the id too, even if the server never saw it.
4. Opening saves a random key first.
   The server gives the fish to one key only, and gives it to that key again if the answer got lost.
5. Each side tells the server when its save is on the disk.
   Only then does the server let go, a week later.
6. These saves are written twice, so the backup agrees with the save.

`tests/friends_e2e.py` checks this with three players, lost and late requests, and hundreds of crashes: every fish must exist exactly once.

## Refreshing

The client asks the server when the home screen opens and then only if something changed, at most every 5 minutes, or else every 30.
Reviewing never sends anything.
When the server cannot be reached, it waits 5 minutes, then 10, up to an hour.
Requests run on their own thread, give up after 8 seconds of silence, and never hold up studying or closing Anki.

## Building the page without a server

`DF_JOINED=1 python3 tools/dev_server.py rich` starts with four pretend friends, a request and three gifts, one of them from a newer version.
Without `DF_JOINED` you start before joining.
`PORT=8795` picks another port.
The dev page calls `DF.friends` just as Anki does.

From the console:

- `DF.call("dev_friends", { mode: "offline" })`, or `"on"`, or `"lost"`.
- `DF.call("dev_friends", { cards: 600 })` gives the first friend enough cards to fill the chest at the next refresh.
- `DF.call("dev_friends", { joined: true })` or `{ joined: false }` starts over.

Pretend friends open your gift by the refresh after next.
`FRIENDS=http://127.0.0.1:8790` uses a real local server instead (`npm run dev` in `backend/`).
