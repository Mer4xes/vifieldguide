import fs from "node:fs";
import vehShots from "./vehShots.js";
import vehStats from "./vehStats.js";
// Vehicle cards (Hauk, Dec 31): one entry per base model with photo, stats, spots and map, for /vehicles/,
// the class pages and the stats table. Joins vehicleList.json + vehicleStats.json + Hauk's own shots.
//   photo: src/assets/img/shots/veh/<id>.webp (card size in veh/thumb/), else `official` (Rockstar image in img/ed + img/full),
//          else `alias` (a Standout of the same model); `shown` = caption when the photo isn't the plain base model.
//   real:  real-world make (m) and model (t) from vehicleReal.json (Hauk, Jan 2); shown on every card and on /vehicles/real-cars/.
//   map:   `spots[].map` / `classMaps[].m` point at `maps` (Hauk's own map captures; crop in veh/map/<key>-thumb.webp).
const read = (f) => JSON.parse(fs.readFileSync(new URL(f, import.meta.url), "utf8"));
const IMG = new URL("../assets/img/", import.meta.url);
const has = (p) => fs.existsSync(new URL(p, IMG));
// Same result as the `slugify` filter on the name without ’ (checked at build: a photo whose id fits no vehicle stops it).
const vid = (n) => n.replace(/’/g, "").replace(/Ü/g, "Ue").replace(/ü/g, "ue").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

export default function () {
  const vl = read("./vehicleList.json");
  const vs = read("./vehicleStats.json");
  const real = read("./vehicleReal.json").cars;
  const realUsed = new Set();
  const shots = vehShots();
  const V = vehStats();
  const map = (k) => {
    const m = vs.maps[k];
    if (!m || !has("shots/" + m.img)) throw new Error("vehicleStats maps: no picture for " + k);
    return { key: k, n: m.n, full: "/assets/img/shots/" + m.img, thumb: `/assets/img/shots/veh/map/${k}-thumb.webp` };
  };
  const used = new Set();
  const classes = {};
  const photos = {};
  let photoCount = 0;
  for (const c of vl.classes) {
    const pc = V.perClass[c.id];
    const best = (r) => r && r.name;
    classes[c.id] = { items: (c.items || []).map((name) => {
      const key = `${c.id}|${name}`;
      const id = vid(name);
      let img = null;
      if (shots[id]) {
        used.add(id);
        img = { full: shots[id], thumb: has(`shots/veh/thumb/${id}.webp`) ? shots[id].replace("/veh/", "/veh/thumb/") : shots[id], credit: "Image: captured in-game" };
      } else if (vs.official[key]) {
        img = { full: `/assets/img/full/${vs.official[key]}.webp`, thumb: `/assets/img/ed/${vs.official[key]}.webp`, credit: "Image: Rockstar Games" };
      } else if (vs.alias[key]) {
        img = { full: "/assets/img/shots/" + vs.alias[key], thumb: `/assets/img/shots/veh/thumb/${id}.webp`, credit: "Image: captured in-game" };
      }
      if (img) { photoCount++; photos[key] = img; if (vs.shown[key]) img.shown = vs.shown[key]; }
      const badges = !pc || pc.n < 4 ? [] : [["fastest", "Fastest"], ["quickest", "Quickest"], ["handling", "Best handling"], ["offroad", "Best off-road"]]
        .filter(([k]) => best(k === "fastest" ? pc.fastest[0] : pc[k]) === name).map((x) => x[1]);
      const st = V.byKey[key] || null;
      const rl = real[key] || null;
      if (rl) realUsed.add(key);
      return {
        name, id, key, cls: c.id, clsName: c.n, img, badges, st, real: rl, realText: rl ? [rl.m, rl.t].filter(Boolean).join(" ") : "",
        bars: st ? V.stats.filter((s) => typeof st[s.k] === "number").map((s) => ({ ...s, v: st[s.k], t: st[s.k].toFixed(1) })) : [],
        spots: (vs.spots[key] || []).map((s) => ({ ...s, map: s.map ? map(s.map) : null })),
      };
    }) };
    const list = classes[c.id].items;
    const cover = list.find((i) => i.id === vs.covers[c.id]) || list.find((i) => i.img);
    Object.assign(classes[c.id], {
      cover: cover && cover.img, photos: list.filter((i) => i.img).length,
      maps: (vs.classMaps[c.id] || []).map((m) => ({ ...map(m.m), t: m.t })),
    });
  }
  for (const k of Object.keys(real)) if (!realUsed.has(k)) throw new Error("vehicleReal: no vehicle called " + k);
  for (const id of Object.keys(shots)) if (!used.has(id)) throw new Error("shots/veh: no vehicle has the id " + id);
  return { classes, photos, photoCount };
}
