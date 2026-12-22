---
title: "Downloading like a snail while the colleague next to you flies? Swap the IP — 10× faster."
desc: "You were handed one address out of many, and it is the slow one. SpinIP really downloads from every candidate on your own machine and pins the fastest — measured up to 10× faster."
date: 2026-12-20
group: guides
order: 1
persona: |
  初级：下载慢的人，不懂 DNS，只知道慢
  高级：运维 / 折腾党，想知道它到底走哪台边缘
goal: "让读者现在就跑一次 spinip test，把最快的那台钉住"
audience_now: "下载慢的人"
value: "同一个下载，带宽最高飙 10 倍"
---

Some sites load instantly for your friends and crawl for you. SpinIP shows you every edge that domain actually has, measures them from your machine with real traffic, and pins the fastest one.

## You were handed one edge. Here are all the others

A multi-CDN domain answers with different edges depending on who asks. Your resolver shows you one family. Ask over DoH with client-subnet hints from several regions and both families show up — Cloudflare and Fastly, each winning somewhere. Both answers are correct; they answer different questions. The one you never get to see is the one that could have been fast for you.

```bash
spinip test cdn.jsdelivr.net --yml
```

> Output below is abridged — a full section also carries `path`, `scanned_at` and `aliases`; `spinip --yml` prints them all.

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

Here is the same thing on a real machine, pinned against the DNS default:

```text
cloudflare — top 15 edge IPs · 1986 candidates probed · just now
  ├─ ⚡ best 172.64.152.175     109ms   13.3Mb/s SIN
  ├─ alt    172.64.146.214     121ms   12.6Mb/s SIN
  ├─ alt    172.64.158.124     113ms   12.3Mb/s SIN
  └─ 🌐 dns 162.159.140.220    413ms    3.1Mb/s FRA
  … 12 more edges · -V for the full table
  ⚡ pinned vs dns default · tls 3.8× faster (109 vs 413 ms) · bandwidth 4.3× more (13.3 vs 3.1 Mb/s)
```

That is a real run from this machine on 2026-12-22 (mainland China): **4.3×**. Note where the DNS default landed this time — **FRA**. Where it lands decides the multiplier.

The biggest one was bunny, measured on a GitHub Actions runner:

```text
bunny — top 15 edge IPs
  ⚡ pinned vs dns default · tls 9× faster (18 vs 171 ms) · bandwidth 11.5× more (40.4 vs 3.5 Mb/s)
```

**3.5 → 40.4 Mb/s** — that is where the 10× in the title comes from. The multiplier depends on which address DNS handed you and on what the network was doing that minute; spinip speaks for your path, not for a number.

The same build, measured on a GitHub Actions runner (Azure centralus), gave jsDelivr with a path: bandwidth **257.5 → 321.7 Mb/s (1.25×)**.

A smaller multiple than the home link, because that runner's DNS was already handed a decent edge — **when the address DNS gives you is already good, pinning buys you only the difference**. Another network, another set of numbers; that is the point: you are measuring your own path.

## Want one CDN only? It still has to win on speed

```bash
spinip test cdn.jsdelivr.net --prefer cloudflare
# note: prefer cloudflare: kept 2/6 candidates
# on: ["cloudflare", "fastly"]   <- the membership answer stays whole
```

Preference decides who enters the race; measurement still decides who wins it. If the preferred family has no candidates today, the run ranks everyone and says so. If it loses to your default, the verdict says that too — you get the measurement, not the wish.

## Pin it, and keep a way back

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
