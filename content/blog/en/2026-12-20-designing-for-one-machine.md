---
title: "Why we built a metered mode, a provider filter and layer attribution"
desc: "Three features, four real networks. The reasoning is on record before the code, so you can check the implementation against it — and see what we left out."
date: 2026-12-20
group: notes
order: 7
persona: |
  初级：想知道这工具为什么长这样
  高级：要核对我们有没有按设计落地
goal: "让读者相信我们的设计是提前想清楚的"
audience_now: "技术读者"
value: "设计写在代码之前，可逐条核对"
---

Every CDN scheduler optimizes an average; a single machine lives on one path. This batch was built for four networks that live in that gap:

1. [Your CDN is fast for everyone but you](/blog/2026-12-20-your-path-not-the-average/) — multi-CDN steering seen from one chair.
2. [Your packets cross an ocean for no reason](/blog/2026-12-20-traffic-follows-billing/) — routing detours and the locally-peered sibling range.
3. [Metered links](/blog/2026-12-20-metered-links-few-mb/) — a full ranking for a constant few MB.
4. [Attribution by layer](/blog/2026-12-20-attribute-by-layer/) — one degraded point of presence, triaged in seconds.

What follows is the ledger: the reasoning committed before the code, so the implementation can be checked against it. [What the meters said](/blog/2026-12-20-what-the-meters-said/) settles the difference.

## A mode of measurement, not a lesser version

`--lite` keeps the same funnel, the same ranking keys and the same verbs; only the download window changes. One code path stays honest about what it measured, instead of two products that disagree.

## Preference decides who races, never who wins

`--prefer <provider>` filters candidates *before* the funnel, not results after it. If the preferred provider has no candidates in today's answers, the run ranks everyone and says so. And the "who serves this domain" answer (`on:`) is still computed over the full pool — facts about the domain must not bend to your preference. With a named preset it is rejected at parse time: a preset already *is* one provider.

## Layers, never guesses

Each failure is labelled with the layer that observed it and a reason that layer can defend — TCP unreachable, TLS refused, certificate mismatch, HTTP answer without a first byte. Nothing downstream is invented from upstream silence.

## The promise is written in the unit your bill uses

A promise about traffic is written in online bytes — what a metered user pays for — not in payload arithmetic. The help text says "a few MB on the wire" because that is what the interface counters measured.

## Statuses travel with every row

The status line was already parsed while reading headers; it now gets printed, so a throughput column that reads low carries its own explanation.

## What we deliberately left out — and what we added later

- **BGP-prefix-uniform sampling** — research, measurable but not rushed.
- **OS metered-connection auto-detection** — needs per-OS plumbing; a flag is honest enough for now.
- **Rescans triggered by egress-IP change** — service-mode work.
- **Curated download-domain presets** — **we shipped this later**: the built-in library (`spinip site`) holds 8 hosts, each verified to return a body. Unverified domains still get no preset — a promise without evidence is not a preset.

## FAQ

**Does `--lite` change who wins?**
Slightly, in throughput ordering — a 64 KiB burst rate is noisier than a two-second window. Handshake and TTFB ordering is unaffected, and drift-class problems are decided by exactly those columns. Lite and full measurements never share a cache entry.

**Can `--prefer` pin me to a slower provider?**
It can restrict the race to a provider that loses — that is what a preference means. It cannot hide it: the baseline is still measured, the verdict still compares, and an empty preference falls back to the full pool with a note.

**Why report failure layers instead of retrying harder?**
Because the failure is information. A TCP-dead candidate and an SNI-refused edge imply opposite next actions. Retrying blurs them; attribution hands the decision to the person who can make it.

**When is the full two-second window worth the bytes?**
When you are pinning and throughput is the point. Daily drift checks on a metered link are exactly what `--lite` is for.

<div class="more">
  <a href="https://spinip.github.io/">Try SpinIP — speed-pin the fastest edge IPs</a>
</div>
