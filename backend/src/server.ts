/**
 * Deckfishing friends: one Worker, one D1 database. docs/FRIENDS.md has the contract and what is stored.
 *
 * D1 runs one batch at a time, each as a transaction. So every rule that must hold when two requests race is a WHERE
 * clause inside a batch, never a read followed by a write.
 */
import * as C from "./check";
import { Refuse } from "./check";

export interface Env {
  DB: D1Database;
  RL_IP?: RateLimit; RL_JOIN?: RateLimit; RL_ME?: RateLimit;
  SAVE_EVERY?: string; JOINS_A_DAY?: string;
}

const DAY = 86400, MAX_BODY = 12_000;
export const MAX_FRIENDS = 50, MAX_ASKS = 20, MAX_IN = 50, MAX_BLOCKS = 200, MAX_WAITING = 5;
export const KEEP = { gift: 30, ask: 30, settled: 8, unused: 14, player: 180 };   // days
const HAUL = 600;   // cards a crew studies in a week for its chest
const FRIEND_OPS = ["request", "accept", "decline", "cancel", "remove", "block", "unblock"] as const;

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
const now = () => Math.floor(Date.now() / 1000);
const today = () => Math.floor(now() / DAY);

/** ISO week in UTC, Monday first. */
export function weekKey(t: number): string {
  const d = new Date((Math.floor(t / DAY) + 3 - ((Math.floor(t / DAY) + 3) % 7)) * DAY * 1000);   // that week's Thursday
  const first = Date.UTC(d.getUTCFullYear(), 0, 1);
  return `${d.getUTCFullYear()}-W${String(Math.floor((d.getTime() - first) / (7 * DAY * 1000)) + 1).padStart(2, "0")}`;
}

async function sha(s: string): Promise<string> {
  const b = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)));
  return Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
}

function newCode(): string {
  let s = "";
  while (s.length < 7) for (const b of crypto.getRandomValues(new Uint8Array(16))) if (b < 248 && s.length < 7) s += C.ALPHABET[b % 31];   // 248 = 8 * 31
  return C.withCheck(s);
}

// Used only where the rate limit binding is missing. Counts within one isolate, so it is a speed bump and no more.
const counts = new Map<string, number>();
async function limit(rl: RateLimit | undefined, key: string, max: number): Promise<void> {
  if (rl) { if (!(await rl.limit({ key })).success) throw new Refuse(429, "slow"); return; }
  const k = `${key}:${Math.floor(now() / 60)}`, n = (counts.get(k) ?? 0) + 1;
  if (counts.size > 5000) counts.clear();
  counts.set(k, n);
  if (n > max) throw new Refuse(429, "slow");
}

/** Reads at most MAX_BODY bytes, whatever Content-Length says. */
async function body(req: Request): Promise<unknown> {
  if (Number(req.headers.get("Content-Length") ?? 0) > MAX_BODY) throw new Refuse(413, "size");
  const parts: Uint8Array[] = []; let n = 0;
  if (req.body) for await (const p of req.body as unknown as AsyncIterable<Uint8Array>) { n += p.length; if (n > MAX_BODY) throw new Refuse(413, "size"); parts.push(p); }
  const all = new Uint8Array(n); let at = 0;
  for (const p of parts) { all.set(p, at); at += p.length; }
  try { return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(all)); } catch { throw new Refuse(400, "bad"); }
}

/** The client makes the token, so a join whose answer got lost can be repeated and finds the same player. */
async function join(env: Env, th: string, v: unknown, ip: string): Promise<Response> {
  await limit(env.RL_JOIN, ip, 6);
  const name = C.name(C.obj(v, ["name"]).name), t = now(), max = Number(env.JOINS_A_DAY ?? 1000);
  const have = () => env.DB.prepare("SELECT code FROM players WHERE th=?").bind(th).first<string>("code");
  let mine = await have();
  if (mine) return json({ code: mine });
  if (((await env.DB.prepare("SELECT joins FROM days WHERE day=?").bind(today()).first<number>("joins")) ?? 0) >= max) throw new Refuse(503, "closed");
  for (let i = 0; i < 5 && !mine; i++) {
    await env.DB.batch([
      env.DB.prepare("INSERT INTO players (code,th,name,created,seen) VALUES (?,?,?,?,?) ON CONFLICT DO NOTHING").bind(newCode(), th, name, t, today()),
      env.DB.prepare("INSERT INTO days (day,joins) SELECT ?,1 WHERE changes()>0 ON CONFLICT (day) DO UPDATE SET joins=joins+1").bind(today()),
    ]);
    mine = await have();
  }
  if (!mine) throw new Refuse(503, "busy");
  return json({ code: mine }, 201);
}

