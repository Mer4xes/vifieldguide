/* /api/comments/admin?key=<FEEDBACK_ADMIN_KEY>
   Hauk's moderation page: comments waiting for approval (Approve / Delete), then the ones already shown (Delete).
   GET  &format=json                                         -> { pending, shown }
   POST { key, id, action: "approve" | "delete" | "reply" | "draft", reply? } -> { ok }
   A reply is shown as "The VI Field Guide" under the comment. "approve" with a reply publishes both;
   "reply" publishes the reply (empty text removes it); "draft" saves it without showing it.
   A draft (column reply_draft, e.g. one Claude filled in for Hauk) shows here with a Draft label and is never shown on the site.
   Without the key it is a plain 404. */
import { db, json, sameKey, sameOrigin, cleanBody } from "../../../workers/feedback/lib.js";
import { cacheKey } from "./index.js";

const esc = (s) =>
  String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const when = (ts) => new Date(Number(ts)).toISOString().slice(0, 16).replace("T", " ");

export async function onRequestGet({ request, env }) {
  const url = new URL(request.url);
  if (!sameKey(url.searchParams.get("key") || "", env.FEEDBACK_ADMIN_KEY)) return new Response("Not found", { status: 404 });
  const d = await db(env);
  if (!d) return json({ error: "FEEDBACK_DB is not bound" }, 503);
  const pending = (await d.prepare("SELECT id, page, name, body, ts, reply, reply_draft FROM comments WHERE status = 0 ORDER BY ts ASC LIMIT 300").all()).results;
  const shown = (await d.prepare("SELECT id, page, name, body, ts, reply, reply_draft FROM comments WHERE status = 1 ORDER BY ts DESC LIMIT 300").all()).results;
  if (url.searchParams.get("format") === "json") return json({ pending, shown });

  const card = (c, live) =>
    `<article data-id="${c.id}"><p class="m"><b>${esc(c.name)}</b> · ${when(c.ts)} UTC · <a href="${esc(c.page)}" target="_blank" rel="noopener">${esc(c.page)}</a></p><p class="b">${esc(c.body)}</p><label class="r">Reply as The VI Field Guide ${c.reply_draft ? '<em class="dr">Draft, not shown yet</em>' : c.reply ? '<em class="live">Published</em>' : '<span>optional, shown under the comment</span>'}<textarea rows="3" maxlength="1500" placeholder="Thanks! Fixed on the page.">${esc(c.reply_draft || c.reply || "")}</textarea></label><p>${live ? '<button data-a="reply">Publish reply</button> <button data-a="draft" class="sec">Save as draft</button> ' : '<button data-a="approve">Approve</button> <button data-a="draft" class="sec">Save reply as draft</button> '}<button data-a="delete" class="del">Delete</button></p></article>`;
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><meta name="referrer" content="no-referrer"><title>Comments</title>
<style>body{font:15px/1.5 system-ui,sans-serif;background:#0d0b12;color:#eee;margin:0 auto;padding:20px;max-width:820px}h1,h2{font-weight:700}a{color:#5ee6e6}article{border:1px solid #333;border-radius:12px;padding:12px 16px;margin:12px 0;background:#15101f}.m{color:#aaa;font-size:13px;margin:0 0 6px;overflow-wrap:anywhere}.b{white-space:pre-wrap;overflow-wrap:anywhere;margin:0 0 10px}p{margin:0}button{font:inherit;font-weight:700;padding:8px 16px;border-radius:999px;border:1px solid #27e2d4;background:#27e2d4;color:#0b0711;cursor:pointer}button.del{background:transparent;color:#ff6fa8;border-color:#ff6fa8}button:disabled{opacity:.5}.gone{opacity:.45}.r{display:block;margin:0 0 10px;font-size:13px;color:#aaa}.r span{color:#777}.r em{font-style:normal;font-weight:700;margin-left:6px;padding:1px 8px;border-radius:999px;font-size:12px}.r em.dr{background:#ffb24d;color:#1a1200}.r em.live{background:#27e2d4;color:#0b0711}button.sec{background:transparent;color:#27e2d4}textarea{display:block;width:100%;box-sizing:border-box;margin-top:4px;font:inherit;font-size:15px;color:#eee;background:#0d0b12;border:1px solid #333;border-radius:8px;padding:8px 10px}</style></head><body>
<h1>Comments</h1>
<h2>Waiting for approval (${pending.length})</h2>${pending.map((c) => card(c, false)).join("") || "<p>Nothing waiting.</p>"}
<h2>Shown on the site (${shown.length})</h2>${shown.map((c) => card(c, true)).join("") || "<p>None yet.</p>"}
<script>
const key = new URLSearchParams(location.search).get("key");
document.addEventListener("click", async (e) => {
  const b = e.target.closest("button[data-a]"); if (!b) return;
  const art = b.closest("article"); const action = b.dataset.a;
  if (action === "delete" && !b.dataset.sure) { b.dataset.sure = "1"; b.textContent = "Sure? Click again"; return; }
  const ta = art.querySelector("textarea"); const reply = ta ? ta.value : "";
  art.querySelectorAll("button").forEach((x) => (x.disabled = true));
  const row = art.lastElementChild; const note = row.querySelector(".msg") || row.appendChild(document.createElement("span")); note.className = "msg";
  try {
    const r = await fetch(location.pathname, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ key, id: Number(art.dataset.id), action, reply }) });
    if (!r.ok) throw 0;
    if (action === "reply" || action === "draft") {
      art.querySelectorAll("button").forEach((x) => (x.disabled = false));
      const badge = art.querySelector(".r em"); 
      if (badge) { badge.className = action === "reply" ? "live" : "dr"; badge.textContent = action === "reply" ? "Published" : "Draft, not shown yet"; }
      note.textContent = action === "draft" ? (reply.trim() ? " Draft saved. Not shown on the site." : " Draft removed.") : (reply.trim() ? " Reply published. It shows on the page within a minute." : " Reply removed.");
      return;
    }
    art.classList.add("gone");
    if (ta) ta.disabled = true;
    row.textContent = action === "approve" ? (reply.trim() ? "Approved with your reply. Both show on the page within a minute." : "Approved. It shows on the page within a minute.") : "Deleted.";
  } catch (err) { art.querySelectorAll("button").forEach((x) => (x.disabled = false)); note.textContent = " Failed, try again."; }
});
</script></body></html>`;
  return new Response(html, { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "x-robots-tag": "noindex" } });
}

export async function onRequestPost({ request, env }) {
  let body;
  try {
    body = await request.json();
  } catch (e) {
    return json({ error: "body" }, 400);
  }
  if (!body || !sameKey(String(body.key || ""), env.FEEDBACK_ADMIN_KEY)) return new Response("Not found", { status: 404 });
  if (!sameOrigin(request)) return json({ error: "origin" }, 403);
  const id = Number(body.id);
  if (!Number.isInteger(id) || id < 1) return json({ error: "id" }, 400);
  const d = await db(env);
  if (!d) return json({ error: "off" }, 503);
  const row = await d.prepare("SELECT page FROM comments WHERE id = ?").bind(id).first();
  if (!row) return json({ error: "gone" }, 404);
  const reply = typeof body.reply === "string" ? cleanBody(body.reply) : null;
  if (body.action === "approve") {
    if (reply) await d.prepare("UPDATE comments SET status = 1, reply = ?, reply_ts = ?, reply_draft = NULL WHERE id = ?").bind(reply, Date.now(), id).run();
    else await d.prepare("UPDATE comments SET status = 1 WHERE id = ?").bind(id).run();
  } else if (body.action === "reply") {
    if (reply) await d.prepare("UPDATE comments SET reply = ?, reply_ts = ?, reply_draft = NULL WHERE id = ?").bind(reply, Date.now(), id).run();
    else await d.prepare("UPDATE comments SET reply = NULL, reply_ts = NULL, reply_draft = NULL WHERE id = ?").bind(id).run();
  } else if (body.action === "draft") {
    // A draft never changes what the site shows; a reply that is already published stays until "reply".
    await d.prepare("UPDATE comments SET reply_draft = ? WHERE id = ?").bind(reply, id).run();
  } else if (body.action === "delete") await d.prepare("DELETE FROM comments WHERE id = ?").bind(id).run();
  else return json({ error: "action" }, 400);
  try {
    await caches.default.delete(cacheKey(new URL(request.url).origin, row.page));
  } catch (e) {}
  return json({ ok: true });
}
