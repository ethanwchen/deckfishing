import { applyD1Migrations } from "cloudflare:test";
import { env, exports } from "cloudflare:workers";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import worker, { cleanup, weekKey, KEEP, MAX_ASKS, MAX_FRIENDS } from "../src/server";
import { ALPHABET, withCheck } from "../src/check";

const DAY = 86400, db = env.DB, T = () => Math.floor(Date.now() / 1000);
const rnd = (n: number) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (b) => b.toString(16).padStart(2, "0")).join("");
const FISH = { sp: "koi", q: 2, size: 41.5, hue: -4, m: ["gold", null], f: [0, 1], x: "slime", gen: 1 };
const LAGOON = { fish: [{ sp: "koi", q: 2, size: 41.5, hue: -4, m: ["gold", null], f: [0, 1], x: null, name: "Bob" }], decor: ["coral"], water: "pond" };
type P = { token: string; code: string };

beforeAll(() => applyD1Migrations(db, env.MIGRATIONS));
beforeEach(() => db.batch(["players", "lagoons", "links", "gifts", "days"].map((t) => db.prepare(`DELETE FROM ${t}`))));

async function raw(path: string, init: RequestInit) {
  const r = await exports.default.fetch(new Request("https://friends.test" + path, init));
  return { status: r.status, body: (await r.json()) as any };
}
let ip = 0;
const call = (path: string, body: unknown, token?: string) => raw("/v1/" + path, { method: "POST", body: JSON.stringify(body),
  headers: { "CF-Connecting-IP": `10.0.${++ip >> 8}.${ip & 255}`, ...(token ? { Authorization: `Bearer ${token}` } : {}) } });
async function ok(path: string, body: unknown, p: P) { const r = await call(path, body, p.token); expect(r, JSON.stringify(r.body)).toMatchObject({ status: 200 }); return r.body; }
async function no(error: string, path: string, body: unknown, p: P) { const r = await call(path, body, p.token); expect(r.body).toEqual({ error }); return r; }
async function join(name: string): Promise<P> { const token = rnd(32), r = await call("join", { name }, token); expect(r.status).toBe(201); return { token, code: r.body.code }; }
const prof = (o = {}) => ({ name: "Pip", char: "duck", hat: "beanie", bob: "", rod: 2, streak: 3, species: 9, mutants: 1, week: weekKey(T()), cards: 10, ack: [], ...o });
const sync = (p: P, o = {}) => ok("sync", prof(o), p);
const fr = (p: P, op: string, o: P | string) => ok("friend", { do: op, code: typeof o === "string" ? o : o.code }, p);
async function pair() { const a = await join("Ada"), b = await join("Bo"); await fr(a, "request", b); await fr(b, "accept", a); return [a, b]; }
const present = (to: P, o = {}) => ({ id: rnd(16), to: to.code, note: "luck", kind: "fish", item: FISH, ...o });
const n = async (q: string) => (await db.prepare(q).first<number>("n"))!;
const nextDay = () => db.prepare("UPDATE gifts SET day=day-1").run();

describe("joining", () => {
  it("stores only a hash and answers a repeated join with the same code", async () => {
    const token = rnd(32), a = await call("join", { name: "Ada" }, token), b = await call("join", { name: "Ada" }, token);
    expect(b.body.code).toBe(a.body.code); expect(await n("SELECT COUNT(*) n FROM players")).toBe(1); expect(await n("SELECT joins n FROM days")).toBe(1);
    expect(JSON.stringify((await db.prepare("SELECT * FROM players").all()).results)).not.toContain(token);
  });
  it("makes one player when the same join arrives five times at once", async () => {
    const token = rnd(32), r = await Promise.all(Array.from({ length: 5 }, () => call("join", { name: "Ada" }, token)));
    expect(new Set(r.map((x) => x.body.code)).size).toBe(1); expect(await n("SELECT COUNT(*) n FROM players")).toBe(1);
  });
  it("cleans names and refuses empty ones", async () => {
    const a = await join("  <b>O'Neil\u202e\u0000 \u200b the   very long fisher</b> ");
    expect((await sync(a, { name: "<i>D'\u0007ot" })).name).toBe("iD\u2019ot");
    expect((await call("join", { name: "<>\u200b " }, rnd(32))).body).toEqual({ error: "bad" });
  });
  it("closes for the day at the cap", async () => {
    await db.prepare("INSERT INTO days VALUES (?,1000)").bind(Math.floor(T() / DAY)).run();
    expect((await call("join", { name: "Ada" }, rnd(32))).body).toEqual({ error: "closed" });
  });
  it("wants a token of the right shape that it knows", async () => {
    for (const t of [undefined, "x", rnd(32), rnd(16)]) expect((await call("sync", prof(), t)).status).toBe(401);
  });
  it("refuses codes with a typo", async () => {
    const a = await join("Ada"), good = withCheck("ABCDEFG");
    for (let i = 0; i < 8; i++) { const c = ALPHABET[(ALPHABET.indexOf(good[i]) + 3) % 31]; await no("code", "friend", { do: "request", code: good.slice(0, i) + c + good.slice(i + 1) }, a); }
  });
});

