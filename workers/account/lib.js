/* Free accounts for vifieldguide.com: a username and a password, so ticks follow a player between devices.
   Shared by the Pages Functions in functions/api/account/. See README.md here.

   Storage: three tables in the same D1 database as the ratings and comments (FEEDBACK_DB), created on first use.
     accounts  one row per account: the name, a salted hash of the password proof (see below), the day it was made.
     sessions  one row per logged-in browser: a hash of the cookie value, the account, when it runs out.
     saves     one row per account: the progress keys as JSON text, a revision number, the time.
   No email address, no raw IP.

   Passwords: the password never leaves the browser. site.js stretches it there (PBKDF2-SHA256, 300,000 rounds,
   salted with the site and the account name) and sends only the result, the "proof". Here the proof is hashed
   once more with a random per-account salt and that is what is stored. The slow part runs in the browser because
   Pages Functions on the free plan get 10 ms of CPU per request, far too little for a slow hash; someone who
   stole the table would still have to run the 300,000 rounds for every guess. */
import { json, sameOrigin, today, ipCode } from "../feedback/lib.js";
export { json, sameOrigin, today, ipCode };

// The localStorage keys that hold progress (the same list as /progress/ and /carry/).
export const KEYS = ["vfg.progress.v1", "vfg.counts.v1", "vfg.prefs.v1", "vfg.route.v1", "vfg.boxes.v1", "vfg.moved.v1"];
export const MAX_SAVE = 400000; // characters, all keys together
export const MAX_SIGNUPS_PER_DAY = 5; // per IP code
export const MAX_FAILS_PER_DAY = 30; // wrong passwords per IP code
const COOKIE = "vfg_s";
const YEAR = 365 * 24 * 3600;

let ready = false;
export async function db(env) {
  const d = env && env.FEEDBACK_DB;
  if (!d) return null;
  if (!ready) {
    await d.batch([
      d.prepare(
        "CREATE TABLE IF NOT EXISTS accounts (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL UNIQUE, shown TEXT NOT NULL, salt TEXT NOT NULL, hash TEXT NOT NULL, iph TEXT NOT NULL, day TEXT NOT NULL, ts INTEGER NOT NULL)"
      ),
      d.prepare("CREATE INDEX IF NOT EXISTS accounts_iph_day ON accounts(iph, day)"),
      d.prepare("CREATE TABLE IF NOT EXISTS sessions (tok TEXT PRIMARY KEY, acct INTEGER NOT NULL, exp INTEGER NOT NULL)"),
      d.prepare("CREATE INDEX IF NOT EXISTS sessions_acct ON sessions(acct)"),
      d.prepare("CREATE TABLE IF NOT EXISTS saves (acct INTEGER PRIMARY KEY, data TEXT NOT NULL, rev INTEGER NOT NULL, ts INTEGER NOT NULL)"),
      d.prepare("CREATE TABLE IF NOT EXISTS account_fails (iph TEXT NOT NULL, day TEXT NOT NULL, n INTEGER NOT NULL, PRIMARY KEY (iph, day))"),
      // Password reset links: a hash of the token in the mail, good for one hour, used once.
      d.prepare("CREATE TABLE IF NOT EXISTS resets (tok TEXT PRIMARY KEY, acct INTEGER NOT NULL, exp INTEGER NOT NULL, iph TEXT NOT NULL, day TEXT NOT NULL)"),
      d.prepare("CREATE INDEX IF NOT EXISTS resets_day ON resets(day)"),
      // How many mails went out each day (the mail service's free plan stops at 100).
      d.prepare("CREATE TABLE IF NOT EXISTS mail_log (day TEXT PRIMARY KEY, n INTEGER NOT NULL)"),
    ]);
    ready = true;
  }
  return d;
}

const enc = new TextEncoder();
const toHex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
export const randHex = (n) => toHex(crypto.getRandomValues(new Uint8Array(n)));
export const sha = async (s) => toHex(await crypto.subtle.digest("SHA-256", enc.encode(s)));

export const hashProof = (proof, salt) => sha(salt + "|" + proof);

export function sameHash(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
  let x = 0;
  for (let i = 0; i < a.length; i++) x |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return x === 0;
}

