---
title: "What a pin can and cannot break — and the rule that keeps it safe"
desc: "Pinning rewrites /etc/hosts, so it deserves a straight answer about risk. Here is where the guarantee comes from, what a pin spends on it, and the rule that keeps the spend near zero."
date: 2026-12-20
group: notes
order: 9
persona: |
  初级：担心把网络搞坏的人
  高级：要评估这个工具能不能进生产
goal: "让读者放心把它用在生产机器上"
audience_now: "谨慎的运维"
value: "钉住只花掉 DNS 的保证，换来实测速度，且可一条命令撤销"
---

A tool that writes to `/etc/hosts` earns exactly one question before anything else: *can this take a site away from me?* Here is the straight answer, and the rule that makes it boring.

## Nothing configured means DNS guarantees you can reach the site

When you configure nothing, the OS asks DNS, and a CDN's authoritative DNS only ever answers with edges that are configured to serve the domain you asked about. That is not a courtesy — it is the product. So every normal user, pinning nothing, is protected by construction.

The cost of that guarantee is performance: the edge DNS picks for you can be the slow one from your network — which is the entire reason SpinIP exists.

## What a pin spends is exactly that guarantee

A line in `/etc/hosts` stops the question from being asked. Everything you buy is measured speed; everything you spend is the guarantee above. A pinning tool that hides this trade is quoting half the price. The rest of this post is how SpinIP keeps the spend at (nearly) zero.

## It only pins what it measured — that is why it cannot break you

Every preset benchmarks with one specific hostname — its probe host — and the pin writes that same hostname. Measured SNI == pinned hostname, for every provider, no exceptions. An IP only ranks after it completed a handshake and a real answer *with that exact SNI*, so the pin's target was verified to serve the pinned name at scan time. No guessing in between.

This is what `spinip host` — the table of what is actually pinned — looks like on a real machine, in TSV mode (the header row is `owner`, `ip`, `host`):

```text
owner       ip               host
cloudflare  108.162.193.133  speed.cloudflare.com
fastly      151.101.127.171  www.fastly.com
cloudfront  108.158.5.173    aws.amazon.com
bunny       23.251.127.66    bunny.net
```

Each row is the hostname that was benchmarked. Not a similar domain, not a guess — the one the TLS handshakes carried. Config drift after the scan is caught the same way: revalidation re-handshakes the cached best with the same SNI, and the day it stops answering, the next candidates are **re-measured for bandwidth** and the fastest of them is promoted.

## The one place it could bite — and it is not a move SpinIP makes

Some providers are per-customer: a healthy edge for one customer may decline another. That only matters if you take a ranked IP and point a *different* domain at it by hand.

| tier | providers | reusing a ranked IP for another domain |
|---|---|---|
| SNI-universal | Cloudflare, Fastly, CloudFront | safe in normal operation — every edge carries every customer zone, certificate included |
| per-customer | Bunny, Gcore, Imperva, Azure Front Door | not promised — a given edge may not carry a given customer's config |

This is not hypothetical: on one Azure Front Door edge (`150.171.110.103`), a handshake with SNI `cdnportal.azurefd.net` was refused while `dinitelemetry.azurefd.net` answered on the same IP — and when retested later, both answered. Same edge, same company, same product, different per-customer configuration, propagating over time. Point a domain at an edge that lacks its config and that one site waits for a handshake until you clean up or pick another ranked IP. Nothing else is affected.

## The rules for pinning your own domain

Pin-your-own-domain is on the roadmap, and the rules are already fixed:

1. **Eligibility comes from measuring with the domain's own SNI.** Pin who you measured — `spinip test your.domain` already works exactly this way.
2. **A handshake plus bytes is not "serving".** Some CDNs answer unknown domains with their own error page — Fastly's unknown-domain page, Cloudflare's 530. Eligibility requires the three-state verdict: the certificate covers the domain *and* the answer is not the CDN's own error page.
3. **Drift is caught by re-measuring.** The same revalidation that guards presets guards domain pins; the day the config goes away, the pin is retired.
4. **Apply guard.** If the measured winner loses to the dns default, SpinIP would rather not pin at all — retreating to the DNS guarantee is the safer state, and the verdict line says so.

## FAQ

**Is not pinning safer?**
Yes — accessibility is guaranteed by DNS when you configure nothing. A pin trades that for measured speed, consciously, and `spinip clean` reverses it.

**Can pinning make a site unreachable?**
Not through anything SpinIP writes. Manually pointing a per-customer domain at a ranked IP is where the caveat applies — use the hostname that was measured.

**Does the tool ever pin something it did not measure?**
No. The pin list is written from the ranking table, and every ranked IP answered the SNI of the hostname written next to it.

<div class="more">
  <a href="https://spinip.github.io/">Try SpinIP — speed-pin the fastest edge IPs</a>
</div>
