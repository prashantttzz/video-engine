// The worker's state store. Cloudflare KV's Free plan allows only 1,000 writes a day for the whole account and we hit it,
// so state now lives in one SQLite-backed Durable Object (Free plan: 100,000 requests and 100,000 row writes a day; past
// that, operations fail and nothing is billed). Old KV data stays readable: a key missing here falls back to KV, and
// writes only go here (a delete leaves a tombstone so the old KV value can't come back).
import { DurableObject } from "cloudflare:workers";

type Row = { v: string | ArrayBuffer | null; m: string | null; exp: number | null; deleted: number };

export class Store extends DurableObject {
  constructor(ctx: DurableObjectState, env: unknown) {
    super(ctx, env);
    ctx.storage.sql.exec("CREATE TABLE IF NOT EXISTS kv (k TEXT PRIMARY KEY, v BLOB, m TEXT, exp INTEGER, deleted INTEGER NOT NULL DEFAULT 0)");
  }
  read(k: string): { v: string | ArrayBuffer | null; m: string | null; deleted: boolean } | null {
    const r = this.ctx.storage.sql.exec<Row>("SELECT v, m, exp, deleted FROM kv WHERE k = ?", k).toArray()[0];
    if (!r) return null;
    if (r.exp && r.exp < Date.now()) return { v: null, m: null, deleted: true };
    return { v: r.v, m: r.m, deleted: !!r.deleted };
  }
  write(k: string, v: string | ArrayBuffer, m: string | null, ttlS: number | null) {
    this.ctx.storage.sql.exec("INSERT OR REPLACE INTO kv (k, v, m, exp, deleted) VALUES (?, ?, ?, ?, 0)", k, v, m, ttlS ? Date.now() + ttlS * 1000 : null);
  }
  remove(k: string) {
    this.ctx.storage.sql.exec("INSERT OR REPLACE INTO kv (k, v, m, exp, deleted) VALUES (?, NULL, NULL, NULL, 1)", k);
  }
  stats() {
    const c = this.ctx.storage.sql.exec<{ n: number; b: number }>("SELECT count(*) AS n, coalesce(sum(length(v)), 0) AS b FROM kv WHERE deleted = 0").one();
    return { keys: c.n, bytes: c.b, dbBytes: this.ctx.storage.sql.databaseSize };
  }
}

type GetType = "text" | "json" | "arrayBuffer";
/** The slice of the KV API this worker uses, backed by the Store with KV as a read-only fallback. */
export function kvLike(store: DurableObjectNamespace<Store>, legacy: KVNamespace) {
  const s = () => store.getByName("main");
  const parse = (v: string | ArrayBuffer | null, type: GetType) => {
    if (v == null) return null;
    if (type === "arrayBuffer") return typeof v === "string" ? new TextEncoder().encode(v).buffer : v;
    const t = typeof v === "string" ? v : new TextDecoder().decode(v);
    return type === "json" ? JSON.parse(t) : t;
  };
  async function getWithMetadata<M = unknown, T = unknown>(k: string, type: GetType = "text") {
    const r = await s().read(k);
    if (r) return { value: (r.deleted ? null : parse(r.v, type)) as T | null, metadata: (r.m ? JSON.parse(r.m) : null) as M | null };
    const old = await legacy.getWithMetadata<M>(k, type as "text");
    return { value: old.value as T | null, metadata: old.metadata };
  }
  return {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    get: async <T = any>(k: string, type: GetType = "text") => (await getWithMetadata(k, type)).value as T | null,
    getWithMetadata,
    put: async (k: string, v: string | ArrayBuffer, opts?: { expirationTtl?: number; metadata?: unknown }) => {
      await s().write(k, v, opts?.metadata === undefined ? null : JSON.stringify(opts.metadata), opts?.expirationTtl ?? null);
    },
    delete: async (k: string) => { await s().remove(k); },
    stats: () => s().stats(),
  };
}
export type StateStore = ReturnType<typeof kvLike>;
