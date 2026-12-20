---
title: "Model downloads at full bandwidth — Hugging Face's download hosts, one command each"
desc: "The hub's CLI never says which edge you got. Here are the download hosts we measured, what serves them, and the one command that ranks each of them from your machine."
date: 2026-12-20
group: guides
order: 6
persona: |
  初级：拉模型的人，只知道慢
  高级：ML 平台 / 运维，关心整个下载队列
goal: "让读者照着表跑一次 spinip test，把模型站的下载主机钉住"
audience_now: "拉模型的人"
value: "测一次，后面排队的下载全都受益"
---

A 30 GB checkpoint should land in minutes on a datacentre link. Instead it crawls, you kill it, you retry, and it crawls again — same edge, same path.

You do not have to find out which host your pull uses: these are the download hosts we measured, and each one takes a single command.

## One command per host, and you see the whole pool

| hub | download host (measured) | candidates | served by |
|---|---|---|---|
| Hugging Face | `transfer.xethub.hf.co` | 16 | CloudFront |
| Hugging Face | `cdn-lfs-us-1.hf.co` | 16 | CloudFront |
| Hugging Face | `cdn-lfs.huggingface.co` | 4 | not identified |

```bash
spinip test transfer.xethub.hf.co
```

Every candidate is measured with the domain's own SNI — a host that answers fast for some other hostname says nothing about this one, because a certificate that does not cover the SNI gets refused at the handshake.

Candidate counts are from one machine on one day; yours will differ.

## Pin the winner, then pull

```bash
sudo spinip apply
```

Every later pull from that domain starts at the edge your machine measured fastest. The pin lives between SpinIP's markers in `/etc/hosts`, and `spinip clean` returns everything to DNS in one command.

## Why this pays off more here than anywhere else

- **Pulls are long and resumable.** A slow edge costs you hours, not seconds — and a resume usually lands on the same edge again.
- **One domain serves your whole queue.** Measure once, and every checkpoint behind that host benefits.
- **Re-check after a move.** Hubs change CDN branches and ranges; `spinip check` is one handshake per host while pins stay healthy.

## Your hub is not in the table?

Start the pull and look at the connections it opened:

```bash
sudo lsof -i -nP | grep ESTAB
```

Pick the host carrying the traffic volume, then `spinip test <that host>`.

## What changes for you

- Weights arriving at the speed your line can actually do.
- A diagnosis that names the cause — a branch change, a range that started routing across an ocean, an edge family that changed hands — instead of "the hub is slow today".
- A one-command way back.

Related: [game launchers have the same problem, with their own table](/blog/2026-12-20-faster-game-downloads/).

<div class="more">
  <a href="https://spinip.github.io/">Try SpinIP — speed-pin the fastest edge IPs</a>
</div>
