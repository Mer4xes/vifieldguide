/* The VI Field Guide: progress tracking, spoiler controls, filters, countdown.
   Progress is stored in this browser (localStorage). It is only sent anywhere when the visitor has made a
   free account at /account/ (the block right below this comment); then the same keys are saved to /api/account/save.
   The page rating and comments at the bottom of the file post to /api/feedback and /api/comments.

   Markup hooks
     input[data-track="mission:slug"]      a tickable thing; its key is the stored id
     [data-track-row]                      gets .is-done when its checkbox is ticked
     [data-progress="mission:"]            counts ticked keys with that prefix
        data-total="42"                    (optional) total; else counts checkboxes on the page
        [data-done] [data-pct] .bar > i    filled in automatically
     [data-reset="mission:"]               clears keys with that prefix (asks twice)
     [data-pref="spoilers|hideAhead"]      toggle button for a saved preference
     details.spoiler                       opened/closed together by the spoilers preference
     [data-reveal]                         reveals one blurred row (.is-secret)
     [data-show="93 missions"]             button that swaps itself for that text on tap
     [data-filter-group="x"] [data-filter] filter chips for [data-filter-list="x"] > [data-tags]
     [data-search="x"]                     text search over the same list (matches data-text)
     [data-filter-parent]                  inside a list: hidden when none of its [data-tags] rows show
     [data-follow]                         inside a list: shown/hidden with the row before it
     [data-progress-in="#id"]              ticked / all checkboxes inside #id
     [data-cd="d|h|m|s"]                   countdown digits to <html data-launch>            */

// Free account (/account/, Hauk, Dec 18): keeps the progress keys in step with the visitor's account, so ticks
// follow them between devices. Runs before everything else in this file because it has to see every write.
//   vfg.acct.v1 = { name, rev, dirty }  set while logged in: the server revision this browser last saw, and
//                                       whether something here hasn't been saved yet. Not progress, never synced.
// Logging in never drops anything: what is in the browser and what is in the account are merged (a tick on
// either side stays ticked, counters keep the higher number), exactly like a /progress/ code. After that the
// account is a live copy: a change here is saved within a couple of seconds, and a change made on another
// device replaces this browser's copy the next time a page opens (the page reloads once so every list shows it).
// Two devices changing at once are merged the same way. Backend: functions/api/account/, workers/account/README.md.
(() => {
  const KEYS = ["vfg.progress.v1", "vfg.counts.v1", "vfg.prefs.v1", "vfg.route.v1", "vfg.boxes.v1", "vfg.moved.v1"];
  const AK = "vfg.acct.v1", API = "/api/account/";
  let LS;
  try { LS = window.localStorage; LS.getItem(AK); } catch (e) { return; }
  const rawSet = Storage.prototype.setItem, rawDel = Storage.prototype.removeItem;
  const root = document.documentElement;
  const getAcct = () => { try { const a = JSON.parse(LS.getItem(AK) || "null"); return a && a.name ? a : null; } catch (e) { return null; } };
  const putAcct = (a) => {
    try { if (a) rawSet.call(LS, AK, JSON.stringify(a)); else rawDel.call(LS, AK); } catch (e) {}
    root.classList.toggle("has-acct", !!a);
    paint();
  };
  const obj = (s) => { try { const o = JSON.parse(s || "{}"); return o && typeof o === "object" ? o : {}; } catch (e) { return {}; } };
  const isObj = (s) => { try { const o = JSON.parse(s); return !!o && typeof o === "object" && !Array.isArray(o); } catch (e) { return false; } };
  const snap = () => { const d = {}; KEYS.forEach((k) => { const v = LS.getItem(k); if (v != null) d[k] = v; }); return d; };
  const same = (a, b) => KEYS.every((k) => (a[k] == null ? null : a[k]) === (b[k] == null ? null : b[k]));
  const merge = (mine, theirs) => {
    const out = {};
    KEYS.forEach((k) => {
      if (mine[k] == null && theirs[k] == null) return;
      if (theirs[k] == null) { out[k] = mine[k]; return; }
      if (mine[k] == null) { out[k] = theirs[k]; return; }
      if (!isObj(mine[k]) || !isObj(theirs[k])) { out[k] = mine[k]; return; } // e.g. the route's "Hide done" ("1"/"0")
      const a = obj(mine[k]), b = obj(theirs[k]);
      let o;
      if (k === "vfg.counts.v1") { o = Object.assign({}, b, a); Object.keys(b).forEach((x) => { o[x] = Math.max(a[x] | 0, b[x] | 0); }); }
      else if (k === "vfg.progress.v1" || k === "vfg.moved.v1") { o = Object.assign({}, a); Object.keys(b).forEach((x) => { if (b[x] && !o[x]) o[x] = b[x]; }); }
      else o = Object.assign({}, b, a); // preferences and box picks: this browser's choice wins, the rest is added
      out[k] = JSON.stringify(o);
    });
    return out;
  };

  let timer = 0, busy = false, again = false, quiet = false, gen = 0, status = "", lastPull = 0;
  const call = (path, method, payload, keep) => fetch(API + path, {
    method, credentials: "same-origin", keepalive: !!keep,
    headers: payload ? { "content-type": "application/json" } : {},
    body: payload ? JSON.stringify(payload) : undefined,
  });
  const apply = (d) => {
    quiet = true;
    try { KEYS.forEach((k) => { if (d[k] != null) rawSet.call(LS, k, d[k]); else rawDel.call(LS, k); }); } catch (e) {}
    quiet = false;
  };
  const say = (s) => { status = s; paint(); };
  // Brings the server's copy into this browser. Returns true when the browser's copy changed.
  const take = (a, s) => {
    const local = snap(), theirs = s.data || {};
    const next = a.dirty || !s.data ? merge(local, theirs) : theirs;
    const changed = !same(local, next);
    if (changed) apply(next);
    a.rev = s.rev;
    a.dirty = !s.data || !same(next, theirs);
    putAcct(a);
    return changed;
  };
  async function sync(pull) {
    if (!getAcct()) return;
    if (busy) { again = true; return; }
    busy = true;
    let reload = false;
    try {
      let a = getAcct();
      if (pull) {
        lastPull = Date.now();
        const r = await call("save", "GET");
        if (r.status === 401) { putAcct(null); say("out"); return; }
        if (!r.ok) throw 0;
        const s = await r.json();
        a = getAcct();
        if (!a) return;
        if (s.rev !== a.rev || (!s.data && !a.dirty)) reload = take(a, s);
      }
      a = getAcct();
      for (let i = 0; !reload && a && a.dirty && i < 3; i++) {
        say("saving");
        const g = gen;
        const r = await call("save", "PUT", { base: a.rev, data: snap() });
        if (r.status === 401) { putAcct(null); say("out"); return; }
        if (r.status === 409) { reload = take(getAcct() || a, await r.json()); a = getAcct(); continue; }
        if (!r.ok) throw 0;
        const s = await r.json();
        a = getAcct();
        if (!a) return;
        a.rev = s.rev; a.dirty = gen !== g;
        putAcct(a);
      }
      say("ok");
    } catch (e) {
      say("offline");
    } finally {
      busy = false;
    }
    // The lists on the page were drawn from the old copy, so draw them again from the new one.
    if (reload) { location.reload(); return; }
    if (again) { again = false; sync(false); }
  }
  const touch = () => {
    const a = getAcct();
    if (!a) return;
    gen++;
    if (!a.dirty) { a.dirty = true; putAcct(a); }
    clearTimeout(timer);
    timer = setTimeout(() => sync(false), 1500);
  };
  Storage.prototype.setItem = function (k) {
    rawSet.apply(this, arguments);
    if (this === LS && !quiet && KEYS.indexOf(String(k)) >= 0) touch();
  };
  Storage.prototype.removeItem = function (k) {
    rawDel.apply(this, arguments);
    if (this === LS && !quiet && KEYS.indexOf(String(k)) >= 0) touch();
  };
  // Leaving with something unsaved: one last try that outlives the page. If it doesn't land, the next page saves it.
  window.addEventListener("pagehide", () => {
    const a = getAcct();
    if (!a || !a.dirty || busy) return;
    try { call("save", "PUT", { base: a.rev, data: snap() }, true).catch(() => {}); } catch (e) {}
  });
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && getAcct() && Date.now() - lastPull > 20000) sync(true);
  });
  window.addEventListener("storage", (e) => { if (e.key === AK) { root.classList.toggle("has-acct", !!getAcct()); paint(); } });

  /* ----- what the visitor sees: the header icon on every page, and /account/ ----- */
  const TEXT = { saving: "Saving…", ok: "Everything is saved to your account.", offline: "Can't reach the server right now. Your ticks are safe in this browser and will be saved when it answers." };
  const ERR = {
    name: "That doesn't look like an email address.",
    password: "Use at least 8 characters for the password.",
    taken: "There is already an account for that address. Log in instead, or use Forgot password.",
    wrong: "Wrong email or password.",
    link: "This reset link has been used or is more than an hour old. Go back to log in and choose Forgot password to get a new one.",
    mail: "The reset mail couldn't be sent just now. Try again in a little while.",
    limit: "Too many tries from this connection today. Try again tomorrow.",
    off: "Accounts are switched off for a moment. Try again later.",
  };
  // The password never leaves the browser: it is stretched here and only the result is sent (see workers/account/lib.js).
  const proofOf = async (name, password) => {
    const e = new TextEncoder();
    const key = await crypto.subtle.importKey("raw", e.encode(password), "PBKDF2", false, ["deriveBits"]);
    const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: e.encode("vifieldguide.com|" + name.trim().toLowerCase()), iterations: 300000 }, key, 256);
    return Array.prototype.map.call(new Uint8Array(bits), (b) => b.toString(16).padStart(2, "0")).join("");
  };
  let box = null, mode = "new", shownAt = 0;
  const $ = (sel) => (box ? box.querySelector(sel) : null);
  const show = (which) => {
    ["ask", "form", "in", "forgot", "reset"].forEach((n) => { const el = $("[data-acct-" + n + "]"); if (el) el.hidden = n !== which; });
    if (which === "form") shownAt = Date.now();
  };
  const setMode = (m) => {
    mode = m;
    box.querySelectorAll("[data-acct-mode]").forEach((b) => b.setAttribute("aria-pressed", String(b.getAttribute("data-acct-mode") === m)));
    $("[data-acct-pass]").setAttribute("autocomplete", m === "new" ? "new-password" : "current-password");
    $("[data-acct-submit]").textContent = m === "new" ? "Create account" : "Log in";
    $("[data-acct-newnote]").hidden = m !== "new";
    $("[data-acct-forgotlink]").hidden = m === "new";
  };
  const EMAIL = /^[^\s@]+@[^\s@]+\.[A-Za-z0-9-]{2,}$/;
  const loggedIn = (name) => {
    // dirty: whatever is ticked in this browser goes into the account, merged with what the account already has.
    putAcct({ name: name, rev: 0, dirty: true });
    say("saving");
    sync(true);
  };
  const note = (t, ok) => { const el = $("[data-acct-msg]"); if (el) { el.textContent = t || ""; el.classList.toggle("is-ok", !!ok); } };
  function paint() {
    const a = getAcct();
    document.querySelectorAll("[data-acct-link]").forEach((l) => {
      l.setAttribute("title", a ? "Your account: " + a.name : "Log in or create a free account");
      l.setAttribute("aria-label", a ? "Your account, logged in as " + a.name : "Log in or create a free account");
    });
    if (!box) return;
    if (a) {
      show("in");
      $("[data-acct-name]").textContent = a.name;
      const ticks = Object.values(obj(LS.getItem(KEYS[0]))).filter(Boolean).length;
      const counted = Object.values(obj(LS.getItem(KEYS[1]))).reduce((n, v) => n + (v | 0), 0);
      $("[data-acct-sum]").textContent = ticks.toLocaleString("en-US") + " ticks and " + counted.toLocaleString("en-US") + " counted";
      $("[data-acct-state]").textContent = TEXT[status] || (a.dirty ? TEXT.saving : TEXT.ok);
    } else if ($("[data-acct-in]") && !$("[data-acct-in]").hidden) {
      show("form");
      if (status === "out") note("You've been logged out on this device. Your ticks are still in this browser. Log in again to keep saving them.");
    }
  }
  const boot = () => {
    box = document.querySelector("[data-acct]");
    paint();
    if (!box) return;
    // A reset link from the mail (/account/?reset=<token>) goes straight to the new-password form.
    const token = (location.search.match(/[?&]reset=([a-f0-9]{48})/) || [])[1];
    if (token) { try { history.replaceState(null, "", location.pathname); } catch (e) {} }
    if (token) show("reset"); else if (!getAcct()) show("ask");
    setMode("new");
    // "Donate" opens Ko-fi in a new tab and "Maybe later" doesn't; both carry on to the form.
    box.querySelectorAll("[data-acct-go]").forEach((b) => b.addEventListener("click", () => { show("form"); const n = $("[data-acct-user]"); if (n) n.focus(); }));
    box.querySelectorAll("[data-acct-mode]").forEach((b) => b.addEventListener("click", () => { setMode(b.getAttribute("data-acct-mode")); note(""); }));
    const form = $("[data-acct-formel]");
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const btn = $("[data-acct-submit]");
      const name = form.elements.name.value.trim(), password = form.elements.password.value;
      // Logging in also takes the plain names from the first hour of accounts; new accounts need an email address.
      if (!EMAIL.test(name) && (mode === "new" || !/^[A-Za-z0-9_-]{3,24}$/.test(name))) return note(ERR.name);
      if (password.length < 8) return note(mode === "new" ? ERR.password : ERR.wrong);
      btn.disabled = true;
      note(mode === "new" ? "Creating your account…" : "Logging in…", true);
      try {
        const r = await call(mode === "new" ? "signup" : "login", "POST", {
          name, proof: await proofOf(name, password),
          website: form.elements.website.value, t: Date.now() - shownAt,
        });
        const s = await r.json().catch(() => ({}));
        if (!r.ok || !s.ok) { note(ERR[s.error] || "That didn't work. Try again in a moment."); return; }
        form.reset();
        note("");
        loggedIn(s.name);
      } catch (err) {
        note("Couldn't reach the server. Check your connection and try again.");
      } finally {
        btn.disabled = false;
      }
    });
    // Forgot password: ask for the mail, then (from the link in it) set a new password.
    const msgIn = (sel, t, ok) => { const el = $(sel); el.textContent = t || ""; el.classList.toggle("is-ok", !!ok); };
    $("[data-acct-forgotlink] button").addEventListener("click", () => {
      show("forgot");
      const f = $("[data-acct-forgotform]");
      f.elements.name.value = form.elements.name.value.trim();
      f.elements.name.focus();
    });
    box.querySelectorAll("[data-acct-back]").forEach((b2) => b2.addEventListener("click", () => { show("form"); setMode("old"); note(""); }));
    const forgot = $("[data-acct-forgotform]");
    forgot.addEventListener("submit", async (e) => {
      e.preventDefault();
      const name = forgot.elements.name.value.trim(), btn = forgot.querySelector("button[type=submit]");
      if (!EMAIL.test(name)) return msgIn("[data-acct-forgotmsg]", ERR.name);
      btn.disabled = true;
      try {
        const r = await call("forgot", "POST", { name, website: forgot.elements.website.value });
        const s = await r.json().catch(() => ({}));
        if (!r.ok || !s.ok) msgIn("[data-acct-forgotmsg]", ERR[s.error] || "That didn't work. Try again in a moment.");
        else msgIn("[data-acct-forgotmsg]", "If there is an account for that address, a reset link is on its way. It works for one hour. Check your spam folder if you don't see it.", true);
      } catch (err) { msgIn("[data-acct-forgotmsg]", "Couldn't reach the server. Check your connection and try again."); }
      finally { btn.disabled = false; }
    });
    const reset = $("[data-acct-resetform]");
    reset.addEventListener("submit", async (e) => {
      e.preventDefault();
      const name = reset.elements.name.value.trim(), password = reset.elements.password.value, btn = reset.querySelector("button[type=submit]");
      if (!EMAIL.test(name)) return msgIn("[data-acct-resetmsg]", ERR.name);
      if (password.length < 8) return msgIn("[data-acct-resetmsg]", ERR.password);
      btn.disabled = true;
      msgIn("[data-acct-resetmsg]", "Saving your new password…", true);
      try {
        const r = await call("reset", "POST", { token, name, proof: await proofOf(name, password) });
        const s = await r.json().catch(() => ({}));
        if (!r.ok || !s.ok) {
          msgIn("[data-acct-resetmsg]", s.error === "name" ? "That isn't the address this reset link was sent to." : ERR[s.error] || "That didn't work. Try again in a moment.");
          return;
        }
        reset.reset();
        loggedIn(s.name);
      } catch (err) { msgIn("[data-acct-resetmsg]", "Couldn't reach the server. Check your connection and try again."); }
      finally { btn.disabled = false; }
    });
    $("[data-acct-sync]").addEventListener("click", () => sync(true));
    $("[data-acct-out]").addEventListener("click", async () => {
      if ((getAcct() || {}).dirty) await sync(false);
      try { await call("logout", "POST", {}); } catch (e) {}
      status = "";
      putAcct(null);
      show("form"); setMode("old");
      note("Logged out. Your ticks are still in this browser.", true);
    });
    const del = $("[data-acct-del]");
    del.addEventListener("submit", async (e) => {
      e.preventDefault();
      const m = $("[data-acct-delmsg]");
      try {
        const r = await call("me", "DELETE", { proof: await proofOf((getAcct() || {}).name || "", del.elements.password.value) });
        const s = await r.json().catch(() => ({}));
        if (!r.ok || !s.ok) { m.textContent = ERR[s.error] || "That didn't work. Try again in a moment."; return; }
        del.reset();
        status = "";
        putAcct(null);
        show("form"); setMode("new");
        note("Account deleted. Your ticks are still in this browser.", true);
      } catch (err) { m.textContent = "Couldn't reach the server. Try again in a moment."; }
    });
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
  if (getAcct()) sync(true);
})();

