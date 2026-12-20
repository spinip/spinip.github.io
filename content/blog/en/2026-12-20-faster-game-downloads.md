---
title: "Faster game and model downloads"
desc: "Launchers and model hubs download from CDNs but never say which edge you got. Find the domain, race its edges with its own SNI, pin the winner, revert anytime."
date: 2026-12-20
group: guides
order: 5
sub: "launchers, CDNs, and the edge you were handed"
---

Game launchers and model hubs put their bytes behind multi-homed endpoints: Steam, Epic, Riot and Hugging Face all fetch from CDNs. The launcher picks a server, shows you a speed, and offers no opinion about whether the edge it gave you is a good one for your line. Usually it is fine. On the evenings it is not, more patience is not the fix either — the bytes are typically waiting at another edge of the same domain, and finding that out takes minutes.

Five steps, all of them local.

## 1 — Find the download domain

Start the download, then list the connections it opened:

```bash
# macOS / Linux, while the download runs
sudo lsof -i -nP | grep ESTAB
```

```powershell
# Windows, Resource Monitor -> Network, or:
Get-NetTCPConnection -State Established | Select-Object RemoteAddress, OwningProcess
```

The repeat hostname is your download domain. Launchers often use several — a manifest host for metadata, a content host for the bytes — so check which one carries the traffic volume, not just the first that appears.

## 2 — Confirm the domain is CDN-backed

```bash
curl -sI https://<download-host>/ | head -20
```

The response headers name the CDN: `cf-ray` for Cloudflare, `x-served-by` / `x-cache` for Fastly, `x-amz-cf-id` for CloudFront, `via` and `x-cache` for the others. SpinIP can tell you as well, and with more context:

```bash
spinip test <download-host> --yml
```

```yaml
on: ["cloudflare", "fastly"]
```

That `on` line is the membership answer — which providers serve this domain — computed over the full pool, not over whatever your resolver happened to hand you.

## 3 — Race the domain's own edges

```bash
spinip test <download-host>
```

Every candidate is measured with the domain's own SNI. That detail decides the whole measurement: a host that answers fast for some other hostname says nothing about this one, because a certificate that does not cover the SNI gets refused at the handshake. Measure the hostname you will actually use.

## 4 — Pin the winner

```bash
sudo spinip apply
```

Resume the download. The bytes now come from the edge your machine measured fastest. And because the pin lives between SpinIP's markers in `/etc/hosts`, `spinip clean` returns everything to DNS in one command — the experiment is always one command from being over.

## 5 — Keep the diagnosis

The next time a download crawls, the same five steps take a minute and name the cause: a domain that moved to another CDN branch, a range that started routing across an ocean, an edge family that changed hands. "The launcher is slow" becomes a specific, checkable fact.

## Curated launcher presets

One-word presets for the big launcher ecosystems (Steam, Epic, Riot, Hugging Face) are on the roadmap. Each one needs its own verification first — the download domain per game, the CDN that serves it, the SNI that answers — because a preset is a promise, and a promise needs its own evidence. Until they ship, the five steps above are the whole job.

## What you get

- Launcher and model downloads riding the measured-best edge of their own domain.
- A diagnosis that names the cause instead of the symptom.
- A one-command return to DNS whenever you want it.

## Keep reading

- [Your speed is one path, not an average](/blog/2026-12-20-your-path-not-the-average/) — the multi-CDN view behind any single ranking.
- [Pin what you measured](/blog/2026-12-20-pin-what-you-measured/) — what a pin changes, and what it leaves alone.

<div class="more">
  <a href="https://spinip.github.io/">Try SpinIP — speed-pin the fastest edge IPs</a>
</div>
