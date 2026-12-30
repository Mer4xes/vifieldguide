import fs from "node:fs";
import markdownIt from "markdown-it";
import site from "./src/_data/site.js";

/* Sample (fictional) content is shown while you work locally (`npm run dev`)
   and in the preview bundle, and is left out of the real build (`npm run build`). */
const includeSamples = () =>
  process.env.VFG_SAMPLES === "1" ||
  ["serve", "watch"].includes(process.env.ELEVENTY_RUN_MODE);

/* `npm run dev` writes to dist-dev/ so that dist/ only ever holds the real build. */
const outputDir = () =>
  process.env.VFG_OUT || (["serve", "watch"].includes(process.env.ELEVENTY_RUN_MODE) ? "dist-dev" : "dist");

const md = markdownIt({ html: true, linkify: true, typographer: true });
const renderImage = md.renderer.rules.image;
md.renderer.rules.image = (tokens, idx, options, env, self) => {
  tokens[idx].attrSet("loading", "lazy");
  tokens[idx].attrSet("decoding", "async");
  return renderImage(tokens, idx, options, env, self);
};
// Wide tables scroll inside their own box instead of stretching the page.
md.renderer.rules.table_open = () => '<div class="tablewrap"><table>\n';
md.renderer.rules.table_close = () => "</table></div>\n";

const get = (obj, path) => path.split(".").reduce((o, k) => (o == null ? o : o[k]), obj);
const iso = (d) => (d ? new Date(d).toISOString().slice(0, 10) : undefined);

/* Markdown conventions -> components.
   > **Tip:** ...        cyan tip box
   > **Watch out:** ...  amber warning box
   > **Missable:** ...   pink missable box
   > **Note:** ...       neutral note
   > **Spoiler:** ...    collapsed spoiler block (label optional: **Spoiler (ending):**) */
const CALLOUTS = {
  tip: ["tip", "Tip"],
  "watch out": ["tip warn", "Watch out"],
  warning: ["tip warn", "Watch out"],
  missable: ["tip miss", "Missable"],
  note: ["tip note", "Note"],
};
function callouts(html) {
  return String(html).replace(
    /<blockquote>\s*<p><strong>([^<]+?)<\/strong>:?\s*([\s\S]*?)<\/blockquote>/g,
    (match, rawLabel, rest) => {
      const label = rawLabel.replace(/:$/, "").trim();
      const key = label.toLowerCase();
      const body = "<p>" + rest.trim();
      if (key.startsWith("spoiler")) {
        const scope = (label.match(/\(([^)]+)\)/) || [])[1];
        return `<details class="spoiler"><summary><span class="sp-tag">Spoiler</span><span class="sp-what">${
          scope ? scope : "Story detail"
        }</span><span class="sp-hint">Tap to reveal</span></summary><div class="sp-body">${body}</div></details>`;
      }
      const c = CALLOUTS[key];
      if (!c) return match;
      return `<div class="${c[0]}"><span class="lab">${c[1]}</span><div class="tip-body">${body}</div></div>`;
    }
  );
}

/* Mission pages: every "## Heading" in the Markdown body becomes a numbered,
   tickable step. Text before the first heading becomes the intro. */
function steps(html, slug) {
  const parts = String(html).split(/<h2[^>]*>([\s\S]*?)<\/h2>/);
  const intro = parts.shift().trim();
  let out = intro ? `<div class="prose steps-intro">${intro}</div>` : "";
  if (!parts.length) return out;
  out += '<ol class="steps">';
  for (let i = 0, n = 1; i < parts.length; i += 2, n++) {
    out +=
      `<li class="step" id="step-${n}" data-track-row>` +
      `<label class="step-n"><input type="checkbox" data-track="step:${slug}:${n}" aria-label="Mark step ${n} done"><span>${n}</span></label>` +
      `<div class="step-body"><h3>${parts[i]}</h3>${parts[i + 1] || ""}</div></li>`;
  }
  return out + "</ol>";
}