(function () {
  "use strict";

  var KEY = "vfg.progress.v1";
  var PREFS = "vfg.prefs.v1";
  var memory = {};
  var root = document.documentElement;

  function read(key) {
    try {
      var value = JSON.parse(localStorage.getItem(key) || "{}");
      return value && typeof value === "object" ? value : {};
    } catch (e) {
      return memory[key] || {};
    }
  }
  function write(key, value) {
    memory[key] = value;
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) {}
  }
  function all(selector, context) {
    return Array.prototype.slice.call((context || document).querySelectorAll(selector));
  }

  var state = read(KEY);
  // Ticks whose key changed (route rows that became shared collectible ticks, Nov 20; merged rows): carry old ticks over.
  var MOVED = {"col:discovered-styles:high-priestess-tarot":"col:discovered-styles:tower-tarot","route:read-ashes":"col:magazines-books-comics:ashes-of-glory","route:read-lethal":"col:magazines-books-comics:lethal-by-design","route:read-orca":"col:magazines-books-comics:orca","route:read-hook":"col:magazines-books-comics:off-the-hook","route:read-body":"col:magazines-books-comics:body-copy","route:read-rx":"col:magazines-books-comics:rx-men","route:motel-help":"col:magazines-books-comics:help-me","route:motel-wang":"col:magazines-books-comics:wizard-wang","route:motel-vicki":"col:collectible-cards:delights-1","route:motel-victor":"col:collectible-cards:corkers-2","route:read-johnsons":"col:magazines-books-comics:johnsons-1","route:read-dicked":"col:magazines-books-comics:dicked-down","route:bay-passion":"col:magazines-books-comics:passion-bc","route:bay-pricks":"col:magazines-books-comics:two-pricks","route:read-remote":"col:magazines-books-comics:remote-strike","route:read-lights":"col:magazines-books-comics:lights-camera","route:read-bombazo":"col:magazines-books-comics:bombazo","route:vault-poster":"col:unique-playlists:vault","route:balcony":"col:meditation-spots:jasons-house",
    // Flamingo rows folded into their PowerPyx match (Dec 2).
    "col:cocaine-flamingos:mzas-shack":"col:cocaine-flamingos:goose-key-shed","col:cocaine-flamingos:mzas-beach":"col:cocaine-flamingos:goose-key-pool","col:cocaine-flamingos:cottonmouth-sandbar":"col:cocaine-flamingos:grassrivers-burned-houses",
    // The Benson is a ’97 (Hauk, Dec 28).
    "veh:trucks:95-interstate-benson":"veh:trucks:97-interstate-benson"};
  var moved = false;
  for (var old in MOVED) if (state[old]) { state[MOVED[old]] = 1; delete state[old]; moved = true; }
  if (moved) write(KEY, state);
  // One title, several spots (Hauk, Dec 3): window.VFG_SAME maps an extra spot's key to its main row's key
  // (rows with "alt" in collectibles.json). Ticking any of them ticks the whole group, so nobody goes
  // looking for a copy of something they've already read or picked up.
  var SAME = window.VFG_SAME || {}, GROUP = {};
  (function () {
    var byMain = {}, a, m;
    for (a in SAME) { m = SAME[a]; (byMain[m] = byMain[m] || [m]).push(a); }
    for (m in byMain) byMain[m].forEach(function (k) { GROUP[k] = byMain[m]; });
    var synced = false;
    for (m in byMain) {
      if (!byMain[m].some(function (k) { return state[k]; })) continue;
      byMain[m].forEach(function (k) { if (!state[k]) { state[k] = 1; synced = true; } });
    }
    if (synced) write(KEY, state);
  })();
  function setKey(key, on) {
    (GROUP[key] || [key]).forEach(function (k) { if (on) state[k] = 1; else delete state[k]; });
  }
  var prefs = read(PREFS);
  // Lets other blocks (the yellow box picker) tick a key through the same state, so it is never overwritten.
  window.vfgTick = function (key) { setKey(key, true); write(KEY, state); refresh(); };

  function countPrefix(prefix) {
    var n = 0;
    for (var k in state) if (state[k] && k.indexOf(prefix) === 0) n++;
    return n;
  }

  /* ----- preferences ----- */
  function applyPrefs() {
    root.classList.toggle("spoilers-on", !!prefs.spoilers);
    root.classList.toggle("hide-ahead", !!prefs.hideAhead);
    all("[data-pref]").forEach(function (button) {
      var on = !!prefs[button.getAttribute("data-pref")];
      button.setAttribute("aria-pressed", on ? "true" : "false");
      var label = button.querySelector("[data-label]");
      if (label) label.textContent = button.getAttribute(on ? "data-on" : "data-off");
    });
    if (prefs.spoilers) all("details.spoiler").forEach(function (d) { d.open = true; });
    if (prefs.spoilers) all("[data-show]").forEach(showCount);
  }
  // [data-show="93 missions"]: a number some players count as a spoiler, shown on tap
  function showCount(button) {
    var span = document.createElement("span");
    span.className = "count-shown";
    span.textContent = button.getAttribute("data-show");
    button.parentNode.replaceChild(span, button);
  }

  /* ----- progress ----- */
  function refresh() {
    all("input[data-track]").forEach(function (box) {
      var on = !!state[box.getAttribute("data-track")];
      box.checked = on;
      var row = box.closest("[data-track-row]");
      if (row) row.classList.toggle("is-done", on);
    });

    var next = null;
    all(".mrow").forEach(function (row) {
      row.classList.remove("is-next");
      if (!next && !row.classList.contains("is-done")) next = row;
    });
    if (next) next.classList.add("is-next");

    all("[data-progress]").forEach(function (el) {
      var prefix = el.getAttribute("data-progress");
      var total = +el.getAttribute("data-total") || all('input[data-track^="' + prefix + '"]').length;
      var done = Math.min(countPrefix(prefix), total);
      var pct = total ? Math.round((done / total) * 100) : 0;
      var fill = el.querySelector(".bar > i");
      if (fill) fill.style.width = pct + "%";
      all("[data-done]", el).forEach(function (n) { n.textContent = done; });
      all("[data-pct]", el).forEach(function (n) { n.textContent = pct + "%"; });
    });
    // [data-progress-in="#list"]: ticked boxes inside that list, out of all boxes in it
    all("[data-progress-in]").forEach(function (el) {
      var scope = document.querySelector(el.getAttribute("data-progress-in"));
      if (!scope) return;
      var boxes = all("input[data-track]", scope);
      var done = boxes.filter(function (b) { return b.checked; }).length;
      var pct = boxes.length ? Math.round((done / boxes.length) * 100) : 0;
      var fill = el.querySelector(".bar > i");
      if (fill) fill.style.width = pct + "%";
      all("[data-done]", el).forEach(function (n) { n.textContent = done; });
      all("[data-pct]", el).forEach(function (n) { n.textContent = pct + "%"; });
    });

    // Set board on a collectible type page: cards found per set (rows with data-set, extra spots left out).
    var setsDone = 0, board = all("[data-set-progress]");
    board.forEach(function (card) {
      var slug = card.getAttribute("data-set-progress"), size = +card.getAttribute("data-size") || 0;
      var done = slug ? all('[data-set="' + slug + '"] input[data-track]').filter(function (b) { return b.checked; }).length : 0;
      var pct = size ? Math.min(100, Math.round((done / size) * 100)) : 0;
      var fill = card.querySelector(".bar > i");
      if (fill) fill.style.width = pct + "%";
      all("[data-done]", card).forEach(function (n) { n.textContent = done; });
      var full = size && done >= size;
      card.classList.toggle("is-complete", !!full);
      if (full) setsDone++;
    });
    all("[data-sets-complete]").forEach(function (n) { n.textContent = setsDone; var w = n.closest(".setboard-sum"); if (w) w.hidden = !setsDone; });

    applyPrefs();
    all("[data-filter-group]").forEach(function (g) { applyFilter(g.getAttribute("data-filter-group")); });
    tick();
  }

  /* ----- filters and search ----- */
  function applyFilter(group) {
    var list = document.querySelector('[data-filter-list="' + group + '"]');
    if (!list) return;
    var active = document.querySelector('[data-filter-group="' + group + '"] .is-on');
    var tag = active ? active.getAttribute("data-filter") : "*";
    var input = document.querySelector('[data-search="' + group + '"]');
    var query = input ? input.value.trim().toLowerCase() : "";
    var shown = 0;
    all("[data-tags]", list).forEach(function (item) {
      var tags = " " + item.getAttribute("data-tags") + " ";
      var okTag = tag === "*" ||
        (tag === "todo" ? !item.classList.contains("is-done") : tags.indexOf(" " + tag + " ") !== -1);
      var text = item.getAttribute("data-text") || item.textContent.toLowerCase();
      var okText = !query || text.indexOf(query) !== -1;
      item.hidden = !(okTag && okText);
      if (!item.hidden) shown++;
    });
    // [data-follow]: a note row that shows and hides with the row just above it
    all("[data-follow]", list).forEach(function (n) {
      var prev = n.previousElementSibling;
      while (prev && prev.hasAttribute("data-follow")) prev = prev.previousElementSibling;
      n.hidden = !!(prev && prev.hidden);
    });
    // [data-filter-parent]: a group heading hides when none of its rows are showing
    all("[data-filter-parent]", list).forEach(function (p) {
      p.hidden = !all("[data-tags]", p).some(function (i) { return !i.hidden; });
    });
    var none = document.querySelector('[data-nomatch="' + group + '"]');
    if (none) none.hidden = shown > 0;
  }

  /* ----- countdown and launch state ----- */
  function pad(n) { return String(n).padStart(2, "0"); }
  function tick() {
    var launch = new Date(root.getAttribute("data-launch") || "").getTime();
    if (isNaN(launch)) return;
    var diff = launch - Date.now();
    root.classList.toggle("is-live", diff <= 0);
    var digits = all("[data-cd]");
    if (!digits.length || diff <= 0) return;
    var s = Math.floor(diff / 1000);
    var parts = { d: Math.floor(s / 86400), h: Math.floor((s % 86400) / 3600), m: Math.floor((s % 3600) / 60), s: s % 60 };
    digits.forEach(function (el) { el.textContent = pad(parts[el.getAttribute("data-cd")]); });
  }

  /* ----- events ----- */
  document.addEventListener("change", function (e) {
    var box = e.target;
    if (!box.matches || !box.matches("input[data-track]")) return;
    var key = box.getAttribute("data-track");
    setKey(key, box.checked);
    write(KEY, state);
    refresh();
  });

  document.addEventListener("input", function (e) {
    var input = e.target;
    if (input.matches && input.matches("[data-search]")) applyFilter(input.getAttribute("data-search"));
  });

  document.addEventListener("click", function (e) {
    if (!e.target.closest) return;
    var el = e.target.closest("[data-pref],[data-reset],[data-reveal],[data-show],[data-filter],.menu-btn,.nav-links a");
    if (!el) return;
    if (el.hasAttribute("data-show")) { showCount(el); return; }

    if (el.hasAttribute("data-pref")) {
      var pref = el.getAttribute("data-pref");
      prefs[pref] = !prefs[pref];
      write(PREFS, prefs);
      if (pref === "spoilers") all("details.spoiler").forEach(function (d) { d.open = !!prefs.spoilers; });
      applyPrefs();
    } else if (el.hasAttribute("data-reset")) {
      if (!el.classList.contains("armed")) {
        el.setAttribute("data-label", el.textContent);
        el.textContent = "Tap again to clear";
        el.classList.add("armed");
        setTimeout(function () {
          if (!el.classList.contains("armed")) return;
          el.classList.remove("armed");
          el.textContent = el.getAttribute("data-label");
        }, 4000);
        return;
      }
      var prefix = el.getAttribute("data-reset");
      Object.keys(state).forEach(function (k) { if (k.indexOf(prefix) === 0) delete state[k]; });
      write(KEY, state);
      el.classList.remove("armed");
      el.textContent = el.getAttribute("data-label");
      refresh();
    } else if (el.hasAttribute("data-reveal")) {
      var row = el.closest(".is-secret");
      if (row) {
        var open = row.classList.toggle("revealed");
        el.textContent = open ? "Hidden · hide" : "Hidden · reveal";
      }
    } else if (el.hasAttribute("data-filter")) {
      var group = el.closest("[data-filter-group]");
      // a group can be split over several chip rows; one chip is on across all of them
      all('[data-filter-group="' + group.getAttribute("data-filter-group") + '"] [data-filter]').forEach(function (chip) {
        var on = chip === el;
        chip.classList.toggle("is-on", on);
        chip.setAttribute("aria-pressed", on ? "true" : "false");
      });
      applyFilter(group.getAttribute("data-filter-group"));
    } else {
      // menu button, or a link inside the open menu
      var nav = document.querySelector(".nav");
      var button = document.querySelector(".menu-btn");
      var open2 = el === button ? !nav.classList.contains("open") : false;
      nav.classList.toggle("open", open2);
      if (button) button.setAttribute("aria-expanded", open2 ? "true" : "false");
    }
  });

  // Returning via the back button, or ticking things in another tab.
  window.addEventListener("pageshow", function () { state = read(KEY); prefs = read(PREFS); refresh(); });
  window.addEventListener("storage", function () { state = read(KEY); prefs = read(PREFS); refresh(); });

  setInterval(tick, 1000);
  refresh();
  window.VFG = { refresh: refresh };
})();

