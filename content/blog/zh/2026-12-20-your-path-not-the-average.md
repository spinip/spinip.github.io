---
title: "下载慢如蜗牛但旁边同事快到飞起？换IP速度飙10倍。"
desc: "解析器只给了你其中一台地址，而它恰好是慢的那台。SpinIP 把候选池真下一遍，一键优选最快IP 钉住 —— 实测带宽最高飙 10 倍。"
date: 2026-12-20
group: guides
order: 1
persona: |
  初级：下载慢的人，不懂 DNS，只知道慢
  高级：运维 / 折腾党，想知道它到底走哪台边缘
goal: "让读者现在就跑一次 spinip test，把最快的那台钉住"
audience_now: "下载慢的人"
value: "同一个下载，带宽最高飙 10 倍"
---

同一个网站，朋友秒开，你这边转圈。SpinIP 把这个域名实际有的边缘全测一遍，把最快的那台钉给这台机器。

## 你只分到了一台。这里是其他的全部

多 CDN 的域名，对不同的人给不同的答案。你本地解析器只给你一族；换成带地域提示的 DoH 去问，两族都出来了：Cloudflare 和 Fastly，各自在某些地方最快。两个答案都没错，它们回答的是不同的问题。而你一直没机会看到的那个，可能正是对你最快的那台。

```bash
spinip test cdn.jsdelivr.net --yml
```

> 下面是节选：完整的一节还带 `path`、`scanned_at`、`aliases` 等字段，`spinip --yml` 自己会给。

```yaml
---
preset: "cdn.jsdelivr.net"
source: "doh"
probed: 6
resolved: 6
on: ["cloudflare", "fastly"]
baseline: { ip: "151.101.1.69", tls_ms: 43.11, ttfb_ms: 47.02, mbps: 0.61, colo: "SIN", http: 301 }
rows:
  - { rank: 1, ip: "104.16.86.19", tls_ms: 38.20, ttfb_ms: 41.35, mbps: 0.94, colo: "SIN", http: 301, cdn: "cloudflare" }
  - { rank: 2, ip: "151.101.1.69", tls_ms: 43.11, ttfb_ms: 47.02, mbps: 0.61, colo: "SIN", http: 301, cdn: "fastly" }
```

`baseline` 是 DNS 分给你的那台，用和其他所有候选一样的方式测出来；`rows` 是本来还有得选的。两者之间的差距，就是你一直在白付的钱。

同一件事在真实机器上的样子，钉住的那台对上 DNS 默认答案：

```text
cloudflare — top 15 edge IPs · 1986 candidates probed · just now
  ├─ ⚡ best 172.64.152.175     109ms   13.3Mb/s SIN
  ├─ alt    172.64.146.214     121ms   12.6Mb/s SIN
  ├─ alt    172.64.158.124     113ms   12.3Mb/s SIN
  └─ 🌐 dns 162.159.140.220    413ms    3.1Mb/s FRA
  … 12 more edges · -V for the full table
  ⚡ pinned vs dns default · tls 3.8× faster (109 vs 413 ms) · bandwidth 4.3× more (13.3 vs 3.1 Mb/s)
```

这一跑是 2026-12-22 在这台机器上跑出来的真实输出（大陆出口）：**4.3 倍**。注意 DNS 默认答案这次落在 **FRA**——它落在哪台，倍数就跟着变。

倍数最大的一跑是 bunny，在 GitHub Actions 的 runner 上量的：

```text
bunny — top 15 edge IPs
  ⚡ pinned vs dns default · tls 9× faster (18 vs 171 ms) · bandwidth 11.5× more (40.4 vs 3.5 Mb/s)
```

**3.5 → 40.4 Mb/s**——这就是标题里那个 10 倍的出处。倍数取决于 DNS 给了你哪台、那一分钟的网络什么样；spinip 只对自己的路径说话。

同一份构建，在 GitHub Actions 的 runner（Azure centralus）上量到的是 jsDelivr 带路径那一条：带宽 **257.5 → 321.7 Mb/s（1.25×）**。

倍率比家宽那次小得多，因为那台 runner 的 DNS 本来就指向一台不慢的边缘——**DNS 给的答案已经够好时，钉住能拿到的就只是那点差别**。换一条网络，数字就换一套；这正是重点：你量的是你自己的路径。

## 只想用某一家 CDN？它照样得跑赢才算

```bash
spinip test cdn.jsdelivr.net --prefer cloudflare
# note: prefer cloudflare: kept 2/6 candidates
# on: ["cloudflare", "fastly"]   <- 成员关系的答案不受偏好影响
```

偏好只决定谁进比赛，胜负仍然由测量决定。偏好那家今天没有候选，就退回全池并写进 note；偏好那家输给了默认答案，结论行也会照实说。你拿到的是测量结果，不是愿望。

## 钉住它，同时留好退路

```bash
sudo spinip apply    # 写进 /etc/hosts，只写在 SpinIP 自己的标记块之间
spinip clean         # 一条命令，全部交还给 DNS
```

一行 hosts 记录，没有常驻进程，不留东西要卸载。[钉住会改变什么、不会改变什么](/zh/blog/2026-12-20-pin-what-you-measured/)把安全模型讲全了。

## 你拿到什么

- **从你这台机器看**最快的那台边缘，用真实流量测出来：TCP 连接、带域名自己 SNI 的 TLS 握手、HTTP 下载。
- 一个网络一变就能重测的数字。
- 一条命令就能回到原样。

下一篇：[你的流量可能正在无缘无故地绕远路](/zh/blog/2026-12-20-traffic-follows-billing/)。

<div class="more">
  <a href="https://spinip.github.io/zh/">试试 SpinIP —— 把最快的边缘 IP 钉进 /etc/hosts</a>
</div>
