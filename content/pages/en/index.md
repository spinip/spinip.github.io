---
title: "Slow network? Swap the IP — 11.5× faster."
desc: "One command picks the fastest IP: spinip really downloads from every candidate on your own machine and pins the winner into /etc/hosts. Measured up to 11.5× faster. Zero daemon, one small binary."
---

<div class="hero">
  <h1>Slow network? Swap the IP — 11.5× faster.<br /><span class="accent">One command picks the fastest IP</span></h1>
  <div class="installbox">
    <code>curl -fsSL https://spinip.github.io/install.sh | sh</code>
    <button class="copy" data-copy="curl -fsSL https://spinip.github.io/install.sh | sh" data-copied="Copied">Copy</button>
  </div>
  <p class="alt-install">Or from your language's registry: <code>cargo install spinip</code> — Rust, <a href="https://crates.io/crates/spinip">crates.io</a> · <code>go install github.com/spinip/spinip/golang/cmd/spinip@latest</code> — Go</p>
  <div class="hero-points">
    <div class="point"><span class="ic">●</span> Downloads, pages, images, models — anything behind a CDN benefits</div>
    <div class="point"><span class="ic">●</span> No router changes, no background service, exits when it is done</div>
    <div class="point"><span class="ic">●</span> One command undoes it — your config comes back exactly as it was</div>
  </div>
</div>

## What you have when the command finishes

```bash
# the ladder: start where you are, each step up covers more names
spinip speedtest cdn.jsdelivr.net  # how fast is this one site, from here?
spinip apply cdn.jsdelivr.net       # pin that one name to its fastest edge
spinip apply hf                     # pin every name that service is reached by
spinip apply cloudflare             # one edge for every name that provider answers for
spinip apply                        # the whole set: every name in the domain table, every service

# the rest
spinip domains              # what can be accelerated, and by whom
spinip check                # measure the providers' edges — reads only
spinip host                 # what spinip has pinned
spinip clean                # hand everything back to DNS
spinip service start        # keep the pins fresh every 6 h
spinip plan github          # measure, write the block to a file: /etc/hosts untouched
spinip install              # put that file in place, one command
```

- **Zero daemon** — runs once and exits; nothing stays resident.
- **One small binary** — 1.1 MB on macOS, 1.5 MB on Linux, after stripping
  (ReleaseFast): macOS, Linux and Windows on amd64 and arm64. The Linux build
  is statically linked, so it needs no libc at all.
- **Three sources, one interface** — official CDN ranges, global DoH answers, or your own list in `spinip.json`.
- **It measures real content** — each provider is measured on a file on its own edge (Cloudflare's byte generator, the PyPI index, a script on CloudFront, Bunny's demo asset), not on the vendor's homepage. Imperva is a WAF and hands no body to a crawler, so its bandwidth stays `unknown` — and it says so.
- **The pin names a host** — a hosts entry speaks about one name, so `spinip apply github.com` writes the edge against `github.com`. A provider's own site (`speed.cloudflare.com`) is not a pin target: pinning it would speed up nothing you visit.

## Why the number you get is the number you keep

1. **L1 — TCP connect.** Free, and it sorts the whole candidate list.
2. **L2 — TLS handshake with the domain's own SNI.** A few KB per candidate, and the certificate itself tells you whether that edge serves this name at all.
3. **L3 — HTTP download.** Throughput, ranked.

Your DNS default is measured alongside, in the same mode, as the baseline to beat. `--lite` caps every download at the first 64 KiB for metered links; `--prefer` filters who enters the race but never bends the membership answer; candidates that stop answering are attributed by layer — `tcp`, `tls`, `http` — so each one points at a different next step.

## In CI: two lines before the heavy pulls

```yaml
# before the heavy pulls in a workflow
- run: curl -fsSL https://spinip.github.io/install.sh | sh
# docker pull runs in the daemon and does read this hosts file;
# a container's npm install does not (Docker generates its own)
- run: sudo spinip apply || true
```

`apply` with no name re-measures the hostnames this runner has already pinned and refreshes their pins — the candidate pool is the resolver's answer plus the edges of the providers that carry that host, so a pinned edge that degraded gets replaced. It is incremental: a runner whose pins still verify costs one handshake per host and no hosts write, so the privileged step stays a no-op until something actually changes.

## The same code, from your own program

spinip is a CLI, but the measurement behind it is a library with a C ABI — so
SQLite, DuckDB, or your own program can drive it:

