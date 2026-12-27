/* Page ratings ("Was this page helpful?") for vifieldguide.com.
   Shared by the Pages Functions in functions/api/feedback/. See README.md here.

   Storage: one D1 database bound to the Pages project as FEEDBACK_DB.
   The table is created on first use, so there is no schema step.
   Nothing personal is kept. Each browser sends a random id (kept in its localStorage), so one
   browser has one vote per page per day even when many people share an IP (mobile networks).
   The IP address is only turned into a one-way code with the day and a salt, to cap how many
   votes one connection can cast in a day. */

export const REASONS = ["wrong", "outdated", "missing", "unclear", "other"];
const MAX_COMMENT = 600;
const MAX_VOTES_PER_DAY = 300; // per IP code, across all pages and browsers

let ready = false;
export async function db(env) {
  const d = env && env.FEEDBACK_DB;
  if (!d) return null;
  if (!ready) {
    await d.batch([
      d.prepare(
        "CREATE TABLE IF NOT EXISTS votes (id INTEGER PRIMARY KEY AUTOINCREMENT, page TEXT NOT NULL, vote INTEGER NOT NULL, reason TEXT, comment TEXT, vid TEXT NOT NULL, iph TEXT NOT NULL, day TEXT NOT NULL, ts INTEGER NOT NULL, UNIQUE(page, vid, day))"
      ),
      d.prepare("CREATE INDEX IF NOT EXISTS votes_page ON votes(page)"),
      d.prepare("CREATE INDEX IF NOT EXISTS votes_iph_day ON votes(iph, day)"),
      // Visitor comments (functions/api/comments/). status: 0 = waiting for approval, 1 = shown.
      d.prepare(
        "CREATE TABLE IF NOT EXISTS comments (id INTEGER PRIMARY KEY AUTOINCREMENT, page TEXT NOT NULL, name TEXT NOT NULL, body TEXT NOT NULL, status INTEGER NOT NULL DEFAULT 0, vid TEXT NOT NULL, iph TEXT NOT NULL, day TEXT NOT NULL, ts INTEGER NOT NULL)"
      ),
      d.prepare("CREATE INDEX IF NOT EXISTS comments_page ON comments(page, status)"),
      d.prepare("CREATE INDEX IF NOT EXISTS comments_iph_day ON comments(iph, day)"),
    ]);
    // Replies from the site (Hauk) to a comment, added Dec 12. `reply` is shown under the comment;
    // `reply_draft` is a draft that only the admin page shows until Hauk publishes it. ADD COLUMN fails once the column exists: that's fine.
    for (const col of ["reply TEXT", "reply_ts INTEGER", "reply_draft TEXT"]) {
      try { await d.prepare(`ALTER TABLE comments ADD COLUMN ${col}`).run(); } catch (e) {}
    }
    ready = true;
  }
  return d;
}

export function json(data, status = 200, extra = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...extra },
  });
}

// Paths only: "/guides/stunts/". No query strings, no other sites.
export function cleanPage(p) {
  if (typeof p !== "string") return null;
  p = p.trim().toLowerCase();
  if (p.length < 1 || p.length > 160) return null;
  if (!/^\/[a-z0-9\-_/.]*$/.test(p) || p.includes("..") || p.includes("//")) return null;
  if (!p.endsWith("/")) p += "/";
  return p;
}

export function today() {
  return new Date().toISOString().slice(0, 10);
}

export async function ipCode(request, env, day) {
  const ip = request.headers.get("CF-Connecting-IP") || request.headers.get("x-real-ip") || "0.0.0.0";
  const salt = (env && env.FEEDBACK_SALT) || "vfg-feedback";
  return hex(`${salt}|${day}|${ip}`);
}

// The voter: a code made from the browser's random id, or from the IP code when there is none.
export async function voterCode(cid, env, iph) {
  if (typeof cid !== "string" || !/^[a-z0-9]{12,40}$/.test(cid)) return "ip:" + iph;
  return hex(`${(env && env.FEEDBACK_SALT) || "vfg-feedback"}|cid|${cid}`);
}

async function hex(s) {
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(hash)].slice(0, 12).map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function counts(d, page) {
  const row = await d
    .prepare(
      "SELECT COALESCE(SUM(vote = 1), 0) AS up, COALESCE(SUM(vote = 0), 0) AS down, (SELECT MAX(id) FROM votes) AS total FROM votes WHERE page = ?"
    )
    .bind(page)
    .first();
  // `all` is every vote on the site, for the "N votes across the guide" line.
  // MAX(id), not COUNT(*): votes are never deleted, and COUNT(*) reads the whole table on every call (D1 bills per row read).
  return { up: Number(row?.up || 0), down: Number(row?.down || 0), all: Number(row?.total || 0) };
}

export function sameOrigin(request) {
  const origin = request.headers.get("Origin");
  if (!origin) return true; // same-origin fetches from older browsers
  try {
    const o = new URL(origin).host;
    const h = new URL(request.url).host;
    return o === h || o === "vifieldguide.com" || o === "www.vifieldguide.com";
  } catch (e) {
    return false;
  }
}

export function cleanComment(c) {
  if (typeof c !== "string") return null;
  c = c.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "").trim();
  if (!c) return null;
  return c.slice(0, MAX_COMMENT);
}

export { MAX_VOTES_PER_DAY };

/* ----- Visitor comments ----- */
export const MAX_COMMENTS_PER_DAY = 5; // per IP code, across all pages
export const MAX_NOTICES_PER_DAY = 30; // email notices to Hauk per day
export const MAX_PENDING = 2000; // stop taking new ones if this many are waiting (flood guard)
const MAX_BODY = 1500;
const MAX_NAME = 40;

const strip = (s) => s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, "");

export function cleanName(n) {
  if (typeof n !== "string") return "Anonymous";
  n = strip(n).replace(/\s+/g, " ").trim().slice(0, MAX_NAME);
  return n || "Anonymous";
}

export function cleanBody(b) {
  if (typeof b !== "string") return null;
  b = strip(b).replace(/\r\n?/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
  if (b.length < 2) return null;
  return b.slice(0, MAX_BODY);
}

// Constant-time compare for the admin key.
export function sameKey(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || !b || a.length !== b.length) return false;
  let x = 0;
  for (let i = 0; i < a.length; i++) x |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return x === 0;
}

export async function shownComments(d, page) {
  const r = await d.prepare("SELECT id, name, body, ts, reply, reply_ts FROM comments WHERE page = ? AND status = 1 ORDER BY ts ASC LIMIT 200").bind(page).all();
  return (r.results || []).map((c) => {
    const o = { id: c.id, name: c.name, body: c.body, ts: c.ts };
    if (c.reply) { o.reply = c.reply; o.replyTs = c.reply_ts || c.ts; }
    return o;
  });
}