// Click-to-load YouTube: nothing is requested from YouTube until the visitor presses play.
document.addEventListener("click", (e) => {
  const part = e.target.closest("[data-yt-at]");
  const box = part ? part.closest(".vid").querySelector(".yt") : (e.target.closest(".yt-play") || document.createElement("i")).closest(".yt");
  if (!box) return;
  const btn = box.querySelector(".yt-play");
  const old = box.querySelector("iframe");
  if (old) old.remove();
  const f = document.createElement("iframe");
  f.src = "https://www.youtube-nocookie.com/embed/" + box.dataset.yt + "?autoplay=1&rel=0" + (part ? "&start=" + part.dataset.ytAt : "");
  if (part) box.scrollIntoView({ block: "nearest", behavior: "smooth" });
  f.title = btn.getAttribute("aria-label").replace(" (loads YouTube)", "");
  f.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen";
  f.allowFullscreen = true;
  box.appendChild(f);
  box.classList.add("on");
});

// Lightbox for images marked data-zoom; images sharing a data-zoom value form a set.
(() => {
  let set = [], i = 0, last = null;
  const lb = document.createElement("div");
  lb.className = "lb";
  lb.setAttribute("role", "dialog");
  lb.setAttribute("aria-modal", "true");
  lb.setAttribute("aria-label", "Enlarged image");
  lb.innerHTML = '<img alt=""><button class="lb-x" type="button" aria-label="Close">✕</button>' +
    '<button class="lb-prev" type="button" aria-label="Previous image">‹</button>' +
    '<button class="lb-next" type="button" aria-label="Next image">›</button><p class="lb-cap"></p>';
  const big = lb.querySelector("img"), cap = lb.querySelector(".lb-cap");
  const show = () => {
    const el = set[i];
    big.src = el.dataset.full || el.currentSrc || el.src;
    big.alt = el.alt;
    cap.textContent = (set.length > 1 ? (i + 1) + " / " + set.length + " · " : "") + (el.dataset.credit || "Image: Rockstar Games");
    lb.querySelector(".lb-prev").hidden = lb.querySelector(".lb-next").hidden = set.length < 2;
  };
  const close = () => { lb.classList.remove("open"); document.body.style.overflow = ""; if (last) last.focus?.(); };
  const step = (d) => { i = (i + d + set.length) % set.length; show(); };
  // Route photo buttons: open a set of images that aren't on the page (loaded only on tap).
  window.vfgZoom = (els, at, from) => {
    set = els; i = at || 0; last = from || null;
    show(); lb.classList.add("open"); document.body.style.overflow = "hidden";
    lb.querySelector(".lb-x").focus();
  };
  const LBL = { map: "Map", indoor: "Indoor map", place: "Where it is", close: "Close-up" };
  document.addEventListener("click", (e) => {
    const b = e.target.closest(".rshot[data-shots]");
    if (!b) return;
    e.preventDefault(); e.stopPropagation();
    const els = b.dataset.shots.split("|").map((src) => {
      const k = (src.match(/-(map|indoor|place|close)\.webp(?:\?|$)/) || [])[1];
      const im = document.createElement("img");
      im.dataset.full = src; im.alt = b.dataset.name + (k ? ": " + LBL[k].toLowerCase() : "");
      im.dataset.credit = (k ? LBL[k] + " · " : "") + "Image: captured in-game";
      return im;
    });
    window.vfgZoom(els, 0, b);
  }, true);
  document.addEventListener("DOMContentLoaded", () => document.body.appendChild(lb));
  document.addEventListener("click", (e) => {
    const img = e.target.closest("img[data-zoom]");
    if (img) {
      set = [...document.querySelectorAll('img[data-zoom="' + img.dataset.zoom + '"]')];
      i = set.indexOf(img); last = img;
      show(); lb.classList.add("open"); document.body.style.overflow = "hidden";
      lb.querySelector(".lb-x").focus();
      return;
    }
    if (!lb.classList.contains("open")) return;
    if (e.target.closest(".lb-prev")) return step(-1);
    if (e.target.closest(".lb-next")) return step(1);
    if (e.target === lb || e.target.closest(".lb-x") || e.target === big) close();
  });
  document.addEventListener("keydown", (e) => {
    if (!lb.classList.contains("open")) return;
    if (e.key === "Escape") close();
    else if (e.key === "ArrowLeft") step(-1);
    else if (e.key === "ArrowRight") step(1);
  });
})();

// Detail popups on "What we know" cards (<dialog class="kdlg">), linkable as #card-id.
(() => {
  const dlgFor = (id) => id && document.getElementById("dlg-" + id);
  const open = (d, push) => {
    if (!d || d.open) return;
    if (typeof d.showModal === "function") d.showModal(); else d.setAttribute("open", "");
    document.body.style.overflow = "hidden";
    const id = d.id.slice(4);
    if (push && location.hash !== "#" + id) history.replaceState(null, "", "#" + id);
    d.querySelector(".kdlg-x")?.focus();
  };
  const close = (d) => {
    if (!d) return;
    if (d.open) { if (typeof d.close === "function") d.close(); else d.removeAttribute("open"); }
  };
  document.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-dlg]");
    if (btn) { e.preventDefault(); open(document.getElementById(btn.dataset.dlg), true); return; }
    const d = e.target.closest("dialog.kdlg");
    if (d && (e.target === d || e.target.closest("[data-close]"))) close(d);
  });
  document.addEventListener("close", (e) => {
    if (!e.target.matches?.("dialog.kdlg")) return;
    document.body.style.overflow = "";
    const id = e.target.id.slice(4);
    if (location.hash === "#" + id) history.replaceState(null, "", location.pathname + location.search);
    document.querySelector('[data-dlg="' + e.target.id + '"]')?.focus({ preventScroll: true });
  }, true);
  const fromHash = () => open(dlgFor(decodeURIComponent(location.hash.slice(1))), false);
  window.addEventListener("hashchange", fromHash);
  document.addEventListener("DOMContentLoaded", fromHash);

  // Region filter on pages with data-kfilter buttons.
  document.addEventListener("click", (e) => {
    const b = e.target.closest(".kfilter [data-kfilter]");
    if (!b) return;
    const f = b.dataset.kfilter;
    b.parentElement.querySelectorAll("[data-kfilter]").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
    let shown = 0;
    document.querySelectorAll(".kcard[data-region]").forEach((c) => {
      const ok = f === "all" || c.dataset.region.split(" ").includes(f);
      c.hidden = !ok; if (ok) shown++;
    });
    document.querySelectorAll(".ksec").forEach((s) => {
      const cards = s.querySelectorAll(".kcard[data-region]");
      s.hidden = cards.length > 0 && [...cards].every((c) => c.hidden);
    });
    const n = document.querySelector(".kfilter-n");
    if (n) n.textContent = f === "all" ? "" : shown + (shown === 1 ? " activity" : " activities");
  });
})();