```sh
sqlite3 :memory: ".load ./spinip.so" \
  "create virtual table e using spinip_edges;
   select rank, ip, round(mbps, 2), colo from e where host = 'cdn.jsdelivr.net';"

duckdb --unsigned -c ".load ./spinip.duckdb_extension" \
  "select rank, ip, round(mbps, 2), colo from spinip_edges('cdn.jsdelivr.net');"
```

The library runs the CLI's own code path in-process, so a query and a terminal
line never disagree about the numbers.

## FAQ

### Does it need root?

Only the write. `spinip`, `check` and `test` are read-only and never escalate; `apply` is the single privileged step, it touches only its own marker blocks, and `clean` removes only those.

### Is anything left running?

Not by default: SpinIP runs once and exits. The `service` verb exists but is **off unless you turn it on** — `service start` registers a six-hourly re-check with launchd / systemd / schtasks, and only then is something resident.

### Where does the list of names come from?

From a table in the repository (`src/domains.tsv`): one name, a tab, and
the provider whose edges answer for it. Every line was measured by
resolving the name and reading the address back — the popular domains
whose answers fall inside a provider's published ranges.

`spinip domains` prints the table. A custom one replaces it:
`spinip --domains <file> apply`.

### Which providers can it benchmark?

Nine presets: eight CDNs (Cloudflare, Fastly, CloudFront, Bunny, Gcore, Imperva, CacheFly, Azure Front Door) plus GitHub, all from official unauthenticated feeds. Any other site can be tested by domain. [How each one was admitted →](/blog/2026-12-20-how-spinip-picks-cdn-presets/)

### Can one address serve all my Cloudflare hostnames?

Yes — and that is what makes a site fast rather than one of its pages. A
hosts entry speaks about one name, so `spinip apply --site example.com`
reads the page, takes the hostnames it points at, and keeps the ones the
same edge network serves; then each of those names is pinned to its
fastest edge. One Cloudflare edge carries every Cloudflare hostname:
`cdnjs.cloudflare.com` through an address that is not even in its DNS
answer returns the same 166 993 bytes. Fastly and Azure Front Door behave
the same way. GitHub does not — `objects.githubusercontent.com` through
`github.com`'s address answers 404, a different pool with different
content — so those names are pinned on their own.

### Can I see what it would write before it writes it?

Yes — `spinip plan` measures exactly what `spinip apply` measures and
writes nothing. The block can be printed, saved, read, edited, and
installed later with one command that measures nothing again:

```sh
spinip plan github   # write the block it would make, to the default file
sudo spinip install  # put that file in place — one command
```

The plan waits in `~/.local/cache/spinip/hosts.txt`, beside the scan
cache. `--out <path>` puts it elsewhere.

### Which names should I pin?

Start where you are. Each step up covers more names and takes longer:

| command | what it covers | what it costs |
|---|---|---|
| `spinip speedtest <domain>` | one site, measured, nothing written | ~10 s |
| `spinip apply <domain>` | that one name, measured on its own | ~10 s |
| `spinip apply <service>` | every name of a service — `hf`, `github`, `jsdelivr`, `cdnjs`, `steam`, `epic`, `riot` | ~30 s |
| `spinip apply <provider>` | every name the domain table gives that provider | ~1 min |
| `spinip apply` | the whole table, every service, and whatever you had pinned | ~5 min |

And the list of names *you* actually use is yours to write:

```json
{ "accelerate": ["github.com", "cdn.jsdelivr.net", "mycompany.com"] }
```

```sh
spinip --config spinip.json apply
```

### What does `spinip apply cloudflare` do?

It measures one edge for Cloudflare — the fastest from your network — and
pins it for every name Cloudflare answers for. That is the shape the
Cloudflare IP tools use: one address, a list of names.

The difference is a check they skip. Every name is verified against that
edge, one by one, with a handshake carrying the name's own SNI — an edge
that does not answer for the name is not pinned to it, and a name is only
pinned when that edge beats the address the resolver would have handed
out. A name you spell out (`spinip apply github.com`) is measured on its
own instead: its own DNS answer, its own race.

### Which names does it pin?

The built-in set is a list of services, and each service is pinned name by
name — a hosts entry speaks about one name:

| service | the names it is reached by |
|---|---|
| github | `github.com`, `objects.githubusercontent.com`, `codeload.github.com` |
| hf | `huggingface.co`, `transfer.xethub.hf.co`, `cdn-lfs-us-1.hf.co` |
| jsdelivr | `cdn.jsdelivr.net` |
| cdnjs | `cdnjs.cloudflare.com` |
| steam | `steamcdn-a.akamaihd.net` |
| epic | `download.epicgames.com` |
| riot | `riotgames.com` |

