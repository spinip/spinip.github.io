---
title: "CDN 对别人快，对你不一定 —— 把最快的那台钉给你自己"
desc: "同一个网站，朋友的秒开，你的转圈。解析器只给了你其中一台边缘。把你这个域名实际拥有的候选池全测一遍，把最快的那台钉住。一分钟，不用装常驻进程。"
date: 2026-12-20
group: guides
order: 1
---

同一个网站，朋友秒开，你这边转圈。同一天、同一个 CDN、同一份内容。什么都没坏，只是你被分到了慢的那一台。

你早知道为什么一直没去修：别的边缘你看不见，谁更快你说不清，DNS 给什么你也没法改，改了还怕出事。

SpinIP 把这三件事一次解决。

## 先看见这个域名到底有多少台边缘

多 CDN 的域名，对不同的人给不同的答案。你本地解析器只给你一族；换成带地域提示的 DoH 去问，两族都出来了：Cloudflare 和 Fastly，各自在某些地方最快。两个答案都没错，它们回答的是不同的问题。而你一直没机会看到的那个，可能正是对你最快的那台。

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
baseline: { ip: "151.101.1.69", tls_ms: 43.11, ttfb_ms: 47.02, mbps: 0.61, colo: "SIN", http: 301 }
rows:
  - { rank: 1, ip: "104.16.86.19", tls_ms: 38.20, ttfb_ms: 41.35, mbps: 0.94, colo: "SIN", http: 301, cdn: "cloudflare" }
  - { rank: 2, ip: "151.101.1.69", tls_ms: 43.11, ttfb_ms: 47.02, mbps: 0.61, colo: "SIN", http: 301, cdn: "fastly" }
```

`baseline` 是 DNS 分给你的那台，用和其他所有候选一样的方式测出来；`rows` 是本来还有得选的。两者之间的差距，就是你一直在白付的钱。

## 想只让某一家参赛，也还是让测量说了算

```bash
spinip test cdn.jsdelivr.net --prefer cloudflare
# note: prefer cloudflare: kept 2/6 candidates
# on: ["cloudflare", "fastly"]   <- 成员关系的答案不受偏好影响
```

偏好只决定谁进比赛，胜负仍然由测量决定。偏好那家今天没有候选，就退回全池并写进 note；偏好那家输给了默认答案，结论行也会照实说。你拿到的是测量结果，不是愿望。

## 钉住赢家，随时能退回去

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
