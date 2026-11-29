/* /api/comments
   GET  ?page=/guides/stunts/                 -> { items: [{ id, name, body, ts }] }   (approved comments only, oldest first)
   POST { page, cid, name, body, t }          -> { ok, held: true }                    (saved, waiting for approval)
   Nothing a visitor writes is shown until it is approved at /api/comments/admin.
   Shared code lives in workers/feedback/lib.js; same D1 database as the page ratings. */
import {
  db, json, cleanPage, today, ipCode, voterCode, sameOrigin,
  cleanName, cleanBody, shownComments, MAX_COMMENTS_PER_DAY, MAX_PENDING, MAX_NOTICES_PER_DAY,
} from "../../../workers/feedback/lib.js";

export const cacheKey = (origin, page) => new Request(`${origin}/api/comments?page=${encodeURIComponent(page)}`);

export async function onRequestGet({ request, env, waitUntil }) {
  const url = new URL(request.url);
  const page = cleanPage(url.searchParams.get("page"));
  if (!page) return json({ error: "page" }, 400);
  const d = await db(env);
  if (!d) return json({ error: "off" }, 503);

  const cache = caches.default;
  const key = cacheKey(url.origin, page);
  const hit = await cache.match(key);
  if (hit) return hit;
  const res = json({ items: await shownComments(d, page) }, 200, { "cache-control": "public, max-age=60" });
  waitUntil(cache.put(key, res.clone()));
  return res;
}

export async function onRequestPost({ request, env, waitUntil }) {
  if (!sameOrigin(request)) return json({ error: "origin" }, 403);
  let body;
  try {
    body = await request.json();
  } catch (e) {
    return json({ error: "body" }, 400);
  }
  if (!body || typeof body !== "object") return json({ error: "body" }, 400);
  // Bots: the hidden field filled in, or the form sent within three seconds of showing. Answer "ok" and keep nothing.
  if (body.website || !(Number(body.t) >= 3000)) return json({ ok: true, held: true });
  const page = cleanPage(body.page);
  if (!page) return json({ error: "page" }, 400);
  const text = cleanBody(body.body);
  if (!text) return json({ error: "empty" }, 400);
  const name = cleanName(body.name);
  const d = await db(env);
  if (!d) return json({ error: "off" }, 503);

  const day = today();
  const iph = await ipCode(request, env, day);
  const vid = await voterCode(body.cid, env, iph);
  const used = await d.prepare("SELECT COUNT(*) AS n FROM comments WHERE iph = ? AND day = ?").bind(iph, day).first();
  if (Number(used?.n || 0) >= MAX_COMMENTS_PER_DAY) return json({ error: "limit" }, 429);
  const waiting = await d.prepare("SELECT COUNT(*) AS n FROM comments WHERE status = 0").first();
  if (Number(waiting?.n || 0) >= MAX_PENDING) return json({ error: "busy" }, 503);
  // The same text twice on one page from one browser is a double click, not a new comment.
  const dup = await d.prepare("SELECT id FROM comments WHERE page = ? AND vid = ? AND body = ?").bind(page, vid, text).first();
  if (!dup) {
    await d
      .prepare("INSERT INTO comments (page, name, body, status, vid, iph, day, ts) VALUES (?, ?, ?, 0, ?, ?, ?, ?)")
      .bind(page, name, text, vid, iph, day, Date.now())
      .run();
    // Email notice to Hauk through the contact Worker (service binding NOTIFY; see workers/contact/README.md).
    // Without the binding nothing is sent. At most 30 mails a day, so a flood can't fill the inbox.
    if (env.NOTIFY) {
      const sent = await d.prepare("SELECT COUNT(*) AS n FROM comments WHERE day = ?").bind(day).first();
      if (Number(sent?.n || 0) <= MAX_NOTICES_PER_DAY) {
        waitUntil(
          env.NOTIFY.fetch("https://notify.internal/__notify/comment", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ page, name, body: text, waiting: Number(waiting?.n || 0) + 1 }),
          }).catch(() => {})
        );
      }
    }
  }
  return json({ ok: true, held: true });
}
