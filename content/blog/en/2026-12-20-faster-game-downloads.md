---
title: "Game updates at full bandwidth — these download hosts, one command each"
desc: "The launcher never says which edge you got. Here are the download hosts we measured, what serves them, and the one command that ranks each of them from your machine."
date: 2026-12-20
group: guides
order: 5
persona: |
  初级：玩家，更新慢，不懂 DNS
  高级：折腾党，想知道启动器到底走哪台
goal: "让读者照着表跑一次 spinip test，把下载主机的最快边缘钉住"
audience_now: "玩家"
value: "同一个补丁，跑出你带宽该有的速度"
---

A 40 GB patch should take ten minutes on your line, and it takes forty. You do not have to guess which server the launcher picked — these are the download hosts we measured, and each one takes a single command.

## One command per host, and you see the whole pool

| platform | download host (measured) | candidates | served by |
|---|---|---|---|
| Steam | `steamcdn-a.akamaihd.net` | 8 | not identified |
| Epic | `download.epicgames.com` | 15 | CloudFront |
| Riot | `riotgames.com` | 2 | Cloudflare |

```bash
spinip test steamcdn-a.akamaihd.net
```

Every candidate is measured with the domain's own SNI — a host that answers fast for some other hostname says nothing about this one, because a certificate that does not cover the SNI gets refused at the handshake.

Candidate counts are from one machine on one day; yours will differ. That is the point: you are measuring your own path.

## Pin the winner, then resume the download

```bash
sudo spinip apply
```

The bytes now come from the edge your machine measured fastest. The pin lives between SpinIP's markers in `/etc/hosts`, so `spinip clean` returns everything to DNS in one command.

## Your launcher is not in the table?

Start the download and look at the connections it opened:

```bash
# macOS / Linux, while the download runs
sudo lsof -i -nP | grep ESTAB
```

Pick the host carrying the traffic volume, then `spinip test <that host>`.

## What changes for you

- Launcher traffic riding the measured-best edge of its own domain.
- A diagnosis that names the cause instead of the symptom: a domain that moved to another CDN branch, a range that started routing across an ocean, an edge family that changed hands.
- A one-command way back.

Curated launcher presets are on the roadmap. Each needs its own verification first — the download domain per game, the CDN behind it, the SNI that answers — because a preset is a promise, and a promise needs evidence. Until they ship, the table above is the whole job.

Next: [pulling models is a different job, with its own table](/blog/2026-12-20-faster-model-downloads/).

<div class="more">
  <a href="https://spinip.github.io/">Try SpinIP — speed-pin the fastest edge IPs</a>
</div>
