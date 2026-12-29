// Hauk's own in-game shots for 100% route rows that aren't collectibles
// (side jobs, case steps, pickups, activities): src/assets/img/shots/route/<key>-map|indoor|place|close.webp.
// <key> = the row's `k`, or for a challenge row its `c` with ":" as "-". Rows pick them up by themselves.
import fs from "node:fs";
const dir = new URL("../assets/img/shots/route/", import.meta.url);
const ORDER = [["map", "Map"], ["indoor", "Indoor map"], ["place", "Where it is"], ["close", "Close-up"]];
export default function () {
  const out = {};
  if (!fs.existsSync(dir)) return out;
  const files = new Set(fs.readdirSync(dir));
  const keys = new Set([...files].map((f) => f.replace(/-(map|indoor|place|close)\.webp$/, "")).filter((k) => !k.endsWith(".webp")));
  for (const k of keys) {
    const shots = ORDER.filter(([s]) => files.has(`${k}-${s}.webp`)).map(([s, label]) => ({ label, src: `/assets/img/shots/route/${k}-${s}.webp` }));
    if (shots.length) out[k] = shots;
  }
  return out;
}
