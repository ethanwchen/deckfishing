/** The worker with a clock that tests/friends_e2e.py can move. Only for local runs; wrangler.jsonc never points here. */
import worker, { type Env } from "../src/server";

const real = Date.now.bind(Date); let shift = 0;
Date.now = () => real() + shift;
export default {
  async fetch(req: any, env: Env, ctx: ExecutionContext): Promise<Response> {
    const path = new URL(req.url).pathname;
    if (path === "/test/clock") { shift = Number(await req.text()) * 1000; return new Response("ok"); }
    if (path === "/test/cleanup") { await worker.scheduled({} as any, env); return new Response("ok"); }
    if (path === "/test/dump") return Response.json(Object.fromEntries(await Promise.all(["players", "lagoons", "links", "gifts"].map(async (t) => [t, (await env.DB.prepare(`SELECT * FROM ${t}`).all()).results]))));
    void ctx; return worker.fetch(req, env);
  },
};
