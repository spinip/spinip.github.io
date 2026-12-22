---
title: "Slow: you or them? One command, ten seconds — 1800 ms default vs 15 ms siblings"
desc: "One rack, one dependency, the status page green. SpinIP labels every candidate that stopped — tcp, tls or http — and each layer points at a different next step."
date: 2026-12-20
group: guides
order: 4
persona: |
  初级：值班的人，只想快点知道该找谁
  高级：SRE，想看归因口径与失败分层
goal: "让读者在下次排障时先跑 spinip test，看 failures 块"
audience_now: "值班 / SRE"
value: "十秒知道慢的是你这边还是他们那边"
---

Everything is green and one machine is still waiting. One command tells you, in seconds, whether the slow part is your side or theirs.

## One table: who is alive, who stopped, and where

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
baseline: { ip: "151.101.65.91", tls_ms: 1793.44, ttfb_ms: 0.00, mbps: 0.00, colo: "", http: 0 }
failures:
  - { ip: "151.101.1.229", stage: "tcp", reason: "no answer within the L1 window" }
rows:
  - { rank: 1, ip: "104.16.86.19", tls_ms: 15.20, ttfb_ms: 18.35, mbps: 6.94, colo: "SIN", http: 301, cdn: "cloudflare" }
  - { rank: 2, ip: "151.101.1.69", tls_ms: 16.01, ttfb_ms: 19.02, mbps: 6.40, colo: "SIN", http: 301, cdn: "fastly" }
```

Your default answer is in the failures block at 1800 ms; its siblings on the same provider answer in 15 ms. That single table settles "us or them" without a support ticket.

## Each failure tells you what to do next

| stage | what it means | what you do |
|---|---|---|
| `tcp` | no answer in the connect window | path or node — try another candidate |
| `tls` · certificate does not cover this SNI | this edge serves other domains, not yours | a configuration boundary — the domain's own pool decides whether another candidate still serves you |
| `tls` · handshake refused or timed out | the edge or the path between declined | look at which side: siblings answering fine point at the edge |
| `http` | handshake fine, the answer never produced a first byte | edge answering slowly — try another candidate |

The layers imply different — sometimes opposite — next actions. One says *move now*, one says *stop and read, this is a boundary*, one says *look at the network between*. A single "it timed out" erases exactly the distinction you needed.

Statuses ride on the healthy rows too: `301`, `403` and `530` each explain a throughput column that reads low, so the number and its explanation travel together.

## Move the traffic now — and give it back whenever you want

```bash
sudo spinip apply    # pin the measured winners, between SpinIP's markers
spinip check         # verify: one handshake per host while pins stay healthy
spinip clean         # when the vendor's DNS catches up, return to it
```

`test` and `check` are read-only and never elevate; `apply` is the only write and it touches only its own marker blocks. Your stay on the pinned winner lasts exactly as long as you want it to — the hot-switch is a detour around the TTL clock, not a rewrite of it.

## In CI: two lines before the heavy pulls

```yaml
# before the heavy pulls in a workflow
- run: curl -fsSL https://spinip.github.io/install.sh | sh
# docker pull runs in the daemon and does read this hosts file;
# a container's npm install does not (Docker generates its own)
- run: sudo spinip apply || true
```

`apply` is idempotent: a runner whose pins still verify costs one handshake per provider and no hosts write, so the privileged step stays a no-op until something actually changes.

## What the table gives you

- An attributed table in one command: baseline, survivors, and every candidate that stopped, with its layer.
- The "us or them" question answered by evidence, while the status pages catch up.
- A reversible hot-switch, and a clean return to DNS.

Next: [game updates at the speed your line can actually do](/blog/2026-12-20-faster-game-downloads/).

<div class="more">
  <a href="https://spinip.github.io/">Try SpinIP — speed-pin the fastest edge IPs</a>
</div>
