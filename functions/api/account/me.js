/* GET    /api/account/me              -> { name } or 401
   DELETE /api/account/me { proof }    -> { ok }   (removes the account, its sessions and its saved progress for good) */
import { db, json, sameOrigin, today, ipCode, body, who, cleanProof, hashProof, sameHash, clearCookie, fails, addFail, MAX_FAILS_PER_DAY } from "../../../workers/account/lib.js";

export async function onRequestGet({ request, env }) {
  const d = await db(env);
  if (!d) return json({ error: "off" }, 503);
  const me = await who(d, request);
  return me ? json({ name: me.shown }) : json({ error: "login" }, 401);
}

export async function onRequestDelete({ request, env }) {
  if (!sameOrigin(request)) return json({ error: "origin" }, 403);
  const d = await db(env);
  if (!d) return json({ error: "off" }, 503);
  const me = await who(d, request);
  if (!me) return json({ error: "login" }, 401);
  const b = await body(request);
  const day = today();
  const iph = await ipCode(request, env, day);
  if ((await fails(d, iph, day)) >= MAX_FAILS_PER_DAY) return json({ error: "limit" }, 429);
  const proof = (b && cleanProof(b.proof)) || "";
  if (!proof || !sameHash(await hashProof(proof, me.salt), me.hash)) {
    await addFail(d, iph, day);
    return json({ error: "wrong" }, 401);
  }
  await d.batch([
    d.prepare("DELETE FROM resets WHERE acct = ?").bind(me.id),
    d.prepare("DELETE FROM saves WHERE acct = ?").bind(me.id),
    d.prepare("DELETE FROM sessions WHERE acct = ?").bind(me.id),
    d.prepare("DELETE FROM accounts WHERE id = ?").bind(me.id),
  ]);
  return json({ ok: true }, 200, clearCookie());
}
