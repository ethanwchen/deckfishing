# Deckfishing friends server

One Cloudflare Worker and one D1 database.
What it does, what it stores and the rules for gifts are in `docs/FRIENDS.md`.

- `src/server.ts` has the requests, `src/check.ts` checks everything that arrives, `migrations/` has the tables.
- `src/index.ts` is only the entry point, because the Workers runtime refuses to start when it exports anything but handlers.
- `test/clock.ts` is the same server with a clock that tests can move, and is never deployed.

## Work on it

None of this needs a Cloudflare account.

- `npm ci` once.
- `npm test` checks types and runs the tests against a local database.
- `npm run dev` serves it at http://127.0.0.1:8790.
- `python3 ../tests/friends_e2e.py 3000` plays the add-on's client against it, with lost answers, late requests and crashes.

## Go live

The owner runs these, in this folder.
Nothing here has been run yet.

1. `npm ci && npm test`
2. `npx wrangler login` opens the browser and asks for access to the Cloudflare account.
3. `npx wrangler whoami` shows which account that is.
4. `npx wrangler d1 create deckfishing-friends` creates the database and prints its id.
   If it offers to edit the config, say no.
5. Put that id in `wrangler.jsonc` in place of `REPLACE-WITH-YOUR-D1-DATABASE-ID`.
6. `npx wrangler d1 migrations apply DB --remote` creates the tables.
7. `npx wrangler deploy` starts the server and prints its address.
8. Open that address in a browser: it should answer `{"ok":true}`.
9. Put the address in `addon/config.json` as `friends_server`, without a slash at the end.
10. Run `./build.sh` in the folder above and try it with two Anki profiles before publishing.

The address looks like `https://deckfishing-friends.NAME.workers.dev`, and NAME belongs to the whole Cloudflare account.
Every player can see it, so if NAME says more about you than you like, connect a domain first (Workers, Settings, Domains).
Choose the address before publishing: players who changed any Deckfishing setting keep the old one.

## Later

- After a change here: `npm test`, then `npx wrangler deploy`.
- New tables or columns go in a new file in `migrations/`, applied with step 6 before deploying.
- `npx wrangler rollback` goes back to the version before.
- To switch friends off for everyone, publish the add-on with an empty `friends_server`.
  Players who changed a setting keep the address, so also run `npx wrangler delete`; the game goes on without it.
- To delete everything: `npx wrangler delete`, then `npx wrangler d1 delete deckfishing-friends`.

## Limits

Set in `wrangler.jsonc` and at the top of `src/server.ts`.

- Requests a minute: 30 for each player and 90 for each address, with 6 joins.
  Cloudflare counts these at each of its locations and only roughly.
- New players: 1,000 a day in all.
- A request holds at most 12,000 bytes.
- A profile and a lagoon are saved at most once every two minutes, and only when they changed.

## What the free plan carries

The free plan gives 100,000 requests, 5 million rows read and 100,000 rows written a day, 500 MB for one database, and 10 ms of processor time for each request.
The requests and rows are shared by everything on the same account, so other Workers there count too.

`npm test` prints the rows each request costs.
A player with seven friends, on a busy day, is taken as 8 refreshes with something new, one gift sent and one received:

| | Each player a day | Players a day on the free plan |
|---|---|---|
| Requests | about 10 | about 10,000 |
| Rows written | about 26 | about 3,800 |
| Rows read | about 200 | about 25,000 |

Writing is what runs out first, at about 3,800 players a day.
The size is no problem: a player takes about 6 KB, so the database holds some 80,000.
When a limit is reached the server answers with errors until midnight UTC.
The game does not notice, and gifts wait in the save until the next day.
