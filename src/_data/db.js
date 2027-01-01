import fs from "node:fs";
import ownVideos from "./ownVideos.js";

/* Loads the databases in src/data/*.json.
   A file marked "sample": true holds fictional demo content: it is shown while
   working locally and in the preview bundle, and emptied in the real build. */
const includeSamples = () =>
  process.env.VFG_SAMPLES === "1" ||
  ["serve", "watch"].includes(process.env.ELEVENTY_RUN_MODE);

const load = (name) =>
  JSON.parse(fs.readFileSync(new URL(`../data/${name}.json`, import.meta.url), "utf8"));

export default function () {
  const show = includeSamples();
  const gate = (ds, key) => {
    const live = !ds.sample || show;
    return { ...ds, [key]: live ? ds[key] || [] : [], sample: !!ds.sample && show };
  };

  // Trophies
  const trophies = gate(load("trophies"), "items");
  trophies.counts = { platinum: 0, gold: 0, silver: 0, bronze: 0 };
  for (const t of trophies.items) trophies.counts[t.grade] = (trophies.counts[t.grade] || 0) + 1;
  // Hauk's in-game capture of the unlock: src/assets/img/shots/trophy/<id>.webp (shown on the trophy page).
  for (const t of trophies.items) {
    if (fs.existsSync(new URL(`../assets/img/shots/trophy/${t.id}.webp`, import.meta.url))) t.shot = `/assets/img/shots/trophy/${t.id}.webp`;
  }

  // Collectibles
  const collectibles = gate(load("collectibles"), "types");
  const tracker = JSON.parse(fs.readFileSync(new URL("./tracker.json", import.meta.url), "utf8"));
  const ctrs = {};
  for (const g of tracker.groups) for (const it of g.items) ctrs[`${g.id}:${it.id}`] = it;
  // Hauk's own in-game shots: src/assets/img/shots/col/<type>/<id>-map|indoor|place|close.webp.
  // An item gets `shots` (in that order) for the files that exist; nothing to edit in the data.
  const shotDir = new URL("../assets/img/shots/col/", import.meta.url);
  const SHOTS = [["map", "Map"], ["indoor", "Indoor map"], ["place", "Where it is"], ["close", "Close-up"]];
  // A picture replaced under the same file name gets a revision in shotRev.json, so saved copies are not reused.
  const shotRev = JSON.parse(fs.readFileSync(new URL("./shotRev.json", import.meta.url), "utf8"));
  const rev = (p) => (shotRev[p] ? `?v=${shotRev[p]}` : "");
  // Items with a pin on the interactive map get `pin` (their tick key), for "Show on the map" links.
  const mapPins = JSON.parse(fs.readFileSync(new URL("./mapPins.json", import.meta.url), "utf8")).pins || {};
  // Items shown in one of Hauk's own videos get `video` (id + start time), for the "Video" link on their row.
  const inVideo = Object.fromEntries(ownVideos.flatMap((v) => v.parts.flatMap((p) => p.keys.map((k) => [k, { id: v.id, at: p.at, sec: p.sec }]))));
  const withShots = (type, it0) => {
    const it1 = mapPins[`col:${type}:${it0.id}`] ? { ...it0, pin: `col:${type}:${it0.id}` } : it0;
    const it = inVideo[`${type}:${it0.id}`] ? { ...it1, video: inVideo[`${type}:${it0.id}`] } : it1;
    const shots = SHOTS.filter(([k]) => fs.existsSync(new URL(`${type}/${it.id}-${k}.webp`, shotDir)))
      .map(([k, label]) => ({ k, label, src: `/assets/img/shots/col/${type}/${it.id}-${k}.webp${rev(`col/${type}/${it.id}-${k}.webp`)}` }));
    return shots.length ? { ...it, shots } : it;
  };
  collectibles.types = collectibles.types.map((t) => ({
    ...t,
    ctr: t.counter ? { key: t.counter, ...ctrs[t.counter] } : null,
    items: (t.items || []).map((it) => withShots(t.slug, it)),
    regions: [...new Set((t.items || []).map((i) => i.region).filter(Boolean))],
    // Rows with "alt" are extra spots for a title that already has a row; count titles, not spots.
    titles: (t.items || []).filter((i) => !i.alt).length,
    // Sets that have mapped items, in data order, for the set filter chips on the type page.
    itemSets: [...new Set((t.items || []).map((i) => i.set).filter(Boolean))].map((name) => ({
      name,
      slug: "set-" + name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""),
      count: (t.items || []).filter((i) => i.set === name).length,
    })),
    sample: collectibles.sample,
    updated: t.updated || collectibles.updated,
  }));
  // Checklists by in-game county: every mapped item of every set, in county order.
  const counties = JSON.parse(fs.readFileSync(new URL("./counties.json", import.meta.url), "utf8"));
  const buildCounties = (types) => counties.map((c, i) => {
    const items = types.flatMap((t) =>
      t.items.filter((it) => it.county === c.slug).map((it) => ({ ...it, type: t.slug, typeName: t.name })));
    const areas = [...new Set([...(c.areas || []), ...items.map((it) => it.area)])]
      .map((a) => ({ name: a, items: items.filter((it) => it.area === a) }))
      .filter((a) => a.items.length);
    const byType = types
      .map((t) => ({ slug: t.slug, name: t.name, count: items.filter((it) => it.type === t.slug).length }))
      .filter((t) => t.count);
    return { ...c, order: i + 1, items, areas, byType };
  });
  collectibles.counties = buildCounties(collectibles.types);
  // The 100% route folds in each county's list without types marked "route": false
  // (big reward-only sets such as Ahol Street Art, which aren't part of 100%).
  collectibles.routeCounties = buildCounties(collectibles.types.filter((t) => t.route !== false));
  // Within each area, the route's county lists follow the order the route itself picks things up in ("track" rows and
  // "near" lists, top to bottom; Hauk, Dec 30: the same order as in his videos). Items the route doesn't place come last.
  const route = JSON.parse(fs.readFileSync(new URL("./route100.json", import.meta.url), "utf8"));
  const pickOrder = new Map();
  for (const p of route.parts) for (const g of p.groups) for (const it of g.items) {
    for (const k of [String(it.track || "").startsWith("col:") ? it.track.slice(4) : null, ...(it.near || [])]) {
      if (k && !pickOrder.has(k)) pickOrder.set(k, pickOrder.size);
    }
  }
  const pick = (i) => pickOrder.get(`${i.type}:${i.id}`) ?? Infinity;
  for (const c of collectibles.routeCounties) for (const a of c.areas) {
    a.items = a.items.map((i, n) => [i, n]).sort((x, y) => (pick(x[0]) === pick(y[0]) ? x[1] - y[1] : pick(x[0]) - pick(y[0]))).map(([i]) => i);
  }
  // Type pages: items grouped by county, plus one last group for items with no county yet
  // (e.g. city hoops a source lists only as "Vice-Dale", which covers three of our counties).
  for (const t of collectibles.types) {
    t.byCounty = collectibles.counties.map((c) => ({ slug: c.slug, name: c.name, items: t.items.filter((i) => i.county === c.slug) }));
    const loose = t.items.filter((i) => !i.county);
    if (loose.length) t.byCounty.push({ slug: "", name: loose[0].area || "Not placed yet", items: loose });
  }
  collectibles.liveCounties = collectibles.counties.filter((c) => c.items.length);
  // One page per fully mapped set (types[].setPages): items in in-game list order, grouped plan by county.
  const chNum = (w) => +(String(w || "").match(/\d+/) || [0])[0];
  collectibles.setPages = collectibles.types.flatMap((t) => (t.setPages || []).map((sp) => {
    const items = t.items.filter((i) => i.set === sp.name && i.n).sort((a, b) => (a.n || 0) - (b.n || 0))
      .map((i) => ({ ...i, countyName: (collectibles.counties.find((c) => c.slug === i.county) || {}).name }));
    const plan = collectibles.counties
      .map((c) => ({ slug: c.slug, name: c.name, when: c.when, items: items.filter((i) => i.county === c.slug) }))
      .filter((c) => c.items.length);
    return { ...sp, type: t.slug, typeName: t.name, items, plan,
      doneFrom: plan.reduce((m, c) => Math.max(m, chNum(c.when)), 0), updated: t.updated };
  }));
  // Extra spots for a title we already have ("alt"): their tick key -> the main row's key, shared on every page (site.js).
  // (Not for cards: that counter is completed sets, not single cards; it jumped to 15 of 15 before Jan 1.)
  // Counter key -> type slug, so a collection counter never shows fewer than the rows ticked on its checklist (site.js).
  collectibles.ctrCol = Object.fromEntries(collectibles.types.filter((t) => t.counter && !t.setSizes).map((t) => [t.counter, t.slug]));
  collectibles.same = Object.fromEntries(collectibles.types.flatMap((t) => t.items.filter((i) => i.alt).map((i) => [`col:${t.slug}:${i.id}`, `col:${t.slug}:${i.alt}`])));
  for (const t of collectibles.types) t.setLinks = Object.fromEntries((t.setPages || []).map((sp) => [sp.name, `/collectibles/${t.slug}/${sp.slug}/`]));
  // Set board on the type page (types[].setSizes): one card per set with its size, how many cards are mapped
  // (titles, not extra spots) and a live "found" count from the ticks on that page.
  for (const t of collectibles.types) {
    if (!t.setSizes) continue;
    t.setBoard = (t.sets || []).map((name) => {
      const own = t.items.filter((i) => i.set === name && !i.alt);
      const s = t.itemSets.find((x) => x.name === name);
      const sp = (t.setPages || []).find((x) => x.name === name);
      return { name, size: t.setSizes[name], mapped: own.length, slug: s ? s.slug : "", url: t.setLinks[name] || "", reward: sp && sp.reward };
    });
    t.setBoardFull = t.setBoard.filter((b) => b.url).length;
  }
  collectibles.total = collectibles.types.reduce((n, t) => n + (t.total || 0), 0);
  collectibles.mapped = collectibles.types.reduce((n, t) => n + (t.titles ?? t.items.length), 0);

  // Vehicles and weapons share one page design ("kinds").
  const kindMeta = {
    vehicles: {
      name: "Vehicles",
      singular: "vehicle",
      headline: "Rides",
      glow: "violet",
      intro: "All 277 base models with photos, stats and maps, a checklist for the 200 that 100% asks for, plus the 280 Standout vehicles.",
      seoTitle: "GTA 6 Vehicles List: All 277 Base Models and Checklist",
      description: "Every GTA 6 vehicle class: 277 base models (cars, bikes, boats, aircraft and service vehicles) with photos, stats, a checklist for the 200 that 100% needs, where to find aircraft, boats and military vehicles, and the 280 Standouts.",
    },
    weapons: {
      name: "Weapons",
      singular: "weapon",
      headline: "Arsenal",
      glow: "gold",
      intro: "All 66 standard weapons by class, where to buy them and a checklist for the 50 that 100% asks for.",
      seoTitle: "GTA 6 Weapons List: All 66 Guns and Explosives by Class",
      description: "Every GTA 6 standard weapon: 53 guns in seven classes, 4 explosives and 9 melee weapons, which ones only Expanded Ammu-Nations sell, and a checklist for the 50 of 66 that 100% needs.",
    },
  };
  const kinds = Object.keys(kindMeta).map((slug) => {
    const ds = gate(load(slug), "items");
    return {
      slug,
      ...kindMeta[slug],
      sample: ds.sample,
      updated: ds.updated,
      stats: ds.stats || [],
      classes: [...new Set(ds.items.map((i) => i.class).filter(Boolean))],
      items: ds.items.map((i) => ({
        ...i,
        kind: slug,
        kindName: kindMeta[slug].name,
        singular: kindMeta[slug].singular,
        statDefs: ds.stats || [],
        sample: ds.sample,
        updated: i.updated || ds.updated,
      })),
    };
  });
  const entries = kinds.flatMap((k) => k.items);

  return { trophies, collectibles, kinds, entries };
}
