import fs from "node:fs";
// Hauk's own captures of vehicles: src/assets/img/shots/veh/<vehicle-id>.webp, where the id is the
// slug the vehicle list uses for its tick key (name without ’, slugified). Shown under the class grid.
export default function () {
  const dir = new URL("../assets/img/shots/veh/", import.meta.url);
  if (!fs.existsSync(dir)) return {};
  const rev = JSON.parse(fs.readFileSync(new URL("./shotRev.json", import.meta.url), "utf8"));
  const out = {};
  for (const f of fs.readdirSync(dir)) if (f.endsWith(".webp")) out[f.slice(0, -5)] = `/assets/img/shots/veh/${f}${rev["veh/" + f] ? "?v=" + rev["veh/" + f] : ""}`;
  return out;
}
