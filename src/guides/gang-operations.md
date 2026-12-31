---
title: All 39 gang operations
headline: Every Gang Operation, With Areas and Safe Codes
kicker: Robberies
seoTitle: "GTA 6 Gang Operations: All 39 Locations, Safe Codes and Key Valuables"
description: "All 39 illegal gang operations in GTA 6 with the area, the safe codes we know, the unique weapon, Standout car and watch inside each one, and how to get Pest Control. Filter by county and tick them off."
summary: All 39 illegal operations sorted by gang, with the area, safe codes and what's worth taking in each. Plus how to clear them and the trophy, cheat and 100% items they count toward.
order: 4
glow: pink
spoilerFree: true
updated: 2026-12-30
facts:
  - { k: Operations, v: "39", status: Reported }
  - { k: Groups, v: "8 gangs + other criminals", status: Reported }
  - { k: Trophy, v: "Pest Control", status: Confirmed }
  - { k: Safe codes, v: "16", status: Reported }
  - { k: 100% checklist, v: "All 39", status: Reported }
tldr:
  - "**There are 39 illegal operations**, split between eight gangs and a group of smaller outfits. The 100% checklist wants every one of them."
  - "**To find them:** open the map and filter **Robberies** (the money bag) › **Illegal Operations**. Ones you haven't been to show as *Robbery Opportunity*."
  - "**Safes:** where we know the code it's on the row. No code listed? Clear the place and crack the safe by hand, or blow it open with a sticky bomb."
  - "**An operation only counts once you've taken every key valuable.** Hover over its map icon to see the list."
  - "**Pest Control** needs one operation from each gang. Clearing 25 with your partner unlocks the **Pinhole** cheat."
faq:
  - q: "How many gang operations are there in GTA 6?"
    a: "39. Kolts & Associates and San4San have five each, Final Chapter four, the Kingfishers and the Guardia Brothers three each, and M7, La Polilla Negra and PTT Youngin$ two each. The other 13 belong to smaller outfits, grouped as other criminals."
  - q: "How do you find gang operations in GTA 6?"
    a: "On the map, filter Robberies (the money bag icon) and pick Illegal Operations. A place you haven't visited is labelled Robbery Opportunity; once you've been there it shows its own name and a yellow icon. Progress › Gangs shows how many you've found and cleared for each gang."
  - q: "What are the gang operation safe codes in GTA 6?"
    a: "Sunrise RV Park 6769, Kingpin Bowling 0300, La Cascara Motel 6969, Brooks Boatworks 6823, M7's Nova Auto Junkyard 7777, Palmer Fishing Warehouse 1886, Watson Bay Safehouse 1819, Farm Fix Meth Lab 2121, Biker Hideout 1982, Illegal Sneaker Trade 4124, JanJak's Garage 4444, Saber Shipping Yard 8046, Casa Guardia 1965, Saber Shipping Facility 1122, Leonida Carrier Warehouse 9256 and Chatfield Storage & Logistics 5800."
  - q: "Why doesn't a gang operation count as completed?"
    a: "You left a key valuable behind. Each operation has a short list of them, which you can see by hovering over its icon on the map: usually unique weapon variants, luxury watches and a safe with cash. Take all of them."
  - q: "How do you get the Pest Control trophy?"
    a: "Rob one illegal operation that belongs to each gang. Use Progress › Gangs to see which gangs you still need."
  - q: "Do gang operations respawn?"
    a: "Yes. A cleared operation is greyed out on the map for a while, then comes back and can be robbed again."
  - q: "Is the Ultimate Edition gang operation needed for 100%?"
    a: "No. The Ultimate Edition adds one extra operation for PTT Youngin$, the Illegal Goods Store. It isn't on the 100% checklist and the Gangs menu still counts two operations for that gang."
