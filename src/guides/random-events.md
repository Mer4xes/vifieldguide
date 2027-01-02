---
title: Random events
headline: "Random Events: Stop or Drive On?"
kicker: Random events
seoTitle: "GTA 6 Random Events: Which Ones to Stop For, Best Choices and Rewards"
description: "The GTA 6 random events worth stopping for, area by area: what you see, which choice to make and what you get, from the hunting accident and the Hunter's Laird 350 to Alan's missing wife, Gene, the Sahara driver and the zoo truck. With a tick list."
summary: Somebody shouts at the roadside. Do you stop? What the events you run into are about, which choice we'd make and what you walk away with.
order: 5
glow: gold
spoilerFree: true
updated: 2026-12-30
image: /assets/img/full/act-offroad.webp
facts:
  - { k: Map marker, v: "None", status: Reported }
  - { k: Finished events, v: "Don't come back", status: Reported }
  - { k: Needed for 100%, v: "No", status: Reported }
  - { k: How to spot them, v: "Listen, then Focus", status: Reported }
tldr:
  - "**Decide early.** If you drive past after the first line, the event comes back later. If you stop, watch and then leave, you'll see it less often."
  - "**A finished event is finished.** It doesn't come back, so save before you choose if the reward matters to you."
  - "**Best early one:** the [hunting accident](#hunters). Drive the wounded hunter to the hospital and you get a unique sniper rifle."
  - "**Best for 100%:** [Gene, the naked man](#gene). His watch is one of the discovered styles."
  - "**The list grows** as we meet more of them in our own playthrough."
faq:
  - q: "Do random events count for 100% in GTA 6?"
    a: "No, they aren't on the 100% checklist. One of them helps anyway: cover for Gene, the naked man, and he gives you a luxury watch that counts as a discovered style. The alien encounter also gives a trophy."
  - q: "Do random events come back in GTA 6?"
    a: "Not once you've finished them. If you drive past after the first line, the event can turn up again later. If you stop to watch and then leave, it becomes rarer."
  - q: "How do you find random events in GTA 6?"
    a: "They have no marker on the map. Listen for shouting, gunshots and sirens, then use Focus (L3 + R3) to see where it comes from. Many of them have several possible spots, so if nobody is there, drive away and try again later."
  - q: "How do you get the Hunter's Laird 350 in GTA 6?"
    a: "Find the two hunters who have had an accident, on the dirt roads and in the woods outside the towns. Offer to help, fetch their pickup, drive them to the hospital, and the rifle is yours at the end."
sources:
  - { label: "Game Rant: Hunter's Laird 350", url: "https://gamerant.com/gta-6-hunters-laird-350-sniper-rifle-location/", note: "Read Dec 30, 2026. Todd and Paul, Manifest Canyon cabin, help or decline, outcomes, rifle left at the hospital, killing Paul hurts the profile." }
  - { label: "Game Rant: Sahara driver, Alan's red truck", url: "https://gamerant.com/gta-6-sahara-delivery-driver-random-encounter-package-location/", note: "Search extracts, Dec 30, 2026. Chapter 3, three packages, positive profile; Janet, La Medusa, Dolphin Dr." }
  - { label: "MetaForge: all random encounters", url: "https://metaforge.app/gta-6/gta-6-random-encounters-carjacker-dumpster-lawyer", note: "Read Dec 30, 2026 (updated the same day). 59 encounters; the hunters have 11 spots, 6 AM to 6 PM (one source, left out)." }
  - { label: "GTA-Top and GTAScoop", url: "https://gta-top.com/en/gta-6/random-events", note: "Read Dec 30, 2026. Both give the same rule for how events come back, and both say they don't count for 100%. Left out because sources disagree or only one gives it: merman (reward and place), Gary the alligator, the crashed drug plane (random event or fixed wreck), the tow truck Tempesta (place), Tootsie the cow, the burned man lawsuit (sums)." }
  - { label: "Hauk's own play", url: "", note: "Dec 15 and 30, 2026: the Sahara deliveries block other missions until they're done; filmed the hunters off Cicada Ave south of Hamlet in Chapter 1 (help chosen: Todd shoots Paul on the way, rifle and +3% Focus at the hospital)." }
