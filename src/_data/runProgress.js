// "How far is our run?" at the top of the 100% route (Hauk, Jan 1).
// Counted from route100.json: every collectible, challenge and gang operation above the `mark` row is done.
// What the route can't count sits in `run` on the mark row: `story` (the game's Story Completion figure)
// and `done` (checklist item id -> amount). Update both when the mark moves.
// Estimate = a third story, two thirds the average of the other 34 checklist items, each measured against what 100% needs.
import fs from "node:fs";
const read = (p) => JSON.parse(fs.readFileSync(new URL(p, import.meta.url), "utf8"));
const ITEMS = [
  ["collectible-card-sets-found", "Collectible cards", 400, "collectible-cards"],
  ["waink-locations-scanned", "WAiNK locations", 100, "waink-locations"],
  ["cocaine-flamingos-destroyed", "Cocaine Flamingos", 100, "cocaine-flamingos"],
  ["basketball-hoops", "Basketball hoops", 90, "basketball-hoops"],
  ["magazines-books-and-comics-found", "Magazines, books and comics", 30, "magazines-books-comics"],
  ["discovered-styles", "Discovered styles", 70, "discovered-styles"],
  ["underwater-discoveries-found", "Underwater discoveries", 33, "underwater-discoveries"],
  ["meditation-spots-completed", "Meditation spots", 15, "meditation-spots"],
  ["challenges-completed", "Challenges", 70, "chal"],
  ["gang-operations-cleared", "Gang operations", 39, "gangop"],
  ["optional-tasks-completed", "Optional tasks", 100],
  ["base-model-vehicles", "Vehicles", 200],
  ["standard-issue-weapons", "Weapons", 50],
  ["animals", "Animals", 100],
  ["video-games-played", "Video games", 4],
  ["pool-opponents-defeated", "Pool opponents", 5],
  ["race-challenge-gold-medals", "Race challenges", 10],
  ["stunts-completed", "Stunts", 300],
  ["narcotics-fenced", "Narcotics sold", 100000],
  ["kenton-sets-completed", "Kenton's sets", 5],
  ["bank-jobs-fully-completed", "Bank jobs", 22],
  ["payday-loan-jobs-fully-completed", "Payday loan jobs", 7],
  ["smash-n-grabs-fully-completed", "Smash 'n' grabs", 34],
  ["stick-ups-fully-completed", "Stick ups", 50],
  ["jewelry-fenced", "Jewelry sold", 100000],
  ["marked-bills-fenced", "Marked bills sold", 250000],
  ["vaults-hit", "Vaults", 8],
  ["vehicles-fenced", "Vehicles sold", 200000],
  ["unique-playlists-completed", "Unique playlists", 2],
  ["unique-races-won", "Unique races", 30],
  ["shooting-range-gold-medals", "Shooting range golds", 42],
  ["mini-golf-locations-played", "Mini golf courses", 2],
  ["drone-time-trials-completed", "Drone trials", 42],
  ["brets-target-decks", "Bret's target decks", 15]
];
export default function () {
  const alt = {};
  for (const t of read("../data/collectibles.json").types) for (const i of t.items || []) if (i.alt) alt[`${t.slug}:${i.id}`] = `${t.slug}:${i.alt}`;
  const seen = new Set();
  let mark = null;
  out: for (const p of read("./route100.json").parts) for (const g of p.groups) for (const it of g.items) {
    if (it.mark) { mark = it; break out; }
    if (it.tag === "extra") continue;
    for (const k of it.near || []) seen.add(alt[k] || k);
    if (it.track && it.track.startsWith("col:")) { const k = it.track.slice(4); seen.add(alt[k] || k); }
    if (it.c) seen.add("chal:" + it.c);
    for (const h of it.hits || []) seen.add(h);
  }
  if (!mark || !mark.run) return null;
  const count = (kind) => [...seen].filter((k) => k.startsWith(kind + ":")).length;
  for (const k of Object.keys(mark.run.done)) if (!ITEMS.some((i) => i[0] === k)) throw new Error(`runProgress: no checklist item ${k}`);
  const items = ITEMS.map(([id, name, need, kind]) => {
    const done = kind ? count(kind) : mark.run.done[id] || 0;
    return { id, name, need, done, pct: Math.min(100, (done / need) * 100) };
  });
  const rest = items.reduce((s, i) => s + i.pct, 0) / items.length;
  return { story: mark.run.story, total: Math.round(mark.run.story / 3 + (rest * 2) / 3), at: mark.at, items: items.filter((i) => i.done && i.need < 1000), notStarted: items.filter((i) => !i.done).length };
}