// Site search (/search/): loads /search.json on demand and ranks matches in the browser.
// Press "/" anywhere to jump to search.
(() => {
  const norm = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[’']/g, "");
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const words = (q) => norm(q).split(/[^a-z0-9$]+/).filter((w) => w.length > 0);

  document.addEventListener("keydown", (e) => {
    if (e.key !== "/" || e.ctrlKey || e.metaKey || e.altKey) return;
    const t = e.target;
    if (t.closest && t.closest("input,textarea,select,[contenteditable]")) return;
    const box = document.querySelector("[data-sitesearch] input");
    e.preventDefault();
    if (box) box.focus(); else location.href = "/search/";
  });

  const form = document.querySelector("[data-sitesearch]");
  if (!form) return;
  const input = form.querySelector("input");
  const list = document.querySelector("[data-sres]");
  const count = document.querySelector("[data-sres-n]");
  const empty = document.querySelector("[data-sres-empty]");
  let index = null, loading = null;

  const load = () => loading || (loading = fetch("/search.json", { cache: "no-cache" })
    .then((r) => r.json())
    .then((d) => (index = d.map((e) => ({ ...e, nt: norm(e.t), nd: norm(e.d), nh: norm(e.h), nx: norm(e.x), nk: norm(e.k) }))))
    .catch(() => (index = [])));

  // Every word must start a word somewhere in the entry ("airboat" finds "airboats", "file" does not find "profile").
  const score = (e, ws, phrase) => {
    let s = 0;
    for (const w of ws) {
      const re = new RegExp("(^|[^a-z0-9])" + w.replace(/[$]/g, "\\$"));
      const inT = re.test(e.nt), inD = re.test(e.nd), inH = re.test(e.nh), inX = re.test(e.nx), inK = re.test(e.nk);
      if (!inT && !inD && !inH && !inX && !inK) return 0;
      s += (inT ? 12 : 0) + (inH ? 6 : 0) + (inD ? 4 : 0) + (inX ? 1 : 0) + (inK ? 1 : 0);
    }
    if (e.nt === phrase) s += 40;
    else if (e.nt.startsWith(phrase)) s += 20;
    else if (e.nt.includes(phrase)) s += 10;
    else if (e.nh.includes(phrase) || e.nd.includes(phrase)) s += 8;
    else if (ws.length > 1 && e.nx.includes(phrase)) s += 4;
    if (!e.u.includes("#")) s += 2; // a whole page beats a card with the same score
    return s;
  };

  const snippet = (e, ws) => {
    const hit = (t) => t && ws.some((w) => norm(t).includes(w));
    const src = (hit(e.d) || !hit(e.x) ? e.d : e.x) || e.x || "";
    const n = src.toLowerCase();
    let at = -1;
    for (const w of ws) { at = n.indexOf(w); if (at >= 0) break; }
    let cut = src;
    if (src.length > 190) {
      const start = Math.max(0, (at < 0 ? 0 : at) - 60);
      cut = (start > 0 ? "…" : "") + src.slice(start, start + 190).trim() + (start + 190 < src.length ? "…" : "");
    }
    return mark(cut, ws);
  };
  // Escapes raw text and wraps word-start matches in <mark>.
  function mark(raw, ws) {
    const list = ws.filter((w) => w.length > 1).map((w) => w.replace(/[$]/g, "\\$"));
    if (!list.length) return esc(raw);
    const re = new RegExp("(^|[^a-z0-9])(" + list.join("|") + ")", "gi");
    let out = "", last = 0, m;
    const n = norm(raw).length === raw.length ? norm(raw) : raw.toLowerCase();
    while ((m = re.exec(n))) {
      const at = m.index + m[1].length, end = at + m[2].length;
      out += esc(raw.slice(last, at)) + "<mark>" + esc(raw.slice(at, end)) + "</mark>";
      last = end;
      if (m[0].length === 0) re.lastIndex++;
    }
    return out + esc(raw.slice(last));
  }

  const render = (q) => {
    const ws = words(q);
    const has = ws.length > 0;
    empty.hidden = has;
    if (!has) { list.innerHTML = ""; count.textContent = ""; return; }
    const phrase = norm(q).trim();
    const hits = index.map((e) => [score(e, ws, phrase), e]).filter((x) => x[0] > 0).sort((a, b) => b[0] - a[0]);
    const seen = new Set();
    const top = [];
    for (const [, e] of hits) {
      const key = e.u + "|" + e.t;
      if (seen.has(key)) continue;
      seen.add(key); top.push(e);
      if (top.length >= 30) break;
    }
    count.textContent = top.length
      ? (hits.length > 30 ? "Top 30 of " + hits.length : top.length) + (top.length === 1 ? " result" : " results") + " for “" + q.trim() + "”"
      : "Nothing found for “" + q.trim() + "”. Try a shorter word, or a place or character name.";
    list.innerHTML = top.map((e) =>
      '<li><a class="sres-a" href="' + esc(e.u) + '"><span class="sres-k">' + esc(e.k) + "</span>" +
      '<span class="sres-t">' + mark(e.t, ws) + "</span>" +
      (e.d || e.x ? '<span class="sres-d">' + snippet(e, ws) + "</span>" : "") + "</a></li>").join("");
  };

  let timer;
  const run = () => {
    const q = input.value;
    const url = q.trim() ? "/search/?q=" + encodeURIComponent(q.trim()) : "/search/";
    history.replaceState(null, "", url);
    (index ? Promise.resolve() : load()).then(() => render(q));
  };
  input.addEventListener("input", () => { clearTimeout(timer); timer = setTimeout(run, 120); });
  input.addEventListener("focus", load, { once: true });
  form.addEventListener("submit", (e) => { e.preventDefault(); clearTimeout(timer); run(); input.blur(); });

  const q0 = new URLSearchParams(location.search).get("q") || "";
  if (q0) { input.value = q0; run(); } else if (matchMedia("(hover:hover)").matches) input.focus();
})();

// Release-times table: show each unlock moment in the visitor's own time zone and mark the ones already passed.
(() => {
  const table = document.querySelector("[data-rollout]");
  if (!table) return;
  const fmt = new Intl.DateTimeFormat(undefined, { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  const paint = () => {
    const now = Date.now();
    table.querySelectorAll("tr[data-utc]").forEach((row) => {
      const t = new Date(row.dataset.utc);
      const cell = row.querySelector("[data-local]");
      const live = now >= t.getTime();
      row.classList.toggle("is-out", live);
      cell.innerHTML = "";
      cell.append(fmt.format(t));
      if (live) { const c = document.createElement("span"); c.className = "chip ok dot"; c.textContent = "Out now"; cell.append(" ", c); }
    });
  };
  paint();
  setInterval(paint, 30000);
})();

// Map checklist: collection counters (vfg.counts.v1) and region tabs.
(() => {
  const KEY = "vfg.counts.v1";
  const boxes = [...document.querySelectorAll("[data-count]")];
  const tabs = [...document.querySelectorAll("[data-rtab]")];
  if (!boxes.length && !tabs.length) return;
  let counts = {};
  try { counts = JSON.parse(localStorage.getItem(KEY) || "{}") || {}; } catch (e) { counts = {}; }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(counts)); } catch (e) {} };
  const total = document.querySelector("[data-ctr-total]");
  // A counter that belongs to a collectible checklist never shows fewer than the rows ticked there
  // (or on the 100% route, which shares the ticks); extra spots ("alt" rows) count once (Dec 28).
  const COL = window.VFG_CTRCOL || {}, SAME = window.VFG_SAME || {};
  const ticked = (k) => {
    const slug = COL[k];
    if (!slug) return 0;
    let st = {}, n = 0;
    try { st = JSON.parse(localStorage.getItem("vfg.progress.v1") || "{}") || {}; } catch (e) {}
    const pre = "col:" + slug + ":";
    for (const x in st) if (st[x] && x.indexOf(pre) === 0 && !SAME[x]) n++;
    return n;
  };
  const shown = (b) => Math.max(0, Math.min(+b.dataset.max || 0, Math.max(counts[b.dataset.count] | 0, ticked(b.dataset.count))));
  const paint = () => {
    let done = 0, max = 0;
    boxes.forEach((b) => {
      const k = b.dataset.count, m = +b.dataset.max || 0;
      const v = shown(b);
      done += v; max += m;
      b.querySelector("[data-val]").textContent = v;
      const inp = b.querySelector("input");
      if (document.activeElement !== inp) inp.value = v;
      b.querySelector(".bar > i").style.width = (m ? (v / m) * 100 : 0) + "%";
      b.classList.toggle("is-done", m > 0 && v >= m);
    });
    if (total) {
      total.querySelector("[data-ctr-done]").textContent = done;
      total.querySelector("[data-ctr-max]").textContent = max;
      const pct = max ? Math.round((done / max) * 100) : 0;
      total.querySelector("[data-ctr-pct]").textContent = pct + "%";
      total.querySelector(".bar > i").style.width = pct + "%";
    }
  };
  const set = (b, v) => {
    const m = +b.dataset.max || 0;
    v = Math.max(0, Math.min(m, Math.round(+v || 0)));
    if (v) counts[b.dataset.count] = v; else delete counts[b.dataset.count];
    save(); paint();
  };
  boxes.forEach((b) => {
    b.querySelector("[data-inc]").addEventListener("click", () => set(b, shown(b) + 1));
    b.querySelector("[data-dec]").addEventListener("click", () => set(b, shown(b) - 1));
    const inp = b.querySelector("input");
    inp.addEventListener("change", () => set(b, inp.value));
    inp.addEventListener("keydown", (e) => { if (e.key === "Enter") inp.blur(); });
  });
  const reset = document.querySelector("[data-ctr-reset]");
  if (reset) reset.addEventListener("click", () => {
    if (!reset.classList.contains("armed")) {
      reset.classList.add("armed"); reset.dataset.label = reset.textContent; reset.textContent = "Tap again to clear";
      setTimeout(() => { if (reset.classList.contains("armed")) { reset.classList.remove("armed"); reset.textContent = reset.dataset.label; } }, 4000);
      return;
    }
    // Only clear the counters on this page (vfg.counts.v1 is shared between pages).
    boxes.forEach((b) => { delete counts[b.dataset.count]; }); save(); paint(); reset.classList.remove("armed"); reset.textContent = reset.dataset.label;
  });
  window.addEventListener("storage", (e) => { if (e.key === KEY) { try { counts = JSON.parse(e.newValue || "{}") || {}; } catch (x) {} paint(); } if (e.key === "vfg.progress.v1") paint(); });
  document.addEventListener("change", (e) => { if (e.target && e.target.matches && e.target.matches("[data-track]")) setTimeout(paint, 0); });
  paint();

  const show = (slug, focus) => {
    tabs.forEach((t) => t.setAttribute("aria-selected", String(t.dataset.rtab === slug)));
    document.querySelectorAll("[data-rpanel]").forEach((p) => { p.hidden = p.dataset.rpanel !== slug; });
    if (focus) history.replaceState(null, "", "#region-" + slug);
  };
  tabs.forEach((t) => t.addEventListener("click", () => show(t.dataset.rtab, true)));
  const h = location.hash.match(/^#region-(.+)$/);
  if (h && tabs.some((t) => t.dataset.rtab === h[1])) show(h[1], false);
})();

/* ----- "Was this page helpful?" (partials/rate.njk, backend functions/api/feedback/) -----
   Three places share one vote: the band at the bottom, a small Yes/No with the score in the page
   header, and on long pages a compact "helpful so far?" row mid-page. Wherever you vote, the
   reason/note form opens right there, so nobody is moved away from their place in a list.
   Nothing shows until /api/feedback answers. This browser remembers which way it voted. */
(() => {
  const box = document.querySelector("[data-rate]");
  if (!box || !window.fetch) return;
  const page = box.dataset.page || location.pathname;
  const API = "/api/feedback";
  const KEY = "vfg.rate.v1";
  const mine = () => { try { return JSON.parse(localStorage.getItem(KEY) || "{}") || {}; } catch (e) { return {}; } };
  const remember = (v) => { try { const m = mine(); m[page] = v; localStorage.setItem(KEY, JSON.stringify(m)); } catch (e) {} };
  const cid = (() => {
    try {
      let id = localStorage.getItem("vfg.cid");
      if (!id || !/^[a-z0-9]{12,40}$/.test(id)) {
        const a = new Uint8Array(12); crypto.getRandomValues(a);
        id = [...a].map((x) => x.toString(16).padStart(2, "0")).join("");
        localStorage.setItem("vfg.cid", id);
      }
      return id;
    } catch (e) { return ""; }
  })();
  const n = box.querySelector("[data-rate-n]");
  const form = box.querySelector("[data-rate-form]");
  const head = box.querySelector("[data-rate-h]");
  const reasons = box.querySelector("[data-rate-reasons]");
  const text = box.querySelector("[data-rate-c]");
  const thanks = box.querySelector("[data-rate-thanks]");
  const thumb = (box.querySelector("[data-vote] svg") || {}).outerHTML || "";
  const home = form.parentNode;
  let reason = null, busy = false, chip = null, mid = null, last = { up: 0, down: 0 };

  const SEL = "[data-rate] [data-vote], [data-rate-mid] [data-vote], [data-rate-top] [data-vote]";
  const votes = () => [...document.querySelectorAll(SEL)];
  const press = (v) => votes().forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.vote === v)));
  const paint = (c) => {
    last = c;
    const up = c.up | 0, total = up + (c.down | 0), pct = total ? Math.round((100 * up) / total) : 0;
    // Real numbers only, and only once they mean something: this page's score from 5 votes,
    // otherwise the whole guide's total from 500.
    const all = c.all | 0;
    if (total >= 5) n.innerHTML = "<b>" + pct + "%</b> found this helpful · " + total.toLocaleString("en-US") + " votes";
    else if (all >= 500) n.textContent = all.toLocaleString("en-US") + " votes across the guide";
    else n.textContent = "";
    if (chip) {
      const s = chip.querySelector("[data-rate-top-n]");
      s.textContent = total >= 5 ? pct + "% found this helpful" : "";
      s.title = total ? total.toLocaleString("en-US") + (total === 1 ? " vote" : " votes") : "";
    }
  };

  // Header: a small Yes/No next to the other chips, with the score once there are 5 votes.
  const addChip = () => {
    const mast = document.querySelector("main .mast .wrap");
    if (!mast) return;
    let row = mast.querySelector(".chips");
    if (!row) { row = document.createElement("div"); row.className = "chips"; mast.appendChild(row); }
    chip = document.createElement("div");
    chip.className = "rate-top";
    chip.setAttribute("data-rate-top", "");
    chip.setAttribute("role", "group");
    chip.setAttribute("aria-label", "Was this page helpful?");
    chip.innerHTML = '<span class="rate-top-q">Helpful?</span>' +
      '<button type="button" class="rate-ic" data-vote="up" aria-pressed="false" aria-label="Yes, this page is helpful">' + thumb + '</button>' +
      '<button type="button" class="rate-ic down" data-vote="down" aria-pressed="false" aria-label="No, this page is not helpful">' + thumb + '</button>' +
      '<span class="rate-top-n" data-rate-top-n></span>';
    row.appendChild(chip);
  };

  // Long pages: one compact row before the section heading nearest the middle.
  const addMid = () => {
    const main = document.querySelector("main");
    if (!main || main.offsetHeight < window.innerHeight * 4) return;
    const top = main.getBoundingClientRect().top + window.scrollY;
    const half = top + main.offsetHeight / 2;
    let best = null, gap = Infinity;
    main.querySelectorAll("h2").forEach((h) => {
      if (h.closest(".mast, details, [data-filter-list], .faq, .rate-band, .trophies")) return;
      const y = h.getBoundingClientRect().top + window.scrollY;
      if (y < top + window.innerHeight * 1.5) return;
      const d = Math.abs(y - half);
      if (d < gap) { gap = d; best = h; }
    });
    if (!best) return;
    mid = document.createElement("div");
    mid.className = "rate-mid";
    mid.setAttribute("data-rate-mid", "");
    mid.innerHTML = '<p class="rate-mid-q" id="rate-mid-q">Is this page helpful so far?</p>' +
      '<div class="rate-btns" role="group" aria-labelledby="rate-mid-q">' +
      '<button type="button" class="rate-b sm" data-vote="up" aria-pressed="false">' + thumb + '<span>Yes</span></button>' +
      '<button type="button" class="rate-b sm down" data-vote="down" aria-pressed="false">' + thumb + '<span>No</span></button></div>' +
      '<p class="rate-mid-n" data-rate-mid-n aria-live="polite"></p>' +
      '<div class="rate-slot" data-rate-slot></div>';
    best.parentNode.insertBefore(mid, best);
  };

  const load = () => {
    fetch(API + "?page=" + encodeURIComponent(page), { headers: { accept: "application/json" } })
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((c) => {
        box.hidden = false;
        addChip();
        addMid();
        paint(c);
        const m = mine()[page];
        if (m && m.v) press(m.v);
      })
      .catch(() => {});
  };
  // The header chip needs the numbers early, so load soon after the page is ready.
  if ("requestIdleCallback" in window) requestIdleCallback(load, { timeout: 2500 });
  else setTimeout(load, 600);

  const post = (body) =>
    fetch(API, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ page, cid, ...body }) })
      .then((r) => r.json().catch(() => ({})).then((j) => (r.ok ? j : Promise.reject(j.error || r.status))));

  // Put the form (and its thank-you line) next to the vote that was just clicked.
  const place = (b) => {
    let slot = home;
    if (b.closest("[data-rate-mid]")) slot = mid.querySelector("[data-rate-slot]");
    else if (b.closest("[data-rate-top]")) {
      slot = document.querySelector("main .mast [data-rate-slot]");
      if (!slot) {
        slot = document.createElement("div");
        slot.className = "rate-slot top";
        slot.setAttribute("data-rate-slot", "");
        chip.closest(".chips").after(slot);
      }
    }
    if (form.parentNode !== slot) { slot.appendChild(form); slot.appendChild(thanks); }
  };

  const openForm = (v) => {
    reason = null;
    reasons.querySelectorAll("[data-reason]").forEach((x) => { x.classList.remove("is-on"); x.setAttribute("aria-pressed", "false"); });
    const down = v === "down";
    head.textContent = down ? "Sorry about that. What was wrong?" : "Thanks! Anything we could add or do better?";
    reasons.hidden = !down;
    text.placeholder = down ? "Which step, item or number? (optional)" : "A missing tip, item or page? (optional)";
    thanks.hidden = true;
    form.hidden = false;
  };

  document.addEventListener("click", (e) => {
    const b = e.target.closest(SEL);
    if (!b) return;
    const v = b.dataset.vote;
    if (busy || b.getAttribute("aria-pressed") === "true") return;
    busy = true;
    const before = votes().find((x) => x.getAttribute("aria-pressed") === "true");
    const fromMid = !!b.closest("[data-rate-mid]");
    const fromTop = !!b.closest("[data-rate-top]");
    press(v);
    post({ vote: v })
      .then((c) => {
        paint(c);
        remember({ v, d: new Date().toISOString().slice(0, 10) });
        // Keep the clicked button exactly where it was on screen, even if the form leaves a spot above it.
        const y = b.getBoundingClientRect().top;
        place(b);
        openForm(v);
        const dy = b.getBoundingClientRect().top - y;
        if (Math.abs(dy) > 1) window.scrollBy(0, dy);
        if (mid) mid.querySelector("[data-rate-mid-n]").textContent = "";
      })
      .catch((err) => {
        press(before ? before.dataset.vote : null);
        const msg = err === "limit" ? "That's a lot of votes for one day. Try again tomorrow." : "Couldn't save your vote. Please try again.";
        if (fromMid && mid) mid.querySelector("[data-rate-mid-n]").textContent = msg;
        else if (fromTop && chip) chip.querySelector("[data-rate-top-n]").textContent = msg;
        else n.textContent = msg;
      })
      .finally(() => { busy = false; });
  });

  reasons.addEventListener("click", (e) => {
    const c = e.target.closest("[data-reason]");
    if (!c) return;
    reason = c.classList.contains("is-on") ? null : c.dataset.reason;
    reasons.querySelectorAll("[data-reason]").forEach((x) => {
      const on = x.dataset.reason === reason;
      x.classList.toggle("is-on", on);
      x.setAttribute("aria-pressed", String(on));
    });
  });

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const comment = text.value.trim();
    const hp = form.querySelector('[name="website"]').value;
    if (!reason && !comment) { text.focus(); return; }
    const send = form.querySelector('[type="submit"]');
    send.disabled = true;
    post({ reason, comment, website: hp })
      .then(() => { form.hidden = true; thanks.hidden = false; text.value = ""; })
      .catch(() => { thanks.hidden = false; thanks.textContent = "Couldn't send that. Please try again, or use the contact form."; })
      .finally(() => { send.disabled = false; });
  });
})();

