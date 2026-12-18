/* POST /api/account/logout -> { ok }  (ends this browser's session; progress stays in the browser and in the account) */
import { db, json, sameOrigin, endSession, clearCookie } from "../../../workers/account/lib.js";

export async function onRequestPost({ request, env }) {
  if (!sameOrigin(request)) return json({ error: "origin" }, 403);
  const d = await db(env);
  if (d) await endSession(d, request);
  return json({ ok: true }, 200, clearCookie());
}
