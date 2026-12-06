// Phone notifications (Web Push). The push carries no text: it only wakes the app's service worker, which fetches the
// latest notice from /web/push/latest and shows it. That keeps this to a signed header (VAPID) with no payload encryption.
import { kget, kput, type Env } from "./index";

export type Notice = { title: string; body?: string; url?: string; tag?: string; at?: string };
type Sub = { endpoint: string };

const enc = new TextEncoder();
const b64u = (b: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

async function vapid(env: Env, endpoint: string) {
  const head = b64u(enc.encode(JSON.stringify({ typ: "JWT", alg: "ES256" })));
  const body = b64u(enc.encode(JSON.stringify({ aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: env.PUBLIC_URL })));
  const key = await crypto.subtle.importKey("jwk", JSON.parse(env.VAPID_PRIVATE), { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, enc.encode(`${head}.${body}`));
  return `vapid t=${head}.${body}.${b64u(sig)}, k=${env.VAPID_PUBLIC}`;
}

export const pushKey = (env: Env) => env.VAPID_PUBLIC;
export async function addSub(env: Env, endpoint: string) {
  if (!/^https:\/\//.test(endpoint) || endpoint.length > 1000) throw new Error("bad subscription");
  const subs = (await kget<Sub[]>(env, "push:subs", [])).filter((s) => s.endpoint !== endpoint);
  await kput(env, "push:subs", [...subs, { endpoint }].slice(-5)); // a handful of devices at most
}
export async function removeSub(env: Env, endpoint: string) {
  await kput(env, "push:subs", (await kget<Sub[]>(env, "push:subs", [])).filter((s) => s.endpoint !== endpoint));
}
export const lastNotice = (env: Env) => kget<Notice | null>(env, "push:last", null);

/** Tell the owner's phone. Never throws: a failed notification must not break the job that triggered it. */
export async function notify(env: Env, n: Notice) {
  try {
    const subs = await kget<Sub[]>(env, "push:subs", []);
    if (!subs.length) return;
    await kput(env, "push:last", { ...n, at: new Date().toISOString() });
    const dead: string[] = [];
    await Promise.all(subs.map(async (s) => {
      try {
        const r = await fetch(s.endpoint, { method: "POST", headers: { authorization: await vapid(env, s.endpoint), ttl: "86400", urgency: "high" } });
        if (r.status === 404 || r.status === 410) dead.push(s.endpoint);
      } catch { /* push service unreachable: try again on the next event */ }
    }));
    if (dead.length) await kput(env, "push:subs", subs.filter((s) => !dead.includes(s.endpoint)));
  } catch { /* ignore */ }
}