sources:
  - label: "PowerPyx: GTA 6 All Illegal Gang Operations Locations"
    url: "https://www.powerpyx.com/gta-6-all-illegal-gang-operations-locations/"
    note: "Read Nov 21, 2026 (modified Nov 20). Names, gangs and numbering, map filter, Robbery Opportunity label, Progress > Gangs, key valuables, respawn, Ultimate Edition store. See gangOps.json. Trusted source."
  - label: "Our trophy and cheat data"
    url: "/trophies/"
    note: "Pest Control text from the trophy list (Confirmed). Pinhole unlock from cheats.json (PowerPyx All Cheats)."
---

> **Note:** Each row lists the valuables worth naming: the unique weapon, the [Standout car](/vehicles/standouts/) and the [luxury watch](/collectibles/discovered-styles/). Most places have a safe as well, and it counts too. Check the map icon for the full list before you leave.

<div class="progress" data-progress="gangop:" data-total="{{ gangOps.total }}">
<div class="row"><span class="lab">Operations you've cleared</span><span class="pct"><span data-done>0</span> / {{ gangOps.total }} · <span data-pct>0%</span></span></div>
<div class="bar"><i></i></div>
</div>

<div class="chal-cats">
{%- for g in gangOps.groups %}
<a class="chal-cat" href="#{{ g.id }}" data-progress="gangop:{{ g.id }}:" data-total="{{ g.items.length }}"><span class="lab">{{ g.n }}</span><span class="pct"><span data-done>0</span>/{{ g.items.length }}</span><span class="bar"><i></i></span></a>
{%- endfor %}
</div>

<h2 id="how">How gang operations work</h2>

<ol class="cheat-steps">
<li><b>Find one.</b> On the map, filter <b>Robberies</b> (the money bag) › <b>Illegal Operations</b>. Places you haven't been to yet are marked <i>Robbery Opportunity</i>. Walk in and the icon turns yellow and shows the operation's name.</li>
<li><b>Check the valuables.</b> Hover over the icon on the map to see what's worth taking. It's usually a unique weapon variant or two, luxury watches and a safe with cash.</li>
<li><b>Take everything on that list.</b> Leave one valuable behind and the operation doesn't count as cleared, for the checklist or for this tracker.</li>
<li><b>Sell the drugs.</b> Operations often have narcotics lying around. Take them to a <a href="/guides/fences/">fence</a>; the 100% checklist wants $100,000 of narcotics fenced.</li>
<li><b>Keep count</b> under <b>Progress › Gangs</b> in the pause menu, which shows what you've found and cleared for each gang.</li>
</ol>

