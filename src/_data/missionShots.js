import fs from "node:fs";
// Pictures placed in mission steps with {% mshots "<slug>", "<id>|<caption>", ... %}, collected per mission slug
// so the 100% route can show them on the mission's row. Ids starting with "!" sit in a spoiler block and are left out.
export default function () {
  const dir = new URL("../walkthrough/missions/", import.meta.url);
  const out = {};
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith(".md"))) {
    const text = fs.readFileSync(new URL(f, dir), "utf8");
    for (const m of text.matchAll(/\{% mshots "([^"]+)"((?:, "[^"]+")+) %\}/g)) {
      for (const [, s] of m[2].matchAll(/"([^"]+)"/g)) {
        if (s.startsWith("!")) continue;
        const [id, label] = s.split("|");
        (out[m[1]] ||= []).push({ label, src: `/assets/img/shots/mission/${m[1]}-${id}.webp` });
      }
    }
  }
  return out;
}
