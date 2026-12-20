---
title: "What the meters said"
desc: "Ship notes after the code: --lite against real interface counters, --prefer against real DNS answers, statuses made visible — settled against the design post line by line."
date: 2026-12-20
group: notes
order: 7
sub: "ship notes, settled against the design"
---

[Designing for one machine](/blog/2026-12-20-designing-for-one-machine/) put four networks on record and committed to a design before writing the code. This is the other half of that contract: what landed, what the measurements actually said, where the shipped thing deviates from the designed thing, and the improvement the new testing shook out of old code. The series keeps a ledger precisely so these two posts can be read against each other.

## What shipped

- **`--lite`** caps every L3 download at the first 64 KiB via a real `Range: bytes=0-65535` header; the dns baseline is measured under the identical cap, and lite results keep their own `@lite` cache namespace so burst-rate and two-second-window measurements never overwrite each other.
- **`--prefer <provider>`** filters a domain test's candidate pool to one provider's CIDRs *before* the funnel, says so in a note (`prefer cloudflare: kept 2/6 candidates`), falls back to the full pool when the preference matches nothing — and still answers `on`/`cdn` over the full pool.
- **Every ranking row carries its HTTP status**, and candidates that stopped answering in a domain test are attributed by layer: `tcp` (no answer in the L1 window), `tls` (handshake refused or timed out — a certificate that does not cover the SNI is named as such), `http` (handshake fine, no first byte).
- A [CI/CD pre-step](https://github.com/spinip/spinip#cicd-pre-step) recipe in the README: pin a build runner's edges before the heavy pulls.

## The traffic meter

The design post said a lite scan should land "well under 2 MB". Payload arithmetic agrees: ~60 TLS handshakes at 3–5 KB of certificate chain each, plus 15 downloads capped at 64 KB, is roughly 1.3 MB of application bytes. But meters do not count payloads — they count wire. Snapshotting the interface counters before and after a real `spinip check cloudflare --lite --force` measured **2.8 MB down + 0.7 MB up**: TCP/IP framing, TLS record overhead, ACKs and retransmits all ride along.

Two conclusions. First: the help text now promises "a few MB on the wire" — a metered user budgets wire bytes, and the docs should speak their unit. Second: the full scan on the same link, same minute, moved 3.5 MB down + 1.1 MB up — barely more — because the local edges were modest that hour. That is exactly the wrong conclusion to draw locally: the full scan's cost is *unbounded* (a couple of 20 MB/s finalists push it to 100–300 MB), while lite's is a *ceiling that does not move with link speed*. A meter on a quiet evening understates the mode's whole point: not "somewhat less traffic" but "a constant budget, whatever the pipe".

## The DNS meter

`spinip test cdn.jsdelivr.net` resolves over DoH with EDNS-client-subnet hints, and this round saw six candidates across two families — two Cloudflare, four Fastly — while the local resolver's default answer sat in the Fastly pool. `--prefer cloudflare` kept 2/6 and raced exactly those. The output stays honest about what happened: `probed: 2, resolved: 6`, the note names the filter, and `on: ["cloudflare", "fastly"]` is unchanged from the unfiltered run — the membership question still answers over every candidate the domain actually has, because facts about the domain do not bend to a preference.

## The status meter

Every jsDelivr row came back `http: 301` — the root path redirects. Before this batch that fact was invisible: rows showed `mbps: 0.00` and the ranking fell back to handshake latency, which is correct behaviour that simply had no way to say so. Now the status says "they redirect `/`" out loud, and the throughput column can be read for what it is under a redirect: a burst rate of a tiny body, displayed rounded, with ties broken by TLS latency. This is the on-call half of the batch doing its job — deciding nothing for you, just keeping the status line it had already parsed.

Failure attribution had a quieter debut: a round where every candidate answers simply omits the failures block, and that absence is itself the answer. The block earns its keep on the bad day — dns default at 1800 ms or absent, siblings at 15 ms, and every candidate that stopped labeled with the layer that observed it.

## The improvement the testing surfaced

Stress-testing `--prefer` ended in a panic roughly once per ten runs — on jsDelivr, never on github.com. The trace ended in the DoH resolver's HTTP client reading a response body through a socket that had already been closed: `httpsGet` closed the stream after the headers and then read the body, which only touches that file descriptor when the response outgrows the TLS client's buffer. Big jsDelivr answers (long CNAME chains, ECS-expanded) crossed that line; tidy github.com answers never did.

On macOS, handing a closed descriptor back to the reader returns `EBADF` out of the read syscall, which Zig's threaded IO backend treats as a programmer error — a hard panic in debug builds, and in release builds something subtler: silently wrong data. The fix is the same read-then-close order every other probe function already used. Two lessons for the ledger: *a file-descriptor lifecycle is a correctness issue even inside a single thread*, and *a flaky crash that correlates with payload size is rarely flaky* — it is a buffer boundary with a mask on.

## Deviations from the design, on the record

1. **The traffic promise changed units.** "Well under 2 MB" (payload math) became "a few MB on the wire" (metered). Same physical scan; the docs now count what your bill counts.
2. **Nothing else was cut.** Filter-before-funnel, full-pool membership answers, parse-time rejection of `--prefer` next to presets, identical-cap baselines, `@lite` namespacing — all shipped as designed. The staged items (BGP-uniform sampling, OS metered auto-detect, egress-triggered rescans, curated download presets) remain staged, each for the reason the design post gave.
3. **One unplanned entry:** the read-after-close fix above, which the batch's own verification surfaced — the argument for writing the stress tests before calling anything done.

## The pre-step, as a recipe

The CI runner whose dependency flapped while the vendor's DNS TTL caught up gets a two-line answer. Before the heavy pulls:

```yaml
# .github/workflows/ci.yml — pin edges before the big downloads
- run: curl -fsSL https://spinip.github.io/install.sh | sh
- run: sudo spinip apply || true   # before npm install / docker pull
```

`apply` is idempotent and incremental: a runner whose pins still verify costs one handshake per provider and no hosts write, so the sudo step is a no-op until something actually changes. When the vendor's steering catches up, the next run re-measures and re-pins — or the TTL lag stops being your problem, because your table never followed that answer in the first place.

## FAQ

**Is a lite ranking trustworthy enough to `apply` from?**
For drift-class problems — the cross-ocean detours the mode exists for — handshake and TTFB decide, and they are unaffected by the cap. Throughput under lite is a labeled burst rate; if you are pinning specifically to maximize sustained download speed on an unmetered link, run the full window for that decision.

**Why does `--prefer` refuse to run next to a preset?**
A named preset already *is* one provider — filtering a one-provider race by provider is a no-op with a flag on it. Parse-time rejection beats a silent no-op.

**Are the old caches still valid?**
Yes. The new `http` field defaults to 0 and old entries parse as "no status seen"; lite writes to suffixed keys (`preset_cloudflare_lite.json`) that simply did not exist before. Nothing migrates, nothing breaks.

## Keep reading

- [Designing for one machine](/blog/2026-12-20-designing-for-one-machine/) — the decisions this post settles.
- [Metered links](/blog/2026-12-20-metered-links-few-mb/) — the mode these meters were measuring.

<div class="more">
  <a href="https://spinip.github.io/">Try SpinIP — speed-pin the fastest edge IPs</a>
</div>