// 100% route: "Later" (Hauk, Dec 3). Rows in the chapters that aren't missions, Limited or Save rows get a
// button that moves them (with their "While you're here" list) to a "Moved here by you" group at the top of
// Free roam, in this browser only; "Back to Chapter N" puts them back. Stored as { tickKey: 1 } in vfg.moved.v1.
(() => {
  const free = document.getElementById("free-roam");
  if (!free || !document.querySelector(".route-bar")) return;
  const K = "vfg.moved.v1";
  let moved = {};
  try { moved = JSON.parse(localStorage.getItem(K) || "{}") || {}; } catch (e) {}
  const save = () => { try { localStorage.setItem(K, JSON.stringify(moved)); } catch (e) {} };
  const before = (a, b) => !!(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
  const groups = [...document.querySelectorAll(".pnr.route")].filter((g) => before(g, free));
  const heads = [...document.querySelectorAll("h2[id]")];
  const h = document.createElement("p");
  h.className = "route-h route-moved-h";
  h.innerHTML = "Moved here by you <span>only in this browser</span>";
  const box = document.createElement("div");
  box.className = "pnr route route-moved";
  const ul = document.createElement("ul");
  ul.className = "track";
  box.appendChild(ul);
  let at = free.nextElementSibling;
  while (at && !at.classList.contains("route-h") && !at.classList.contains("pnr")) at = at.nextElementSibling;
  free.parentNode.insertBefore(h, at);
  free.parentNode.insertBefore(box, at);
  const rows = {};
  const seen = {};
  groups.forEach((g) => [...g.querySelectorAll(":scope > ul > li[data-track-row]")].forEach((li) => {
    if (li.querySelector(".rt-mission, .rt-limited, .rt-save, .rt-bond, .rt-extra")) return;
    const input = li.querySelector(":scope > label > input[data-track]");
    if (!input) return;
    // The same tick key can sit on several rows (a trophy started in one chapter and finished later):
    // the second and later rows move on their own key "<key>#<n>" so each button moves its own row.
    const k0 = input.getAttribute("data-track");
    seen[k0] = (seen[k0] || 0) + 1;
    const k = seen[k0] > 1 ? k0 + "#" + seen[k0] : k0;
    const head = heads.filter((x) => before(x, li)).pop();
    const near = li.nextElementSibling && li.nextElementSibling.classList.contains("rnear") ? li.nextElementSibling : null;
    const mark = document.createComment("route row");
    li.parentNode.insertBefore(mark, li);
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "rmove";
    li.appendChild(btn);
    rows[k] = { li, near, mark, btn, back: head ? head.textContent.split(":")[0] : "its chapter" };
    btn.addEventListener("click", () => {
      if (moved[k]) delete moved[k]; else moved[k] = 1;
      save(); place(k); tidy();
      document.dispatchEvent(new CustomEvent("vfg:route-moved"));
    });
  }));
  // "While you're here" lists under rows that stay put (missions, Limited, Save) can go on their own (visitor idea,
  // Dec 6), keyed "near:<row tick key>". Lists with a missable item stay where they are. A moved list says where it came from.
  const label = (row) => {
    const t = row.querySelector(".txt");
    if (!t) return "";
    const c = t.cloneNode(true);
    c.querySelectorAll("small, .need").forEach((n) => n.remove());
    let s = c.textContent;
    const b = t.querySelector("b");
    if (b && !row.querySelector(".rt-mission")) s = b.textContent;
    return s.replace(/\s+/g, " ").trim().replace(/^\d+\.\s*/, "").replace(/[:.,]\s*$/, "").slice(0, 70);
  };
  groups.forEach((g) => [...g.querySelectorAll(":scope > ul > li.rnear")].forEach((near) => {
    const row = near.previousElementSibling;
    const input = row && row.querySelector(":scope > label > input[data-track]");
    if (!input || near.querySelector("[data-miss]")) return;
    const rk = input.getAttribute("data-track");
    if (rows[rk]) return;
    const k = "near:" + rk;
    const head = heads.filter((x) => before(x, near)).pop();
    const back = head ? head.textContent.split(":")[0] : "its chapter";
    const mark = document.createComment("near list");
    near.parentNode.insertBefore(mark, near);
    const from = document.createElement("p");
    from.className = "rnear-from";
    from.textContent = "From " + back + ": " + label(row);
    near.insertBefore(from, near.firstElementChild ? near.firstElementChild.nextSibling : null);
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "rmove";
    near.appendChild(btn);
    rows[k] = { li: near, near: null, mark, btn, back, from, name: "the list near " + label(row) };
    btn.addEventListener("click", () => {
      if (moved[k]) delete moved[k]; else moved[k] = 1;
      save(); place(k); tidy();
      document.dispatchEvent(new CustomEvent("vfg:route-moved"));
    });
  }));
  const place = (k) => {
    const r = rows[k], out = !!moved[k];
    if (out) { ul.appendChild(r.li); if (r.near) ul.appendChild(r.near); }
    else { r.mark.parentNode.insertBefore(r.li, r.mark.nextSibling); if (r.near) r.li.parentNode.insertBefore(r.near, r.li.nextSibling); }
    r.btn.textContent = out ? "↑ Back to " + r.back : (r.from ? "Later: move this list to free roam ↓" : "Later: move to free roam ↓");
    r.btn.setAttribute("aria-label", (out ? "Move back to " + r.back : "Move to free roam") + ": " + (r.name || r.li.querySelector(".txt").textContent.trim().slice(0, 80)));
    r.li.classList.toggle("is-moved", out);
    if (r.from) r.from.hidden = !out;
  };
  // A box that has given all its rows away is hidden with its heading; the moved group shows only when it has rows.
  const tidy = () => {
    groups.forEach((g) => {
      const empty = !g.querySelector(":scope > ul > li");
      g.hidden = empty;
      const hd = g.previousElementSibling;
      if (hd && hd.classList.contains("route-h")) hd.hidden = empty;
    });
    h.hidden = box.hidden = !ul.children.length;
  };
  Object.keys(rows).forEach(place);
  tidy();
})();

// 100% route: sticky bar with progress per part, "Next up" and "Hide done".
(() => {
  const bar = document.querySelector(".route-bar");
  if (!bar) return;
  const K = "vfg.route.v1";
  const chips = [...bar.querySelectorAll(".route-jump a[href^='#']")];
  const ids = chips.map((c) => c.getAttribute("href").slice(1));
  // Rows can move between parts ("Later"), so the parts are read from the page again before each paint.
  let parts = {};
  const collect = () => {
    parts = {};
    let cur = null;
    document.querySelectorAll("h2[id], input[data-track]:not([data-route-dup])").forEach((n) => {
      if (n.tagName === "H2") cur = ids.includes(n.id) ? (parts[n.id] = []) : null;
      else if (cur) cur.push(n);
    });
  };
  collect();
  // A group (one box of rows) is cleared when every row in it is ticked or its card box is opened;
  // with "Hide done" on, the CSS then hides the box and its heading instead of leaving an empty frame.
  const groups = [...document.querySelectorAll(".pnr.route")];
  const isDone = (b) => b.checked || !!b.closest(".is-boxed");
  const sweep = () => groups.forEach((g) => {
    const rows = [...g.querySelectorAll(":scope > ul > li:not(.rextra)")];
    const cleared = rows.length > 0 && rows.every((li) => {
      const boxes = [...li.querySelectorAll("input[data-track]")];
      return boxes.length > 0 && boxes.every(isDone);
    });
    g.classList.toggle("is-cleared", cleared);
    const h = g.previousElementSibling;
    if (h && h.classList.contains("route-h")) h.classList.toggle("is-cleared", cleared);
  });
  const paint = () => collect() || chips.forEach((c) => {
    const boxes = parts[c.getAttribute("href").slice(1)] || [];
    const done = boxes.filter((b) => b.checked || b.closest(".is-boxed")).length;
    c.querySelector("i").textContent = done + "/" + boxes.length;
    c.classList.toggle("is-full", boxes.length > 0 && done === boxes.length);
  }) || sweep();
  const hide = bar.querySelector("[data-route-hide]");
  const setHide = (on) => {
    document.body.classList.toggle("route-hide-done", on);
    hide.setAttribute("aria-pressed", on ? "true" : "false");
    hide.classList.toggle("is-on", on);
  };
  let on = false;
  try { on = localStorage.getItem(K) === "1"; } catch (e) {}
  setHide(on);
  hide.addEventListener("click", () => {
    on = !on; setHide(on);
    try { localStorage.setItem(K, on ? "1" : "0"); } catch (e) {}
  });
  // "Hide extras" takes away the rows from our own run that the 100% doesn't need (tag "extra"). A display preference.
  const ex = bar.querySelector("[data-route-extras]");
  const setEx = (v) => {
    document.body.classList.toggle("route-hide-extras", v);
    ex.setAttribute("aria-pressed", v ? "true" : "false");
    ex.classList.toggle("is-on", v);
  };
  let exOff = false;
  try { exOff = localStorage.getItem("vfg.extras.v1") === "0"; } catch (e) {}
  setEx(exOff);
  ex.addEventListener("click", () => {
    exOff = !exOff; setEx(exOff);
    try { localStorage.setItem("vfg.extras.v1", exOff ? "0" : "1"); } catch (e) {}
  });
  bar.querySelector("[data-route-next]").addEventListener("click", () => {
    const box = ids.flatMap((id) => parts[id] || []).find((b) => !b.checked && !b.closest(".is-boxed"));
    if (!box) return;
    const closed = box.closest("details:not([open])");
    const row = closed ? closed.closest("li") : box.closest("[data-track-row]");
    row.scrollIntoView({ block: "center", behavior: "smooth" });
    row.classList.add("is-flash");
    setTimeout(() => row.classList.remove("is-flash"), 1600);
  });
  document.addEventListener("change", () => setTimeout(paint, 0));
  document.addEventListener("vfg:route-moved", () => setTimeout(paint, 0));
  window.addEventListener("pageshow", () => setTimeout(paint, 0));
  window.addEventListener("storage", () => setTimeout(paint, 0));
  document.addEventListener("DOMContentLoaded", paint);
  paint();
})();

// Random yellow boxes (cards with data-box): the player says which card the box really held. That card gets ticked
// (its loose copy if there is one), and the box row is shown as opened. Stored per box in vfg.boxes.v1.
(() => {
  const rows = [...document.querySelectorAll("[data-box]")];
  if (!rows.length) return;
  const K = "vfg.boxes.v1";
  const load = () => { try { const v = JSON.parse(localStorage.getItem(K) || "{}"); return v && typeof v === "object" ? v : {}; } catch (e) { return {}; } };
  const save = (v) => { try { localStorage.setItem(K, JSON.stringify(v)); } catch (e) {} };
  let picks = load(), cards = null, loading = null;
  const getCards = () => loading || (loading = fetch("/collectibles/collectible-cards/cards.json")
    .then((r) => r.json()).then((list) => {
      cards = list;
      const dl = document.createElement("datalist");
      dl.id = "vfg-cards";
      list.forEach((c) => { const o = document.createElement("option"); o.value = c.n + (c.set ? " · " + c.set : ""); dl.appendChild(o); });
      document.body.appendChild(dl);
      return list;
    }).catch(() => { loading = null; return []; }));
  const esc = (t) => String(t).replace(/[&<>"]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[ch]));
  const find = (v) => {
    const q = v.trim().toLowerCase();
    if (!q || !cards) return null;
    return cards.find((c) => (c.n + (c.set ? " · " + c.set : "")).toLowerCase() === q) ||
      cards.find((c) => c.n.toLowerCase() === q) || null;
  };
  const paint = (row) => {
    const id = row.getAttribute("data-box"), p = picks[id], ui = row.querySelector(".boxpick");
    const got = ui.querySelector(".boxpick-got");
    row.classList.toggle("is-boxed", !!p);
    ui.querySelector(".boxpick-open").hidden = !!p;
    got.hidden = !p;
    if (p) {
      const what = p.empty ? "The box was empty for you." : "You got <b>" + esc(p.n) + "</b> from this box." +
        (p.id ? "" : ' It isn’t on our checklist yet, so nothing was ticked. <a href="/contact/">Tell us where you found it</a>.');
      got.querySelector("span").innerHTML = what;
    }
  };
  rows.forEach((row) => {
    const id = row.getAttribute("data-box");
    const ui = document.createElement("div");
    ui.className = "boxpick";
    ui.innerHTML =
      '<p class="boxpick-got" hidden><span></span> <button type="button" class="boxpick-link" data-bp="edit">Change</button></p>' +
      '<button type="button" class="boxpick-link boxpick-open" data-bp="open">Got a different card from this box?</button>' +
      '<div class="boxpick-form" hidden>' +
      '<label class="boxpick-lab" for="bp-' + id + '">Which card was in the box?</label>' +
      '<input class="boxpick-in" id="bp-' + id + '" type="text" list="vfg-cards" placeholder="Start typing a card name" autocomplete="off">' +
      '<div class="boxpick-acts"><button type="button" class="fchip is-on" data-bp="save">Save</button>' +
      '<button type="button" class="fchip" data-bp="empty">It was empty</button>' +
      '<button type="button" class="fchip" data-bp="cancel">Cancel</button></div>' +
      '<p class="boxpick-msg" role="status"></p></div>';
    (row.querySelector(".item-body") || row).appendChild(ui);
    paint(row);
    const form = ui.querySelector(".boxpick-form"), input = ui.querySelector(".boxpick-in"), msg = ui.querySelector(".boxpick-msg");
    const close = () => { form.hidden = true; paint(row); };
    const commit = (p) => { picks = load(); picks[id] = p; save(picks); close(); };
    ui.addEventListener("click", (e) => {
      const b = e.target.closest("[data-bp]");
      if (!b) return;
      e.preventDefault();
      const act = b.getAttribute("data-bp");
      if (act === "open" || act === "edit") {
        form.hidden = false; msg.textContent = "";
        ui.querySelector(".boxpick-open").hidden = true; ui.querySelector(".boxpick-got").hidden = true;
        input.value = picks[id] && !picks[id].empty ? picks[id].n : "";
        getCards().then(() => input.focus());
      } else if (act === "cancel") {
        close();
      } else if (act === "empty") {
        commit({ empty: true });
      } else if (act === "save") {
        const v = input.value.trim();
        if (!v) { msg.textContent = "Type the name on the card first."; return; }
        getCards().then(() => {
          const c = find(v);
          if (!c) return commit({ n: v.replace(/ · .*$/, ""), id: "" });
          const key = c.ids.indexOf(id) !== -1 ? id : c.tick;
          if (window.vfgTick) window.vfgTick("col:collectible-cards:" + key);
          commit({ n: c.n, id: key });
        });
      }
    });
    input.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); ui.querySelector('[data-bp="save"]').click(); } });
  });
  window.addEventListener("storage", (e) => { if (e.key === K) { picks = load(); rows.forEach(paint); } });
})();

