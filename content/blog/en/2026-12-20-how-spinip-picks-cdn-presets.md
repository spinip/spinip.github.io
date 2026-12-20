---
title: "Eight CDNs, one admission bar — why only these eight"
desc: "SpinIP writes winners into /etc/hosts, so the candidate list has to come from the provider itself. Four hard checks decide who gets in — and the ledger says, for every provider that did not, exactly why."
date: 2026-12-20
group: notes
order: 10
---

If a tool redirects your traffic, the list of addresses it scans is the whole trust story. So SpinIP takes that list from one place only: the provider's own published feed. Third-party aggregators drift, corrections lag for weeks, and nobody is accountable. A provider's own feed is the only source with a maintenance promise behind it.

That shrinks the world fast. Most CDNs never publish their edge ranges at all — and of the ones that do, not every feed is usable.

## Four checks decide who gets in

1. **Official.** Published on the provider's own domain, as the provider's own artifact.
2. **Unauthenticated.** No login, no API key. A tool that re-verifies every six hours, unattended, cannot hold credentials.
3. **Machine-readable.** JSON or plain CIDR lines — a parser consumes it, no HTML scraping.
4. **Verified against reality.** The list is diffed against what the network actually serves, and there must be a *probe host*: a hostname whose DNS lands inside the published ranges and whose TLS certificate answers on those very edges. Without a verified host, the numbers would be fiction.

## The eight that cleared it

| preset | feed | shape |
|---|---|---|
| cloudflare | `www.cloudflare.com/ips-v4` | 15 ranges |
| fastly | `api.fastly.com/public-ip-list` | 21 ranges |
| cloudfront | `ip-ranges.amazonaws.com/ip-ranges.json` (CLOUDFRONT section) | 300+ prefixes |
| bunny | `bunnycdn.com/api/system/edgeserverlist` | ~600 single IPs |
| gcore | `api.gcore.com/cdn/public-ip-list` | ~1000 single IPs |
| imperva | `my.imperva.com/api/integration/v1/ips` | 11 ranges |
| cachefly | `cachefly.cachefly.net/ips/cdn.txt` | 10 ranges |
| frontdoor | AzureFrontDoor.Frontend service tag (ServiceTags_Public JSON) | 126 prefixes, weekly |

The last three joined this week, and each admission story is worth telling.

### Imperva — a WAF that is also an anycast pool

Imperva is not a classic CDN; it is a WAF proxy fronting customer origins. What matters for admission: their integration API publishes the ranges without a login, as clean JSON — and the pools are shared, so an edge terminates TLS for any Imperva-customer SNI. It enters at the per-customer promise tier, like Bunny and Gcore: a healthy edge for one customer may still decline another.

### CacheFly — the www trap

CacheFly publishes ten clean CIDR lines, the easiest feed of the three. The interesting part was the probe host: the obvious candidate, `www.cachefly.com`, resolves outside the published ranges, while the feed's own host `cachefly.cachefly.net` resolves in-net. The lesson generalises — verify the probe host's DNS actually lands inside the ranges you just parsed. "Obviously right" hostnames are exactly the ones that skip the only check that catches this.

### Azure Front Door — the feed that is not called an IP list

Microsoft's "IP ranges" pages are a maze of moved links; the JSON we first tried 404s. The stable channel is something else entirely: **service tags**. The ServiceTags_Public JSON ships an `AzureFrontDoor.Frontend` tag — 126 IPv4 prefixes, refreshed weekly, the same file Azure firewall tooling consumes.

The probe host was the hard part: ten candidate hostnames all resolved outside the ranges, and `cdnportal.azurefd.net` resolved in-net but refused the handshake. The one that passed all three gates is `dinitelemetry.azurefd.net`: DNS in-net, the `*.azurefd.net` wildcard certificate covers it on every edge, and HTTP answers with a real — if 404 — 266 KB body. The funnel measures bytes, not status codes, so a 404 with a body is a perfectly good download.

## Providers outside the bar, and the reason for each

If a provider is missing from the preset list, here is why, on the record:

| provider | where it stands |
|---|---|
| Akamai | no public edge table. Site Shield, their closest artifact, is a customer-side allowlist product — it describes your site, not their fleet |
| CDN77 | no dedicated public feed |
| Sucuri | publishes an IP list, but not as an unauthenticated machine-readable feed |
| Google Cloud CDN | `goog.json` is public but covers all of Google with no Cloud-CDN-only subset, and TLS probes against those ranges time out from our verification networks. A preset that errors daily helps nobody |
| Tencent EdgeOne / ESA | no unauthenticated machine-readable feed |
| QUIC.cloud | publishes a list, but the format is dirty — fragile, near-scraping — and the fleet is small |

## The rule, and a lesson about audits

On Dec 19 an audit concluded that exactly five providers worldwide publish official public IP tables. On Dec 20, three more cleared the bar. The audit was not lazy — it was wrong about where to look. Azure's feed is not on any "IP ranges" page; it is a firewall artifact.

So the standing rule stays, with one amendment: add a provider only when its official feed clears all four checks — never copy a third-party aggregator. But when an audit concludes "nobody else has one", date the conclusion. Somebody's firewall JSON is always hiding somebody else's edge list.

<div class="more">
  <a href="https://spinip.github.io/">Try SpinIP — speed-pin the fastest edge IPs</a>
</div>