// An account is its email address, stored lower-case.
export function cleanEmail(e) {
  if (typeof e !== "string") return null;
  e = e.trim().toLowerCase();
  return e.length <= 120 && /^[^\s@<>"',;]+@[^\s@<>"',;]+\.[a-z0-9-]{2,}$/.test(e) ? e : null;
}
// Logging in also takes the plain names (3 to 24 letters, digits, "_" or "-") from the first hour of accounts, Dec 18.
export function cleanUser(n) {
  const e = cleanEmail(n);
  if (e) return e;
  if (typeof n !== "string") return null;
  n = n.trim();
  return /^[A-Za-z0-9_-]{3,24}$/.test(n) ? n : null;
}
// The proof the browser makes from the password: 64 hex characters.
export function cleanProof(p) {
  return typeof p === "string" && /^[a-f0-9]{64}$/.test(p) ? p : null;
}

export async function body(request) {
  try {
    const b = await request.json();
    return b && typeof b === "object" ? b : null;
  } catch (e) {
    return null;
  }
}

/* ----- sessions ----- */
function cookieValue(request) {
  const m = (request.headers.get("Cookie") || "").match(/(?:^|;\s*)vfg_s=([a-f0-9]{48})/);
  return m ? m[1] : null;
}
const setCookie = (value, age) => ({ "set-cookie": `${COOKIE}=${value}; Path=/; Max-Age=${age}; HttpOnly; Secure; SameSite=Lax` });
export const clearCookie = () => setCookie("", 0);

export async function startSession(d, acct) {
  const token = randHex(24);
  const now = Math.floor(Date.now() / 1000);
  await d.batch([
    d.prepare("DELETE FROM sessions WHERE exp < ?").bind(now),
    d.prepare("INSERT INTO sessions (tok, acct, exp) VALUES (?, ?, ?)").bind(await sha(token), acct, now + YEAR),
  ]);
  return setCookie(token, YEAR);
}

// The logged-in account for this request, or null.
export async function who(d, request) {
  const token = cookieValue(request);
  if (!token) return null;
  const row = await d
    .prepare("SELECT a.id, a.shown, a.salt, a.hash FROM sessions s JOIN accounts a ON a.id = s.acct WHERE s.tok = ? AND s.exp > ?")
    .bind(await sha(token), Math.floor(Date.now() / 1000))
    .first();
  return row || null;
}

export async function endSession(d, request) {
  const token = cookieValue(request);
  if (token) await d.prepare("DELETE FROM sessions WHERE tok = ?").bind(await sha(token)).run();
}

/* ----- wrong-password cap ----- */
export async function fails(d, iph, day) {
  const r = await d.prepare("SELECT n FROM account_fails WHERE iph = ? AND day = ?").bind(iph, day).first();
  return Number(r?.n || 0);
}
export async function addFail(d, iph, day) {
  await d.batch([
    d.prepare("DELETE FROM account_fails WHERE day < ?").bind(day),
    d.prepare("INSERT INTO account_fails (iph, day, n) VALUES (?, ?, 1) ON CONFLICT(iph, day) DO UPDATE SET n = n + 1").bind(iph, day),
  ]);
}

/* ----- saved progress ----- */
// Only the known keys, each one JSON text, within the size cap. Most hold an object; the route's
// "Hide done" setting is just "1" or "0", so any JSON value is fine. Returns JSON text or null.
export function cleanSave(data) {
  if (!data || typeof data !== "object" || Array.isArray(data)) return null;
  const out = {};
  let size = 0;
  for (const k of KEYS) {
    const v = data[k];
    if (v == null) continue;
    if (typeof v !== "string") return null;
    size += v.length;
    if (size > MAX_SAVE) return null;
    try { JSON.parse(v); } catch (e) { return null; }
    out[k] = v;
  }
  return JSON.stringify(out);
}

export async function readSave(d, acct) {
  const row = await d.prepare("SELECT data, rev, ts FROM saves WHERE acct = ?").bind(acct).first();
  if (!row) return { rev: 0, data: null, ts: 0 };
  let data = null;
  try { data = JSON.parse(row.data); } catch (e) {}
  return { rev: Number(row.rev), data, ts: Number(row.ts) };
}

// Writes only when the browser built on the revision the server has; otherwise the caller answers 409
// with the server's copy, and the browser merges the two and sends again. Returns the new revision or 0.
export async function writeSave(d, acct, base, text) {
  const now = Date.now();
  if (base === 0) {
    const r = await d.prepare("INSERT OR IGNORE INTO saves (acct, data, rev, ts) VALUES (?, ?, 1, ?)").bind(acct, text, now).run();
    return r.meta && r.meta.changes ? 1 : 0;
  }
  const r = await d.prepare("UPDATE saves SET data = ?, rev = rev + 1, ts = ? WHERE acct = ? AND rev = ?").bind(text, now, acct, base).run();
  return r.meta && r.meta.changes ? base + 1 : 0;
}

/* ----- password reset by mail (Resend) ----- */
export const MAX_MAILS_PER_DAY = 90; // all reset mails together; the free plan allows 100 a day
export const MAX_RESETS_PER_ACCOUNT = 3; // per day
export const MAX_RESETS_PER_IP = 10; // per day
const FROM = "The VI Field Guide <noreply@vifieldguide.com>";
const SITE = "https://vifieldguide.com";

// Makes a one-hour reset link for the account and mails it. Returns "ok", "limit" (quietly dropped) or "fail".
export async function sendReset(d, env, acct, email, iph, day) {
  const mine = await d.prepare("SELECT COUNT(*) AS n FROM resets WHERE acct = ? AND day = ?").bind(acct, day).first();
  const conn = await d.prepare("SELECT COUNT(*) AS n FROM resets WHERE iph = ? AND day = ?").bind(iph, day).first();
  const sent = await d.prepare("SELECT n FROM mail_log WHERE day = ?").bind(day).first();
  if (Number(mine?.n || 0) >= MAX_RESETS_PER_ACCOUNT || Number(conn?.n || 0) >= MAX_RESETS_PER_IP || Number(sent?.n || 0) >= MAX_MAILS_PER_DAY) return "limit";
  const token = randHex(24);
  const now = Math.floor(Date.now() / 1000);
  await d.batch([
    d.prepare("DELETE FROM resets WHERE exp < ? AND day < ?").bind(now, day),
    d.prepare("INSERT INTO resets (tok, acct, exp, iph, day) VALUES (?, ?, ?, ?, ?)").bind(await sha(token), acct, now + 3600, iph, day),
    d.prepare("INSERT INTO mail_log (day, n) VALUES (?, 1) ON CONFLICT(day) DO UPDATE SET n = n + 1").bind(day),
  ]);
  const link = `${SITE}/account/?reset=${token}`;
  const text =
    "Someone asked to reset the password for your account on The VI Field Guide.\n\n" +
    "Set a new password here (the link works for one hour, once):\n" + link + "\n\n" +
    "Your saved progress is not touched. If this wasn't you, ignore this mail and nothing changes.\n\n" +
    "The VI Field Guide - vifieldguide.com";
  const html =
    '<div style="font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:1.5;color:#1a1420;max-width:520px">' +
    "<p>Someone asked to reset the password for your account on The VI Field Guide.</p>" +
    `<p><a href="${link}" style="display:inline-block;background:#ff2e88;color:#fff;text-decoration:none;font-weight:bold;padding:12px 20px;border-radius:8px">Set a new password</a></p>` +
    `<p style="font-size:14px;color:#5b5368">The link works for one hour, once. If the button doesn't open, copy this address into your browser:<br>${link}</p>` +
    "<p style=\"font-size:14px;color:#5b5368\">Your saved progress is not touched. If this wasn't you, ignore this mail and nothing changes.</p>" +
    '<p style="font-size:14px;color:#5b5368">The VI Field Guide &middot; vifieldguide.com</p></div>';
  try {
    // RESEND_URL is only set in local tests, to catch the mail instead of sending it.
    const r = await fetch(env.RESEND_URL || "https://api.resend.com/emails", {
      method: "POST",
      headers: { authorization: "Bearer " + env.RESEND_API_KEY, "content-type": "application/json" },
      body: JSON.stringify({ from: FROM, to: [email], subject: "Reset your VI Field Guide password", text, html }),
    });
    if (!r.ok) { console.error("resend", r.status, (await r.text()).slice(0, 300)); return "fail"; }
    return "ok";
  } catch (e) {
    console.error("resend", e && e.message);
    return "fail";
  }
}

// The account a reset token belongs to (and still valid), or null.
export async function resetAccount(d, token) {
  if (typeof token !== "string" || !/^[a-f0-9]{48}$/.test(token)) return null;
  return (
    (await d
      .prepare("SELECT a.id, a.name, a.shown FROM resets r JOIN accounts a ON a.id = r.acct WHERE r.tok = ? AND r.exp > ?")
      .bind(await sha(token), Math.floor(Date.now() / 1000))
      .first()) || null
  );
}
