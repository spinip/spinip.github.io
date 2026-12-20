---
title: "Your packets cross an ocean for no reason — pick the range that stays local"
desc: "The CDN has a datacenter in your city and your traffic still arrives from another continent. Scan the provider's whole published space with real handshakes and pin the range that is peered next to you."
date: 2026-12-20
group: guides
order: 2
---

You pay for a fast connection and get a slow one. The provider's datacenter is in your city; the responses still arrive from Miami, Frankfurt or Singapore. Nothing is broken — the route your ISP bought for that address is simply a long one, and you have no say in it.

You already know why you don't fix it: DNS only picks *which edge*, never *which route*, and nobody publishes a list of "the ranges that stay local".

SpinIP finds them for you, by asking every address the provider announces.

## Ask every announced address, from your chair

Anycast means a provider announces the same address space from many datacenters, and those announcements are a knob it can turn per range. So two ranges of the same provider can land differently: the one your resolver hands you may ride the long haul while a sibling range is peered at your local exchange.

```bash
spinip check cloudflare --yml
```

```yaml
---
preset: "cloudflare"
source: "scan"
probed: 60
baseline: { ip: "104.17.9.19", tls_ms: 244.10, ttfb_ms: 249.87, mbps: 1.02, colo: "MIA", http: 200 }
rows:
  - { rank: 1, ip: "104.16.86.19", tls_ms: 12.55, ttfb_ms: 15.30, mbps: 6.11, colo: "SIN", http: 200 }
  - { rank: 2, ip: "104.16.85.19", tls_ms: 13.10, ttfb_ms: 16.02, mbps: 5.87, colo: "SIN", http: 200 }
```

Read the `colo` column across the rows: the same provider, the same city, two continents. The difference is a routing decision made far from you — and it is worth tens of megabytes per second.

## Pin the ones that answered from your side

```bash
sudo spinip apply    # pin the winners
spinip check         # one handshake per host to verify
spinip clean         # back to DNS whenever you want
```

## What you walk away with

- The locally-peered range your default answer was never handing you.
- The same benefit for every domain that rides that range.
- A check cheap enough to re-run when routes change — because routes do change.

**Honest limits.** This works where the provider spreads service across many ranges; Cloudflare is the canonical case. A provider concentrated on a few ranges offers few alternates, and if they all ride the same physical haul, a different address buys you little. The scan reports what it found either way — and when the answer is "switch provider", that is still the fact you needed.

Next: [the same scan on a metered link costs a few photos' worth of data](/blog/2026-12-20-metered-links-few-mb/).

<div class="more">
  <a href="https://spinip.github.io/">Try SpinIP — speed-pin the fastest edge IPs</a>
</div>