// /progress/: move ticks and counters to another device with a code (nothing is sent anywhere).
(() => {
  const box = document.querySelector("[data-xfer]");
  if (!box) return;
  const KEYS = ["vfg.progress.v1", "vfg.counts.v1", "vfg.prefs.v1", "vfg.route.v1", "vfg.boxes.v1", "vfg.moved.v1"];
  const out = box.querySelector("[data-xfer-out]"), inp = box.querySelector("[data-xfer-in]");
  const msg = box.querySelector("[data-xfer-msg]"), sum = box.querySelector("[data-xfer-sum]");
  const get = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const obj = (k) => { try { return JSON.parse(get(k) || "{}") || {}; } catch (e) { return {}; } };
  const enc = (s) => btoa(unescape(encodeURIComponent(s)));
  const dec = (s) => decodeURIComponent(escape(atob(s)));
  const say = (t, bad) => { msg.textContent = t; msg.classList.toggle("bad", !!bad); };
  const build = () => {
    const data = { v: 1 };
    KEYS.forEach((k) => { const v = get(k); if (v != null) data[k] = v; });
    out.value = "VFG1." + enc(JSON.stringify(data));
    const ticks = Object.values(obj(KEYS[0])).filter(Boolean).length;
    const counts = Object.values(obj(KEYS[1])).reduce((n, v) => n + (v | 0), 0);
    sum.textContent = ticks + " ticks and " + counts + " counted on this device";
  };
  box.querySelector("[data-xfer-copy]").addEventListener("click", () => {
    out.select();
    (navigator.clipboard ? navigator.clipboard.writeText(out.value) : Promise.reject())
      .then(() => say("Code copied. Paste it on the other device."))
      .catch(() => { try { document.execCommand("copy"); say("Code copied. Paste it on the other device."); } catch (e) { say("Select the code and copy it by hand.", true); } });
  });
  box.querySelector("[data-xfer-load]").addEventListener("click", () => {
    let data;
    try {
      const raw = inp.value.trim();
      if (raw.indexOf("VFG1.") !== 0) throw 0;
      data = JSON.parse(dec(raw.slice(5)));
      if (!data || data.v !== 1) throw 0;
    } catch (e) { return say("That doesn't look like a progress code. Copy the whole code and try again.", true); }
    try {
      // Merge, never remove: a tick on either device stays ticked, counters keep the higher number.
      const ticks = obj(KEYS[0]), theirs = JSON.parse(data[KEYS[0]] || "{}");
      let added = 0;
      Object.keys(theirs).forEach((k) => { if (theirs[k] && !ticks[k]) { ticks[k] = theirs[k]; added++; } });
      localStorage.setItem(KEYS[0], JSON.stringify(ticks));
      const counts = obj(KEYS[1]), tc = JSON.parse(data[KEYS[1]] || "{}");
      Object.keys(tc).forEach((k) => { counts[k] = Math.max(counts[k] | 0, tc[k] | 0); });
      localStorage.setItem(KEYS[1], JSON.stringify(counts));
      // Yellow box picks: keep this device's pick for a box, add the other device's for boxes not set here.
      const picks = obj(KEYS[4]), tp = JSON.parse(data[KEYS[4]] || "{}");
      Object.keys(tp).forEach((k) => { if (!picks[k]) picks[k] = tp[k]; });
      localStorage.setItem(KEYS[4], JSON.stringify(picks));
      // Route rows moved to free roam: keep this device's choices, add the other device's.
      const mv = obj(KEYS[5]), tm = JSON.parse(data[KEYS[5]] || "{}");
      Object.keys(tm).forEach((k) => { if (tm[k]) mv[k] = 1; });
      localStorage.setItem(KEYS[5], JSON.stringify(mv));
      inp.value = "";
      build();
      say("Done. " + added + " new tick" + (added === 1 ? "" : "s") + " added to this device.");
    } catch (e) { say("This browser wouldn't save the progress (private mode or storage is full).", true); }
  });
  build();
})();

