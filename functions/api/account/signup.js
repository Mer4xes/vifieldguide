/* POST /api/account/signup { name, proof, website, t } -> { ok, name }  (name = the email address; also logs the browser in)
   Errors: name, password, taken, limit, off. See workers/account/README.md. */
import { db, json, sameOrigin, today, ipCode, body, cleanEmail, cleanProof, randHex, hashProof, startSession, MAX_SIGNUPS_PER_DAY } from "../../../workers/account/lib.js";

export async function onRequestPost({ request, env }) {
  if (!sameOrigin(request)) return json({ error: "origin" }, 403);
  const b = await body(request);
  if (!b) return json({ error: "body" }, 400);
  // Bots: the hidden field filled in, or the form sent within two seconds of showing.
  if (b.website || !(Number(b.t) >= 2000)) return json({ error: "limit" }, 429);
  const shown = cleanEmail(b.name);
  if (!shown) return json({ error: "name" }, 400);
  const proof = cleanProof(b.proof);
  if (!proof) return json({ error: "password" }, 400);
  const d = await db(env);
  if (!d) return json({ error: "off" }, 503);

  const day = today();
  const iph = await ipCode(request, env, day);
  const made = await d.prepare("SELECT COUNT(*) AS n FROM accounts WHERE iph = ? AND day = ?").bind(iph, day).first();
  if (Number(made?.n || 0) >= MAX_SIGNUPS_PER_DAY) return json({ error: "limit" }, 429);

  const salt = randHex(16);
  const hash = await hashProof(proof, salt);
  const r = await d
    .prepare("INSERT OR IGNORE INTO accounts (name, shown, salt, hash, iph, day, ts) VALUES (?, ?, ?, ?, ?, ?, ?)")
    .bind(shown, shown, salt, hash, iph, day, Date.now())
    .run();
  if (!r.meta || !r.meta.changes) return json({ error: "taken" }, 409);
  return json({ ok: true, name: shown }, 200, await startSession(d, r.meta.last_row_id));
}