/** Everything the friends page shows. */
async function view(env: Env, me: string, before: D1PreparedStatement[] = []) {
  const db = env.DB, W = weekKey(now()), PW = weekKey(now() - 7 * DAY);
  const out = await db.batch<any>([
    ...before,
    db.prepare("SELECT code,name,week,cards,pcards FROM players WHERE code=?").bind(me),
    db.prepare(`SELECT l.other,l.state,l.t,p.name,p.char,p.hat,p.bob,p.rod,p.streak,p.species,p.mutants,p.week,p.cards,p.pcards,p.seen FROM links l
      LEFT JOIN players p ON p.code=l.other AND l.state IN ('friend','in') WHERE l.me=?`).bind(me),
    db.prepare("SELECT id,dst,day,state,sopen FROM gifts WHERE src=?").bind(me),
    db.prepare(`SELECT g.id,g.src,g.note,g.kind,g.body,g.t,p.name FROM gifts g LEFT JOIN players p ON p.code=g.src
      WHERE g.dst=? AND g.state='sent' ORDER BY g.t LIMIT 40`).bind(me),
  ]);
  const [[self], links, sent, gifts] = out.slice(before.length).map((r) => r.results);
  const cards = (p: any) => (p.week === W ? p.cards : 0), last = (p: any) => (p.week === W ? p.pcards : p.week === PW ? p.cards : 0);
  const of = (s: string) => links.filter((l) => l.state === s), friends = of("friend").filter((l) => l.name !== null);
  const gave = new Set(sent.filter((g) => g.day === today() && (g.state === "sent" || g.state === "claimed")).map((g) => g.dst));
  const sum = (f: (p: any) => number) => friends.reduce((n, p) => n + f(p), f(self));
  return {
    done: out,
    data: {
      code: me, name: self.name, week: W,
      friends: friends.map((l) => ({ code: l.other, name: l.name, char: l.char, hat: l.hat, bob: l.bob, rod: l.rod, streak: l.streak, species: l.species, mutants: l.mutants,
        cards: cards(l), ago: Math.max(0, today() - l.seen), gift: !gave.has(l.other) })),
      asks: of("in").filter((l) => l.name !== null).map((l) => ({ code: l.other, name: l.name, char: l.char, hat: l.hat, bob: l.bob })),
      sent: of("out").map((l) => l.other), blocked: of("block").map((l) => l.other),
      gifts: gifts.map((g) => ({ id: g.id, from: g.src, name: g.name ?? "", note: g.note, kind: g.kind, item: JSON.parse(g.body), t: g.t })),
      done: sent.filter((g) => g.sopen && (g.state === "claimed" || g.state === "returned")).map((g) => ({ id: g.id, state: g.state })),
      haul: { goal: HAUL, crew: friends.length + 1, weeks: [{ week: W, sum: sum(cards), mine: cards(self) }, { week: PW, sum: sum(last), mine: last(self) }] },
    },
  };
}

async function sync(env: Env, me: string, v: unknown): Promise<Response> {
  const o = C.obj(v, ["name", "char", "hat", "bob", "rod", "streak", "species", "mutants", "week", "cards", "ack"], ["lagoon"]), db = env.DB, t = now();
  const every = Number(env.SAVE_EVERY ?? 120), W = weekKey(t), ack = JSON.stringify(C.ids(o.ack));
  const p = [C.name(o.name), C.id(o.char), C.worn(o.hat), C.worn(o.bob), C.int(o.rod, 0, 99), C.int(o.streak, 0, 99999), C.int(o.species, 0, 9999), C.int(o.mutants, 0, 999)];
  const cards = C.int(o.cards, 0, 50000), n = C.week(o.week) === W ? cards : 0;
  // A row is written only when something changed, and never more often than SAVE_EVERY seconds.
  const st = [db.prepare(`UPDATE players SET name=?1,char=?2,hat=?3,bob=?4,rod=?5,streak=?6,species=?7,mutants=?8,
      pcards=CASE week WHEN ?9 THEN pcards WHEN ?10 THEN cards ELSE 0 END,cards=?11,week=?9,seen=?12,saved=?13
      WHERE code=?14 AND saved<=?13-?15 AND (name,char,hat,bob,rod,streak,species,mutants,week,cards,seen) IS NOT (?1,?2,?3,?4,?5,?6,?7,?8,?9,?11,?12)`)
    .bind(...p, W, weekKey(t - 7 * DAY), n, today(), t, me, every)];
  if (o.lagoon !== undefined) st.push(db.prepare(`INSERT INTO lagoons (code,j,saved) VALUES (?1,?2,?3)
      ON CONFLICT (code) DO UPDATE SET j=?2,saved=?3 WHERE saved<=?3-?4`).bind(me, C.lagoon(o.lagoon), t, every));
  if (ack !== "[]") st.push(
    db.prepare("UPDATE gifts SET sopen=0,t=? WHERE id IN (SELECT value FROM json_each(?)) AND src=? AND state IN ('claimed','returned')").bind(t, ack, me),
    db.prepare("UPDATE gifts SET dopen=0,body='',t=? WHERE id IN (SELECT value FROM json_each(?)) AND dst=? AND state='claimed'").bind(t, ack, me));
  const r = await view(env, me, st);
  return json({ ...r.data, kept: o.lagoon !== undefined && r.done[1].meta.changes > 0 });
}