describe("checking what arrives", () => {
  it("refuses unknown fields, wrong types and absurd numbers", async () => {
    const a = await join("Ada");
    for (const o of [{ deck: "Bio" }, { rod: "3" }, { rod: 1.5 }, { rod: -1 }, { cards: 1e9 }, { char: "<img>" }, { char: "A" }, { hat: "<b>" }, { hat: null }, { hat: undefined }, { bob: 3 }, { ack: ["x"] }, { ack: Array(51).fill(rnd(16)) }, { week: "now" },
      { lagoon: { ...LAGOON, fish: Array(27).fill(LAGOON.fish[0]) } }, { lagoon: { ...LAGOON, email: "x" } }, { lagoon: { ...LAGOON, fish: [{ ...LAGOON.fish[0], size: -1 }] } },
      { lagoon: { ...LAGOON, fish: [{ ...LAGOON.fish[0], m: ["gold"] }] } }, { lagoon: { ...LAGOON, fish: [{ ...LAGOON.fish[0], q: 9 }] } }, { lagoon: null }]) await no("bad", "sync", prof(o), a);
    await ok("sync", prof({ lagoon: { ...LAGOON, fish: [{ ...LAGOON.fish[0], sp: "a-species-from-2031" }] } }), a);
  });
  it("limits the body, with or without a length", async () => {
    const a = await join("Ada"), h = { Authorization: `Bearer ${a.token}`, "CF-Connecting-IP": "10.9.9.9" }, big = " ".repeat(13000);
    expect((await raw("/v1/sync", { method: "POST", headers: h, body: big })).status).toBe(413);
    const s = new ReadableStream({ start(c) { for (let i = 0; i < 30; i++) c.enqueue(new TextEncoder().encode(big.slice(0, 1000))); c.close(); } });
    expect((await raw("/v1/sync", { method: "POST", headers: h, body: s })).status).toBe(413);
    for (const b of ["", "[]", "null", "{", "3"]) expect((await raw("/v1/sync", { method: "POST", headers: h, body: b })).status).toBe(400);
  });
  it("takes the fullest lagoon there can be", async () => {
    const a = await join("Ada"), f = { sp: "a".repeat(24), q: 5, size: 9999.9, hue: -180, m: ["b".repeat(24), "c".repeat(24)], f: [1, 1], x: "d".repeat(24), name: "\u{1F41F}".repeat(18) };
    expect((await ok("sync", prof({ lagoon: { fish: Array(26).fill(f), decor: Array(40).fill("e".repeat(24)), water: "sky" }, ack: Array.from({ length: 20 }, () => rnd(16)) }), a)).kept).toBe(true);
  });
  it("slows down a flood from one player", async () => {
    const a = await join("Ada"), r = await Promise.all(Array.from({ length: 40 }, () => call("visit", { code: a.code }, a.token)));
    expect(r.filter((x) => x.status === 429).length).toBeGreaterThan(5);
  });
  it("saves at most once every two minutes and only when something changed", async () => {
    const a = await join("Ada"); await sync(a, { cards: 5, lagoon: LAGOON });
    const r = await sync(a, { cards: 9, lagoon: { ...LAGOON, water: "sea" } }); expect(r.kept).toBe(false); expect(r.haul.weeks[0].mine).toBe(5);
    await db.batch([db.prepare("UPDATE players SET saved=saved-200"), db.prepare("UPDATE lagoons SET saved=saved-200")]);
    const s = await sync(a, { cards: 9, lagoon: { ...LAGOON, water: "sea" } }); expect(s.kept).toBe(true); expect(s.haul.weeks[0].mine).toBe(9);
  });
});

