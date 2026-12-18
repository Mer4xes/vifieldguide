import fs from "node:fs";
// Vehicle stats view (Hauk, Dec 18): joins src/_data/vehicleStats.json (agreed Base Model Stats + known spots)
// with the class list in vehicleList.json. Used by /vehicles/stats/ (src/db/vehicle-stats.njk) and the class pages.
// Keys in vehicleStats.json are "<class id>|<name exactly as in vehicleList.json>".
const read = (f) => JSON.parse(fs.readFileSync(new URL(f, import.meta.url), "utf8"));

export default function () {
  const vl = read("./vehicleList.json");
  const vs = read("./vehicleStats.json");
  const classUrl = (n) => `/vehicles/${n.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}/`;
  const STATS = [
    { k: "s", n: "Speed", short: "Spd" },
    { k: "a", n: "Acceleration", short: "Acc" },
    { k: "h", n: "Handling", short: "Hdl", long: "Asphalt Handling" },
    { k: "o", n: "Off-road", short: "Off", long: "Off-Road Handling" },
    { k: "st", n: "Strength", short: "Str" },
  ];
  const rows = [];
  const byKey = {};
  const noStat = [];
  for (const c of vl.classes) {
    for (const name of c.items || []) {
      const key = `${c.id}|${name}`;
      const st = vs.cars[key];
      const spots = vs.spots[key] || [];
      if (!st) {
        noStat.push({ name, cls: c.id, clsName: c.n, group: c.group, url: classUrl(c.n), spots, bars: !vs.noStats.includes(c.id) });
        continue;
      }
      const full = STATS.every((x) => typeof st[x.k] === "number");
      // Overall = all five bars added up (out of 50), only when all five are known.
      const total = full ? Math.round(STATS.reduce((n, x) => n + st[x.k], 0) * 10) / 10 : null;
      const r = { name, cls: c.id, clsName: c.n, group: c.group, url: classUrl(c.n), ...st, total, spots };
      rows.push(r);
      byKey[key] = r;
    }
  }
  const best = (list, k, n = 1) => [...list].filter((r) => typeof r[k] === "number").sort((x, y) => y[k] - x[k] || x.name.localeCompare(y.name)).slice(0, n);
  const cars = rows.filter((r) => r.group === "cars");
  const bikes = rows.filter((r) => r.group === "bikes");
  const picks = [
    { t: "Fastest car", k: "s", r: best(cars, "s")[0] },
    { t: "Quickest off the line", k: "a", r: best(cars, "a")[0] },
    { t: "Best handling car", k: "h", r: best(cars, "h")[0] },
    { t: "Best off-road car", k: "o", r: best(cars, "o")[0] },
    { t: "Best all-round car", k: "total", r: best(cars, "total")[0] },
    { t: "Fastest bike", k: "s", r: best(bikes, "s")[0] },
  ];
  // Per class: the three fastest and the best all-rounder, for the class pages.
  const perClass = {};
  for (const c of vl.classes) {
    const list = rows.filter((r) => r.cls === c.id);
    if (!list.length) continue;
    perClass[c.id] = {
      n: list.length,
      fastest: best(list, "s", 3),
      quickest: best(list, "a")[0],
      handling: best(list, "h")[0],
      offroad: best(list, "o")[0],
      overall: best(list, "total")[0],
    };
  }
  rows.sort((x, y) => y.s - x.s || (y.total || 0) - (x.total || 0) || x.name.localeCompare(y.name));
  return {
    stats: STATS,
    rows,
    byKey,
    noStat,
    picks,
    perClass,
    top: { cars: best(cars, "s", 10), overall: best(cars, "total", 10), offroad: best(cars, "o", 5), bikes: best(bikes, "s", 5) },
    counts: { withStats: rows.length, full: rows.filter((r) => r.total != null).length, total: vl.total },
    classes: vl.classes.filter((c) => rows.some((r) => r.cls === c.id)).map((c) => ({ id: c.id, n: c.n })),
    groups: vl.groups,
    noStatClasses: vs.noStats,
    updated: vs.updated,
    about: vs.about,
  };
}
