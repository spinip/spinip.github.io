---
title: "Metered links: a full ranking for a few MB"
desc: "On Starlink and per-GB hotspots, a full edge ranking costs a constant few MB on the wire, whatever the link speed. Handshake and TTFB decide distance-class questions anyway."
date: 2026-12-20
group: guides
order: 3
sub: "Starlink, hotspots, per-GB plans"
---

On a metered link — Starlink in much of the world, a phone hotspot, a per-GB cellular plan — the question *which edge is fastest* comes with a budget. SpinIP's default throughput stage is sized for unmetered links: it downloads flat-out for two seconds per finalist, and a genuinely fast finalist can move tens of MB in that window. A scan with several fast finalists can pass a hundred MB. That is the right default for its usual audience, and an expensive one for yours.

The fix is not to measure less. It is to notice what the metered case actually needs.

## What drift changes, precisely

Satellite ground-station drift does not shrink bandwidth — it adds *distance*. The 40 ms handshake that becomes 250 ms when your traffic lands on another continent's ground station. Distance shows up in TLS handshake latency and time-to-first-byte with total clarity. The two-second download exists to rank throughput, which is not what a drift check is about. Keep the columns that decide, cap the one that costs.

## `--lite`: a mode of measurement

- **Every download is capped at the first 64 KiB**, requested with a real `Range: bytes=0-65535` header and closed the moment the cap arrives. Worst case per candidate: 64 KiB.
- **The DNS baseline is capped identically.** Both sides of every verdict get the same treatment — a 64 KiB burst against a two-second window would not be a comparison.
- **Lite results keep their own `@lite` cache namespace.** A burst rate and a sustained rate are two honest measurements of the same edge; they never overwrite each other, so rankings stay physically meaningful in both modes.
- **Throughput stays, labeled by its window.** 64 KiB over its elapsed time is a real burst rate — noisier than a two-second window, and the docs say so. Ranking stays primarily by handshake and TTFB, which is exactly what the drift case calls for.

## The measurement

```bash
spinip check cloudflare --lite --force --yml
```

```yaml
---
preset: "cloudflare"
source: "scan"
probed: 15
resolved: 15
baseline: { ip: "104.17.9.19", tls_ms: 244.10, ttfb_ms: 249.87, mbps: 1.02, colo: "MIA", http: 200 }
rows:
  - { rank: 1, ip: "104.16.86.19", tls_ms: 12.55, ttfb_ms: 15.30, mbps: 6.11, colo: "SIN", http: 200 }
  - { rank: 2, ip: "104.16.85.19", tls_ms: 13.10, ttfb_ms: 16.02, mbps: 5.87, colo: "SIN", http: 200 }
  # mbps here are burst rates over the first 64 KiB; the drift verdict lives in tls_ms/ttfb_ms
```

## What the meters said

We ran this against real interface counters, because a metered user budgets wire bytes, not payload arithmetic:

- A full lite scan measured **2.8 MB down + 0.7 MB up on the wire** — TCP/IP framing, TLS records, ACKs and retransmits included.
- The full scan in the same minute moved 3.5 MB down — barely more, *because the local edges were modest that hour*. That comparison flatters full mode: its cost is unbounded (a couple of 20 MB/s finalists push a scan to 100–300 MB), while lite's is a ceiling that does not move with link speed.
- So the docs promise "a few MB on the wire" — the unit your bill uses, at a price your pipe does not change.

## The drift workflow

Distance drift is a recurring event, so the check should be cheap enough to repeat. When handshakes feel distant — or your egress changed, a split-tunnel VPN included some routes, a GeoDNS answer moved you — re-run the lite scan from the machine that matters, and re-pin if the winner moved:

```bash
spinip check cloudflare --lite   # cached winners replay instantly; --force rescans
sudo spinip apply                # re-pin only what changed
```

`apply` is incremental: a winner that still verifies costs one handshake and no hosts write.

## Can I pin from a lite ranking?

For drift-class decisions — the reason the mode exists — yes: handshake and TTFB decide those, and they are unaffected by the cap. If you are pinning specifically to maximize sustained download throughput on an unmetered link, run the full window for that decision; the two caches stay separate, so switching modes never rewrites history.

## What you get

- The whole candidate ranking at a constant price — a few MB, whatever the pipe.
- The columns that decide distance questions, measured at full fidelity.
- A check cheap enough to run whenever the satellite (or the egress) moves.

## Keep reading

- [Your speed is one path, not an average](/blog/2026-12-20-your-path-not-the-average/) — the multi-CDN view behind any single ranking.
- [What the meters said](/blog/2026-12-20-what-the-meters-said/) — the ship notes with the full measurement ledger.

<div class="more">
  <a href="https://spinip.github.io/">Try SpinIP — speed-pin the fastest edge IPs</a>
</div>
