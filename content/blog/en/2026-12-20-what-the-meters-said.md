---
title: "What the meters said when we shipped it"
desc: "The design promised a few MB and a filtered race. Here is what the interface counters, the DNS answers and the status codes actually said — including the one thing we had to change after measuring."
date: 2026-12-20
group: notes
order: 8
---

[Why we built these three features](/blog/2026-12-20-designing-for-one-machine/) put four networks on record and committed to a design before writing the code. This is the other half of that contract: what landed, what the measurements actually said, where the shipped thing deviates from the designed thing, and the fix the new testing shook out of old code. The ledger exists so these two posts can be read against each other.

## The traffic meter changed the promise

The design said a lite scan should land "well under 2 MB". Payload arithmetic agrees: ~60 TLS handshakes at 3–5 KiB of certificate chain each, plus 15 downloads capped at 64 KiB, is roughly 1.3 MB of application bytes. Meters do not count payloads — they count wire. Snapshotting the interface counters around a real `spinip check cloudflare --lite --force` measured **2.8 MB down + 0.7 MB up**.

Two conclusions. The help text now promises "a few MB on the wire" — a metered user budgets wire bytes, and the docs should speak their unit. And the full scan on the same link, same minute, moved 3.5 MB down — barely more, *because the local edges were modest that hour*. That is exactly the wrong conclusion to draw locally: the full scan's cost is unbounded, while lite's is a ceiling that does not move with link speed. A meter on a quiet evening understates the mode's whole point — not "somewhat less traffic" but "a constant budget, whatever the pipe".

## The DNS meter confirmed the filter

`spinip test cdn.jsdelivr.net` saw six candidates across two families — two Cloudflare, four Fastly — while the local resolver's default sat in the Fastly pool. `--prefer cloudflare` kept 2/6 and raced exactly those. The output stays honest about what happened: `probed: 2, resolved: 6`, the note names the filter, and `on: ["cloudflare", "fastly"]` is unchanged from the unfiltered run — the membership question still answers over every candidate the domain actually has.

## The status meter explained a mystery

Every jsDelivr row came back `http: 301` — the root path redirects. Before this batch that fact was invisible: rows showed `mbps: 0.00` and the ranking fell back to handshake latency, which is correct behaviour that simply had no way to say so. Now the status says "they redirect `/`" out loud, and the throughput column can be read for what it is under a redirect.

Failure attribution had a quieter debut: a round where every candidate answers simply omits the failures block, and that absence is itself the answer. The block earns its keep on the bad day — dns default at 1800 ms or absent, siblings at 15 ms, every candidate that stopped labelled with the layer that observed it.

## The fix the testing surfaced

Stress-testing `--prefer` ended in a panic roughly once per ten runs — on jsDelivr, never on github.com. The trace ended in the DoH resolver's HTTP client reading a response body through a socket that had already been closed: `httpsGet` closed the stream after the headers and then read the body, which only touches that descriptor when the response outgrows the TLS client's buffer. Big jsDelivr answers crossed that line; tidy github.com answers never did.

On macOS, handing a closed descriptor back to the reader returns `EBADF`, which Zig's threaded IO backend treats as a programmer error — a hard panic in debug builds, and in release builds something subtler: silently wrong data. The fix is the read-then-close order every other probe function already used. Two lessons for the ledger: *a file-descriptor lifecycle is a correctness issue even inside a single thread*, and *a flaky crash that correlates with payload size is rarely flaky* — it is a buffer boundary with a mask on.

## Where the shipped thing deviates

1. **The traffic promise changed units.** "Well under 2 MB" became "a few MB on the wire". Same physical scan; the docs now count what your bill counts.
2. **Nothing else was cut.** Filter-before-funnel, full-pool membership answers, parse-time rejection of `--prefer` next to presets, identical-cap baselines, `@lite` namespacing — all shipped as designed.
3. **One unplanned entry:** the read-after-close fix, which the batch's own verification surfaced — the argument for writing the stress tests before calling anything done.

## The CI recipe, as shipped

```yaml
# before the heavy pulls in a workflow
- run: curl -fsSL https://spinip.github.io/install.sh | sh
- run: sudo spinip apply || true   # before npm install / docker pull
```

`apply` is idempotent and incremental: a runner whose pins still verify costs one handshake per provider and no hosts write, so the privileged step is a no-op until something actually changes.

## FAQ

**Is a lite ranking trustworthy enough to `apply` from?**
For drift-class problems — the cross-ocean detours the mode exists for — handshake and TTFB decide, and they are unaffected by the cap. If you are pinning to maximise sustained download speed on an unmetered link, run the full window for that decision.

**Why does `--prefer` refuse to run next to a preset?**
A named preset already *is* one provider. Parse-time rejection beats a silent no-op.

**Are the old caches still valid?**
Yes. The new `http` field defaults to 0 and old entries parse as "no status seen"; lite writes to its own cache key (`preset:cloudflare@lite`, on disk `preset_cloudflare_lite.json`), which simply did not exist before.

<div class="more">
  <a href="https://spinip.github.io/">Try SpinIP — speed-pin the fastest edge IPs</a>
</div>
