/* GET /api/account/save                -> { rev, data, ts }          (data: { "<storage key>": "<json text>" } or null)
   PUT /api/account/save { base, data } -> { ok, rev }                (base = the revision this browser last saw)
                                        -> 409 { rev, data }          (another device saved first: merge and send again) */
import { db, json, sameOrigin, body, who, cleanSave, readSave, writeSave } from "../../../workers/account/lib.js";

export async function onRequestGet({ request, env }) {
  const d = await db(env);
  if (!d) return json({ error: "off" }, 503);
  const me = await who(d, request);
  if (!me) return json({ error: "login" }, 401);
  return json(await readSave(d, me.id));
}

export async function onRequestPut({ request, env }) {
  if (!sameOrigin(request)) return json({ error: "origin" }, 403);
  const d = await db(env);
  if (!d) return json({ error: "off" }, 503);
  const me = await who(d, request);
  if (!me) return json({ error: "login" }, 401);
  const b = await body(request);
  const text = b ? cleanSave(b.data) : null;
  if (!text) return json({ error: "data" }, 400);
  const base = Number.isInteger(b.base) && b.base >= 0 ? b.base : -1;
  const rev = base < 0 ? 0 : await writeSave(d, me.id, base, text);
  if (rev) return json({ ok: true, rev });
  const cur = await readSave(d, me.id);
  return json({ rev: cur.rev, data: cur.data }, 409);
}
