/* POST /api/account/forgot { name, website } -> { ok }
   Mails a reset link when the address has an account. The answer is the same whether it has one or not,
   so the form can't be used to find out who has an account. Errors: name (not an email address), off, mail. */
import { db, json, sameOrigin, today, ipCode, body, cleanEmail, sendReset } from "../../../workers/account/lib.js";

export async function onRequestPost({ request, env }) {
  if (!sameOrigin(request)) return json({ error: "origin" }, 403);
  const b = await body(request);
  if (!b) return json({ error: "body" }, 400);
  if (b.website) return json({ ok: true });
  const email = cleanEmail(b.name);
  if (!email) return json({ error: "name" }, 400);
  const d = await db(env);
  if (!d || !env.RESEND_API_KEY) return json({ error: "off" }, 503);
  const row = await d.prepare("SELECT id FROM accounts WHERE name = ?").bind(email).first();
  if (!row) return json({ ok: true });
  const day = today();
  const out = await sendReset(d, env, row.id, email, await ipCode(request, env, day), day);
  return out === "fail" ? json({ error: "mail" }, 502) : json({ ok: true });
}
