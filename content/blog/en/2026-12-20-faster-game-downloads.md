---
title: "Game updates at the speed your line can actually do"
desc: "The launcher picked a server and shows you a number. It never says which edge you got. Find the download host, race its edges with its own SNI, pin the winner — and watch the same update arrive at the speed you pay for."
date: 2026-12-20
group: guides
order: 5
---

A 40 GB patch should take ten minutes on your line. It takes forty, so you go make coffee.

You already know why you don't fix it: the launcher never tells you which server it picked, you can't see the other ones, and the ones you could reach are usually fine — just not the one you were handed.

The bytes are already sitting at another edge of the same domain. Finding it takes five minutes.

## Find the host your launcher is actually pulling from

Start the download, then look at the connections it opened:

```bash
# macOS / Linux, while the download runs
sudo lsof -i -nP | grep ESTAB
```

```powershell
# Windows: Resource Monitor → Network, or
Get-NetTCPConnection -State Established | Select-Object RemoteAddress, OwningProcess
```

Launchers use several hosts — one for manifests, one for the bytes. Pick the one carrying the traffic volume.

## Confirm it is CDN-backed, and see who serves it

```bash
curl -sI https://<download-host>/ | head -20
# cf-ray → Cloudflare · x-served-by / x-cache → Fastly · x-amz-cf-id → CloudFront
```

```bash
spinip test <download-host> --yml
```

```yaml
on: ["cloudflare", "fastly"]
```

That `on` line is the membership answer — which providers serve this domain — computed over the full pool, not over whatever your resolver happened to hand you.

## Race the domain's own edges

```bash
spinip test <download-host>
```

Every candidate is measured with the domain's own SNI, because a host that answers fast for some other hostname says nothing about this one: a certificate that does not cover the SNI gets refused at the handshake. Measure the hostname you will actually use.

## Pin the winner and resume the download

```bash
sudo spinip apply
```

The bytes now come from the edge your machine measured fastest. The pin lives between SpinIP's markers in `/etc/hosts`, so `spinip clean` returns everything to DNS in one command — the experiment is always one command from being over.

## What you walk away with

- Launcher traffic riding the measured-best edge of its own domain.
- A diagnosis that names the cause instead of the symptom: a domain that moved to another CDN branch, a range that started routing across an ocean, an edge family that changed hands.
- A one-command way back.

Curated launcher presets are on the roadmap. Each needs its own verification first — the download domain per game, the CDN behind it, the SNI that answers — because a preset is a promise, and a promise needs evidence. Until they ship, the four steps above are the whole job.

Next: [pulling models is a different job, and it has its own guide](/blog/2026-12-20-faster-model-downloads/).

<div class="more">
  <a href="https://spinip.github.io/">Try SpinIP — speed-pin the fastest edge IPs</a>
</div>
