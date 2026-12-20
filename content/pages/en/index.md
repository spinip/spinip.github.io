---
title: "Speed-pin the fastest edge IPs to your /etc/hosts"
desc: "SpinIP measures which CDN edge is fastest from your own machine — TCP connect, a TLS handshake with the domain's own SNI, an HTTP download — and pins the winners into /etc/hosts. Zero daemon, one static binary."
---

SpinIP measures which CDN edge is fastest **from your own machine** — TCP connect, a TLS handshake with the domain's own SNI, an HTTP download — and pins the winners into `/etc/hosts` between its own markers. It runs once and exits; the only privileged step is the write.

## Install

```bash
curl -fsSL https://spinip.github.io/install.sh | sh
```

<div class="cards">
  <div class="card">
    <h3>macOS &amp; Linux</h3>
    <p>Installs to <code>~/.local/bin</code> (override with <code>SPINIP_INSTALL_DIR</code>). Every asset ships with a <code>.sha256</code> sidecar and the installer verifies it before unpacking.</p>
  </div>
  <div class="card">
    <h3>Windows</h3>
    <p>Download the <code>.zip</code> from <a href="https://github.com/spinip/spinip/releases">Releases</a> and add it to your <code>PATH</code>.</p>
  </div>
  <div class="card">
    <h3>From source</h3>
    <p>Zig 0.17.1, about 95% standard library:</p>
    <p><code>git clone https://github.com/spinip/spinip &amp;&amp; cd spinip &amp;&amp; zig build -Doptimize=ReleaseFast</code></p>
  </div>
</div>

## What you get

```bash
spinip                        # the current data: cached rankings per preset, instantly
spinip check                  # measure the candidates and show the winners — reads only
spinip test cdn.jsdelivr.net  # speedtest any site over DoH
sudo spinip apply             # pin the winners into /etc/hosts — the only sudo step
spinip clean                  # hand everything back to DNS
```

- **Zero daemon** — runs once and exits; nothing stays resident.
- **One static binary** — about 1–2 MB after stripping (ReleaseFast): macOS, Linux and Windows on amd64 and arm64.
- **Three sources, one interface** — official CDN ranges, global DoH answers, or your own list in `spinip.json`.

## How it measures

1. **L1 — TCP connect.** Free, and it sorts the whole candidate list.
2. **L2 — TLS handshake with the domain's own SNI.** A few KB per candidate, and the certificate itself tells you whether that edge serves this name at all.
3. **L3 — HTTP download.** Throughput, ranked.

Your DNS default is measured alongside, in the same mode, as the baseline to beat. `--lite` caps every download at the first 64 KiB for metered links; `--prefer` filters who enters the race but never bends the membership answer; candidates that stop answering are attributed by layer — `tcp`, `tls`, `http` — so each one points at a different next step.

## The CI pre-step

```yaml
# before the heavy pulls in a workflow
- run: curl -fsSL https://spinip.github.io/install.sh | sh
- run: sudo spinip apply || true   # before npm install / docker pull
```

`apply` is incremental: a runner whose pins still verify costs one handshake per provider and no hosts write, so the privileged step stays a no-op until something actually changes.

## FAQ

### Does it need root?

Only the write. `spinip`, `check` and `test` are read-only and never escalate; `apply` is the single privileged step, it touches only its own marker blocks, and `clean` removes only those.

### Is anything left running?

No. SpinIP runs once and exits. The optional `service` verb only registers a schedule with your OS's own service manager (launchd / systemd / schtasks).

### Which providers can it benchmark?

Eight presets, all from official unauthenticated feeds: Cloudflare, Fastly, CloudFront, Bunny, Gcore, Imperva, CacheFly, Azure Front Door. Any other site can be tested by domain. [How each one was admitted →](/blog/2026-12-20-how-spinip-picks-cdn-presets/)

### What does a pin change?

The edge DNS picks for you can be the slow one from your network. A pin trades that DNS guarantee for measured speed — and `spinip clean` gives the guarantee back, any time.

### Where can I read more?

The [field guides](/blog/) walk through five field guides: multi-CDN steering seen from one machine, settlement detours, metered links, failure attribution by layer, and faster launcher and model downloads.
