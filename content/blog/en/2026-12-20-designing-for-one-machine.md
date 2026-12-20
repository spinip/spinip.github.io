---
title: "Designing for one machine"
desc: "Design notes, on the record before the code: a metered measurement mode, a provider preference that never bends facts, and failure attribution by layer."
date: 2026-12-20
group: notes
order: 6
sub: "design notes, on the record before the code"
---

Every CDN scheduler — GSLB, smart DNS, traffic steering, whatever the vendor calls it — optimizes an *average*. Health probes sit on backbone nodes; decisions roll up thousands of users; demotion waits out DNS TTLs. A single machine does not experience the average. It experiences one path: one ISP, one last mile, one BGP table.

Four common networks sit in the gap between the two, and this batch was designed for them. The scenarios have their own field guides, where the stories and the measurements live:

1. [Your speed is one path, not an average](/blog/2026-12-20-your-path-not-the-average/) — multi-CDN steering, seen from one chair.
2. [Traffic follows billing, not geography](/blog/2026-12-20-traffic-follows-billing/) — the settlement detour, and the locally-peered sibling range.
3. [Metered links: a full ranking for a few MB](/blog/2026-12-20-metered-links-few-mb/) — Starlink, hotspots, and a constant ceiling.
4. [Attribute by layer, then move the traffic](/blog/2026-12-20-attribute-by-layer/) — one degraded point of presence and a triage in seconds.

What follows is the ledger: the reasoning committed before the code, so the implementation can be checked against it. [What the meters said](/blog/2026-12-20-what-the-meters-said/) settles the difference.

## The design decisions, on the record

1. **`--lite` is a mode of measurement, not a flag on behavior.** Same funnel, same ranking keys, same verbs; only the download window changes. One code path stays honest about what it measured, instead of two products that disagree.

2. **`--prefer <provider>` filters candidates *before* the funnel, not results after it.** Preference decides who enters the race; measurement still decides who wins it. If the preferred provider has no candidates in today's DNS answers, SpinIP falls back to ranking everyone and says so in the note — the resolver only gave what it gave. And the "who serves this domain" answer (`on:`) is still computed over the full pool: facts about the domain must not bend to your preference. `--prefer` applies to domain tests; with named presets it is rejected at parse time (a preset already *is* a provider).

3. **Attribution reports layers, never guesses.** Each failure is labeled with the layer that observed it and the reason that layer can defend — TCP unreachable, TLS refused, certificate mismatch, HTTP answer without a first byte. Nothing downstream is invented from upstream silence.

4. **Units follow the bill.** A promise about traffic is written in online bytes — the unit a metered user pays for — not in payload arithmetic. The help text says "a few MB on the wire" because that is what the interface counters measured.

5. **Statuses ride on every row.** The status line is already parsed while reading headers; it now gets printed, so a throughput column that reads low carries its own explanation.

6. **What is deliberately not in this batch**, each staged with its reason: BGP-prefix-uniform sampling (research, measurable but not rushed); OS metered-connection auto-detection (needs per-OS plumbing; a flag is honest enough for now); rescans triggered by egress-IP change (service-mode work); curated download-domain presets (every domain must be individually verified for CDN ownership and switchability first — an unverified preset would be a promise without evidence).

## FAQ

**Does `--lite` change who wins?**
It can, slightly, in throughput ordering — a 64 KB burst rate is noisier than a two-second window. Handshake and TTFB ordering is unaffected, and drift-class problems (the reason the mode exists) are decided by exactly those columns. Lite and full measurements never share a cache entry, so a mode switch never silently rewrites history.

**Can `--prefer` pin me to a slower provider?**
It can restrict the race to a provider that loses — that is what a preference means. It cannot hide that fact: the dns-default baseline is still measured, the verdict line still compares, and if the preferred provider has zero candidates the run falls back to the full pool and says why.

**Why report failure layers instead of retrying harder?**
Because the failure is information. A TCP-dead candidate and an SNI-refused edge imply opposite next actions — one is a routing problem, the other a configuration boundary. Retrying blurs them; attribution hands the decision to the person who can make it.

**When is the full two-second window worth the bytes?**
When you are pinning and throughput is the point — an unmetered link preparing an `apply`, or a one-off deep measurement. Daily drift checks on a metered link are exactly what `--lite` is for.

## Keep reading

- [What the meters said](/blog/2026-12-20-what-the-meters-said/) — the same decisions, settled against real counters.
- [Pin what you measured](/blog/2026-12-20-pin-what-you-measured/) — the safety model around the write.

<div class="more">
  <a href="https://spinip.github.io/">Try SpinIP — speed-pin the fastest edge IPs</a>
</div>
