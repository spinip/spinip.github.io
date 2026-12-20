---
title: "Pin what you measured"
desc: "Where the accessibility guarantee comes from, what a pin spends on it, and the construction rule that keeps the trade honest: the measured SNI is the pinned hostname."
date: 2026-12-20
group: notes
order: 8
---

First, what SpinIP does: it benchmarks CDN edge IPs with real traffic — TCP, TLS with SNI, an HTTP download — and writes the winners into `/etc/hosts` between its own markers. This post is about the safety model around that write: where the guarantee comes from, what a pin spends on it, and the rules that keep the spend close to zero.

## The question that started this

A user asked two questions in a row. First: the IP ranges you scan — could a range belong to the provider's *other* domains, some other service of the same company? Second, sharper: if we pin, could a site become unreachable because of a configuration we never knew about — and if we *don't* pin, is correctness guaranteed because the system goes and asks?

The second question contains its own answer, and it is the key to the whole model.

## Where the guarantee normally lives

When you configure nothing, the OS asks DNS, and a CDN's authoritative DNS only ever answers with edges that are configured to serve the domain you asked about. That is not a courtesy — it is the product. A CDN that handed out edges missing a customer's configuration would fail for everyone, pin or no pin.

So the guarantee on accessibility comes from **not configuring anything**. Every normal user, pinning nothing, is protected by construction. The cost of that guarantee is performance: the edge DNS picks for you can be the slow one from your network — which is the entire reason SpinIP exists.

## What a pin trades

A line in `/etc/hosts` stops the question from being asked. Your traffic goes to the edge *you* chose, not the edge the CDN chose. Everything you buy: measured speed. Everything you spend: the guarantee above. That is the honest exchange. A pinning tool that hides this trade is leaving out half the price; the rest of this post is about how SpinIP keeps the spend at (nearly) zero.

## SpinIP's construction rule: pin exactly what you measured

Every preset benchmarks with one specific hostname — its probe host — and the pin writes that same hostname. Measured SNI == pinned hostname, for every provider, no exceptions. An IP only ranks after it completed a handshake and a real answer *with that exact SNI*, so the pin's target was verified to serve the pinned name at scan time. No guessing in between.

This is what `spinip host` — the table of what is actually pinned — looks like on a real machine, in TSV mode (the header row is `owner`, `ip`, `host`):

```text
owner       ip               host
cloudflare  108.162.193.133  speed.cloudflare.com
fastly      151.101.127.171  www.fastly.com
cloudfront  108.158.5.173    aws.amazon.com
bunny       23.251.127.66    bunny.net
```

Each row is the hostname that was benchmarked. Not a similar domain, not a guess — the one the TLS handshakes carried.

Config drift after the scan is caught the same way: revalidation re-handshakes the cached best with the same SNI; the day it stops answering, the next ranked IP is promoted.

## The tiers only matter if you reuse the IP by hand

"Some providers are per-customer!" — true, and it changes nothing about the rows above. It only matters for a move SpinIP never makes: taking a ranked IP and pointing a *different* domain at it by hand.

| tier | providers | reusing a ranked IP for another domain |
|---|---|---|
| SNI-universal | Cloudflare, Fastly, CloudFront | safe in normal operation — every edge carries every customer zone, certificate included |
| per-customer | Bunny, Gcore, Imperva, Azure Front Door | not promised — a given edge may not carry a given customer's config |

The per-customer case is not hypothetical. On one Azure Front Door edge (`150.171.110.103`), a handshake with SNI `cdnportal.azurefd.net` was refused while `dinitelemetry.azurefd.net` answered on the same IP — and when retested later, both answered. Same edge, same company, same product, different per-customer configuration, propagating over time. Pointing a domain at an edge that lacks its config means that one site waits for a handshake until you clean up or pick another ranked IP. Nothing else is affected.

Which answers the first question too — could the ranges belong to some other service of the company? Admission blocks it at the gate (official feed; the probe host's DNS must land inside the ranges; its certificate must answer on those edges — CacheFly's `www` resolving off-net is the caught example), and the funnel is the backstop: an IP that does not answer the SNI never ranks, so it can never be pinned.

## When SpinIP pins your own domain — the design, on the record

Pin-your-own-domain is on the roadmap, and the rules are already fixed:

1. **Eligibility comes from measuring with the domain's own SNI.** Pin who you measured — same construction guarantee as presets. `spinip test your.domain` already works exactly this way.
2. **Handshakes are not enough; bytes are not enough.** Some CDNs answer unknown domains with their own error page — Fastly's unknown-domain page, Cloudflare's 530 (we once watched an edge holding a valid `baidu.com` certificate return 530 for `baidu.com`). A handshake plus transferred bytes is not "serving". Eligibility requires the three-state verdict: the certificate covers the domain *and* the answer is not the CDN's own error page.
3. **Drift is caught by re-measuring.** The same-SNI revalidation that guards presets guards domain pins; the day the config goes away, the pin is retired.
4. **Apply guard.** If the measured winner loses to the dns default, SpinIP would rather not pin at all — retreating to the DNS guarantee is the safer state. The yellow verdict line already tells you when that is the case.

## FAQ

### Is not pinning safer?
Yes — accessibility is guaranteed by DNS when you configure nothing. A pin trades that guarantee for measured speed. SpinIP exists because the DNS-chosen edge is often the slow one from your network, but the trade should be conscious, and reversible with `spinip clean`.

### Can pinning make a site unreachable?
Not through anything SpinIP writes: it pins the hostname it benchmarked with, so the pinned IP answered that exact SNI at scan time, and revalidation re-checks it afterwards. Manually pointing a per-customer domain at a ranked IP is where the per-customer caveat applies — use the hostname that was measured.

### Does the tool ever pin something it did not measure?
No. The pin list is written from the ranking table, and every ranked IP answered the SNI of the hostname written next to it.

## Keep reading

- [Attribute by layer, then move the traffic](/blog/2026-12-20-attribute-by-layer/) — how a candidate that stopped is labelled.
- [Your speed is one path, not an average](/blog/2026-12-20-your-path-not-the-average/) — where the candidate pool comes from.

<div class="more">
  <a href="https://spinip.github.io/">Try SpinIP — speed-pin the fastest edge IPs</a>
</div>