async function friend(env: Env, me: string, v: unknown): Promise<Response> {
  const o = C.obj(v, ["do", "code"]), op = C.oneOf(o.do, FRIEND_OPS), other = C.code(o.code), db = env.DB, t = now();
  if (other === me) throw new Refuse(409, "self");
  const row = (a: string, b: string) => db.prepare("SELECT state FROM links WHERE me=? AND other=?").bind(a, b);
  const back = () => db.prepare(`UPDATE gifts SET state='returned',dopen=0,body='' WHERE state='sent' AND ((src=?1 AND dst=?2) OR (src=?2 AND dst=?1))`).bind(me, other);
  const drop = (a: string, b: string, states: string) => db.prepare(`DELETE FROM links WHERE me=? AND other=? AND state IN (${states})`).bind(a, b);
  const st: D1PreparedStatement[] = [];
  if (op === "request" || op === "accept") {
    const count = (who: string, s: string) => `(SELECT COUNT(*) FROM links WHERE me=${who} AND state='${s}')`;
    // They have asked me: both sides become friends in one step.
    st.push(db.prepare(`UPDATE links SET state='friend',t=?3 WHERE me=?2 AND other=?1 AND state='out'
        AND NOT EXISTS (SELECT 1 FROM links WHERE me=?1 AND other=?2 AND state='block')
        AND ${count("?1", "friend")}<${MAX_FRIENDS} AND ${count("?2", "friend")}<${MAX_FRIENDS}`).bind(me, other, t),
      db.prepare(`INSERT INTO links (me,other,state,t) SELECT ?1,?2,'friend',?3 WHERE EXISTS (SELECT 1 FROM links WHERE me=?2 AND other=?1 AND state='friend')
        ON CONFLICT (me,other) DO UPDATE SET state='friend' WHERE state!='friend'`).bind(me, other, t));
    // Otherwise ask. The answer is the same whether the code exists, is blocked or has a full inbox.
    if (op === "request") st.push(
      db.prepare(`INSERT INTO links (me,other,state,t) SELECT ?2,?1,'in',?3 WHERE EXISTS (SELECT 1 FROM players WHERE code=?2)
        AND NOT EXISTS (SELECT 1 FROM links WHERE me=?1 AND other=?2) AND ${count("?1", "out")}<${MAX_ASKS} AND ${count("?2", "in")}<${MAX_IN}
        ON CONFLICT DO NOTHING`).bind(me, other, t),
      db.prepare(`INSERT INTO links (me,other,state,t) SELECT ?1,?2,'out',?3 WHERE ${count("?1", "out")}<${MAX_ASKS} ON CONFLICT DO NOTHING`).bind(me, other, t));
  }
  if (op === "decline") st.push(drop(me, other, "'in'"));   // they are not told
  if (op === "cancel") st.push(drop(me, other, "'out'"), drop(other, me, "'in'"));
  if (op === "remove") st.push(drop(me, other, "'friend'"), drop(other, me, "'friend'"), back());
  if (op === "block") st.push(
    db.prepare(`INSERT INTO links (me,other,state,t) SELECT ?1,?2,'block',?3 WHERE (SELECT COUNT(*) FROM links WHERE me=?1 AND state='block')<${MAX_BLOCKS}
      ON CONFLICT (me,other) DO UPDATE SET state='block',t=?3`).bind(me, other, t),
    drop(other, me, "'friend','in'"), back());
  if (op === "unblock") st.push(drop(me, other, "'block'"));
  const r = await view(env, me, [...st, row(me, other)]), state = r.done[st.length].results[0]?.state ?? null;
  if (op === "request" && state === null) throw new Refuse(409, "asks");
  if (op === "request" && state === "block") throw new Refuse(409, "blocked");
  if (op === "request" && state === "in") throw new Refuse(409, "full");
  if (op === "accept" && state !== "friend") throw new Refuse(409, state === "in" && (await row(other, me).first("state")) === "out" ? "full" : "gone");
  if (op === "block" && state !== "block") throw new Refuse(409, "full");
  return json({ ...r.data, state });
}

