/** Turns untrusted JSON into known shapes. Ids are checked by pattern, so a new species needs no change here. */

export class Refuse extends Error {
  constructor(public status: number, public code: string) { super(code); }
}
const bad = (): never => { throw new Refuse(400, "bad"); };

export const ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";   // 31 signs, none easily mistaken for another
const ID = /^[a-z][a-z0-9_-]{0,23}$/, HEX32 = /^[0-9a-f]{32}$/, WEEK = /^\d{4}-W\d\d$/;
export const MAX_FISH = 26, MAX_NAME = 18, MAX_BAIT = 5, MAX_DECOR = 40;

type Obj = Record<string, unknown>;
export function obj(v: unknown, keys: string[], optional: string[] = []): Obj {
  if (typeof v !== "object" || v === null || Array.isArray(v)) return bad();
  for (const k of Object.keys(v)) if (!keys.includes(k) && !optional.includes(k)) bad();
  for (const k of keys) if (!Object.hasOwn(v, k)) bad();
  return v as Obj;
}
export const id = (v: unknown): string => (typeof v === "string" && ID.test(v) ? v : bad());
/** Something worn: an id, or "" for nothing. */
export const worn = (v: unknown): string => (v === "" ? "" : id(v));
const idOrNull = (v: unknown): string | null => (v === null ? null : id(v));
export const hex = (v: unknown): string => (typeof v === "string" && HEX32.test(v) ? v : bad());
export const week = (v: unknown): string => (typeof v === "string" && WEEK.test(v) ? v : bad());
export const oneOf = <T extends string>(v: unknown, all: readonly T[]): T => (all.includes(v as T) ? (v as T) : bad());
export function int(v: unknown, lo: number, hi: number): number {
  return typeof v === "number" && Number.isInteger(v) && v >= lo && v <= hi ? v : bad();
}
function list<T>(v: unknown, max: number, each: (x: unknown) => T): T[] {
  return Array.isArray(v) && v.length <= max ? v.map(each) : bad();
}
export const ids = (v: unknown): string[] => list(v, 50, hex);

/** Text people see: no control or invisible characters, nothing that could be markup, at most 18 characters. */
export function text(v: unknown): string {
  if (typeof v !== "string" || v.length > 200) return bad();
  const s = v.normalize("NFC").replace(/'/g, "\u2019").replace(/\s+/gu, " ").replace(/[\p{C}\p{Zl}\p{Zp}<>&"`\\]/gu, "");
  return [...s.trim()].slice(0, MAX_NAME).join("").trim();
}
export const name = (v: unknown): string => text(v) || bad();

const value = (code: string) => [...code].reduce((n, c, i) => n + (i + 1) * ALPHABET.indexOf(c), 0) % 31;
/** The last sign is a check digit: a typo is caught before anything is sent, without saying which codes exist. */
export const withCheck = (seven: string): string => seven + ALPHABET[value(seven)];
export function code(v: unknown): string {
  if (typeof v !== "string" || v.length !== 8 || [...v].some((c) => !ALPHABET.includes(c)) || withCheck(v.slice(0, 7)) !== v) throw new Refuse(400, "code");
  return v;
}

function look(o: Obj) {
  if (typeof o.size !== "number" || !Number.isFinite(o.size) || o.size <= 0 || o.size > 10000) bad();
  const m = list(o.m, 2, idOrNull), f = list(o.f, 2, (x) => int(x, 0, 1));
  if (m.length !== 2 || f.length !== 2) bad();
  return { sp: id(o.sp), q: int(o.q, 0, 5), size: o.size, hue: int(o.hue, -360, 360), m, f, x: idOrNull(o.x) };
}
const LOOK = ["sp", "q", "size", "hue", "m", "f", "x"];

export function lagoon(v: unknown): string {
  const o = obj(v, ["fish", "decor", "water"]);
  return JSON.stringify({
    fish: list(o.fish, MAX_FISH, (f) => { const g = obj(f, [...LOOK, "name"]); return { ...look(g), name: text(g.name) }; }),
    decor: list(o.decor, MAX_DECOR, id), water: id(o.water),
  });
}

export function present(kind: "fish" | "bait", v: unknown): string {
  if (kind === "bait") { const o = obj(v, ["bait", "n"]); return JSON.stringify({ bait: id(o.bait), n: int(o.n, 1, MAX_BAIT) }); }
  const o = obj(v, [...LOOK, "gen"]);
  return JSON.stringify({ ...look(o), gen: int(o.gen, 0, 9999) });
}
