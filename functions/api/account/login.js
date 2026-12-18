/* POST /api/account/login { name, proof } -> { ok, name }
   Errors: wrong (name or password), limit (too many wrong tries today), off. */
import { db, json, sameOrigin, today, ipCode, body, cleanUser, cleanProof, hashProof, sameHash, startSession, fails, addFail, MAX_FAILS_PER_DAY } from "../../../workers/account/lib.js";

export async function onRequestPost({ request, env }) {
  if (!sameOrigin(request)) return json({ error: "origin" }, 403);
  const b = await body(request);
  if (!b) return json({ error: "body" }, 400);
  const d = await db(env);
  if (!d) return json({ error: "off" }, 503);

  const day = today();
  const iph = await ipCode(request, env, day);
  if ((await fails(d, iph, day)) >= MAX_FAILS_PER_DAY) return json({ error: "limit" }, 429);

  const name = cleanUser(b.name);
  const proof = cleanProof(b.proof) || "";
  const row = name ? await d.prepare("SELECT id, shown, salt, hash FROM accounts WHERE name = ?").bind(name.toLowerCase()).first() : null;
  const hash = await hashProof(proof, row ? row.salt : "0");
  if (!row || !proof || !sameHash(hash, row.hash)) {
    await addFail(d, iph, day);
    return json({ error: "wrong" }, 401);
  }
  return json({ ok: true, name: row.shown }, 200, await startSession(d, row.id));
}
