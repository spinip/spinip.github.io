---
title: "Your speed is one path, not an average"
desc: "A CDN scheduler optimizes the average over millions of users; your machine sits on one path. See the domain's full candidate pool from your own chair, measure it, and pin the winner."
date: 2026-12-20
group: guides
order: 1
sub: "multi-CDN steering, seen from one chair"
---

A CDN scheduler has a big job: keep content fast for millions of users at once, across thousands of networks, and move traffic away from trouble before most of it notices. It does that job with health probes on well-connected backbone nodes, decisions rolled up across whole regions, and the patience of DNS TTLs. For the fleet of all users, that machinery is the right design.

Your machine is not the fleet. It sits on exactly one path: one ISP, one last mile, one BGP table. When that path is the interesting one, the number that matters to you is not published anywhere — but it is measurable, from your own chair, in about a minute. This guide shows how.

## Two answers, both correct

Take `cdn.jsdelivr.net`, a genuinely multi-CDN domain. Ask the local default resolver and you get one family of addresses — say the Fastly pool. Ask again over DoH with EDNS-client-subnet hints from different regions, and both families appear: Cloudflare and Fastly, each winning in some places.

Neither answer is wrong. The local resolver answers *which branch of the steering tree serves this subscriber*; the full DoH view answers *which providers serve this domain at all*. The catch is practical: an ordinary client only ever sees the first view. If your path to the family you were handed is the slow one today, retrying the same address just confirms it — while the alternative edges sit one query away, already deployed, already serving.

Steering also weighs things other than speed. Sponsored quotas, contractual tiers, capacity pricing — traffic moves to wherever the commercial terms point. That is legitimate operations answering *where is capacity well-priced*. It is a different question from *where are you fastest* — and that one, you can answer yourself.

## The measurement

SpinIP asks the domain's question the way the domain's own clients would: resolve over DoH with ECS hints, union the answers across rounds, then measure every candidate with a three-layer funnel — TCP connect (free), TLS handshake with the domain's own SNI (a few KB), and an HTTP download to rank throughput. Your DNS default is measured alongside, under the identical mode, as the baseline to beat.

```bash
spinip test cdn.jsdelivr.net --yml
```

```yaml
---
preset: "cdn.jsdelivr.net"
source: "doh"
probed: 6
resolved: 6
on: ["cloudflare", "fastly"]
baseline: { ip: "151.101.1.69", tls_ms: 43.11, ttfb_ms: 47.02, mbps: 0.61, colo: "SIN", http: 301 }
cdn: [{ name: "cloudflare", count: 2 }, { name: "fastly", count: 4 }]
rows:
  - { rank: 1, ip: "104.16.86.19", tls_ms: 38.20, ttfb_ms: 41.35, mbps: 0.94, colo: "SIN", http: 301, cdn: "cloudflare" }
  - { rank: 2, ip: "151.101.1.69", tls_ms: 43.11, ttfb_ms: 47.02, mbps: 0.61, colo: "SIN", http: 301, cdn: "fastly" }
  # ... four more rows, every candidate the domain actually has
```

How to read it:

- `on` is the membership answer, computed over the full pool: which CDNs serve this domain. It never depends on any preference you set — facts about the domain stay whole.
- `baseline` is your DNS default, measured the same way as everything else. The comparison is like-for-like.
- Every row carries its `http` status. Here `301` on every row is the domain saying "the root path redirects" — visible, not mysterious, and the ranking falls back to handshake latency, which is exactly what it should do under a redirect.
- Candidates that answer nothing are listed with the layer where they stopped — see [field guide 4](/blog/2026-12-20-attribute-by-layer/).

## Choosing a family: `--prefer`

When you want one family — say your volume is free on Cloudflare — `--prefer` filters the race before it starts:

```bash
spinip test cdn.jsdelivr.net --prefer cloudflare
# note: prefer cloudflare: kept 2/6 candidates
# on: ["cloudflare", "fastly"]   <- still the full pool
```

Preference decides who enters the race; measurement still decides who wins it. If the preferred family has no candidates in today's answers, the run ranks everyone and says so in the note — the resolver only gave what it gave. And if the preference loses to your baseline, the verdict line says that too: you keep the measurement, not the wish.

## What you get

- The domain's whole candidate pool, measured from your machine, in about a minute.
- A like-for-like verdict against your DNS default.
- An action: `sudo spinip apply` pins the winner into `/etc/hosts` between SpinIP's own markers; `spinip clean` returns you to DNS whenever you want. [What a pin does and does not change](/blog/2026-12-20-pin-what-you-measured/) has the details.

## Keep reading

- [Traffic follows billing, not geography](/blog/2026-12-20-traffic-follows-billing/) — when the interesting part is the route, not the edge.
- [Metered links](/blog/2026-12-20-metered-links-few-mb/) — the same ranking for a constant few MB.
- [Designing for one machine](/blog/2026-12-20-designing-for-one-machine/) — the design notes behind this workflow.

<div class="more">
  <a href="https://spinip.github.io/">Try SpinIP — speed-pin the fastest edge IPs</a>
</div>
