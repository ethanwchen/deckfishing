-- Everything the server knows. Times are unix seconds, days are UTC days since 1970, weeks look like 2026-W52.
CREATE TABLE players (
  code TEXT PRIMARY KEY, th TEXT NOT NULL UNIQUE,          -- th: SHA-256 of the token; the token itself is never stored
  name TEXT NOT NULL, char TEXT NOT NULL DEFAULT 'otter', hat TEXT NOT NULL DEFAULT '', bob TEXT NOT NULL DEFAULT '', rod INTEGER NOT NULL DEFAULT 0, streak INTEGER NOT NULL DEFAULT 0,
  species INTEGER NOT NULL DEFAULT 0, mutants INTEGER NOT NULL DEFAULT 0,
  week TEXT NOT NULL DEFAULT '', cards INTEGER NOT NULL DEFAULT 0, pcards INTEGER NOT NULL DEFAULT 0,   -- this week and the one before
  created INTEGER NOT NULL, seen INTEGER NOT NULL, saved INTEGER NOT NULL DEFAULT 0
) WITHOUT ROWID;

-- Apart from players, so that a friend list never reads the big column.
CREATE TABLE lagoons (code TEXT PRIMARY KEY, j TEXT NOT NULL, saved INTEGER NOT NULL) WITHOUT ROWID;

-- One row per side: 'out' I asked, 'in' they asked me, 'friend', 'block' I blocked them.
CREATE TABLE links (me TEXT NOT NULL, other TEXT NOT NULL, state TEXT NOT NULL, t INTEGER NOT NULL, PRIMARY KEY (me, other)) WITHOUT ROWID;
CREATE INDEX links_other ON links (other);

-- state: sent -> claimed | returned, or refused from the start. A row stays for a week after it is settled, so a copy of
-- an old request that arrives late meets the decision instead of sending the fish twice. t: sent, then settled.
CREATE TABLE gifts (
  id TEXT PRIMARY KEY, src TEXT NOT NULL, dst TEXT NOT NULL, day INTEGER NOT NULL, t INTEGER NOT NULL,
  note TEXT NOT NULL, kind TEXT NOT NULL, body TEXT NOT NULL, state TEXT NOT NULL, key TEXT,
  sopen INTEGER NOT NULL, dopen INTEGER NOT NULL           -- 1 until the sender / receiver has saved the outcome
) WITHOUT ROWID;
CREATE INDEX gifts_out ON gifts (src, dst, day);
CREATE INDEX gifts_in ON gifts (dst);

CREATE TABLE days (day INTEGER PRIMARY KEY, joins INTEGER NOT NULL);