// /progress/ "Start over" (Jan 2, reader request): clears ticks, counters, moved route rows and box picks in
// this browser (and the account, through the sync block above). Preferences (vfg.prefs.v1, vfg.route.v1) stay.
// The cleared values go to vfg.reset.v1 first (not progress, in no KEYS list), so "Bring it back" can undo it.
(() => {
  const box = document.querySelector("[data-startover]");
  if (!box) return;
  const CLEAR = ["vfg.progress.v1", "vfg.counts.v1", "vfg.boxes.v1", "vfg.moved.v1"], BK = "vfg.reset.v1";
  const word = box.querySelector("[data-startover-word]"), go = box.querySelector("[data-startover-go]");
  const wrap = box.querySelector("[data-startover-undo-wrap]"), when = box.querySelector("[data-startover-when]");
  const msg = box.querySelector("[data-startover-msg]");
  const say = (t, bad) => { msg.textContent = t; msg.classList.toggle("bad", !!bad); };
  const backup = () => { try { const b = JSON.parse(localStorage.getItem(BK) || "null"); return b && b.data ? b : null; } catch (e) { return null; } };
  const show = () => {
    const b = backup();
    wrap.hidden = !b;
    if (b) when.textContent = "Cleared " + new Date(b.at).toLocaleString();
  };
  word.addEventListener("input", () => { go.disabled = word.value.trim().toUpperCase() !== "RESET"; });
  go.addEventListener("click", () => {
    if (word.value.trim().toUpperCase() !== "RESET") return;
    try {
      const data = {};
      CLEAR.forEach((k) => { const v = localStorage.getItem(k); if (v != null) data[k] = v; });
      if (!Object.keys(data).length) return say("There was nothing to clear in this browser.");
      localStorage.setItem(BK, JSON.stringify({ at: Date.now(), data }));
      CLEAR.forEach((k) => localStorage.removeItem(k));
      word.value = ""; go.disabled = true;
      say("Done. Every checklist starts empty now.");
      show();
    } catch (e) { say("This browser wouldn't save the change (private mode or storage is full).", true); }
  });
  box.querySelector("[data-startover-undo]").addEventListener("click", () => {
    const b = backup();
    if (!b) return show();
    try {
      // Put back what was cleared, keeping anything ticked since (a tick stays ticked, counters keep the higher number).
      const o = (s) => { try { const v = JSON.parse(s || "{}"); return v && typeof v === "object" ? v : {}; } catch (e) { return {}; } };
      CLEAR.forEach((k) => {
        if (b.data[k] == null) return;
        const now = o(localStorage.getItem(k)), old = o(b.data[k]);
        Object.keys(old).forEach((x) => {
          if (k === "vfg.counts.v1") now[x] = Math.max(now[x] | 0, old[x] | 0);
          else if (!now[x]) now[x] = old[x];
        });
        localStorage.setItem(k, JSON.stringify(now));
      });
      localStorage.removeItem(BK);
      say("Your progress is back.");
      show();
    } catch (e) { say("This browser wouldn't save the change (private mode or storage is full).", true); }
  });
  show();
})();

// Progress saved on www.vifieldguide.com before www began redirecting here (Nov 29): fetch it once
// from the /carry/ bridge on www and merge it in. Same site, so the browser shares www's storage with the iframe.
(() => {
  if (location.hostname !== "vifieldguide.com") return;
  const DONE = "vfg.carried.v1", WWW = "https://www.vifieldguide.com";
  try { if (localStorage.getItem(DONE)) return; } catch (e) { return; }
  const frame = document.createElement("iframe");
  frame.src = WWW + "/carry/";
  frame.hidden = true; frame.tabIndex = -1; frame.title = "";
  frame.setAttribute("aria-hidden", "true");
  const json = (s) => { try { const v = JSON.parse(s || "{}"); return v && typeof v === "object" ? v : {}; } catch (e) { return {}; } };
  const stop = () => { window.removeEventListener("message", got); frame.remove(); };
  const got = (e) => {
    if (e.origin !== WWW || !e.data || e.data.vfgCarry !== 1) return;
    stop();
    const d = e.data.data;
    if (!d) return; // www storage unreadable this time; try again on the next visit
    let added = 0;
    try {
      const ticks = json(localStorage.getItem("vfg.progress.v1")), old = json(d["vfg.progress.v1"]);
      Object.keys(old).forEach((k) => { if (old[k] && !ticks[k]) { ticks[k] = old[k]; added++; } });
      const counts = json(localStorage.getItem("vfg.counts.v1")), oc = json(d["vfg.counts.v1"]);
      Object.keys(oc).forEach((k) => { if ((oc[k] | 0) > (counts[k] | 0)) { counts[k] = oc[k] | 0; added++; } });
      const prefs = json(localStorage.getItem("vfg.prefs.v1")), op = json(d["vfg.prefs.v1"]);
      Object.keys(op).forEach((k) => { if (!(k in prefs)) prefs[k] = op[k]; });
      if (added) {
        localStorage.setItem("vfg.progress.v1", JSON.stringify(ticks));
        localStorage.setItem("vfg.counts.v1", JSON.stringify(counts));
      }
      localStorage.setItem("vfg.prefs.v1", JSON.stringify(prefs));
      if (d["vfg.route.v1"] != null && localStorage.getItem("vfg.route.v1") == null) localStorage.setItem("vfg.route.v1", d["vfg.route.v1"]);
      if (d["vfg.boxes.v1"] != null && localStorage.getItem("vfg.boxes.v1") == null) localStorage.setItem("vfg.boxes.v1", d["vfg.boxes.v1"]);
      if (d["vfg.moved.v1"] != null && localStorage.getItem("vfg.moved.v1") == null) localStorage.setItem("vfg.moved.v1", d["vfg.moved.v1"]);
      localStorage.setItem(DONE, String(Date.now()));
    } catch (e) { return; }
    if (added) location.reload();
  };
  window.addEventListener("message", got);
  const go = () => { document.body.appendChild(frame); setTimeout(stop, 15000); };
  if (document.body) go(); else document.addEventListener("DOMContentLoaded", go);
})();

/* ----- Visitor comments (partials/comments.njk, backend functions/api/comments/) -----
   The list is fetched when the section comes near the screen. Nothing shows until /api/comments
   answers. A new comment is held for approval, so the form only confirms that it was sent.
   The name is remembered in this browser (vfg.cname); it is not progress, so it is not in /progress/. */
(() => {
  const box = document.querySelector("[data-comments]");
  if (!box || !window.fetch) return;
  const page = box.dataset.page || location.pathname;
  const API = "/api/comments";
  const list = box.querySelector("[data-cmt-list]");
  const count = box.querySelector("[data-cmt-n]");
  const empty = box.querySelector("[data-cmt-empty]");
  const form = box.querySelector("[data-cmt-form]");
  const status = box.querySelector("[data-cmt-status]");
  const btn = form.querySelector('button[type="submit"]');
  let shownAt = 0, busy = false;

  const day = (ts) => {
    try { return new Date(ts).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" }); } catch (e) { return ""; }
  };
  const draw = (items) => {
    list.textContent = "";
    items.forEach((c) => {
      const li = document.createElement("li"); li.className = "cmt"; li.id = "comment-" + c.id;
      const meta = document.createElement("p"); meta.className = "cmt-meta";
      const who = document.createElement("b"); who.textContent = c.name;
      const t = document.createElement("time"); t.dateTime = new Date(c.ts).toISOString(); t.textContent = day(c.ts);
      meta.append(who, t);
      const text = document.createElement("p"); text.className = "cmt-text"; text.textContent = c.body;
      li.append(meta, text);
      if (c.reply) {
        // Hauk's answer, set on the moderation page (/api/comments/admin).
        const rep = document.createElement("div"); rep.className = "cmt-reply";
        const rm = document.createElement("p"); rm.className = "cmt-meta";
        const rb = document.createElement("b"); rb.textContent = "The VI Field Guide";
        const tag = document.createElement("span"); tag.className = "cmt-tag"; tag.textContent = "Site reply";
        const rt = document.createElement("time"); rt.dateTime = new Date(c.replyTs || c.ts).toISOString(); rt.textContent = day(c.replyTs || c.ts);
        rm.append(rb, tag, rt);
        const rx = document.createElement("p"); rx.className = "cmt-text"; rx.textContent = c.reply;
        rep.append(rm, rx); li.append(rep);
      }
      list.append(li);
    });
    count.textContent = items.length ? String(items.length) : "";
    empty.hidden = items.length > 0;
  };
  const say = (msg, ok) => { status.textContent = msg; status.classList.toggle("is-ok", !!ok); };

  const load = () =>
    fetch(API + "?page=" + encodeURIComponent(page))
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d) => {
        draw(Array.isArray(d.items) ? d.items : []);
        try { form.elements.name.value = localStorage.getItem("vfg.cname") || ""; } catch (e) {}
        box.hidden = false; shownAt = Date.now();
        if (location.hash === "#comments" || /^#comment-\d+$/.test(location.hash)) {
          const el = document.getElementById(location.hash.slice(1)); if (el) el.scrollIntoView();
        }
      })
      .catch(() => {});

  // The section is hidden (no size) until loaded, so watch the element just before it.
  const mark = box.previousElementSibling;
  if (location.hash.indexOf("#comment") === 0 || !("IntersectionObserver" in window) || !mark) load();
  else {
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { io.disconnect(); load(); } }, { rootMargin: "900px 0px" });
    io.observe(mark);
  }

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    if (busy) return;
    const body = form.elements.body.value.trim();
    const name = form.elements.name.value.trim();
    if (body.length < 2) { say("Write a comment first."); form.elements.body.focus(); return; }
    let cid = ""; try { cid = localStorage.getItem("vfg.cid") || ""; } catch (err) {}
    busy = true; btn.disabled = true; say("Sending…");
    fetch(API, {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ page, cid, name, body, website: form.elements.website.value, t: Date.now() - shownAt }),
    })
      .then((r) => r.json().catch(() => ({})).then((d) => ({ r, d })))
      .then(({ r, d }) => {
        if (r.ok && d.ok) {
          try { if (name) localStorage.setItem("vfg.cname", name); else localStorage.removeItem("vfg.cname"); } catch (err) {}
          form.elements.body.value = "";
          say("Thanks! Your comment is waiting for approval and will show up here soon.", true);
        } else if (r.status === 429) say("That's the limit for today. Come back tomorrow.");
        else say("That didn't go through. Try again in a moment.");
      })
      .catch(() => say("That didn't go through. Check your connection and try again."))
      .then(() => { busy = false; btn.disabled = false; });
  });
})();

/* "This page has been updated" notice. Every build writes its id to <html data-build> and /version.json.
   A tab that stays open checks /version.json when it comes back into view and every 10 minutes while visible;
   if a newer build is live, a small bar offers a reload. Dismissing hides it for that build in this tab.
   Ticks and preferences live in localStorage, so reloading never loses progress. */
(function () {
  "use strict";
  var mine = document.documentElement.getAttribute("data-build");
  if (!mine || !window.fetch) return;
  var last = Date.now(), shown = false, bar = null;
  function dismissed(b) { try { return sessionStorage.getItem("vfg.update.dismissed") === b; } catch (e) { return false; } }
  function show(b) {
    if (shown || dismissed(b)) return;
    shown = true;
    bar = document.createElement("div");
    bar.className = "update-bar";
    bar.setAttribute("role", "status");
    bar.innerHTML = '<span>This guide has been updated since you opened the page.</span>' +
      '<button type="button" class="update-go">Refresh</button>' +
      '<button type="button" class="update-x" aria-label="Dismiss">&times;</button>';
    bar.querySelector(".update-go").addEventListener("click", function () { location.reload(); });
    bar.querySelector(".update-x").addEventListener("click", function () {
      try { sessionStorage.setItem("vfg.update.dismissed", b); } catch (e) {}
      bar.remove();
    });
    document.body.appendChild(bar);
  }
  function check() {
    if (shown || document.visibilityState === "hidden") return;
    last = Date.now();
    fetch("/version.json?t=" + last, { cache: "no-store" })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) { if (d && d.build && d.build !== mine) show(d.build); })
      .catch(function () {});
  }
  document.addEventListener("visibilitychange", function () {
    if (document.visibilityState === "visible" && Date.now() - last > 60000) check();
  });
  setInterval(check, 10 * 60 * 1000);
})();

/* top line about using progress on another device: the × hides it in this browser */
(function () {
  var x = document.querySelector("[data-tipbar-x]");
  if (!x) return;
  x.addEventListener("click", function () {
    document.documentElement.classList.add("tipbar-off");
    try { localStorage.setItem("vfg.tipbar.v2", "1"); } catch (e) {}
  });
})();

