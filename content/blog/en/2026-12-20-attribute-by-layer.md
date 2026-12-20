---
title: "Attribute by layer, then move the traffic"
desc: "One rack, one dependency, the status page green: label each candidate that stopped tcp / tls / http and each layer points at a different next step — move now, or stop and read."
date: 2026-12-20
group: guides
order: 4
sub: "one dependency, one rack, one answer"
---

The situation every on-call knows: the third-party status page is green, the global monitors are green, and exactly one rack — or one office, or one CI pool — is waiting on exactly one dependency. One point of presence is having a rough hour. The CDN's own DNS will rotate that PoP out after its detection accumulates and the TTLs expire: minutes, at best. That choreography is right for the global average, and it runs on a different clock than you.

What you need in that moment is not more speed. It is an attributed answer, in seconds: *which layer stopped, on whose side, and can traffic move now?*

## The measurement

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
baseline: { ip: "151.101.65.91", tls_ms: 1793.44, ttfb_ms: 0.00, mbps: 0.00, colo: "", http: 0 }
cdn: [{ name: "cloudflare", count: 2 }, { name: "fastly", count: 4 }]
failures:
  - { ip: "151.101.65.91", stage: "tls", reason: "handshake refused or timed out" }
rows:
  - { rank: 1, ip: "104.16.86.19", tls_ms: 15.20, ttfb_ms: 18.35, mbps: 6.94, colo: "SIN", http: 301, cdn: "cloudflare" }
  - { rank: 2, ip: "151.101.1.69", tls_ms: 16.01, ttfb_ms: 19.02, mbps: 6.40, colo: "SIN", http: 301, cdn: "fastly" }
  # the DNS default sits in the failures block; its siblings on the same provider answer in 15 ms
```

## Reading the failures block

Every candidate that stopped is listed with the layer that watched it stop, and a reason that layer can defend:

| stage | what it means | next step |
|---|---|---|
| `tcp` | no answer in the connect window | path or node — try another candidate |
| `tls` · certificate does not cover this SNI | this edge serves other domains, not yours | a configuration boundary — the domain's own pool decides whether another candidate still serves you |
| `tls` · handshake refused or timed out | the edge or the path between declined | look at which side: siblings answering fine point at the edge |
| `http` | handshake fine, the answer never produced a first byte | edge answering slowly — try another candidate |

The layers imply different — sometimes opposite — next actions. One says *move now*, one says *stop and read, this is a boundary*, one says *look at the network between*. A single "it timed out" erases exactly the distinction you needed; the attribution keeps it. And when every candidate answers, the failures block is simply absent — that absence is itself the finding.

Statuses ride on the healthy rows too: `301`, `403` and `530` each explain a throughput column that reads low. The status line was always in the response; it just gets printed now, so the number and its explanation travel together.

## Then move the traffic

```bash
sudo spinip apply    # pin the measured winners, between SpinIP's markers
spinip check         # verify: one handshake per host while pins stay healthy
spinip clean         # when the vendor's DNS catches up, return to it in one command
```

The verbs keep their permissions honest: `test` and `check` are read-only and never elevate; `apply` is the only write, it touches only its own marker blocks, and `clean` removes only those. Your stay on the pinned winner lasts exactly as long as you want it to — the hot-switch is a detour around the TTL clock, not a rewrite of it.

## The CI variant

A CI runner that pulls containers on every commit lives on the same clock as the on-call: it has a timeout, not several minutes. Two lines before the heavy pulls:

```yaml
# .github/workflows/ci.yml — pin edges before the big downloads
- run: curl -fsSL https://spinip.github.io/install.sh | sh
- run: sudo spinip apply || true   # before npm install / docker pull
```

`apply` is idempotent and incremental: a runner whose pins still verify costs one handshake per provider and no hosts write. When steering changes, the next run re-measures and re-pins on its own.

## What you get

- One command whose output is an attributed table: baseline, survivors, and each candidate that stopped, with its layer.
- The "us or them" question answered by evidence, in seconds, while the status pages catch up.
- A reversible hot-switch, and a clean return to DNS when the world re-converges.

## Keep reading

- [Your speed is one path, not an average](/blog/2026-12-20-your-path-not-the-average/) — how the candidate pool gets assembled.
- [Pin what you measured](/blog/2026-12-20-pin-what-you-measured/) — the construction rule that keeps a pin safe.

<div class="more">
  <a href="https://spinip.github.io/">Try SpinIP — speed-pin the fastest edge IPs</a>
</div>
