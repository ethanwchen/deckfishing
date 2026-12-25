declare namespace Cloudflare {
  interface GlobalProps { mainModule: typeof import("../src/index") }
  interface Env extends Omit<import("../src/server").Env, "RL_IP" | "RL_JOIN" | "RL_ME"> { MIGRATIONS: import("cloudflare:test").D1Migration[] }
}