describe("friends", () => {
  it("asks, shows who asks, and accepts", async () => {
    const a = await join("Ada"), b = await join("Bo");
    const r = await fr(a, "request", b); expect(r).toMatchObject({ state: "out", sent: [b.code], friends: [] });
    expect((await sync(b)).asks).toEqual([{ code: a.code, name: "Ada", char: "otter", hat: "", bob: "" }]);
    expect((await fr(b, "accept", a)).friends[0]).toMatchObject({ code: a.code, name: "Ada", gift: true, ago: 0 });
    expect((await sync(a)).friends[0].code).toBe(b.code);
  });
  it("answers the same for a real code, an unused one, a full inbox and one that blocked you", async () => {
    const a = await join("Ada"), real = await join("Bo"), blocker = await join("Cy"), full = await join("Di");
    await fr(blocker, "block", a);
    await db.batch(Array.from({ length: 50 }, (_, i) => db.prepare("INSERT INTO links VALUES (?,?,'in',1)").bind(full.code, "X" + i)));
    const seen = []; for (const c of [real.code, withCheck("ZZZZZZZ"), blocker.code, full.code]) { const r = await fr(a, "request", c); seen.push(JSON.stringify(r).replaceAll(c, "?")); await fr(a, "cancel", c); }
    expect(new Set(seen).size).toBe(1);
    expect((await sync(blocker)).asks).toEqual([]);
  });
  it("does not show a stranger anything", async () => {
    const [a] = await pair(), c = await join("Cy"); await fr(c, "request", a);
    await no("friend", "visit", { code: a.code }, c); await no("friend", "gift", present(a), c);
    await fr(c, "block", a); expect(JSON.stringify(await sync(c))).not.toContain("Ada");
  });
  it("cannot be accepted by the one who asked", async () => {
    const a = await join("Ada"), b = await join("Bo"); await fr(a, "request", b); await no("gone", "friend", { do: "accept", code: b.code }, a);
    await fr(a, "request", b); expect((await sync(a)).friends).toEqual([]);
  });
  it("makes friends when both ask, even at the same moment", async () => {
    const a = await join("Ada"), b = await join("Bo"); await Promise.all([fr(a, "request", b), fr(b, "request", a)]);
    expect((await sync(a)).friends.length).toBe(1); expect((await sync(b)).friends.length).toBe(1);
  });
  it("declines quietly, and asking again changes nothing", async () => {
    const a = await join("Ada"), b = await join("Bo"); await fr(a, "request", b); await fr(b, "decline", a); await fr(a, "request", b);
    expect((await sync(a)).sent).toEqual([b.code]); expect((await sync(b)).asks).toEqual([]);
  });
  it("removes on both sides, and blocks", async () => {
    const [a, b] = await pair(); await fr(a, "remove", b); expect((await sync(b)).friends).toEqual([]);
    await fr(a, "block", b); await fr(b, "request", a); expect((await sync(a)).asks).toEqual([]);
    await no("blocked", "friend", { do: "request", code: b.code }, a); await no("gone", "friend", { do: "accept", code: b.code }, a);
    await fr(a, "unblock", b); expect((await fr(a, "request", b)).state).toBe("friend");   // b had asked
  });
  it("holds the limits when many accept at once", async () => {
    const a = await join("Ada"), many = await Promise.all(Array.from({ length: 4 }, (_, i) => join("P" + i)));
    await db.batch(Array.from({ length: MAX_FRIENDS - 2 }, (_, i) => db.prepare("INSERT INTO links VALUES (?,?,'friend',1)").bind(a.code, "X" + i)));
    for (const p of many) await fr(a, "request", p);
    const r = await Promise.all(many.map((p) => call("friend", { do: "accept", code: a.code }, p.token)));
    expect(r.filter((x) => x.status === 200).length).toBe(2); expect(r.filter((x) => x.body.error === "full").length).toBe(2);
    expect(await n(`SELECT COUNT(*) n FROM links WHERE state='friend' AND me='${a.code}'`)).toBe(MAX_FRIENDS);
  });
  it("limits open requests", async () => {
    const a = await join("Ada");
    for (let i = 0; i < MAX_ASKS; i++) await fr(a, "request", withCheck("ABCDEF" + ALPHABET[i]));
    await no("asks", "friend", { do: "request", code: withCheck("ZZZZZZZ") }, a); await no("self", "friend", { do: "request", code: a.code }, a);
  });
  it("shows a friend's lagoon", async () => {
    const [a, b] = await pair(); expect((await ok("visit", { code: b.code }, a)).lagoon).toBe(null);
    await sync(b, { lagoon: LAGOON }); expect(await ok("visit", { code: b.code }, a)).toEqual({ code: b.code, name: "Pip", char: "duck", hat: "beanie", bob: "", rod: 2, streak: 3, species: 9, mutants: 1, lagoon: LAGOON });
    expect((await sync(a)).friends[0]).toMatchObject({ hat: "beanie", bob: "" });
    await db.prepare("UPDATE players SET saved=0").run(); await sync(b, { hat: "", bob: "a-bobber-from-2031" }); expect((await sync(a)).friends[0]).toMatchObject({ hat: "", bob: "a-bobber-from-2031" });
  });
});