async function visit(env: Env, me: string, v: unknown): Promise<Response> {
  const other = C.code(C.obj(v, ["code"]).code);
  const r = await env.DB.prepare(`SELECT p.code,p.name,p.char,p.hat,p.bob,p.rod,p.streak,p.species,p.mutants,g.j FROM links l JOIN players p ON p.code=l.other
      LEFT JOIN lagoons g ON g.code=l.other WHERE l.me=? AND l.other=? AND l.state='friend'`).bind(me, other).first<any>();
  if (!r) throw new Refuse(409, "friend");
  const { j, ...p } = r;
  return json({ ...p, lagoon: j ? JSON.parse(j) : null });
}

/** The id comes from the sender, and the first request to arrive with it decides for good: sent, or refused. */
async function gift(env: Env, me: string, v: unknown): Promise<Response> {
  const o = C.obj(v, ["id", "to", "note", "kind", "item"]), gid = C.hex(o.id), to = C.code(o.to), note = C.id(o.note);
  const kind = C.oneOf(o.kind, ["fish", "bait"] as const), item = C.present(kind, o.item), db = env.DB, d = today(), t = now();
  const FRIEND = "EXISTS (SELECT 1 FROM links WHERE me=?2 AND other=?3 AND state='friend')";
  const TODAY = "EXISTS (SELECT 1 FROM gifts WHERE src=?2 AND dst=?3 AND day=?4 AND state IN ('sent','claimed'))";
  const WAITING = "(SELECT COUNT(*) FROM gifts WHERE src=?2 AND dst=?3 AND state='sent')";
  const [, , why, got] = await db.batch<any>([
    db.prepare(`INSERT INTO gifts (id,src,dst,day,t,note,kind,body,state,sopen,dopen) SELECT ?1,?2,?3,?4,?5,?6,?7,?8,'sent',1,1
      WHERE ${FRIEND} AND NOT ${TODAY} AND ${WAITING}<${MAX_WAITING} ON CONFLICT DO NOTHING`).bind(gid, me, to, d, t, note, kind, item),
    db.prepare(`INSERT INTO gifts (id,src,dst,day,t,note,kind,body,state,sopen,dopen) VALUES (?1,?2,?3,?4,?5,?6,?7,'','refused',0,0)
      ON CONFLICT DO NOTHING`).bind(gid, me, to, d, t, note, kind),
    db.prepare(`SELECT ?1 AS id, ${FRIEND} AS friend, ${TODAY} AS daily`).bind(gid, me, to, d),
    db.prepare("SELECT state FROM gifts WHERE id=? AND src=?").bind(gid, me),
  ]);
  const state = got.results[0]?.state ?? "refused", w = why.results[0];
  if (state === "refused") throw new Refuse(409, !w.friend ? "friend" : w.daily ? "daily" : "waiting");
  return json({ state });
}

/** `key` belongs to one device, so a copied save cannot open the same present twice. The same key may ask again. */
async function claim(env: Env, me: string, v: unknown): Promise<Response> {
  const o = C.obj(v, ["id", "key"]), gid = C.hex(o.id), key = C.hex(o.key), db = env.DB;
  const [, r] = await db.batch<any>([
    db.prepare("UPDATE gifts SET state='claimed',key=? WHERE id=? AND dst=? AND state='sent'").bind(key, gid, me),
    db.prepare(`SELECT g.src,g.note,g.kind,g.body,p.name FROM gifts g LEFT JOIN players p ON p.code=g.src
      WHERE g.id=? AND g.dst=? AND g.key=? AND g.state='claimed' AND g.dopen=1`).bind(gid, me, key),
  ]);
  const g = r.results[0];
  if (!g) throw new Refuse(409, "gone");
  return json({ from: g.src, name: g.name ?? "", note: g.note, kind: g.kind, item: JSON.parse(g.body) });
}

