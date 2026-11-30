import fs from "node:fs";

/* Home page notice for a fresh game update: the newest entry in patches.json
   shows as a banner in the hero for 10 days after its date (sites rebuild daily). */
export default function () {
  const data = JSON.parse(fs.readFileSync(new URL("./patches.json", import.meta.url), "utf8"));
  const u = (data.items || [])[0];
  if (!u || !u.date) return null;
  const days = (Date.now() - Date.parse(u.date + "T00:00:00Z")) / 864e5;
  if (days < 0 || days > 10) return null;
  return { v: u.v, when: u.when, id: u.id, kind: u.kind };
}
