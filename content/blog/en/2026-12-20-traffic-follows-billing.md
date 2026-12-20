---
title: "Traffic follows billing, not geography"
desc: "The CDN has a datacenter in your city and your packets still cross an ocean. Routes follow pricing; scanning the provider's whole published space finds the locally-peered sibling range."
date: 2026-12-20
group: guides
order: 2
sub: "routing, settlement, and the sibling range next door"
---

On a map, your packets should take the short way. On the internet, routes follow pricing. The handful of Tier-1 networks hand traffic to each other for free; everyone else pays for transit. In regions where local cross-border capacity is expensive, a smaller ISP's economical move is a dedicated haul to a far exchange — Miami for parts of South America, Frankfurt or Singapore for parts of Asia and the Middle East — where everything international meets a cheap Tier-1 at once.

None of that is a story about your CDN. It is a story about the path your CDN's address takes to reach you.

## What it looks like from your desk

The provider has a datacenter in your city. Its traffic still arrives from another continent. You can see where you actually landed: response headers carry a colo or site code, and SpinIP prints one per candidate — `colo: "MIA"`, `colo: "FRA"`, `colo: "SIN"`.

Two decisions are in play, and neither of them consults a map:

- **DNS** decides which edge address you get.
- **BGP** decides which route carries your packets to it.

So "the CDN is in my city" was never a statement about your packets — it is a statement about where capacity exists. The packets are wherever the routing table puts them.

## The opening

Anycast means a provider announces the same address space from many datacenters, and BGP announcements are a steering knob it can turn per range. Different ranges of the same provider can therefore land differently: the range your resolver hands out may ride the long haul, while a sibling range is peered at your local exchange.

Scanning the provider's whole published space with real handshakes surfaces those ranges by construction. You are not guessing which subnet is local — you are asking every announced address, from your own chair.

## The measurement

```bash
spinip check cloudflare --yml
```

```yaml
---
preset: "cloudflare"
source: "scan"
probed: 60
resolved: 24
baseline: { ip: "104.17.9.19", tls_ms: 244.10, ttfb_ms: 249.87, mbps: 1.02, colo: "MIA", http: 200 }
rows:
  - { rank: 1, ip: "104.16.86.19", tls_ms: 12.55, ttfb_ms: 15.30, mbps: 6.11, colo: "SIN", http: 200 }
  - { rank: 2, ip: "104.16.85.19", tls_ms: 13.10, ttfb_ms: 16.02, mbps: 5.87, colo: "SIN", http: 200 }
  # ... the same provider, a different range, a different continent
```

Read the `colo` column across the rows. The same provider, the same city, the same client — and two continents in the table. The difference is a routing decision made far from you, and it is worth tens of megabytes per second.

Then act on the measurement:

```bash
sudo spinip apply    # pin the winners that answered from your side
spinip check         # verify with one handshake per host
spinip clean         # hand the traffic back to DNS whenever you want
```

## What a scan cannot change

Honest limits, so you know what you are buying:

- This works where the provider spreads service across many anycast ranges — Cloudflare is the canonical case.
- A provider concentrated on a few ranges offers few alternates; when those all ride the same physical haul, a different address in the range buys you little.
- When that is the case, the scan says so. A ranking that reports the shape of the provider's space is still the fact you needed — and often the answer is "switch provider", which no amount of pinning substitutes for.

## What you get

- The locally-peered range the default answer was not handing you.
- A verdict per range, not per domain: whichever of your domains rides that range gets the same benefit.
- A repeatable check — routes change, and the check is cheap.

## Keep reading

- [Your speed is one path, not an average](/blog/2026-12-20-your-path-not-the-average/) — the multi-CDN view behind any single ranking.
- [Metered links](/blog/2026-12-20-metered-links-few-mb/) — running this scan on a per-GB connection.
- [Designing for one machine](/blog/2026-12-20-designing-for-one-machine/) — the design notes behind this workflow.

<div class="more">
  <a href="https://spinip.github.io/">Try SpinIP — speed-pin the fastest edge IPs</a>
</div>
