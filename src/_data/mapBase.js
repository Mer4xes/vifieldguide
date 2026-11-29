import fs from "node:fs";

/* The base image of the interactive map. scripts/map-tiles.py cuts Rockstar's official
   map into tiles and writes src/assets/img/map/map.json; until that file exists the
   pin map is left out of the build. */
export default function () {
  try {
    return JSON.parse(fs.readFileSync(new URL("../assets/img/map/map.json", import.meta.url), "utf8"));
  } catch (e) {
    return null;
  }
}
