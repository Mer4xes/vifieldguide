/* POST /api/account/reset { token, name, proof } -> { ok, name }  (sets the new password and logs the browser in)
   The browser makes the proof from the email address and the new password, so the address typed here has to be
   the one the link was mailed to. Other sessions of the account are ended. Saved progress is not touched.
   Errors: link (unknown, used or older than an hour), name (not the address of this link), password, limit, off. */
import { db, json, sameOrigin, today, ipCode, body, cleanEmail, cleanProof, randHex, hashProof, startSession, resetAccount, fails, addFail, MAX_FAILS_PER_DAY } from "../../../workers/account/lib.js";

export async function onRequestPost({ request, env }) {
  if (!sameOrigin(request)) return json({ error: "origin" }, 403);
  const b = await body(request);
  if (!b) return json({ error: "body" }, 400);
  const d = await db(env);
  if (!d) return json({ error: "off" }, 503);
  const day = today();
  const iph = await ipCode(request, env, day);
  if ((await fails(d, iph, day)) >= MAX_FAILS_PER_DAY) return json({ error: "limit" }, 429);
  const acct = await resetAccount(d, b.token);
  if (!acct) { await addFail(d, iph, day); return json({ error: "link" }, 400); }
  if (cleanEmail(b.name) !== acct.name) return json({ error: "name" }, 400);
  const proof = cleanProof(b.proof);
  if (!proof) return json({ error: "password" }, 400);
  const salt = randHex(16);
  await d.batch([
    d.prepare("UPDATE accounts SET salt = ?, hash = ? WHERE id = ?").bind(salt, await hashProof(proof, salt), acct.id),
    d.prepare("DELETE FROM resets WHERE acct = ?").bind(acct.id),
    d.prepare("DELETE FROM sessions WHERE acct = ?").bind(acct.id),
  ]);
  return json({ ok: true, name: acct.shown }, 200, await startSession(d, acct.id));
}