/* challenges: show or hide the "How" lines (a display preference, kept in this browser) */
(function () {
  var b = document.querySelector("[data-howtoggle]");
  var list = document.querySelector(".chal-list");
  if (!b || !list) return;
  function set(hide) {
    list.classList.toggle("hide-how", hide);
    b.setAttribute("aria-pressed", hide ? "false" : "true");
    b.textContent = hide ? "Show the tips" : "Hide the tips";
  }
  var hide = false;
  try { hide = localStorage.getItem("vfg.chalhow.v1") === "0"; } catch (e) {}
  set(hide);
  b.addEventListener("click", function (e) {
    e.preventDefault();
    hide = !list.classList.contains("hide-how");
    set(hide);
    try { localStorage.setItem("vfg.chalhow.v1", hide ? "0" : "1"); } catch (e2) {}
  });
})();

/* Back button for home-screen use (Dec 15, after a reader asked for it). Shown only when the
   site runs standalone (no browser bar) and not on the home page. Goes back in history when
   the last page was on this site, otherwise to the home page. */
(function () {
  var btn = document.querySelector("[data-nav-back]");
  if (!btn) return;
  var standalone = false;
  try { standalone = window.matchMedia("(display-mode: standalone)").matches || window.matchMedia("(display-mode: fullscreen)").matches || window.navigator.standalone === true; } catch (e) {}
  if (!standalone || location.pathname === "/") return;
  btn.hidden = false;
  document.documentElement.classList.add("is-app");
  btn.addEventListener("click", function () {
    var same = false;
    try { same = document.referrer && new URL(document.referrer).origin === location.origin; } catch (e) {}
    if (same && history.length > 1) history.back(); else location.href = "/";
  });
})();

/* ----- vehicle stats table: sort by a stat (/vehicles/stats/) ----- */
(function () {
  var table = document.querySelector("[data-vs-table]");
  if (!table) return;
  var body = table.tBodies[0];
  var btns = Array.prototype.slice.call(document.querySelectorAll("[data-vsort]"));
  function sortBy(k) {
    var rows = Array.prototype.slice.call(body.rows);
    rows.sort(function (x, y) {
      var a = parseFloat(x.getAttribute("data-" + k)), b = parseFloat(y.getAttribute("data-" + k));
      if (b !== a) return b - a;
      return parseFloat(y.getAttribute("data-s")) - parseFloat(x.getAttribute("data-s"));
    });
    rows.forEach(function (r) { body.appendChild(r); });
    btns.forEach(function (b) { var on = b.getAttribute("data-vsort") === k; b.classList.toggle("is-on", on); b.setAttribute("aria-pressed", on ? "true" : "false"); });
    table.setAttribute("data-sorted", k);
  }
  btns.forEach(function (b) { b.addEventListener("click", function () { sortBy(b.getAttribute("data-vsort")); }); });
})();

/* ----- vehicle class pages: sort the cards by a stat, or back to the game's Progress order (Dec 31) ----- */
(function () {
  var grid = document.querySelector("[data-vgrid]");
  if (!grid) return;
  var cards = Array.prototype.slice.call(grid.children);
  var btns = Array.prototype.slice.call(document.querySelectorAll("[data-vgsort]"));
  var val = function (c, k) { var n = parseFloat(c.getAttribute("data-" + k)); return isNaN(n) ? -1 : n; };
  btns.forEach(function (b) {
    b.addEventListener("click", function () {
      var k = b.getAttribute("data-vgsort");
      var list = k ? cards.slice().sort(function (x, y) { return val(y, k) - val(x, k); }) : cards;
      list.forEach(function (c) { grid.appendChild(c); });
      grid.setAttribute("data-sorted", k);
      btns.forEach(function (o) { o.classList.toggle("is-on", o === b); o.setAttribute("aria-pressed", String(o === b)); });
    });
  });
})();

/* ----- Installable + offline (Dec 19). Registers /sw.js (see src/sw.njk) and runs /app/:
   the install button, and "Save the guide", which copies every page (and, if asked, every picture)
   into the same caches the service worker reads. vfg.offline.v1 = {build, at, pages, img} is a
   note about the saved copy in this browser: a preference, not progress, never synced. ----- */
(function () {
  "use strict";
  var canSW = "serviceWorker" in navigator && window.top === window &&
    (location.protocol === "https:" || location.hostname === "localhost" || location.hostname === "127.0.0.1");
  if (canSW) {
    window.addEventListener("load", function () { navigator.serviceWorker.register("/sw.js").catch(function () {}); });
  }

  var deferred = null;
  window.addEventListener("beforeinstallprompt", function (e) {
    e.preventDefault();
    deferred = e;
    var w = document.querySelector("[data-app-prompt]");
    if (w) w.hidden = false;
  });

  var box = document.querySelector("[data-app]");
  if (!box) return;
  var $ = function (s) { return box.querySelector(s); };

  /* install */
  var standalone = false;
  try { standalone = window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true; } catch (e) {}
  var ua = navigator.userAgent || "";
  var os = /iPad|iPhone|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1) ? "ios" : /Android/.test(ua) ? "android" : "desktop";
  Array.prototype.forEach.call(box.querySelectorAll("[data-app-os]"), function (li) {
    if (li.getAttribute("data-app-os") === os) li.classList.add("is-me");
  });
  if (standalone) {
    $("[data-app-installed]").hidden = false;
    $(".app-how").hidden = true;
  }
  $("[data-app-install]").addEventListener("click", function () {
    if (!deferred) return;
    deferred.prompt();
    deferred.userChoice.then(function () { deferred = null; $("[data-app-prompt]").hidden = true; });
  });
  window.addEventListener("appinstalled", function () {
    $("[data-app-prompt]").hidden = true;
    $("[data-app-installed]").hidden = false;
  });

  /* offline copy */
  var PAGES = "vfg-pages-v1", STATIC = "vfg-static-v1", IMG = "vfg-img-v1", KEY = "vfg.offline.v1";
  var bPages = $("[data-off-pages]"), bImg = $("[data-off-img]"), bar = $("[data-off-bar]"), msg = $("[data-off-msg]"),
    state = $("[data-off-state]"), clearWrap = $("[data-off-clear-wrap]");
  if (!canSW || !window.caches) {
    bPages.disabled = bImg.disabled = true;
    $("[data-off-none]").hidden = false;
    return;
  }
  var mine = document.documentElement.getAttribute("data-build");
  function saved() { try { return JSON.parse(localStorage.getItem(KEY) || "null"); } catch (e) { return null; } }
  function paint() {
    var s = saved();
    clearWrap.hidden = !s;
    if (!s) { state.textContent = "Nothing saved on this device yet."; return; }
    var d = new Date(s.at).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
    var t = "Saved on this device: " + s.pages + " pages" + (s.img ? " and " + s.img + " pictures" : "") + ", " + d + ".";
    if (s.build !== mine) t += " The guide has been updated since then. Save again to get the new pages.";
    state.textContent = t;
    bPages.textContent = s.build !== mine ? "Update the saved guide" : "Save the guide again";
  }
  function say(t, bad) { msg.textContent = t; msg.classList.toggle("bad", !!bad); }
  function progress(done, total) {
    bar.hidden = false;
    bar.firstElementChild.style.width = Math.round(done / total * 100) + "%";
  }
  /* fetch a list into one cache, six at a time; returns how many were stored */
  function fill(name, urls, keyOf, onStep) {
    return caches.open(name).then(function (cache) {
      var i = 0, okN = 0, done = 0;
      function next() {
        if (i >= urls.length) return Promise.resolve();
        var u = urls[i++];
        return fetch(u, { cache: "no-cache" }).then(function (r) {
          if (r.ok && !r.redirected) { okN++; return cache.put(keyOf(u), r); }
        }).catch(function () {}).then(function () { onStep(++done); return next(); });
      }
      var lanes = [];
      for (var k = 0; k < 6; k++) lanes.push(next());
      return Promise.all(lanes).then(function () { return okN; });
    });
  }
  var busy = false;
  function run(withImg) {
    if (busy) return;
    if (!navigator.onLine) { say("You're offline. Connect and try again.", true); return; }
    busy = true; bPages.disabled = bImg.disabled = true;
    say("Getting the list of pages…");
    try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) {}
    var list, pics = [], nPages = 0, nImg = 0;
    fetch("/offline.json", { cache: "no-store" }).then(function (r) { if (!r.ok) throw 0; return r.json(); })
      .then(function (d) {
        list = d;
        if (!withImg) return;
        return fetch("/offline-img.json", { cache: "no-store" }).then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (a) { pics = a; });
      })
      .then(function () {
        var total = list.pages.length + list.extra.length + pics.length, base = 0;
        say("Saving pages…");
        return fill(PAGES, list.pages, function (u) { return u; }, function (n) { progress(n, total); })
          .then(function (n) { nPages = n; base = list.pages.length;
            return fill(STATIC, list.extra, function (u) { return u; }, function (n2) { progress(base + n2, total); }); })
          .then(function () { base += list.extra.length;
            if (!pics.length) return 0;
            say("Saving pictures… keep this page open.");
            return fill(IMG, pics, function (u) { return u; }, function (n3) { progress(base + n3, total); }); })
          .then(function (n) { nImg = n; });
      })
      .then(function () {
        if (nPages < list.pages.length * 0.9) throw 0;
        var prev = saved();
        try { localStorage.setItem(KEY, JSON.stringify({ build: list.build, at: Date.now(), pages: nPages, img: nImg || (prev && prev.img) || 0 })); } catch (e) {}
        say(withImg ? "Done. The whole guide, pictures included, now works without a connection." : "Done. Every page now works without a connection.");
      })
      .catch(function () { say("That didn't finish. Check your connection, and that the device has free space, then try again.", true); })
      .then(function () { busy = false; bPages.disabled = bImg.disabled = false; bar.hidden = true; paint(); });
  }
  bPages.addEventListener("click", function () { run(false); });
  bImg.addEventListener("click", function () { run(true); });
  $("[data-off-clear]").addEventListener("click", function () {
    Promise.all([caches.delete(PAGES), caches.delete(IMG)]).then(function () {
      try { localStorage.removeItem(KEY); } catch (e) {}
      say("The saved copy is removed. Your ticks are untouched.");
      bPages.textContent = bPages.textContent.replace(/^(Update the saved guide|Save the guide again)$/, "Save the guide");
      paint();
    });
  });
  paint();
})();

/* Tenebrae Lux: bunker phone code calculator (/guides/tenebrae-lux/#calculator, Dec 20).
   Each date gets the same list of changes; the option's value is its digit. Nothing is stored. */
(function () {
  var box = document.querySelector("[data-tl-calc]");
  if (!box) return;
  var num = function (a, b, label) { var r = []; for (var i = a; i <= b; i++) r.push([label(i), i]); return r; };
  var morse = function (i) { return i === 0 ? "5 long" : i === 5 ? "5 short" : i < 5 ? i + " short, " + (5 - i) + " long" : (i - 5) + " long, " + (10 - i) + " short"; };
  var groups = [
    ["Photo", [["A fourth figure", 4]]],
    ["Phone", num(1, 9, function (i) { return i + (i === 1 ? " ring" : " rings"); })],
    ["Painting", [["Shows VIII", 8], ["Shows XIII", 4]]],
    ["Record price", [["50 cents", 5], ["85 cents", 4]]],
    ["Music", [["Plays too slowly", 6]]],
    ["Protocol", [["Shows 42", 6]]],
    ["Tape", [["Says 1927", 7], ["Says the 15th", 5], ["Says the 20th", 2], ["Says the 27th", 9]]],
    ["Lamp", num(0, 9, morse)],
    ["Clock", num(1, 12, function (i) { return i + " o'clock"; }).map(function (o) { return [o[0], o[1] === 12 ? 0 : [9, 6, 3][o[1] % 3]]; })],
    ["Greek letter", [["Alpha", 1], ["Beta", 2], ["Gamma", 3], ["Delta", 4], ["Epsilon", 5]]]
  ];
  var sels = [].slice.call(box.querySelectorAll("[data-tl-date]")), out = box.querySelector("[data-tl-code]");
  sels.forEach(function (s) {
    groups.forEach(function (g) {
      var og = document.createElement("optgroup"); og.label = g[0];
      g[1].forEach(function (o) {
        var op = document.createElement("option");
        op.value = o[1]; op.textContent = g[0] + ": " + o[0].charAt(0).toLowerCase() + o[0].slice(1);
        og.appendChild(op);
      });
      s.appendChild(og);
    });
    s.addEventListener("change", paint);
  });
  function paint() {
    var d = sels.map(function (s) { var v = s.value === "" ? "–" : s.value; s.parentNode.querySelector("output").textContent = v; return v; });
    out.textContent = d.join(" ") + " #";
    box.classList.toggle("is-full", d.indexOf("–") < 0);
  }
  box.querySelector("[data-tl-clear]").addEventListener("click", function () { sels.forEach(function (s) { s.value = ""; }); paint(); });
  paint(); /* a browser may restore earlier picks on reload */
})();