jump: true
jumpLabels: {"keys": "The Keys", "country": "Country roads", "any": "Anywhere"}
---

Random events have no marker. You hear them before you see them: a shot, a scream, somebody waving at the side of the road. These are the ones we think you should know about before you decide, with our own call on each. Tick them off as you go.

<div class="progressbox" data-progress="#revent-list">
<div class="row"><span class="lab">Random events</span><span class="pct"><span data-done>0</span> / {{ randomEvents.items | length }} · <span data-pct>0%</span></span></div>
<div class="bar"><i></i></div>
</div>

<div id="revent-list">
{%- for a in randomEvents.areas %}
<h2 id="{{ a.id }}">{{ a.name }}</h2>

<div class="trophies chal-list lab-list revents">
{%- for i in randomEvents.items | where("area", a.id) %}
<div class="rev-item" id="{{ i.id }}">
<label class="tr" data-track-row for="rev-{{ i.id }}"><input class="cb" type="checkbox" id="rev-{{ i.id }}" data-track="{{ i.track or ('revent:' + i.id) }}"><div class="body"><div class="name">{{ i.name }}</div><div class="desc"><b>{{ i.where }}</b> {{ i.see }}</div><div class="rev-call"><span class="rev-v rev-{{ i.v }}">{{ randomEvents.verdicts[i.v] }}</span>{% if i.miss %} <span class="rev-v rev-miss">One chance</span>{% endif %} {{ i.best | md | safe }}{% if i.url %} <a class="more" href="{{ i.url }}">{% if i.url == "/shops/" %}See the clothes{% else %}Step by step{% endif %} →</a>{% endif %}{% if i.video %} <a class="more" href="https://www.youtube.com/watch?v={{ i.video[0] }}&amp;t={{ i.video[1] }}s" target="_blank" rel="noopener">▶ Video</a>{% endif %}</div></div><div class="side"><span class="need">{{ i.get }}</span></div></label>
{%- if i.shots %}{% mshots "yard-sale", "map|The yard sale, a short walk from Jason's house", "place|The blue canopy, with Ms. Sharleen in the armchair" %}{% endif %}
{%- if i.id == "hamlet-storage" %}{% mshots "hamlet-storage", "case|The open weapon case with the sawed-off, next to the TV" %}{% endif %}
{%- if i.out %}<details class="spoiler"><summary><span class="sp-tag">Spoiler</span><span class="sp-what">How each choice ends</span><span class="sp-hint">Tap to reveal</span></summary><div class="sp-body">{% for o in i.out.split("\n\n") %}<p>{{ o | md | safe }}</p>{% endfor %}</div></details>{% endif %}
</div>
{%- endfor %}
</div>
{% endfor %}
</div>

> **Note:** Some ticks are shared with other lists, such as [unique weapons](/guides/unique-weapons/) and [discovered styles](/collectibles/discovered-styles/), when the event gives you something that is already there.

<h2 id="videos">On video</h2>

<div class="vids own-vids">
{%- for v in ownVideos %}{% if v.event %}{% set ov %}{% include "partials/own-video.njk" %}{% endset %}{{ ov | replace("\n", "") | safe }}{% endif %}{% endfor %}
</div>

<h2 id="more">Related</h2>

<div class="cards two">
<a class="card link" href="/guides/secret-missions/"><span class="pin">Secrets</span><h3>Secret missions</h3><p>Seven longer ones without a marker, step by step.</p></a>
<a class="card link" href="/guides/mysteries/#aliens"><span class="pin">Chapter 2 on</span><h3>The alien secret</h3><p>The one random encounter with a trophy.</p></a>
<a class="card link" href="/guides/criminal-profile/"><span class="pin">Choices</span><h3>Criminal profile</h3><p>What helping people and hurting them does to you.</p></a>
<a class="card link" href="/guides/fences/"><span class="pin">Money</span><h3>Fences</h3><p>Where to sell what you find in somebody's trunk.</p></a>
</div>