describe("gifts", () => {
  it("goes from one to the other and is forgotten", async () => {
    const [a, b] = await pair(), g = present(b), key = rnd(16); expect(await ok("gift", g, a)).toEqual({ state: "sent" });
    expect((await sync(a)).friends[0].gift).toBe(false);
    expect((await sync(b)).gifts).toMatchObject([{ id: g.id, from: a.code, name: "Pip", note: "luck", kind: "fish", item: FISH }]);
    expect(await ok("claim", { id: g.id, key }, b)).toMatchObject({ item: FISH, kind: "fish" });
    expect((await sync(a)).done).toEqual([{ id: g.id, state: "claimed" }]);
    await sync(a, { ack: [g.id] }); await sync(b, { ack: [g.id] }); expect((await sync(a)).done).toEqual([]);
    await no("gone", "claim", { id: g.id, key }, b);
    expect(await n("SELECT COUNT(*) n FROM gifts WHERE body=''")).toBe(1);
    await db.prepare("UPDATE gifts SET t=t-?").bind(9 * DAY).run(); await cleanup(env); expect(await n("SELECT COUNT(*) n FROM gifts")).toBe(0);
  });
  it("counts one request that arrives many times, before and after the claim", async () => {
    const [a, b] = await pair(), g = present(b);
    expect((await Promise.all(Array.from({ length: 8 }, () => call("gift", g, a.token)))).map((r) => r.body.state)).toEqual(Array(8).fill("sent"));
    await ok("claim", { id: g.id, key: rnd(16) }, b); expect(await ok("gift", g, a)).toEqual({ state: "claimed" });
    await sync(b, { ack: [g.id] }); expect(await ok("gift", g, a)).toEqual({ state: "claimed" }); expect((await sync(b)).gifts).toEqual([]);
  });
  it("lets one of two different gifts through on one day", async () => {
    const [a, b] = await pair(), r = await Promise.all(Array.from({ length: 6 }, () => call("gift", present(b), a.token)));
    expect(r.filter((x) => x.status === 200).length).toBe(1); expect(r.filter((x) => x.body.error === "daily").length).toBe(5);
    await nextDay(); await ok("gift", present(b), a); expect((await ok("gift", present(a), b)).state).toBe("sent");
  });
  it("opens once, however many devices try, and repeats the answer to the one that did", async () => {
    const [a, b] = await pair(), g = present(b); await ok("gift", g, a);
    const keys = Array.from({ length: 6 }, () => rnd(16)), r = await Promise.all(keys.map((key) => call("claim", { id: g.id, key }, b.token)));
    const won = r.findIndex((x) => x.status === 200); expect(r.filter((x) => x.status === 200).length).toBe(1);
    expect((await ok("claim", { id: g.id, key: keys[won] }, b)).item).toEqual(FISH);
    await no("gone", "claim", { id: g.id, key: keys[won] }, a);
  });
  it("a refusal is final, also for a copy that arrives later", async () => {
    const [a, b] = await pair(), c = await join("Cy"), g = present(c); await no("friend", "gift", g, a);
    await fr(a, "request", c); await fr(c, "accept", a); expect((await call("gift", g, a.token)).status).toBe(409); expect((await sync(c)).gifts).toEqual([]);
    await ok("gift", present(c), a); void b;
  });
  it("an id taken back before it arrived never delivers", async () => {
    const [a, b] = await pair(), g = present(b); expect((await ok("recall", { ids: [g.id] }, a)).states[g.id]).toBe("returned");
    expect(await ok("gift", g, a)).toEqual({ state: "returned" }); expect((await sync(b)).gifts).toEqual([]); await ok("gift", present(b), a);
  });
  it("taking back and opening at the same moment has one winner", async () => {
    for (let i = 0; i < 5; i++) {
      const [a, b] = await pair(), g = present(b); await ok("gift", g, a);
      const [r, c] = await Promise.all([call("recall", { ids: [g.id] }, a.token), call("claim", { id: g.id, key: rnd(16) }, b.token)]);
      expect(r.body.states[g.id]).toBe(c.status === 200 ? "claimed" : "returned");
    }
  });
  it("remembers for a week after it was settled, not after it was sent", async () => {
    const [a, b] = await pair(), g = present(b); await ok("gift", g, a); await db.prepare("UPDATE gifts SET t=t-?,day=day-20").bind(20 * DAY).run();
    await ok("claim", { id: g.id, key: rnd(16) }, b); await sync(b, { ack: [g.id] }); await sync(a, { ack: [g.id] }); await cleanup(env);
    expect(await ok("gift", g, a)).toEqual({ state: "claimed" }); expect((await sync(b)).gifts).toEqual([]);
  });
  it("nobody else can take back, open or settle it", async () => {
    const [a, b] = await pair(), c = await join("Cy"), g = present(b); await ok("gift", g, a);
    expect((await ok("recall", { ids: [g.id] }, c)).states).toEqual({}); await no("gone", "claim", { id: g.id, key: rnd(16) }, c);
    await sync(c, { ack: [g.id] }); await sync(a, { ack: [g.id] }); await sync(b, { ack: [g.id] }); expect((await sync(b)).gifts.length).toBe(1);
  });
  it("goes back when friends part, block, or wait a month", async () => {
    for (const part of ["remove", "block", "wait"]) for (const by of [0, 1]) {
      const p = await pair(), g = present(p[1]); await ok("gift", g, p[0]);
      if (part === "wait") { await db.prepare("UPDATE gifts SET t=t-?").bind((KEEP.gift + 1) * DAY).run(); await cleanup(env); } else await fr(p[by], part, p[1 - by]);
      expect((await sync(p[0])).done).toEqual([{ id: g.id, state: "returned" }]); await no("gone", "claim", { id: g.id, key: rnd(16) }, p[1]);
    }
  });
  it("carries bait, but not much", async () => {
    const [a, b] = await pair(); await no("bad", "gift", present(b, { kind: "bait", item: { bait: "cricket", n: 500 } }), a);
    await no("bad", "gift", present(b, { note: "Buy my stuff!" }), a); await no("bad", "gift", present(b, { item: { ...FISH, note: "hi" } }), a);
    await ok("gift", present(b, { kind: "bait", item: { bait: "cricket", n: 5 } }), a);
  });
  it("stops at five unopened from one friend", async () => {
    const [a, b] = await pair(); for (let i = 0; i < 5; i++) { await ok("gift", present(b), a); await nextDay(); } await no("waiting", "gift", present(b), a);
  });
});

