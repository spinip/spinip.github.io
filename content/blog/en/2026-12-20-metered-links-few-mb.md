---
title: "On a metered link, rank every edge for the price of a few photos"
desc: "Starlink, hotspots, per-GB plans: a full edge ranking costs a constant few MB on the wire, whatever your link speed. The columns that decide distance questions are measured at full fidelity."
date: 2026-12-20
group: guides
order: 3
---

On a metered connection, every "which server is fastest" question comes with a price tag. The usual answer — download a big file and see — can cost you a movie's worth of data before it tells you anything.

You already know why tools don't offer a cheaper path: the download is what ranks speed, so everyone measures with a big download.

SpinIP keeps the measurement and caps the download.

## The numbers that decide your case are free

What actually goes wrong on satellite and long-haul links is **distance**, not bandwidth: the 40 ms handshake that becomes 250 ms when your traffic lands on another continent's ground station. Distance shows up in the TLS handshake and the time to first byte with total clarity. The two-second download exists to rank throughput — and throughput is not what your case is about.

```bash
spinip check cloudflare --lite --force --yml
```

```yaml
---
preset: "cloudflare"
source: "scan"
probed: 15
baseline: { ip: "104.17.9.19", tls_ms: 244.10, ttfb_ms: 249.87, mbps: 1.02, colo: "MIA", http: 200 }
rows:
  - { rank: 1, ip: "104.16.86.19", tls_ms: 12.55, ttfb_ms: 15.30, mbps: 6.11, colo: "SIN", http: 200 }
  - { rank: 2, ip: "104.16.85.19", tls_ms: 13.10, ttfb_ms: 16.02, mbps: 5.87, colo: "SIN", http: 200 }
```

Every download is capped at the first 64 KiB, the baseline included, so both sides of the verdict get the same treatment. Lite results live in their own cache, so a burst rate never overwrites a sustained one.

## What it costs, measured on the wire

We measured against real interface counters, because that is what your bill counts:

- A full lite scan: **2.8 MB down, 0.7 MB up** — framing, TLS records, ACKs and retransmits included.
- A full scan on the same link, same minute: 3.5 MB down — barely more, *because the local edges were modest that hour*. That comparison flatters the full mode: its cost is unbounded (a couple of 20 MB/s finalists push it to 100–300 MB), while lite's is a ceiling that does not move with link speed.

So the promise is "a few MB on the wire" — the unit your bill uses, at a price your pipe does not change.

## Re-check whenever the sky moves

```bash
spinip check cloudflare --lite   # re-measure the candidates
sudo spinip apply                # re-pin only what changed
```

Drift is a recurring event, so the check has to be cheap enough to repeat. `apply` is incremental: a winner that still verifies costs one handshake and no hosts write.

## What you walk away with

- The whole ranking at a constant price.
- The columns that decide distance questions, at full fidelity.
- A check you can afford to run whenever the satellite — or your egress, VPN included — moves.

Pinning from a lite ranking is fine for drift-class decisions, since handshake and TTFB decide those. If you are pinning specifically to maximise sustained throughput on an unmetered link, run the full window for that decision; the two caches never overwrite each other.

Next: [when something is slow, find out whose fault it is in ten seconds](/blog/2026-12-20-attribute-by-layer/).

<div class="more">
  <a href="https://spinip.github.io/">Try SpinIP — speed-pin the fastest edge IPs</a>
</div>
