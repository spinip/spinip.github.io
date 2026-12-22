---
title: "Your traffic crosses an ocean for no reason — switch ranges, 244 ms → 12 ms"
desc: "The CDN has a datacenter in your city and your packets still arrive from another continent. Ask every address the provider announces and pin the range that stays local."
date: 2026-12-20
group: guides
order: 2
persona: |
  初级：知道慢、但不知道为什么的人
  高级：懂 BGP 与互联，想知道哪段地址在本地互联
goal: "让读者跑一次 spinip check cloudflare，把本地互联的那段钉住"
audience_now: "跨洋绕路的用户"
value: "延迟从 244ms 降到 12ms"
---

The CDN has a datacenter in your city and your traffic still arrives from another continent. SpinIP samples the ranges the provider announces (one address per /24, up to 2000 per provider) and finds the range that stays local.

## Every address the provider announces, asked from your chair

Anycast means a provider announces the same address space from many datacenters, and those announcements are a knob it can turn per range. So two ranges of the same provider can land differently: the one your resolver hands you may ride the long haul while a sibling range is peered at your local exchange.

```bash
spinip check cloudflare --yml
```

> Output below is abridged — a full section also carries `path`, `scanned_at` and `aliases`; `spinip --yml` prints them all.

```yaml
---
preset: "cloudflare"
source: "scan"
probed: 1986
baseline: { ip: "104.17.9.19", tls_ms: 244.10, ttfb_ms: 249.87, mbps: 1.02, colo: "MIA", http: 200 }
rows:
  - { rank: 1, ip: "104.16.86.19", tls_ms: 12.55, ttfb_ms: 15.30, mbps: 6.11, colo: "SIN", http: 200 }
  - { rank: 2, ip: "104.16.85.19", tls_ms: 13.10, ttfb_ms: 16.02, mbps: 5.87, colo: "SIN", http: 200 }
```

Read the `colo` column across the rows: the same provider, the same city, two continents. The difference is a routing decision made far from you — and it is worth tens of megabytes per second.

## Pin the ones that answered from your side of the ocean

```bash
sudo spinip apply    # pin the winners
spinip check         # one handshake per host to verify
spinip clean         # back to DNS whenever you want
```

## What this buys you

- The locally-peered range your default answer was never handing you.
- The same benefit for every domain that rides that range.
- A check cheap enough to re-run when routes change — because routes do change.

**Honest limits.** This works where the provider spreads service across many ranges; Cloudflare is the canonical case. A provider concentrated on a few ranges offers few alternates, and if they all ride the same physical haul, a different address buys you little. The scan reports what it found either way — and when the answer is "switch provider", that is still the fact you needed.

Next: [the same scan on a metered link costs a few photos' worth of data](/blog/2026-12-20-metered-links-few-mb/).

<div class="more">
  <a href="https://spinip.github.io/">Try SpinIP — speed-pin the fastest edge IPs</a>
</div>