describe("the crew haul", () => {
  it("adds up friends for this week and the last", async () => {
    const [a, b] = await pair(), c = await join("Cy"); await sync(a, { cards: 100 }); await sync(b, { cards: 40 }); await sync(c, { cards: 999 });
    expect((await sync(a)).haul).toMatchObject({ goal: 600, crew: 2, weeks: [{ week: weekKey(T()), sum: 140, mine: 100 }, { sum: 0, mine: 0 }] });
    await db.prepare("UPDATE players SET week=?,saved=0").bind(weekKey(T() - 7 * DAY)).run();
    expect((await sync(a, { cards: 7 })).haul.weeks).toMatchObject([{ sum: 7, mine: 7 }, { sum: 140, mine: 100 }]);
  });
  it("knows ISO weeks", () => {
    for (const [d, w] of [["2026-12-24", "2026-W52"], ["2027-01-03", "2026-W53"], ["2027-01-04", "2027-W01"], ["2024-12-30", "2025-W01"], ["2021-01-01", "2020-W53"]]) expect(weekKey(Date.parse(d) / 1000)).toBe(w);
  });
});

describe("leaving", () => {
  it("deletes every trace and loses nobody's fish", async () => {
    const [a, b] = await pair(), c = await join("Cy"); await fr(c, "request", a); await sync(a, { lagoon: LAGOON });
    const waiting = present(a), opening = present(b); await ok("gift", waiting, b); await ok("gift", opening, a); const key = rnd(16); await ok("claim", { id: opening.id, key }, b);
    await ok("leave", {}, a);
    for (const t of ["players", "lagoons", "links", "gifts"]) expect(JSON.stringify((await db.prepare(`SELECT * FROM ${t}`).all()).results)).not.toContain(a.code);
    const s = await sync(b); expect(s.friends).toEqual([]); expect(s.done).toEqual([{ id: waiting.id, state: "returned" }]);
    expect((await ok("claim", { id: opening.id, key }, b)).item).toEqual(FISH);   // the answer to the first claim was lost
    expect((await call("leave", {}, a.token)).status).toBe(401); expect((await sync(c)).sent).toEqual([]);
  });
  it("forgets players who stay away for half a year, and joins never used", async () => {
    const a = await join("Ada"), b = await join("Bo"), c = await join("Cy"); await sync(a); await sync(c);
    await db.batch([db.prepare("UPDATE players SET seen=seen-181 WHERE code=?").bind(a.code), db.prepare("UPDATE players SET created=created-? WHERE code!=?").bind(15 * DAY, c.code)]);
    await worker.scheduled({} as any, env as any); expect((await db.prepare("SELECT code FROM players").all()).results).toEqual([{ code: c.code }]); void b;
  });
});