Each name is measured on its own, so a name with a faster edge of its own
gets it — a service's other door is not forced onto the first door's edge,
which can be much slower for it. `spinip site` prints the list; naming one
(`spinip apply hf`) pins only that service.

### Which name does it pin?

The one you name: `spinip apply github.com` races the edges that actually
serve `github.com` — the resolver's own answer plus the edges of the
providers that carry it, membership probed with that host's own SNI — and
writes the winner against `github.com`.

Earlier versions pinned the provider's own site instead
(`speed.cloudflare.com`, `www.fastly.com`, `bunny.net`). A hosts entry
speaks about exactly one name, and those names are benchmarks and company
sites: pinning them accelerated nothing anybody visits. `spinip check
<provider>` still measures a provider — it just never writes.

### What does a pin change?

The edge DNS picks for you can be the slow one from your network. A pin trades that DNS guarantee for measured speed — and `spinip clean` gives the guarantee back, any time.

Two things to be clear about: **a download already in flight is not interrupted** (reconnects use the pinned edge), and **you probably should not pin your own API hostname** — pinning one edge gives up anycast failover; `spinip test <domain>` is enough to see who serves it.

It also only covers **your path to the edge**: a slow origin, or a slow edge-to-origin fetch, is outside what it measures.

### Some edges give no bandwidth at all — why does the column read `unknown`?

Because there was nothing to download. A measurement is a real download from
the edge: the TLS handshake can succeed and then the edge answers 403, a
redirect, or a 200 with no body — so there is no throughput to report, which
is not the same as a throughput of zero. That is why the cell reads
`unknown` rather than `0.0`.

Two of the nine presets are like this in practice: **imperva** (it is a WAF —
it refuses bodies to anything that looks like a crawler) and **cachefly** (its
edges answer 200 with an empty body). The other seven measure a bandwidth fine.

For those two, the ranking speaks about **handshake latency** — which edge
answers fastest, not which downloads fastest. Give a preset a fixed download
path and the edge may serve that one instead; GitHub is the case where it
worked (`/spinip/spinip`), and the paths live next to the presets, so they
are easy to change.

### Why does the best row have no bandwidth while an alternative does?

The re-verification measures again, and that round may find no edge serving a
body. The alternative's number is from the **earlier** scan — it is the cached
value, and it is still a fact about that edge at that time. So the honest
reading is: the edge that used to be fastest did not answer this time, and
nothing else could be measured either.

### Does the multiplier hold on another machine?

The **11.5×** run was bunny: bandwidth **3.5 → 40.4 Mb/s**, handshakes **171 ms → 18.5 ms** (9× latency), measured on a GitHub Actions runner. The home link gave 4.3×, jsDelivr gave 1.25× — **the multiplier depends on which address DNS handed you and what the network was doing that minute**. spinip speaks for your path, not for a multiplier.

### How much does a scan download? Will I get rate-limited?

Every candidate is downloaded for real (a few MB) — that is the only way to measure throughput, and it means the edge may see a burst. On a metered link use `--lite`: every download stops at 64 KiB, and a whole scan stays within about 3.5 MB.

### The measured edge is slower than my DNS default — does spinip pin it anyway?

It depends on which axis is slower, and the tool says which one it used.

A pin trades the resolver's guarantee for measured speed, so it is only made
when the pin makes the transfer faster. A handshake is paid on every
request; a bandwidth only matters once there are bytes to move — so the two
are added up over a **one-megabyte reference transfer**. An edge that
answers 154 ms later but downloads 7× faster still delivers a megabyte
sooner (1.09 s against 6.13 s), so it is pinned; an edge that is slower on
both axes is not, and spinip says so:

```
frontdoor — top 7 edge IPs
  the dns default is faster (11.3 vs 10.3 Mb/s)
```

The verdict line shows the whole trade every time:

```
⚡ best vs dns default · tls 2.2× slower (288 vs 134 ms) · bandwidth 7.4× more (10.5 vs 1.4 Mb/s) · a 1 MB transfer takes 1.09 s vs 6.13 s
```

Some runs will find an edge that beats the default and some will not; that
is the measurement talking, not a verdict on the provider.

### Where do I read the field guides?

The left sidebar carries every article: six field guides — multi-CDN steering seen from one machine, settlement detours, metered links, failure attribution by layer, faster game downloads, faster model downloads — plus the design and ship notes behind them.
