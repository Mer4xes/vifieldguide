import fs from "node:fs";
import markdownIt from "markdown-it";
import db from "./db.js";

/* Everything /map/pins.json needs: one category per collectible type (plus the
   categories used by `places` in mapPins.json) and one entry per item, with `xy`
   when it has a pin. Unpinned items are listed too, so /map/?edit=1 can place them. */
const md = markdownIt({ html: true, linkify: true, typographer: true });
const COLORS = ["#ff2e88", "#27e2d4", "#ffb24d", "#a877ff", "#6fe3ff", "#7dff8a", "#ff7a59", "#ffe45e", "#ff9ed8", "#8fa8ff", "#c7cdd6", "#c87d4b"];
const slugify = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

export default function () {
  const raw = JSON.parse(fs.readFileSync(new URL("./mapPins.json", import.meta.url), "utf8"));
  const pins = raw.pins || {};
  const { collectibles } = db();
  const countyName = Object.fromEntries(collectibles.counties.map((c) => [c.slug, c.name]));

  const cats = collectibles.types.map((t) => ({ id: t.slug, n: t.name }));
  const items = collectibles.types.flatMap((t) =>
    t.items.map((i) => {
      const k = `col:${t.slug}:${i.id}`;
      const o = { k, c: t.slug, n: i.name, u: `/collectibles/${t.slug}/#${i.id}` };
      const meta = [i.set && i.set !== t.name ? i.set + (i.n ? " #" + i.n : "") : "", i.area, countyName[i.county]].filter(Boolean);
      if (meta.length) o.a = meta.join(" · ");
      if (i.where) o.w = md.renderInline(i.where);
      if (i.missable) o.m = i.missable;
      if (i.box) o.b = 1;
      if (i.shots) o.s = i.shots.map((s) => [s.src, s.label]);
      if (pins[k]) o.xy = pins[k];
      return o;
    })
  );
  for (const p of raw.places || []) {
    const cid = "place-" + slugify(p.cat || "Places");
    if (!cats.some((c) => c.id === cid)) cats.push({ id: cid, n: p.cat || "Places" });
    const o = { k: p.track || `place:${p.id}`, c: cid, n: p.name };
    if (p.url) o.u = p.url;
    if (p.text) o.w = md.renderInline(p.text);
    if (!p.track) o.nt = 1; // nothing to tick
    if (p.xy) o.xy = p.xy;
    items.push(o);
  }
  cats.forEach((c, i) => { c.col = COLORS[i % COLORS.length]; });
  const known = new Set(items.map((i) => i.k));
  const orphans = Object.keys(pins).filter((k) => !known.has(k));
  if (orphans.length) console.warn("[map] pins without an item: " + orphans.join(", "));
  return { cats, items, placed: items.filter((i) => i.xy).length };
}