describe("cost", () => {
  it("reads and writes few rows", async () => {
    const [a, b] = await pair(), sum = { read: 0, write: 0 };
    for (let i = 0; i < 6; i++) { const f = await join("F" + i); await fr(f, "request", a); await fr(a, "accept", f); }
    const batch = db.batch.bind(db), spy = async (st: D1PreparedStatement[]) => { const r = await batch(st); for (const x of r) { sum.read += x.meta.rows_read; sum.write += x.meta.rows_written; } return r; };
    const watched = new Proxy(db, { get: (t, k) => (k === "batch" ? spy : typeof (t as any)[k] === "function" ? (t as any)[k].bind(t) : (t as any)[k]) });
    const cost = async (what: string, path: string, body: unknown, p: P) => {
      sum.read = sum.write = 0; const r = await worker.fetch(new Request("https://x/v1/" + path, { method: "POST", body: JSON.stringify(body), headers: { Authorization: `Bearer ${p.token}` } }) as any, { DB: watched, SAVE_EVERY: "0" } as any);
      expect(r.status).toBe(200); console.log(`cost ${what}: ${sum.read} read, ${sum.write} written`); return { ...sum };
    };
    await cost("first sync", "sync", prof({ lagoon: LAGOON }), a);
    expect((await cost("sync, nothing new", "sync", prof(), a)).write).toBe(0);
    expect((await cost("sync, cards and lagoon", "sync", prof({ cards: 50, lagoon: { ...LAGOON, water: "sea" } }), a)).write).toBeLessThanOrEqual(3);
    const g = present(b); await cost("gift", "gift", g, a); await cost("claim", "claim", { id: g.id, key: rnd(16) }, b);
    await cost("sync with receiver's ack", "sync", prof({ ack: [g.id], cards: 50 }), b); await cost("sync with sender's ack", "sync", prof({ ack: [g.id], cards: 50 }), a);
  });
});
