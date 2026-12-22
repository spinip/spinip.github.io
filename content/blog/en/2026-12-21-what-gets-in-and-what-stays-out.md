---
title: "Why you can trust the addresses we scan — four gates, and three providers that failed them"
desc: "spinip writes winners into /etc/hosts, so the candidate list is the whole trust story. Four gates decide who gets in, three well-known providers failed them this week, and nothing is ever copied from a third-party list."
date: 2026-12-21
group: notes
order: 11
persona: |
  初级：想知道这工具扫的地址可不可信的人
  高级：要评估供应链与数据来源的运维
goal: "让读者相信我们扫的地址清单可信，并且知道过不了关的厂商去哪测"
audience_now: "谨慎的运维"
value: "清单只来自厂商自己的源，四道关可复核，没过的明说"
---

The addresses spinip scans end up in your `/etc/hosts`, so where that list comes from matters more than how fast the scan runs. Four gates decide who gets in — and this week three well-known providers failed them.

## Why this discipline exists at all

A ranking is only as safe as the list it came from. The winner gets written into `/etc/hosts`, so a stale or wrong range does not merely produce a bad number: it sends your traffic to an address that no longer serves that name, and the site stops answering for you.

That single consequence is why the list never comes from a third party, why a candidate must answer with the domain's own SNI before it can rank, and why a provider that publishes nothing simply does not get a preset — it gets a domain test instead.

## The four gates, and what each one protects you from

1. **Official.** Published by the provider itself, as its own artifact. A third-party aggregator drifts, corrections lag for weeks, and nobody is accountable when it is wrong — so a stale range would silently point you at the wrong place.
2. **No login.** An unattended tool that re-verifies every few hours cannot hold credentials, so a feed behind a token is a feed we cannot keep honest.
3. **Machine-readable.** JSON or plain CIDR lines — a parser reads it, nobody scrapes HTML that changes shape without notice.
4. **Verified against reality.** The list is diffed against what the network actually serves, and there must be a *probe host*: a hostname whose DNS lands inside the published ranges and whose certificate answers on those edges. Without it, every number would be fiction.

## Three that failed, and the evidence

| provider | what we found | gate it failed |
|---|---|---|
| Vercel | their own docs say they publish no fixed range — outbound addresses are dynamic, Static IPs are a paid per-project feature | official feed |
| Netlify | support: "we do not have a public list of IP addresses to share", and build / function / proxy traffic each uses a different, changing set | official feed |
| GitLab | two CIDRs (`34.74.90.64/28`, `34.74.226.0/24`) written in prose on a docs page — not machine-readable — and they are *outbound* ranges; gitlab.com itself is fronted by Cloudflare | machine-readable, and not the serving edges |

Measured on 2026-12-21 from a mainland-China connection:

```text
vercel.com    on: ["cloudfront"]           5 candidates
netlify.com   root answers http 301        bandwidth not measurable
gitlab.com    probe failed (NoReachableCandidates)
```


(The raw output from that run is recorded in [mneme#13](https://github.com/spinip/mneme/issues/13), so you can check it.)
None of the three can be a preset. All three still work as a **domain test**, which is the honest fallback: `spinip test vercel.com` resolves the domain over DoH and races whatever edges answer — no published list required.

## We never copy a third-party list

Several projects track these ranges and refresh them on a schedule. We do not use them, and the reason is not legal: an aggregator has no maintenance promise, so a stale range silently sends your traffic somewhere the provider no longer serves. If a provider does not publish, the answer is "domain test", not "someone else's guess".

## What passing looks like: GitHub

`https://api.github.com/meta` publishes a `web` section — 115 IPv4 CIDRs, GitHub's own artifact, no login, JSON. `github.com` resolves inside them (`20.27.163.208/28`, `20.247.166.64/28`) and its certificate answers on those edges. All four gates pass, so `github` is a preset and `spinip check code` covers it.

Measured here: best 11.2 Mb/s against the DNS default's 8.0 Mb/s, over 151 candidates.

## What you walk away with

- A candidate list that comes only from the provider itself, behind four gates you can re-check.
- Providers that fail are named, with the gate they failed and the evidence — not quietly dropped.
- A fallback that still works: `spinip test <domain>` for anything without a published list.

```bash
spinip site          # what is in the built-in library, and what each entry can measure
spinip check code    # github, verified and pinned behind the same four gates
```

<div class="more">
  <a href="https://spinip.github.io/">Try SpinIP — speed-pin the fastest edge IPs</a>
</div>