> **Tip:** Cleared operations come back. After a while the icon stops being grey and you can rob the place again, so a favourite one doubles as a steady earner. Doing one without killing anyone or being seen is also the quickest way to repair your [criminal profile](/guides/criminal-profile/#lower).

<h2 id="list">The list</h2>

<div class="finder">
<label class="vh" for="q-gangop">Search gang operations</label>
<input class="search" type="search" id="q-gangop" data-search="gangop" placeholder="Search 39 operations, areas or weapons" autocomplete="off">
<div class="filters" data-filter-group="gangop" role="group" aria-label="Filter gang operations">
<button type="button" class="fchip is-on" data-filter="*" aria-pressed="true">All</button>
<button type="button" class="fchip" data-filter="todo" aria-pressed="false">Not cleared</button>
<button type="button" class="fchip" data-filter="code" aria-pressed="false">Safe code known</button>
</div>
<div class="filters" data-filter-group="gangop" role="group" aria-label="Filter gang operations by region">
<span class="fchip-lab">By region</span>
{%- for r in gangOps.regions %}
<button type="button" class="fchip" data-filter="{{ r.id }}" aria-pressed="false">{{ r.n }}</button>
{%- endfor %}
</div>
</div>

<div class="trophies chal-list gangop-list" data-filter-list="gangop">
{%- for g in gangOps.groups %}
<h3 class="chal-h" id="{{ g.id }}" data-tags="head{% for i in g.items %} {{ i.region }}{% if i.code %} code{% endif %}{% endfor %}">{{ g.n }} <small>{{ g.items.length }} operation{% if g.items.length != 1 %}s{% endif %}</small></h3>
{%- for i in g.items %}
<label class="tr go-row{% if i.code %} has-code{% endif %}" data-track-row id="{{ i.id }}" for="go-{{ i.id }}" data-tags="{{ g.id }} {{ i.region }}{% if i.code %} code{% endif %}" data-text="{{ (i.name + ' ' + g.n + ' ' + (i.area or '') + ' ' + (i.where or '')) | lower }}{% for w in i.weapons or [] %} {{ w.name | lower }}{% endfor %}{% for c in i.cars or [] %} {{ c.n | lower }}{% endfor %}{% for w in i.watches or [] %} {{ w | lower }}{% endfor %}"><input class="cb" type="checkbox" id="go-{{ i.id }}" data-track="gangop:{{ g.id }}:{{ i.id }}" aria-label="Mark {{ i.name }} cleared"><div class="body"><div class="name">{{ i.name }}</div><div class="desc"><b>{{ i.area }}.</b>{% if i.where %} {{ i.where | md | safe }}{% endif %}</div>{% if i.weapons or i.cars or i.watches %}<span class="go-meta">{% for w in i.weapons or [] %}<a href="/guides/unique-weapons/#{{ w.id }}">{{ w.name }}</a>{% if not loop.last %}, {% endif %}{% endfor %}{% if i.weapons and (i.cars or i.watches) %}, {% endif %}{% for c in i.cars or [] %}<a href="{{ c.u }}">{{ c.n }}</a>{% if not loop.last %}, {% endif %}{% endfor %}{% if i.cars and i.watches %}, {% endif %}{% for w in i.watches or [] %}{{ w }} watch{% if not loop.last %}, {% endif %}{% endfor %}</span>{% endif %}</div><div class="side">{% if i.code %}<span class="go-code"><small>Safe</small>{{ i.code }}</span>{% else %}<span class="need">#{{ i.n }}</span>{% endif %}</div></label>
{%- endfor %}
{%- endfor %}
</div>

> **Note:** Ultimate Edition owners get one more PTT Youngin$ operation, the **Illegal Goods Store**. It's a bonus: it isn't on the 100% checklist and isn't counted here. More on what the edition adds on the [editions page](/guides/launch-guide/#editions).

<h2 id="exotic">Exotic Animals Front: the parrot's secret stash</h2>

The safe is what clears this one, but there's more money on the way out. Talk to the **parrot** inside and it blurts out a secret stash. It does that even if you've already emptied the safe. The stash is outside: by the yellow **generator** against the wall there's a small vent low down. Open it and take the cash.

On the map the place shows up as *Strange Noises* before you've been inside. It's also a good spot for the [Melee Combat](/guides/challenges/) challenge: take down five in a row with your fists or a bat.

{% mshots "exotic-animals", "map|Exotic Animals Front on the map, behind Three Sheets Liquor", "vent|The vent on the wall by the generator", "cash|The cash behind the vent" %}

<div class="vids own-vids">
{%- for v in ownVideos %}{% if v.job == "ops-exotic" %}{% set ov %}{% include "partials/own-video.njk" %}{% endset %}{{ ov | replace("\n", "") | safe }}{% endif %}{% endfor %}
</div>

<h2 id="shacks">Fishing Shacks: the island in Wetman Bay</h2>

Before you've been there, the map only shows a **Robbery Opportunity** that Donnie mentioned. There's no road, so take a boat, and stock up on body armor and ammo first. Shoot the two guards by the water before you land, then clear the shacks. The one valuable that counts is the **Kingfishers W-22**, in an open gun case on the kitchen counter in the main shack. Pick it up and the operation is cleared.

{% mshots "fishing-shacks", "map|The Kingfishers' island in Wetman Bay", "w22|The Kingfishers W-22 in its case in the kitchen", "boat|The island seen from the boat" %}

<div class="vids own-vids">
{%- for v in ownVideos %}{% if v.job == "ops-kingfishers" %}{% set ov %}{% include "partials/own-video.njk" %}{% endset %}{{ ov | replace("\n", "") | safe }}{% endif %}{% endfor %}
</div>

<h2 id="motel">Manatee Motel: the tiger and the sniper rifle</h2>

The motel is by the road on the edge of Grassrivers, and there's a waterway almost up to the door if you come by boat. You may run into a **loose tiger** here early on. That's a one-time encounter and doesn't clear the place: once it's over, the motel is an ordinary hideout with guards. What you need is the **Kingfishers Laird 350**, a sniper rifle in an open gun case on the counter in the room with the sink. We never got the chance for [Headshots](/guides/challenges/) here, so don't count on it for that.

{% mshots "manatee-motel", "map|Manatee Motel on the map, with the waterway to the northwest", "laird|The Kingfishers Laird 350 in its case" %}

<div class="vids own-vids">
{%- for v in ownVideos %}{% if v.job == "ops-manatee" %}{% set ov %}{% include "partials/own-video.njk" %}{% endset %}{{ ov | replace("\n", "") | safe }}{% endif %}{% endfor %}
</div>

<h2 id="palmer">Palmer Fishing Warehouse: everything upstairs</h2>

La Polilla Negra's warehouse sits on the southern tip of **Bobcat Key**, across from Watson Bay. Come by boat to the docks behind the northern building: there's a guard on them, so deal with him from the water first. All three valuables are on the upper floor of that building:

- The gold **La Polilla Negra KZ-59**, in a gun case by the window.
- The **safe**, code **1886**.
- The **Crowex Octane 'Elite'** watch, on the table with the lamp. It also counts as one of the [luxury watches](/collectibles/discovered-styles/).

{% mshots "palmer", "map|Palmer Fishing Warehouse on Bobcat Key", "kz59|The gold KZ-59 in its case by the window" %}

<div class="vids own-vids">
{%- for v in ownVideos %}{% if v.job == "ops-palmer" %}{% set ov %}{% include "partials/own-video.njk" %}{% endset %}{{ ov | replace("\n", "") | safe }}{% endif %}{% endfor %}
</div>

<h2 id="mill">Mill Station Radar Base: the lab in the ruin</h2>

The old radar station stands by the road in Grassrivers, just north of the bridge from Watson Bay. The guards wear body armor, so aim for the head. Two valuables count: the **Hostile Super400** shotgun on a shelf in the storage room, and the cash in the **office safe**, which has no code; break it open. Don't leave without the **Experimental Drug** in the lab, a permanent health boost. [How to get in, step by step](/guides/stat-boosts/#mill-station).

{% mshots "mill-station", "outside|The station seen from the road", "map|Mill Station on the map, north of Watson Bay", "indoor|Inside the building: we're in the storage room with the shotgun", "super400|The Hostile Super400 on the shelf" %}

<div class="vids own-vids">
{%- for v in ownVideos %}{% if v.job == "mill-station" %}{% set ov %}{% include "partials/own-video.njk" %}{% endset %}{{ ov | replace("\n", "") | safe }}{% endif %}{% endfor %}
</div>

<h2 id="rewards">Trophy, cheat and 100%</h2>

| What | Needs |
|---|---|
| **Pest Control** (trophy) | One operation from each gang |
| **Pinhole** (cheat) | 25 operations cleared with your partner |
| 100% checklist | All 39 cleared |
| **A Long Road** (trophy) | The whole 100% checklist |

<h2 id="more">Related</h2>

- [Robberies](/guides/activities-and-collectibles/#robberies): bank jobs, stick ups, Smash 'N' Grabs and vaults, with what 100% wants of each.
- [Fences](/guides/fences/): who buys the narcotics you find inside.
- [Unique weapons](/guides/unique-weapons/): the gold guns, including the ones inside these operations.
- [Money guide](/guides/money/), the [100% checklist](/guides/100-percent-checklist/), the [cheats](/guides/cheats/) and the [trophy list](/trophies/).
