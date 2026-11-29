/* The VI Field Guide: interactive pin map on /map/ (Leaflet, loaded on that page only).
   Base image: tiles cut by scripts/map-tiles.py (src/assets/img/map/). Pins: /map/pins.json,
   built from src/_data/mapPins.json. Ticks are the same keys as every checklist (vfg.progress.v1).
   /map/?edit=1 turns on the pin editor; /map/#pin=<key> opens one pin. */
(function () {
  "use strict";
  var root = document.querySelector("[data-map]");
  if (!root || !window.L) return;

  var base = JSON.parse(root.getAttribute("data-map"));
  var EDIT = /[?&]edit=1/.test(location.search);
  var KEY = "vfg.progress.v1", VIEW = "vfg.map.v1", DRAFT = "vfg.mapdraft.v1";
  var $ = function (sel) { return root.querySelector(sel); };
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  function load(key) { try { var v = JSON.parse(localStorage.getItem(key) || "{}"); return v && typeof v === "object" ? v : {}; } catch (e) { return {}; } }
  function save(key, v) { try { localStorage.setItem(key, JSON.stringify(v)); } catch (e) {} }

  var view = load(VIEW);            // { off: {catId: 1}, hideFound: bool }
  view.off = view.off || {};
  var draft = EDIT ? load(DRAFT) : {}; // { pins: {key: [x,y] | null}, places: [{id, cat, name, text}] }
  draft.pins = draft.pins || {}; draft.places = draft.places || [];

  /* ----- the map ----- */
  var Z = base.maxZoom;
  if (base.bg) { $(".lmap-canvas").style.background = base.bg; $(".lmap-stage").style.background = base.bg; }
  var map = L.map($(".lmap-canvas"), {
    crs: L.CRS.Simple, attributionControl: false, zoomSnap: 1, zoomDelta: 1, wheelPxPerZoomLevel: 90, // whole zoom levels only: in-between levels show seams between tiles
    maxZoom: Z + 2, renderer: L.canvas({ tolerance: 10, padding: 0.4 }), maxBoundsViscosity: 0.85,
  });
  var at = function (xy) { return map.unproject([xy[0] / 100 * base.w, xy[1] / 100 * base.h], Z); };
  var toXY = function (ll) { var p = map.project(ll, Z); return [+(p.x / base.w * 100).toFixed(3), +(p.y / base.h * 100).toFixed(3)]; };
  var bounds = L.latLngBounds(map.unproject([0, base.h], Z), map.unproject([base.w, 0], Z));
  L.tileLayer(base.path + "{z}/{x}/{y}.webp?v=" + base.v, {
    tileSize: base.tile, minNativeZoom: 0, maxNativeZoom: Z, bounds: bounds, noWrap: true, keepBuffer: 3,
  }).addTo(map);
  // Open at the largest whole zoom level where the land (about 60% of the image's width) still fits.
  var z0 = 0;
  while (z0 < Z && base.w / Math.pow(2, Z - z0 - 1) * 0.6 <= map.getSize().x) z0++;
  map.setView(at([50, 50]), z0);
  map.setMinZoom(0);
  map.setMaxBounds(bounds.pad(0.25));

  var cats = {}, items = [], byKey = {}, markers = {}, current = null, placing = null;
  var card = $(".lmap-card"), bar = $(".lmap-chips"), count = $(".lmap-count");

  function xyOf(it) { return Object.prototype.hasOwnProperty.call(draft.pins, it.k) ? draft.pins[it.k] : it.xy; }
  function style(it, done) {
    var sel = current === it.k;
    return { radius: sel ? 11 : 7.5, color: sel ? "#fff" : "#0b0711", weight: sel ? 3 : 2,
      fillColor: cats[it.c].col, fillOpacity: done && !sel ? 0.28 : 1, opacity: done && !sel ? 0.55 : 1 };
  }

  function paint() {
    var state = load(KEY), shown = 0, found = 0;
    items.forEach(function (it) {
      var xy = xyOf(it), m = markers[it.k], done = !!state[it.k];
      var on = !!xy && !view.off[it.c] && !(view.hideFound && done && current !== it.k);
      if (xy && !view.off[it.c]) { shown++; if (done) found++; }
      if (!on) { if (m) { map.removeLayer(m); delete markers[it.k]; } return; }
      if (!m) {
        m = markers[it.k] = L.circleMarker(at(xy), style(it, done)).addTo(map);
        m.on("click", function (e) {
          L.DomEvent.stopPropagation(e);
          if (EDIT && placing) place(placing, toXY(e.latlng)); else open(it.k, false);
        });
        m.bindTooltip(it.n, { direction: "top", offset: [0, -8], className: "lmap-tip" });
      } else {
        m.setLatLng(at(xy)); m.setStyle(style(it, done));
      }
      if (current === it.k) m.bringToFront();
    });
    count.textContent = shown ? found + " of " + shown + " found" : root.classList.contains("is-empty") ? "" : "No pins in view";
    all(".lmap-chip").forEach(function (b) { b.setAttribute("aria-pressed", view.off[b.getAttribute("data-cat")] ? "false" : "true"); });
    var hf = $("[data-hide-found]"); if (hf) hf.setAttribute("aria-pressed", view.hideFound ? "true" : "false");
  }
  function all(sel) { return Array.prototype.slice.call(root.querySelectorAll(sel)); }

  /* ----- filter chips ----- */
  function chips() {
    var n = {};
    items.forEach(function (it) { if (xyOf(it)) n[it.c] = (n[it.c] || 0) + 1; });
    bar.innerHTML = Object.keys(cats).filter(function (id) { return n[id]; }).map(function (id) {
      return '<button type="button" class="lmap-chip" data-cat="' + esc(id) + '" aria-pressed="true"><i style="background:' + cats[id].col + '"></i>' + esc(cats[id].n) + " <small>" + n[id] + "</small></button>";
    }).join("");
    root.classList.toggle("is-empty", !Object.keys(n).length);
  }
  root.addEventListener("click", function (e) {
    var b = e.target.closest("button"); if (!b) return;
    if (b.classList.contains("lmap-chip")) { var id = b.getAttribute("data-cat"); if (view.off[id]) delete view.off[id]; else view.off[id] = 1; }
    else if (b.hasAttribute("data-hide-found")) view.hideFound = !view.hideFound;
    else if (b.hasAttribute("data-cats-all")) view.off = {};
    else if (b.hasAttribute("data-cats-none")) Object.keys(cats).forEach(function (id) { view.off[id] = 1; });
    else if (b.hasAttribute("data-card-close")) { close(); return; }
    else return;
    save(VIEW, view); paint();
  });

  /* ----- the detail card ----- */
  function open(key, fly) {
    var it = byKey[key]; if (!it) return;
    var prev = current; current = key;
    if (view.off[it.c]) { delete view.off[it.c]; save(VIEW, view); }
    var done = !!load(KEY)[key], xy = xyOf(it), h = "";
    h += '<button type="button" class="lmap-x" data-card-close aria-label="Close">✕</button>';
    h += '<p class="lmap-kind"><i style="background:' + cats[it.c].col + '"></i>' + esc(cats[it.c].n) + "</p>";
    h += "<h3>" + esc(it.n) + "</h3>";
    if (it.a) h += '<p class="lmap-area">' + esc(it.a) + "</p>";
    if (it.m) h += '<p class="lmap-tags"><span class="miss">Missable · ' + esc(it.m) + "</span></p>";
    if (it.b) h += '<p class="lmap-tags"><span class="boxtag">Random box</span></p>';
    if (it.w) h += '<p class="lmap-where">' + it.w + "</p>";
    if (it.s) h += '<div class="shots">' + it.s.map(function (s) {
      return '<figure><img src="' + esc(s[0]) + '" alt="' + esc(it.n + ": " + s[1].toLowerCase()) + '" loading="lazy" decoding="async" width="640" height="360" data-zoom="map-shot" data-credit="Image: captured in-game"><figcaption>' + esc(s[1]) + "</figcaption></figure>";
    }).join("") + "</div>";
    if (!it.nt) h += '<label class="lmap-found" data-track-row><input class="cb" type="checkbox" data-track="' + esc(key) + '"' + (done ? " checked" : "") + "> <span>Found it</span></label>";
    if (it.u) h += '<a class="more" href="' + esc(it.u) + '">Open in the checklist →</a>';
    if (EDIT) h += '<p class="lmap-edit-row"><button type="button" class="reset" data-move>' + (xy ? "Move this pin" : "Place this pin") + "</button>" + (xy ? ' <button type="button" class="reset" data-unpin>Remove pin</button>' : "") + (xy ? " <code>" + xy.join(", ") + "</code>" : "") + "</p>";
    card.innerHTML = h; card.hidden = false;
    root.classList.add("has-card");
    if (!EDIT) history.replaceState(null, "", "#pin=" + key);
    paint();
    if (prev && markers[prev] && byKey[prev]) markers[prev].setStyle(style(byKey[prev], !!load(KEY)[prev]));
    if (fly && xy) {
      // Keep the pin clear of the card: beside it on wide screens, above it on phones.
      var z = Math.max(map.getZoom(), Z - 1), size = map.getSize(), narrow = size.x < 620;
      var pt = map.project(at(xy), z).add(narrow ? [0, size.y * 0.27] : [Math.min(190, size.x * 0.18), 0]);
      map.flyTo(map.unproject(pt, z), z, { duration: 0.6 });
    }
  }
  function close() {
    current = null; card.hidden = true; card.innerHTML = ""; root.classList.remove("has-card");
    if (/^#pin=/.test(location.hash)) history.replaceState(null, "", location.pathname + location.search);
    paint();
  }
  map.on("click", function (e) {
    if (EDIT && placing) {
      var xy = toXY(e.latlng);
      if (xy[0] >= 0 && xy[0] <= 100 && xy[1] >= 0 && xy[1] <= 100) place(placing, xy); // clicks off the map image are ignored
      return;
    }
    if (current) close();
  });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && current && !document.querySelector(".lb.open")) close(); });
  // Ticks made anywhere (the card's own box included) are saved by site.js; repaint after it has.
  document.addEventListener("change", function (e) { if (e.target.matches && e.target.matches("input[data-track]")) setTimeout(paint, 0); });
  window.addEventListener("storage", function (e) { if (e.key === KEY) paint(); });
  function fromHash() {
    var m = location.hash.match(/^#pin=(.+)$/);
    if (!m) return;
    var key = decodeURIComponent(m[1]);
    if (byKey[key] && xyOf(byKey[key])) { open(key, true); root.scrollIntoView({ block: "start" }); }
  }
  window.addEventListener("hashchange", fromHash);

  /* ----- pin editor (/map/?edit=1) ----- */
  var ed = $(".lmap-editor");
  function place(key, xy) {
    draft.pins[key] = xy; save(DRAFT, draft);
    placing = null; root.classList.remove("is-placing");
    chips(); open(key, false); edList();
  }
  function edList() {
    if (!EDIT) return;
    var q = (ed.querySelector("[data-ed-q]").value || "").trim().toLowerCase();
    var todo = ed.querySelector("[data-ed-todo]").checked;
    var rows = items.filter(function (it) {
      if (todo && xyOf(it)) return false;
      return !q || (it.n + " " + (it.a || "") + " " + cats[it.c].n).toLowerCase().indexOf(q) !== -1;
    });
    ed.querySelector("[data-ed-list]").innerHTML = rows.slice(0, 300).map(function (it) {
      return '<li><button type="button" data-ed-pick="' + esc(it.k) + '"' + (placing === it.k ? ' class="is-on"' : "") + '><i style="background:' + cats[it.c].col + '"></i><b>' + esc(it.n) + "</b><small>" + esc(cats[it.c].n + (it.a ? " · " + it.a : "")) + (xyOf(it) ? " · pinned" : "") + "</small></button></li>";
    }).join("") + (rows.length > 300 ? "<li><small>" + (rows.length - 300) + " more: type to narrow it down</small></li>" : "");
    var changed = Object.keys(draft.pins).filter(function (k) { return k.indexOf("place:") !== 0; }).length + draft.places.length;
    ed.querySelector("[data-ed-n]").textContent = changed ? changed + " change" + (changed > 1 ? "s" : "") + " not sent yet" : "No changes yet";
    ed.querySelector("[data-ed-status]").textContent = placing ? "Now click the map where “" + byKey[placing].n + "” is." : "Pick an item, then click the map.";
  }
  function exportText() {
    var out = { pins: {} };
    Object.keys(draft.pins).forEach(function (k) { if (k.indexOf("place:") !== 0) out.pins[k] = draft.pins[k]; });
    if (draft.places.length) out.places = draft.places.map(function (p) { return { id: p.id, cat: p.cat, name: p.name, text: p.text || undefined, xy: draft.pins["place:" + p.id] || undefined }; });
    return JSON.stringify(out);
  }
  if (EDIT) {
    root.classList.add("is-edit"); ed.hidden = false;
    ed.addEventListener("input", edList);
    root.addEventListener("click", function (e) {
      var b = e.target.closest("button"); if (!b) return;
      if (b.hasAttribute("data-ed-pick")) { placing = b.getAttribute("data-ed-pick"); root.classList.add("is-placing"); var it = byKey[placing]; if (xyOf(it)) open(placing, true); edList(); }
      else if (b.hasAttribute("data-move") && current) { placing = current; root.classList.add("is-placing"); edList(); }
      else if (b.hasAttribute("data-unpin") && current) { var k = current; draft.pins[k] = null; save(DRAFT, draft); close(); chips(); paint(); edList(); }
      else if (b.hasAttribute("data-ed-add")) {
        var name = ed.querySelector("[data-ed-name]").value.trim(), cat = ed.querySelector("[data-ed-cat]").value.trim() || "Places";
        if (!name) return;
        var p = { id: name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") + "-" + Date.now().toString(36).slice(-3), cat: cat, name: name, text: ed.querySelector("[data-ed-text]").value.trim() };
        draft.places.push(p); save(DRAFT, draft); addPlace(p);
        ed.querySelector("[data-ed-name]").value = ed.querySelector("[data-ed-text]").value = "";
        placing = "place:" + p.id; root.classList.add("is-placing"); edList();
      }
      else if (b.hasAttribute("data-ed-copy")) {
        var box = ed.querySelector("[data-ed-out]"); box.hidden = false; box.value = exportText(); box.select();
        var ok = function () { b.textContent = "Copied. Paste it to Claude."; };
        if (navigator.clipboard) navigator.clipboard.writeText(box.value).then(ok, function () {}); else { try { document.execCommand("copy"); ok(); } catch (err) {} }
      }
      else if (b.hasAttribute("data-ed-clear")) {
        if (b.getAttribute("data-sure")) { draft = { pins: {}, places: [] }; save(DRAFT, draft); location.reload(); }
        else { b.setAttribute("data-sure", "1"); b.textContent = "Sure? Click again to drop your changes"; }
      }
    });
  }
  function addPlace(p) {
    var cid = "place-" + p.cat.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    if (!cats[cid]) cats[cid] = { id: cid, n: p.cat, col: "#ffffff" };
    var it = { k: "place:" + p.id, c: cid, n: p.name, w: p.text ? esc(p.text) : "", nt: 1 };
    if (!byKey[it.k]) { items.push(it); byKey[it.k] = it; }
  }

  /* ----- start ----- */
  fetch(root.getAttribute("data-pins")).then(function (r) { return r.json(); }).then(function (d) {
    d.cats.forEach(function (c) { cats[c.id] = c; });
    items = d.items; items.forEach(function (it) { byKey[it.k] = it; });
    if (EDIT) draft.places.forEach(addPlace);
    chips(); paint(); edList(); fromHash();
  }).catch(function () { count.textContent = "The pins could not be loaded. Reload the page to try again."; });
})();
