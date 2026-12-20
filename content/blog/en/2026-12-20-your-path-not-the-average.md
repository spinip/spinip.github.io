---
title: "Your CDN is fast for everyone but you — pin the edge that's fast for your machine"
desc: "The edge your resolver handed you is one of many. See the whole candidate pool from your own chair, measure it with real traffic, and pin the winner. About a minute, no daemon."
date: 2026-12-20
group: guides
order: 1
---

Some pages load in a blink for your friends and crawl for you. Same site, same CDN, same day. Nothing is broken — you were simply handed one edge out of many, and yours happens to be the slow one from your network.

You already know why you don't fix it: you can't see the other edges, you can't prove which one is faster, and you can't change what DNS gives you without breaking something.

SpinIP removes all of it.

## See the whole pool your domain actually has

A multi-CDN domain answers with different edges depending on who asks. Your resolver shows you one family. Ask over DoH with client-subnet hints from several regions and both families show up — Cloudflare and Fastly, each winning somewhere. Both answers are correct; they answer different questions. The one you never get to see is the one that could have been fast for you.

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
rows:
  - { rank: 1, ip: "104.16.86.19", tls_ms: 38.20, ttfb_ms: 41.35, mbps: 0.94, colo: "SIN", http: 301, cdn: "cloudflare" }
  - { rank: 2, ip: "151.101.1.69", tls_ms: 43.11, ttfb_ms: 47.02, mbps: 0.61, colo: "SIN", http: 301, cdn: "fastly" }
```

`baseline` is what DNS gave you, measured the same way as everything else. The rows are what else was on offer. The gap between them is what you have been paying for nothing.

## Keep the family you want, still let measurement decide

```bash
spinip test cdn.jsdelivr.net --prefer cloudflare
# note: prefer cloudflare: kept 2/6 candidates
# on: ["cloudflare", "fastly"]   <- the membership answer stays whole
```

Preference decides who enters the race; measurement still decides who wins it. If the preferred family has no candidates today, the run ranks everyone and says so. If it loses to your default, the verdict says that too — you get the measurement, not the wish.

## Pin the winner, and keep a way back

```bash
sudo spinip apply    # write the winner between SpinIP's own markers
spinip clean         # hand everything back to DNS, any time
```

One line in `/etc/hosts`. No daemon, nothing resident, nothing to uninstall. [What a pin does and does not change](/blog/2026-12-20-pin-what-you-measured/) has the safety model in full.

## What you walk away with

- The edge that is fastest **from your machine**, measured with real traffic — TCP, a TLS handshake with the domain's own SNI, an HTTP download.
- A number you can re-check whenever the network changes.
- A one-command way back to the way things were.

Next: [your traffic may be crossing an ocean for no reason](/blog/2026-12-20-traffic-follows-billing/).

<div class="more">
  <a href="https://spinip.github.io/">Try SpinIP — speed-pin the fastest edge IPs</a>
</div>
