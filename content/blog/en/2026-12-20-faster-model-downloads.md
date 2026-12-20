---
title: "Pull models at full speed — the bytes are already near you"
desc: "Model hubs serve their weights from CDN edges, and the CLI never says which one you got. Find the host, race its edges with its own SNI, pin the winner — one measurement fixes your whole download queue."
date: 2026-12-20
group: guides
order: 6
---

A 30 GB checkpoint should land in minutes on a datacentre link. Instead it crawls, you kill it, you retry, and it crawls again — same edge, same path, same result.

You already know why you don't fix it: the hub's CLI picks a host and never tells you which one, and a retry asks the same resolver the same question.

The weights are already sitting at another edge of the same domain. One measurement fixes it — and because every model on that hub rides the same domain, it fixes your whole queue.

## Find the host the pull is actually using

Start the download, then look at the connections it opened:

```bash
# macOS / Linux, while the pull runs
sudo lsof -i -nP | grep ESTAB
```

```powershell
# Windows
Get-NetTCPConnection -State Established | Select-Object RemoteAddress, OwningProcess
```

Hub CLIs (`hf download`, `git lfs`, `ollama pull`, container pulls) usually separate metadata from bytes. Pick the host carrying the volume.

## Confirm it is CDN-backed, and see who serves it

```bash
curl -sI https://<download-host>/ | head -20
```

```bash
spinip test <download-host> --yml
```

```yaml
on: ["cloudflare", "fastly"]
```

That `on` line answers over the full pool — which providers serve this domain at all — not over the one family your resolver handed you.

## Race the domain's own edges, once

```bash
spinip test <download-host>
```

Every candidate is measured with the domain's own SNI. That detail decides the whole measurement: a host that answers fast for some other hostname says nothing about this one, because a certificate that does not cover the SNI gets refused at the handshake.

## Pin the winner, then pull

```bash
sudo spinip apply
```

Every subsequent pull from that domain starts from the edge your machine measured fastest. The pin lives between SpinIP's markers in `/etc/hosts`, and `spinip clean` returns everything to DNS in one command.

## Why this pays off more here than anywhere else

- **Pulls are long and resumable.** A slow edge costs you hours, not seconds — and a resume usually lands on the same edge again.
- **One domain serves your whole queue.** Measure once, and every checkpoint behind that host benefits.
- **Re-check after a move.** Hubs change CDN branches and ranges; `spinip check` is one handshake per host while pins stay healthy.

## What you walk away with

- Weights arriving at the speed your line can actually do.
- A diagnosis that names the cause — a branch change, a range that started routing across an ocean, an edge family that changed hands — instead of "the hub is slow today".
- A one-command way back.

Related: [game launchers have the same problem, with a different workflow](/blog/2026-12-20-faster-game-downloads/).

<div class="more">
  <a href="https://spinip.github.io/">Try SpinIP — speed-pin the fastest edge IPs</a>
</div>