export default function (eleventyConfig) {
  eleventyConfig.setLibrary("md", md);

  eleventyConfig.addPassthroughCopy({ "src/assets": "assets", "src/_headers": "_headers", "src/_redirects": "_redirects" });
  eleventyConfig.addWatchTarget("./src/data/");

  // Leave fictional sample pages out of the real build.
  eleventyConfig.addPreprocessor("samples", "md,njk", (data) => {
    if (data.sample === true && !includeSamples()) return false;
  });

  eleventyConfig.addCollection("missions", (api) =>
    api
      .getFilteredByGlob("src/walkthrough/missions/*.md")
      .sort((a, b) => a.fileSlug.localeCompare(b.fileSlug))
  );
  eleventyConfig.addCollection("guides", (api) =>
    api
      .getFilteredByGlob("src/guides/*.md")
      .sort((a, b) => (a.data.order ?? 99) - (b.data.order ?? 99))
  );

  eleventyConfig.addFilter("callouts", callouts);
  // "On this page" chips for long guides (front matter jump: true). Reads the
  // h2[id] headings of the rendered body; "more" (Related) is left out, and
  // jumpLabels: { id: "Short label" } overrides a heading's text.
  eleventyConfig.addFilter("h2jump", (html, labels) => {
    const out = [];
    const re = /<h2 id="([^"]+)"[^>]*>([\s\S]*?)<\/h2>/g;
    let m;
    while ((m = re.exec(String(html || "")))) {
      const id = m[1];
      if (id === "more" || id === "faq") continue;
      let t = (labels && labels[id]) || m[2].replace(/<[^>]+>/g, "").replace(/\s*\([^)]*\)\s*$/, "").replace(/^The\s+/, "").trim();
      t = t.charAt(0).toUpperCase() + t.slice(1);
      out.push({ id, t });
    }
    return out;
  });
  // Hidden trophy and mission names (Hauk, Dec 18): the first letters stay readable so people can tell what it is,
  // the rest is blurred until revealed. Escapes its input; use with | safe.
  eleventyConfig.addFilter("peek", (str) => {
    const esc = (x) => String(x).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
    const t = String(str ?? "");
    const chars = [...t];
    const n = chars.length <= 6 ? 2 : 3;
    if (chars.length <= n) return `<span class="pk-rest">${esc(t)}</span>`;
    return `<span class="pk">${esc(chars.slice(0, n).join(""))}</span><span class="pk-rest">${esc(chars.slice(n).join(""))}</span>`;
  });
  eleventyConfig.addFilter("steps", steps);
  // Hauk's own captures inside a mission step: {% mshots "gone-fishing", "trailer|The trailer", "cash|The cash" %}
  // Files: src/assets/img/shots/mission/<slug>-<id>.webp. Captions stay free of story details.
  eleventyConfig.addShortcode("mshots", (slug, ...list) => {
    const figs = list.map((x) => {
      // "!id" = inside a spoiler block: its own lightbox set.
      const spoiler = x.startsWith("!");
      const [id, cap] = x.replace(/^!/, "").split("|");
      const f = `src/assets/img/shots/mission/${slug}-${id}.webp`;
      if (!fs.existsSync(f)) throw new Error(`mshots: missing ${f}`);
      return `<figure><img src="/assets/img/shots/mission/${slug}-${id}.webp" alt="${cap}" loading="lazy" decoding="async" width="1280" height="720" data-zoom="mission-${slug}${spoiler ? "-spoiler" : ""}" data-credit="${cap} · Image: captured in-game"><figcaption>${cap}</figcaption></figure>`;
    });
    return `<div class="shots mshots n${figs.length}">${figs.join("")}</div>`;
  });
  eleventyConfig.addFilter("stepCount", (html) => (String(html).match(/<h2[\s>]/g) || []).length);
  eleventyConfig.addFilter("md", (s) => md.renderInline(String(s ?? "")));
  // /guides/100-percent-route/: look up a mission by story number, and a challenge by "category:id".
  eleventyConfig.addFilter("routeMission", (story, no) => {
    for (const c of (story && story.chapters) || []) {
      const m = (c.missions || []).find((x) => x.no === no);
      if (m) return { t: m.t, ch: c.n, optional: !!m.optional };
    }
    return null;
  });
  // /guides/missables/: the "limited" route items of Chapters 1-4, with each chapter's point-of-no-return mission.
  eleventyConfig.addFilter("missablesByChapter", (route, story, skip = []) => {
    const parts = ((route && route.parts) || []).slice(0, 5);
    return parts.map((p, i) => {
      const ch = ((story && story.chapters) || [])[i] || { missions: [] };
      const dl = (ch.missions || []).find((m) => m.warn && !m.warn.k) || null;
      const items = [];
      for (const g of p.groups || []) for (const it of g.items || []) if (it.tag === "limited" && !skip.includes(it.k)) items.push(it);
      return { id: p.id, title: p.title, dl, items, n: items.length };
    });
  });
  // Missables page: unique weapons that can be lost outside the story missions (story ones are route rows already).
  eleventyConfig.addFilter("sideMissableWeapons", (uw) => ((uw && uw.items) || []).filter((w) => w.missable && w.group !== "story"));
  // 100% route "While you're here": collectibles by "<type-slug>:<id>" key, with their type name and county.
  eleventyConfig.addFilter("routeNear", (collectibles, keys) => (keys || []).map((key) => {
    const [type, id] = String(key).split(":");
    const t = ((collectibles && collectibles.types) || []).find((x) => x.slug === type);
    const i = t && t.items.find((x) => x.id === id);
    if (!i) throw new Error(`route100 near: no collectible ${key}`);
    return { ...i, type: t.slug, typeName: t.name };
  }));
  // "Rob while you're here" on the 100% route (Hauk, Dec 30): `hits` holds the tick keys of the gang operations and robberies pages.
  eleventyConfig.addFilter("routeHits", (keys, gangOps, robberies) => (keys || []).map((key) => {
    const [kind, a, b] = String(key).split(":");
    if (kind === "gangop") {
      const g = gangOps.groups.find((x) => x.id === a);
      const i = g && g.items.find((x) => x.id === b);
      if (!i) throw new Error(`route100 hits: no gang operation ${key}`);
      const loot = [...(i.weapons || []).map((w) => w.name), ...(i.cars || []).map((c) => c.n), ...(i.watches || [])];
      return { key, name: i.name, kind: "Gang operation", sub: g.id === "other" ? "" : g.n, area: i.area, where: i.where || "", code: i.code || "", loot, url: `/guides/gang-operations/#${i.id}` };
    }
    const list = { sng: robberies.smash, bank: robberies.banks, pay: robberies.payday }[a] || [];
    const i = kind === "rob" && list.find((x) => x.id === b);
    if (!i) throw new Error(`route100 hits: no robbery ${key}`);
    const label = a === "sng" ? (i.kind === "pawn" ? "Pawn shop" : "Jewelry store") : a === "pay" ? "Payday loan" : i.kind === "large" ? "Bank vault" : "Small bank";
    return { key, name: i.name, kind: label, sub: "", area: i.area || "", where: i.note || "", code: "", loot: [], pay: i.pay, url: "/guides/robberies/#" + { sng: "smash", bank: i.kind === "large" ? "vaults" : "banks", pay: "payday" }[a] };
  }));
  // Our own collectible runs that show at least one item in a "While you're here" list, in playing order (Hauk, Dec 30).
  eleventyConfig.addFilter("nearVideos", (videos, near) => (videos || []).filter((v) => v.parts.some((p) => p.keys.some((k) => (near || []).includes(k)))));
  // Card picker for random yellow boxes: one entry per card name ("Harley (Key Lento)" and "X, second copy" fold into
  // their card), ticking a loose copy first, so a player who got another card from a box can mark the right one.
  eleventyConfig.addFilter("cardPicker", (items) => {
    const base = (i) => String(i.name).replace(/, second copy$/, "").replace(i.area ? ` (${i.area})` : /$^/, "");
    const by = new Map();
    for (const i of items || []) {
      const n = base(i);
      if (!by.has(n)) by.set(n, { n, set: i.set || "", ids: [] });
      by.get(n).ids.push({ id: i.id, box: !!i.box });
    }
    return [...by.values()].map((c) => ({
      n: c.n, set: c.set,
      tick: (c.ids.find((x) => !x.box) || c.ids[0]).id,
      ids: c.ids.map((x) => x.id),
    })).sort((a, b) => a.n.localeCompare(b.n));
  });
  // Guide link per 100% checklist item: the 100% route's `guide` for that pct: track,
  // or the page's own `extra` map for items the route has no row for.
  eleventyConfig.addFilter("pctGuides", (route, extra = {}) => {
    const out = {};
    const walk = (o) => {
      if (Array.isArray(o)) return o.forEach(walk);
      if (!o || typeof o !== "object") return;
      if (typeof o.track === "string" && o.track.startsWith("pct:") && o.guide) {
        const k = o.track.slice(4);
        if (!out[k]) out[k] = { url: o.guide, label: "Full list and locations" };
      }
      Object.values(o).forEach(walk);
    };
    walk(route);
    for (const [k, v] of Object.entries(extra || {})) if (!out[k]) out[k] = v;
    return out;
  });
  eleventyConfig.addFilter("routeChallenge", (challenges, key) => {
    const [cat, id] = String(key).split(":");
    const c = ((challenges && challenges.categories) || []).find((x) => x.id === cat);
    const i = c && c.items.find((x) => x.id === id);
    return i ? { name: i.name, req: i.req, how: i.how, u: i.u, cat: c.n, catId: c.id, id: i.id } : null;
  });
  eleventyConfig.addFilter("faqld", (faq) => JSON.stringify({
    "@context": "https://schema.org", "@type": "FAQPage",
    mainEntity: (faq || []).map((q) => ({ "@type": "Question", name: q.q,
      acceptedAnswer: { "@type": "Answer", text: md.renderInline(String(q.a)).replace(/<[^>]+>/g, "") } })),
  }).replace(/</g, "\\u003c"));
  // ItemList of VideoObject for the trailers page (richer video results).
  eleventyConfig.addFilter("videold", (videos) => {
    const toDur = (s) => {
      const p = String(s ?? "").split(":").map(Number);
      let h = 0, m = 0, sec = 0;
      if (p.length === 3) [h, m, sec] = p;
      else if (p.length === 2) [m, sec] = p;
      else sec = p[0] || 0;
      return "PT" + (h ? h + "H" : "") + (m ? m + "M" : "") + (sec ? sec + "S" : "") || "PT0S";
    };
    const items = (videos || []).map((v, i) => ({
      "@type": "ListItem", position: i + 1,
      item: {
        "@type": "VideoObject",
        name: v.title,
        description: v.text,
        thumbnailUrl: ["https://i.ytimg.com/vi/" + v.id + "/hqdefault.jpg"],
        uploadDate: v.date,
        duration: toDur(v.length),
        embedUrl: "https://www.youtube.com/embed/" + v.id,
        publisher: { "@type": "Organization", name: "Rockstar Games" },
      },
    }));
    return JSON.stringify({ "@context": "https://schema.org", "@type": "ItemList", itemListElement: items }).replace(/</g, "\\u003c");
  });
  // VideoObject data for our own videos (ownVideos.js): one object on a mission page, a list on the area pages.
  eleventyConfig.addFilter("ownVideoLd", (videos, name) => {
    const base = "https://vifieldguide.com";
    const list = (videos || []).map((v) => {
      const [m, s] = v.len.split(":").map(Number);
      return {
        "@type": "VideoObject", name: `GTA 6: ${v.t}`,
        description: name ? `Video walkthrough of ${name} in GTA 6.` : `GTA 6 collectibles on video: ${v.parts.map((p) => p.label).join(", ")}.`,
        thumbnailUrl: [base + v.poster], uploadDate: v.date, duration: `PT${m}M${s}S`,
        embedUrl: "https://www.youtube.com/embed/" + v.id,
        publisher: { "@type": "Organization", name: "The VI Field Guide", url: base },
      };
    });
    const out = list.length === 1 ? { "@context": "https://schema.org", ...list[0] }
      : { "@context": "https://schema.org", "@type": "ItemList", itemListElement: list.map((item, i) => ({ "@type": "ListItem", position: i + 1, item })) };
    return JSON.stringify(out).replace(/</g, "\\u003c");
  });
  eleventyConfig.addFilter("usd", (n) => "$" + Number(n || 0).toLocaleString("en-US"));
  // Places pages: how many shops of these types are in one county group (Dec 16)
  eleventyConfig.addFilter("shopCount", (shops, ids, county) =>
    (shops.types || []).filter(t => ids.includes(t.id)).reduce((n, t) => n + t.items.filter(i => i.county === county).length, 0));
  eleventyConfig.addFilter("pad", (n, len = 2) => String(n ?? "").padStart(len, "0"));
  eleventyConfig.addFilter("isoDate", (d) => iso(d));
  eleventyConfig.addFilter("niceDate", (d) =>
    d
      ? new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" })
      : ""
  );
  // Missions a cast member appears in: as the giver, listed in `appears`, or as the protagonist you play.
  eleventyConfig.addFilter("castMissions", (missions, c) => (missions || []).filter((m) =>
    m.data.giver === c.name || m.data.giver === c.short ||
    (Array.isArray(m.data.appears) && m.data.appears.includes(c.slug)) ||
    (c.lead && (m.data.protagonist === c.lead || m.data.protagonist === "both"))));
  // Who hands out the story missions in Chapters 1-4 (Chapter 5 stays out: spoilers).
  // Built from each mission's `giver`; the leads themselves and "Starts the game" are skipped.
  eleventyConfig.addFilter("missionGivers", (missions, cast) => {
    const skip = new Set(["", "Jason", "Lucia", "Jason and Lucia", "Starts the game"]);
    const by = new Map();
    for (const m of missions || []) {
      const ch = parseInt(String(m.data.chapter || "").replace(/\D+/g, ""), 10);
      if (!ch || ch > 4) continue;
      let g = String(m.data.giver || "").replace(/\s*\(.*?\)\s*/g, "").trim();
      g = g.replace(/^(Jason|Lucia) and /, "");
      if (skip.has(g)) continue;
      if (!by.has(g)) by.set(g, { name: g, count: 0, chapters: [], first: m.data.order || 999 });
      const e = by.get(g);
      e.count++;
      if (!e.chapters.includes(ch)) e.chapters.push(ch);
      e.first = Math.min(e.first, m.data.order || 999);
    }
    const out = [...by.values()].map((e) => {
      const c = (cast || []).find((x) => x.short === e.name || x.name === e.name);
      return { ...e, chapters: e.chapters.sort((x, y) => x - y), slug: c ? c.slug : null, full: c ? c.name : e.name };
    });
    return out.sort((x, y) => x.chapters[0] - y.chapters[0] || x.first - y.first);
  });
  // Cast member whose short or full name matches a mission giver ("Cal", "Brian").
  eleventyConfig.addFilter("castByName", (cast, name) =>
    (cast || []).find((c) => c.short === name || c.name === name) || null);
  // Where a mission sits in storyMissions: its entry (opens/warn), its place in
  // the chapter, and the next mission in story order (written guide or not).
  eleventyConfig.addFilter("storyEntry", (story, slug) => {
    const slugify = eleventyConfig.getFilter("slugify");
    const chapters = (story && story.chapters) || [];
    for (let ci = 0; ci < chapters.length; ci++) {
      const list = chapters[ci].missions || [];
      const i = list.findIndex((m) => slugify(m.t) === slug);
      if (i < 0) continue;
      const nextM = list[i + 1] || ((chapters[ci + 1] || {}).missions || [])[0] || null;
      return {
        m: list[i],
        chapter: chapters[ci].n,
        pos: i + 1,
        of: list.length,
        next: nextM ? { t: nextM.t, no: nextM.no, slug: slugify(nextM.t), chapter: list[i + 1] ? chapters[ci].n : chapters[ci + 1].n } : null,
      };
    }
    return null;
  });
  // The multi-mission arc (src/_data/arcs.json) a mission belongs to, if any.
  eleventyConfig.addFilter("arcFor", (arcs, slug) => {
    for (const [id, arc] of Object.entries(arcs || {})) {
      const i = (arc.missions || []).findIndex((m) => m.slug === slug);
      if (i >= 0) return { id, arc, pos: i + 1, of: arc.missions.length };
    }
    return null;
  });
  // How many missions in a chapter of storyMissions have a written guide.
  eleventyConfig.addFilter("guidesIn", (list, missions) => {
    const slugify = eleventyConfig.getFilter("slugify");
    const have = new Set((missions || []).map((m) => m.data.slug));
    return (list || []).filter((m) => have.has(slugify(m.t))).length;
  });
  // Every reward row on the mission pages, sorted into kinds, for /guides/mission-rewards/.
  // Rows that only point onward (Next), cost money or say "None" are left out.
  const REWARD_KIND = {
    Weapon: "weapon", Vehicle: "vehicle", Vehicles: "vehicle",
    Tool: "item", Watch: "item", Outfits: "item", "Garage code": "item",
    Cash: "cash", Money: "cash", Bank: "unlock",
    Unlocked: "unlock", "Opens up": "unlock", "Also opens": "unlock", Home: "unlock", "New base": "unlock", Free: "unlock",
    Bonus: "bonus", Trophy: "trophy",
  };
  eleventyConfig.addFilter("rewardRows", (missions) => {
    const out = [];
    for (const m of missions || []) {
      for (const r of m.data.rewards || []) {
        const kind = REWARD_KIND[r.label];
        const v = String(r.value || "").trim();
        if (!kind || !v || /^none\b/i.test(v)) continue;
        const ch = String(m.data.chapter || "").match(/\d+/);
        out.push({ kind, label: r.label, value: v, m, ch: ch ? ch[0] : "" });
      }
    }
    return out;
  });
  eleventyConfig.addFilter("rewardKinds", (rows) => {
    const c = {};
    for (const r of rows || []) c[r.kind] = (c[r.kind] || 0) + 1;
    return c;
  });
  // Missions that list `choices` in front matter, grouped by chapter, for /guides/story-choices/.
  eleventyConfig.addFilter("choicesByChapter", (missions) => {
    const out = [];
    for (const m of missions || []) {
      if (!m.data.choices?.length) continue;
      const ch = m.data.chapter || "Other";
      let g = out.find((x) => x.chapter === ch);
      if (!g) out.push((g = { chapter: ch, missions: [] }));
      g.missions.push(m);
    }
    return out;
  });
  // Activities (cards on /activities/) tagged with a region, for "Things to do here" on region pages.
  eleventyConfig.addFilter("activitiesIn", (all, region) => {
    const page = (all || []).find((p) => p.url === "/activities/");
    const out = [];
    for (const sec of page?.data?.sections || [])
      for (const c of sec.cards || [])
        if ((c.region || []).includes(region))
          out.push({ t: c.t, id: c.id || eleventyConfig.getFilter("slugify")(c.t), section: sec.title, img: c.img });
    return out;
  });
  eleventyConfig.addFilter("where", (arr, path, value) => (arr || []).filter((x) => get(x, path) === value));
  eleventyConfig.addFilter("groupBy", (arr, path) => {
    const groups = [];
    for (const item of arr || []) {
      const key = get(item, path) ?? "";
      let g = groups.find((x) => x.key === key);
      if (!g) groups.push((g = { key, items: [] }));
      g.items.push(item);
    }
    return groups;
  });
  // Most recently updated missions and guides, for "Recently updated" on the home page.
  eleventyConfig.addFilter("recent", (pages, n = 5) =>
    (pages || [])
      .filter((p) => p.url && p.data.schema === "article" && p.data.updated && !p.data.sample && p.data.title)
      .sort((a, b) => new Date(b.data.updated) - new Date(a.data.updated))
      .slice(0, n)
  );

  // Structured data: breadcrumbs on every page, Article on missions and guides.
  eleventyConfig.addShortcode("ldjson", function (title, headline, description, parent, schema, updated, published) {
    const base = site.url;
    const url = base + this.page.url;
    const out = [];
    const orgLogo = site.logo ? { "@type": "ImageObject", url: base + site.logo } : undefined;
    const sameAs = site.social && site.social.length ? site.social.map((x) => x.url || x) : undefined;
    const org = { "@type": "Organization", name: site.longName, url: base + "/", logo: orgLogo, sameAs };
    if (this.page.url === "/") {
      out.push({
        "@context": "https://schema.org", "@type": "WebSite",
        name: site.longName, alternateName: site.name, url: base + "/",
        description: site.description, inLanguage: "en-US",
        publisher: { "@type": "Organization", name: site.longName, url: base + "/" },
        potentialAction: {
          "@type": "SearchAction",
          target: { "@type": "EntryPoint", urlTemplate: base + "/search/?q={search_term_string}" },
          "query-input": "required name=search_term_string",
        },
      });
      out.push({ "@context": "https://schema.org", ...org });
    } else {
      const trail = [{ name: "Home", item: base + "/" }];
      if (parent && parent.url) trail.push({ name: parent.label, item: base + parent.url });
      trail.push({ name: title, item: url });
      out.push({
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: trail.map((t, i) => ({ "@type": "ListItem", position: i + 1, ...t })),
      });
    }
    if (schema === "article") {
      out.push({
        "@context": "https://schema.org",
        "@type": "Article",
        headline: headline || title,
        description,
        image: site.ogImage ? [base + site.ogImage] : undefined,
        mainEntityOfPage: url,
        inLanguage: "en-US",
        dateModified: iso(updated),
        datePublished: iso(published || updated),
        author: org,
        publisher: org,
        about: { "@type": "VideoGame", name: "Grand Theft Auto VI" },
      });
    }
    return out
      .map((o) => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, "\\u003c")}</script>`)
      .join("\n");
  });

  eleventyConfig.addGlobalData("env", () => ({ samples: includeSamples() }));

  // Site search: after each build, write /search.json from the rendered pages.
  // One entry per page, plus one per anchored card, section and FAQ question.
  // Spoiler blocks, popups and scripts are left out so search never reveals story details.
  eleventyConfig.on("eleventy.after", async ({ dir, results }) => {
    const fs = await import("node:fs/promises");
    const path = await import("node:path");
    const ent = { amp: "&", lt: "<", gt: ">", quot: '"', "#39": "'", "#x27": "'", nbsp: " ", rsquo: "’", lsquo: "‘", ldquo: "“", rdquo: "”", ndash: "–", mdash: "—", hellip: "…" };
    const text = (h) => String(h || "")
      .replace(/<[^>]+>/g, " ")
      .replace(/&(#?\w+);/g, (m, k) => ent[k] ?? (k[0] === "#" ? String.fromCharCode(k[1] === "x" ? parseInt(k.slice(2), 16) : +k.slice(1)) : m))
      .replace(/\s+/g, " ").trim();
    const safe = (h) => String(h)
      .replace(/<(script|style|noscript)\b[\s\S]*?<\/\1>/g, " ")
      .replace(/<details class="spoiler"[\s\S]*?<\/details>/g, " ")
      .replace(/<(nav|figcaption)\b[\s\S]*?<\/\1>/g, " ");
    const clean = (h) => String(h).replace(/<dialog\b[\s\S]*?<\/dialog>/g, " ");
    const chrome = (h) => String(h)
      .replace(/<p class="(kmeta|kicker)"[\s\S]*?<\/p>/g, " ")
      .replace(/<(a|button) class="(kmore|kdlg-x)"[\s\S]*?<\/\1>/g, " ");
    const kinds = { walkthrough: "Mission", guides: "Guide", characters: "Character", map: "Map", vehicles: "Vehicle",
      weapons: "Weapon", trophies: "Trophies", collectibles: "Collectibles", activities: "Activities",
      wildlife: "Wildlife", music: "Music", videos: "Videos", about: "About" };
    const out = [];
    for (const r of results || []) {
      if (!r.url || !r.url.endsWith("/") || !r.content || r.url === "/search/") continue;
      const html = r.content;
      if (/<meta name="robots" content="noindex/.test(html)) continue;
      const title = text((html.match(/<title>([\s\S]*?)<\/title>/) || [])[1]).replace(/ \| VI Field Guide$/, "");
      const desc = text((html.match(/<meta name="description" content="([^"]*)"/) || [])[1]);
      const h1 = text((html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/) || [])[1]);
      const raw = safe((html.match(/<main id="main">([\s\S]*?)<\/main>/) || [])[1] || "");
      const main = clean(raw);
      const seg = r.url.split("/")[1];
      const isIndex = r.url === "/" + seg + "/";
      const kind = r.url === "/" ? "Home" : isIndex && seg !== "guides" ? "Section" : kinds[seg] || "Page";
      const name = r.url === "/" ? "The VI Field Guide" : (h1 && h1.length < 60 ? h1 : title);
      out.push({ u: r.url, t: name, k: kind, d: desc, h: title, x: text(chrome(main)).slice(0, 6000) });
      // Cards on "What we know" pages (linkable as #id; activity cards open their popup).
      for (const m of raw.matchAll(/<article class="kcard[^"]*" id="([^"]+)"[^>]*>([\s\S]*?)<\/article>/g)) {
        const card = clean(m[2]);
        const t = text((card.match(/<h3[^>]*>([\s\S]*?)<\/h3>/) || [])[1]);
        const d = text((card.match(/<h3[^>]*>[\s\S]*?<\/h3>\s*<p>([\s\S]*?)<\/p>/) || [])[1]);
        const more = text(chrome((m[2].match(/<dialog\b([\s\S]*?)<\/dialog>/) || [])[1] || "").replace(/<h3[^>]*>[\s\S]*?<\/h3>/g, " "));
        if (t) out.push({ u: r.url + "#" + m[1], t, k: name, d, x: more.slice(0, 1500) });
      }
      // Sections with an id and a heading.
      for (const m of main.matchAll(/<section class="sec[^"]*" id="([^"]+)"[^>]*>[\s\S]*?<h2[^>]*>([\s\S]*?)<\/h2>/g)) {
        const t = text(m[2]);
        if (t && m[1] !== "faq") out.push({ u: r.url + "#" + m[1], t, k: name, d: "" });
      }
      // FAQ questions.
      const faq = (main.match(/<section class="sec" id="faq">([\s\S]*?)<\/section>/) || [])[1] || "";
      for (const m of faq.matchAll(/<details[^>]*><summary>([\s\S]*?)<\/summary><div>([\s\S]*?)<\/div><\/details>/g))
        out.push({ u: r.url + "#faq", t: text(m[1]), k: name + " · FAQ", d: text(m[2]).slice(0, 400) });
    }
    await fs.writeFile(path.join(dir.output, "search.json"), JSON.stringify(out));
  });

  // Lists for "Save the guide" on /app/: every page (offline.json) and every picture (offline-img.json).
  eleventyConfig.on("eleventy.after", async ({ dir, results }) => {
    const fs = await import("node:fs/promises");
    const path = await import("node:path");
    const skip = ["/offline/", "/carry/", "/account/", "/contact/", "/404.html"];
    const pages = [];
    let bytes = 0;
    for (const r of results || []) {
      if (!r.url || !r.url.endsWith("/") || !r.content || skip.includes(r.url)) continue;
      pages.push(r.url);
      bytes += Buffer.byteLength(r.content);
    }
    pages.sort();
    const walk = async (d) => (await fs.readdir(d, { withFileTypes: true }).catch(() => [])).reduce(async (acc, e) => {
      const f = path.join(d, e.name);
      return (await acc).concat(e.isDirectory() ? await walk(f) : [f]);
    }, Promise.resolve([]));
    const root = path.join(dir.output, "assets", "img");
    const img = [];
    let imgBytes = 0;
    for (const f of await walk(root)) {
      if (!/\.(webp|png|jpe?g|svg|avif)$/i.test(f)) continue;
      imgBytes += (await fs.stat(f)).size;
      img.push("/assets/img/" + path.relative(root, f).split(path.sep).join("/"));
    }
    img.sort();
    const extra = ["/search.json", "/collectibles/collectible-cards/cards.json"];
    await fs.writeFile(path.join(dir.output, "offline.json"), JSON.stringify({ build: site.buildId, pages, extra, bytes, img: img.length, imgBytes }));
    await fs.writeFile(path.join(dir.output, "offline-img.json"), JSON.stringify(img));
    console.log(`[offline] ${pages.length} pages, ${(bytes / 1048576).toFixed(1)} MB; ${img.length} pictures, ${(imgBytes / 1048576).toFixed(1)} MB`);
  });

  return {
    dir: { input: "src", output: outputDir(), includes: "_includes", data: "_data" },
    templateFormats: ["njk", "md"],
    markdownTemplateEngine: "njk",
    htmlTemplateEngine: "njk",
  };
}