/** Takes back presents nobody opened. An id the server never saw is marked too, in case its request is still on the way. */
async function recall(env: Env, me: string, v: unknown): Promise<Response> {
  const all = JSON.stringify(C.ids(C.obj(v, ["ids"]).ids)), db = env.DB;
  const [, , r] = await db.batch<any>([
    db.prepare(`INSERT INTO gifts (id,src,dst,day,t,note,kind,body,state,sopen,dopen) SELECT value,?2,'',?3,?4,'','','','returned',1,0
      FROM json_each(?1) WHERE true ON CONFLICT DO NOTHING`).bind(all, me, today(), now()),
    db.prepare("UPDATE gifts SET state='returned',dopen=0,body='' WHERE id IN (SELECT value FROM json_each(?)) AND src=? AND state='sent'").bind(all, me),
    db.prepare("SELECT id,state FROM gifts WHERE id IN (SELECT value FROM json_each(?)) AND src=?").bind(all, me),
  ]);
  return json({ states: Object.fromEntries(r.results.map((g: any) => [g.id, g.state])) });
}

/** Deletes a player. Presents still waiting for them go back; presents of theirs being opened lose their sender. */
const erase = (db: D1Database, me: string) => db.batch([
  "UPDATE gifts SET state='returned',dst='',dopen=0,body='' WHERE dst=? AND state='sent'",
  "UPDATE gifts SET dst='',dopen=0,body='' WHERE dst=?",
  "DELETE FROM gifts WHERE src=? AND (state!='claimed' OR dopen=0)",
  "UPDATE gifts SET src='',sopen=0 WHERE src=?",
  "DELETE FROM links WHERE me=?", "DELETE FROM links WHERE other=?", "DELETE FROM lagoons WHERE code=?", "DELETE FROM players WHERE code=?",
].map((q) => db.prepare(q).bind(me)));

export async function cleanup(env: Env): Promise<void> {
  const db = env.DB, t = now();
  await db.batch([
    db.prepare("UPDATE gifts SET state='returned',dopen=0,body='' WHERE state='sent' AND t<?").bind(t - KEEP.gift * DAY),
    db.prepare("DELETE FROM gifts WHERE sopen=0 AND dopen=0 AND t<?").bind(t - KEEP.settled * DAY),
    db.prepare("DELETE FROM links WHERE state IN ('in','out') AND t<?").bind(t - KEEP.ask * DAY),
    db.prepare("DELETE FROM days WHERE day<?").bind(today() - 2),
  ]);
  const old = await db.prepare("SELECT code FROM players WHERE seen<? OR (saved=0 AND created<?) LIMIT 40")
    .bind(today() - KEEP.player, t - KEEP.unused * DAY).all<{ code: string }>();
  for (const p of old.results) await erase(db, p.code);
}

async function route(env: Env, req: Request): Promise<Response> {
  const path = new URL(req.url).pathname;
  if (path === "/" && req.method === "GET") return json({ ok: true });
  if (req.method !== "POST") throw new Refuse(404, "path");
  const ip = req.headers.get("CF-Connecting-IP") ?? "none";
  await limit(env.RL_IP, ip, 90);
  const token = /^Bearer ([0-9a-f]{64})$/.exec(req.headers.get("Authorization") ?? "")?.[1];
  if (!token) throw new Refuse(401, "who");
  const th = await sha(token);
  await limit(env.RL_ME, th, 30);
  if (path === "/v1/join") return join(env, th, await body(req), ip);
  const run = ({ "/v1/sync": sync, "/v1/friend": friend, "/v1/visit": visit, "/v1/gift": gift, "/v1/claim": claim, "/v1/recall": recall } as Record<string, typeof sync>)[path];
  if (!run && path !== "/v1/leave") throw new Refuse(404, "path");
  const me = await env.DB.prepare("SELECT code FROM players WHERE th=?").bind(th).first<string>("code");
  if (!me) throw new Refuse(401, "who");
  if (!run) { await erase(env.DB, me); return json({ ok: true }); }
  return run(env, me, await body(req));
}

export default {
  async fetch(req, env): Promise<Response> {
    try { return await route(env, req); } catch (e) {
      // Nothing is logged: an error text can hold what somebody sent.
      return e instanceof Refuse ? json({ error: e.code }, e.status) : json({ error: "busy" }, 503);
    }
  },
  async scheduled(_c, env): Promise<void> { await cleanup(env); },
} satisfies ExportedHandler<Env>;
